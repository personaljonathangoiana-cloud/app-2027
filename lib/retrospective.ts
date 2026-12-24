import "server-only";
import { itemLoad, type HistSession } from "@/lib/workout-report";
import { scoreSession } from "@/lib/score";
import { firstName } from "@/lib/format";

export type RetroData = {
  n: number; classes: number; firstName: string; brandSubtitle: string;
  from: string; to: string; weeks: number;
  evolution: { exercise: string; fromKg: number; toKg: number; deltaKg: number } | null;
  score: number | null;
};

type Db = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const DAY = 86_400_000;

/** Retrospectiva do último bloco de 10 aulas concluído (check-ins reais, sem aulas experimentais). Null se ainda não há 10 aulas. */
export async function getRetrospective(db: Db, student: { id: string; full_name: string }, adminId: string): Promise<RetroData | null> {
  const { data: cks } = await db.from("student_checkins").select("checked_in_at, is_trial").eq("student_id", student.id).order("checked_in_at");
  const list = ((cks || []) as { checked_in_at: string; is_trial: boolean }[]).filter(c => !c.is_trial);
  const n = Math.floor(list.length / 10);
  if (n < 1) return null;
  const block = list.slice((n - 1) * 10, n * 10);
  const fromT = new Date(block[0].checked_in_at).getTime() - DAY, toT = new Date(block[9].checked_in_at).getTime() + DAY;

  const [{ data: sess }, { data: st }] = await Promise.all([
    db.from("workout_sessions").select("id, plan_id, completed_at, duration_minutes, effort, workout_session_items(exercise_id, exercise_name, completed, actual_load, actual_reps, sets_done, load_kg, reps_done, is_time, contraction_type)")
      .eq("student_id", student.id).order("completed_at", { ascending: false }).limit(300),
    db.from("trainer_settings").select("brand_subtitle").eq("admin_id", adminId).maybeSingle()
  ]);
  const all = (sess || []) as HistSession[]; // mais recente primeiro
  const inBlock = all.map((s, i) => ({ s, i })).filter(x => { const t = new Date(x.s.completed_at).getTime(); return t >= fromT && t <= toT; });

  // pontuação: soma das sessões do bloco, cada uma comparada com as anteriores a ela
  let score: number | null = null;
  if (inBlock.length) score = inBlock.reduce((t, x) => t + scoreSession(x.s.workout_session_items || [], all.slice(x.i + 1)).total, 0);

  // evolução: exercício com maior ganho de carga entre a primeira e a última vez dentro do bloco
  const byEx = new Map<string, { name: string; first: number; last: number; firstT: number; lastT: number }>();
  for (const { s } of inBlock) {
    const t = new Date(s.completed_at).getTime();
    for (const it of s.workout_session_items || []) {
      const l = itemLoad(it); if (!it.exercise_id || !l || l <= 0) continue;
      const cur = byEx.get(it.exercise_id);
      if (!cur) byEx.set(it.exercise_id, { name: it.exercise_name || "Exercício", first: l, last: l, firstT: t, lastT: t });
      else { if (t < cur.firstT) { cur.first = l; cur.firstT = t; } if (t > cur.lastT) { cur.last = l; cur.lastT = t; } }
    }
  }
  let evolution: RetroData["evolution"] = null;
  for (const e of byEx.values()) {
    const d = Math.round((e.last - e.first) * 10) / 10;
    if (d >= 0.5 && (!evolution || d > evolution.deltaKg)) evolution = { exercise: e.name, fromKg: e.first, toKg: e.last, deltaKg: d };
  }
  const days = (new Date(block[9].checked_in_at).getTime() - new Date(block[0].checked_in_at).getTime()) / DAY;
  return {
    n, classes: 10, firstName: firstName(student.full_name), brandSubtitle: (st as { brand_subtitle?: string } | null)?.brand_subtitle || "PERFORMANCE & SAÚDE",
    from: block[0].checked_in_at, to: block[9].checked_in_at, weeks: Math.max(1, Math.round(days / 7)), evolution, score: score && score > 0 ? score : null
  };
}
