"use client";
import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = "jg-admin-install-dismissed";

/** Convite para o personal instalar o app (botão "Instalar" no Android/Chrome; instruções nos demais). */
export default function AdminInstallBanner() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    if (standalone) return;
    try { const t = Number(localStorage.getItem(KEY) || 0); if (t && Date.now() - t < 3 * 86_400_000) return; } catch { /* sem storage */ }
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setShow(true);
    const handler = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", () => setShow(false));
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!show) return null;
  const dismiss = () => { setShow(false); try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ok */ } };
  return (
    <div className="card card-glow mb-4 flex items-center gap-3 p-4 text-sm">
      <div className="icon-tile !h-10 !w-10 shrink-0"><Download size={18} /></div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Instale o app JG PERFORMANCE</p>
        <p className="text-xs text-neutral-400">
          {evt ? "Abra o painel com um toque, em tela cheia, direto da tela inicial."
            : ios ? "Toque em Compartilhar e depois em “Adicionar à Tela de Início”."
            : "No menu do navegador (⋮), toque em “Instalar app” ou “Adicionar à tela inicial”."}
        </p>
      </div>
      {evt && <button className="btn-gold btn-sm shrink-0" onClick={async () => { await evt.prompt(); await evt.userChoice; setEvt(null); setShow(false); }}>Instalar</button>}
      <button aria-label="Dispensar" onClick={dismiss} className="tap relative p-1 text-neutral-500"><X size={16} /></button>
    </div>
  );
}
