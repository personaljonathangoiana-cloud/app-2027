import Link from "next/link";
import { CalendarDays, ChevronRight, Dumbbell, Flame, Megaphone, MessageCircle, Play, Star, Ticket, TrendingUp, Zap } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { getTrainerForStudent } from "@/lib/student-data";
import { getClassBalance } from "@/lib/class-balance";
import { createServiceClient } from "@/lib/supabase/admin";
import InstallPrompt from "@/components/install-prompt";
import ReferralCard from "@/components/referral-card";
import { headers } from "next/headers";
import RenewPackage from "@/components/renew-package";
import RetrospectiveOnce from "@/components/retrospective";
import { getRetrospective } from "@/lib/retrospective";
import { getClassReport } from "@/lib/class-report";
import { progress } from "@/lib/gamification";
import { getAchievements } from "@/lib/achievements";
import { getTodayPlan } from "@/lib/student-queries";
import { upcomingBirthdays } from "@/lib/birthdays";
import ConquestCelebration from "@/components/conquest-celebration";
import StudentPromotions from "@/components/student-promotions";
import { benefitLabel, type Promotion } from "@/lib/promotions";
import { pixPayload } from "@/lib/pix";
import { settleByNsu } from "@/lib/infinitepay";
import { pixAutoEnabled } from "@/lib/pix-infinitepay";
import { firstName, fmtDate, money, fmtTime, spDateOf, spParts, todayISO } from "@/lib/format";
import { rows, type Announcement, type Appointment } from "@/lib/types";

export const metadata = { title: "Início" };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default async function StudentHome({ searchParams }: { searchParams: Promise<{ retro?: string; pago?: string; order_nsu?: string; slug?: string; transaction_nsu?: string }> }) {
  const { retro: retroParam, pago, order_nsu, slug, transaction_nsu } = await searchParams;
  if (order_nsu && slug && transaction_nsu) await settleByNsu({ orderNsu: order_nsu, slug, transactionNsu: transaction_nsu }).catch(() => null);
  const ctx = await requireStudent();
  const ipAuto = await pixAutoEnabled(ctx.adminId);
  const db = createServiceClient();
  const paidRenewal = pago === "1";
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
  const classCount = ckRes.count || 0;
  const [todayPlan, ach] = await Promise.all([getTodayPlan(ctx.student.id).catch(() => null), getAchievements(db as never, { id: ctx.student.id }, ctx.adminId).catch(() => null)]);
  const lv = progress(classCount);
  const isBirthday = (() => { const b = (bdRes.data as { birth_date: string | null } | null)?.birth_date; return !!b && upcomingBirthdays([{ id: "x", full_name: "x", birth_date: b }], todayISO(), 0).length > 0; })();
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
  const [{ data: refMe }, { count: refCount }, { data: refCfg }] = await Promise.all([
    db.from("students").select("referral_code").eq("id", ctx.student.id).maybeSingle(),
    db.from("students").select("id", { count: "exact", head: true }).eq("referred_by", ctx.student.id),
    db.from("trainer_settings").select("referral_benefit, brand_name").eq("admin_id", ctx.adminId).maybeSingle()
  ]);
  const refCode = (refMe as { referral_code: string | null } | null)?.referral_code || null;
  const refCfgRow = refCfg as { referral_benefit: string | null; brand_name: string | null } | null;
  const hdr = await headers();
  const refOrigin = `${hdr.get("x-forwarded-proto") || "https"}://${hdr.get("x-forwarded-host") || hdr.get("host")}`;
  // renovação por Pix: só depois do check-in da última aula do pacote; some quando o personal lança o novo pagamento
  let renew: { code: string; amountLabel: string; classes: number | null; qrUrl: string | null; auto: boolean; mp: { refId: string; qr: string; qrB64: string | null } | null } | null = null;
  if (has && total > 0 && used >= total) {
    const [{ data: stg }, { data: lastPay }, { data: pend }] = await Promise.all([
      db.from("trainer_settings").select("pix_key, pix_name, pix_city, pix_qr_url").eq("admin_id", ctx.adminId).maybeSingle(),
      db.from("payments").select("amount, classes").eq("student_id", ctx.student.id).gt("classes", 0).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("payments").select("id, ip_link, mp_payment_id, mp_qr, mp_qr_b64, mp_expires_at, amount, classes").eq("student_id", ctx.student.id).gt("classes", 0).in("status", ["pending", "overdue"])
    ]);
    const cfg = stg as { pix_key: string | null; pix_name: string | null; pix_city: string | null; pix_qr_url: string | null } | null;
    const lp = lastPay as { amount: number | string; classes: number | null } | null;
    const open = (pend || []) as { id: string; ip_link: string | null; mp_payment_id: string | null; mp_qr: string | null; mp_qr_b64: string | null; mp_expires_at: string | null; amount: number | string; classes: number | null }[];
    const auto = open.find(x => x.mp_payment_id || x.ip_link);
    const live = auto && auto.mp_qr && auto.mp_expires_at && new Date(auto.mp_expires_at).getTime() > Date.now() + 60_000 ? auto : null;
    const row = auto || open[0] || null;
    const amount = Number(row?.amount ?? lp?.amount ?? 0);
    const rowClasses = row ? row.classes : (lp?.classes ?? null);
    const code = cfg?.pix_key && amount > 0 ? pixPayload({ key: cfg.pix_key, name: cfg.pix_name || trainer.display_name || "Personal", city: cfg.pix_city || "Sao Paulo", amount }) : "";
    if (amount > 0) renew = { code, amountLabel: money(amount, true), classes: rowClasses, qrUrl: cfg?.pix_qr_url ?? null, auto: ipAuto, mp: live ? { refId: `pay-${live.id}`, qr: live.mp_qr as string, qrB64: live.mp_qr_b64 } : null };
  }
  // cobranças em aberto lançadas pelo personal (avulsas, mensalidade...): o aviso "Ver agora" cai aqui com Pix e QR code
  type OpenPay = { id: string; amount: number | string; classes: number | null; due_at: string | null; mp_qr: string | null; mp_qr_b64: string | null; mp_expires_at: string | null };
  const [{ data: openAll }, { data: payCfg }] = await Promise.all([
    db.from("payments").select("id, amount, classes, due_at, mp_qr, mp_qr_b64, mp_expires_at").eq("student_id", ctx.student.id).in("status", ["pending", "overdue"]).gt("amount", 0).order("due_at", { ascending: true }).limit(5),
    db.from("trainer_settings").select("pix_key, pix_name, pix_city, pix_qr_url").eq("admin_id", ctx.adminId).maybeSingle()
  ]);
  const pcfg = payCfg as { pix_key: string | null; pix_name: string | null; pix_city: string | null; pix_qr_url: string | null } | null;
  const otherPays = ((openAll || []) as OpenPay[]).filter(o => !(renew && (o.classes ?? 0) > 0)).map(o => {
    const amount = Number(o.amount);
    const live = o.mp_qr && o.mp_expires_at && new Date(o.mp_expires_at).getTime() > Date.now() + 60_000;
    return {
      id: o.id, amountLabel: money(amount, true), classes: o.classes, sub: o.due_at ? `vence em ${fmtDate(o.due_at)}` : undefined,
      code: pcfg?.pix_key ? pixPayload({ key: pcfg.pix_key, name: pcfg.pix_name || trainer.display_name || "Personal", city: pcfg.pix_city || "Sao Paulo", amount }) : "",
      mp: live ? { refId: `pay-${o.id}`, qr: o.mp_qr as string, qrB64: o.mp_qr_b64 } : null
    };
  });
  // promoções vigentes para este aluno
  const today0 = todayISO();
  const [{ data: promoData }, { data: claimData }] = await Promise.all([
    db.from("promotions").select("*").eq("admin_id", ctx.adminId).eq("active", true).lte("starts_on", today0).order("created_at", { ascending: false }),
    db.from("promotion_claims").select("promotion_id").eq("student_id", ctx.student.id)
  ]);
  const claimed = new Set(rows<{ promotion_id: string }>(claimData).map(c => c.promotion_id));
  const promos = rows<Promotion>(promoData).filter(p => (!p.ends_on || p.ends_on >= today0) && (!p.student_ids || p.student_ids.includes(ctx.student.id)));
  const nextWhen = next ? (spDateOf(next.starts_at) === todayISO() ? "Hoje" : cap(fmtDate(next.starts_at, { weekday: "long" }))) : null;

  const R = 40, CIRC = 2 * Math.PI * R;
  const SHORTCUTS = [
    { href: "/aluno/treinos", label: "Treinos", Icon: Dumbbell },
    { href: "/aluno/agenda", label: "Agenda", Icon: CalendarDays },
    { href: "/aluno/evolucao", label: "Evolução", Icon: TrendingUp },
    { href: "/aluno/mensagens", label: "Mensagens", Icon: MessageCircle }
  ];
  const streak = ach?.streak.current ?? 0;

  return (
    <div className="-mt-5 animate-in">
      {/* topo (a foto do personal continua, se houver) */}
      <section data-hero className="relative -mx-4 overflow-hidden px-4 pb-6 pt-24">
        {trainer.hero_image_url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={trainer.hero_image_url} alt="" className="absolute inset-0 h-full w-full object-cover object-right" />
          : <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_30%,rgba(214,168,79,.22),transparent_60%)]" />}
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/20" />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#070707] to-transparent" />
        <div className="relative">
          <h1 className="font-display text-[32px] font-bold leading-[1.1]">Bem-vindo,<br />{firstName(ctx.student.full_name)}!</h1>
          <p className="mt-3 text-[15px] text-neutral-300">Disciplina hoje, resultados sempre.</p>
          <span className="mt-4 block h-1 w-12 rounded-full gold-gradient" />
        </div>
      </section>

      <div className="space-y-4">
        {isBirthday && <section className="rounded-2xl border border-gold/60 bg-gradient-to-br from-gold/20 to-transparent p-4 text-center"><p className="text-3xl">🎂</p><p className="mt-1 font-display text-xl font-bold">Feliz aniversário, {firstName(ctx.student.full_name)}!</p><p className="mt-1 text-sm text-neutral-300">Que o novo ciclo venha com muita saúde, força e performance.</p></section>}
        {retro && retroParam === "1" && <RetrospectiveOnce data={retro} studentId={ctx.student.id} />}
        <ConquestCelebration studentId={ctx.student.id} count={classCount} />

        {paidRenewal && <section className="rounded-2xl border border-gold/40 bg-gold/10 p-4 text-sm"><p className="font-semibold text-gold-light">Pagamento confirmado!</p><p className="mt-1 text-neutral-300">Obrigado! Suas aulas já estão liberadas.</p></section>}
        {renew && <RenewPackage code={renew.code} amountLabel={renew.amountLabel} classes={renew.classes} qrUrl={renew.qrUrl} auto={renew.auto} mp={renew.mp} left={left} report={report} />}
        {otherPays.map(o => <RenewPackage key={o.id} title="Pagamento" sub={o.sub} payId={o.id} code={o.code} amountLabel={o.amountLabel} classes={o.classes} qrUrl={pcfg?.pix_qr_url ?? null} auto={ipAuto} mp={o.mp} />)}

        {/* plano de aulas: anel + números */}
        <Link href="/aluno/agenda" className="card flex items-center gap-4 p-4">
          <svg width="108" height="108" viewBox="0 0 100 100" className="shrink-0" role="img" aria-label={has ? `${pct} por cento do plano usado` : "Sem pacote"}>
            <circle cx="50" cy="50" r={R} fill="none" stroke="#2a2418" strokeWidth="9" />
            {has && <circle cx="50" cy="50" r={R} fill="none" stroke="#D6A84F" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(CIRC * pct) / 100} ${CIRC}`} transform="rotate(-90 50 50)" />}
            <text x="50" y="53" textAnchor="middle" fill="#f5f5f5" fontSize="23" fontWeight="600">{has ? `${pct}%` : "—"}</text>
            <text x="50" y="68" textAnchor="middle" fill="#a3a3a3" fontSize="9">{has ? "do seu plano" : "sem pacote"}</text>
          </svg>
          <div className="grid flex-1 gap-2.5">
            <div className="flex items-center gap-2.5"><Ticket size={20} className="text-gold-soft" /><div><p className="font-display text-lg font-bold leading-none">{has ? left : "—"}</p><p className="text-[11px] text-neutral-400">{left === 1 ? "aula restante" : "aulas restantes"}</p></div></div>
            <div className="flex items-center gap-2.5"><Star size={20} className="text-gold-soft" /><div><p className="font-display text-lg font-bold leading-none">{lv.xp} XP</p><p className="text-[11px] text-neutral-400">conquistados</p></div></div>
            <div className="flex items-center gap-2.5"><Flame size={20} className="text-gold-soft" /><div><p className="font-display text-lg font-bold leading-none">{streak} {streak === 1 ? "semana" : "semanas"}</p><p className="text-[11px] text-neutral-400">seguidas</p></div></div>
          </div>
        </Link>

        {/* treino do dia */}
        <Link href={todayPlan ? `/aluno/treinos/${todayPlan.id}?treino=${todayPlan.workoutNo}` : "/aluno/treinos"} className="gold-gradient flex items-center gap-3 rounded-2xl p-4 text-black shadow-gold transition active:scale-[.98]">
          <Play size={30} strokeWidth={1.8} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-bold leading-tight">Treino do dia</p>
            <p className="truncate text-xs font-medium">{todayPlan ? `${todayPlan.name}${todayPlan.count ? ` · ${todayPlan.count} ${todayPlan.count === 1 ? "exercício" : "exercícios"}` : ""}` : "Seu personal ainda não montou seu treino"}</p>
            <p className="mt-0.5 text-[13px] font-semibold">{todayPlan ? "Acessar agora" : "Ver meus treinos"} →</p>
          </div>
          <Dumbbell size={46} strokeWidth={1.4} className="shrink-0 opacity-40" />
        </Link>

        <section className="grid grid-cols-4 gap-2.5">
          {SHORTCUTS.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="relative flex flex-col items-center gap-1.5 text-center transition active:scale-95">
              <span className="grid h-[62px] w-[62px] place-items-center rounded-full border border-gold/20 bg-[#121212] text-gold-soft"><Icon size={26} strokeWidth={1.6} /></span>
              <span className="text-[11.5px] font-medium text-neutral-200">{label}</span>
              {href === "/aluno/mensagens" && unreadMsgs > 0 && <span className="absolute right-2 top-0 h-2.5 w-2.5 rounded-full bg-red-500" />}
            </Link>
          ))}
        </section>

        {classCount > 0 && (
          <Link href="/aluno/conquistas" className="card flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-neutral-400">Seu plano</p>
              <p className="font-semibold text-gold-soft">Nível {lv.level} · {lv.title}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#2a2418]"><div className="h-full rounded-full gold-gradient" style={{ width: `${lv.pct}%` }} /></div>
              <p className="mt-1 text-[11px] text-neutral-500">Faltam {lv.toNext} XP para o nível {lv.level + 1}</p>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full gold-gradient font-display text-lg font-bold text-black">{lv.level}</span>
          </Link>
        )}

        <Link href="/aluno/agenda" className="card flex items-center gap-4 p-4">
          <Zap size={30} className="shrink-0 text-gold-soft" strokeWidth={1.5} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-neutral-400">Próximo treino</p>
            <p className="text-base font-semibold text-neutral-100">{next ? `${nextWhen} • ${fmtTime(next.starts_at)}` : "Nenhuma aula agendada"}</p>
            {next?.location && <p className="text-xs text-neutral-400">{next.location}</p>}
          </div>
          <ChevronRight size={22} className="text-gold" />
        </Link>

        {promos.length > 0 && <StudentPromotions items={promos.map(p => ({ id: p.id, title: p.title, description: p.description, benefit: benefitLabel(p), until: p.ends_on, claimed: claimed.has(p.id) }))} />}

        {refCode && <ReferralCard link={`${refOrigin}/indicar/${refCode}`} brand={refCfgRow?.brand_name || "JG PERFORMANCE"} benefit={refCfgRow?.referral_benefit || null} count={refCount || 0} />}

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
