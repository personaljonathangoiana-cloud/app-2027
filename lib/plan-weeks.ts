import { spDateOf, todayISO } from "@/lib/format";

export type WeekPlan = { weeks?: number | null; starts_on?: string | null; created_at?: string | null };

/** Quantas semanas o ciclo da ficha tem (1 = sem divisão por semana). */
export const planWeeks = (p: WeekPlan) => Math.min(8, Math.max(1, Number(p.weeks) || 1));

/** Semana atual do ciclo (1..N): conta de `starts_on` (ou da criação da ficha). Depois do fim, fica na última. */
export function currentWeek(p: WeekPlan, today = todayISO()): number {
  const n = planWeeks(p);
  if (n <= 1) return 1;
  const start = p.starts_on || (p.created_at ? spDateOf(p.created_at) : today);
  const days = Math.floor((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86_400_000);
  return Math.min(n, Math.max(1, Math.floor(days / 7) + 1));
}

/** Exercícios valendo numa semana: os da própria semana, se ela foi personalizada; senão, os da base (todas as semanas). */
export function itemsForWeek<T extends { week?: number | null }>(items: T[], week: number): T[] {
  const own = items.filter(i => i.week === week);
  return own.length ? own : items.filter(i => i.week == null);
}
export const hasOwnWeek = (items: { week?: number | null }[], week: number) => items.some(i => i.week === week);
