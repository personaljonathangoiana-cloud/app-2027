import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { fmtDate } from "@/lib/format";
import { rows } from "@/lib/types";
import { nextWorkout, planWorkouts, workoutDay, workoutFullTitle, workoutKey, workoutLetter, workoutNumbers, workoutTitle, type WorkoutsPlan } from "@/lib/plan-workouts";
import { doneWorkouts } from "@/lib/workout-sequence";
import type { StudentPlan } from "@/components/student-plan-list";

type PlanRow = WorkoutsPlan & { focus: string | null; workout_plan_items: { workout_no: number | null }[] };

/** Todos os treinos do aluno (A, B, C... de cada ficha ativa), marcando qual é o próximo da sequência. */
export async function getStudentPlans(studentId: string) {
  const db = createServiceClient();
  const { data } = await db.from("workout_plans").select("id, name, focus, weekday, workouts, workout_names, workout_days, workout_plan_items(workout_no)")
    .eq("student_id", studentId).eq("active", true).not("published_at", "is", null).order("sort_order").order("name");
  const plans = rows<PlanRow>(data);
  const done = await doneWorkouts(db, studentId, plans.map(p => p.id));
  const last = new Map(done.map(d => [d.key, d.at]));
  const list: StudentPlan[] = plans.flatMap(p => workoutNumbers(p).map(no => {
    const key = workoutKey(p.id, no), at = last.get(key), multi = planWorkouts(p) > 1;
    return {
      key, planId: p.id, workoutNo: no, letter: multi ? workoutLetter(no) : p.name.replace(/^treino\s*/i, "").slice(0, 1).toUpperCase() || "T",
      name: multi ? workoutTitle(p, no) : p.name, planName: multi ? p.name : null, fullName: workoutFullTitle(p, no), focus: p.focus, day: workoutDay(p, no) || null,
      count: (p.workout_plan_items || []).filter(i => (i.workout_no || 1) === no).length,
      lastDone: at ? fmtDate(at, { weekday: "short", day: "2-digit", month: "2-digit" }) : null, next: false
    };
  })).filter(w => w.count > 0);
  const next = nextWorkout(list.map(w => w.key), done.map(d => d.key));
  return list.map(w => ({ ...w, next: w.key === next }));
}

/** Treino do dia: o próximo da sequência (igual à tela "Começar treino"). */
export async function getTodayPlan(studentId: string) {
  const list = await getStudentPlans(studentId);
  const pick = list.find(w => w.next);
  return pick ? { id: pick.planId, workoutNo: pick.workoutNo, name: pick.planName ? pick.name : pick.fullName, focus: pick.focus, count: pick.count } : null;
}
