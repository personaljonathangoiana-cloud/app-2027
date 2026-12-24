"use client";
import { useState } from "react";
import { Download, MessageCircle, Camera } from "lucide-react";
import type { RetroData } from "@/lib/retrospective";

const GOLD = "#E8C46A", BLK = "#0e0c08", CREAM = "#f6f0e0", MUT = "#a09680";
const fmt = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

function loadLogo(): Promise<HTMLImageElement | null> {
  return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = "/jg-logo.png"; });
}

/** Desenha a imagem da retrospectiva (formato Stories 1080x1920). */
async function makeImage(d: RetroData): Promise<Blob | null> {
  const W = 1080, H = 1920;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"); if (!c) return null;
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";
  const T = (s: string, y: number, size: number, color: string, weight = 700) => { c.font = `${weight} ${size}px ${font}`; c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(s, W / 2, y); };
  c.fillStyle = BLK; c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W / 2, 700, 50, W / 2, 700, 900); g.addColorStop(0, "rgba(214,168,79,.28)"); g.addColorStop(1, "rgba(214,168,79,0)");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const logo = await loadLogo();
  if (logo) { const w = 330, h = logo.height * (w / logo.width); c.drawImage(logo, W / 2 - w / 2, 150, w, h); }
  T(d.brandSubtitle.toUpperCase(), 480, 38, GOLD, 500);
  T("SUA RETROSPECTIVA", 640, 44, MUT, 500);
  T(String(d.classes), 900, 380, CREAM);
  T("AULAS", 1110, 110, GOLD);
  T(d.firstName.toUpperCase(), 1290, 84, CREAM);
  const stats: [string, string][] = [["SEMANAS", String(d.weeks)]];
  if (d.score != null) stats.push(["PONTOS JG", fmt(d.score)]);
  if (d.evolution) stats.push([d.evolution.exercise.length > 18 ? "EVOLUÇÃO" : d.evolution.exercise.toUpperCase(), `+${String(d.evolution.deltaKg).replace(".", ",")} kg`]);
  const colW = 940 / stats.length;
  stats.forEach(([k, v], i) => {
    const x = 70 + colW * i + colW / 2;
    c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `700 80px ${font}`; c.fillStyle = GOLD; c.fillText(v, x, 1480, colW - 20);
    c.font = `500 28px ${font}`; c.fillStyle = MUT; c.fillText(k, x, 1560, colW - 20);
  });
  T("Ciclo completo. Bora pras próximas!", 1760, 44, CREAM, 500);
  return new Promise(res => cv.toBlob(b => res(b), "image/png"));
}

export default function RetroShare({ d, dark = false }: { d: RetroData; dark?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const text = `Completei ${d.classes} aulas com o ${d.brandSubtitle ? "JG Performance" : "meu personal"}! 💪`;

  async function save(blob: Blob) {
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = `retrospectiva-${d.firstName.toLowerCase()}.png`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  async function share(target: "whatsapp" | "instagram" | "save") {
    if (busy) return; setBusy(true); setMsg("");
    try {
      const blob = await makeImage(d);
      if (!blob) { setMsg("Não foi possível gerar a imagem."); return; }
      const file = new File([blob], `retrospectiva-${d.firstName.toLowerCase()}.png`, { type: "image/png" });
      if (target !== "save" && typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], text }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
      }
      await save(blob);
      if (target === "whatsapp") { window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener"); setMsg("Imagem salva. No WhatsApp, anexe a imagem salva."); }
      else if (target === "instagram") setMsg("Imagem salva. Abra o Instagram e publique nos Stories.");
      else setMsg("Imagem salva.");
    } finally { setBusy(false); }
  }
  const btn = "flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-bold disabled:opacity-60";
  return (
    <div className="relative z-20 mx-auto w-full max-w-[340px]" style={{ color: dark ? BLK : CREAM }}>
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => void share("whatsapp")} className={btn} style={{ background: "#25a05a", color: CREAM }}><MessageCircle size={18} /> WhatsApp</button>
        <button type="button" disabled={busy} onClick={() => void share("instagram")} className={btn} style={{ background: GOLD, color: BLK }}><Camera size={18} /> Instagram</button>
      </div>
      <button type="button" disabled={busy} onClick={() => void share("save")} className="mx-auto mt-2 flex items-center gap-1.5 text-xs underline opacity-80"><Download size={14} /> Salvar imagem</button>
      {busy && <p className="mt-1 text-xs opacity-80">Gerando imagem…</p>}
      {msg && <p className="mt-1 text-xs opacity-90">{msg}</p>}
    </div>
  );
}
