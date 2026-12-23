import Link from "next/link";
import { Plus, LayoutGrid } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { EmptyState, PageHeader } from "@/components/ui";
import TreinosTabs from "@/components/treinos-tabs";
import TemplateCard from "@/components/template-card";
import { SubmitButton } from "@/components/confirm-button";
import { TEMPLATE_CATEGORIES, isTemplateCategory } from "@/lib/templates";
import { loadTemplateCards } from "@/lib/templates-data";
import { createTemplate } from "./actions";

export const metadata = { title: "Biblioteca de treinos" };

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const { cat = "" } = await searchParams;
  const { supabase, user } = await requireAdmin();
  const all = await loadTemplateCards(supabase, { adminId: user.id });
  const shown = isTemplateCategory(cat) ? all.filter(t => t.category === cat) : all;
  const chip = (active: boolean) => `rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${active ? "border-gold bg-gold-soft text-black" : "border-white/15 text-neutral-300 hover:border-gold/50"}`;
  return (
    <div className="animate-in">
      <PageHeader title="Treinos" subtitle="Treinos prontos, com os exercícios da sua biblioteca, que aparecem para todos os alunos." />
      <TreinosTabs active="modelos" />

      <form action={createTemplate} className="card card-glow mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_220px_auto] sm:items-end">
        <label className="block"><span className="label">Novo treino</span><input name="name" required maxLength={80} className="input" placeholder="Ex.: Full body em casa, Glúteo + posterior..." /></label>
        <label className="block"><span className="label">Categoria</span>
          <select name="category" defaultValue={isTemplateCategory(cat) ? cat : "academia"} className="input">{TEMPLATE_CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}</select>
        </label>
        <SubmitButton className="btn-gold" pendingText="Criando..."><Plus size={16} /> Criar treino</SubmitButton>
      </form>

      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/admin/treinos/modelos" className={chip(!isTemplateCategory(cat))}>Todos ({all.length})</Link>
        {TEMPLATE_CATEGORIES.map(c => <Link key={c.key} href={`/admin/treinos/modelos?cat=${c.key}`} className={chip(cat === c.key)}>{c.label} ({all.filter(t => t.category === c.key).length})</Link>)}
      </div>

      {shown.length === 0 ? (
        <div className="card"><EmptyState Icon={LayoutGrid} title={all.length ? "Nenhum treino nesta categoria" : "Sua biblioteca de treinos está vazia"} text="Crie um treino acima, escolha a categoria e adicione exercícios da sua biblioteca. Ele aparece para todos os alunos em “Meus treinos”." /></div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map(t => <TemplateCard key={t.id} t={t} href={`/admin/treinos/modelos/${t.id}`} />)}
        </div>
      )}
    </div>
  );
}
