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

const WD = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Treino do dia do aluno: a ficha marcada para o dia da semana de hoje; senão, a próxima da sequência (depois da última feita). */
export async function getTodayPlan(studentId: string) {
  const db = createServiceClient();
  const [{ data: plans }, { data: last }] = await Promise.all([
    db.from("workout_plans").select("id, name, focus, weekday, workout_plan_items(count)").eq("student_id", studentId).eq("active", true).order("sort_order").order("name"),
    db.from("workout_sessions").select("plan_id").eq("student_id", studentId).not("plan_id", "is", null).order("completed_at", { ascending: false }).limit(1)
  ]);
  const list = rows<{ id: string; name: string; focus: string | null; weekday: string | null; workout_plan_items?: { count: number }[] }>(plans);
  if (!list.length) return null;
  const todayName = WD[new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" })).getDay()];
  const byDay = list.find(p => p.weekday && plain(p.weekday).includes(plain(todayName).slice(0, 3)));
  let pick = byDay, reason: "weekday" | "next" = "weekday";
  if (!pick) {
    reason = "next";
    const lastId = rows<{ plan_id: string }>(last)[0]?.plan_id;
    const i = lastId ? list.findIndex(p => p.id === lastId) : -1;
    pick = list[(i + 1) % list.length];
  }
  return { id: pick.id, name: pick.name, focus: pick.focus, count: pick.workout_plan_items?.[0]?.count ?? 0, reason };
}
