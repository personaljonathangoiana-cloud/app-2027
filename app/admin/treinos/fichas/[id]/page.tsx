import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Video, Copy, Trash2, Eye, Send } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import PlanFields from "@/components/plan-fields";
import MuscleMap from "@/components/muscle-map";
import ItemMuscles from "@/components/item-muscles";
import ExercisePicker from "@/components/exercise-picker";
import { CONTRACTION_OPTIONS } from "@/lib/contraction";
import { ItemVideoToggle } from "@/components/exercise-video-view";
import { ConfirmButton, SubmitButton } from "@/components/confirm-button";
import { addPlanItem, copyWorkout, updateWorkoutInfo, deletePlan, duplicatePlan, movePlanItem, publishPlan, removePlanItem, resetItemMuscles, updateItemMuscles, updatePlan, updatePlanItem } from "../../actions";
import { isUuid } from "@/lib/forms";
import { effectiveMuscles, muscleLabel } from "@/lib/muscles";
import { validWorkout, workoutDay, workoutLetter, workoutName, workoutNumbers } from "@/lib/plan-workouts";
import { WEEKDAYS } from "@/lib/format";
import { row, rows, type Exercise, type PlanItem, type WorkoutPlan } from "@/lib/types";

export const metadata = { title: "Editar ficha" };

export default async function PlanEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ treino?: string }> }) {
  const { id } = await params;
  const { treino } = await searchParams;
  if (!isUuid(id)) notFound();
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("workout_plans").select("*, students(full_name)").eq("id", id).maybeSingle();
  const plan = row<WorkoutPlan & { students: { full_name: string } | null }>(data);
  if (!plan) notFound();
  const [itemsRes, exRes, stRes] = await Promise.all([
    supabase.from("workout_plan_items").select("*, exercises(*)").eq("plan_id", id).order("sort_order").order("created_at"),
    supabase.from("exercises").select("id, name, category, primary_muscles, secondary_muscles, stabilizer_muscles, video_path, video_url").order("category").order("name"),
    supabase.from("students").select("id, full_name").eq("status", "active").order("full_name")
  ]);
  const allItems = rows<PlanItem>(itemsRes.data);
  const numbers = workoutNumbers(plan), multi = numbers.length > 1;
  const no = validWorkout(plan, treino) || 1; // treino aberto na tela (1 = A)
  const letter = workoutLetter(no);
  const countOf = (n: number) => allItems.filter(i => (i.workout_no || 1) === n).length;
  const items = allItems.filter(i => (i.workout_no || 1) === no);
  const sources = numbers.filter(n => n !== no && countOf(n) > 0);
  const exercises = rows<Pick<Exercise, "id" | "name" | "category" | "primary_muscles" | "secondary_muscles" | "stabilizer_muscles" | "video_path" | "video_url">>(exRes.data);
  const students = rows<{ id: string; full_name: string }>(stRes.data).filter(s => s.id !== plan.student_id);

  const eff = items.map(i => effectiveMuscles(i, i.exercises));
  const union = (k: "primary" | "secondary" | "stabilizer") => [...new Set(eff.flatMap(e => e[k]))];
  const primary = union("primary");
  const secondary = union("secondary").filter(m => !primary.includes(m));
  const stabilizer = union("stabilizer").filter(m => !primary.includes(m) && !secondary.includes(m));

  return (
    <div className="animate-in">
      <PageHeader title={plan.name} subtitle={`Ficha de ${plan.students?.full_name || "aluno"}`} back={`/admin/alunos/${plan.student_id}`}
        actions={<>
          <Link href={`/admin/alunos/${plan.student_id}`} className="btn-ghost"><Eye size={16} /> Ver aluno</Link>
          <form action={publishPlan.bind(null, plan.id)}>
            <ConfirmButton className="btn-gold" message={`Avisar ${plan.students?.full_name?.split(" ")[0] || "o aluno"} que a ficha está pronta?`}>
              <Send size={16} /> {plan.published_at ? "Publicar novamente" : "Publicar ficha"}
            </ConfirmButton>
          </form>
        </>} />
      {plan.published_at && (
        <p className="-mt-2 mb-3 text-xs text-neutral-500">Publicada em {new Date(plan.published_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</p>
      )}

      <div className="mb-4 space-y-3">
        {multi && (
          <>
            <div className="flex flex-wrap gap-2">
              {numbers.map(n => (
                <Link key={n} href={`/admin/treinos/fichas/${id}?treino=${n}`} className={`rounded-full border px-4 py-2 text-sm font-semibold ${no === n ? "border-gold bg-gold/15 text-gold-soft" : "border-neutral-700 text-neutral-300"}`}>
                  Treino {workoutLetter(n)} <span className={countOf(n) ? "text-xs font-normal opacity-70" : "text-xs font-normal text-amber-400"}>{countOf(n) || "vazio"}</span>
                </Link>
              ))}
            </div>
            <p className="text-xs text-neutral-500">Monte cada treino uma vez. O aluno segue a sequência {numbers.map(workoutLetter).join(" → ")} e volta para o A. Treino vazio não aparece para ele.</p>
          </>
        )}
        <form key={`info-${no}`} action={updateWorkoutInfo.bind(null, id, no)} className="card grid items-end gap-3 p-4 sm:grid-cols-[1fr_1fr_auto]">
          <label className="block"><span className="label">Nome do Treino {letter} (opcional)</span><input name="workout_name" maxLength={60} defaultValue={workoutName(plan, no)} className="input" placeholder="Ex.: Peito e tríceps" /></label>
          <label className="block"><span className="label">Dia de referência (opcional)</span><input name="workout_day" list="weekdays" maxLength={60} defaultValue={workoutDay(plan, no)} className="input" placeholder="Ex.: Segunda" /><datalist id="weekdays">{WEEKDAYS.map(d => <option key={d} value={d} />)}</datalist></label>
          <SubmitButton className="btn-ghost" pendingText="Salvando...">Salvar</SubmitButton>
        </form>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          {items.length === 0 && (
            <div className="card space-y-4 p-6 text-center text-sm text-neutral-400">
              <p>{multi ? `O Treino ${letter} ainda está vazio. Adicione os exercícios abaixo.` : "Nenhum exercício ainda. Adicione o primeiro abaixo."}</p>
              {sources.length > 0 && (
                <form action={copyWorkout.bind(null, id, no)} className="flex flex-wrap items-center justify-center gap-2">
                  <select name="from" defaultValue={sources[0]} aria-label="Copiar de" className="input !w-auto">{sources.map(n => <option key={n} value={n}>Treino {workoutLetter(n)}</option>)}</select>
                  <SubmitButton className="btn-ghost" pendingText="Copiando...">Começar como cópia</SubmitButton>
                </form>
              )}
            </div>
          )}
          {items.map((it, idx) => (
            <div key={it.id} className="card p-4 sm:p-5">
              <div className="mb-3 flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg gold-gradient font-display font-bold text-black">{idx + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{it.exercises?.name || "Exercício removido"} {(it.exercises?.video_path || it.exercises?.video_url) && <Video size={14} className="ml-1 inline text-gold" />}</p>
                  <p className="text-xs text-neutral-500">{eff[idx].primary.map(muscleLabel).join(", ") || it.exercises?.category || ""}</p>
                </div>
                <div className="flex gap-1">
                  <form action={movePlanItem.bind(null, id, it.id, "up")}><button disabled={idx === 0} className="btn-ghost !p-2 disabled:opacity-30" aria-label="Subir"><ArrowUp size={14} /></button></form>
                  <form action={movePlanItem.bind(null, id, it.id, "down")}><button disabled={idx === items.length - 1} className="btn-ghost !p-2 disabled:opacity-30" aria-label="Descer"><ArrowDown size={14} /></button></form>
                  <form action={removePlanItem.bind(null, id, it.id)}><ConfirmButton className="btn-danger !p-2" message="Remover este exercício da ficha?"><Trash2 size={14} /></ConfirmButton></form>
                </div>
              </div>
              {(it.exercises?.video_path || it.exercises?.video_url) && <ItemVideoToggle path={it.exercises?.video_path || null} url={it.exercises?.video_url || null} title={it.exercises?.name || "Exercício"} />}
              {it.exercises && <ItemMuscles key={it.id + eff[idx].overridden + eff[idx].primary.join() + eff[idx].secondary.join() + eff[idx].stabilizer.join()} action={updateItemMuscles.bind(null, id, it.id)} resetAction={resetItemMuscles.bind(null, id, it.id)} overridden={eff[idx].overridden} primary={eff[idx].primary} secondary={eff[idx].secondary} stabilizer={eff[idx].stabilizer} />}
              <form action={updatePlanItem.bind(null, id, it.id)} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <ItemFields item={it} />
                <div className="col-span-2 flex justify-end sm:col-span-4"><SubmitButton className="btn-ghost btn-sm" pendingText="Salvando...">Salvar</SubmitButton></div>
              </form>
            </div>
          ))}

          <form id="adicionar" action={addPlanItem.bind(null, id)} className="card card-glow scroll-mt-24 space-y-4 p-5">
            <input type="hidden" name="workout_no" value={no} />
            <h3 className="card-title"><Plus size={18} className="text-gold" /> Adicionar exercício{multi ? ` ao Treino ${letter}` : ""}</h3>
            {exercises.length === 0 ? (
              <p className="text-sm text-neutral-400">Sua biblioteca está vazia. <Link className="text-gold-soft" href="/admin/treinos/exercicios">Cadastre exercícios</Link> primeiro.</p>
            ) : (
              <>
                <ExercisePicker exercises={exercises} adminId={user.id}>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><ItemFields /></div>
                </ExercisePicker>
              </>
            )}
          </form>
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h3 className="card-title mb-3">Músculos trabalhados {multi ? `no Treino ${letter}` : "na ficha"}</h3>
            <MuscleMap primary={primary} secondary={secondary} stabilizer={stabilizer} showLegend />
          </div>
          <form action={updatePlan.bind(null, id)} className="card space-y-4 p-5">
            <h3 className="card-title">Configurações da ficha</h3>
            <PlanFields plan={plan} />
            <label className="block"><span className="label">Status</span>
              <select name="active" defaultValue={plan.active === false ? "false" : "true"} className="input"><option value="true">Ativa (aparece para o aluno)</option><option value="false">Inativa (oculta)</option></select>
            </label>
            <SubmitButton className="btn-gold w-full">Salvar ficha</SubmitButton>
          </form>
          {students.length > 0 && (
            <form action={duplicatePlan.bind(null, id)} className="card space-y-3 p-5">
              <h3 className="card-title"><Copy size={17} className="text-gold" /> Duplicar para outro aluno</h3>
              <select name="student_id" required defaultValue="" className="input"><option value="" disabled>Selecione o aluno</option>{students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select>
              <SubmitButton className="btn-outline w-full" pendingText="Duplicando...">Duplicar ficha</SubmitButton>
            </form>
          )}
          <form action={deletePlan.bind(null, id)} className="card flex items-center justify-between p-5">
            <span className="text-sm text-neutral-400">Excluir esta ficha</span>
            <ConfirmButton message="Excluir esta ficha? O histórico de treinos do aluno é mantido.">Excluir</ConfirmButton>
          </form>
        </div>
      </div>
    </div>
  );
}

function ItemFields({ item }: { item?: PlanItem }) {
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
      <label className="col-span-2 block sm:col-span-4"><span className="label">Instruções para o aluno</span><input name="instructions" defaultValue={item?.instructions ?? ""} className="input" placeholder="Ex.: cadência lenta na descida, drop-set na última série" /></label>
    </>
  );
}
