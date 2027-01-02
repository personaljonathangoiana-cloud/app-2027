"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { checkPix, informPixPaid } from "@/app/pix/actions";

/** Tela do Pix: QR code + copia e cola. Confere sozinha, a cada poucos segundos, se o pagamento já caiu. */
export default function PixPanel({ refId, qr, qrB64, amountLabel, onPaid }: { refId: string; qr: string; qrB64: string | null; amountLabel: string; onPaid: () => void }) {
  const [copied, setCopied] = useState(false), [paid, setPaid] = useState(false), [told, setTold] = useState(false), [telling, setTelling] = useState(false);
  async function tell() {
    if (telling || told) return;
    setTelling(true);
    const r = await informPixPaid(refId).catch(() => ({ ok: false }));
    setTelling(false);
    if (r.ok) setTold(true);
  }
  const busy = useRef(false), done = useRef(false);
  useEffect(() => {
    const t = setInterval(async () => {
      if (busy.current || done.current) return;
      busy.current = true;
      try { const r = await checkPix(refId); if (r.paid && !done.current) { done.current = true; setPaid(true); onPaid(); } } catch { /* tenta de novo */ }
      busy.current = false;
    }, 4000);
    return () => clearInterval(t);
  }, [refId, onPaid]);
  async function copy() {
    try { await navigator.clipboard.writeText(qr); }
    catch { const t = document.createElement("textarea"); t.value = qr; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch { /* ignore */ } t.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 2500);
  }
  const isLink = /^https:\/\//i.test(qr);
  if (isLink) return (
    <div className="rounded-2xl border border-gold/35 bg-gradient-to-br from-[#1a150b] to-[#0c0c0c] p-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-[.2em] text-gold-soft">Pague com Pix</p>
      <p className="gold-text mt-1 font-display text-3xl font-light">{amountLabel}</p>
      <a href={qr} className="btn-gold jg-shine mt-3 flex w-full items-center justify-center">Pagar agora com Pix</a>
      <p className="mt-3 text-xs text-neutral-400">{paid ? "Pagamento confirmado!" : "Vai abrir a página de pagamento, com o QR code e o Pix copia e cola. Depois de pagar, volte para cá."}</p>
      {!paid && <p className="mt-2 flex items-center justify-center gap-2 text-xs text-gold-soft"><span className="h-2 w-2 animate-pulse rounded-full bg-gold" /> Aguardando o pagamento…</p>}
    </div>
  );
  return (
    <div className="rounded-2xl border border-gold/35 bg-gradient-to-br from-[#1a150b] to-[#0c0c0c] p-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-[.2em] text-gold-soft">Pague com Pix</p>
      <p className="gold-text mt-1 font-display text-3xl font-light">{amountLabel}</p>
      {qrB64 && (
        <div className="mx-auto mt-3 w-fit rounded-xl bg-white p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/png;base64,${qrB64}`} alt="QR code do Pix" width={200} height={200} className="h-[200px] w-[200px]" />
        </div>
      )}
      <button type="button" onClick={() => void copy()} className="btn-gold jg-shine mt-3 w-full">{copied ? <><Check size={16} /> Copiado!</> : <><Copy size={16} /> Copiar Pix copia e cola</>}</button>
      <p className="mt-3 text-xs text-neutral-400">{paid ? "Pagamento confirmado!" : "Abra o app do seu banco, escolha Pix, cole o código copiado e pague. Depois toque em “Já paguei” para eu conferir."}</p>
      {!paid && <button type="button" onClick={() => void tell()} disabled={told || telling} className="btn-outline mt-3 w-full justify-center">{told ? <><Check size={16} /> Avisei, já vou conferir</> : telling ? "Avisando…" : "Já paguei"}</button>}
      {!paid && told && <p className="mt-2 flex items-center justify-center gap-2 text-xs text-gold-soft"><span className="h-2 w-2 animate-pulse rounded-full bg-gold" /> Esta tela atualiza assim que eu confirmar.</p>}
    </div>
  );
}
