import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Sparkles, CircleDollarSign, Clock, CircleAlert, Star, MessageCircle, Trash2, Wallet } from "lucide-react";
import { requireAdmin, getSettings } from "@/lib/auth";
import { Avatar, EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/confirm-button";
import { createPayment, deletePayment, generateMonthlyCharges, markPaid, setPaymentStatus } from "./actions";
import { fmtDate, money, monthISO, monthLabel, PAYMENT_METHODS, spMidnight, todayISO, waLink } from "@/lib/format";
import { rows, type Payment } from "@/lib/types";

export const metadata = { title: "Financeiro" };

type P = Payment & { students: { full_name: string; phone: string | null } | null };

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ mes?: string; aluno?: string }> }) {
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}-01$/.test(sp.mes || "") ? sp.mes! : monthISO(0);
  const [y, m] = month.split("-").map(Number);
  const next = monthISO(1, { year: y, month: m, day: 1, hour: 0, minute: 0 });
  const prev = monthISO(-1, { year: y, month: m, day: 1, hour: 0, minute: 0 });
  const today = todayISO();
  const back = `/admin/financeiro?mes=${month}${sp.aluno ? `&aluno=${sp.aluno}` : ""}`;
  const { supabase } = await requireAdmin();
  const settings = await getSettings();

  let monthQ = supabase.from("payments").select("*, students(full_name, phone)").gte("due_at", month).lt("due_at", next).order("due_at");
  let lateQ = supabase.from("payments").select("*, students(full_name, phone)").eq("status", "pending").lt("due_at", today).order("due_at");
  if (sp.aluno) { monthQ = monthQ.eq("student_id", sp.aluno); lateQ = lateQ.eq("student_id", sp.aluno); }
  const [monthRes, lateRes, paidRes, stRes] = await Promise.all([
    monthQ, lateQ,
    supabase.from("payments").select("amount").eq("status", "paid").gte("paid_at", spMidnight(month)).lt("paid_at", spMidnight(next)),
    supabase.from("students").select("id, full_name, monthly_fee").eq("status", "active").order("full_name")
  ]);
  const monthList = rows<P>(monthRes.data);
  const lateOther = rows<P>(lateRes.data).filter(p => !monthList.some(x => x.id === p.id));
  const students = rows<{ id: string; full_name: string; monthly_fee: number | null }>(stRes.data);
  const received = rows<{ amount: number }>(paidRes.data).reduce((s, p) => s + Number(p.amount), 0);
  const isLate = (p: Payment) => p.status === "pending" && !!p.due_at && p.due_at < today;
  const pending = monthList.filter(p => p.status === "pending" && !isLate(p)).reduce((s, p) => s + Number(p.amount), 0);
  const overdueAll = [...monthList.filter(isLate), ...lateOther];
  const overdue = overdueAll.reduce((s, p) => s + Number(p.amount), 0);
  const goal = Number(settings.monthly_goal || 0);
  const goalPct = goal ? Math.min(100, Math.round((received / goal) * 100)) : 0;
  const studentName = sp.aluno ? students.find(s => s.id === sp.aluno)?.full_name : null;

  const Row = ({ p }: { p: P }) => {
    const late = isLate(p);
    const remind = `Olá, ${(p.students?.full_name || "").split(" ")[0]}! Tudo bem? Passando para lembrar da mensalidade de ${money(p.amount, true)} com vencimento em ${fmtDate(p.due_at)}. Qualquer dúvida, estou à disposição. 💪`;
    return (
      <tr>
        <td><div className="flex items-center gap-3"><Avatar name={p.students?.full_name || "?"} size={34} /><div><Link href={`/admin/alunos/${p.student_id}`} className="font-semibold hover:text-gold-light">{p.students?.full_name}</Link><p className="text-xs text-neutral-500">{p.notes || (p.reference_month ? `Mensalidade ${monthLabel(p.reference_month, true)}` : "Lançamento")}</p></div></div></td>
        <td className="whitespace-nowrap">{fmtDate(p.due_at)}</td>
        <td className="whitespace-nowrap font-semibold">{money(p.amount, true)}</td>
        <td><StatusBadge status={late ? "overdue" : p.status} />{p.status === "pending" && p.student_informed_at && <p className="mt-1 text-[11px] font-semibold text-gold-soft">Aluno avisou que pagou. Confira no extrato.</p>}{p.status === "paid" && <p className="mt-1 text-[11px] text-neutral-500">{fmtDate(p.paid_at)} · {p.payment_method || "—"}</p>}</td>
        <td>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {p.status === "pending" && (
              <form action={markPaid.bind(null, p.id, back)} className="flex items-center gap-1.5">
                <select name="payment_method" defaultValue="Pix" className="input !w-auto !py-1.5 !text-xs">{PAYMENT_METHODS.map(x => <option key={x}>{x}</option>)}</select>
                <input type="date" name="paid_on" defaultValue={today} className="input !w-auto !py-1.5 !text-xs" aria-label="Data do pagamento" />
                <SubmitButton className="btn-gold btn-sm" pendingText="...">Receber</SubmitButton>
              </form>
            )}
            {late && p.students?.phone && <a href={waLink(p.students.phone, remind)} target="_blank" rel="noreferrer" className="btn-ghost btn-sm" title="Lembrar pelo WhatsApp"><MessageCircle size={13} /></a>}
            {p.status === "pending" && <form action={setPaymentStatus.bind(null, p.id, "cancelled", back)}><ConfirmButton className="btn-ghost btn-sm" message="Cancelar esta cobrança?">Cancelar</ConfirmButton></form>}
            {(p.status === "paid" || p.status === "cancelled") && <form action={setPaymentStatus.bind(null, p.id, "pending", back)}><ConfirmButton className="btn-ghost btn-sm" message="Voltar este lançamento para pendente?">Reabrir</ConfirmButton></form>}
            <form action={deletePayment.bind(null, p.id, back)}><ConfirmButton className="btn-ghost btn-sm hover:!text-red-300" message="Excluir este lançamento?"><Trash2 size={13} /></ConfirmButton></form>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="animate-in">
      <PageHeader title="Financeiro" subtitle={studentName ? `Lançamentos de ${studentName}` : "Mensalidades, recebimentos e inadimplência."}
        actions={<>
          {studentName && <Link href={`/admin/financeiro?mes=${month}`} className="btn-ghost">Ver todos</Link>}
          <form action={generateMonthlyCharges.bind(null, month)}><SubmitButton className="btn-outline" pendingText="Gerando..."><Sparkles size={16} /> Gerar mensalidades de {monthLabel(month)}</SubmitButton></form>
          <a href="#novo" className="btn-gold"><Plus size={17} /> Lançamento</a>
        </>} />

      <div className="card mb-4 flex items-center justify-between gap-3 p-3">
        <Link href={`/admin/financeiro?mes=${prev}`} className="btn-ghost !p-2" aria-label="Mês anterior"><ChevronLeft size={18} /></Link>
        <p className="font-semibold capitalize">{monthLabel(month, true)}</p>
        <Link href={`/admin/financeiro?mes=${next}`} className="btn-ghost !p-2" aria-label="Próximo mês"><ChevronRight size={18} /></Link>
      </div>

      <section className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi Icon={CircleDollarSign} label="Recebido no mês" value={money(received, true)} tone="gold" />
        <Kpi Icon={Clock} label="A receber (no prazo)" value={money(pending, true)} />
        <Kpi Icon={CircleAlert} label="Em atraso" value={money(overdue, true)} tone={overdue ? "red" : undefined} />
        <div className="card p-5">
          <div className="flex items-center gap-3"><Star className="fill-gold text-gold" size={26} /><p className="flex-1 text-sm text-neutral-300">Meta: {money(goal)}</p><span className="font-bold">{goalPct}%</span></div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-neutral-800"><div className="h-full gold-gradient" style={{ width: `${goalPct}%` }} /></div>
          <Link href="/admin/configuracoes" className="mt-2 block text-xs text-gold-soft">Alterar meta</Link>
        </div>
      </section>

      {overdueAll.length > 0 && (
        <div className="card mb-5 overflow-hidden !border-red-900/50">
          <p className="flex items-center gap-2 border-b border-red-900/40 bg-red-950/30 px-4 py-3 text-sm font-semibold text-red-200"><CircleAlert size={16} /> Em atraso ({overdueAll.length})</p>
          <div className="table-wrap"><table className="table"><tbody>{overdueAll.map(p => <Row key={p.id} p={p} />)}</tbody></table></div>
        </div>
      )}

      <div className="card overflow-hidden">
        <p className="border-b border-neutral-800 px-4 py-3 text-sm font-semibold">Pagamentos de {monthLabel(month, true)}</p>
        {monthList.length === 0 ? (
          <EmptyState Icon={Wallet} title="Nenhum lançamento neste mês" text="Use “Gerar mensalidades” para criar as cobranças dos alunos ativos automaticamente (valor e dia do pagamento vêm do cadastro do aluno)." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Aluno</th><th>Data do pagamento</th><th>Valor</th><th>Status</th><th className="text-right">Ações</th></tr></thead>
              <tbody>{monthList.filter(p => !isLate(p)).map(p => <Row key={p.id} p={p} />)}</tbody>
            </table>
          </div>
        )}
      </div>

      <form id="novo" action={createPayment} className="card card-glow mt-6 scroll-mt-24 space-y-4 p-5 sm:p-6">
        <input type="hidden" name="back" value={back} />
        <h3 className="card-title"><Plus size={18} className="text-gold" /> Novo lançamento</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block"><span className="label">Aluno *</span>
            <select name="student_id" required defaultValue={sp.aluno || ""} className="input"><option value="" disabled>Selecione</option>{students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select>
          </label>
          <label className="block"><span className="label">Valor (R$) *</span><input name="amount" required inputMode="decimal" className="input" placeholder="350,00" /></label>
          <label className="block"><span className="label">Aulas do pacote</span><input name="classes" type="number" min={0} max={200} inputMode="numeric" className="input" placeholder="10 (opcional)" /></label>
          <label className="block"><span className="label">Data do pagamento *</span><input name="due_at" type="date" required defaultValue={today} className="input" /></label>
          <label className="block"><span className="label">Descrição</span><input name="notes" className="input" placeholder="Avaliação física, pacote..." /></label>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="paid_now" className="h-4 w-4 accent-[#D6A84F]" /> Já foi pago</label>
          <select name="payment_method" defaultValue="Pix" className="input !w-auto">{PAYMENT_METHODS.map(x => <option key={x}>{x}</option>)}</select>
          <div className="flex-1" />
          <SubmitButton>Salvar lançamento</SubmitButton>
        </div>
      </form>
      <p className="mt-3 text-center text-xs text-neutral-600">Datas no horário de Brasília. O “Recebido no mês” considera a data em que o pagamento foi registrado.</p>
    </div>
  );
}

function Kpi({ Icon, label, value, tone }: { Icon: typeof Clock; label: string; value: string; tone?: "gold" | "red" }) {
  return (
    <div className="card flex items-center gap-4 p-5">
      <Icon size={34} className={tone === "red" ? "text-red-400" : "text-gold"} />
      <div><p className="text-sm text-neutral-300">{label}</p><p className={`font-display text-2xl font-bold ${tone === "red" ? "text-red-300" : ""}`}>{value}</p></div>
    </div>
  );
}
