/** Ficha por quantidade de treinos: Treino A, B, C... Cada treino é lançado uma vez e se repete em sequência. */
export const MAX_WORKOUTS = 10;
export type WorkoutsPlan = { id: string; name: string; workouts?: number | null; workout_names?: string[] | null; workout_days?: string[] | null; weekday?: string | null };

export const planWorkouts = (p: { workouts?: number | null }) => Math.min(MAX_WORKOUTS, Math.max(1, Number(p.workouts) || 1));
export const workoutNumbers = (p: { workouts?: number | null }) => Array.from({ length: planWorkouts(p) }, (_, i) => i + 1);
export const workoutLetter = (no: number) => String.fromCharCode(64 + no);
export const workoutKey = (planId: string, no: number | null | undefined) => `${planId}:${no || 1}`;
export const workoutName = (p: WorkoutsPlan, no: number) => (p.workout_names?.[no - 1] || "").trim();
/** Dia só de referência (não muda a sequência). */
export const workoutDay = (p: WorkoutsPlan, no: number) => (p.workout_days?.[no - 1] || "").trim() || (planWorkouts(p) === 1 ? p.weekday || "" : "");
/** "Treino B" ou "Treino B — Costas". */
export const workoutTitle = (p: WorkoutsPlan, no: number) => `Treino ${workoutLetter(no)}${workoutName(p, no) ? ` — ${workoutName(p, no)}` : ""}`;
/** Nome completo para histórico e relatório. Ficha de um treino só usa o próprio nome da ficha. */
export const workoutFullTitle = (p: WorkoutsPlan, no: number) => (planWorkouts(p) === 1 ? p.name : `${p.name} · ${workoutTitle(p, no)}`);
export const validWorkout = (p: { workouts?: number | null }, v: unknown): number | null => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= planWorkouts(p) ? n : null;
};

/**
 * Próximo treino da sequência. `order` = treinos na ordem da ficha; `done` = treinos feitos, do mais antigo para o mais novo.
 * Volta para o primeiro só depois que todos do ciclo foram feitos: faltar ou trocar a ordem não faz pular nenhum treino.
 */
export function nextWorkout(order: string[], done: string[]): string | null {
  if (!order.length) return null;
  const cycle = new Set<string>();
  for (const k of done) {
    if (!order.includes(k)) continue;
    cycle.add(k);
    if (cycle.size === order.length) cycle.clear();
  }
  return order.find(k => !cycle.has(k)) || order[0];
}

/** "3 treinos (A, B, C)" */
export const workoutsLabel = (p: { workouts?: number | null }) => { const n = planWorkouts(p); return n === 1 ? "1 treino" : `${n} treinos (${n <= 5 ? workoutNumbers(p).map(workoutLetter).join(", ") : `A até ${workoutLetter(n)}`})`; };
