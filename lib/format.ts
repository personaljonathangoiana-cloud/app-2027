export const TZ = "America/Sao_Paulo";
/** Brasil não tem horário de verão desde 2019: São Paulo = UTC-3. */
export const TZ_OFFSET = "-03:00";

export function money(v: number | string | null | undefined, cents = false) {
  return Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: cents ? 2 : 0, minimumFractionDigits: cents ? 2 : 0 });
}
export function fmtDate(v: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { dateStyle: "short" }) {
  if (!v) return "—";
  // Datas puras (AAAA-MM-DD) são exibidas sem conversão de fuso.
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("pt-BR", { ...opts, timeZone: "UTC" });
  }
  return new Date(v).toLocaleString("pt-BR", { ...opts, timeZone: TZ });
}
export function fmtTime(v: string | Date) {
  return new Date(v).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
}
/** Partes da data atual no fuso de São Paulo. */
export function spParts(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const get = (t: string) => Number(p.find(x => x.type === t)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour") % 24, minute: get("minute") };
}
export const pad = (n: number) => String(n).padStart(2, "0");
/** "AAAA-MM-DD" de hoje em São Paulo. */
export function todayISO() { const t = spParts(); return `${t.year}-${pad(t.month)}-${pad(t.day)}`; }
/** Primeiro dia do mês (deslocado por `offset` meses) como "AAAA-MM-01". */
export function monthISO(offset = 0, base = spParts()) {
  const d = new Date(Date.UTC(base.year, base.month - 1 + offset, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-01`;
}
/** Instante (ISO UTC) da meia-noite de São Paulo de uma data "AAAA-MM-DD". */
export function spMidnight(dateISO: string) { return new Date(`${dateISO}T00:00:00${TZ_OFFSET}`).toISOString(); }
export function addDaysISO(dateISO: string, days: number) {
  const [y, m, d] = dateISO.split("-").map(Number);
  const r = new Date(Date.UTC(y, m - 1, d + days));
  return `${r.getUTCFullYear()}-${pad(r.getUTCMonth() + 1)}-${pad(r.getUTCDate())}`;
}
/** Data "AAAA-MM-DD" (em São Paulo) de um instante. */
export function spDateOf(v: string | Date) { const t = spParts(new Date(v)); return `${t.year}-${pad(t.month)}-${pad(t.day)}`; }
/** Converte o valor de um <input type="datetime-local"> (horário de SP) em ISO UTC. */
export function localInputToISO(v: string) { return new Date(`${v.length === 16 ? v + ":00" : v}${TZ_OFFSET}`).toISOString(); }
/** Converte ISO UTC para o valor de <input type="datetime-local"> em SP. */
export function isoToLocalInput(v: string) { const t = spParts(new Date(v)); return `${t.year}-${pad(t.month)}-${pad(t.day)}T${pad(t.hour)}:${pad(t.minute)}`; }
export const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
export const MONTHS_FULL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export function monthLabel(monthStartISO: string, full = false) {
  const [y, m] = monthStartISO.split("-").map(Number);
  return full ? `${MONTHS_FULL[m - 1]} de ${y}` : MONTHS[m - 1];
}
export function pctChange(curr: number, prev: number) {
  if (!prev) return curr > 0 ? 100 : 0;
  return Math.round(((curr - prev) / prev) * 100);
}
export function initials(name?: string | null) {
  if (!name) return "?";
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] || "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}
export function firstName(name?: string | null) { return (name || "").trim().split(/\s+/)[0] || ""; }
export function waLink(phone: string | null | undefined, text: string) {
  const digits = (phone || "").replace(/\D/g, "");
  const full = digits.length === 10 || digits.length === 11 ? "55" + digits : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}
export const STATUS_LABEL: Record<string, string> = {
  active: "Ativo", inactive: "Inativo", pending: "Pendente", paid: "Pago", overdue: "Atrasado", cancelled: "Cancelado",
  confirmed: "Confirmada", completed: "Concluída"
};
export const FOCUS_OPTIONS = [
  { value: "forca", label: "Força" }, { value: "hipertrofia", label: "Hipertrofia" }, { value: "funcional", label: "Funcional" },
  { value: "emagrecimento", label: "Emagrecimento" }, { value: "mobilidade", label: "Mobilidade" }, { value: "eletroestimulacao", label: "Eletroestimulação" },
  { value: "outro", label: "Outro" }
];
export const focusLabel = (v?: string | null) => FOCUS_OPTIONS.find(f => f.value === v)?.label || (v ? v : "—");
export const CLASS_CATEGORIES = ["Personal", "Treino Personalizado", "Musculação", "Funcional", "Força", "Hipertrofia", "Eletroestimulação", "Avaliação física"];
export const WEEKDAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
export const PAYMENT_METHODS = ["Pix", "Dinheiro", "Cartão de crédito", "Cartão de débito", "Transferência", "Boleto"];
