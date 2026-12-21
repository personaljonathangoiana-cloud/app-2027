"use client";
import { useState, useTransition } from "react";
import { Check, Copy, QrCode } from "lucide-react";
import { notifyPixPaid } from "@/app/aluno/actions";

/** Cartão "Renovar pacote": Pix copia e cola com o valor combinado. */
export default function RenewPackage({ code, amountLabel, classes, left }: { code: string; amountLabel: string; classes: number | null; left: number }) {
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();
  async function copy() {
    try { await navigator.clipboard.writeText(code); }
    catch { const t = document.createElement("textarea"); t.value = code; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch { /* ignore */ } t.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 2500);
  }
  return (
    <section className="rounded-2xl border border-gold/35 bg-gradient-to-br from-[#1a150b] to-[#0c0c0c] p-4">
      <p className="flex items-center gap-2 text-[15px] font-semibold"><QrCode size={20} className="text-gold" /> Renovar pacote</p>
      <p className="mt-1 text-sm text-neutral-300">{left > 0 ? `Restam ${left} ${left === 1 ? "aula" : "aulas"}. ` : "Seu pacote acabou. "}Pague por Pix para continuar treinando.</p>
      <p className="mt-2 font-display text-2xl font-bold">{amountLabel}{classes ? <span className="ml-2 text-sm font-normal text-neutral-400">· {classes} aulas</span> : null}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => void copy()} className="btn-gold btn-sm flex-1">{copied ? <><Check size={16} /> Copiado!</> : <><Copy size={16} /> Copiar Pix copia e cola</>}</button>
      </div>
      <p className="mt-2 text-[11px] text-neutral-500">Abra o app do seu banco, escolha Pix → “Pix copia e cola” e cole.</p>
      <button type="button" disabled={sent || pending} onClick={() => start(async () => { await notifyPixPaid(amountLabel); setSent(true); })}
        className="btn-outline btn-sm mt-3 w-full">{sent ? "Seu personal foi avisado ✅" : pending ? "Enviando…" : "Já paguei, avisar meu personal"}</button>
    </section>
  );
}
