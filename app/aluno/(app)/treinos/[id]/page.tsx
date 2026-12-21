import { notFound } from "next/navigation";
import { effectiveMuscles } from "@/lib/muscles";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/forms";
import { rows, type PlanItem } from "@/lib/types";
import WorkoutRunner, { type RunnerItem } from "@/components/workout-runner";
import { finishWorkout } from "@/app/aluno/actions";

export const metadata = { title: "Treino" };

export default async function StudentWorkout({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const ctx = await requireStudent();
  const db = createServiceClient();
  // A ficha precisa ser do aluno logado e estar ativa
  const { data: plan } = await db.from("workout_plans").select("id, name, notes, focus").eq("id", id).eq("student_id", ctx.student.id).eq("active", true).maybeSingle();
  if (!plan) notFound();
  const { data } = await db.from("workout_plan_items").select("*, exercises(*)").eq("plan_id", id).order("sort_order").order("created_at");
  const items = rows<PlanItem>(data);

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

  const runnerItems: RunnerItem[] = items.filter(i => i.exercises).map(i => ({
    id: i.id,
    exerciseId: i.exercise_id,
    name: i.exercises!.name,
    description: i.exercises!.description,
    equipment: i.exercises!.equipment,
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

  return <WorkoutRunner planId={plan.id} planName={plan.name} notes={plan.notes} items={runnerItems} action={finishWorkout.bind(null, plan.id)} />;
}
