import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { fmtDate } from "@/lib/format";
import { rows } from "@/lib/types";
import type { StudentPlan } from "@/components/student-plan-list";

export async function getStudentPlans(studentId: string) {
  const db = createServiceClient();
  const [{ data: plans }, { data: sessions }] = await Promise.all([
    db.from("workout_plans").select("id, name, focus, weekday, workout_plan_items(count)").eq("student_id", studentId).eq("active", true).order("sort_order").order("name"),
    db.from("workout_sessions").select("plan_id, completed_at").eq("student_id", studentId).order("completed_at", { ascending: false }).limit(60)
  ]);
  const lastDone = new Map<string, string>();
  for (const s of rows<{ plan_id: string | null; completed_at: string }>(sessions)) {
    if (s.plan_id && !lastDone.has(s.plan_id)) lastDone.set(s.plan_id, fmtDate(s.completed_at, { weekday: "short", day: "2-digit", month: "2-digit" }));
  }
  return { plans: rows<StudentPlan>(plans), lastDone };
}
