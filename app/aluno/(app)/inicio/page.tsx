import Link from "next/link";
import { CalendarDays, ChevronRight, Crown, Dumbbell, Megaphone, MessageCircle, TrendingUp, Zap } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { getTrainerForStudent } from "@/lib/student-data";
import { getClassBalance } from "@/lib/class-balance";
import { createServiceClient } from "@/lib/supabase/admin";
import InstallPrompt from "@/components/install-prompt";
import RenewPackage from "@/components/renew-package";
import RetrospectiveOnce from "@/components/retrospective";
import { getRetrospective } from "@/lib/retrospective";
import { getClassReport } from "@/lib/class-report";
import XpCard from "@/components/xp-card";
import { upcomingBirthdays } from "@/lib/birthdays";
import ConquestCelebration from "@/components/conquest-celebration";
import StudentPromotions from "@/components/student-promotions";
import { benefitLabel, type Promotion } from "@/lib/promotions";
import { pixPayload } from "@/lib/pix";
import { firstName, fmtDate, money, fmtTime, spDateOf, spParts, todayISO } from "@/lib/format";
import { rows, type Announcement, type Appointment } from "@/lib/types";

export const metadata = { title: "Início" };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const TILES = [
  { href: "/aluno/treinos", label: "Treinos", Icon: Dumbbell },
  { href: "/aluno/agenda", label: "Agenda", Icon: CalendarDays },
  { href: "/aluno/evolucao", label: "Evolução", Icon: TrendingUp },
  { href: "/aluno/mensagens", label: "Mensagens", Icon: MessageCircle }
];

export default async function StudentHome({ searchParams }: { searchParams: Promise<{ retro?: string }> }) {
  const { retro: retroParam } = await searchParams;
  const ctx = await requireStudent();
  const db = createServiceClient();
  const [trainer, balance, apptRes, annRes, msgRes, retro, report, ckRes, bdRes] = await Promise.all([
    getTrainerForStudent(ctx.adminId),
    getClassBalance(db as never, ctx.student.id).catch(() => null),
    db.from("appointments").select("id, starts_at, category, location, status").eq("student_id", ctx.student.id).eq("status", "confirmed").gte("starts_at", new Date().toISOString()).order("starts_at").limit(1),
    db.from("announcements").select("id, title, body, created_at, student_id").eq("admin_id", ctx.adminId).or(`student_id.is.null,student_id.eq.${ctx.student.id}`).order("created_at", { ascending: false }).limit(3),
    db.from("messages").select("id", { count: "exact", head: true }).eq("student_id", ctx.student.id).eq("sender", "trainer").is("read_at", null),
    getRetrospective(db as never, ctx.student, ctx.adminId).catch(() => null),
    getClassReport(db as never, ctx.student).catch(() => null),
    db.from("student_checkins").select("id", { count: "exact", head: true }).eq("student_id", ctx.student.id).eq("is_trial", false),
    db.from("students").select("birth_date").eq("id", ctx.student.id).maybeSingle()
  ]);
  const isBirthday = (() => { const b = (bdRes.data as { birth_date: string | null } | null)?.birth_date; return !!b && upcomingBirthdays([{ id: "x", full_name: "x", birth_date: b }], todayISO(), 0).length > 0; })();
  const classCount = ckRes.count || 0;
  const next = rows<Appointment>(apptRes.data)[0] || null;
  const anns = rows<Announcement>(annRes.data);
  const unreadMsgs = msgRes.count || 0;
  const { hour } = spParts();
  const greet = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  const has = !!balance?.hasPackages;
  const total = balance?.credits || 0;
  const used = balance?.used || 0;
  const left = Math.max(0, total - used);
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const two = (n: number) => String(n).padStart(2, "0");
  // renovação por Pix: só depois do check-in da última aula do pacote; some quando o personal lança o novo pagamento
  let renew: { code: string; amountLabel: string; classes: number | null; qrUrl: string | null } | null = null;
  if (has && total > 0 && used >= total) {
    const [{ data: stg }, { data: lastPay }, { count: launched }] = await Promise.all([
      db.from("trainer_settings").select("pix_key, pix_name, pix_city, pix_qr_url").eq("admin_id", ctx.adminId).maybeSingle(),
      db.from("payments").select("amount, classes").eq("student_id", ctx.student.id).gt("classes", 0).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("payments").select("id", { count: "exact", head: true }).eq("student_id", ctx.student.id).gt("classes", 0).in("status", ["pending", "overdue"])
    ]);
    const cfg = stg as { pix_key: string | null; pix_name: string | null; pix_city: string | null; pix_qr_url: string | null } | null;
    const lp = lastPay as { amount: number | string; classes: number | null } | null;
    const amount = Number(lp?.amount || 0);
    if (!launched && cfg?.pix_key && amount > 0) renew = { code: pixPayload({ key: cfg.pix_key, name: cfg.pix_name || trainer.display_name || "Personal", city: cfg.pix_city || "Sao Paulo", amount }), amountLabel: money(amount, true), classes: lp?.classes ?? null, qrUrl: cfg.pix_qr_url };
  }
  // promoções vigentes para este aluno
  const today0 = todayISO();
  const [{ data: promoData }, { data: claimData }] = await Promise.all([
    db.from("promotions").select("*").eq("admin_id", ctx.adminId).eq("active", true).lte("starts_on", today0).order("created_at", { ascending: false }),
    db.from("promotion_claims").select("promotion_id").eq("student_id", ctx.student.id)
  ]);
  const claimed = new Set(rows<{ promotion_id: string }>(claimData).map(c => c.promotion_id));
  const promos = rows<Promotion>(promoData).filter(p => (!p.ends_on || p.ends_on >= today0) && (!p.student_ids || p.student_ids.includes(ctx.student.id)));
  const nextWhen = next ? (spDateOf(next.starts_at) === todayISO() ? "Hoje" : cap(fmtDate(next.starts_at, { weekday: "long" }))) : null;

  return (
    <div className="-mt-5 animate-in">
      {/* topo com foto */}
      <section data-hero className="relative -mx-4 overflow-hidden px-4 pb-8 pt-28">
        {trainer.hero_image_url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={trainer.hero_image_url} alt="" className="absolute inset-0 h-full w-full object-cover object-right" />
          : <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_30%,rgba(214,168,79,.22),transparent_60%)]" />}
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/20" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#070707] to-transparent" />
        <div className="relative">
          <h1 className="font-display text-[34px] font-bold leading-[1.1]">{greet},<br />{firstName(ctx.student.full_name)}!</h1>
          <p className="mt-4 text-[17px] font-medium text-gold-soft">Mais saúde. Mais performance.</p>
          <span className="mt-5 block h-1 w-14 rounded-full gold-gradient" />
        </div>
      </section>

      <div className="space-y-4">
        {isBirthday && <section className="rounded-2xl border border-gold/60 bg-gradient-to-br from-gold/20 to-transparent p-4 text-center"><p className="text-3xl">🎂</p><p className="mt-1 font-display text-xl font-bold">Feliz aniversário, {firstName(ctx.student.full_name)}!</p><p className="mt-1 text-sm text-neutral-300">Que o novo ciclo venha com muita saúde, força e performance.</p></section>}
        <section className="grid grid-cols-4 gap-2.5">
          {TILES.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="relative flex flex-col items-center gap-2.5 rounded-2xl border border-gold/20 bg-gradient-to-b from-white/[.05] to-white/[.01] px-1 py-4 text-center transition active:scale-95">
              <Icon size={30} className="text-gold" strokeWidth={1.6} />
              <span className="text-[12.5px] font-medium text-neutral-100">{label}</span>
              {href === "/aluno/mensagens" && unreadMsgs > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-red-500" />}
            </Link>
          ))}
        </section>

        <Link href="/aluno/agenda" className="block rounded-2xl border border-gold/35 bg-gradient-to-br from-[#1a150b] to-[#0c0c0c] p-4 shadow-[0_0_30px_rgba(214,168,79,.08)]">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 text-[15px] font-semibold"><Crown size={20} className="text-gold" /> Meu plano de aulas</p>
            {has && <span className={`rounded-full px-3 py-1 text-xs font-semibold ${left > 0 ? "bg-emerald-600 text-white" : "bg-amber-500/20 text-amber-300"}`}>{left > 0 ? "✓ Ativo" : "Encerrado"}</span>}
          </div>
          {has ? (
            <div className="mt-3 flex items-center gap-4">
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-2"><span className="font-display text-5xl font-bold leading-none">{two(used)}</span><span className="text-lg text-neutral-300">/ {total} aulas</span></p>
                <p className="mt-1 text-base text-neutral-200">{left} {left === 1 ? "disponível" : "disponíveis"}</p>
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-neutral-800"><div className="h-full rounded-full gold-gradient" style={{ width: `${pct}%` }} /></div>
              </div>
              <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full border-2 border-gold/60 bg-black/40 text-gold"><CalendarDays size={30} strokeWidth={1.6} /></div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-neutral-400">Seu personal ainda não lançou um pacote de aulas. Assim que ele lançar, o saldo aparece aqui.</p>
          )}
        </Link>

        {retro && retroParam === "1" && <RetrospectiveOnce data={retro} studentId={ctx.student.id} />}

        {classCount > 0 && <XpCard count={classCount} />}
        <ConquestCelebration studentId={ctx.student.id} count={classCount} />

        {renew && <RenewPackage code={renew.code} amountLabel={renew.amountLabel} classes={renew.classes} qrUrl={renew.qrUrl} left={left} report={report} />}

        <Link href="/aluno/agenda" className="flex items-center gap-4 rounded-2xl border border-gold/20 bg-gradient-to-b from-white/[.04] to-white/[.01] p-4">
          <Zap size={34} className="shrink-0 text-gold" strokeWidth={1.5} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold">Próximo treino</p>
            <p className="text-lg text-neutral-100">{next ? `${nextWhen} • ${fmtTime(next.starts_at)}` : "Nenhuma aula agendada"}</p>
            {next?.location && <p className="text-xs text-neutral-400">{next.location}</p>}
          </div>
          <ChevronRight size={22} className="text-gold" />
        </Link>

        {promos.length > 0 && <StudentPromotions items={promos.map(p => ({ id: p.id, title: p.title, description: p.description, benefit: benefitLabel(p), until: p.ends_on, claimed: claimed.has(p.id) }))} />}

        <InstallPrompt />

        {anns.length > 0 && (
          <section>
            <h2 className="mb-3 font-display text-lg font-bold">Avisos</h2>
            <ul className="space-y-3">
              {anns.map(a => (
                <li key={a.id} className="card p-4">
                  <p className="flex items-center gap-2 font-semibold"><Megaphone size={15} className="text-gold" /> {a.title}</p>
                  <p className="mt-1.5 whitespace-pre-line text-sm text-neutral-300">{a.body}</p>
                  <p className="mt-2 text-[11px] text-neutral-500">{fmtDate(a.created_at)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
