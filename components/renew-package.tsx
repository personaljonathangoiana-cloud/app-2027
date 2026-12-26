"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, QrCode, X } from "lucide-react";
import { startRenewalPayment } from "@/app/aluno/actions";
import PixPanel from "@/components/pix-panel";
import ClassReportButton from "@/components/class-report";
import type { ClassReport } from "@/lib/class-report";

type Mp = { refId: string; qr: string; qrB64: string | null };

/** Cartão "Renovar pacote": Pix automático (Mercado Pago, com baixa sozinha) ou, se indisponível, o Pix copia e cola do personal. */
export default function RenewPackage({ code, amountLabel, classes, qrUrl, auto, mp, report }: { code: string; amountLabel: string; classes: number | null; qrUrl: string | null; auto: boolean; mp: Mp | null; left?: number; report?: ClassReport | null }) {
  const router = useRouter();
  const [pending, start] = useTransition(), [err, setErr] = useState(""), [pix, setPix] = useState<Mp | null>(mp);
  function go() { start(async () => { setErr(""); const r = await startRenewalPayment().catch(() => ({ ok: false, pix: undefined })); if (r.ok && r.pix) setPix(r.pix); else setErr("Não foi possível gerar o Pix agora. Use o Pix copia e cola abaixo."); }); }
  const fallback = !auto || !!err;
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
      {auto && !pix && (
        <div className="mt-3">
          <button type="button" disabled={pending} className="btn-gold jg-shine w-full" onClick={go}><QrCode size={16} /> {pending ? "Gerando o Pix…" : "Renovar pacote novamente"}</button>
          {err && <p className="mt-2 text-xs text-red-300">{err}</p>}
        </div>
      )}
      {auto && pix && <div className="mt-3"><PixPanel refId={pix.refId} qr={pix.qr} qrB64={pix.qrB64} amountLabel={amountLabel} onPaid={() => { router.replace("/aluno/inicio?pago=1"); router.refresh(); }} /></div>}
      {fallback && code && <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => void copy()} className="btn-gold btn-sm flex-1">{copied ? <><Check size={16} /> Copiado!</> : <><Copy size={16} /> Copiar Pix copia e cola</>}</button>
      </div>}
      {fallback && code && qrUrl && <button type="button" onClick={() => setQrOpen(true)} className="btn-outline btn-sm mt-2 w-full"><QrCode size={16} /> Gerar QR code</button>}
      {fallback && code && <p className="mt-2 text-[11px] text-neutral-500">Abra o app do seu banco, escolha Pix → “Pix copia e cola” e cole.</p>}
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
