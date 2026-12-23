import Link from "next/link";
import TemplateCard from "@/components/template-card";
import { TEMPLATE_CATEGORIES, isTemplateCategory } from "@/lib/templates";
import type { TemplateCardData } from "@/lib/templates-data";

/** "Biblioteca de treinos" no app do aluno: cards lado a lado com filtro por categoria. */
export default function StudentTemplateList({ templates, cat }: { templates: TemplateCardData[]; cat: string }) {
  if (templates.length === 0) return null;
  const shown = isTemplateCategory(cat) ? templates.filter(t => t.category === cat) : templates;
  const chip = (active: boolean) => `shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${active ? "border-gold bg-gold-soft text-black" : "border-white/15 text-neutral-300"}`;
  return (
    <section className="space-y-3 pt-2">
      <div>
        <h2 className="font-display text-xl font-bold">Biblioteca de treinos</h2>
        <p className="text-sm text-neutral-400">Treinos prontos para você fazer em casa, na academia ou com eletro.</p>
      </div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        <Link href="/aluno/treinos" scroll={false} className={chip(!isTemplateCategory(cat))}>Todos</Link>
        {TEMPLATE_CATEGORIES.filter(c => templates.some(t => t.category === c.key)).map(c => <Link key={c.key} href={`/aluno/treinos?cat=${c.key}`} scroll={false} className={chip(cat === c.key)}>{c.label}</Link>)}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {shown.map(t => <TemplateCard key={t.id} t={t} href={`/aluno/treinos/modelo/${t.id}`} />)}
      </div>
    </section>
  );
}
