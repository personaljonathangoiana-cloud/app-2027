"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";

export type AutoRes = { ok: true } | { ok: false; error: string };
type State = "idle" | "dirty" | "saving" | "saved" | "error";

/** Formulário que salva sozinho enquanto você digita (sem botão Salvar). */
export function AutoSaveForm({ save, className, children, refresh = false, delay = 700 }: {
  save: (fd: FormData) => Promise<AutoRes>; className?: string; children: React.ReactNode; refresh?: boolean; delay?: number;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<State>("idle");
  const [msg, setMsg] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const ver = useRef(0);
  const stateRef = useRef<State>("idle");
  const router = useRouter();
  const put = (s: State) => { stateRef.current = s; setState(s); };

  const flush = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const form = ref.current; if (!form) return;
    if (!form.checkValidity()) { put("error"); setMsg("Preencha o campo obrigatório para salvar."); return; }
    const fd = new FormData(form);
    const v = ver.current;
    put("saving");
    chain.current = chain.current.then(async () => {
      try {
        const r = await save(fd);
        if (!r.ok) { put("error"); setMsg(r.error); return; }
        if (ver.current === v) { put("saved"); setMsg(""); if (refresh) router.refresh(); }
      } catch {
        put("error"); setMsg("Sem conexão. Não salvou.");
      }
    });
  }, [save, refresh, router]);

  const touch = (now: boolean) => {
    ver.current++;
    if (stateRef.current !== "saving") put("dirty");
    if (timer.current) clearTimeout(timer.current);
    if (now) flush(); else timer.current = setTimeout(flush, delay);
  };

  // avisa se tentar sair com algo ainda sem salvar
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (stateRef.current === "dirty" || stateRef.current === "saving" || stateRef.current === "error") { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); if (timer.current) { clearTimeout(timer.current); flush(); } };
  }, [flush]);

  return (
    <form ref={ref} className={className}
      onSubmit={e => { e.preventDefault(); flush(); }}
      onChange={e => {
        const t = e.target as HTMLElement;
        const instant = t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && ["checkbox", "radio", "date"].includes(t.type));
        touch(instant);
      }}
      onBlurCapture={() => { if (timer.current) flush(); }}>
      {children}
      <div className="col-span-full flex min-h-[18px] items-center justify-end gap-2 text-xs" aria-live="polite">
        {state === "saving" && <span className="inline-flex items-center gap-1 text-neutral-400"><Loader2 size={12} className="animate-spin" /> Salvando...</span>}
        {state === "dirty" && <span className="text-neutral-500">Digitando...</span>}
        {state === "saved" && <span className="inline-flex items-center gap-1 text-emerald-400"><Check size={13} /> Salvo</span>}
        {state === "error" && <span className="inline-flex items-center gap-2 text-red-300">{msg || "Não salvou."} <button type="button" className="underline" onClick={flush}>Tentar de novo</button></span>}
      </div>
    </form>
  );
}
