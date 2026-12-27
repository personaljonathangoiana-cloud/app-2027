import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { workoutKey } from "@/lib/plan-workouts";

/** Treinos já feitos nestas fichas (chave "ficha:treino"), do mais antigo para o mais novo. */
export async function doneWorkouts(db: SupabaseClient, studentId: string, planIds: string[]): Promise<{ key: string; at: string }[]> {
  if (!planIds.length) return [];
  const { data } = await db.from("workout_sessions").select("plan_id, workout_no, completed_at").eq("student_id", studentId).in("plan_id", planIds)
    .order("completed_at", { ascending: false }).limit(1000);
  return ((data || []) as { plan_id: string; workout_no: number | null; completed_at: string }[]).reverse().map(s => ({ key: workoutKey(s.plan_id, s.workout_no), at: s.completed_at }));
}
