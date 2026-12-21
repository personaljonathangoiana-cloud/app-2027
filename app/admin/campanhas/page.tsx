import Link from "next/link";
import { Gift } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import MarketingAi from "@/components/marketing-ai";
import { todayISO } from "@/lib/format";
import { KINDS, upcomingSeasons, type Campaign, type Lead, type MAction } from "@/lib/marketing";
import { getOpportunities } from "@/lib/marketing-data";
import { rows } from "@/lib/types";
import type { Promotion } from "@/lib/promotions";
import { PromotionsTab } from "./promo-views";
import { ActionsTab, AiHistory, CampaignsTab, LeadsTab, Overview, ReportsTab, SeasonCalendar } from "./views";

export const metadata = { title: "Campanhas" };
export const dynamic = "force-dynamic";

const TABS = [
  { key: "visao", label: "Visão geral" }, { key: "calendario", label: "Calendário sazonal" }, { key: "campanhas", label: "Campanhas" },
  { key: "acoes", label: "Ações de marketing" }, { key: "promocoes", label: "Promoções" }, { key: "leads", label: "Leads e conversões" }, { key: "ia", label: "Inteligência artificial" }, { key: "relatorios", label: "Relatórios" }
];
type SP = { nova?: string; aba?: string; modelo?: string; sazonal?: string; campanha?: string; etapa?: string };

export default async function CampanhasPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const aba = TABS.some(t => t.key === sp.aba) ? sp.aba! : "visao";
  const { supabase } = await requireAdmin();
  const today = todayISO();
  const needsOpp = aba === "visao" || aba === "relatorios";

  const [campRes, leadRes, actRes, stuRes, noteRes, opp, promoRes, claimRes] = await Promise.all([
    supabase.from("marketing_campaigns").select("*").order("created_at", { ascending: false }),
    supabase.from("marketing_leads").select("*").order("created_at", { ascending: false }),
    supabase.from("marketing_actions").select("id, campaign_id, title, channel, due_on, done, notes").order("created_at", { ascending: false }),
    aba === "leads" ? supabase.from("students").select("id, full_name").order("full_name")
      : aba === "promocoes" ? supabase.from("students").select("id, full_name").eq("status", "active").order("full_name") : Promise.resolve({ data: [] }),
    aba === "ia" ? supabase.from("marketing_ai_notes").select("id, mode, content, created_at").order("created_at", { ascending: false }).limit(20) : Promise.resolve({ data: [] }),
    needsOpp ? getOpportunities(supabase) : Promise.resolve(null),
    aba === "promocoes" ? supabase.from("promotions").select("*").order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    aba === "promocoes" ? supabase.from("promotion_claims").select("promotion_id, student_id") : Promise.resolve({ data: [] })
  ]);
  const campaigns = rows<Campaign>(campRes.data), leads = rows<Lead>(leadRes.data), actions = rows<MAction>(actRes.data);
  const students = rows<{ id: string; full_name: string }>(stuRes.data);

  // campanha pré-preenchida a partir de um modelo ou de uma data sazonal
  let prefill: Partial<Campaign> | undefined;
  const season = sp.sazonal ? upcomingSeasons(today, 30).find(s => s.key === sp.sazonal) : null;
  const kind = sp.modelo ? KINDS.find(k => k.key === sp.modelo) : null;
  if (season) {
    prefill = { name: season.title, kind: season.kind, objective: season.theme, audience: season.audience, offer: season.offer, channel: season.channel,
      strategy: season.ideas.join("\n"), starts_on: season.startBy > today ? season.startBy : today, ends_on: season.date, season_key: `${season.key}:${season.date}` };
  } else if (kind) {
    prefill = { name: kind.label, kind: kind.key, objective: kind.objective, audience: kind.audience, strategy: kind.strategy, offer: kind.offer, channel: kind.channel };
  }

  const aiNotes = rows<{ id: string; mode: string; content: string; created_at: string }>(noteRes.data);
  return (
    <div className="animate-in">
      <PageHeader title="Campanhas" subtitle="Planeje ações, acompanhe leads e veja quanto cada campanha trouxe de retorno." actions={<Link href="/admin/campanhas?aba=promocoes&nova=1" className="btn-gold"><Gift size={16} /> Promoção</Link>} />
      <nav aria-label="Seções de campanhas" className="-mx-1 mb-6 flex gap-1.5 overflow-x-auto rounded-xl border border-neutral-800 bg-black/40 p-1.5">
        {TABS.map(t => <Link key={t.key} href={`/admin/campanhas?aba=${t.key}`} className={`${t.key === aba ? "tab-active" : "tab"} shrink-0 whitespace-nowrap`}>{t.label}</Link>)}
      </nav>
      {aba === "visao" && <Overview campaigns={campaigns} leads={leads} actions={actions} seasons={upcomingSeasons(today, 12)} today={today} renewals={opp?.renewals.length || 0} reactivation={opp?.reactivation.length || 0} />}
      {aba === "calendario" && <SeasonCalendar seasons={upcomingSeasons(today, 12)} campaigns={campaigns} today={today} />}
      {aba === "campanhas" && <CampaignsTab campaigns={campaigns} leads={leads} prefill={prefill} openNew={!!prefill} />}
      {aba === "acoes" && <ActionsTab actions={actions} campaigns={campaigns} today={today} />}
      {aba === "promocoes" && <PromotionsTab promos={rows<Promotion>(promoRes.data)} claims={rows<{ promotion_id: string; student_id: string }>(claimRes.data)} students={students} campaigns={campaigns} today={today} openNew={sp.nova === "1"} />}
      {aba === "leads" && <LeadsTab leads={leads} campaigns={campaigns} students={students} filter={{ campanha: sp.campanha || "", etapa: sp.etapa || "" }} />}
      {aba === "ia" && (
        <div className="space-y-5">
          {!process.env.ANTHROPIC_API_KEY && (
            <div className="rounded-xl border border-gold/30 bg-gold/5 p-4 text-sm text-gold-light">Para a IA criar os textos (em vez dos modelos prontos), adicione a variável <code>ANTHROPIC_API_KEY</code> nas configurações do projeto na Vercel e publique de novo. Enquanto isso, tudo funciona com modelos preenchidos com os dados do seu negócio.</div>
          )}
          <MarketingAi campaigns={campaigns.map(c => ({ id: c.id, name: c.name }))} connected={!!process.env.ANTHROPIC_API_KEY} />
          <AiHistory notes={aiNotes} />
        </div>
      )}
      {aba === "relatorios" && <ReportsTab campaigns={campaigns} leads={leads} renewals={opp?.renewals || []} reactivation={opp?.reactivation || []} />}
    </div>
  );
}
