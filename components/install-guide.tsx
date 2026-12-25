"use client";
import { useEffect, useState } from "react";
import { Copy, Download, MoreVertical, PlusSquare, Share } from "lucide-react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function usePlatform() {
  const [p, setP] = useState<{ ios: boolean; android: boolean; standalone: boolean; ready: boolean }>({ ios: false, android: false, standalone: false, ready: false });
  useEffect(() => {
    const ua = navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(ua);
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    setP({ ios, android, standalone, ready: true });
  }, []);
  return p;
}

/** Passo a passo de instalação (iPhone/Android). Não aparece se o app já está instalado ou no computador. */
export default function InstallGuide({ compact = false }: { compact?: boolean }) {
  const { ios, android, standalone, ready } = usePlatform();
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [done, setDone] = useState(false);
  const [hint, setHint] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inApp, setInApp] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent;
    // navegadores dentro de outros apps (Instagram, Facebook, TikTok…) não instalam: precisa do Safari
    setInApp(/FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|TikTok|Snapchat|GSA\/|Twitter/i.test(ua));
    setCanShare(typeof navigator.share === "function");
  }, []);
  async function iosInstall() {
    setHint(true);
    try { if (navigator.share) await navigator.share({ title: document.title || "JG Performance", url: window.location.origin + "/aluno" }); } catch { /* o aluno fechou a lista */ }
  }
  async function copyLink() {
    try { await navigator.clipboard.writeText(window.location.origin + "/aluno"); setCopied(true); } catch { setCopied(false); }
  }
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    const installed = () => setDone(true);
    window.addEventListener("beforeinstallprompt", on);
    window.addEventListener("appinstalled", installed);
    return () => { window.removeEventListener("beforeinstallprompt", on); window.removeEventListener("appinstalled", installed); };
  }, []);
  if (!ready || standalone || (!ios && !android)) return null;

  const install = async () => { if (!evt) return; await evt.prompt(); const r = await evt.userChoice.catch(() => null); if (r?.outcome === "accepted") setDone(true); setEvt(null); };

  return (
    <div className={`rounded-2xl border border-gold/40 bg-gold/[.06] text-left ${compact ? "p-4" : "p-5"}`}>
      <div className="flex items-center gap-2 font-display text-base font-bold text-gold-light"><Download size={18} /> Instale o app no seu celular</div>
      {done ? (
        <p className="mt-2 text-sm text-neutral-200">Pronto! Abra o app <b>pela tela inicial</b> do celular e digite seu código de acesso lá.</p>
      ) : ios ? (
        inApp ? (
          <div className="mt-3 space-y-2.5">
            <p className="text-sm text-neutral-200">Você abriu o link dentro de outro aplicativo. Para instalar, abra no <b>Safari</b>.</p>
            <button type="button" onClick={() => void copyLink()} className="btn-gold w-full justify-center"><Copy size={16} /> {copied ? "Link copiado! Cole no Safari" : "Copiar link e abrir no Safari"}</button>
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            <p className="text-sm text-neutral-200">Toque no botão e escolha <b>Adicionar à Tela de Início</b> na lista que abrir.</p>
            <button type="button" onClick={() => void iosInstall()} className="btn-gold w-full justify-center py-3.5 text-base"><Download size={18} /> Instalar app</button>
            {hint && (
              <div className="rounded-xl border border-gold/40 bg-black/40 p-3 text-sm text-neutral-200">
                <p className="flex items-start gap-2"><Share size={16} className="mt-0.5 shrink-0 text-gold-light" /><span>Na lista, role e toque em <b>Adicionar à Tela de Início</b> <PlusSquare size={14} className="mx-0.5 inline text-gold-light" />, depois em <b>Adicionar</b>.</span></p>
                {!canShare && <p className="mt-2 text-xs text-neutral-400">Se a lista não abriu, toque em <Share size={12} className="inline" /> <b>Compartilhar</b> na barra do Safari (embaixo ou em cima da tela).</p>}
                <p className="mt-2 text-xs text-neutral-400">Depois, abra o app pelo ícone na tela inicial e digite seu código lá.</p>
              </div>
            )}
          </div>
        )
      ) : evt ? (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-neutral-200">Um toque e o app fica na sua tela inicial, como qualquer outro aplicativo.</p>
          <button type="button" onClick={() => void install()} className="btn-gold w-full justify-center"><Download size={16} /> Instalar app</button>
        </div>
      ) : (
        <ol className="mt-3 space-y-2.5 text-sm text-neutral-200">
          <li className="flex gap-2"><span className="font-bold text-gold-soft">1.</span><span>Abra este endereço no <b>Chrome</b>.</span></li>
          <li className="flex gap-2"><span className="font-bold text-gold-soft">2.</span><span>Toque no menu <MoreVertical size={14} className="mx-0.5 inline text-gold-light" /> e em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).</span></li>
          <li className="flex gap-2"><span className="font-bold text-gold-soft">3.</span><span>Abra o app <b>pelo ícone na tela inicial</b> e digite seu código lá.</span></li>
        </ol>
      )}
    </div>
  );
}
