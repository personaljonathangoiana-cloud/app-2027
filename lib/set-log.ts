/** Lançamento do treino série a série: tipos e cálculos puros (servem ao navegador e ao servidor). */

export type SetRow = { load: string; reps: string; hr: string; on: string; off: string; iso: string; done: boolean };
/** Série como é gravada no banco (coluna sets_detail). */
export type SetDetail = { n: number; load: number | null; reps: number | null; hz: number | null; on: number | null; off: number | null; iso: number | null; done: boolean };

const num = (v: string): number | null => {
  const t = (v ?? "").trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

/** Séries que contam: as marcadas como feitas; se nenhuma foi marcada, vale o previsto (todas), como era antes. */
export function effectiveRows(rows: SetRow[]): SetRow[] {
  const done = rows.filter(r => r.done);
  return done.length ? done : rows;
}

/** Totais para as colunas antigas (relatórios, conquistas e pontuação continuam funcionando).
 *  Carga = média ponderada pelas repetições, assim séries x reps x carga dá o volume real. */
export function aggregateRows(rows: SetRow[]): { sets: number; loadKg: number | null; reps: number | null } {
  const eff = effectiveRows(rows);
  if (!eff.length) return { sets: 0, loadKg: null, reps: null };
  const reps = eff.map(r => num(r.reps) ?? 0);
  const loads = eff.map(r => num(r.load));
  const totReps = reps.reduce((a, b) => a + b, 0);
  const avgReps = Math.round(totReps / eff.length);
  const anyLoad = loads.some(l => l !== null);
  let loadKg: number | null = null;
  if (anyLoad) {
    const vol = eff.reduce((a, _r, i) => a + (loads[i] ?? 0) * (reps[i] || 0), 0);
    loadKg = totReps > 0 && avgReps > 0 ? Math.round((vol / (eff.length * avgReps)) * 100) / 100 : Math.max(...loads.map(l => l ?? 0));
    if (new Set(loads.filter(l => l !== null)).size === 1) loadKg = loads.find(l => l !== null) ?? null; // mesma carga em todas: valor exato
  }
  return { sets: eff.length, loadKg, reps: totReps > 0 ? avgReps : null };
}

export function rowsToDetail(rows: SetRow[]): SetDetail[] {
  const eff = effectiveRows(rows);
  const useAll = !rows.some(r => r.done);
  return rows.map((r, i) => ({
    n: i + 1, load: num(r.load), reps: num(r.reps), hz: num(r.hr), on: num(r.on), off: num(r.off), iso: num(r.iso),
    done: useAll ? eff.includes(r) : r.done
  }));
}

export const pctChange = (a: number | null, b: number | null): number | null => (a !== null && b !== null && a > 0 ? Math.round(((b - a) / a) * 100) : null);
