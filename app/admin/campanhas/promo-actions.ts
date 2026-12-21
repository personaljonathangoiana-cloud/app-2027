"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, isDate, isUuid, list, nOrNull, s, sOrNull } from "@/lib/forms";
import { todayISO } from "@/lib/format";
import { activeStudentIds, notifyStudents } from "@/lib/notify";
import { benefitLabel, dBR } from "@/lib/promotions";

const BACK = "/admin/campanhas?aba=promocoes";
const refresh = () => { revalidatePath("/admin/campanhas"); revalidatePath("/aluno/inicio"); };

export async function savePromotion(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = s(fd, "id");
  const title = s(fd, "title", 140);
  if (!title) flash(BACK, "Dê um título à promoção.", "erro");
  const type = ["percent", "valor", "bonus"].includes(s(fd, "benefit_type")) ? s(fd, "benefit_type") : "percent";
  const value = nOrNull(fd, "benefit_value");
  const text = sOrNull(fd, "benefit_text", 120);
  if (type !== "bonus" && (value === null || value <= 0)) flash(BACK, "Informe o valor do desconto.", "erro");
  if (type === "percent" && value! > 100) flash(BACK, "O desconto em porcentagem não pode passar de 100%.", "erro");
  if (type === "bonus" && !text) flash(BACK, "Descreva o benefício (ex.: 1 aula bônus).", "erro");
  const starts = s(fd, "starts_on", 10), ends = s(fd, "ends_on", 10);
  if (!isDate(starts)) flash(BACK, "Informe a data de início.", "erro");
  if (ends && (!isDate(ends) || ends < starts)) flash(BACK, "A data final não pode ser antes do início.", "erro");
  const camp = s(fd, "campaign_id");
  let studentIds: string[] | null = null;
  if (s(fd, "audience") === "especificos") {
    studentIds = list(fd, "student_ids").filter(isUuid).slice(0, 500);
    if (!studentIds.length) flash(BACK, "Escolha ao menos um aluno ou selecione “Todos os alunos ativos”.", "erro");
  }
  const row = {
    admin_id: user.id, title, description: sOrNull(fd, "description", 1500), benefit_type: type, benefit_value: type === "bonus" ? null : value,
    benefit_text: type === "bonus" ? text : null, starts_on: starts, ends_on: ends || null, student_ids: studentIds,
    campaign_id: isUuid(camp) ? camp : null, active: fd.get("active") !== "off", updated_at: new Date().toISOString()
  };
  let promoId = id;
  if (isUuid(id)) {
    const { error } = await supabase.from("promotions").update(row).eq("id", id);
    if (error) flash(BACK, "Não foi possível salvar: " + error.message, "erro");
  } else {
    const { data, error } = await supabase.from("promotions").insert(row).select("id").single();
    if (error || !data) flash(BACK, "Não foi possível salvar: " + (error?.message || ""), "erro");
    promoId = data!.id;
  }
  // aviso opcional (pop-up no app e/ou notificação no celular)
  const popup = fd.get("notify_popup") === "on", push = fd.get("notify_push") === "on";
  let extra = "";
  if (row.active && (popup || push)) {
    const ids = studentIds || (await activeStudentIds(user.id));
    if (ids.length) {
      const when = starts > todayISO() ? `a partir de ${dBR(starts)}` : ends ? `até ${dBR(ends)}` : "por tempo limitado";
      await notifyStudents(user.id, ids, { title: `🎁 Promoção: ${title}`, body: `${benefitLabel(row)} · ${when}`, kind: "aviso", url: "/aluno/inicio", ref: `promo-${promoId}-${Date.now()}`, push, popup });
      extra = ` Aviso enviado a ${ids.length} aluno${ids.length > 1 ? "s" : ""}.`;
    }
  }
  refresh();
  flash(BACK, "Promoção salva." + extra);
}

export async function togglePromotion(id: string, value: boolean) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) flash(BACK, "Promoção inválida.", "erro");
  await supabase.from("promotions").update({ active: value, updated_at: new Date().toISOString() }).eq("id", id);
  refresh();
  flash(BACK, value ? "Promoção ativada." : "Promoção pausada. Os alunos deixam de vê-la.");
}

export async function deletePromotion(id: string) {
  const { supabase } = await requireAdmin();
  if (isUuid(id)) await supabase.from("promotions").delete().eq("id", id);
  refresh();
  flash(BACK, "Promoção excluída.");
}
