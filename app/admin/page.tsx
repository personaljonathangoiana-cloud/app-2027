import Link from "next/link";
import {
  Users, CalendarCheck, CalendarDays, CircleDollarSign, ArrowRight, ChartNoAxesCombined, Trophy, Star, Bell,
  Wallet, Dumbbell, Zap, Heart, CircleCheck, ChevronDown, CircleAlert, Cake
} from "lucide-react";
import { requireAdmin, getSettings } from "@/lib/auth";
import { RevenueChart } from "@/components/charts-lazy";
import QuickSignup from "@/components/quick-signup";
import { Avatar, StatCard, Trend } from "@/components/ui";
import {
  money, monthISO, spMidnight, spParts, spDateOf, todayISO, addDaysISO, fmtTime, pctChange, monthLabel, focusLabel, STATUS_LABEL
} from "@/lib/format";
import { rows } from "@/lib/types";
import { upcomingBirthdays, whenLabel } from "@/lib/birthdays";
import { getClassBalance } from "@/lib/class-balance";

export const metadata = { title: "Dashboard" };

type Appt = { id: string; starts_at: string; status: string; category: string | null; students: { full_name: string } | null };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const { periodo } = await searchParams;
  const months = periodo === "12" ? 12 : 6;
  const { supabase, user } = await requireAdmin();
  const settings = await getSettings();

  const now = new Date();
  const today = todayISO();
  const thisMonth = monthISO(0), prevMonth = monthISO(-1), nextMonth = monthISO(1);
  const historyStart = monthISO(-11);
  const weekAgo = addDaysISO(today, -7), weekAhead = addDaysISO(today, 8);
  const tenWeeksAgo = addDaysISO(today, -70);

  const [studentsRes, newStudentsRes, paymentsRes, apptRes, sessionsRes, plansRes, unreadRes, upcomingRes] = await Promise.all([
    supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "active").gte("created_at", spMidnight(thisMonth)),
    supabase.from("payments").select("amount, paid_at").eq("status", "paid").gte("paid_at", spMidnight(historyStart)),
    supabase.from("appointments").select("id, starts_at, status, category, students(full_name)")
      .gte("starts_at", spMidnight(prevMonth)).lt("starts_at", spMidnight(weekAhead > nextMonth ? weekAhead : nextMonth)).order("starts_at"),
    supabase.from("workout_sessions").select("completed_at").gte("completed_at", spMidnight(tenWeeksAgo < prevMonth ? tenWeeksAgo : prevMonth)),
    supabase.from("workout_plans").select("focus").eq("active", true),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("admin_id", user.id).eq("sender", "student").is("read_at", null),
    supabase.from("appointments").select("id", { count: "exact", head: true }).eq("status", "confirmed").gte("starts_at", now.toISOString())
  ]);

  /* ---------- KPIs ---------- */
  const activeStudents = studentsRes.count || 0;
  const studentsTrend = pctChange(activeStudents, activeStudents - (newStudentsRes.count || 0));

  const appts = rows<Appt>(apptRes.data);
  const valid = appts.filter(a => a.status !== "cancelled");
  const inMonth = (a: Appt, m: string, next: string) => spDateOf(a.starts_at) >= m && spDateOf(a.starts_at) < next;
  const classesMonth = valid.filter(a => inMonth(a, thisMonth, nextMonth)).length;
  const classesPrev = valid.filter(a => inMonth(a, prevMonth, thisMonth)).length;
  const upcoming = valid.filter(a => a.status === "confirmed" && new Date(a.starts_at) >= now);
  const nextWeek = upcoming.filter(a => spDateOf(a.starts_at) < addDaysISO(today, 7)).length;
  const lastWeek = valid.filter(a => spDateOf(a.starts_at) >= weekAgo && spDateOf(a.starts_at) < today).length;

  const payments = rows<{ amount: number; paid_at: string }>(paymentsRes.data);
  const byMonth = new Map<string, number>();
  for (const p of payments) {
    const d = spDateOf(p.paid_at).slice(0, 7) + "-01";
    byMonth.set(d, (byMonth.get(d) || 0) + Number(p.amount || 0));
  }
  const revenue = byMonth.get(thisMonth) || 0;
  const revenuePrev = byMonth.get(prevMonth) || 0;
  const revenueTrend = pctChange(revenue, revenuePrev);
  const chart = Array.from({ length: months }, (_, i) => {
    const m = monthISO(i - months + 1);
    return { label: monthLabel(m), value: Math.round(byMonth.get(m) || 0) };
  });
  // Receita semanal das últimas 10 semanas (mini barras)
  const weekly = Array.from({ length: 10 }, (_, i) => {
    const start = addDaysISO(today, -7 * (10 - i) + 1), end = addDaysISO(start, 7);
    return payments.filter(p => { const d = spDateOf(p.paid_at); return d >= start && d < end; }).reduce((s, p) => s + Number(p.amount), 0);
  });

  /* ---------- Evolução (treinos concluídos) ---------- */
  const sessions = rows<{ completed_at: string }>(sessionsRes.data).map(s => spDateOf(s.completed_at));
  const sessMonth = sessions.filter(d => d >= thisMonth).length;
  const sessPrev = sessions.filter(d => d >= prevMonth && d < thisMonth).length;
  const sessWeekly = Array.from({ length: 8 }, (_, i) => {
    const start = addDaysISO(today, -7 * (8 - i) + 1), end = addDaysISO(start, 7);
    return sessions.filter(d => d >= start && d < end).length;
  });

  /* ---------- Distribuição de treinos ---------- */
  const focusCount = new Map<string, number>();
  for (const p of rows<{ focus: string | null }>(plansRes.data)) focusCount.set(p.focus || "outro", (focusCount.get(p.focus || "outro") || 0) + 1);
  const totalPlans = [...focusCount.values()].reduce((a, b) => a + b, 0);
  const DONUT_COLORS = ["#D6A84F", "#9a9a9a", "#4a4a4a", "#F3D48B", "#7a5a22", "#cfcfcf", "#2f2f2f"];
  const distribution = [...focusCount.entries()].sort((a, b) => b[1] - a[1])
    .map(([k, v], i) => ({ label: focusLabel(k), pct: Math.round((v / (totalPlans || 1)) * 100), color: DONUT_COLORS[i % DONUT_COLORS.length] }));

  const todayList = appts.filter(a => spDateOf(a.starts_at) === today);
  const nextThree = upcoming.slice(0, 3);
  const { data: dueRows } = await supabase.from("payments").select("amount").in("status", ["pending", "overdue"]).gte("due_at", thisMonth).lt("due_at", nextMonth);
  const toReceive = rows<{ amount: number }>(dueRows).reduce((t, p) => t + Number(p.amount || 0), 0);
  const paidCount = payments.filter(p => spDateOf(p.paid_at).slice(0, 7) === thisMonth.slice(0, 7)).length;
  const ticket = paidCount ? revenue / paidCount : 0;
  const forecast = revenue + toReceive;
  const goal = Number(settings.monthly_goal || 0);
  const goalPct = goal ? Math.min(100, Math.round((revenue / goal) * 100)) : 0;
  const { hour } = spParts();
  const [{ data: bdRows }, { data: renewAl }] = await Promise.all([
    supabase.from("students").select("id, full_name, birth_date").eq("status", "active").not("birth_date", "is", null).limit(2000),
    supabase.from("admin_alerts").select("id, student_id, title, created_at").eq("admin_id", user.id).eq("kind", "renovacao").is("read_at", null).order("created_at", { ascending: false }).limit(12),
  ]);
  // só mostra quem continua pendente (se já renovou, o saldo volta a ter aulas e o aviso some)
  const renewals: { id: string; student_id: string; title: string }[] = [];
  const renewUnique: { id: string; student_id: string; title: string }[] = [];
  for (const a of (renewAl || []) as { id: string; student_id: string; title: string }[]) {
    if (!renewUnique.some(r => r.student_id === a.student_id)) renewUnique.push(a);
  }
  const renewBalances = await Promise.all(renewUnique.map(a => getClassBalance(supabase, a.student_id).catch(() => null)));
  renewUnique.forEach((a, i) => {
    const b = renewBalances[i];
    if (b && b.hasPackages && b.used >= b.credits) renewals.push(a);
  });
  const birthdays = upcomingBirthdays((bdRows || []) as { id: string; full_name: string; birth_date: string | null }[], today, 30).slice(0, 6);

  return (
    <div className="space-y-5 animate-in">
      {/* Cadastro rápido de aluno */}
      <QuickSignup personalName={settings.display_name} savedMessage={settings.quick_signup_message ?? null} />

      {renewals.length > 0 && (
        <section className="card border-amber-400/40 p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><CircleAlert size={18} className="text-amber-300" /> Renovações pendentes</p>
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {renewals.map(r => (
              <li key={r.id}><Link href={`/admin/alunos/${r.student_id}`} className="block rounded-xl border border-amber-400/30 bg-amber-400/[.05] px-3 py-2 text-sm">{r.title}</Link></li>
            ))}
          </ul>
        </section>
      )}

      {birthdays.length > 0 && (
        <section className="card p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Cake size={18} className="text-gold" /> Próximos aniversários</p>
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {birthdays.map(b => (
              <li key={b.id}><Link href={`/admin/alunos/${b.id}`} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[.03] px-3 py-2 text-sm">
                <span className="truncate">{b.name}</span><span className={`shrink-0 text-xs ${b.daysUntil <= 1 ? "font-semibold text-gold-soft" : "text-neutral-400"}`}>{String(b.day).padStart(2, "0")}/{String(b.month).padStart(2, "0")} · {whenLabel(b.daysUntil)}</span>
              </Link></li>
            ))}
          </ul>
        </section>
      )}

      {/* KPIs */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Alunos Ativos" value={String(activeStudents)} trend={studentsTrend} Icon={Users} href="/admin/alunos" />
        <StatCard label="Aulas no Mês" value={String(classesMonth)} trend={pctChange(classesMonth, classesPrev)} Icon={CalendarCheck} href="/admin/agenda" />
        <StatCard label="Aulas Agendadas" value={String(upcomingRes.count ?? upcoming.length)} trend={pctChange(nextWeek, lastWeek)} Icon={CalendarDays} href="/admin/agenda" />
        <StatCard label="Faturamento Mês" value={money(revenue)} trend={revenueTrend} Icon={CircleDollarSign} href="/admin/financeiro" />
      </section>

      {/* Faturamento + Próximas aulas + Distribuição */}
      <section className="grid gap-4 xl:grid-cols-[1.45fr_1.3fr_1fr]">
        <div className="card p-5">
          <div className="flex items-start justify-between gap-3">
            <h3 className="card-title"><ChartNoAxesCombined className="text-gold" size={22} /> Faturamento</h3>
            <Link href={`/admin?periodo=${months === 6 ? 12 : 6}`} className="inline-flex items-center gap-2 rounded-lg border border-neutral-700 bg-black/50 px-3 py-1.5 text-sm text-neutral-200 hover:border-gold/50">
              Últimos {months} meses <ChevronDown size={15} />
            </Link>
          </div>
          <p className="mt-3 font-display text-[34px] font-bold leading-none">{money(revenue)}</p>
          <p className="mt-2 text-sm text-neutral-300"><Trend value={revenueTrend} /> <span className="ml-1">vs. mês anterior</span></p>
          <div className="mt-2 h-56">{payments.length ? <RevenueChart data={chart} /> : <p className="grid h-full place-items-center text-center text-sm text-neutral-500">Registre pagamentos no Financeiro para ver o gráfico.</p>}</div>
        </div>

        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="card-title"><CalendarDays className="text-gold" size={22} /> Próximas Aulas</h3>
            <Link href="/admin/agenda" className="inline-flex items-center gap-1 text-sm text-gold-soft hover:text-gold-light">Ver agenda <ArrowRight size={15} /></Link>
          </div>
          {nextThree.length === 0 ? <p className="py-12 text-center text-sm text-neutral-500">Nenhuma aula agendada.</p> : (
            <ul className="divide-y divide-neutral-800/80">
              {nextThree.map(a => (
                <li key={a.id} className="flex items-center gap-4 py-3.5">
                  <span className="w-12 text-[17px] font-semibold">{fmtTime(a.starts_at)}</span>
                  <Avatar name={a.students?.full_name || "?"} size={46} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{a.students?.full_name}</p>
                    <p className="truncate text-xs text-neutral-400">{spDateOf(a.starts_at) === today ? "Hoje" : new Date(a.starts_at).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" })} · {a.category || "Personal"}</p>
                  </div>
                  <span className="rounded-lg bg-emerald-900/60 px-3 py-1.5 text-xs font-semibold text-emerald-200">Confirmada</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-5">
          <h3 className="card-title mb-4"><Dumbbell className="text-gold" size={22} /> Distribuição de Treinos</h3>
          {distribution.length === 0 ? <p className="py-12 text-center text-sm text-neutral-500">Crie fichas de treino para ver a distribuição.</p> : (
            <div className="flex flex-wrap items-center gap-6">
              <Donut data={distribution} />
              <ul className="flex-1 space-y-4">
                {distribution.slice(0, 5).map(d => (
                  <li key={d.label} className="flex items-center gap-3 text-sm">
                    <span className="h-3 w-3 rounded-full" style={{ background: d.color }} />
                    <span className="flex-1 text-neutral-200">{d.label}</span><span className="font-semibold">{d.pct}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Banner + Agenda do dia + Receita */}
      <section className="grid gap-4 xl:grid-cols-[1.7fr_1.6fr]">
        <div className="card relative min-h-[340px] overflow-hidden">
          {settings.hero_image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={settings.hero_image_url} alt="" className="absolute inset-y-0 left-0 h-full w-[60%] object-cover object-center" />
          ) : (
            <div className="absolute inset-y-0 left-0 grid w-[55%] place-items-center">
              <Dumbbell size={190} strokeWidth={0.8} className="rotate-[-25deg] text-gold/25" />
            </div>
          )}
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,10,10,.1)_0%,rgba(10,10,10,.65)_42%,#0b0b0b_62%)]" />
          <div className="gold-streaks" />
          <div className="relative ml-auto flex h-full w-full flex-col justify-center p-6 sm:w-[62%] sm:p-8">
            <MottoTitle text={settings.motto} />
            <p className="mt-2 self-end pr-2 font-script text-4xl text-gold-soft">{settings.brand_name}</p>
            <div className="mt-6 grid grid-cols-3 gap-2 border-t border-neutral-800 pt-5 text-center text-[11px] font-semibold uppercase tracking-wide text-neutral-200">
              <div className="flex flex-col items-center gap-2"><Dumbbell className="text-gold" size={26} /> Treino<br />inteligente</div>
              <div className="flex flex-col items-center gap-2"><Zap className="fill-gold text-gold" size={26} /> Resultados<br />reais</div>
              <div className="flex flex-col items-center gap-2"><Heart className="text-gold" size={26} /> Qualidade<br />de vida</div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="card flex-1 p-5">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="card-title text-lg"><CalendarDays className="text-gold" size={22} /> Agenda do Dia</h3>
              <Link href="/admin/agenda" className="inline-flex items-center gap-1 text-sm text-gold-soft hover:text-gold-light">Ver todos <ArrowRight size={15} /></Link>
            </div>
            {todayList.length === 0 ? <p className="py-8 text-center text-sm text-neutral-500">{hour < 18 ? "Nenhuma aula marcada para hoje." : "Dia encerrado — sem aulas restantes."}</p> : (
              <ul className="divide-y divide-neutral-800/80">
                {todayList.slice(0, 6).map(a => (
                  <li key={a.id} className="flex items-center gap-4 py-2.5">
                    <span className="w-14 text-lg font-semibold">{fmtTime(a.starts_at)}</span>
                    <Avatar name={a.students?.full_name || "?"} size={42} />
                    <div className="min-w-0 flex-1"><p className="truncate font-semibold">{a.students?.full_name}</p><p className="text-xs text-neutral-400">{a.category || "Personal"}</p></div>
                    <DayStatus status={a.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link href="/admin/financeiro" className="card flex items-center gap-4 p-5 transition hover:border-gold/35">
            <Wallet className="shrink-0 text-gold" size={30} />
            <div className="shrink-0">
              <p className="text-[15px] font-medium">Receita do Mês</p>
              <p className="mt-1 font-display text-[28px] font-bold leading-none">{money(revenue)} <span className="ml-1 align-middle text-sm"><Trend value={revenueTrend} /></span></p>
            </div>
            <MiniBars values={weekly} className="ml-auto h-16 flex-1" />
          </Link>
        </div>
      </section>

      {/* Evolução, meta, notificações */}
      <section className="grid gap-4 md:grid-cols-[1fr_1.15fr_1fr]">
        <Link href="/admin/relatorios" className="card flex items-center gap-4 p-5 transition hover:border-gold/35">
          <Trophy className="shrink-0 text-gold" size={36} />
          <div className="shrink-0">
            <p className="text-[15px] font-medium">Sua evolução</p>
            <p className="font-display text-2xl font-bold">{pctChange(sessMonth, sessPrev) >= 0 ? "+" : ""}{pctChange(sessMonth, sessPrev)}%</p>
            <p className="text-xs text-neutral-400">treinos concluídos vs. mês anterior</p>
          </div>
          <MiniBars values={sessWeekly} className="ml-auto h-14 flex-1" />
        </Link>
        <Link href="/admin/configuracoes" className="card p-5 transition hover:border-gold/35">
          <div className="flex items-center gap-4">
            <Star className="shrink-0 fill-gold text-gold" size={34} />
            <div className="flex-1"><p className="text-[15px] font-medium">Meta do Mês</p><p className="font-display text-2xl font-bold">{money(goal)}</p></div>
            <span className="text-xl font-bold">{goalPct}%</span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-neutral-800"><div className="h-full rounded-full gold-gradient" style={{ width: `${goalPct}%` }} /></div>
          <p className="mt-2 text-xs text-neutral-400">{goal > revenue ? `Faltam ${money(goal - revenue)} para bater a meta.` : "Meta atingida! 🏆"}</p>
          <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
            <div><dt className="text-[11px] uppercase tracking-wider text-neutral-500">Ticket médio</dt><dd className="text-sm font-semibold">{paidCount ? money(ticket) : "–"}</dd></div>
            <div><dt className="text-[11px] uppercase tracking-wider text-neutral-500">A receber</dt><dd className="text-sm font-semibold">{money(toReceive)}</dd></div>
            <div><dt className="text-[11px] uppercase tracking-wider text-neutral-500">Previsão</dt><dd className={`text-sm font-semibold ${goal && forecast >= goal ? "text-emerald-300" : ""}`}>{money(forecast)}</dd></div>
          </dl>
          {goal > 0 && toReceive > 0 && <p className="mt-2 text-[11px] text-neutral-500">{forecast >= goal ? "Com o que está a receber, a meta fecha no mês." : `Mesmo recebendo tudo, faltam ${money(goal - forecast)}.`}</p>}
        </Link>
        <Link href="/admin/comunicacao" className="card flex items-center gap-4 p-5 transition hover:border-gold/35">
          <Bell className="shrink-0 fill-gold text-gold" size={32} />
          <div className="flex-1"><p className="text-[15px] font-medium">Notificações</p><p className="text-sm text-neutral-300">{unreadRes.count ? `${unreadRes.count} ${unreadRes.count === 1 ? "nova mensagem" : "novas mensagens"}` : "Nenhuma mensagem nova"}</p></div>
          <span className="inline-flex items-center gap-1 text-sm text-gold-soft">Ver todas <ArrowRight size={15} /></span>
        </Link>
      </section>
      {apptRes.error && <p className="flex items-center gap-2 text-xs text-red-400"><CircleAlert size={14} /> Não foi possível carregar a agenda: {apptRes.error.message}</p>}
    </div>
  );
}

function DayStatus({ status }: { status: string }) {
  if (status === "confirmed") return <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900/50 px-3 py-1.5 text-xs font-semibold text-emerald-200"><CircleCheck size={16} className="fill-emerald-500 text-emerald-950" /> Confirmada</span>;
  if (status === "completed") return <span className="badge-blue">Concluída</span>;
  return <span className="badge-red">{STATUS_LABEL[status] || status}</span>;
}

/** Destaca a primeira palavra do lema em dourado, como “DISCIPLINA” na referência. */
function MottoTitle({ text }: { text: string }) {
  const [first, ...rest] = text.replace(/\.$/, "").split(" ");
  return (
    <h3 className="font-display uppercase leading-tight">
      <span className="block text-4xl font-extrabold tracking-wide gold-gradient-text sm:text-5xl">{first}</span>
      <span className="mt-1 block text-lg font-semibold tracking-wide text-neutral-100 sm:text-2xl">{rest.join(" ")}</span>
    </h3>
  );
}

function MiniBars({ values, className = "" }: { values: number[]; className?: string }) {
  const max = Math.max(1, ...values);
  return (
    <div className={`flex items-end justify-end gap-1.5 ${className}`} aria-hidden="true">
      {values.map((v, i) => (
        <div key={i} className="w-full max-w-[18px] rounded-t-sm" style={{
          height: `${Math.max(8, (v / max) * 100)}%`,
          background: `linear-gradient(to top, rgba(158,113,40,${0.35 + (i / values.length) * 0.5}), rgba(243,212,139,${0.4 + (i / values.length) * 0.6}))`
        }} />
      ))}
    </div>
  );
}

function Donut({ data }: { data: { label: string; pct: number; color: string }[] }) {
  const r = 52, c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90">
      <circle cx="70" cy="70" r={r} fill="none" stroke="#1f1f1f" strokeWidth="26" />
      {data.map(d => {
        const len = (d.pct / 100) * c;
        const el = <circle key={d.label} cx="70" cy="70" r={r} fill="none" stroke={d.color} strokeWidth="26" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc} />;
        acc += len;
        return el;
      })}
    </svg>
  );
}
