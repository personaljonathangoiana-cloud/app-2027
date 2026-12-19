"use client";
import { useState } from "react";
import { SubmitButton } from "@/components/confirm-button";
import { DRE_CATEGORIES, INVESTMENT_DEFAULT } from "@/lib/dre";

type E = { id?: string; description?: string; amount?: number; spent_on?: string; category?: string; is_investment?: boolean; notes?: string | null };

export default function ExpenseForm({ action, mes, today, initial, submitLabel = "Lançar despesa" }: { action: (fd: FormData) => void | Promise<void>; mes: string; today: string; initial?: E; submitLabel?: string }) {
  const [cat, setCat] = useState(initial?.category || "Outros");
  const [inv, setInv] = useState(initial?.is_investment ?? false);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="mes" value={mes} />
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      <label className="block sm:col-span-2"><span className="label">Descrição *</span><input name="description" required maxLength={120} defaultValue={initial?.description} className="input" placeholder="Ex.: Camisetas de treino" /></label>
      <label className="block"><span className="label">Valor (R$) *</span><input name="amount" required inputMode="decimal" defaultValue={initial?.amount !== undefined ? String(initial.amount).replace(".", ",") : ""} className="input" placeholder="0,00" /></label>
      <label className="block"><span className="label">Data *</span><input name="spent_on" type="date" required defaultValue={initial?.spent_on || today} className="input" /></label>
      <label className="block"><span className="label">Categoria</span>
        <select name="category" value={cat} onChange={e => { setCat(e.target.value); setInv(INVESTMENT_DEFAULT.has(e.target.value)); }} className="input">{DRE_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
      <label className="flex items-end gap-2 pb-3 text-sm"><input type="checkbox" name="is_investment" checked={inv} onChange={e => setInv(e.target.checked)} /> É investimento (conta à parte do resultado)</label>
      <label className="block sm:col-span-2"><span className="label">Observação</span><input name="notes" maxLength={300} defaultValue={initial?.notes || ""} className="input" /></label>
      <div className="sm:col-span-2"><SubmitButton>{submitLabel}</SubmitButton></div>
    </form>
  );
}
