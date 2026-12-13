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
      <label className="block sm:col-span-2"><span className="label">Orientações gerais (o aluno vê)</span><textarea name="notes" defaultValue={plan?.notes || ""} className="input" placeholder="Aquecimento de 10 min na esteira; cadência 2-0-2..." /></label>
    </div>
  );
}
