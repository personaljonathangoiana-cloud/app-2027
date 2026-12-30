"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, X } from "lucide-react";

export type PopupAlert = { id: string; title: string; body: string | null; url: string | null };

/** Pop-up do personal para alertas importantes (ex.: renovação de pacote). Cada alerta aparece uma única vez. */
export default function AlertPopup({ items }: { items: PopupAlert[] }) {
  const [pending, setPending] = useState<PopupAlert[]>([]);
  useEffect(() => {
    try { setPending(items.filter(a => !localStorage.getItem(`jg_alert_${a.id}`))); } catch { setPending(items); }
  }, [items]);
  if (!pending.length) return null;
  const close = () => { try { pending.forEach(a => localStorage.setItem(`jg_alert_${a.id}`, "1")); } catch { /* sem storage */ } setPending([]); };
  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-3xl border border-gold/50 bg-[#12100a] p-5">
        <div className="flex items-center justify-between"><p className="flex items-center gap-2 font-display text-xl font-bold"><BellRing className="text-gold" size={22} /> Renovação de pacote</p><button type="button" aria-label="Fechar" onClick={close} className="tap relative p-1 text-neutral-400"><X size={20} /></button></div>
        <ul className="mt-3 space-y-2">
          {pending.map(a => (
            <li key={a.id} className="rounded-xl border border-white/10 bg-white/[.04] px-3 py-2.5">
              <p className="font-semibold">{a.title}</p>
              {a.body && <p className="text-sm text-neutral-300">{a.body}</p>}
              {a.url && <Link href={a.url} onClick={close} className="mt-1 inline-block text-sm text-gold-soft underline">Abrir ficha do aluno</Link>}
            </li>
          ))}
        </ul>
        <button type="button" onClick={close} className="btn-gold mt-4 w-full">Entendi</button>
      </div>
    </div>
  );
}
