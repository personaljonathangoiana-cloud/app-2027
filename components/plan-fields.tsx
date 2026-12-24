import { FOCUS_OPTIONS, WEEKDAYS } from "@/lib/format";
import type { WorkoutPlan } from "@/lib/types";

export default function PlanFields({ plan }: { plan?: WorkoutPlan | null }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block"><span className="label">Nome da ficha *</span><input name="name" required maxLength={80} defaultValue={plan?.name || ""} className="input" placeholder="Treino A — Peito e tríceps" /></label>
      <label className="block"><span className="label">Foco</span>
        <select name="focus" defaultValue={plan?.focus || "hipertrofia"} className="input">{FOCUS_OPTIONS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}</select>
      </label>
      <label className="block"><span className="label">Dias sugeridos</span>
        <input name="weekday" list="weekdays" defaultValue={plan?.weekday || ""} className="input" placeholder="Segunda e quinta" />
        <datalist id="weekdays">{WEEKDAYS.map(d => <option key={d} value={d} />)}</datalist>
      </label>
      <label className="block"><span className="label">Ordem</span><input name="sort_order" type="number" min={0} defaultValue={plan?.sort_order ?? 0} className="input" /></label>
      <label className="block"><span className="label">Semanas do ciclo</span>
        <select name="weeks" defaultValue={String(plan?.weeks ?? 4)} className="input">{[1, 2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n === 1 ? "1 (sem divisão por semana)" : `${n} semanas`}</option>)}</select>
      </label>
      <label className="block"><span className="label">Início do ciclo</span><input name="starts_on" type="date" defaultValue={plan?.starts_on || ""} className="input" /></label>
      <p className="-mt-2 text-[11px] text-neutral-500 sm:col-span-2">A ficha vale igual para o ciclo todo. Depois, em cada semana você pode personalizar só o que muda. Sem data de início, conta a partir da criação da ficha.</p>
      <label className="block sm:col-span-2"><span className="label">Quantos treinos esta ficha tem? (opcional)</span><input name="total_sessions" type="number" min={2} max={1000} defaultValue={plan?.total_sessions ?? ""} className="input" placeholder="Ex.: 12" /><span className="mt-1 block text-xs text-neutral-500">Você recebe um alerta no app quando o aluno fizer o penúltimo treino desta ficha. Deixe em branco para não ser avisado.</span></label>
      <label className="block sm:col-span-2"><span className="label">Orientações gerais (o aluno vê)</span><textarea name="notes" defaultValue={plan?.notes || ""} className="input" placeholder="Aquecimento de 10 min na esteira; cadência 2-0-2..." /></label>
    </div>
  );
}
