import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import PartnerCard, { type PartnerData } from "@/components/partner-card";
import ScienceList, { type ScienceCard } from "@/components/science-list";
import { NUTRITION_CATEGORIES } from "@/lib/nutrition";

export const metadata = { title: "Nutrição" };
export const dynamic = "force-dynamic";

type Row = { id: string; category: string; title: string; summary: string | null; body: string | null; video_path: string | null; video_url: string | null; source_url: string | null };

export default async function StudentNutrition() {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const [{ data: pd }, { data: myInt }] = await Promise.all([
    db.from("nutrition_partner").select("*").eq("admin_id", ctx.adminId).maybeSingle(),
    db.from("nutrition_interest").select("id").eq("admin_id", ctx.adminId).eq("student_id", ctx.student.id).maybeSingle()
  ]);
  const pr = pd as { enabled: boolean; status: string; title: string; subtitle: string | null; description: string | null; partner_name: string | null; cta_label: string | null; cta_url: string | null } | null;
  const partner: PartnerData | null = pr ? (pr.enabled ? { title: pr.title, subtitle: pr.subtitle, description: pr.description, partnerName: pr.partner_name, status: pr.status === "aberto" ? "aberto" : "em_breve", ctaLabel: pr.cta_label, ctaUrl: pr.cta_url, interested: !!myInt } : null)
    : { title: "Marmitas Fitness JG", subtitle: "Packs de marmitas saudáveis, prontas para a sua semana", description: "Em breve, uma parceria com uma equipe de nutrição para você receber packs de marmitas fitness. Toque em “Tenho interesse” para ser avisado primeiro.", partnerName: null, status: "em_breve", ctaLabel: null, ctaUrl: null, interested: !!myInt };
  const { data } = await db.from("nutrition_items").select("id, category, title, summary, body, video_path, video_url, source_url")
    .eq("admin_id", ctx.adminId).eq("published", true).order("sort_order").order("created_at");
  const list = (data || []) as Row[];
  const cards: (ScienceCard & { cat: string })[] = await Promise.all(list.map(async r => {
    let videoSrc: string | null = null;
    if (r.video_path) videoSrc = (await db.storage.from("exercise-videos").createSignedUrl(r.video_path, 3600)).data?.signedUrl || null;
    return { id: r.id, cat: r.category, category: r.category, title: r.title, summary: r.summary, body: r.body, videoSrc, videoUrl: r.video_url, sourceUrl: r.source_url };
  }));
  const cats = [...NUTRITION_CATEGORIES.filter(c => cards.some(x => x.cat === c)), ...Array.from(new Set(cards.map(c => c.cat))).filter(c => !NUTRITION_CATEGORIES.includes(c))];
  const groups = cats.map(c => ({ category: c, items: cards.filter(x => x.cat === c) }));
  return (
    <div className="space-y-5 animate-in">
      <div>
        <h1 className="font-display text-2xl font-bold">Nutrição</h1>
        <p className="text-sm text-neutral-400">Dicas de alimentação, hidratação e suplementação para potencializar seus resultados.</p>
      </div>
      {partner && <PartnerCard d={partner} />}
      {groups.length === 0 ? <div className="card p-6 text-center text-sm text-neutral-400">Em breve, conteúdos de nutrição do seu personal.</div> : <ScienceList groups={groups} />}
    </div>
  );
}
