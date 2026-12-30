"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CircleCheck, CircleAlert, X } from "lucide-react";

/** Mostra a mensagem enviada pelas ações (?ok=... ou ?erro=...) e limpa a URL. */
export default function Flash() {
  const params = useSearchParams();
  const [msg, setMsg] = useState<{ text: string; kind: "ok" | "erro" } | null>(null);
  useEffect(() => {
    const ok = params.get("ok"), erro = params.get("erro");
    if (!ok && !erro) return;
    setMsg(erro ? { text: erro, kind: "erro" } : { text: ok!, kind: "ok" });
    const url = new URL(window.location.href);
    url.searchParams.delete("ok"); url.searchParams.delete("erro");
    window.history.replaceState(null, "", url.toString());
    const t = setTimeout(() => setMsg(null), 5000);
    return () => clearTimeout(t);
  }, [params]);
  if (!msg) return null;
  return (
    <div className="fixed left-1/2 top-4 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 animate-in" role="status">
      <div className={`flex items-start gap-3 rounded-xl border p-4 text-sm shadow-card backdrop-blur ${msg.kind === "ok" ? "border-emerald-500/40 bg-emerald-950/80 text-emerald-100" : "border-red-500/40 bg-red-950/85 text-red-100"}`}>
        {msg.kind === "ok" ? <CircleCheck size={18} className="mt-0.5 shrink-0" /> : <CircleAlert size={18} className="mt-0.5 shrink-0" />}
        <p className="flex-1">{msg.text}</p>
        <button className="tap relative" onClick={() => setMsg(null)} aria-label="Fechar"><X size={16} /></button>
      </div>
    </div>
  );
}
