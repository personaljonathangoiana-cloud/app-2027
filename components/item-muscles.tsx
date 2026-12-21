"use client";
import { useState } from "react";
import { PersonStanding } from "lucide-react";
import MuscleMap from "@/components/muscle-map";
import { SubmitButton } from "@/components/confirm-button";
import { MUSCLE_COLORS } from "@/lib/muscle-colors";
import { muscleLabel, ROLE_LABELS, type MuscleRole } from "@/lib/muscles";

const CYCLE: (MuscleRole | null)[] = [null, "primary", "secondary", "stabilizer"];
const ROLES: MuscleRole[] = ["primary", "secondary", "stabilizer"];

/** Musculatura do exercício dentro da ficha: vem da biblioteca; ao tocar abre o boneco para ajustar (1º vermelho, 2º laranja, 3º azul). */
export default function ItemMuscles({ action, resetAction, overridden, primary, secondary, stabilizer }: {
  action: (fd: FormData) => Promise<void>; resetAction: () => Promise<void>; overridden: boolean; primary: string[]; secondary: string[]; stabilizer: string[];
}) {
  const init: Record<string, MuscleRole> = {};
  primary.forEach(m => (init[m] = "primary"));
  secondary.forEach(m => (init[m] ??= "secondary"));
  stabilizer.forEach(m => (init[m] ??= "stabilizer"));
  const [open, setOpen] = useState(false);
  const [roles, setRoles] = useState<Record<string, MuscleRole>>(init);
  const byRole = (r: MuscleRole) => Object.keys(roles).filter(id => roles[id] === r);
  const cycle = (id: string) => setRoles(prev => {
    const next = { ...prev };
    const to = CYCLE[(CYCLE.indexOf(prev[id] ?? null) + 1) % CYCLE.length];
    if (to) next[id] = to; else delete next[id];
    return next;
  });
  const total = Object.keys(roles).length;

  return (
    <div className="mb-3">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="btn-ghost btn-sm">
        <PersonStanding size={14} /> {open ? "Fechar musculatura" : "Musculatura"}{!open && total > 0 ? ` (${total})` : ""}
      </button>
      {overridden && <span className="ml-2 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gold-light">Ajustada nesta ficha</span>}
      {!open && total > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {Object.keys(roles).map(id => {
            const r = roles[id] as MuscleRole;
            return <span key={id} className="rounded-full border px-2 py-0.5 text-[11px] font-semibold text-white" style={{ borderColor: MUSCLE_COLORS[r], background: MUSCLE_COLORS[r] + "33" }}>{muscleLabel(id)}</span>;
          })}
        </div>
      )}
      {open && (
        <form action={action} className="mt-3 space-y-3 rounded-2xl border border-neutral-800 bg-black/30 p-3">
          <p className="text-xs text-neutral-400">Padrão: os músculos vêm da biblioteca de exercícios. Toque no boneco: <b style={{ color: MUSCLE_COLORS.primary }}>1º vermelho (principal)</b>, <b style={{ color: MUSCLE_COLORS.secondary }}>2º laranja (secundário)</b>, <b style={{ color: MUSCLE_COLORS.stabilizer }}>3º azul (estabilizador)</b>, 4º tira.</p>
          <MuscleMap primary={byRole("primary")} secondary={byRole("secondary")} stabilizer={byRole("stabilizer")} onMuscleClick={cycle} solidColors={MUSCLE_COLORS} className="mx-auto max-w-[480px]" />
          {ROLES.map(r => byRole(r).map(id => <input key={r + id} type="hidden" name={r} value={id} />))}
          {total > 0 && (
            <div className="space-y-0.5 text-xs text-neutral-300">
              {ROLES.filter(r => byRole(r).length).map(r => <p key={r}><b style={{ color: MUSCLE_COLORS[r] }}>{ROLE_LABELS[r]}:</b> {byRole(r).map(muscleLabel).join(", ")}</p>)}
            </div>
          )}
          <p className="text-xs text-neutral-500">Ao salvar, a mudança vale só para este exercício nesta ficha. A biblioteca e as outras fichas não mudam.</p>
          <div className="flex flex-wrap justify-end gap-2">
            {overridden && <button type="submit" formAction={resetAction} formNoValidate className="btn-ghost btn-sm">Voltar ao padrão da biblioteca</button>}
            <SubmitButton className="btn-gold btn-sm" pendingText="Salvando...">Salvar nesta ficha</SubmitButton>
          </div>
        </form>
      )}
    </div>
  );
}
