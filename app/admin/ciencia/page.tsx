import { FlaskConical, Eye, EyeOff, Pencil } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import ScienceForm, { type ScienceRow } from "@/components/science-form";
import { rows } from "@/lib/types";
import ScienceThumb from "@/components/science-thumb";
import { deleteScience, saveScience, togglePublished } from "./actions";

export const metadata = { title: "Ciência" };

export default async function CienciaPage() {
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("science_items").select("id, category, title, summary, body, video_path, video_url, source_url, sort_order, published").order("category").order("sort_order").order("created_at");
  const items = rows<ScienceRow>(data);
  const thumbs: Record<string, string | null> = {};
  await Promise.all(items.map(async it => { thumbs[it.id] = it.video_path ? (await supabase.storage.from("exercise-videos").createSignedUrl(it.video_path, 3600)).data?.signedUrl || null : null; }));
  return (
    <div className="animate-in">
      <PageHeader title="Ciência" subtitle="Vídeos e estudos sobre eletroestimulação que o aluno lê dentro do app (aba Ciência)." />
      <div className="grid gap-5 xl:grid-cols-[480px_1fr]">
        <div className="card h-fit space-y-3 p-5 sm:p-6">
          <h3 className="card-title"><FlaskConical size={18} className="text-gold" /> Novo conteúdo</h3>
          <ScienceForm action={saveScience} adminId={user.id} submitLabel="Salvar conteúdo" />
        </div>
        <div className="card overflow-hidden">
          <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Conteúdos ({items.length})</p>
          {items.length === 0 ? <p className="p-5 text-sm text-neutral-500">Nenhum conteúdo ainda. Cadastre o primeiro ao lado.</p> : (
            <ul className="divide-y divide-neutral-900">
              {items.map(it => (
                <li key={it.id} className="px-5 py-4">
                  <div className="flex items-start gap-3">
                    <ScienceThumb videoSrc={thumbs[it.id]} videoUrl={it.video_url} hasText={!!it.body} className="aspect-video w-28 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] uppercase tracking-wider text-gold-soft">{it.category}</p>
                      <p className="truncate font-medium">{it.title}</p>
                      <p className="text-xs text-neutral-500">{[it.video_path || it.video_url ? "Vídeo" : null, it.body ? "Texto" : null, it.source_url ? "Fonte" : null].filter(Boolean).join(" · ") || "Sem anexos"} · {it.published ? "Publicado" : "Escondido"}</p>
                    </div>
                    <form action={togglePublished.bind(null, it.id, !it.published)}>
                      <button className="btn-ghost btn-sm" title={it.published ? "Esconder dos alunos" : "Publicar"}>{it.published ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                    </form>
                    <form action={deleteScience.bind(null, it.id)}><ConfirmButton message={`Excluir "${it.title}"?`}>Excluir</ConfirmButton></form>
                  </div>
                  <details className="mt-3 rounded-xl border border-neutral-800">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs text-gold-light"><Pencil size={13} /> Editar</summary>
                    <div className="p-3"><ScienceForm action={saveScience} item={it} adminId={user.id} submitLabel="Salvar alterações" /></div>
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
