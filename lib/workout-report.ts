/** Cálculo do relatório de evolução do "Começar treino". Funções puras: servem ao servidor e ao navegador. */

export type SaveItem = {
  planItemId: string | null; exerciseId: string; name: string; setsPlanned: number;
  sets: number | null; loadKg: number | null; reps: number | null; isTime: boolean;
  hr: number | null; speed: string | null; rpe: number | null; notes: string | null;
  planned?: Planned | null;
};
export type Planned = { sets: number | null; reps: string | null; load: string | null; rest: number | null; hz: string | null };

/** Linha de item de sessão como vem do banco (inclui sessões antigas, feitas pelo app do aluno). */
export type HistItem = {
  exercise_id: string | null; exercise_name?: string | null; completed?: boolean | null;
  actual_load?: string | null; actual_reps?: string | null;
  sets_done?: number | null; load_kg?: number | string | null; reps_done?: number | null; is_time?: boolean | null;
  hr_bpm?: number | null; speed?: string | null; rpe?: number | null;
};
export type HistSession = {
  id: string; plan_id: string | null; completed_at: string; duration_minutes: number | null; effort: number | null;
  workout_session_items: HistItem[] | null;
};

export type Metrics = {
  loadAvg: number | null; volume: number | null; reps: number | null; sets: number | null;
  hrAvg: number | null; rpeAvg: number | null; duration: number | null; exercises: number;
};
export type MetricKey = Exclude<keyof Metrics, "exercises">;

export type ExerciseLine = {
  exerciseId: string; name: string; loadKg: number | null; sets: number | null; reps: number | null; isTime: boolean;
  hr: number | null; speed: string | null; rpe: number | null; notes: string | null;
  prevLoadKg: number | null; prevReps: number | null; prevSets: number | null; prevDate: string | null;
  planned: Planned | null;
};

export type Report = {
  sessionId: string; planName: string; date: string; studentFirstName: string; studentName: string; plannedCount: number;
  current: Metrics;
  prev: { date: string; metrics: Metrics } | null;
  month: { sessions: number; metrics: Metrics } | null;
  exercises: ExerciseLine[];
  trend: { date: string; volume: number }[];
};

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const mean = (xs: (number | null)[]): number | null => {
  const ok = xs.filter((x): x is number => x !== null && Number.isFinite(x));
  return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
};
const round = (n: number | null, d = 1): number | null => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d);

/** "20 kg", "22,5" -> 20 / 22.5 (sessões antigas guardam texto). */
export function parseNumber(text: string | null | undefined): number | null {
  const m = String(text ?? "").match(/(\d+(?:[.,]\d+)?)/);
  return m ? Number(m[1].replace(",", ".")) : null;
}
/** Detecta isometria/tempo: "30s", "45 seg", "1 min". */
export function isTimeReps(reps: string | null | undefined): boolean {
  return /^\s*\d+\s*(s|seg|segs|segundos?|min|minutos?)\b/i.test(String(reps ?? "")) || /isometr/i.test(String(reps ?? ""));
}

export function itemLoad(i: HistItem): number | null {
  const l = num(i.load_kg);
  if (l !== null) return l;
  return parseNumber(i.actual_load);
}
export function itemReps(i: HistItem): number | null {
  const r = num(i.reps_done);
  if (r !== null) return r;
  return parseNumber(i.actual_reps);
}

/** Junta os itens de uma sessão nas métricas que aparecem no relatório. */
export function aggregate(items: HistItem[], durationMinutes: number | null): Metrics {
  const loads = items.map(itemLoad).filter((x): x is number => x !== null && x > 0);
  let volume = 0, reps = 0, sets = 0, hasVol = false, hasReps = false, hasSets = false;
  for (const i of items) {
    const ss = num(i.sets_done); if (ss !== null && ss > 0) { sets += ss; hasSets = true; }
    if (i.is_time) continue;
    const s = num(i.sets_done), r = num(i.reps_done);
    if (s && r) { reps += s * r; hasReps = true; const l = num(i.load_kg); if (l && l > 0) { volume += s * r * l; hasVol = true; } }
  }
  return {
    loadAvg: round(mean(loads)), volume: hasVol ? Math.round(volume) : null, reps: hasReps ? reps : null, sets: hasSets ? sets : null,
    hrAvg: round(mean(items.map(i => num(i.hr_bpm))), 0), rpeAvg: round(mean(items.map(i => num(i.rpe)))),
    duration: durationMinutes, exercises: items.length
  };
}

export function averageMetrics(list: Metrics[]): Metrics {
  const pick = (k: MetricKey) => mean(list.map(m => m[k]));
  return {
    loadAvg: round(pick("loadAvg")), volume: (() => { const v = pick("volume"); return v === null ? null : Math.round(v); })(),
    reps: (() => { const v = pick("reps"); return v === null ? null : Math.round(v); })(),
    sets: (() => { const v = pick("sets"); return v === null ? null : Math.round(v); })(),
    hrAvg: round(pick("hrAvg"), 0), rpeAvg: round(pick("rpeAvg")), duration: round(pick("duration"), 0),
    exercises: Math.round(mean(list.map(m => m.exercises)) ?? 0)
  };
}

export type Delta = { abs: number; pct: number | null };
export function delta(cur: number | null, base: number | null): Delta | null {
  if (cur === null || base === null) return null;
  const abs = Math.round((cur - base) * 10) / 10;
  return { abs, pct: base !== 0 ? Math.round(((cur - base) / base) * 1000) / 10 : null };
}

/** Monta o relatório. `history` = sessões anteriores do aluno (sem a atual), da mais recente para a mais antiga. */
export function buildReport(args: {
  sessionId: string; planId: string; planName: string; nowISO: string; studentFirstName: string;
  durationMinutes: number | null; items: SaveItem[]; history: HistSession[]; studentName?: string; plannedCount?: number;
}): Report {
  const { history, planId } = args;
  const asHist = (i: SaveItem): HistItem => ({
    exercise_id: i.exerciseId, exercise_name: i.name, sets_done: i.sets, load_kg: i.loadKg, reps_done: i.reps,
    is_time: i.isTime, hr_bpm: i.hr, speed: i.speed, rpe: i.rpe
  });
  const current = aggregate(args.items.map(asHist), args.durationMinutes);

  const samePlan = history.filter(s => s.plan_id === planId);
  const sessMetrics = (s: HistSession) => aggregate(s.workout_session_items || [], s.duration_minutes);

  const prevS = samePlan[0] || null;
  const prev = prevS ? { date: prevS.completed_at, metrics: sessMetrics(prevS) } : null;

  const since = new Date(args.nowISO).getTime() - 30 * 86_400_000;
  const monthS = samePlan.filter(s => new Date(s.completed_at).getTime() >= since);
  const month = monthS.length ? { sessions: monthS.length, metrics: averageMetrics(monthS.map(sessMetrics)) } : null;

  const exercises: ExerciseLine[] = args.items.map(i => {
    let found: { it: HistItem; date: string } | null = null;
    for (const s of history) {
      const it = (s.workout_session_items || []).find(x => x.exercise_id === i.exerciseId && (itemLoad(x) !== null || itemReps(x) !== null));
      if (it) { found = { it, date: s.completed_at }; break; }
    }
    return {
      exerciseId: i.exerciseId, name: i.name, loadKg: i.loadKg, sets: i.sets, reps: i.reps, isTime: i.isTime, hr: i.hr, speed: i.speed, rpe: i.rpe, notes: i.notes,
      prevLoadKg: found ? itemLoad(found.it) : null, prevReps: found ? itemReps(found.it) : null,
      prevSets: found ? num(found.it.sets_done) : null, prevDate: found ? found.date : null,
      planned: i.planned ?? null
    };
  });

  const trendSessions = [...samePlan.slice(0, 7)].reverse().map(s => ({ date: s.completed_at, volume: sessMetrics(s).volume }));
  const trend = [...trendSessions, { date: args.nowISO, volume: current.volume }]
    .filter((t): t is { date: string; volume: number } => t.volume !== null);

  return { sessionId: args.sessionId, planName: args.planName, date: args.nowISO, studentFirstName: args.studentFirstName, studentName: args.studentName ?? args.studentFirstName, plannedCount: args.plannedCount ?? args.items.length, current, prev, month, exercises, trend };
}

/** Resultado em destaque: prioriza volume total; sem ele, usa a carga média. */
export function headline(cur: Metrics, base: Metrics | null): { label: string; pct: number } | null {
  if (!base) return null;
  const v = delta(cur.volume, base.volume);
  if (v && v.pct !== null) return { label: "Volume total", pct: v.pct };
  const l = delta(cur.loadAvg, base.loadAvg);
  if (l && l.pct !== null) return { label: "Carga média", pct: l.pct };
  return null;
}
