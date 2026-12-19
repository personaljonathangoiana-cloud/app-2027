import { monthISO, pad, spDateOf, spMidnight } from "@/lib/format";

export const DRE_CATEGORIES = [
  "Equipamentos", "Uniformes e roupas", "Marketing e divulgação", "Impostos e taxas", "Aluguel/espaço", "Software e assinaturas",
  "Manutenção de equipamentos", "Cursos e capacitação", "Material de consumo", "Transporte/combustível", "Taxas de maquininha/banco", "Outros"
];
export const INVESTMENT_DEFAULT = new Set(["Equipamentos"]);

export type Expense = { id: string; description: string; amount: number; spent_on: string; category: string; is_investment: boolean; notes: string | null };
export type FixedCost = { id: string; description: string; amount: number; due_day: number; category: string; start_month: string; end_month: string | null };
export type MonthDre = {
  month: string; received: number; toReceive: number; fixed: number; variable: number; invest: number;
  operating: number; margin: number | null; prolabore: number; net: number; cash: number;
};

export const shiftMonth = (month: string, offset: number) => {
  const [y, m] = month.split("-").map(Number);
  return monthISO(offset, { year: y, month: m, day: 1, hour: 0, minute: 0 });
};
export const fixedActiveIn = (c: FixedCost, month: string) => c.start_month <= month && (!c.end_month || c.end_month >= month);

export function computeMonth(month: string, a: {
  paid: { amount: number; paid_at: string }[]; open: { amount: number; due_at: string }[];
  expenses: Expense[]; fixed: FixedCost[]; prolabore: number;
}): MonthDre {
  const key = month.slice(0, 7);
  const received = a.paid.filter(p => spDateOf(p.paid_at).slice(0, 7) === key).reduce((t, p) => t + Number(p.amount), 0);
  const toReceive = a.open.filter(p => (p.due_at || "").slice(0, 7) === key).reduce((t, p) => t + Number(p.amount), 0);
  const fixed = a.fixed.filter(c => fixedActiveIn(c, month)).reduce((t, c) => t + Number(c.amount), 0);
  const mine = a.expenses.filter(e => e.spent_on.slice(0, 7) === key);
  const variable = mine.filter(e => !e.is_investment).reduce((t, e) => t + Number(e.amount), 0);
  const invest = mine.filter(e => e.is_investment).reduce((t, e) => t + Number(e.amount), 0);
  const operating = received - fixed - variable;
  const net = operating - a.prolabore;
  return { month, received, toReceive, fixed, variable, invest, operating, margin: received > 0 ? (operating / received) * 100 : null, prolabore: a.prolabore, net, cash: net - invest };
}

export const monthRange = (month: string, n: number) => Array.from({ length: n }, (_, i) => shiftMonth(month, i - (n - 1)));
export const rangeBounds = (months: string[]) => {
  const first = months[0], next = shiftMonth(months[months.length - 1], 1);
  return { first, next, fromTs: spMidnight(first), toTs: spMidnight(next) };
};
void pad;
