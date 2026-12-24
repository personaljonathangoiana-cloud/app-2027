import { notFound } from "next/navigation";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2, Video } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import MuscleMap from "@/components/muscle-map";
import ExercisePicker from "@/components/exercise-picker";
import TemplateStart from "@/components/template-start";
import { ConfirmButton, SubmitButton } from "@/components/confirm-button";
import { CONTRACTION_OPTIONS } from "@/lib/contraction";
import { isUuid } from "@/lib/forms";
import { muscleLabel } from "@/lib/muscles";
import { TEMPLATE_CATEGORIES } from "@/lib/templates";
import { buildTemplateSheet, type TemplateItemRow } from "@/lib/templates-data";
import { rows, type Exercise } from "@/lib/types";
import { addTemplateItem, deleteTemplate, launchTemplate, moveTemplateItem, removeTemplateItem, updateTemplate, updateTemplateItem } from "../actions";

export const metadata = { title: "Editar treino" };

export default async function TemplateEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase, user } = await requireAdmin();
  const built = await buildTemplateSheet(supabase, id, user.id);
  if (!built) notFound();
  const { template, items, plan } = built;
  const [exRes, stRes] = await Promise.all([
    supabase.from("exercises").select("id, name, category, primary_muscles, secondary_muscles, stabilizer_muscles, video_path, video_url").order("category").order("name"),
    supabase.from("students").select("id, full_name").eq("status", "active").order("full_name")
  ]);
  const exercises = rows<Pick<Exercise, "id" | "name" | "category" | "primary_muscles" | "secondary_muscles" | "stabilizer_muscles" | "video_path" | "video_url">>(exRes.data);
  const students = rows<{ id: string; full_name: string }>(stRes.data);
  const union = (k: "primary" | "secondary" | "stabilizer") => [...new Set(plan.items.flatMap(e => e[k]))];
  const primary = union("primary");
  const secondary = union("secondary").filter(m => !primary.includes(m));
  const stabilizer = union("stabilizer").filter(m => !primary.includes(m) && !secondary.includes(m));

  return (
    <div className="animate-in">
      <PageHeader title={template.name} subtitle="Treino da biblioteca — aparece para todos os alunos" back="/admin/treinos/modelos"
        actions={<TemplateStart plan={plan} label="Biblioteca de treinos" className="btn-gold" />} />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {items.length === 0 && <div className="card p-5 text-sm text-neutral-400">Nenhum exercício ainda. Use “Adicionar exercício” abaixo para escolher da sua biblioteca.</div>}
          {items.map((it, idx) => (
            <div key={it.id} className="card p-4 sm:p-5">
              <div className="mb-3 flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg gold-gradient font-display font-bold text-black">{idx + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{it.exercises?.name || "Exercício removido"} {(it.exercises?.video_path || it.exercises?.video_url) && <Video size={14} className="ml-1 inline text-gold" />}</p>
                  <p className="text-xs text-neutral-500">{(it.exercises?.primary_muscles || []).map(muscleLabel).join(", ") || it.exercises?.category || ""}</p>
                </div>
                <div className="flex gap-1">
                  <form action={moveTemplateItem.bind(null, id, it.id, "up")}><button disabled={idx === 0} className="btn-ghost !p-2 disabled:opacity-30" aria-label="Subir"><ArrowUp size={14} /></button></form>
                  <form action={moveTemplateItem.bind(null, id, it.id, "down")}><button disabled={idx === items.length - 1} className="btn-ghost !p-2 disabled:opacity-30" aria-label="Descer"><ArrowDown size={14} /></button></form>
                  <form action={removeTemplateItem.bind(null, id, it.id)}><ConfirmButton className="btn-danger !p-2" message="Remover este exercício do treino?"><Trash2 size={14} /></ConfirmButton></form>
                </div>
              </div>
              <form action={updateTemplateItem.bind(null, id, it.id)} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <ItemFields item={it} />
                <div className="col-span-2 flex justify-end sm:col-span-4"><SubmitButton className="btn-ghost btn-sm" pendingText="Salvando...">Salvar</SubmitButton></div>
              </form>
            </div>
          ))}

          <form id="adicionar" action={addTemplateItem.bind(null, id)} className="card card-glow scroll-mt-24 space-y-4 p-5">
            <h3 className="card-title"><Plus size={18} className="text-gold" /> Adicionar exercício</h3>
            {exercises.length === 0
              ? <p className="text-sm text-neutral-400">Sua biblioteca de exercícios está vazia. Cadastre exercícios primeiro.</p>
              : <ExercisePicker exercises={exercises} adminId={user.id}><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><ItemFields /></div></ExercisePicker>}
          </form>
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h3 className="card-title mb-3">Músculos do treino</h3>
            <MuscleMap primary={primary} secondary={secondary} stabilizer={stabilizer} showLegend />
          </div>
          <form action={updateTemplate.bind(null, id)} className="card space-y-4 p-5">
            <h3 className="card-title">Configurações do treino</h3>
            <label className="block"><span className="label">Nome</span><input name="name" required maxLength={80} defaultValue={template.name} className="input" /></label>
            <label className="block"><span className="label">Categoria</span>
              <select name="category" defaultValue={template.category} className="input">{TEMPLATE_CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}</select>
            </label>
            <label className="block"><span className="label">Observações (opcional)</span><textarea name="description" rows={3} maxLength={1000} defaultValue={template.description ?? ""} className="input" /></label>
            <label className="block"><span className="label">Status</span>
              <select name="active" defaultValue={template.active ? "true" : "false"} className="input"><option value="true">Visível para os alunos</option><option value="false">Oculto</option></select>
            </label>
            <SubmitButton className="btn-gold w-full">Salvar treino</SubmitButton>
          </form>
          {students.length > 0 && items.length > 0 && (
            <form action={launchTemplate.bind(null, id)} className="card space-y-3 p-5">
              <h3 className="card-title"><Copy size={17} className="text-gold" /> Lançar na ficha de um aluno</h3>
              <p className="text-xs text-neutral-400">Cria uma ficha individual, com uma cópia deste treino, que você pode ajustar para o aluno.</p>
              <select name="student_id" required defaultValue="" className="input"><option value="" disabled>Selecione o aluno</option>{students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select>
              <SubmitButton className="btn-outline w-full" pendingText="Lançando...">Lançar na ficha</SubmitButton>
            </form>
          )}
          <form action={deleteTemplate.bind(null, id)} className="card flex items-center justify-between p-5">
            <span className="text-sm text-neutral-400">Excluir este treino</span>
            <ConfirmButton message="Excluir este treino da biblioteca? Ele some para todos os alunos. Fichas já lançadas continuam.">Excluir</ConfirmButton>
          </form>
        </div>
      </div>
    </div>
  );
}

function ItemFields({ item }: { item?: TemplateItemRow }) {
  return (
    <>
      <label className="block"><span className="label">Séries</span><input name="sets" type="number" min={1} max={20} defaultValue={item?.sets ?? 3} className="input" /></label>
      <label className="block"><span className="label">Repetições</span><input name="reps" defaultValue={item?.reps ?? "10-12"} className="input" placeholder="10-12 / 30s" /></label>
      <label className="block"><span className="label">Carga</span><input name="suggested_load" defaultValue={item?.suggested_load ?? ""} className="input" placeholder="20 kg" /></label>
      <label className="block"><span className="label">Descanso (s)</span><input name="rest_seconds" type="number" min={0} max={600} step={5} defaultValue={item?.rest_seconds ?? 60} className="input" /></label>
      <label className="block"><span className="label">HTZ</span><input name="hz" defaultValue={item?.hz ?? ""} className="input" placeholder="Ex.: 85 Hz" /></label>
      <label className="block"><span className="label">Tempo ON (s)</span><input name="on_sec" type="number" min={0} max={600} defaultValue={item?.on_sec ?? ""} className="input" placeholder="Ex.: 4" /></label>
      <label className="block"><span className="label">Tempo OFF (s)</span><input name="off_sec" type="number" min={0} max={600} defaultValue={item?.off_sec ?? ""} className="input" placeholder="Ex.: 2" /></label>
      <label className="block"><span className="label">Tempo isometria (s)</span><input name="iso_sec" type="number" min={0} max={3600} defaultValue={item?.iso_sec ?? ""} className="input" placeholder="Ex.: 20" /></label>
      <label className="block"><span className="label">Contração</span>
        <select name="contraction_type" defaultValue={item?.contraction_type ?? ""} className="input">
          <option value="">—</option>
          {CONTRACTION_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="col-span-2 block sm:col-span-4"><span className="label">Instruções para o aluno</span><input name="instructions" defaultValue={item?.instructions ?? ""} className="input" placeholder="Ex.: cadência lenta na descida" /></label>
    </>
  );
}
