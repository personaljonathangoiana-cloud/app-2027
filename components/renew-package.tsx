"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, QrCode, X } from "lucide-react";
import { startPaymentPix, startRenewalPayment } from "@/app/aluno/actions";
import PixPanel from "@/components/pix-panel";
import ClassReportButton from "@/components/class-report";
import type { ClassReport } from "@/lib/class-report";

type Mp = { refId: string; qr: string; qrB64: string | null };

/** Cartão "Renovar pacote": Pix automático (Mercado Pago, com baixa sozinha) ou, se indisponível, o Pix copia e cola do personal. */
export default function RenewPackage({ code, amountLabel, classes, qrUrl, auto, mp, report, title = "Renovar pacote", sub, payId }: { code: string; amountLabel: string; classes: number | null; qrUrl: string | null; auto: boolean; mp: Mp | null; left?: number; report?: ClassReport | null; title?: string; sub?: string; payId?: string }) {
  const router = useRouter();
  const [pendingRaw, start] = useTransition(), [gone, setGone] = useState(false), [slow, setSlow] = useState(false), runId = useRef(0), [err, setErr] = useState(""), [pix, setPix] = useState<Mp | null>(mp), [view, setView] = useState<"pix" | "qr">("pix");
  const pending = pendingRaw && !gone;
  useEffect(() => { if (!pending) { setSlow(false); return; } const t = setTimeout(() => setSlow(true), 10000); return () => clearTimeout(t); }, [pending]);
  const [copied, setCopied] = useState(false), [qrOpen, setQrOpen] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(code); }
    catch { const t = document.createElement("textarea"); t.value = code; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch { /* ignore */ } t.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 2500);
  }
  function go(v: "pix" | "qr") {
    setView(v);
    if (pix) return;
    const me = ++runId.current; setGone(false);
    start(async () => {
      setErr("");
      const r = await (payId ? startPaymentPix(payId) : startRenewalPayment()).catch(() => ({ ok: false, pix: undefined }));
      if (me !== runId.current) return; // cancelado: ignora a resposta
      if (r.ok && r.pix) setPix(r.pix); else setErr("Não foi possível gerar o Pix agora. Use o Pix copia e cola ou o QR code do personal.");
    });
  }
  const fallback = !auto || !!err;
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-gold/35 bg-[#1a150b] p-3 pl-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[15px] font-semibold"><QrCode size={18} className="shrink-0 text-gold" /> {title}</p>
          <p className="gold-text mt-0.5 text-sm">{amountLabel}{classes ? ` · ${classes} aulas` : ""}{sub ? ` · ${sub}` : ""}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          {auto && !err ? (
            <>
              <button type="button" disabled={pending} onClick={() => go("pix")} className="btn-gold btn-sm">{pending && view === "pix" ? "Gerando…" : "Pix"}</button>
              <button type="button" disabled={pending} onClick={() => go("qr")} className="btn-outline btn-sm">{pending && view === "qr" ? "Gerando…" : "QR code"}</button>
            </>
          ) : (
            <>
              {code && <button type="button" onClick={() => void copy()} className="btn-gold btn-sm">{copied ? <><Check size={14} /> Copiado</> : <><Copy size={14} /> Pix</>}</button>}
              {code && qrUrl && <button type="button" onClick={() => setQrOpen(true)} className="btn-outline btn-sm">QR code</button>}
            </>
          )}
        </div>
      </div>
      {err && <p className="text-xs text-red-300">{err}</p>}
      {slow && pending && <p className="flex items-center justify-between gap-3 text-xs text-gold-soft"><span>Está demorando um pouco mais que o normal.</span><button type="button" className="btn-ghost btn-sm" onClick={() => { runId.current++; setGone(true); }}>Cancelar</button></p>}
      {auto && pix && <PixPanel refId={pix.refId} qr={pix.qr} qrB64={view === "qr" ? pix.qrB64 : null} amountLabel={amountLabel} onPaid={() => { router.replace("/aluno/inicio?pago=1"); router.refresh(); }} />}
      {fallback && code && <p className="text-[11px] text-neutral-500">Abra o app do seu banco, escolha Pix → “Pix copia e cola” e cole.</p>}
      {report && <ClassReportButton report={report} />}
      {qrOpen && qrUrl && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/85 p-4" onClick={() => setQrOpen(false)} role="dialog" aria-modal="true">
          <div className="w-full max-w-xs rounded-2xl bg-white p-4 text-center text-black" onClick={e => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">QR code Pix · {amountLabel}</p><button className="tap relative" type="button" aria-label="Fechar" onClick={() => setQrOpen(false)}><X size={18} /></button></div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrUrl} alt="QR code do Pix" className="mx-auto w-full rounded-lg" />
            <p className="mt-2 text-[11px] text-neutral-600">Abra o app do seu banco e escaneie o QR code. Se o QR não trouxer o valor, digite {amountLabel}.</p>
          </div>
        </div>
      )}
    </section>
  );
}
