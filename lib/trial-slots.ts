import "server-only";
import { addDaysISO, localInputToISO, todayISO } from "@/lib/format";

export const TRIAL_MARK = "AULA EXPERIMENTAL";
export const TRIAL_MINUTES = 30;
const FIRST = 6 * 60, LAST_END = 20 * 60, DAYS = 14;
type Db = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
export type TrialDay = { date: string; weekday: number; times: string[] };

const weekdayOf = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Horários livres para aula experimental: de amanhã até 14 dias, segunda a sexta, 06:00–20:00, de 30 em 30 min, sem choque com a agenda (inclui os horários fixos dos alunos). */
export async function getTrialDays(db: Db, adminId: string): Promise<TrialDay[]> {
  const start = addDaysISO(todayISO(), 1), end = addDaysISO(todayISO(), DAYS + 1);
  const { data } = await db.from("appointments").select("starts_at, ends_at").eq("admin_id", adminId).neq("status", "cancelled")
    .gte("starts_at", localInputToISO(`${addDaysISO(start, -1)}T00:00`)).lt("starts_at", localInputToISO(`${end}T00:00`)).limit(2000);
  const busy = ((data || []) as { starts_at: string; ends_at: string | null }[]).map(a => { const s = new Date(a.starts_at).getTime(); return [s, a.ends_at ? new Date(a.ends_at).getTime() : s + 60 * 60_000] as const; });
  const days: TrialDay[] = [];
  for (let i = 1; i <= DAYS; i++) {
    const date = addDaysISO(todayISO(), i), wd = weekdayOf(date);
    if (wd === 0 || wd === 6) continue;
    const times: string[] = [];
    for (let m = FIRST; m + TRIAL_MINUTES <= LAST_END; m += TRIAL_MINUTES) {
      const s = new Date(localInputToISO(`${date}T${hhmm(m)}`)).getTime(), e = s + TRIAL_MINUTES * 60_000;
      if (!busy.some(([bs, be]) => bs < e && be > s)) times.push(hhmm(m));
    }
    days.push({ date, weekday: wd, times });
  }
  return days;
}
