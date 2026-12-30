"use client";
import { useEffect, useState } from "react";
import { Cake, X } from "lucide-react";
import type { Bday } from "@/lib/birthdays";
import { whenLabel } from "@/lib/birthdays";

const two = (n: number) => String(n).padStart(2, "0");

/** Pop-up do personal: avisa 1 semana antes, 1 dia antes e no dia do aniversário de cada aluno (uma vez por aviso). */
export default function BirthdayPopup({ items, year }: { items: Bday[]; year: number }) {
  const [pending, setPending] = useState<Bday[]>([]);
  const keyOf = (b: Bday) => `jg_bday_${b.id}_${year}_${b.daysUntil}`;
  useEffect(() => {
    try { setPending(items.filter(b => !localStorage.getItem(keyOf(b)))); } catch { setPending(items); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, year]);
  if (!pending.length) return null;
  const close = () => { try { pending.forEach(b => localStorage.setItem(keyOf(b), "1")); } catch { /* sem storage */ } setPending([]); };
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-3xl border border-gold/50 bg-[#12100a] p-5">
        <div className="flex items-center justify-between"><p className="flex items-center gap-2 font-display text-xl font-bold"><Cake className="text-gold" size={22} /> Aniversários</p><button type="button" aria-label="Fechar" onClick={close} className="tap relative p-1 text-neutral-400"><X size={20} /></button></div>
        <ul className="mt-3 space-y-2">
          {pending.map(b => (
            <li key={b.id + b.daysUntil} className="rounded-xl border border-white/10 bg-white/[.04] px-3 py-2.5">
              <p className="font-semibold">{b.name}</p>
              <p className="text-sm text-gold-soft">{b.daysUntil === 0 ? "Faz aniversário hoje" : `Faz aniversário ${whenLabel(b.daysUntil)}`} · {two(b.day)}/{two(b.month)}{b.turning ? ` · ${b.turning} anos` : ""}</p>
            </li>
          ))}
        </ul>
        {pending.some(b => b.daysUntil === 0) && <p className="mt-3 text-[11px] text-neutral-400">A mensagem de parabéns é enviada ao aluno às 09:00.</p>}
        <button type="button" onClick={close} className="btn-gold mt-4 w-full">Entendi</button>
      </div>
    </div>
  );
}
