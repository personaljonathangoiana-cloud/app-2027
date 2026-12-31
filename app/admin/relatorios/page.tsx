import Link from "next/link";
import { Download, Users, CircleDollarSign, Activity, Receipt, Trophy } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Avatar, PageHeader } from "@/components/ui";
import { BarsChart } from "@/components/charts-lazy";
import { addDaysISO, money, monthISO, monthLabel, spDateOf, spMidnight, todayISO } from "@/lib/format";
import { rows } from "@/lib/types";

export const metadata = { title: "Relatórios" };

export default async function ReportsPage() {
  const { supabase } = await requireAdmin();
  const today = todayISO();
  const start12 = monthISO(-11);
  const since84 = addDaysISO(today, -83);
  const [payRes, sessRes, stRes, lateRes] = await Promise.all([
    supabase.from("payments").select("amount, paid_at").eq("status", "paid").gte("paid_at", spMidnight(start12)),
    supabase.from("workout_sessions").select("student_id, completed_at, students(full_name)").gte("completed_at", spMidnight(since84)),
    supabase.from("students").select("id, status, monthly_fee, created_at"),
    supabase.from("payments").select("amount").eq("status", "pending").lt("due_at", today)
  ]);
  const pays = rows<{ amount: number; paid_at: string }>(payRes.data);
  const revenueByMonth = Array.from({ length: 12 }, (_, i) => {
    const m = monthISO(i - 11), n = monthISO(i - 10);
    return { label: monthLabel(m), value: Math.round(pays.filter(p => { const d = spDateOf(p.paid_at); return d >= m && d < n; }).reduce((s, p) => s + Number(p.amount), 0)) };
  });
  const total12 = revenueByMonth.reduce((s, x) => s + x.value, 0);
  const monthsWithRevenue = revenueByMonth.filter(x => x.value > 0).length || 1;

  const sessions = rows<{ student_id: string; completed_at: string; students: { full_name: string } | null }>(sessRes.data);
  const weekly = Array.from({ length: 12 }, (_, i) => {
    const s = addDaysISO(since84, i * 7), e = addDaysISO(s, 7);
    const [, m, d] = s.split("-");
    return { label: `${d}/${m}`, value: sessions.filter(x => { const dd = spDateOf(x.completed_at); return dd >= s && dd < e; }).length };
  });
  const since30 = addDaysISO(today, -29);
  const ranking = new Map<string, { name: string; count: number }>();
  for (const x of sessions) if (spDateOf(x.completed_at) >= since30) {
    const r = ranking.get(x.student_id) || { name: x.students?.full_name || "Aluno", count: 0 };
    r.count++; ranking.set(x.student_id, r);
  }
  const top = [...ranking.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 8);

  const students = rows<{ id: string; status: string; monthly_fee: number | null }>(stRes.data);
  const active = students.filter(s => s.status === "active");
  const mrr = active.reduce((s, x) => s + Number(x.monthly_fee || 0), 0);
  const late = rows<{ amount: number }>(lateRes.data).reduce((s, p) => s + Number(p.amount), 0);
  const activeIds = new Set(active.map(s => s.id));
  const engaged = new Set(sessions.filter(x => spDateOf(x.completed_at) >= since30 && activeIds.has(x.student_id)).map(x => x.student_id)).size;

  return (
    <div className="animate-in">
      <PageHeader title="Relatórios" subtitle="Indicadores do negócio e da evolução dos alunos." actions={
        <div className="flex flex-wrap gap-2">
          {[["alunos", "Alunos"], ["pagamentos", "Pagamentos"], ["treinos", "Treinos"]].map(([k, l]) => (
            <a key={k} href={`/admin/relatorios/exportar?tipo=${k}`} className="btn-ghost btn-sm"><Download size={13} /> {l} (CSV)</a>
          ))}
        </div>
      } />
      <section className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi Icon={Users} label="Alunos ativos / total" value={`${active.length} / ${students.length}`} />
        <Kpi Icon={CircleDollarSign} label="Receita recorrente prevista" value={money(mrr)} sub="soma das mensalidades ativas" />
        <Kpi Icon={Receipt} label="Faturamento médio mensal" value={money(total12 / monthsWithRevenue)} sub={`total 12 meses: ${money(total12)}`} />
        <Kpi Icon={Activity} label="Alunos treinando (30 dias)" value={`${engaged} de ${active.length}`} sub={late ? `Inadimplência: ${money(late)}` : "Sem inadimplência"} />
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="card p-5"><h3 className="card-title mb-3">Faturamento — últimos 12 meses</h3><div className="h-72"><BarsChart currency data={revenueByMonth} /></div></div>
        <div className="card p-5"><h3 className="card-title mb-3">Treinos concluídos por semana</h3><div className="h-72"><BarsChart data={weekly} /></div></div>
      </div>
      <div className="card mt-4 p-5">
        <h3 className="card-title mb-3"><Trophy size={18} className="text-gold" /> Ranking de frequência (últimos 30 dias)</h3>
        {top.length === 0 ? <p className="text-sm text-neutral-500">Os treinos registrados pelos alunos no app aparecerão aqui.</p> : (
          <ol className="grid gap-2 sm:grid-cols-2">
            {top.map(([id, r], i) => (
              <li key={id}><Link href={`/admin/alunos/${id}`} className="flex items-center gap-3 rounded-xl border border-neutral-800 bg-black/40 p-3 hover:border-gold/40">
                <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${i < 3 ? "gold-gradient text-black" : "bg-neutral-800"}`}>{i + 1}</span>
                <Avatar name={r.name} size={32} /><span className="flex-1 font-medium">{r.name}</span><span className="text-sm text-gold-light">{r.count} treinos</span>
              </Link></li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Kpi({ Icon, label, value, sub }: { Icon: typeof Users; label: string; value: string; sub?: string }) {
  return (
    <div className="card flex items-center gap-4 p-5">
      <Icon size={32} className="shrink-0 text-gold" />
      <div className="min-w-0"><p className="text-sm text-neutral-300">{label}</p><p className="font-display text-2xl font-bold">{value}</p>{sub && <p className="truncate text-xs text-neutral-500">{sub}</p>}</div>
    </div>
  );
}
