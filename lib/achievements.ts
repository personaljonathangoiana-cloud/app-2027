import "server-only";
import { itemLoad, type HistItem } from "@/lib/workout-report";
import { spParts, pad, firstName, monthISO, spMidnight, MONTHS_FULL } from "@/lib/format";

type Db = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export const MONTH_GOAL = 12;
export type Badge = { id: string; title: string; desc: string; icon: "flame" | "sunrise" | "trend" | "cake" | "calendar"; earned: boolean; have: number; goal: number };
export type Achievements = {
  streak: { current: number; best: number };
  badges: Badge[];
  challenge: { label: string; count: number; goal: number; done: boolean };
  challengeCards: string[]; // meses (ex.: "dezembro") em que o desafio foi cumprido
  manual: { id: string; title: string; message: string | null; created_at: string }[];
  ranking: { top: { name: string; count: number; me: boolean }[]; myPos: number | null; myCount: number } | null;
};

const dayNo = (y: number, m: number, d: number) => Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
const weekOf = (y: number, m: number, d: number) => Math.floor((dayNo(y, m, d) + 3) / 7); // semanas começando na segunda

/** Conquistas calculadas dos check-ins reais (sem aulas experimentais) + medalhas dadas pelo personal. */
export async function getAchievements(db: Db, student: { id: string; birth_date?: string | null }, adminId: string): Promise<Achievements> {
  const [ck, sess, man] = await Promise.all([
    db.from("student_checkins").select("checked_in_at").eq("student_id", student.id).eq("is_trial", false).order("checked_in_at"),
    db.from("workout_sessions").select("completed_at, workout_session_items(exercise_id, completed, actual_load, actual_reps, sets_done, load_kg, reps_done, is_time, contraction_type)").eq("student_id", student.id).order("completed_at").limit(300),
    db.from("student_badges").select("id, title, message, created_at").eq("student_id", student.id).order("created_at", { ascending: false })
  ]);
  const today = spParts(); const todayNo = dayNo(today.year, today.month, today.day), thisWeek = weekOf(today.year, today.month, today.day);
  const rows = ((ck.data || []) as { checked_in_at: string }[]).map(r => spParts(new Date(r.checked_in_at)));

  // sequência de semanas
  const weeks = new Set(rows.map(p => weekOf(p.year, p.month, p.day)));
  let best = 0, run = 0, prev = -999;
  for (const w of [...weeks].sort((a, b) => a - b)) { run = w === prev + 1 ? run + 1 : 1; prev = w; if (run > best) best = run; }
  let cur = 0, w = weeks.has(thisWeek) ? thisWeek : thisWeek - 1;
  while (weeks.has(w)) { cur++; w--; }

  // madrugador, aniversário, mês perfeito
  const early = rows.filter(p => p.hour < 7).length;
  const bd = student.birth_date ? student.birth_date.split("-").map(Number) : null; // [y,m,d]
  const bday = !!bd && rows.some(p => p.month === bd[1] && p.day === bd[2]);
  const perfectMonth = (() => {
    const months = new Set(rows.map(p => `${p.year}-${pad(p.month)}`));
    for (const key of months) {
      const [y, m] = key.split("-").map(Number); const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const mondays: number[] = [];
      for (let d = 1; d <= last; d++) if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 1) mondays.push(d);
      const ended = mondays.filter(d => dayNo(y, m, d) + 6 < todayNo);
      if (ended.length >= 4 && ended.every(d => weeks.has(weekOf(y, m, d)))) return true;
    }
    return false;
  })();

  // primeira evolução de carga
  let evolved = false;
  const first = new Map<string, number>();
  for (const s of (sess.data || []) as { workout_session_items: (HistItem & { exercise_id?: string })[] }[]) {
    for (const it of s.workout_session_items || []) {
      const l = itemLoad(it); if (!it.exercise_id || !l || l <= 0) continue;
      const f = first.get(it.exercise_id);
      if (f === undefined) first.set(it.exercise_id, l); else if (l - f >= 0.5) evolved = true;
    }
  }

  // desafio do mês
  const perMonth = new Map<string, number>();
  for (const p of rows) { const k = `${p.year}-${pad(p.month)}`; perMonth.set(k, (perMonth.get(k) || 0) + 1); }
  const monthKey = monthISO(0).slice(0, 7);
  const count = perMonth.get(monthKey) || 0;
  const challengeCards = [...perMonth.entries()].filter(([, c]) => c >= MONTH_GOAL).map(([k]) => { const [y, m] = k.split("-").map(Number); return `${MONTHS_FULL[m - 1]}${y !== today.year ? ` ${y}` : ""}`; });

  const badges: Badge[] = [
    { id: "streak4", title: "4 semanas sem faltar", desc: "Treine em 4 semanas seguidas", icon: "flame", earned: best >= 4, have: Math.min(best, 4), goal: 4 },
    { id: "streak8", title: "8 semanas sem faltar", desc: "Treine em 8 semanas seguidas", icon: "flame", earned: best >= 8, have: Math.min(best, 8), goal: 8 },
    { id: "early", title: "Madrugador", desc: "3 aulas antes das 7h", icon: "sunrise", earned: early >= 3, have: Math.min(early, 3), goal: 3 },
    { id: "evolved", title: "Primeira evolução", desc: "Aumente a carga em um exercício", icon: "trend", earned: evolved, have: evolved ? 1 : 0, goal: 1 },
    { id: "bday", title: "Aniversário treinando", desc: "Faça uma aula no seu aniversário", icon: "cake", earned: bday, have: bday ? 1 : 0, goal: 1 },
    { id: "perfect", title: "Mês perfeito", desc: "Treine em todas as semanas de um mês", icon: "calendar", earned: perfectMonth, have: perfectMonth ? 1 : 0, goal: 1 }
  ];

  // ranking do mês (só primeiro nome, só quem treinou)
  let ranking: Achievements["ranking"] = null;
  try {
    const [{ data: mc }, { data: sts }] = await Promise.all([
      db.from("student_checkins").select("student_id").eq("admin_id", adminId).eq("is_trial", false).gte("checked_in_at", spMidnight(`${monthKey}-01`)),
      db.from("students").select("id, full_name").eq("admin_id", adminId).eq("status", "active")
    ]);
    const names = new Map(((sts || []) as { id: string; full_name: string }[]).map(s => [s.id, s.full_name]));
    const cnt = new Map<string, number>();
    for (const r of (mc || []) as { student_id: string }[]) if (names.has(r.student_id)) cnt.set(r.student_id, (cnt.get(r.student_id) || 0) + 1);
    const list = [...cnt.entries()].sort((a, b) => b[1] - a[1]);
    if (list.length >= 3) {
      const pos = list.findIndex(([id]) => id === student.id);
      ranking = { top: list.slice(0, 5).map(([id, c]) => ({ name: firstName(names.get(id)), count: c, me: id === student.id })), myPos: pos >= 0 ? pos + 1 : null, myCount: cnt.get(student.id) || 0 };
    }
  } catch { /* ranking é opcional */ }

  return {
    streak: { current: cur, best }, badges,
    challenge: { label: MONTHS_FULL[today.month - 1], count, goal: MONTH_GOAL, done: count >= MONTH_GOAL },
    challengeCards, manual: (man.data || []) as Achievements["manual"], ranking
  };
}
