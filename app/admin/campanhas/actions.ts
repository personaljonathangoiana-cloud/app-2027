"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, isDate, isUuid, nOrNull, s, sOrNull } from "@/lib/forms";
import { KINDS, ORIGINS, samePhone, STAGES, STATUSES } from "@/lib/marketing";

const back = (aba: string, extra = "") => `/admin/campanhas?aba=${aba}${extra}`;
const done = () => revalidatePath("/admin/campanhas");
const dateOrNull = (fd: FormData, k: string) => { const v = s(fd, k, 10); return isDate(v) ? v : null; };

/* -------------------------------- campanhas -------------------------------- */
export async function saveCampaign(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = s(fd, "id");
  const name = s(fd, "name", 140);
  if (!name) flash(back("campanhas"), "Dê um nome à campanha.", "erro");
  const kind = KINDS.some(k => k.key === s(fd, "kind")) ? s(fd, "kind") : "captacao";
  const status = STATUSES.some(x => x.key === s(fd, "status")) ? s(fd, "status") : "rascunho";
  const starts = dateOrNull(fd, "starts_on"), ends = dateOrNull(fd, "ends_on");
  if (starts && ends && ends < starts) flash(back("campanhas"), "A data de encerramento não pode ser antes do início.", "erro");
  const goal = nOrNull(fd, "conversion_goal");
  const row = {
    admin_id: user.id, name, kind, objective: sOrNull(fd, "objective", 600), audience: sOrNull(fd, "audience", 600),
    strategy: sOrNull(fd, "strategy", 3000), offer: sOrNull(fd, "offer", 600), starts_on: starts, ends_on: ends,
    channel: sOrNull(fd, "channel", 60), budget: Math.max(0, nOrNull(fd, "budget") ?? 0), spent: Math.max(0, nOrNull(fd, "spent") ?? 0),
    conversion_goal: goal === null ? null : Math.min(100, Math.max(0, goal)), status, season_key: sOrNull(fd, "season_key", 60),
    updated_at: new Date().toISOString()
  };
  if (isUuid(id)) {
    const { error } = await supabase.from("marketing_campaigns").update(row).eq("id", id);
    if (error) flash(back("campanhas"), "Não foi possível salvar: " + error.message, "erro");
  } else {
    const { error } = await supabase.from("marketing_campaigns").insert(row);
    if (error) flash(back("campanhas"), "Não foi possível salvar: " + error.message, "erro");
  }
  done();
  flash(back("campanhas"), "Campanha salva.");
}

export async function setCampaignStatus(id: string, status: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id) || !STATUSES.some(x => x.key === status)) flash(back("campanhas"), "Campanha inválida.", "erro");
  await supabase.from("marketing_campaigns").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  done();
  flash(back("campanhas"), "Status atualizado.");
}

/** Duplica a estrutura de uma campanha (e suas ações, desmarcadas) como rascunho. */
export async function duplicateCampaign(id: string) {
  const { supabase, user } = await requireAdmin();
  if (!isUuid(id)) flash(back("campanhas"), "Campanha inválida.", "erro");
  const { data: c } = await supabase.from("marketing_campaigns").select("*").eq("id", id).maybeSingle();
  if (!c) flash(back("campanhas"), "Campanha não encontrada.", "erro");
  const src = c as Record<string, unknown>;
  const { data: copy, error } = await supabase.from("marketing_campaigns").insert({
    admin_id: user.id, name: `${String(src.name).slice(0, 120)} (cópia)`, kind: src.kind, objective: src.objective, audience: src.audience,
    strategy: src.strategy, offer: src.offer, channel: src.channel, budget: src.budget, spent: 0, conversion_goal: src.conversion_goal,
    status: "rascunho", season_key: src.season_key, source_campaign_id: id
  }).select("id").single();
  if (error || !copy) flash(back("campanhas"), "Não foi possível duplicar: " + (error?.message || ""), "erro");
  const { data: acts } = await supabase.from("marketing_actions").select("title, channel, notes").eq("campaign_id", id);
  const list = (acts || []) as { title: string; channel: string | null; notes: string | null }[];
  if (list.length) await supabase.from("marketing_actions").insert(list.map(a => ({ admin_id: user.id, campaign_id: copy!.id, title: a.title, channel: a.channel, notes: a.notes })));
  done();
  flash(back("campanhas"), "Campanha duplicada como rascunho. Ajuste datas e orçamento.");
}

export async function deleteCampaign(id: string) {
  const { supabase } = await requireAdmin();
  if (isUuid(id)) await supabase.from("marketing_campaigns").delete().eq("id", id);
  done();
  flash(back("campanhas"), "Campanha excluída. Os leads continuam salvos, sem campanha.");
}

/* ----------------------------------- leads ----------------------------------- */
async function matchStudent(supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"], phone: string | null) {
  if (!phone) return null;
  const { data } = await supabase.from("students").select("id, phone").not("phone", "is", null);
  return ((data || []) as { id: string; phone: string | null }[]).find(st => samePhone(st.phone, phone))?.id || null;
}
/** Quando vinculado a um aluno e sem valor, usa o primeiro pacote pago do aluno. */
async function firstPaid(supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"], studentId: string) {
  const { data } = await supabase.from("payments").select("amount").eq("student_id", studentId).eq("status", "paid").gt("classes", 0).order("paid_at", { ascending: true, nullsFirst: false }).limit(1);
  return Number(((data || []) as { amount: number | string }[])[0]?.amount || 0);
}

export async function saveLead(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = s(fd, "id");
  const name = s(fd, "name", 140);
  if (!name) flash(back("leads"), "Informe o nome do contato.", "erro");
  const stage = STAGES.some(x => x.key === s(fd, "stage")) ? s(fd, "stage") : "interesse";
  const origin = ORIGINS.includes(s(fd, "origin")) ? s(fd, "origin") : "Outro";
  const phone = sOrNull(fd, "phone", 30);
  const camp = s(fd, "campaign_id");
  let studentId = isUuid(s(fd, "student_id")) ? s(fd, "student_id") : null;
  let value = Math.max(0, nOrNull(fd, "value") ?? 0);
  let msg = "Lead salvo.";
  if (stage === "contratou") {
    if (!studentId) { studentId = await matchStudent(supabase, phone); if (studentId) msg = "Lead salvo e vinculado ao aluno já cadastrado (sem duplicar)."; }
    if (studentId && value === 0) value = await firstPaid(supabase, studentId);
  }
  const row = {
    admin_id: user.id, name, phone, origin, stage, value, notes: sOrNull(fd, "notes", 1000), campaign_id: isUuid(camp) ? camp : null,
    student_id: studentId, converted_at: stage === "contratou" ? new Date().toISOString() : null, updated_at: new Date().toISOString()
  };
  if (isUuid(id)) {
    const { data: old } = await supabase.from("marketing_leads").select("converted_at").eq("id", id).maybeSingle();
    if (stage === "contratou" && old?.converted_at) row.converted_at = old.converted_at as string;
    const { error } = await supabase.from("marketing_leads").update(row).eq("id", id);
    if (error) flash(back("leads"), "Não foi possível salvar: " + error.message, "erro");
  } else {
    const { error } = await supabase.from("marketing_leads").insert(row);
    if (error) flash(back("leads"), "Não foi possível salvar: " + error.message, "erro");
  }
  done();
  flash(back("leads"), msg);
}

export async function setLeadStage(id: string, fd: FormData) {
  const { supabase } = await requireAdmin();
  const stage = s(fd, "stage");
  if (!isUuid(id) || !STAGES.some(x => x.key === stage)) flash(back("leads"), "Lead inválido.", "erro");
  const { data: l } = await supabase.from("marketing_leads").select("phone, student_id, value, converted_at").eq("id", id).maybeSingle();
  const lead = l as { phone: string | null; student_id: string | null; value: number | string; converted_at: string | null } | null;
  if (!lead) flash(back("leads"), "Lead não encontrado.", "erro");
  let studentId = lead!.student_id, value = Number(lead!.value || 0), note = "Etapa atualizada.";
  if (stage === "contratou") {
    if (!studentId) { studentId = await matchStudent(supabase, lead!.phone); if (studentId) note = "Contratou! Vinculado ao aluno já cadastrado."; }
    if (studentId && value === 0) value = await firstPaid(supabase, studentId);
    if (!studentId) note = "Contratou! Cadastre o aluno e vincule aqui para contar a receita sem duplicar.";
  }
  await supabase.from("marketing_leads").update({
    stage, student_id: studentId, value, converted_at: stage === "contratou" ? (lead!.converted_at || new Date().toISOString()) : null, updated_at: new Date().toISOString()
  }).eq("id", id);
  done();
  flash(back("leads"), note);
}

export async function deleteLead(id: string) {
  const { supabase } = await requireAdmin();
  if (isUuid(id)) await supabase.from("marketing_leads").delete().eq("id", id);
  done();
  flash(back("leads"), "Lead excluído.");
}

/* ----------------------------------- ações ----------------------------------- */
export async function saveMAction(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const title = s(fd, "title", 200);
  if (!title) flash(back("acoes"), "Descreva a ação.", "erro");
  const camp = s(fd, "campaign_id");
  const { error } = await supabase.from("marketing_actions").insert({
    admin_id: user.id, title, campaign_id: isUuid(camp) ? camp : null, channel: sOrNull(fd, "channel", 60), due_on: dateOrNull(fd, "due_on"), notes: sOrNull(fd, "notes", 600)
  });
  if (error) flash(back("acoes"), "Não foi possível salvar: " + error.message, "erro");
  done();
  flash(back("acoes"), "Ação adicionada.");
}
export async function toggleMAction(id: string, value: boolean) {
  const { supabase } = await requireAdmin();
  if (isUuid(id)) await supabase.from("marketing_actions").update({ done: value }).eq("id", id);
  done();
  flash(back("acoes"), value ? "Ação concluída." : "Ação reaberta.");
}
export async function deleteMAction(id: string) {
  const { supabase } = await requireAdmin();
  if (isUuid(id)) await supabase.from("marketing_actions").delete().eq("id", id);
  done();
  flash(back("acoes"), "Ação excluída.");
}
export async function deleteAiNote(id: string) {
  const { supabase } = await requireAdmin();
  if (isUuid(id)) await supabase.from("marketing_ai_notes").delete().eq("id", id);
  done();
  flash(back("ia"), "Texto removido.");
}
