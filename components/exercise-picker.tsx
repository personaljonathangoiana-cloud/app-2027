"use client";
import { useMemo, useState } from "react";
import { X } from "lucide-react";
import MuscleMap from "@/components/muscle-map";
import { muscleLabel } from "@/lib/muscles";

export type PickerExercise = {
  id: string; name: string; category: string | null;
  primary_muscles: string[] | null; secondary_muscles: string[] | null; stabilizer_muscles: string[] | null;
};

/** Escolha do exercício da ficha: clique nos músculos do boneco para filtrar a biblioteca (como no cadastro de exercícios). */
export default function ExercisePicker({ exercises }: { exercises: PickerExercise[] }) {
  const [sel, setSel] = useState<string[]>([]);
  const toggle = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));

  const { primaryList, secondaryList, byCat } = useMemo(() => {
    const hasP = (e: PickerExercise) => (e.primary_muscles || []).some(m => sel.includes(m));
    const hasS = (e: PickerExercise) => (e.secondary_muscles || []).some(m => sel.includes(m));
    const primaryList = sel.length ? exercises.filter(hasP) : [];
    const secondaryList = sel.length ? exercises.filter(e => !hasP(e) && hasS(e)) : [];
    const byCat = new Map<string, PickerExercise[]>();
    if (!sel.length) for (const e of exercises) { const k = e.category || "Outros"; byCat.set(k, [...(byCat.get(k) || []), e]); }
    return { primaryList, secondaryList, byCat };
  }, [exercises, sel]);

  const total = primaryList.length + secondaryList.length;

  return (
    <div className="space-y-3">
      <div>
        <span className="label">Escolher pelo boneco (opcional)</span>
        <p className="mb-2 text-xs text-neutral-400">Clique nos músculos que você quer trabalhar e a lista abaixo mostra só os exercícios da biblioteca que usam esses músculos.</p>
        <div className="rounded-2xl border border-neutral-800 bg-black/30 p-3">
          <MuscleMap primary={sel} onMuscleClick={toggle} showLegend={false} className="mx-auto max-w-[480px]" />
        </div>
        {sel.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {sel.map(id => (
              <button key={id} type="button" onClick={() => toggle(id)}
                className="inline-flex items-center gap-1 rounded-full border border-orange-500/50 bg-orange-950/40 px-2.5 py-1 text-xs font-semibold text-orange-100">
                {muscleLabel(id)} <X size={12} />
              </button>
            ))}
            <button type="button" onClick={() => setSel([])} className="text-xs text-gold-soft underline">Limpar seleção</button>
          </div>
        )}
      </div>

      <label className="block">
        <span className="label">Exercício{sel.length > 0 ? ` (${total} encontrado${total === 1 ? "" : "s"})` : ""}</span>
        <select key={sel.join(",")} name="exercise_id" required defaultValue="" className="input">
          <option value="" disabled>{sel.length && total === 0 ? "Nenhum exercício usa esses músculos" : "Escolha o exercício"}</option>
          {sel.length === 0 && [...byCat.entries()].map(([cat, list]) => (
            <optgroup key={cat} label={cat}>{list.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>
          ))}
          {primaryList.length > 0 && (
            <optgroup label="Músculo principal">{primaryList.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>
          )}
          {secondaryList.length > 0 && (
            <optgroup label="Trabalha também (secundário)">{secondaryList.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>
          )}
        </select>
      </label>
    </div>
  );
}
