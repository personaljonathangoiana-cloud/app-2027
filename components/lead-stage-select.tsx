"use client";
import { STAGES } from "@/lib/marketing";

/** Troca a etapa do lead e salva na hora. */
export default function LeadStageSelect({ action, stage }: { action: (fd: FormData) => void | Promise<void>; stage: string }) {
  return (
    <form action={action}>
      <select name="stage" defaultValue={stage} aria-label="Etapa do lead" className="input !w-auto !py-1.5 !text-xs" onChange={e => e.currentTarget.form?.requestSubmit()}>
        {STAGES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
      </select>
    </form>
  );
}
