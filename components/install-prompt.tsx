"use client";
import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Convite para instalar o app (Android/Chrome) ou instruções para iPhone. */
export default function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    let dismissed = false;
    try { dismissed = localStorage.getItem("jg-install-dismissed") === "1"; } catch { /* sem storage */ }
    if (standalone || dismissed) return;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIos) { setIos(true); setHidden(false); }
    const handler = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); setHidden(false); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (hidden || (!evt && !ios)) return null;
  const dismiss = () => { setHidden(true); try { localStorage.setItem("jg-install-dismissed", "1"); } catch { /* ok */ } };

  return (
    <div className="card card-glow flex items-center gap-3 p-4 text-sm">
      <div className="icon-tile !h-10 !w-10"><Download size={18} /></div>
      <div className="flex-1">
        <p className="font-semibold">Instale o app no seu celular</p>
        {ios
          ? <p className="text-xs text-neutral-400">Toque em <Share size={12} className="inline" /> Compartilhar e depois em “Adicionar à Tela de Início”.</p>
          : <p className="text-xs text-neutral-400">Acesse seus treinos com um toque, em tela cheia.</p>}
      </div>
      {evt && <button className="btn-gold btn-sm" onClick={async () => { await evt.prompt(); await evt.userChoice; setEvt(null); setHidden(true); }}>Instalar</button>}
      <button aria-label="Dispensar" onClick={dismiss} className="tap relative p-1 text-neutral-500"><X size={16} /></button>
    </div>
  );
}
