"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { firstName } from "@/lib/format";
import { buildReport, type HistSession, type Report, type SaveItem } from "@/lib/workout-report";

export type SaveInput = {
  planId: string; startedAt: number; notes: string | null;
  items: {
    planItemId: string | null; exerciseId: string; name: string; setsPlanned: number;
    sets: number | null; loadKg: number | null; reps: number | null; isTime: boolean;
    hr: number | null; speed: string | null; rpe: number | null; notes: string | null;
  }[];
};
export type SaveResult = { ok: true; report: Report } | { ok: false; error: string };

const SPEEDS = ["Lenta", "Controlada", "Moderada", "Rápida", "Explosiva"];
const clampNum = (v: unknown, min: number, max: number, decimals = 0): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
};
const text = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** Salva o treino conduzido pelo personal e devolve o relatório de evolução (vs treino anterior e vs mês). */
export async function saveTrainerWorkout(studentId: string, input: SaveInput): Promise<SaveResult> {
  try {
    if (!isUuid(studentId) || !input || !isUuid(input.planId) || !Array.isArray(input.items)) return { ok: false, error: "Dados inválidos." };
    const { supabase, user } = await requireAdmin();

    const { data: student } = await supabase.from("students").select("id, full_name").eq("id", studentId).maybeSingle();
    if (!student) return { ok: false, error: "Aluno não encontrado." };
    const { data: plan } = await supabase.from("workout_plans").select("id, name, student_id").eq("id", input.planId).maybeSingle();
    if (!plan || (plan as { student_id: string }).student_id !== studentId) return { ok: false, error: "Ficha não encontrada para este aluno." };

    // só aceita exercícios que realmente fazem parte da ficha
    const { data: planItems } = await supabase.from("workout_plan_items").select("exercise_id, sets, exercises(name)").eq("plan_id", input.planId);
    const allowed = new Map<string, string>();
    for (const pi of (planItems || []) as unknown as { exercise_id: string; exercises: { name: string } | null }[]) allowed.set(pi.exercise_id, pi.exercises?.name || "Exercício");

    const items: SaveItem[] = [];
    for (const raw of input.items.slice(0, 60)) {
      if (!raw || !isUuid(raw.exerciseId) || !allowed.has(raw.exerciseId)) continue;
      const it: SaveItem = {
        planItemId: isUuid(raw.planItemId) ? raw.planItemId : null, exerciseId: raw.exerciseId, name: allowed.get(raw.exerciseId) || "Exercício",
        setsPlanned: clampNum(raw.setsPlanned, 0, 50) ?? 0, sets: clampNum(raw.sets, 0, 50),
        loadKg: clampNum(raw.loadKg, 0, 2000, 2), reps: clampNum(raw.reps, 0, 3600), isTime: !!raw.isTime,
        hr: clampNum(raw.hr, 30, 260), speed: typeof raw.speed === "string" && SPEEDS.includes(raw.speed) ? raw.speed : null,
        rpe: clampNum(raw.rpe, 1, 10), notes: text(raw.notes, 500)
      };
      if (it.sets === null && it.loadKg === null && it.reps === null && it.hr === null && it.rpe === null && !it.speed && !it.notes) continue;
      items.push(it);
    }
    if (items.length === 0) return { ok: false, error: "Registre ao menos um exercício antes de concluir." };

    const now = new Date();
    const startedMs = Number(input.startedAt);
    const startedAt = Number.isFinite(startedMs) && startedMs > now.getTime() - 12 * 3600_000 && startedMs <= now.getTime() ? new Date(startedMs) : null;
    const duration = startedAt ? Math.min(599, Math.max(1, Math.round((now.getTime() - startedAt.getTime()) / 60_000))) : null;
    const rpes = items.map(i => i.rpe).filter((x): x is number => x !== null);
    const effort = rpes.length ? Math.min(10, Math.max(1, Math.round(rpes.reduce((a, b) => a + b, 0) / rpes.length))) : null;

    // histórico (antes de inserir a sessão nova)
    const { data: histData } = await supabase.from("workout_sessions")
      .select("id, plan_id, completed_at, duration_minutes, effort, workout_session_items(exercise_id, exercise_name, completed, actual_load, actual_reps, sets_done, load_kg, reps_done, is_time, hr_bpm, speed, rpe)")
      .eq("student_id", studentId).order("completed_at", { ascending: false }).limit(60);
    const history = (histData || []) as unknown as HistSession[];

    const { data: session, error } = await supabase.from("workout_sessions").insert({
      student_id: studentId, admin_id: user.id, plan_id: input.planId, plan_name: (plan as { name: string }).name,
      started_at: startedAt ? startedAt.toISOString() : null, completed_at: now.toISOString(),
      duration_minutes: duration, effort, notes: text(input.notes, 1000), trainer_led: true
    }).select("id").single();
    if (error || !session) return { ok: false, error: "Não foi possível salvar o treino agora. Tente novamente." };
    const sessionId = (session as { id: string }).id;

    const { error: itemsError } = await supabase.from("workout_session_items").insert(items.map(i => ({
      session_id: sessionId, exercise_id: i.exerciseId, exercise_name: i.name,
      completed: i.setsPlanned > 0 ? (i.sets ?? 0) >= i.setsPlanned : true,
      actual_load: i.loadKg !== null ? `${i.loadKg} kg` : null,
      actual_reps: i.reps !== null ? `${i.reps}${i.isTime ? "s" : ""}` : null,
      sets_done: i.sets, load_kg: i.loadKg, reps_done: i.reps, is_time: i.isTime, hr_bpm: i.hr, speed: i.speed, rpe: i.rpe,
      notes: i.notes
    })));
    if (itemsError) {
      await supabase.from("workout_sessions").delete().eq("id", sessionId); // não deixa sessão pela metade
      return { ok: false, error: "Não foi possível salvar as métricas do treino. Tente novamente." };
    }

    const report = buildReport({
      sessionId, planId: input.planId, planName: (plan as { name: string }).name, nowISO: now.toISOString(),
      studentFirstName: firstName((student as { full_name: string }).full_name), durationMinutes: duration, items, history
    });
    revalidatePath(`/admin/alunos/${studentId}`);
    revalidatePath("/admin");
    return { ok: true, report };
  } catch {
    return { ok: false, error: "Algo deu errado ao salvar. Tente novamente." };
  }
}
