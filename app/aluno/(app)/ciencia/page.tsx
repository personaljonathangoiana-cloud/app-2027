import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import ScienceList, { type ScienceCard } from "@/components/science-list";
import { SCIENCE_CATEGORIES } from "@/components/science-form";

export const metadata = { title: "Ciência" };
export const dynamic = "force-dynamic";

type Row = { id: string; category: string; title: string; summary: string | null; body: string | null; video_path: string | null; video_url: string | null; source_url: string | null };

export default async function StudentScience() {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const { data } = await db.from("science_items").select("id, category, title, summary, body, video_path, video_url, source_url")
    .eq("admin_id", ctx.adminId).eq("published", true).order("sort_order").order("created_at");
  const list = (data || []) as Row[];
  const cards: (ScienceCard & { cat: string })[] = await Promise.all(list.map(async r => {
    let videoSrc: string | null = null;
    if (r.video_path) videoSrc = (await db.storage.from("exercise-videos").createSignedUrl(r.video_path, 3600)).data?.signedUrl || null;
    return { id: r.id, cat: r.category, category: r.category, title: r.title, summary: r.summary, body: r.body, videoSrc, videoUrl: r.video_url, sourceUrl: r.source_url };
  }));
  const cats = [...SCIENCE_CATEGORIES.filter(c => cards.some(x => x.cat === c)), ...Array.from(new Set(cards.map(c => c.cat))).filter(c => !SCIENCE_CATEGORIES.includes(c))];
  const groups = cats.map(c => ({ category: c, items: cards.filter(x => x.cat === c) }));
  return (
    <div className="space-y-5 animate-in">
      <div>
        <h1 className="font-display text-2xl font-bold">Ciência</h1>
        <p className="text-sm text-neutral-400">Entenda a tecnologia da eletroestimulação: como funciona, benefícios e cuidados.</p>
      </div>
      {groups.length === 0 ? <div className="card p-6 text-center text-sm text-neutral-400">Em breve, conteúdos sobre a tecnologia da eletroestimulação.</div> : <ScienceList groups={groups} />}
    </div>
  );
}
