"use client";
import { useState } from "react";
import { Download, FileText, X } from "lucide-react";
import type { ClassReport } from "@/lib/class-report";

const SUB = "PERFORMANCE & SAÚDE";

function loadLogo(): Promise<HTMLImageElement | null> {
  return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = "/jg-logo.png"; });
}
function rrect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

async function makePng(r: ClassReport): Promise<Blob | null> {
  const W = 1024, rowH = 112, top = 330, H = top + r.size * rowH + 150;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"); if (!c) return null;
  const F = "Poppins, Inter, Arial, sans-serif", GOLD = "#E8C46A";
  c.fillStyle = "#12100a"; c.fillRect(0, 0, W, H);
  c.strokeStyle = GOLD; c.lineWidth = 8; rrect(c, 8, 8, W - 16, H - 16, 46); c.stroke();
  c.textBaseline = "middle"; c.textAlign = "left";
  c.fillStyle = GOLD; c.font = `700 70px ${F}`; c.fillText(r.name.toUpperCase().slice(0, 18), 60, 110, 560);
  c.fillStyle = "#a09680"; c.font = `500 30px ${F}`; c.fillText(`SUA JORNADA · ${r.size} AULAS`, 60, 186);
  const lg = await loadLogo(); if (lg) { const w = 170, h = w * lg.height / lg.width; c.drawImage(lg, W - 60 - w, 110 - h / 2, w, h); }
  const x0 = 190; c.strokeStyle = "#be9637"; c.lineWidth = 6; c.beginPath(); c.moveTo(x0, top - 30); c.lineTo(x0, top + (r.size - 1) * rowH + 30); c.stroke();
  for (let i = 0; i < r.size; i++) {
    const y = top + 25 + i * rowH, done = i < r.dates.length, last = i === r.size - 1 && done;
    c.fillStyle = done ? "#f6f0e0" : "#5a5238"; c.font = `700 44px ${F}`; c.textAlign = "left"; c.fillText(r.dates[i] || "—", 40, y);
    c.beginPath(); c.arc(x0, y, 24, 0, Math.PI * 2); c.fillStyle = last ? GOLD : "#12100a"; c.fill(); c.lineWidth = 6; c.strokeStyle = done ? GOLD : "#5a5238"; c.stroke();
    c.fillStyle = "#181409"; rrect(c, 250, y - 42, W - 310, 84, 24); c.fill(); c.lineWidth = 3; c.strokeStyle = last ? GOLD : "#584a28"; c.stroke();
    c.fillStyle = last ? GOLD : done ? "#f6f0e0" : "#5a5238"; c.font = `700 42px ${F}`; c.fillText(`AULA ${i + 1}`, 290, y);
    if (last) { c.textAlign = "right"; c.fillStyle = GOLD; c.font = `500 26px ${F}`; c.fillText("CICLO COMPLETO", W - 90, y); }
  }
  c.textAlign = "center"; c.fillStyle = GOLD; c.font = `500 30px ${F}`; c.fillText(SUB, W / 2, H - 70);
  return new Promise(res => cv.toBlob(b => res(b), "image/png"));
}

/** Botão "Relatório de aulas": abre a linha do tempo dos check-ins do pacote e permite baixar como imagem. */
export default function ClassReportButton({ report, className = "btn-outline btn-sm w-full" }: { report: ClassReport; className?: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function download() {
    setBusy(true);
    try {
      const b = await makePng(report); if (!b) return;
      const url = URL.createObjectURL(b); const a = document.createElement("a");
      a.href = url; a.download = `relatorio-aulas-${report.name.split(" ")[0].toLowerCase()}.png`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally { setBusy(false); }
  }
  const last = report.dates.length === report.size;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}><FileText size={16} /> Relatório de aulas</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/85 p-3" onClick={() => setOpen(false)} role="dialog" aria-modal="true">
          <div className="my-auto w-full max-w-sm rounded-3xl border-2 border-gold/80 bg-[#12100a] p-5" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="truncate font-display text-2xl font-bold uppercase text-gold-soft">{report.name}</p><p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">Sua jornada · {report.size} aulas</p></div>
              <div className="flex shrink-0 items-start gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/jg-logo.png" alt="" className="h-10 w-auto" />
                <button type="button" aria-label="Fechar" onClick={() => setOpen(false)} className="tap relative p-1 text-neutral-400"><X size={20} /></button>
              </div>
            </div>
            <div className="relative mt-4 space-y-2">
              <span className="absolute bottom-4 left-[68px] top-4 w-[3px] bg-[#be9637]" />
              {Array.from({ length: report.size }, (_, i) => {
                const done = i < report.dates.length, end = i === report.size - 1 && done;
                return (
                  <div key={i} className="relative flex items-center gap-2">
                    <span className={`w-12 text-sm font-bold ${done ? "text-neutral-100" : "text-neutral-600"}`}>{report.dates[i] || "—"}</span>
                    <span className={`relative z-10 h-4 w-4 shrink-0 rounded-full border-[3px] ${done ? "border-gold" : "border-neutral-700"} ${end ? "bg-gold" : "bg-[#12100a]"}`} />
                    <span className={`flex flex-1 items-center justify-between rounded-xl border px-3 py-2 text-sm font-bold ${end ? "border-gold text-gold-soft" : done ? "border-[#584a28] text-neutral-100" : "border-neutral-800 text-neutral-600"} bg-[#181409]`}>AULA {i + 1}{end && <span className="text-[11px] font-medium tracking-wide">CICLO COMPLETO</span>}</span>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-center text-[11px] font-medium tracking-wider text-gold-soft">{SUB}</p>
            <button type="button" onClick={() => void download()} disabled={busy} className="btn-gold btn-sm mt-3 w-full"><Download size={16} /> {busy ? "Gerando…" : "Baixar imagem"}</button>
            {!last && <p className="mt-2 text-center text-[11px] text-neutral-500">As aulas em cinza ainda serão feitas.</p>}
          </div>
        </div>
      )}
    </>
  );
}
