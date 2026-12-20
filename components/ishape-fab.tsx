"use client";
import { useEffect, useState } from "react";

/** Pacote do app iShape na Play Store (troque aqui se o app do tablet tiver outro nome técnico). */
const ISHAPE_PACKAGE = "com.imotiongroup.iShapeSport26";

/** Botão flutuante: abre o app iShape instalado no tablet Android (se não estiver instalado, volta ao painel com um aviso). */
export default function IshapeFab() {
  const [msg, setMsg] = useState("");
  const [notFound, setNotFound] = useState(false);
  useEffect(() => {
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.get("ishape") === "nao-encontrado") {
        setMsg("O Android não deixou abrir o iShape direto por aqui. Toque abaixo para abrir pela Play Store e use o botão “Abrir” dela.");
        setNotFound(true);
        u.searchParams.delete("ishape"); window.history.replaceState(null, "", u.pathname + (u.search || "") + u.hash);
        window.setTimeout(() => { setMsg(""); setNotFound(false); }, 15000);
      }
    } catch { /* ok */ }
  }, []);
  function open() {
    const ua = navigator.userAgent || "";
    if (/Android/i.test(ua)) {
      window.location.href = `intent://#Intent;package=${ISHAPE_PACKAGE};S.browser_fallback_url=${encodeURIComponent(`${window.location.origin}/admin?ishape=nao-encontrado`)};end`;
      return;
    }
    setMsg("Este atalho abre o iShape no tablet Android.");
    window.setTimeout(() => setMsg(""), 3500);
  }
  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2">
      {msg && (
        <div className="max-w-[15rem] rounded-xl border border-gold/40 bg-black/90 px-3 py-2 text-xs text-gold-light shadow-lg">
          <p>{msg}</p>
          {notFound && <a href={`market://details?id=${ISHAPE_PACKAGE}`} className="btn-gold btn-sm mt-2 w-full">Abrir pela Play Store</a>}
        </div>
      )}
      <button type="button" onClick={open} aria-label="Abrir o app iShape" title="Abrir o iShape"
        className="h-16 w-16 overflow-hidden rounded-full border-2 border-gold/70 bg-white shadow-[0_6px_24px_rgba(0,0,0,.6)] transition active:scale-95">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/ishape-logo.png" alt="iShape" className="h-full w-full object-cover" />
      </button>
    </div>
  );
}
