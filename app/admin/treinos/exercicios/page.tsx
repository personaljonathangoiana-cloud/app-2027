import Link from "next/link";
import { Plus, Dumbbell, Video, Search, Sparkles } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { EmptyState, PageHeader } from "@/components/ui";
import TreinosTabs from "@/components/treinos-tabs";
import { SubmitButton } from "@/components/confirm-button";
import { muscleLabel, EXERCISE_CATEGORIES } from "@/lib/muscles";
import { rows, type Exercise } from "@/lib/types";
import { seedExercises } from "../actions";

export const metadata = { title: "Biblioteca de exercícios" };

export default async function ExercisesPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string }> }) {
  const { q = "", cat = "" } = await searchParams;
  const { supabase } = await requireAdmin();
  let query = supabase.from("exercises").select("*").order("name");
  if (q.trim()) query = query.ilike("name", `%${q.trim().replace(/[%_,()]/g, "")}%`);
  if (cat) query = query.eq("category", cat);
  const { data } = await query;
  const exercises = rows<Exercise>(data);
  return (
    <div className="animate-in">
      <PageHeader title="Treinos" subtitle="Monte sua biblioteca com vídeo e musculatura de cada exercício."
        actions={<Link href="/admin/treinos/exercicios/novo" className="btn-gold"><Plus size={17} /> Novo exercício</Link>} />
      <TreinosTabs active="exercicios" />
      <form className="card mb-4 flex flex-wrap gap-3 p-3">
        <div className="relative min-w-[200px] flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" /><input name="q" defaultValue={q} placeholder="Buscar exercício..." className="input !pl-9" /></div>
        <select name="cat" defaultValue={cat} className="input !w-auto"><option value="">Todas as categorias</option>{EXERCISE_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
        <button className="btn-ghost">Filtrar</button>
      </form>
      {exercises.length === 0 ? (
        <div className="card">
          <EmptyState Icon={Dumbbell} title={q || cat ? "Nenhum exercício encontrado" : "Sua biblioteca está vazia"}
            text="Cadastre seus exercícios com vídeo, ou comece com uma biblioteca de 29 exercícios básicos (já com musculatura) e edite à vontade."
            action={!q && !cat ? <form action={seedExercises}><SubmitButton className="btn-gold btn-sm" pendingText="Adicionando..."><Sparkles size={14} /> Adicionar exercícios básicos</SubmitButton></form> : undefined} />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {exercises.map(e => (
            <Link key={e.id} href={`/admin/treinos/exercicios/${e.id}`} className="card group p-4 transition hover:border-gold/40">
              <div className="flex items-start justify-between gap-2">
                <div><p className="font-semibold group-hover:text-gold-light">{e.name}</p><p className="text-xs text-neutral-500">{[e.category, e.equipment].filter(Boolean).join(" · ") || "Sem categoria"}</p></div>
                {(e.video_path || e.video_url) && <span className="badge-gold"><Video size={12} /> vídeo</span>}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(e.primary_muscles || []).map(m => <span key={m} className="rounded-md bg-red-500/15 px-2 py-0.5 text-[11px] text-red-300">{muscleLabel(m)}</span>)}
                {(e.secondary_muscles || []).map(m => <span key={m} className="rounded-md bg-blue-500/15 px-2 py-0.5 text-[11px] text-blue-300">{muscleLabel(m)}</span>)}
              </div>
            </Link>
          ))}
        </div>
      )}
      {exercises.length > 0 && !q && !cat && (
        <form action={seedExercises} className="mt-6 text-center"><SubmitButton className="btn-ghost btn-sm" pendingText="Adicionando..."><Sparkles size={14} /> Completar com exercícios básicos</SubmitButton></form>
      )}
    </div>
  );
}
