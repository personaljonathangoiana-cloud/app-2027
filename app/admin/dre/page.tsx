import Link from "next/link";
import { ChevronLeft, ChevronRight, Landmark, Pencil, Plus, Repeat, Target, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { EmptyState, PageHeader } from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/confirm-button";
import ExpenseForm from "@/components/expense-form";
import { addFixedCost, changeFixedCost, deleteExpense, endFixedCost, saveDreSettings, saveExpense } from "./actions";
import { computeMonth, DRE_CATEGORIES, fixedActiveIn, monthRange, rangeBounds, shiftMonth, type Expense, type FixedCost } from "@/lib/dre";
import { fmtDate, money, monthISO, monthLabel, todayISO } from "@/lib/format";
import { rows } from "@/lib/types";

export const metadata = { title: "DRE" };

const pct = (v: number | null) => (v === null ? "—" : `${v.toFixed(1).replace(".", ",")}%`);
const sign = (v: number) => (v < 0 ? "text-red-400" : "text-emerald-400");

export default async function DrePage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}-01$/.test(sp.mes || "") ? sp.mes! : monthISO(0);
  const next = shiftMonth(month, 1), prev = shiftMonth(month, -1);
  const months = monthRange(month, 6);
  const { first, next: after, fromTs, toTs } = rangeBounds(months);
  const today = todayISO();
  const { supabase, user } = await requireAdmin();

  const [paidRes, openRes, expRes, fixRes, setRes] = await Promise.all([
    supabase.from("payments").select("amount, paid_at").eq("status", "paid").gte("paid_at", fromTs).lt("paid_at", toTs),
    supabase.from("payments").select("amount, due_at").in("status", ["pending", "overdue"]).gte("due_at", first).lt("due_at", after),
    supabase.from("expenses").select("*").gte("spent_on", first).lt("spent_on", after).order("spent_on", { ascending: false }),
    supabase.from("fixed_costs").select("*").lt("start_month", after).order("description"),
    supabase.from("trainer_settings").select("prolabore, result_goal").eq("admin_id", user.id).maybeSingle()
  ]);
  const paid = rows<{ amount: number; paid_at: string }>(paidRes.data);
  const open = rows<{ amount: number; due_at: string }>(openRes.data);
  const expenses = rows<Expense>(expRes.data);
  const fixed = rows<FixedCost>(fixRes.data);
  const cfg = (setRes.data || {}) as { prolabore?: number; result_goal?: number };
  const prolabore = Number(cfg.prolabore || 0), goal = Number(cfg.result_goal || 0);

  const series = months.map(m => computeMonth(m, { paid, open, expenses, fixed, prolabore }));
  const cur = series[series.length - 1], prv = computeMonth(prev, { paid, open, expenses, fixed, prolabore });
  const monthExpenses = expenses.filter(e => e.spent_on.slice(0, 7) === month.slice(0, 7));
  const monthFixed = fixed.filter(c => fixedActiveIn(c, month));
  const goalPct = goal ? Math.max(0, Math.min(100, Math.round((cur.operating / goal) * 100))) : 0;
  const maxBar = Math.max(1, ...series.flatMap(s => [s.received, s.fixed + s.variable]));
  const investTotal = expenses.filter(e => e.is_investment).reduce((t, e) => t + Number(e.amount), 0);

  const Line = ({ label, value, strong = false, minus = false, note }: { label: string; value: number; strong?: boolean; minus?: boolean; note?: string }) => (
    <tr className={strong ? "bg-white/[.03]" : ""}>
      <td className={`py-3 pl-5 ${strong ? "font-semibold" : "text-neutral-300"}`}>{minus ? "(−) " : strong ? "= " : ""}{label}{note && <span className="block text-[11px] font-normal text-neutral-500">{note}</span>}</td>
      <td className={`py-3 pr-5 text-right ${strong ? `font-bold ${sign(value)}` : ""}`}>{minus ? "− " : ""}{money(Math.abs(value) < 0.005 ? 0 : value, true)}</td>
      <td className="hidden py-3 pr-5 text-right text-xs text-neutral-500 sm:table-cell">{ratio(label, value)}</td>
    </tr>
  );
  function ratio(_l: string, v: number) { return cur.received > 0 ? pct((v / cur.received) * 100) : "—"; }

  return (
    <div className="animate-in">
      <PageHeader title="DRE" subtitle="Resultado do seu negócio: o que entrou, o que saiu e o que sobrou." actions={
        <div className="flex items-center gap-1 rounded-xl border border-neutral-800 bg-black/40 p-1">
          <Link href={`/admin/dre?mes=${prev}`} className="btn-ghost !p-2" aria-label="Mês anterior"><ChevronLeft size={18} /></Link>
          <span className="min-w-[150px] text-center text-sm font-semibold capitalize">{monthLabel(month, true)}</span>
          <Link href={`/admin/dre?mes=${next}`} className="btn-ghost !p-2" aria-label="Próximo mês"><ChevronRight size={18} /></Link>
        </div>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { l: "Receita recebida", v: cur.received, p: prv.received },
          { l: "Despesas do mês", v: cur.fixed + cur.variable, p: prv.fixed + prv.variable },
          { l: "Resultado operacional", v: cur.operating, p: prv.operating },
          { l: "Lucro líquido", v: cur.net, p: prv.net }
        ].map(c => {
          const diff = c.p ? ((c.v - c.p) / Math.abs(c.p)) * 100 : null;
          return (
            <div key={c.l} className="card p-5">
              <p className="text-xs uppercase tracking-wider text-neutral-400">{c.l}</p>
              <p className={`mt-2 font-display text-2xl font-bold ${c.l.includes("Resultado") || c.l.includes("Lucro") ? sign(c.v) : ""}`}>{money(c.v, true)}</p>
              <p className="mt-1 flex items-center gap-1 text-xs text-neutral-500">{diff === null ? "sem base de comparação" : <>{diff >= 0 ? <TrendingUp size={13} className="text-emerald-400" /> : <TrendingDown size={13} className="text-red-400" />} {diff >= 0 ? "+" : ""}{diff.toFixed(0)}% vs. mês anterior</>}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_420px]">
        <div className="space-y-5">
          <div className="card overflow-hidden">
            <p className="flex items-center gap-2 border-b border-neutral-800 px-5 py-4 font-semibold"><Landmark size={18} className="text-gold" /> Demonstração do resultado · <span className="capitalize">{monthLabel(month, true)}</span></p>
            <div className="overflow-x-auto"><table className="w-full text-sm"><tbody>
              <Line label="Receita recebida" value={cur.received} strong note="Pagamentos marcados como pagos no mês" />
              <Line label="Custos fixos" value={cur.fixed} minus />
              <Line label="Despesas variáveis" value={cur.variable} minus />
              <Line label="Resultado operacional" value={cur.operating} strong note={`Margem operacional: ${pct(cur.margin)}`} />
              <Line label="Pró-labore" value={cur.prolabore} minus note="Sua retirada mensal" />
              <Line label="Lucro líquido" value={cur.net} strong />
              <Line label="Investimentos do mês" value={cur.invest} minus note="Equipamentos e afins, à parte do resultado" />
              <Line label="Caixa do mês" value={cur.cash} strong note="O que realmente sobrou depois de tudo" />
            </tbody></table></div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-800 px-5 py-3 text-sm">
              <span className="text-neutral-400">A receber neste mês (pendente/atrasado)</span><b className="text-amber-300">{money(cur.toReceive, true)}</b>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-800 px-5 py-3 text-sm">
              <span className="text-neutral-400">Investimento acumulado (últimos 6 meses)</span><b>{money(investTotal, true)}</b>
            </div>
          </div>

          <div className="card p-5">
            <p className="mb-4 font-semibold">Últimos 6 meses</p>
            <div className="flex h-44 items-end gap-3">
              {series.map(s => (
                <div key={s.month} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex h-36 w-full items-end justify-center gap-1">
                    <div className="w-1/3 rounded-t bg-gold/80" style={{ height: `${(s.received / maxBar) * 100}%` }} title={`Receita ${money(s.received, true)}`} />
                    <div className="w-1/3 rounded-t bg-neutral-600" style={{ height: `${((s.fixed + s.variable) / maxBar) * 100}%` }} title={`Despesas ${money(s.fixed + s.variable, true)}`} />
                    <div className={`w-1/3 rounded-t ${s.operating >= 0 ? "bg-emerald-500/80" : "bg-red-500/80"}`} style={{ height: `${(Math.abs(s.operating) / maxBar) * 100}%` }} title={`Resultado ${money(s.operating, true)}`} />
                  </div>
                  <span className="text-[11px] capitalize text-neutral-400">{monthLabel(s.month)}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 flex flex-wrap gap-4 text-[11px] text-neutral-400"><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-gold/80" />Receita</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-neutral-600" />Despesas</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-emerald-500/80" />Resultado</span></p>
          </div>

          <div className="card overflow-hidden">
            <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Despesas e investimentos do mês</p>
            {monthExpenses.length === 0 ? <EmptyState Icon={Plus} title="Nenhuma despesa lançada" text="Use o formulário ao lado para lançar uniformes, equipamentos, anúncios e outros gastos." /> : (
              <ul className="divide-y divide-neutral-900">
                {monthExpenses.map(e => (
                  <li key={e.id} className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{e.description}</p>
                        <p className="text-xs text-neutral-500">{fmtDate(e.spent_on)} · {e.category}{e.is_investment && <span className="ml-2 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gold-light">Investimento</span>}</p>
                      </div>
                      <b className="shrink-0">{money(e.amount, true)}</b>
                      <form action={deleteExpense.bind(null, e.id, month)}><ConfirmButton message="Excluir esta despesa?" className="btn-ghost !p-2 text-red-400"><Trash2 size={15} /></ConfirmButton></form>
                    </div>
                    <details className="mt-1"><summary className="cursor-pointer text-xs text-gold-light"><Pencil size={11} className="mr-1 inline" />Editar</summary>
                      <div className="mt-3 rounded-xl border border-neutral-800 p-3"><ExpenseForm action={saveExpense} mes={month} today={today} initial={e} submitLabel="Salvar alterações" /></div></details>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <div className="card space-y-3 p-5" id="novo">
            <h3 className="card-title"><Plus size={18} className="text-gold" /> Lançar despesa</h3>
            <ExpenseForm action={saveExpense} mes={month} today={today} />
          </div>

          <div className="card space-y-3 p-5">
            <h3 className="card-title"><Repeat size={18} className="text-gold" /> Custos fixos</h3>
            <p className="text-xs text-neutral-500">Cadastre uma vez: entram sozinhos na DRE todo mês, a partir de <span className="capitalize">{monthLabel(month, true)}</span>.</p>
            {monthFixed.length === 0 ? <p className="py-2 text-sm text-neutral-500">Nenhum custo fixo ativo neste mês.</p> : (
              <ul className="divide-y divide-neutral-900">
                {monthFixed.map(c => (
                  <li key={c.id} className="py-3">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1"><p className="truncate font-medium">{c.description}</p><p className="text-xs text-neutral-500">{c.category} · todo dia {c.due_day}</p></div>
                      <b>{money(c.amount, true)}</b>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <details className="flex-1"><summary className="cursor-pointer text-xs text-gold-light">Alterar valor</summary>
                        <form action={changeFixedCost.bind(null, c.id)} className="mt-2 flex gap-2"><input type="hidden" name="mes" value={month} /><input name="amount" required inputMode="decimal" defaultValue={String(c.amount).replace(".", ",")} className="input !py-1.5" /><SubmitButton className="btn-outline btn-sm" pendingText="...">Salvar</SubmitButton></form>
                        <p className="mt-1 text-[11px] text-neutral-500">Vale daqui em diante; meses anteriores não mudam.</p></details>
                      <form action={endFixedCost.bind(null, c.id, month)}><ConfirmButton message="Encerrar este custo fixo a partir deste mês?" className="text-xs text-red-400 underline">Encerrar</ConfirmButton></form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <form action={addFixedCost} className="grid gap-2 border-t border-neutral-800 pt-3 sm:grid-cols-2">
              <input type="hidden" name="mes" value={month} />
              <input name="description" required maxLength={120} className="input sm:col-span-2" placeholder="Novo custo fixo (ex.: Internet)" />
              <input name="amount" required inputMode="decimal" className="input" placeholder="Valor (R$)" />
              <input name="due_day" type="number" min={1} max={31} defaultValue={5} className="input" aria-label="Dia do mês" title="Dia do mês" />
              <select name="category" defaultValue="Aluguel/espaço" className="input sm:col-span-2">{DRE_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
              <div className="sm:col-span-2"><SubmitButton className="btn-outline w-full" pendingText="Cadastrando...">Cadastrar custo fixo</SubmitButton></div>
            </form>
          </div>

          <form action={saveDreSettings} className="card space-y-3 p-5">
            <input type="hidden" name="mes" value={month} />
            <h3 className="card-title"><Target size={18} className="text-gold" /> Pró-labore e meta</h3>
            <label className="block"><span className="label">Pró-labore mensal (R$)</span><input name="prolabore" inputMode="decimal" defaultValue={prolabore ? String(prolabore).replace(".", ",") : ""} className="input" placeholder="Quanto você retira por mês" /></label>
            <label className="block"><span className="label">Meta de resultado operacional (R$)</span><input name="result_goal" inputMode="decimal" defaultValue={goal ? String(goal).replace(".", ",") : ""} className="input" placeholder="Quanto quer que sobre por mês" /></label>
            {goal > 0 && (
              <div>
                <div className="mb-1 flex justify-between text-xs text-neutral-400"><span>Resultado de {monthLabel(month)}: {money(cur.operating, true)}</span><span>{goalPct}% da meta</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-neutral-800"><div className="h-full rounded-full gold-gradient" style={{ width: `${goalPct}%` }} /></div>
                <p className="mt-1 text-[11px] text-neutral-500">{cur.operating >= goal ? "Meta batida! 🎯" : `Faltam ${money(goal - cur.operating, true)} para a meta.`}</p>
              </div>
            )}
            <SubmitButton className="btn-gold w-full">Salvar</SubmitButton>
          </form>
        </div>
      </div>
    </div>
  );
}
