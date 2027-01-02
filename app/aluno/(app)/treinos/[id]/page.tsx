import Link from "next/link";
import { contractionLabel } from "@/lib/contraction";
import { isCardio } from "@/lib/cardio";
import { notFound } from "next/navigation";
import { nextWorkout, planWorkouts, validWorkout, workoutFullTitle, workoutKey, workoutLetter, workoutNumbers } from "@/lib/plan-workouts";
import { doneWorkouts } from "@/lib/workout-sequence";
import { effectiveMuscles } from "@/lib/muscles";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/forms";
import { rows, type PlanItem } from "@/lib/types";
import WorkoutRunner, { type RunnerItem } from "@/components/workout-runner";
import { finishWorkout } from "@/app/aluno/actions";
import StartWorkout from "@/components/start-workout";
import { buildStartPlans } from "@/lib/start-workout-data";
import { remotePlanIds } from "@/lib/remote-training";
import type { ServerSupabase } from "@/lib/auth";

export const metadata = { title: "Treino" };

export default async function StudentWorkout({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ treino?: string }> }) {
  const { id } = await params;
  const { treino } = await searchParams;
  if (!isUuid(id)) notFound();
  const ctx = await requireStudent();
  const db = createServiceClient();
  // A ficha precisa ser do aluno logado e estar ativa
  const { data: plan } = await db.from("workout_plans").select("id, name, notes, focus, workouts, workout_names").eq("id", id).eq("student_id", ctx.student.id).eq("active", true).not("published_at", "is", null).maybeSingle();
  if (!plan) notFound();
  const { data } = await db.from("workout_plan_items").select("*, exercises(*)").eq("plan_id", id).order("sort_order").order("created_at");
  const allItems = rows<PlanItem>(data);
  const filled = workoutNumbers(plan).filter(n => allItems.some(i => (i.workout_no || 1) === n));
  const next = nextWorkout(filled.map(n => workoutKey(plan.id, n)), (await doneWorkouts(db, ctx.student.id, [plan.id])).map(d => d.key));
  const nextNo = filled.find(n => workoutKey(plan.id, n) === next) || 1;
  const viewNo = validWorkout(plan, treino) || nextNo;
  const items = allItems.filter(i => (i.workout_no || 1) === viewNo);

  const paths = items.map(i => i.exercises?.video_path).filter((p): p is string => !!p);
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data: urls } = await db.storage.from("exercise-videos").createSignedUrls(paths, 60 * 60 * 3);
    for (const u of urls || []) if (u.path && u.signedUrl) signed.set(u.path, u.signedUrl);
  }
  // Última carga usada em cada exercício (referência para o aluno)
  const { data: recent } = await db.from("workout_sessions").select("id").eq("student_id", ctx.student.id).order("completed_at", { ascending: false }).limit(15);
  const recentIds = rows<{ id: string }>(recent).map(r => r.id);
  const lastLoad = new Map<string, string>();
  if (recentIds.length) {
    const { data: lastItems } = await db.from("workout_session_items").select("session_id, exercise_id, actual_load").in("session_id", recentIds).not("actual_load", "is", null);
    const order = new Map(recentIds.map((sid, i) => [sid, i]));
    const sorted = rows<{ session_id: string; exercise_id: string; actual_load: string | null }>(lastItems).sort((a, b) => (order.get(a.session_id) ?? 99) - (order.get(b.session_id) ?? 99));
    for (const li of sorted) if (li.actual_load && !lastLoad.has(li.exercise_id)) lastLoad.set(li.exercise_id, li.actual_load);
  }

  // treino à distância: o aluno pode iniciar e registrar séries, cargas e repetições pelo próprio celular
  const isRemote = (await remotePlanIds(db, ctx.student.id)).has(plan.id);
  const remotePlans = isRemote ? (await buildStartPlans(db as unknown as ServerSupabase, ctx.student.id)).filter(p => p.planId === plan.id) : [];

  const runnerItems: RunnerItem[] = items.filter(i => i.exercises).map(i => ({
    id: i.id,
    exerciseId: i.exercise_id,
    name: i.exercises!.name,
    description: i.exercises!.description,
    equipment: i.exercises!.equipment,
    cardio: isCardio(i.exercises!.category),
    vars: [
      isCardio(i.exercises!.category) ? ["Ciclos", i.sets ? String(i.sets) : ""] : ["Séries", i.sets ? String(i.sets) : ""],
      isCardio(i.exercises!.category) ? ["Tempo de cada ciclo", i.reps || ""] : ["Repetições", i.reps || ""],
      ["Carga", i.suggested_load || ""],
      ["Descanso", i.rest_seconds ? `${i.rest_seconds}s` : ""],
      ["HTZ", i.hz || ""],
      ["Tempo ON", i.on_sec != null ? `${i.on_sec}s` : ""],
      ["Tempo OFF", i.off_sec != null ? `${i.off_sec}s` : ""],
      ["Isometria", i.iso_sec != null ? `${i.iso_sec}s` : ""],
      ["Contração", contractionLabel(i.contraction_type) || ""]
    ].filter(v => v[1]).map(v => ({ label: v[0], value: v[1] })),
    sets: i.sets || 1,
    reps: i.reps,
    load: i.suggested_load,
    rest: i.rest_seconds,
    instructions: i.instructions,
    videoUrl: i.exercises!.video_path ? signed.get(i.exercises!.video_path) || null : null,
    externalUrl: i.exercises!.video_url,
    ...(({ primary, secondary, stabilizer }) => ({ primary, secondary, stabilizer }))(effectiveMuscles(i, i.exercises)),
    lastLoad: lastLoad.get(i.exercise_id) || null
  }));

  return (
    <div className="space-y-3">
      {isRemote && remotePlans.length > 0 && <StartWorkout remote studentId={ctx.student.id} studentName={ctx.student.full_name} plans={remotePlans} todayCheckin={null} newPlanHref="/aluno/treinos" />}
      {filled.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {filled.map(n => (
            <Link key={n} href={`/aluno/treinos/${plan.id}?treino=${n}`} replace className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${viewNo === n ? "border-gold bg-gold/15 text-gold-soft" : "border-neutral-700 text-neutral-300"}`}>
              Treino {workoutLetter(n)}{n === nextNo ? " · próximo" : ""}
            </Link>
          ))}
        </div>
      )}
      <WorkoutRunner mode="view" key={viewNo} planId={planWorkouts(plan) > 1 ? workoutKey(plan.id, viewNo) : plan.id} planName={workoutFullTitle(plan, viewNo)} notes={plan.notes} items={runnerItems} />
    </div>
  );
}
