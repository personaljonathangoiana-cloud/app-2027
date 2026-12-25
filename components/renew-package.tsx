"use client";
import { useState, useTransition } from "react";
import { Check, Copy, CreditCard, QrCode, X } from "lucide-react";
import { startRenewalPayment } from "@/app/aluno/actions";
import ClassReportButton from "@/components/class-report";
import type { ClassReport } from "@/lib/class-report";

/** Cartão "Renovar pacote": Pix copia e cola com o valor combinado. */
export default function RenewPackage({ code, amountLabel, classes, qrUrl, ip, amount, cardOptions, report }: { code: string; amountLabel: string; classes: number | null; qrUrl: string | null; ip: boolean; amount: number; cardOptions: { n: number; pct: number }[]; left?: number; report?: ClassReport | null }) {
  const [pending, start] = useTransition(), [err, setErr] = useState(""), [busy, setBusy] = useState("");
  function go(m: "pix" | "cartao") { setBusy(m); start(async () => { setErr(""); const r = await startRenewalPayment(m, m === "cartao" ? inst : 1).catch(() => ({ ok: false, url: null as string | null })); if (r.ok && r.url) window.location.href = r.url; else setErr("Não foi possível abrir o pagamento agora. Use o Pix copia e cola abaixo."); }); }
  const [inst, setInst] = useState(1);
  const opt = cardOptions.find(o => o.n === inst) || cardOptions[0] || { n: 1, pct: 0 };
  const cardTotal = opt.pct > 0 ? Math.round(amount / (1 - opt.pct / 100) * 100) / 100 : amount;
  const cardLabel = `Renovar pacote novamente no cartão${opt.n > 1 ? ` em ${opt.n}x` : ""} · ${cardTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`;
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(code); }
    catch { const t = document.createElement("textarea"); t.value = code; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch { /* ignore */ } t.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 2500);
  }
  return (
    <section className="rounded-2xl border border-gold/35 bg-gradient-to-br from-[#1a150b] to-[#0c0c0c] p-4">
      <p className="flex items-center gap-2 text-[15px] font-semibold"><QrCode size={20} className="text-gold" /> Renovar pacote</p>
      <p className="mt-2 font-display text-2xl font-bold">{amountLabel}{classes ? <span className="ml-2 text-sm font-normal text-neutral-400">· {classes} aulas</span> : null}</p>
      {report && <div className="mt-3"><ClassReportButton report={report} /></div>}
      {ip && (
        <div className="mt-3 space-y-2">
          <button type="button" disabled={pending} className="btn-gold jg-shine w-full" onClick={() => go("pix")}><QrCode size={16} /> {pending && busy === "pix" ? "Abrindo o pagamento…" : `Renovar pacote novamente no Pix · ${amountLabel}`}</button>
          {cardOptions.length > 1 && (
            <select value={inst} onChange={e => setInst(Number(e.target.value))} aria-label="Parcelas no cartão" className="input w-full">
              {cardOptions.map(o => <option key={o.n} value={o.n}>{o.n === 1 ? "Cartão à vista (1x)" : `Cartão em ${o.n}x`}</option>)}
            </select>
          )}
          {cardOptions.length > 0 && <button type="button" disabled={pending} className="btn-outline w-full" onClick={() => go("cartao")}><CreditCard size={16} /> {pending && busy === "cartao" ? "Abrindo o pagamento…" : cardLabel}</button>}
          {err && <p className="text-xs text-red-300">{err}</p>}
        </div>
      )}
      {code && <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => void copy()} className={`${ip ? "btn-outline" : "btn-gold"} btn-sm flex-1`}>{copied ? <><Check size={16} /> Copiado!</> : <><Copy size={16} /> Copiar Pix copia e cola</>}</button>
      </div>}
      {code && qrUrl && <button type="button" onClick={() => setQrOpen(true)} className="btn-outline btn-sm mt-2 w-full"><QrCode size={16} /> Gerar QR code</button>}
      {code && !ip && <p className="mt-2 text-[11px] text-neutral-500">Abra o app do seu banco, escolha Pix → “Pix copia e cola” e cole.</p>}
      {qrOpen && qrUrl && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/85 p-4" onClick={() => setQrOpen(false)} role="dialog" aria-modal="true">
          <div className="w-full max-w-xs rounded-2xl bg-white p-4 text-center text-black" onClick={e => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">QR code Pix · {amountLabel}</p><button type="button" aria-label="Fechar" onClick={() => setQrOpen(false)}><X size={18} /></button></div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrUrl} alt="QR code do Pix" className="mx-auto w-full rounded-lg" />
            <p className="mt-2 text-[11px] text-neutral-600">Abra o app do seu banco e escaneie o QR code. Se o QR não trouxer o valor, digite {amountLabel}.</p>
          </div>
        </div>
      )}
    </section>
  );
}
