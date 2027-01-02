import { FOCUS_OPTIONS } from "@/lib/format";
import { MAX_WORKOUTS, planWorkouts, workoutLetter } from "@/lib/plan-workouts";
import type { WorkoutPlan } from "@/lib/types";

const optionLabel = (n: number) => n === 1 ? "1 treino (A)" : n === 2 ? "2 treinos (A e B)" : n === 3 ? "3 treinos (A, B e C)" : `${n} treinos (A até ${workoutLetter(n)})`;

export default function PlanFields({ plan }: { plan?: WorkoutPlan | null }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block"><span className="label">Nome da ficha *</span><input name="name" required maxLength={80} defaultValue={plan?.name || ""} className="input" placeholder="Janeiro 2027 — Hipertrofia" /></label>
      <label className="block"><span className="label">Foco</span>
        <select name="focus" defaultValue={plan?.focus || "hipertrofia"} className="input">{FOCUS_OPTIONS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}</select>
      </label>
      <label className="block"><span className="label">Quantidade de treinos</span>
        <select name="workouts" defaultValue={String(plan ? planWorkouts(plan) : 3)} className="input">{Array.from({ length: MAX_WORKOUTS }, (_, i) => i + 1).map(n => <option key={n} value={n}>{optionLabel(n)}</option>)}</select>
      </label>
      <label className="block sm:col-span-2"><span className="label">Treino à distância</span>
        <select name="remote" defaultValue={plan?.remote === true ? "true" : plan?.remote === false ? "false" : ""} className="input">
          <option value="">Seguir o cadastro do aluno</option><option value="true">À distância: o aluno inicia e registra séries, cargas e repetições no app dele</option><option value="false">Presencial: você conduz o treino</option>
        </select>
      </label>
      <label className="block"><span className="label">Ordem</span><input name="sort_order" type="number" min={0} defaultValue={plan?.sort_order ?? 0} className="input" /></label>
      <p className="-mt-2 text-[11px] text-neutral-500 sm:col-span-2">Você lança cada treino uma vez e eles se repetem em sequência: A, B, C e volta para o A. Se o aluno faltar, continua de onde parou.</p>
      <label className="block sm:col-span-2"><span className="label">Total de aulas até trocar a ficha (opcional)</span><input name="total_sessions" type="number" min={2} max={1000} defaultValue={plan?.total_sessions ?? ""} className="input" placeholder="Ex.: 12" /><span className="mt-1 block text-xs text-neutral-500">Soma todos os treinos feitos nesta ficha. Você recebe um alerta no app quando o aluno fizer o penúltimo. Deixe em branco para não ser avisado.</span></label>
      <label className="block sm:col-span-2"><span className="label">Orientações gerais (o aluno vê)</span><textarea name="notes" defaultValue={plan?.notes || ""} className="input" placeholder="Aquecimento de 10 min na esteira; cadência 2-0-2..." /></label>
    </div>
  );
}
