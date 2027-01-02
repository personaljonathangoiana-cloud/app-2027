"use server";
import { revalidatePath } from "next/cache";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { checkPlanPenultimate } from "@/lib/plan-alerts";
import { remotePlanIds } from "@/lib/remote-training";
import { validWorkout, workoutFullTitle, workoutKey, type WorkoutsPlan } from "@/lib/plan-workouts";
import { CONTRACTION_VALUES } from "@/lib/contraction";
import { isUuid } from "@/lib/forms";
import { firstName } from "@/lib/format";
import { buildReport, type HistSession, type Planned, type SaveItem } from "@/lib/workout-report";
import type { SaveInput, SaveResult } from "@/app/admin/alunos/[id]/treino-actions";

const SPEEDS = ["Lenta", "Controlada", "Moderada", "Rápida", "Explosiva"];
const clampNum = (v: unknown, min: number, max: number, decimals = 0): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
};
const text = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** O aluno em treino à distância conclui o treino: salva séries, cargas e repetições, devolve o relatório e avisa o personal. */
export async function saveRemoteWorkout(input: SaveInput): Promise<SaveResult> {
  try {
    const ctx = await requireStudent();
    if (!input || !isUuid(input.planId) || !Array.isArray(input.items)) return { ok: false, error: "Dados inválidos." };
    const db = createServiceClient();
    const studentId = ctx.student.id;
    const remote = await remotePlanIds(db, studentId);
    if (!remote.has(input.planId)) return { ok: false, error: "Esta ficha não está liberada para treino à distância." };

    const { data: plan } = await db.from("workout_plans").select("id, name, student_id, workouts, workout_names").eq("id", input.planId).eq("student_id", studentId).maybeSingle();
    if (!plan) return { ok: false, error: "Ficha não encontrada." };
    const workoutNo = validWorkout(plan as WorkoutsPlan, input.workoutNo);
    if (!workoutNo) return { ok: false, error: "Este treino não existe mais na ficha. Atualize a tela." };
    const planTitle = workoutFullTitle(plan as WorkoutsPlan, workoutNo);

    const { data: planItems } = await db.from("workout_plan_items").select("*, exercises(name)").eq("plan_id", input.planId).eq("workout_no", workoutNo);
    const allowed = new Map<string, string>();
    const prescribed = new Map<string, Planned>();
    for (const pi of (planItems || []) as unknown as { exercise_id: string; sets: number | null; reps: string | null; suggested_load: string | null; rest_seconds: number | null; hz?: string | null; on_sec?: number | null; off_sec?: number | null; iso_sec?: number | null; exercises: { name: string } | null }[]) {
      allowed.set(pi.exercise_id, pi.exercises?.name || "Exercício");
      prescribed.set(pi.exercise_id, { sets: pi.sets ?? null, reps: pi.reps ?? null, load: pi.suggested_load ?? null, rest: pi.rest_seconds ?? null, hz: pi.hz ?? null, onSec: pi.on_sec ?? null, offSec: pi.off_sec ?? null, isoSec: pi.iso_sec ?? null } as Planned);
    }

    const items: SaveItem[] = [];
    for (const raw of input.items.slice(0, 60)) {
      if (!raw || !isUuid(raw.exerciseId) || !allowed.has(raw.exerciseId)) continue;
      const it: SaveItem = {
        planItemId: isUuid(raw.planItemId) ? raw.planItemId : null, exerciseId: raw.exerciseId, name: allowed.get(raw.exerciseId) || "Exercício",
        setsPlanned: clampNum(raw.setsPlanned, 0, 50) ?? 0, sets: clampNum(raw.sets, 0, 50),
        loadKg: clampNum(raw.loadKg, 0, 2000, 2), reps: clampNum(raw.reps, 0, 3600), isTime: !!raw.isTime || raw.contraction === "iso",
        contraction: typeof raw.contraction === "string" && CONTRACTION_VALUES.includes(raw.contraction) ? raw.contraction : null,
        onSec: clampNum(raw.onSec, 0, 600), offSec: clampNum(raw.offSec, 0, 600), isoSec: clampNum(raw.isoSec, 0, 3600),
        hr: clampNum(raw.hr, 1, 400), speed: typeof raw.speed === "string" && SPEEDS.includes(raw.speed) ? raw.speed : null,
        rpe: clampNum(raw.rpe, 1, 10), notes: text(raw.notes, 500), planned: prescribed.get(raw.exerciseId),
        series: Array.isArray(raw.series) ? raw.series.slice(0, 50).map((s, k) => ({
          n: k + 1, load: clampNum(s?.load, 0, 2000, 2), reps: clampNum(s?.reps, 0, 3600), hz: clampNum(s?.hz, 1, 400),
          on: clampNum(s?.on, 0, 600), off: clampNum(s?.off, 0, 600), iso: clampNum(s?.iso, 0, 3600), done: s?.done === true
        })) : null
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

    const { data: histData } = await db.from("workout_sessions")
      .select("id, plan_id, workout_no, completed_at, duration_minutes, effort, workout_session_items(exercise_id, exercise_name, completed, actual_load, actual_reps, sets_done, load_kg, reps_done, is_time, hr_bpm, speed, rpe, contraction_type, sets_detail)")
      .eq("student_id", studentId).order("completed_at", { ascending: false }).limit(60);
    const history = ((histData || []) as unknown as (HistSession & { workout_no: number | null })[]).map(h => ({ ...h, plan_id: h.plan_id ? workoutKey(h.plan_id, h.workout_no) : null }));

    const { data: session, error } = await db.from("workout_sessions").insert({
      student_id: studentId, admin_id: ctx.adminId, plan_id: input.planId, workout_no: workoutNo, plan_name: planTitle,
      started_at: startedAt ? startedAt.toISOString() : null, completed_at: now.toISOString(),
      duration_minutes: duration, effort, notes: text(input.notes, 1000), trainer_led: false, remote: true
    }).select("id").single();
    if (error || !session) return { ok: false, error: "Não foi possível salvar o treino agora. Tente novamente." };
    const sessionId = (session as { id: string }).id;

    const { error: itemsError } = await db.from("workout_session_items").insert(items.map(i => ({
      session_id: sessionId, exercise_id: i.exerciseId, exercise_name: i.name,
      completed: i.setsPlanned > 0 ? (i.sets ?? 0) >= i.setsPlanned : true,
      actual_load: i.loadKg !== null ? `${i.loadKg} kg` : null,
      actual_reps: i.reps !== null ? `${i.reps}${i.isTime ? "s" : ""}` : null,
      sets_done: i.sets, load_kg: i.loadKg, reps_done: i.reps, is_time: i.isTime, hr_bpm: i.hr, speed: i.speed, rpe: i.rpe, contraction_type: i.contraction ?? null,
      on_sec: i.onSec ?? null, off_sec: i.offSec ?? null, iso_sec: i.isoSec ?? null,
      notes: i.notes, sets_detail: i.series && i.series.length ? i.series : null,
      planned_sets: i.planned?.sets ?? null, planned_reps: i.planned?.reps ?? null, planned_load: i.planned?.load ?? null,
      planned_rest: i.planned?.rest ?? null, planned_hz: i.planned?.hz ?? null
    })));
    if (itemsError) {
      await db.from("workout_sessions").delete().eq("id", sessionId);
      return { ok: false, error: "Não foi possível salvar as métricas do treino. Tente novamente." };
    }

    await checkPlanPenultimate(db, ctx.adminId, studentId, input.planId);
    const who = ctx.student.full_name || "O aluno";
    try {
      const done = items.filter(i => (i.sets ?? 0) > 0).length;
      await db.from("admin_alerts").upsert({
        admin_id: ctx.adminId, student_id: studentId, kind: "treino_distancia",
        title: `${firstName(who)} concluiu um treino à distância`,
        body: `${planTitle}: ${done} de ${items.length} exercícios registrados${duration ? `, em ${duration} min` : ""}. Abra o aluno para ver cargas e repetições.`,
        url: `/admin/alunos/${studentId}`, ref: `treino-distancia-${sessionId}`
      }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
    } catch { /* o aviso não pode atrapalhar o registro */ }

    const report = buildReport({
      sessionId, planId: workoutKey(input.planId, workoutNo), planName: planTitle, nowISO: now.toISOString(),
      studentFirstName: firstName(who), studentName: who,
      plannedCount: (planItems || []).length, durationMinutes: duration, items, history
    });
    report.classNo = null;
    revalidatePath("/aluno/inicio");
    revalidatePath("/aluno/treinos");
    revalidatePath(`/admin/alunos/${studentId}`);
    revalidatePath("/admin");
    return { ok: true, report, retro: null };
  } catch {
    return { ok: false, error: "Algo deu errado ao salvar. Tente novamente." };
  }
}
