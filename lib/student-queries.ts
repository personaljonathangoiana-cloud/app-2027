import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { fmtDate } from "@/lib/format";
import { rows } from "@/lib/types";
import { currentWeek, itemsForWeek } from "@/lib/plan-weeks";
import type { StudentPlan } from "@/components/student-plan-list";

export async function getStudentPlans(studentId: string) {
  const db = createServiceClient();
  const [{ data: plans }, { data: sessions }] = await Promise.all([
    db.from("workout_plans").select("id, name, focus, weekday, weeks, starts_on, created_at, workout_plan_items(week)").eq("student_id", studentId).eq("active", true).order("sort_order").order("name"),
    db.from("workout_sessions").select("plan_id, completed_at").eq("student_id", studentId).order("completed_at", { ascending: false }).limit(60)
  ]);
  const lastDone = new Map<string, string>();
  for (const s of rows<{ plan_id: string | null; completed_at: string }>(sessions)) {
    if (s.plan_id && !lastDone.has(s.plan_id)) lastDone.set(s.plan_id, fmtDate(s.completed_at, { weekday: "short", day: "2-digit", month: "2-digit" }));
  }
  const withCount = rows<StudentPlan & { weeks?: number | null; starts_on?: string | null; created_at?: string | null; workout_plan_items: { week: number | null }[] }>(plans).map(p => ({
    ...p, workout_plan_items: [{ count: itemsForWeek(p.workout_plan_items as { week: number | null }[], currentWeek(p)).length }]
  }));
  return { plans: withCount as unknown as StudentPlan[], lastDone };
}

const WD = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Treino do dia do aluno: a ficha marcada para o dia da semana de hoje; senão, a que está há mais tempo sem treinar (igual à tela "Começar treino"). */
export async function getTodayPlan(studentId: string) {
  const db = createServiceClient();
  const [{ data: plans }, { data: done }] = await Promise.all([
    db.from("workout_plans").select("id, name, focus, weekday, weeks, starts_on, created_at, workout_plan_items(week)").eq("student_id", studentId).eq("active", true).order("sort_order").order("name"),
    db.from("workout_sessions").select("plan_id, completed_at").eq("student_id", studentId).not("plan_id", "is", null).order("completed_at", { ascending: false }).limit(60)
  ]);
  const list = rows<{ id: string; name: string; focus: string | null; weekday: string | null; weeks: number | null; starts_on: string | null; created_at: string | null; workout_plan_items: { week: number | null }[] }>(plans)
    .map(p => ({ ...p, count: itemsForWeek(p.workout_plan_items || [], currentWeek(p)).length }))
    .filter(p => p.count > 0);
  if (!list.length) return null;
  const last = new Map<string, number>();
  for (const s of rows<{ plan_id: string; completed_at: string }>(done)) if (!last.has(s.plan_id)) last.set(s.plan_id, new Date(s.completed_at).getTime());
  const todayName = WD[new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" })).getDay()];
  const byDay = list.find(p => p.weekday && plain(p.weekday).includes(plain(todayName).slice(0, 3)));
  const pick = byDay || [...list].sort((a, b) => (last.get(a.id) || 0) - (last.get(b.id) || 0))[0];
  return { id: pick.id, name: pick.name, focus: pick.focus, count: pick.count, reason: (byDay ? "weekday" : "rotation") as "weekday" | "rotation" };
}
