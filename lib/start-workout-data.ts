import "server-only";
import { currentWeek, itemsForWeek } from "@/lib/plan-weeks";
import { effectiveMuscles } from "@/lib/muscles";
import type { ServerSupabase } from "@/lib/auth";
import { addDaysISO, spMidnight, todayISO, WEEKDAYS } from "@/lib/format";
import { isTimeReps, itemLoad, itemReps, type HistItem } from "@/lib/workout-report";
import { rows, type Exercise, type PlanItem, type WorkoutPlan } from "@/lib/types";

export type SheetExercise = {
  itemId: string; exerciseId: string; name: string; description: string | null; equipment: string | null; category: string | null;
  sets: number; reps: string | null; isTime: boolean; load: string | null; rest: number | null; hz: string | null; onSec: number | null; offSec: number | null; isoSec: number | null; contraction: string | null; instructions: string | null;
  videoUrl: string | null; externalUrl: string | null; primary: string[]; secondary: string[]; stabilizer: string[];
  last: { loadKg: number | null; reps: number | null; sets: number | null; date: string } | null;
};
export type SheetPlan = {
  id: string; name: string; focus: string | null; weekday: string | null; notes: string | null;
  items: SheetExercise[]; minutes: number; lastDoneAt: string | null; suggested: "weekday" | "rotation" | null;
};

const strip = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Fichas ativas do aluno, prontas para a tela "Começar treino" (com última carga e vídeos assinados). */
export async function buildStartPlans(supabase: ServerSupabase, studentId: string): Promise<SheetPlan[]> {
  const { data: planData } = await supabase.from("workout_plans").select("*").eq("student_id", studentId)
    .or("active.is.null,active.eq.true").order("sort_order").order("name");
  const plans = rows<WorkoutPlan>(planData);
  if (plans.length === 0) return [];

  const [itemsRes, histRes] = await Promise.all([
    supabase.from("workout_plan_items").select("*, exercises(*)").in("plan_id", plans.map(p => p.id)).order("sort_order").order("created_at"),
    supabase.from("workout_sessions")
      .select("plan_id, completed_at, workout_session_items(exercise_id, actual_load, actual_reps, sets_done, load_kg, reps_done)")
      .eq("student_id", studentId).gte("completed_at", spMidnight(addDaysISO(todayISO(), -120))).order("completed_at", { ascending: false }).limit(60)
  ]);
  const items = rows<PlanItem>(itemsRes.data).filter(i => i.exercises);
  const hist = rows<{ plan_id: string | null; completed_at: string; workout_session_items: (HistItem & { exercise_id: string })[] | null }>(histRes.data);

  // última carga/repetições registradas por exercício
  const lastByExercise = new Map<string, SheetExercise["last"]>();
  const lastByPlan = new Map<string, string>();
  for (const s of hist) {
    if (s.plan_id && !lastByPlan.has(s.plan_id)) lastByPlan.set(s.plan_id, s.completed_at);
    for (const it of s.workout_session_items || []) {
      if (!it.exercise_id || lastByExercise.has(it.exercise_id)) continue;
      const loadKg = itemLoad(it), reps = itemReps(it);
      if (loadKg === null && reps === null) continue;
      lastByExercise.set(it.exercise_id, { loadKg, reps, sets: it.sets_done ?? null, date: s.completed_at });
    }
  }

  // vídeos enviados (arquivo privado): link temporário de 1 hora
  const paths = [...new Set(items.map(i => i.exercises?.video_path).filter((p): p is string => !!p))];
  const signedMap = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from("exercise-videos").createSignedUrls(paths, 3600);
    for (const s of signed || []) if (s.path && s.signedUrl) signedMap.set(s.path, s.signedUrl);
  }

  const built: SheetPlan[] = plans.map(p => {
    const list: SheetExercise[] = itemsForWeek(items.filter(i => i.plan_id === p.id), currentWeek(p)).map(i => {
      const ex = i.exercises as Exercise;
      return {
        itemId: i.id, exerciseId: ex.id, name: ex.name, description: ex.description, equipment: ex.equipment, category: ex.category,
        sets: i.sets && i.sets > 0 ? i.sets : 3, reps: i.reps, isTime: isTimeReps(i.reps), load: i.suggested_load, rest: i.rest_seconds, hz: i.hz ?? null, onSec: i.on_sec ?? null, offSec: i.off_sec ?? null, isoSec: i.iso_sec ?? null, contraction: i.contraction_type ?? null,
        instructions: i.instructions, videoUrl: ex.video_path ? signedMap.get(ex.video_path) || null : null, externalUrl: ex.video_url,
        ...(({ primary, secondary, stabilizer }) => ({ primary, secondary, stabilizer }))(effectiveMuscles(i, ex)),
        last: lastByExercise.get(ex.id) || null
      };
    });
    const seconds = list.reduce((t, e) => t + e.sets * ((e.isTime ? 40 : 45) + (e.rest ?? 60)), 0);
    return {
      id: p.id, name: p.name, focus: p.focus, weekday: p.weekday, notes: p.notes, items: list,
      minutes: Math.max(10, Math.round(seconds / 60 / 5) * 5), lastDoneAt: lastByPlan.get(p.id) || null, suggested: null
    };
  }).filter(p => p.items.length > 0);

  // sugestão: ficha do dia da semana; sem isso, a que está há mais tempo sem treinar
  if (built.length) {
    const wd = strip(WEEKDAYS[(new Date(`${todayISO()}T12:00:00-03:00`).getDay() + 6) % 7]);
    const byDay = built.find(p => p.weekday && strip(p.weekday).includes(wd));
    if (byDay) byDay.suggested = "weekday";
    else {
      const next = [...built].sort((a, b) => (a.lastDoneAt ? new Date(a.lastDoneAt).getTime() : 0) - (b.lastDoneAt ? new Date(b.lastDoneAt).getTime() : 0))[0];
      next.suggested = "rotation";
    }
  }
  return built;
}

/** Check-in de hoje (se já foi feito), para não perguntar de novo. Tolera a tabela ainda não existir. */
export async function getTodayCheckin(supabase: ServerSupabase, studentId: string): Promise<{ id: string; at: string } | null> {
  try {
    const { data } = await supabase.from("student_checkins").select("id, checked_in_at").eq("student_id", studentId)
      .gte("checked_in_at", spMidnight(todayISO())).order("checked_in_at", { ascending: false }).limit(1);
    const r = (data || [])[0] as { id: string; checked_in_at: string } | undefined;
    return r ? { id: r.id, at: r.checked_in_at } : null;
  } catch { return null; }
}
