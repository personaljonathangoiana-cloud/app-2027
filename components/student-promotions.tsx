"use client";
import { useState, useTransition } from "react";
import { Gift } from "lucide-react";
import { claimPromotion } from "@/app/aluno/actions";

type Item = { id: string; title: string; description: string | null; benefit: string; until: string | null; claimed: boolean };

/** Promoções vigentes na tela inicial do aluno. */
export default function StudentPromotions({ items }: { items: Item[] }) {
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <section className="space-y-3">
      <h2 className="font-display text-lg font-bold">Promoções para você</h2>
      {items.map(p => {
        const sent = p.claimed || done[p.id];
        return (
          <div key={p.id} className="rounded-2xl border border-gold/35 bg-gradient-to-br from-[#1a150b] to-[#0c0c0c] p-4">
            <div className="flex items-start gap-3">
              <Gift size={26} className="mt-0.5 shrink-0 text-gold" strokeWidth={1.6} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{p.title}</p>
                <span className="mt-1 inline-block rounded-full bg-gold/15 px-3 py-0.5 text-sm font-semibold text-gold-light">{p.benefit}</span>
                {p.description && <p className="mt-2 whitespace-pre-line text-sm text-neutral-300">{p.description}</p>}
                <p className="mt-2 text-[11px] text-neutral-500">{p.until ? `Válida até ${p.until.split("-").reverse().join("/")}` : "Por tempo limitado"}</p>
              </div>
            </div>
            <button type="button" disabled={sent || pending} className="btn-gold btn-sm mt-3 w-full"
              onClick={() => start(async () => { const r = await claimPromotion(p.id).catch(() => ({ ok: false })); if (r.ok) { setDone(d => ({ ...d, [p.id]: true })); setError(""); } else setError("Não foi possível enviar agora. Tente de novo."); })}>
              {sent ? "Seu personal foi avisado ✅" : pending ? "Enviando…" : "Quero aproveitar"}
            </button>
          </div>
        );
      })}
      {error && <p className="text-xs text-rose-300">{error}</p>}
    </section>
  );
}
