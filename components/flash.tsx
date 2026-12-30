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
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+1rem)] z-[60] flex justify-center px-4" role="status">
     <div className="pointer-events-auto w-full max-w-md animate-in">
      <div className={`flex items-start gap-3 rounded-xl border p-4 text-sm shadow-card backdrop-blur ${msg.kind === "ok" ? "border-emerald-500/40 bg-emerald-950/80 text-emerald-100" : "border-red-500/40 bg-red-950/85 text-red-100"}`}>
        {msg.kind === "ok" ? <CircleCheck size={18} className="mt-0.5 shrink-0" /> : <CircleAlert size={18} className="mt-0.5 shrink-0" />}
        <p className="min-w-0 flex-1 break-words">{msg.text}</p>
        <button className="tap relative" onClick={() => setMsg(null)} aria-label="Fechar"><X size={16} /></button>
      </div>
     </div>
    </div>
  );
}
