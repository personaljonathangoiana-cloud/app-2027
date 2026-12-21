"use client";
import { useState, useTransition } from "react";
import { UtensilsCrossed, ExternalLink } from "lucide-react";
import { showInterest } from "@/app/aluno/nutricao/actions";

export type PartnerData = { title: string; subtitle: string | null; description: string | null; partnerName: string | null; status: "em_breve" | "aberto"; ctaLabel: string | null; ctaUrl: string | null; interested: boolean; store?: boolean };

export default function PartnerCard({ d }: { d: PartnerData }) {
  const [done, setDone] = useState(d.interested);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const open = d.status === "aberto" && (d.ctaUrl || d.store);
  return (
    <section className="rounded-2xl border border-gold/40 bg-gradient-to-br from-[#1c1608] to-[#0b0b0b] p-5">
      <div className="flex items-start gap-3">
        <UtensilsCrossed size={28} className="mt-0.5 shrink-0 text-gold" strokeWidth={1.6} />
        <div className="min-w-0 flex-1">
          <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold-light">{open ? "Disponível" : "Em breve"}</span>
          <h2 className="mt-1.5 font-display text-xl font-bold leading-tight">{d.title}</h2>
          {d.subtitle && <p className="text-sm text-gold-light">{d.subtitle}</p>}
          {d.description && <p className="mt-2 whitespace-pre-line text-sm text-neutral-300">{d.description}</p>}
          {d.partnerName && <p className="mt-2 text-[11px] text-neutral-500">Em parceria com {d.partnerName}</p>}
        </div>
      </div>
      {d.store ? null : open ? (
        <a href={d.ctaUrl!} target="_blank" rel="noreferrer" className="btn-gold mt-4 w-full"><ExternalLink size={16} /> {d.ctaLabel || "Quero meu pack"}</a>
      ) : (
        <button type="button" disabled={done || pending} className="btn-gold mt-4 w-full"
          onClick={() => start(async () => { const r = await showInterest().catch(() => ({ ok: false })); if (r.ok) { setDone(true); setErr(""); } else setErr("Não foi possível enviar agora. Tente de novo."); })}>
          {done ? "Interesse registrado ✅ Avisaremos você" : pending ? "Enviando…" : "Tenho interesse"}
        </button>
      )}
      {err && <p className="mt-2 text-xs text-rose-300">{err}</p>}
    </section>
  );
}
