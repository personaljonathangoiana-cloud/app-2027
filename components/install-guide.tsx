"use client";
import { useEffect, useState } from "react";
import { ArrowDown, Copy, Download, MoreHorizontal, MoreVertical, PlusSquare, Share } from "lucide-react";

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
  const [sheet, setSheet] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent;
    // só o Safari instala no iPhone: navegadores dentro de apps (Instagram, WhatsApp…) e outros navegadores (Chrome, Firefox…) precisam abrir no Safari
    setInApp(/FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|TikTok|Snapchat|GSA\/|Twitter|CriOS|FxiOS|EdgiOS|OPiOS|WhatsApp/i.test(ua));
  }, []);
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
            <p className="text-sm text-neutral-200">No iPhone, só o <b>Safari</b> instala o app. Você está em outro navegador ou dentro de outro aplicativo.</p>
            <button type="button" onClick={() => void copyLink()} className="btn-gold w-full justify-center"><Copy size={16} /> {copied ? "Link copiado! Cole no Safari" : "Copiar link e abrir no Safari"}</button>
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            <p className="text-sm text-neutral-200">Toque no botão e siga as 3 telas com setas. Leva 10 segundos.</p>
            <button type="button" onClick={() => setSheet(true)} className="btn-gold w-full justify-center py-3.5 text-base"><Download size={18} /> Instalar app</button>
            {sheet && (
              <div className="fixed inset-0 z-[110] flex flex-col overflow-y-auto bg-[#070707] px-5 pb-6 pt-10" role="dialog" aria-modal="true">
                <div className="font-display text-xl font-bold text-gold-light">Instalar no iPhone</div>
                <p className="mt-1 text-sm text-neutral-300">Faça isso agora, na barra do Safari:</p>
                <ol className="mt-5 space-y-3">
                  <li className="flex items-center gap-3 rounded-2xl border border-gold/40 bg-white/5 p-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold font-bold text-black">1</span>
                    <span className="text-sm text-neutral-100">Toque no botão <b>Compartilhar</b> <Share size={16} className="mx-0.5 inline text-gold-light" /> (quadrado com seta para cima). Se não achar, toque nos <b>três pontinhos</b> <MoreHorizontal size={16} className="mx-0.5 inline text-gold-light" /> e depois em <b>Compartilhar</b>.</span>
                  </li>
                  <li className="flex items-center gap-3 rounded-2xl border border-gold/40 bg-white/5 p-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold font-bold text-black">2</span>
                    <span className="text-sm text-neutral-100"><b>Deslize a lista para cima</b> e toque em <b>Adicionar à Tela de Início</b> <PlusSquare size={16} className="mx-0.5 inline text-gold-light" />. Se não aparecer, vá ao fim e toque em <b>Editar Ações</b>.</span>
                  </li>
                  <li className="flex items-center gap-3 rounded-2xl border border-gold/40 bg-white/5 p-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold font-bold text-black">3</span>
                    <span className="text-sm text-neutral-100">Toque em <b>Adicionar</b>. Depois abra o app pelo ícone na tela inicial e digite seu código lá.</span>
                  </li>
                </ol>
                <div className="mt-auto flex flex-col items-center gap-3">
                  <p className="text-center text-sm font-semibold text-gold-light">O botão Compartilhar fica aqui embaixo, na barra do Safari</p>
                  <ArrowDown size={44} className="animate-bounce text-gold" />
                  <button type="button" onClick={() => setSheet(false)} className="btn-outline w-full justify-center">Pular: continuar no navegador</button>
                </div>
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
