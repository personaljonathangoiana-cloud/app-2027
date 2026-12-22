"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** O app abre na hora com a cópia guardada no celular; quando chega a versão nova, atualiza a tela sozinho (uma vez). */
export default function SwUpdateListener() {
  const router = useRouter();
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMsg = (ev: MessageEvent) => {
      const d = ev.data as { type?: string; path?: string } | null;
      if (!d || d.type !== "jg-page-updated" || d.path !== window.location.pathname) return;
      const a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return; // não atrapalha quem está digitando
      router.refresh();
    };
    navigator.serviceWorker.addEventListener("message", onMsg);
    return () => navigator.serviceWorker.removeEventListener("message", onMsg);
  }, [router]);
  return null;
}
