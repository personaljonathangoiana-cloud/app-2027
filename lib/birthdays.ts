export type Bday = { id: string; name: string; daysUntil: number; day: number; month: number; turning: number | null };

/** Aniversariantes nos próximos `horizon` dias (0 = hoje). `todayISO` no formato AAAA-MM-DD (horário de SP). 29/02 vira 28/02 em ano não bissexto. */
export function upcomingBirthdays(list: { id: string; full_name: string; birth_date: string | null }[], todayISO: string, horizon = 30): Bday[] {
  const [ty, tm, td] = todayISO.split("-").map(Number);
  const t0 = Date.UTC(ty, tm - 1, td);
  const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const out: Bday[] = [];
  for (const s of list) {
    if (!s.birth_date) continue;
    const [by, bm, bd] = s.birth_date.split("-").map(Number);
    if (!by || !bm || !bd) continue;
    const dayIn = (y: number) => (bm === 2 && bd === 29 && !leap(y) ? 28 : bd);
    let y = ty, diff = Math.round((Date.UTC(y, bm - 1, dayIn(y)) - t0) / 86_400_000);
    if (diff < 0) { y += 1; diff = Math.round((Date.UTC(y, bm - 1, dayIn(y)) - t0) / 86_400_000); }
    if (diff <= horizon) out.push({ id: s.id, name: s.full_name, daysUntil: diff, day: dayIn(y), month: bm, turning: y - by > 0 && y - by < 120 ? y - by : null });
  }
  return out.sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name));
}
export const whenLabel = (n: number) => (n === 0 ? "hoje" : n === 1 ? "amanhã" : n === 7 ? "em 1 semana" : `em ${n} dias`);
