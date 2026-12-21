import { UtensilsCrossed, Apple, Eye, EyeOff, Pencil } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import ScienceForm, { type ScienceRow } from "@/components/science-form";
import { NUTRITION_CATEGORIES } from "@/lib/nutrition";
import { rows } from "@/lib/types";
import { deleteNutrition, saveNutrition, savePartner, togglePublished } from "./actions";
import { SubmitButton } from "@/components/confirm-button";

export const metadata = { title: "Nutrição" };

export default async function NutricaoPage() {
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("nutrition_items").select("id, category, title, summary, body, video_path, video_url, source_url, sort_order, published").order("category").order("sort_order").order("created_at");
  const items = rows<ScienceRow>(data);
  const [{ data: pd }, { data: intr }] = await Promise.all([
    supabase.from("nutrition_partner").select("*").maybeSingle(),
    supabase.from("nutrition_interest").select("student_id, created_at, students(full_name)").order("created_at")
  ]);
  const P = (pd || {}) as { enabled?: boolean; status?: string; title?: string; subtitle?: string | null; description?: string | null; partner_name?: string | null; cta_label?: string | null; cta_url?: string | null };
  const interested = ((intr || []) as unknown as { student_id: string; students: { full_name: string } | { full_name: string }[] | null }[]).map(r => (Array.isArray(r.students) ? r.students[0] : r.students)?.full_name || "Aluno");
  return (
    <div className="animate-in">
      <PageHeader title="Nutrição" subtitle="Vídeos, dicas e materiais de alimentação que o aluno acessa dentro do app (aba Nutrição)." />
      <details className="card mb-5" open={!pd}>
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-4 font-semibold text-gold-light">
          <UtensilsCrossed size={18} /> Parceria · Marmitas Fitness
          <span className={`ml-auto ${P.enabled === false ? "badge-gray" : P.status === "aberto" ? "badge-green" : "badge-gold"}`}>{P.enabled === false ? "Oculta" : P.status === "aberto" ? "Vendas abertas" : "Em breve"}</span>
        </summary>
        <form action={savePartner} className="space-y-4 border-t border-neutral-800 p-5">
          <p className="text-xs text-neutral-400">Este destaque aparece no topo da aba Nutrição do aluno. Enquanto está “Em breve”, o aluno toca em “Tenho interesse” e você recebe a lista. Quando a parceria estiver pronta, mude para “Vendas abertas” e informe o link de pedido.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="label">Título</span><input name="title" maxLength={100} defaultValue={P.title || "Marmitas Fitness JG"} className="input" /></label>
            <label className="block"><span className="label">Subtítulo</span><input name="subtitle" maxLength={160} defaultValue={P.subtitle ?? "Packs de marmitas saudáveis, prontas para a sua semana"} className="input" /></label>
            <label className="block sm:col-span-2"><span className="label">Descrição</span><textarea name="description" maxLength={1500} defaultValue={P.description ?? "Estamos preparando uma parceria com uma equipe de nutrição para você receber packs de marmitas fitness equilibradas, pensadas para o seu objetivo. Toque em “Tenho interesse” para ser avisado primeiro."} className="input min-h-[90px]" /></label>
            <label className="block"><span className="label">Equipe parceira (quando definir)</span><input name="partner_name" maxLength={100} defaultValue={P.partner_name || ""} className="input" /></label>
            <label className="block"><span className="label">Situação</span>
              <select name="status" defaultValue={P.status || "em_breve"} className="input"><option value="em_breve">Em breve (coletar interesse)</option><option value="aberto">Vendas abertas (botão de pedido)</option></select></label>
            <label className="block"><span className="label">Texto do botão de pedido</span><input name="cta_label" maxLength={40} defaultValue={P.cta_label || ""} className="input" placeholder="Quero meu pack" /></label>
            <label className="block"><span className="label">Link de pedido (WhatsApp, site…)</span><input name="cta_url" type="url" defaultValue={P.cta_url || ""} className="input" placeholder="https://wa.me/..." /></label>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={P.enabled !== false} className="h-4 w-4 accent-[#D6A84F]" /> Mostrar para os alunos</label>
          <div className="space-y-2 rounded-xl border border-gold/25 bg-gold/[.04] p-3">
            <p className="text-xs font-semibold text-gold-light">Avisar os alunos ao salvar (opcional)</p>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_push" className="h-4 w-4 accent-[#D6A84F]" /> Notificação no celular</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_popup" className="h-4 w-4 accent-[#D6A84F]" /> Pop-up dentro do app</label>
          </div>
          <SubmitButton className="btn-gold w-full sm:w-auto">Salvar parceria</SubmitButton>
          <div className="border-t border-neutral-800 pt-4">
            <p className="text-sm font-semibold">Alunos interessados ({interested.length})</p>
            <p className="mt-1 text-sm text-neutral-400">{interested.length ? interested.join(", ") : "Ninguém ainda."}</p>
          </div>
        </form>
      </details>
      <div className="grid gap-5 xl:grid-cols-[480px_1fr]">
        <div className="card h-fit space-y-3 p-5 sm:p-6">
          <h3 className="card-title"><Apple size={18} className="text-gold" /> Novo conteúdo</h3>
          <ScienceForm categories={NUTRITION_CATEGORIES} filePrefix="nutricao" titleHint="Ex.: O que comer antes do treino" urlHint="https://..." sourceLabel="Link da fonte (opcional)" action={saveNutrition} adminId={user.id} submitLabel="Salvar conteúdo" />
        </div>
        <div className="card overflow-hidden">
          <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Conteúdos ({items.length})</p>
          {items.length === 0 ? <p className="p-5 text-sm text-neutral-500">Nenhum conteúdo ainda. Cadastre o primeiro ao lado.</p> : (
            <ul className="divide-y divide-neutral-900">
              {items.map(it => (
                <li key={it.id} className="px-5 py-4">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] uppercase tracking-wider text-gold-soft">{it.category}</p>
                      <p className="truncate font-medium">{it.title}</p>
                      <p className="text-xs text-neutral-500">{[it.video_path || it.video_url ? "Vídeo" : null, it.body ? "Texto" : null, it.source_url ? "Fonte" : null].filter(Boolean).join(" · ") || "Sem anexos"} · {it.published ? "Publicado" : "Escondido"}</p>
                    </div>
                    <form action={togglePublished.bind(null, it.id, !it.published)}>
                      <button className="btn-ghost btn-sm" title={it.published ? "Esconder dos alunos" : "Publicar"}>{it.published ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                    </form>
                    <form action={deleteNutrition.bind(null, it.id)}><ConfirmButton message={`Excluir "${it.title}"?`}>Excluir</ConfirmButton></form>
                  </div>
                  <details className="mt-3 rounded-xl border border-neutral-800">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs text-gold-light"><Pencil size={13} /> Editar</summary>
                    <div className="p-3"><ScienceForm categories={NUTRITION_CATEGORIES} filePrefix="nutricao" titleHint="Ex.: O que comer antes do treino" urlHint="https://..." sourceLabel="Link da fonte (opcional)" action={saveNutrition} item={it} adminId={user.id} submitLabel="Salvar alterações" /></div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
