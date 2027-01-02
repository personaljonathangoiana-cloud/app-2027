"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireAdmin } from "@/lib/auth";
import { notifyStudents } from "@/lib/notify";
import { flash, intOrNull, isUuid, list, s, sOrNull } from "@/lib/forms";
import { MUSCLE_IDS } from "@/lib/muscles";
import { MAX_WORKOUTS, planWorkouts, validWorkout, workoutLetter } from "@/lib/plan-workouts";
import { CONTRACTION_VALUES } from "@/lib/contraction";
import { FOCUS_OPTIONS } from "@/lib/format";
import { STARTER_EXERCISES } from "@/lib/starter-exercises";

/* ------------------------------ Exercícios ------------------------------ */
function exercisePayload(fd: FormData, adminId: string) {
  const muscles = (k: string) => list(fd, k).filter(m => MUSCLE_IDS.includes(m));
  const videoPath = s(fd, "video_path", 300);
  const videoUrl = s(fd, "video_url", 500);
  return {
    name: s(fd, "name", 120),
    description: sOrNull(fd, "description", 3000),
    category: sOrNull(fd, "category", 60),
    equipment: sOrNull(fd, "equipment", 120),
    primary_muscles: muscles("primary"),
    secondary_muscles: muscles("secondary"),
    stabilizer_muscles: muscles("stabilizer"),
    // Só aceita caminhos dentro da pasta do próprio personal
    video_path: videoPath && videoPath.startsWith(`${adminId}/`) && !videoPath.includes("..") ? videoPath : null,
    video_url: /^https:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com|drive\.google\.com|instagram\.com)\//i.test(videoUrl) ? videoUrl : null
  };
}

export async function createExercise(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const data = exercisePayload(fd, user.id);
  if (data.name.length < 2) flash("/admin/treinos/exercicios/novo", "Informe o nome do exercício.", "erro");
  const { error } = await supabase.from("exercises").insert({ ...data, admin_id: user.id });
  if (error) flash("/admin/treinos/exercicios/novo", "Erro ao salvar: " + error.message, "erro");
  revalidatePath("/admin/treinos/exercicios");
  flash("/admin/treinos/exercicios", `Exercício “${data.name}” cadastrado.`);
}

export async function updateExercise(id: string, fd: FormData) {
  const { supabase, user } = await requireAdmin();
  if (!isUuid(id)) flash("/admin/treinos/exercicios", "Exercício inválido.", "erro");
  const data = exercisePayload(fd, user.id);
  const { data: old } = await supabase.from("exercises").select("video_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("exercises").update(data).eq("id", id);
  if (error) flash(`/admin/treinos/exercicios/${id}`, "Erro ao salvar: " + error.message, "erro");
  if (old?.video_path && old.video_path !== data.video_path) await supabase.storage.from("exercise-videos").remove([old.video_path]);
  revalidatePath("/admin/treinos/exercicios");
  flash("/admin/treinos/exercicios", "Exercício atualizado.");
}

export async function deleteExercise(id: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) flash("/admin/treinos/exercicios", "Exercício inválido.", "erro");
  const { data: ex } = await supabase.from("exercises").select("video_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("exercises").delete().eq("id", id);
  if (error) {
    const inUse = error.code === "23503";
    flash(`/admin/treinos/exercicios/${id}`, inUse ? "Este exercício está em uma ou mais fichas. Remova-o das fichas antes de excluir." : "Erro ao excluir: " + error.message, "erro");
  }
  if (ex?.video_path) await supabase.storage.from("exercise-videos").remove([ex.video_path]);
  revalidatePath("/admin/treinos/exercicios");
  flash("/admin/treinos/exercicios", "Exercício excluído.");
}

/** Cadastra uma biblioteca inicial de exercícios comuns (ignora nomes já existentes). */
export async function seedExercises() {
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("exercises").select("name");
  const existing = new Set((data || []).map((e: { name: string }) => e.name.toLowerCase()));
  const toInsert = STARTER_EXERCISES.filter(e => !existing.has(e.name.toLowerCase())).map(e => ({ ...e, admin_id: user.id }));
  if (toInsert.length) {
    const { error } = await supabase.from("exercises").insert(toInsert);
    if (error) flash("/admin/treinos/exercicios", "Erro: " + error.message, "erro");
  }
  revalidatePath("/admin/treinos/exercicios");
  flash("/admin/treinos/exercicios", `${toInsert.length} exercícios adicionados à biblioteca.`);
}

/* -------------------------------- Fichas -------------------------------- */
/** Endereço da ficha mantendo a aba do treino (A, B, C...) em que o personal estava (lida do endereço de origem da ação). */
async function planPath(planId: string): Promise<string> {
  try {
    const ref = (await headers()).get("referer") || "";
    const w = new URL(ref).searchParams.get("treino");
    if (w && /^([1-9]|10)$/.test(w)) return `/admin/treinos/fichas/${planId}?treino=${w}`;
  } catch { /* sem referer */ }
  return `/admin/treinos/fichas/${planId}`;
}
const inRange = (n: number | null): number => (n && n >= 1 && n <= MAX_WORKOUTS ? n : 1);

const FOCUS_VALUES = FOCUS_OPTIONS.map(f => f.value);
function planPayload(fd: FormData) {
  const focus = s(fd, "focus");
  return {
    name: s(fd, "name", 80),
    focus: FOCUS_VALUES.includes(focus) ? focus : "outro",
    notes: sOrNull(fd, "notes", 3000),
    sort_order: intOrNull(fd, "sort_order") ?? 0,
    workouts: inRange(intOrNull(fd, "workouts")),
    remote: s(fd, "remote") === "true" ? true : s(fd, "remote") === "false" ? false : null,
    total_sessions: (() => { const t = intOrNull(fd, "total_sessions"); return t && t >= 2 && t <= 1000 ? t : null; })()
  };
}

export async function createPlan(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const studentId = s(fd, "student_id");
  if (!isUuid(studentId)) flash("/admin/treinos/fichas/nova", "Selecione o aluno.", "erro");
  const data = planPayload(fd);
  if (!data.name) flash(`/admin/treinos/fichas/nova?aluno=${studentId}`, "Dê um nome à ficha (ex.: Janeiro 2027).", "erro");
  const { data: created, error } = await supabase.from("workout_plans").insert({ ...data, student_id: studentId, admin_id: user.id, active: true }).select("id").single();
  if (error || !created) flash(`/admin/treinos/fichas/nova?aluno=${studentId}`, "Erro: " + (error?.message || ""), "erro");
  revalidatePath("/admin/treinos");
  flash(`/admin/treinos/fichas/${created.id}`, data.workouts > 1 ? "Ficha criada! Agora monte cada treino nas abas A, B, C..." : "Ficha criada! Agora adicione os exercícios.");
}

export async function updatePlan(id: string, fd: FormData) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) flash("/admin/treinos", "Ficha inválida.", "erro");
  const data = planPayload(fd);
  // diminuir a quantidade não pode esconder treino montado
  const { data: extra } = await supabase.from("workout_plan_items").select("workout_no").eq("plan_id", id).gt("workout_no", data.workouts).order("workout_no", { ascending: false }).limit(1);
  if (extra?.length) flash(await planPath(id), `O Treino ${workoutLetter(extra[0].workout_no)} tem exercícios. Remova-os antes de diminuir a quantidade de treinos.`, "erro");
  const { error } = await supabase.from("workout_plans").update({ ...data, active: s(fd, "active") !== "false" }).eq("id", id);
  if (error) flash(`/admin/treinos/fichas/${id}`, "Erro: " + error.message, "erro");
  revalidatePath(`/admin/treinos/fichas/${id}`);
  flash(await planPath(id), "Ficha atualizada.");
}

export async function deletePlan(id: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) flash("/admin/treinos", "Ficha inválida.", "erro");
  const { data: plan } = await supabase.from("workout_plans").select("student_id").eq("id", id).maybeSingle();
  await supabase.from("workout_plans").delete().eq("id", id);
  revalidatePath("/admin/treinos");
  flash(plan ? `/admin/alunos/${plan.student_id}` : "/admin/treinos", "Ficha excluída.");
}

export async function duplicatePlan(id: string, fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const target = s(fd, "student_id");
  if (!isUuid(id) || !isUuid(target)) flash(`/admin/treinos/fichas/${id}`, "Selecione o aluno de destino.", "erro");
  const { data: plan } = await supabase.from("workout_plans").select("*").eq("id", id).maybeSingle();
  if (!plan) flash("/admin/treinos", "Ficha não encontrada.", "erro");
  const { data: created, error } = await supabase.from("workout_plans").insert({
    admin_id: user.id, student_id: target, name: plan.name, focus: plan.focus, weekday: plan.weekday, notes: plan.notes, sort_order: plan.sort_order, total_sessions: plan.total_sessions ?? null, workouts: plan.workouts ?? 1, workout_names: plan.workout_names ?? [], workout_days: plan.workout_days ?? [], active: true
  }).select("id").single();
  if (error || !created) flash(`/admin/treinos/fichas/${id}`, "Erro ao duplicar: " + (error?.message || ""), "erro");
  const { data: items } = await supabase.from("workout_plan_items").select("*").eq("plan_id", id);
  if (items?.length) await supabase.from("workout_plan_items").insert(items.map((i: Record<string, unknown>) => {
    const { id: _id, plan_id: _plan, created_at: _created, ...rest } = i; // eslint-disable-line @typescript-eslint/no-unused-vars
    return { ...rest, plan_id: created.id };
  }));
  revalidatePath("/admin/treinos");
  flash(`/admin/treinos/fichas/${created.id}`, "Ficha duplicada. Ajuste o que precisar para o novo aluno.");
}

function itemPayload(fd: FormData) {
  return {
    sets: intOrNull(fd, "sets"),
    reps: sOrNull(fd, "reps", 40),
    suggested_load: sOrNull(fd, "suggested_load", 40),
    rest_seconds: intOrNull(fd, "rest_seconds"),
    instructions: sOrNull(fd, "instructions", 1000),
    ...(sOrNull(fd, "hz", 40) ? { hz: sOrNull(fd, "hz", 40) } : {}), // só envia se preenchido (não exige a coluna para o resto)
    ...(contractionOrNull(fd) ? { contraction_type: contractionOrNull(fd) } : {}),
    on_sec: secOrNull(fd, "on_sec", 600), off_sec: secOrNull(fd, "off_sec", 600), iso_sec: secOrNull(fd, "iso_sec", 3600)
  };
}
function secOrNull(fd: FormData, key: string, max: number): number | null {
  const n = intOrNull(fd, key);
  return n !== null && n >= 0 && n <= max ? n : null;
}
function contractionOrNull(fd: FormData): string | null {
  const v = String(fd.get("contraction_type") ?? "");
  return CONTRACTION_VALUES.includes(v) ? v : null;
}

export async function addPlanItem(planId: string, fd: FormData) {
  const { supabase } = await requireAdmin();
  const ids = [...new Set(fd.getAll("exercise_id").map(v => String(v)).filter(isUuid))].slice(0, 60);
  if (!isUuid(planId) || ids.length === 0) flash(await planPath(planId), "Selecione pelo menos um exercício.", "erro");
  const workout_no = inRange(intOrNull(fd, "workout_no"));
  const { data: last } = await supabase.from("workout_plan_items").select("sort_order").eq("plan_id", planId).eq("workout_no", workout_no).order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const base = (last?.sort_order ?? -1) + 1;
  // vários de uma vez: entram só os exercícios; séries/repetições são preenchidas depois em cada um
  const payload = ids.length > 1 ? {} : itemPayload(fd);
  const { error } = await supabase.from("workout_plan_items").insert(ids.map((exerciseId, i) => ({ ...payload, plan_id: planId, workout_no, exercise_id: exerciseId, sort_order: base + i })));
  if (error) flash(await planPath(planId), "Erro: " + error.message, "erro");
  revalidatePath(`/admin/treinos/fichas/${planId}`);
  flash(`${await planPath(planId)}#adicionar`, ids.length > 1 ? `${ids.length} exercícios adicionados. Preencha séries e repetições de cada um.` : "Exercício adicionado.");
}

/** Ajusta a musculatura só deste exercício nesta ficha (a biblioteca não muda). Igual à biblioteca = volta ao padrão. */
export async function updateItemMuscles(planId: string, itemId: string, fd: FormData) {
  const { supabase } = await requireAdmin();
  if (!isUuid(planId) || !isUuid(itemId)) flash("/admin/treinos", "Exercício inválido.", "erro");
  const muscles = (k: string) => list(fd, k).filter(m => MUSCLE_IDS.includes(m));
  const primary = muscles("primary");
  const secondary = muscles("secondary").filter(m => !primary.includes(m));
  const stabilizer = muscles("stabilizer").filter(m => !primary.includes(m) && !secondary.includes(m));
  const { data: item } = await supabase.from("workout_plan_items").select("exercise_id").eq("id", itemId).eq("plan_id", planId).maybeSingle();
  const { data: lib } = item ? await supabase.from("exercises").select("primary_muscles, secondary_muscles, stabilizer_muscles").eq("id", item.exercise_id).maybeSingle() : { data: null };
  const same = (a: string[] | null | undefined, b: string[]) => [...(a || [])].sort().join() === [...b].sort().join();
  const isDefault = !!lib && same(lib.primary_muscles, primary) && same(lib.secondary_muscles, secondary) && same(lib.stabilizer_muscles, stabilizer);
  const patch = isDefault ? { primary_muscles: null, secondary_muscles: null, stabilizer_muscles: null } : { primary_muscles: primary, secondary_muscles: secondary, stabilizer_muscles: stabilizer };
  const { error } = await supabase.from("workout_plan_items").update(patch).eq("id", itemId).eq("plan_id", planId);
  if (error) flash(await planPath(planId), "Erro: " + error.message, "erro");
  revalidatePath(`/admin/treinos/fichas/${planId}`);
  flash(await planPath(planId), isDefault ? "Musculatura igual à da biblioteca (padrão)." : "Musculatura ajustada só nesta ficha.");
}

/** Volta a musculatura deste exercício na ficha para a da biblioteca. */
export async function resetItemMuscles(planId: string, itemId: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(planId) || !isUuid(itemId)) flash("/admin/treinos", "Exercício inválido.", "erro");
  await supabase.from("workout_plan_items").update({ primary_muscles: null, secondary_muscles: null, stabilizer_muscles: null }).eq("id", itemId).eq("plan_id", planId);
  revalidatePath(`/admin/treinos/fichas/${planId}`);
  flash(await planPath(planId), "Musculatura voltou ao padrão da biblioteca.");
}

export async function updatePlanItem(planId: string, itemId: string, fd: FormData) {
  const { supabase } = await requireAdmin();
  if (!isUuid(planId) || !isUuid(itemId)) flash("/admin/treinos", "Item inválido.", "erro");
  const { error } = await supabase.from("workout_plan_items").update({ ...itemPayload(fd), hz: sOrNull(fd, "hz", 40), contraction_type: contractionOrNull(fd) }).eq("id", itemId).eq("plan_id", planId);
  if (error) flash(await planPath(planId), "Erro: " + error.message, "erro");
  revalidatePath(`/admin/treinos/fichas/${planId}`);
  flash(await planPath(planId), "Exercício atualizado.");
}

export async function removePlanItem(planId: string, itemId: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(planId) || !isUuid(itemId)) flash("/admin/treinos", "Item inválido.", "erro");
  await supabase.from("workout_plan_items").delete().eq("id", itemId).eq("plan_id", planId);
  revalidatePath(`/admin/treinos/fichas/${planId}`);
  flash(await planPath(planId), "Exercício removido da ficha.");
}

export async function movePlanItem(planId: string, itemId: string, direction: "up" | "down") {
  const { supabase } = await requireAdmin();
  if (!isUuid(planId) || !isUuid(itemId)) return;
  const { data: cur } = await supabase.from("workout_plan_items").select("workout_no").eq("id", itemId).eq("plan_id", planId).maybeSingle();
  const no = (cur as { workout_no: number | null } | null)?.workout_no ?? 1;
  const { data } = await supabase.from("workout_plan_items").select("id, sort_order").eq("plan_id", planId).eq("workout_no", no).order("sort_order").order("created_at");
  const items = (data || []) as { id: string; sort_order: number | null }[];
  const idx = items.findIndex(i => i.id === itemId);
  const swap = direction === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || swap < 0 || swap >= items.length) return;
  [items[idx], items[swap]] = [items[swap], items[idx]];
  await Promise.all(items.map((it, i) => it.sort_order === i ? null : supabase.from("workout_plan_items").update({ sort_order: i }).eq("id", it.id)));
  revalidatePath(`/admin/treinos/fichas/${planId}`);
}


/** Nome e dia de referência de um treino da ficha (A, B, C...). O dia é só lembrete: quem manda é a sequência. */
export async function updateWorkoutInfo(planId: string, no: number, fd: FormData) {
  const { supabase } = await requireAdmin();
  if (!isUuid(planId)) flash("/admin/treinos", "Ficha inválida.", "erro");
  const { data: plan } = await supabase.from("workout_plans").select("workouts, workout_names, workout_days").eq("id", planId).maybeSingle();
  if (!plan || !validWorkout(plan, no)) flash("/admin/treinos", "Treino inválido.", "erro");
  const put = (arr: string[] | null, v: string) => Array.from({ length: planWorkouts(plan!) }, (_, i) => (i === no - 1 ? v : arr?.[i] || ""));
  const patch = { workout_names: put(plan!.workout_names, s(fd, "workout_name", 60)), workout_days: put(plan!.workout_days, s(fd, "workout_day", 60)) };
  const { error } = await supabase.from("workout_plans").update(planWorkouts(plan!) === 1 ? { ...patch, weekday: null } : patch).eq("id", planId);
  if (error) flash(await planPath(planId), "Erro: " + error.message, "erro");
  revalidatePath(`/admin/treinos/fichas/${planId}`);
  flash(await planPath(planId), `Treino ${workoutLetter(no)} atualizado.`);
}

/** Começa um treino vazio como cópia de outro treino da mesma ficha. */
export async function copyWorkout(planId: string, to: number, fd: FormData) {
  const { supabase } = await requireAdmin();
  if (!isUuid(planId)) flash("/admin/treinos", "Ficha inválida.", "erro");
  const { data: plan } = await supabase.from("workout_plans").select("workouts").eq("id", planId).maybeSingle();
  const from = plan ? validWorkout(plan, intOrNull(fd, "from")) : null;
  if (!plan || !from || !validWorkout(plan, to) || from === to) flash(await planPath(planId), "Escolha de qual treino copiar.", "erro");
  const { count } = await supabase.from("workout_plan_items").select("id", { count: "exact", head: true }).eq("plan_id", planId).eq("workout_no", to);
  if (count) flash(await planPath(planId), `O Treino ${workoutLetter(to)} já tem exercícios.`, "erro");
  const { data: base } = await supabase.from("workout_plan_items").select("*").eq("plan_id", planId).eq("workout_no", from!).order("sort_order");
  if (base?.length) {
    const { error } = await supabase.from("workout_plan_items").insert(base.map((i: Record<string, unknown>) => {
      const { id: _id, created_at: _c, ...rest } = i; // eslint-disable-line @typescript-eslint/no-unused-vars
      return { ...rest, workout_no: to };
    }));
    if (error) flash(await planPath(planId), "Erro: " + error.message, "erro");
  }
  revalidatePath(`/admin/treinos/fichas/${planId}`);
  flash(await planPath(planId), `Treino ${workoutLetter(to)} começou como cópia do Treino ${workoutLetter(from!)}. Ajuste o que muda.`);
}

/** Avisa o aluno que a ficha está pronta. Só acontece quando o personal clica em "Publicar ficha". */
export async function publishPlan(planId: string) {
  const { supabase, user } = await requireAdmin();
  if (!isUuid(planId)) flash("/admin/treinos", "Ficha inválida.", "erro");
  const { data: plan } = await supabase.from("workout_plans").select("id, name, student_id").eq("id", planId).maybeSingle();
  const p = plan as { id: string; name: string; student_id: string } | null;
  if (!p) flash("/admin/treinos", "Ficha não encontrada.", "erro");
  const { count } = await supabase.from("workout_plan_items").select("id", { count: "exact", head: true }).eq("plan_id", planId);
  if (!count) flash(`/admin/treinos/fichas/${planId}`, "Adicione ao menos um exercício antes de publicar.", "erro");
  await supabase.from("workout_plans").update({ published_at: new Date().toISOString() }).eq("id", planId);
  await notifyStudents(user.id, [p!.student_id], { title: "💪 Nova ficha de treino", body: `${p!.name} já está disponível no seu app.`, kind: "aviso", url: "/aluno/treinos", ref: `ficha-${planId}` });
  revalidatePath(`/admin/treinos/fichas/${planId}`);
  flash(`/admin/treinos/fichas/${planId}`, "Ficha publicada e aluno avisado.");
}


/* ------------------- Salvamento automático da ficha (sem redirecionar) ------------------- */
type AutoRes = { ok: true } | { ok: false; error: string };

export async function autosavePlanItem(planId: string, itemId: string, fd: FormData): Promise<AutoRes> {
  const { supabase } = await requireAdmin();
  if (!isUuid(planId) || !isUuid(itemId)) return { ok: false, error: "Item inválido." };
  const { error } = await supabase.from("workout_plan_items").update({ ...itemPayload(fd), hz: sOrNull(fd, "hz", 40), contraction_type: contractionOrNull(fd) }).eq("id", itemId).eq("plan_id", planId);
  return error ? { ok: false, error: "Erro: " + error.message } : { ok: true };
}

export async function autosaveWorkoutInfo(planId: string, no: number, fd: FormData): Promise<AutoRes> {
  const { supabase } = await requireAdmin();
  if (!isUuid(planId)) return { ok: false, error: "Ficha inválida." };
  const { data: plan } = await supabase.from("workout_plans").select("workouts, workout_names, workout_days").eq("id", planId).maybeSingle();
  if (!plan || !validWorkout(plan, no)) return { ok: false, error: "Treino inválido." };
  const put = (arr: string[] | null, v: string) => Array.from({ length: planWorkouts(plan) }, (_, i) => (i === no - 1 ? v : arr?.[i] || ""));
  const patch = { workout_names: put(plan.workout_names, s(fd, "workout_name", 60)), workout_days: put(plan.workout_days, s(fd, "workout_day", 60)) };
  const { error } = await supabase.from("workout_plans").update(planWorkouts(plan) === 1 ? { ...patch, weekday: null } : patch).eq("id", planId);
  return error ? { ok: false, error: "Erro: " + error.message } : { ok: true };
}

export async function autosavePlan(id: string, fd: FormData): Promise<AutoRes> {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: "Ficha inválida." };
  const data = planPayload(fd);
  if (!data.name) return { ok: false, error: "Dê um nome à ficha." };
  const { data: extra } = await supabase.from("workout_plan_items").select("workout_no").eq("plan_id", id).gt("workout_no", data.workouts).order("workout_no", { ascending: false }).limit(1);
  if (extra?.length) return { ok: false, error: `O Treino ${workoutLetter(extra[0].workout_no)} tem exercícios. Remova-os antes de diminuir a quantidade de treinos.` };
  const { error } = await supabase.from("workout_plans").update({ ...data, active: s(fd, "active") !== "false" }).eq("id", id);
  return error ? { ok: false, error: "Erro: " + error.message } : { ok: true };
}
