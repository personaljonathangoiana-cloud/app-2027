"use client";
import { MessageCircle, Users } from "lucide-react";
import CopyButton from "@/components/copy-button";

/** Cartão "Indique um amigo": link pessoal do aluno, para copiar ou enviar pelo WhatsApp. */
export default function ReferralCard({ link, brand, benefit, count }: { link: string; brand: string; benefit: string | null; count: number }) {
  const msg = `Oi! Estou treinando na ${brand} e estou amando. Faça uma aula experimental pelo meu convite: ${link}`;
  return (
    <section className="card card-glow p-5">
      <p className="flex items-center gap-2 font-display text-lg font-bold"><Users size={18} className="text-gold" /> Indique um amigo</p>
      <p className="mt-1 text-sm text-neutral-300">
        Envie seu link. Quando seu amigo fizer a primeira aula, {benefit ? <>você ganha: <b className="text-gold-light">{benefit}</b>.</> : <>seu personal vai te agradecer com um benefício.</>}
      </p>
      <div className="mt-3 truncate rounded-xl border border-gold/25 bg-black/40 px-3 py-2 text-xs text-neutral-300">{link}</div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <CopyButton text={link} label="Copiar link" className="btn-outline justify-center" />
        <a className="btn-gold justify-center" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(msg)}`}><MessageCircle size={16} /> WhatsApp</a>
      </div>
      {count > 0 && <p className="mt-3 text-xs text-neutral-400">Você já indicou {count} {count === 1 ? "amigo" : "amigos"}. Obrigado! 🙌</p>}
    </section>
  );
}
