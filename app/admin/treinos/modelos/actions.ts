"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, intOrNull, isUuid, s, sOrNull } from "@/lib/forms";
import { CONTRACTION_VALUES } from "@/lib/contraction";
import { isTemplateCategory } from "@/lib/templates";

const LIST = "/admin/treinos/modelos";
const edit = (id: string) => `${LIST}/${id}`;

function contractionOrNull(fd: FormData): string | null {
  const v = String(fd.get("contraction_type") ?? "");
  return CONTRACTION_VALUES.includes(v) ? v : null;
}
function secOrNull(fd: FormData, key: string, max: number): number | null {
  const n = intOrNull(fd, key);
  return n !== null && n >= 0 && n <= max ? n : null;
}
function itemPayload(fd: FormData) {
  return {
    sets: intOrNull(fd, "sets"), reps: sOrNull(fd, "reps", 40), suggested_load: sOrNull(fd, "suggested_load", 40),
    rest_seconds: intOrNull(fd, "rest_seconds"), instructions: sOrNull(fd, "instructions", 1000),
    hz: sOrNull(fd, "hz", 40), contraction_type: contractionOrNull(fd),
    on_sec: secOrNull(fd, "on_sec", 600), off_sec: secOrNull(fd, "off_sec", 600), iso_sec: secOrNull(fd, "iso_sec", 3600)
  };
}

export async function createTemplate(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const name = s(fd, "name", 80);
  const category = s(fd, "category", 20);
  if (!name) flash(LIST, "Dê um nome ao treino.", "erro");
  if (!isTemplateCategory(category)) flash(LIST, "Escolha a categoria do treino.", "erro");
  const { data, error } = await supabase.from("workout_templates").insert({ admin_id: user.id, name, category }).select("id").single();
  if (error || !data) flash(LIST, "Erro: " + (error?.message || "não foi possível criar."), "erro");
  revalidatePath(LIST);
  flash(edit(data.id), "Treino criado! Agora adicione os exercícios.");
}

export async function updateTemplate(id: string, fd: FormData) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) flash(LIST, "Treino inválido.", "erro");
  const name = s(fd, "name", 80);
  const category = s(fd, "category", 20);
  if (!name || !isTemplateCategory(category)) flash(edit(id), "Informe o nome e a categoria.", "erro");
  const { error } = await supabase.from("workout_templates").update({ name, category, description: sOrNull(fd, "description", 1000), active: s(fd, "active") !== "false" }).eq("id", id);
  if (error) flash(edit(id), "Erro: " + error.message, "erro");
  revalidatePath(LIST); revalidatePath(edit(id)); revalidatePath("/aluno/treinos");
  flash(edit(id), "Treino atualizado.");
}

export async function deleteTemplate(id: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) flash(LIST, "Treino inválido.", "erro");
  const { error } = await supabase.from("workout_templates").delete().eq("id", id);
  if (error) flash(edit(id), "Erro: " + error.message, "erro");
  revalidatePath(LIST); revalidatePath("/aluno/treinos");
  flash(LIST, "Treino excluído da biblioteca. As fichas já lançadas para alunos continuam.");
}

export async function addTemplateItem(templateId: string, fd: FormData) {
  const { supabase } = await requireAdmin();
  const ids = [...new Set(fd.getAll("exercise_id").map(v => String(v)).filter(isUuid))].slice(0, 60);
  if (!isUuid(templateId) || ids.length === 0) flash(edit(templateId), "Selecione pelo menos um exercício.", "erro");
  const { data: last } = await supabase.from("workout_template_items").select("sort_order").eq("template_id", templateId).order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const base = (last?.sort_order ?? -1) + 1;
  const payload = ids.length > 1 ? {} : itemPayload(fd);
  const { error } = await supabase.from("workout_template_items").insert(ids.map((exerciseId, i) => ({ ...payload, template_id: templateId, exercise_id: exerciseId, sort_order: base + i })));
  if (error) flash(edit(templateId), "Erro: " + error.message, "erro");
  revalidatePath(edit(templateId)); revalidatePath(LIST); revalidatePath("/aluno/treinos");
  flash(`${edit(templateId)}#adicionar`, ids.length > 1 ? `${ids.length} exercícios adicionados. Preencha séries e repetições de cada um.` : "Exercício adicionado.");
}

export async function updateTemplateItem(templateId: string, itemId: string, fd: FormData) {
  const { supabase } = await requireAdmin();
  if (!isUuid(templateId) || !isUuid(itemId)) flash(LIST, "Item inválido.", "erro");
  const { error } = await supabase.from("workout_template_items").update(itemPayload(fd)).eq("id", itemId).eq("template_id", templateId);
  if (error) flash(edit(templateId), "Erro: " + error.message, "erro");
  revalidatePath(edit(templateId)); revalidatePath("/aluno/treinos");
  flash(edit(templateId), "Exercício atualizado.");
}

export async function moveTemplateItem(templateId: string, itemId: string, dir: "up" | "down") {
  const { supabase } = await requireAdmin();
  if (!isUuid(templateId) || !isUuid(itemId)) flash(LIST, "Item inválido.", "erro");
  const { data } = await supabase.from("workout_template_items").select("id").eq("template_id", templateId).order("sort_order").order("created_at");
  const ids = ((data || []) as { id: string }[]).map(r => r.id);
  const i = ids.indexOf(itemId);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i >= 0 && j >= 0 && j < ids.length) {
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await Promise.all(ids.map((id, n) => supabase.from("workout_template_items").update({ sort_order: n }).eq("id", id)));
  }
  revalidatePath(edit(templateId)); revalidatePath("/aluno/treinos");
}

export async function removeTemplateItem(templateId: string, itemId: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(templateId) || !isUuid(itemId)) flash(LIST, "Item inválido.", "erro");
  await supabase.from("workout_template_items").delete().eq("id", itemId).eq("template_id", templateId);
  revalidatePath(edit(templateId)); revalidatePath(LIST); revalidatePath("/aluno/treinos");
  flash(edit(templateId), "Exercício removido do treino.");
}

/** Lança uma cópia do treino na ficha de um aluno (a ficha passa a ser individual e pode ser ajustada). */
export async function launchTemplate(templateId: string, fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const studentId = s(fd, "student_id");
  if (!isUuid(templateId)) flash(LIST, "Treino inválido.", "erro");
  if (!isUuid(studentId)) flash(edit(templateId), "Selecione o aluno.", "erro");
  const { data: t } = await supabase.from("workout_templates").select("name, description").eq("id", templateId).maybeSingle();
  if (!t) flash(LIST, "Treino não encontrado.", "erro");
  const { data: items } = await supabase.from("workout_template_items").select("*").eq("template_id", templateId).order("sort_order").order("created_at");
  const { data: plan, error } = await supabase.from("workout_plans").insert({ admin_id: user.id, student_id: studentId, name: t!.name, notes: t!.description, active: true }).select("id").single();
  if (error || !plan) flash(edit(templateId), "Erro: " + (error?.message || "não foi possível criar a ficha."), "erro");
  const list = (items || []) as { exercise_id: string; sets: number | null; reps: string | null; suggested_load: string | null; rest_seconds: number | null; instructions: string | null; hz: string | null; contraction_type: string | null; on_sec: number | null; off_sec: number | null; iso_sec: number | null }[];
  if (list.length) {
    const { error: e2 } = await supabase.from("workout_plan_items").insert(list.map((i, n) => ({
      plan_id: plan!.id, exercise_id: i.exercise_id, sort_order: n, sets: i.sets, reps: i.reps, suggested_load: i.suggested_load,
      rest_seconds: i.rest_seconds, instructions: i.instructions, hz: i.hz, contraction_type: i.contraction_type, on_sec: i.on_sec, off_sec: i.off_sec, iso_sec: i.iso_sec
    })));
    if (e2) flash(`/admin/treinos/fichas/${plan!.id}`, "Ficha criada, mas houve erro ao copiar os exercícios: " + e2.message, "erro");
  }
  revalidatePath("/admin/treinos");
  flash(`/admin/treinos/fichas/${plan!.id}`, "Treino lançado na ficha do aluno. Ajuste o que precisar.");
}
