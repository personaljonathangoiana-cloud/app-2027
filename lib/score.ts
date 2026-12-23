/** Pontuação JG: funções puras (servidor e navegador). Fórmula aprovada pelo personal. */
import { itemLoad, itemReps, type HistItem, type HistSession } from "@/lib/workout-report";

export type ContractionKind = "conc_exc" | "exc" | "iso";
export const CONTRACTION_MULT: Record<ContractionKind, number> = { conc_exc: 1, exc: 1.25, iso: 1.25 };
export const PROGRESSION_BONUS = 0.1;

/** Pontos de repetições: 1–10 = 1,00 · 11–15 = 1,25 · 16 ou mais = 1,50 por repetição. */
export function repsPoints(reps: number): number {
  const r = Math.max(0, reps);
  return Math.min(r, 10) * 1 + Math.max(0, Math.min(r, 15) - 10) * 1.25 + Math.max(0, r - 15) * 1.5;
}
/** Pontos de isometria por segundos: 0–10 s = 0,8 · 11–30 s = 1,0 · mais de 30 s = 1,2 por segundo. */
export function isoPoints(sec: number): number {
  const s = Math.max(0, sec);
  return Math.min(s, 10) * 0.8 + Math.max(0, Math.min(s, 30) - 10) * 1 + Math.max(0, s - 30) * 1.2;
}

export function kindOf(i: HistItem): ContractionKind {
  const c = i.contraction_type;
  if (c === "conc_exc" || c === "exc" || c === "iso") return c;
  return i.is_time ? "iso" : "conc_exc";
}

/** Compara com a última vez do mesmo exercício: mais carga com as mesmas reps (ou mais), ou mais reps com a mesma carga (ou mais). */
function progressed(cur: HistItem, prev: HistItem | null): boolean {
  if (!prev) return false;
  const cl = itemLoad(cur) ?? 0, pl = itemLoad(prev) ?? 0, cr = itemReps(cur) ?? 0, pr = itemReps(prev) ?? 0;
  if (cr <= 0) return false;
  return (cl > pl && cr >= pr) || (cr > pr && cl >= pl);
}

export type ItemScore = { points: number; kind: ContractionKind; mult: number; bonus: boolean };
export function scoreItem(i: HistItem, prev: HistItem | null): ItemScore {
  const kind = kindOf(i), mult = CONTRACTION_MULT[kind];
  const sets = Math.max(0, i.sets_done ?? 0), val = itemReps(i) ?? 0;
  const per = kind === "iso" ? isoPoints(val) : repsPoints(val);
  const bonus = progressed(i, prev);
  return { points: sets * per * mult * (bonus ? 1 + PROGRESSION_BONUS : 1), kind, mult, bonus };
}

/** Última ocorrência do exercício nas sessões `older` (da mais recente para a mais antiga). */
function lastOf(exId: string | null, older: HistSession[]): HistItem | null {
  if (!exId) return null;
  for (const s of older) { const it = (s.workout_session_items || []).find(x => x.exercise_id === exId); if (it) return it; }
  return null;
}
export function scoreSession(items: HistItem[], older: HistSession[]) {
  const lines = items.map(i => ({ exerciseId: i.exercise_id, name: i.exercise_name || "Exercício", ...scoreItem(i, lastOf(i.exercise_id, older)) }));
  return { total: Math.round(lines.reduce((t, l) => t + l.points, 0)), lines: lines.map(l => ({ ...l, points: Math.round(l.points) })) };
}
