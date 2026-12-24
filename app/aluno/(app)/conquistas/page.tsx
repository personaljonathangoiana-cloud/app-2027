import { Lock, Flame, Sunrise, TrendingUp, Cake, CalendarCheck, Trophy, Target, Award } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { MEDALS, TIERS, progress } from "@/lib/gamification";
import { getAchievements, type Badge } from "@/lib/achievements";
import LevelCard from "@/components/level-card";
import XpCard from "@/components/xp-card";

export const metadata = { title: "Conquistas" };
export const dynamic = "force-dynamic";

const ICONS = { flame: Flame, sunrise: Sunrise, trend: TrendingUp, cake: Cake, calendar: CalendarCheck } as const;
const bar = (pct: number) => <div className="h-2 overflow-hidden rounded-full bg-neutral-800"><div className="h-full rounded-full gold-gradient" style={{ width: `${Math.min(100, pct)}%` }} /></div>;

function BadgeTile({ b }: { b: Badge }) {
  const Icon = ICONS[b.icon];
  return (
    <div className={`rounded-2xl border p-3 text-center ${b.earned ? "border-gold/50 bg-gold/10" : "border-white/10 bg-white/[.02]"}`}>
      <div className={`mx-auto grid h-12 w-12 place-items-center rounded-full ${b.earned ? "gold-gradient text-black pop-in" : "bg-neutral-800 text-neutral-600"}`}>{b.earned ? <Icon size={22} /> : <Lock size={16} />}</div>
      <p className={`mt-2 text-xs font-semibold leading-tight ${b.earned ? "text-gold-soft" : "text-neutral-400"}`}>{b.title}</p>
      <p className="mt-0.5 text-[10px] leading-tight text-neutral-500">{b.desc}</p>
      {!b.earned && b.goal > 1 && <div className="mt-2">{bar((b.have / b.goal) * 100)}<p className="mt-1 text-[10px] text-neutral-500">{b.have}/{b.goal}</p></div>}
    </div>
  );
}

export default async function Conquistas() {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const [{ count }, { data: st }] = await Promise.all([
    db.from("student_checkins").select("id", { count: "exact", head: true }).eq("student_id", ctx.student.id).eq("is_trial", false),
    db.from("students").select("birth_date").eq("id", ctx.student.id).maybeSingle()
  ]);
  const n = count || 0, p = progress(n);
  const a = await getAchievements(db as never, { id: ctx.student.id, birth_date: (st as { birth_date?: string | null } | null)?.birth_date }, ctx.adminId);
  const ch = a.challenge, chPct = (ch.count / ch.goal) * 100;
  return (
    <div className="space-y-6 animate-in">
      <h1 className="font-display text-2xl font-bold">Conquistas</h1>
      <XpCard count={n} href="/aluno/conquistas" />

      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-gold/30 bg-gradient-to-b from-gold/10 to-transparent p-4 text-center">
          <Flame size={34} className={`mx-auto text-gold ${a.streak.current > 0 ? "flame-flicker" : "opacity-40"}`} />
          <p className="mt-1 font-display text-4xl font-bold leading-none">{a.streak.current}</p>
          <p className="mt-1 text-xs font-semibold text-gold-soft">{a.streak.current === 1 ? "semana seguida" : "semanas seguidas"}</p>
          <p className="mt-0.5 text-[10px] text-neutral-500">{a.streak.current === 0 ? "Treine esta semana para começar" : `Recorde: ${a.streak.best}`}</p>
        </div>
        <div className="rounded-2xl border border-gold/30 bg-gradient-to-b from-gold/10 to-transparent p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-soft"><Target size={14} /> Desafio de {ch.label}</p>
          <p className="mt-1 font-display text-2xl font-bold">{ch.count}<span className="text-base text-neutral-500">/{ch.goal}</span></p>
          <div className="mt-1">{bar(chPct)}</div>
          <p className="mt-1.5 text-[10px] text-neutral-400">{ch.done ? "Desafio cumprido! Carta do mês conquistada." : `Faltam ${ch.goal - ch.count} ${ch.goal - ch.count === 1 ? "aula" : "aulas"} para a carta do mês`}</p>
        </div>
      </section>

      {a.manual.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-gold-soft">Dadas pelo seu personal</h2>
          <div className="space-y-2">
            {a.manual.map(m => (
              <div key={m.id} className="flex items-start gap-3 rounded-2xl border border-gold/50 bg-gold/10 p-3">
                <span className="pop-in grid h-11 w-11 shrink-0 place-items-center rounded-full gold-gradient text-black"><Award size={22} /></span>
                <div className="min-w-0"><p className="font-display text-base font-bold">{m.title}</p>{m.message && <p className="text-xs text-neutral-300">{m.message}</p>}<p className="mt-0.5 text-[10px] text-neutral-500">{new Date(m.created_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p></div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-gold-soft">Medalhas de aulas</h2>
        {p.nextMedal && (
          <div className="mb-2.5 rounded-2xl border border-white/10 bg-white/[.03] p-3">
            <p className="text-xs text-neutral-300">Próxima: <b className="text-gold-soft">{p.nextMedal.at} aulas</b> · faltam {p.nextMedal.at - n} · +{p.nextMedal.xp} XP</p>
            <div className="mt-2">{bar((n / p.nextMedal.at) * 100)}</div>
          </div>
        )}
        <div className="grid grid-cols-3 gap-2.5">
          {MEDALS.map(m => {
            const got = m.at <= n;
            return (
              <div key={m.at} className={`rounded-2xl border p-3 text-center ${got ? "border-gold/50 bg-gold/10" : "border-white/10 bg-white/[.02]"}`}>
                <div className={`mx-auto grid h-14 w-14 place-items-center rounded-full ${got ? "gold-gradient text-black pop-in" : "bg-neutral-800 text-neutral-600"}`}>{got ? <span className="font-display text-xl font-bold">{m.at}</span> : <Lock size={18} />}</div>
                <p className={`mt-2 text-xs font-semibold ${got ? "text-gold-soft" : "text-neutral-500"}`}>{m.at} aulas</p>
                <p className="text-[10px] text-neutral-500">{got ? `+${m.xp} XP` : `faltam ${m.at - n}`}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-gold-soft">Medalhas especiais</h2>
        <div className="grid grid-cols-3 gap-2.5">{a.badges.map(b => <BadgeTile key={b.id} b={b} />)}</div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-gold-soft">Minhas cartas · {p.cards.length}/{TIERS.length}</h2>
        <div className="grid grid-cols-2 gap-3">
          {TIERS.map(t => <LevelCard key={t.level} tier={t} locked={t.level > p.level} />)}
        </div>
        {a.challengeCards.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">{a.challengeCards.map(l => <span key={l} className="flex items-center gap-1.5 rounded-full border border-gold/50 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold-soft"><Trophy size={14} /> Desafio de {l}</span>)}</div>
        )}
        <p className="mt-3 text-center text-[11px] text-neutral-500">Cada aula vale 30 XP. A cada 150 XP você sobe um nível, e as medalhas dão XP extra.</p>
      </section>

      {a.ranking && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-gold-soft">Quem mais treinou em {ch.label}</h2>
          <div className="space-y-1.5">
            {a.ranking.top.map((r, i) => (
              <div key={i} className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${r.me ? "border-gold/60 bg-gold/10" : "border-white/10 bg-white/[.02]"}`}>
                <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${i === 0 ? "gold-gradient text-black" : "bg-neutral-800 text-neutral-300"}`}>{i + 1}</span>
                <span className="flex-1 text-sm font-medium">{r.me ? "Você" : r.name}</span>
                <span className="text-sm text-neutral-300">{r.count} {r.count === 1 ? "aula" : "aulas"}</span>
              </div>
            ))}
          </div>
          {a.ranking.myPos && a.ranking.myPos > 5 && <p className="mt-2 text-center text-xs text-neutral-400">Você está em {a.ranking.myPos}º com {a.ranking.myCount} {a.ranking.myCount === 1 ? "aula" : "aulas"}.</p>}
          {!a.ranking.myPos && <p className="mt-2 text-center text-xs text-neutral-400">Faça sua primeira aula do mês para entrar no ranking.</p>}
        </section>
      )}
    </div>
  );
}
