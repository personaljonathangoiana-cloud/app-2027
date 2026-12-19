"use client";
import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, LogOut } from "lucide-react";
import InstallGuide, { usePlatform } from "@/components/install-guide";

type State = "checking" | "ok" | "install" | "ask" | "denied" | "error";
const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

function keyToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

/** Notificações obrigatórias: a área do aluno só libera depois que o aparelho está inscrito. */
export default function PushGate() {
  const { ios, standalone, ready } = usePlatform();
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);

  const subscribe = useCallback(async (): Promise<boolean> => {
    try {
      if (!KEY) return false;
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(KEY) as unknown as BufferSource });
      const res = await fetch("/api/student/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      return res.ok;
    } catch { return false; }
  }, []);

  const evaluate = useCallback(async () => {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!supported) { setState(ios && !standalone ? "install" : "ok"); return; } // navegador sem suporte: não há como exigir
    if (Notification.permission === "denied") { setState("denied"); return; }
    if (Notification.permission === "granted") { setState((await subscribe()) ? "ok" : "error"); return; }
    setState("ask");
  }, [ios, standalone, subscribe]);

  useEffect(() => { if (ready) void evaluate(); }, [ready, evaluate]);

  const ask = async () => {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission(); // precisa vir de um toque do aluno
      if (perm === "granted") setState((await subscribe()) ? "ok" : "error");
      else if (perm === "denied") setState("denied");
    } finally { setBusy(false); }
  };

  if (state === "ok" || state === "checking") return null;

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#070707]" role="dialog" aria-modal="true" aria-label="Ativar notificações" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="gold-streaks" />
      <div className="relative mx-auto flex min-h-full max-w-md flex-col justify-center gap-5 p-6 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-b from-gold-light to-gold text-black shadow-[0_0_40px_rgba(214,168,79,.4)]">{state === "denied" ? <BellOff size={30} /> : <Bell size={30} />}</div>

        {state === "install" && (
          <>
            <h1 className="font-display text-2xl font-bold text-white">Instale o app para continuar</h1>
            <p className="text-sm text-neutral-300">No iPhone, as notificações só funcionam com o app instalado na tela inicial. Instale e abra por lá.</p>
            <InstallGuide />
          </>
        )}
        {state === "ask" && (
          <>
            <h1 className="font-display text-2xl font-bold text-white">Ative as notificações</h1>
            <p className="text-sm text-neutral-300">É por elas que você recebe avisos de aulas, mensagens e treinos do seu personal. É necessário ativar para usar o app.</p>
            <button type="button" className="btn-gold w-full justify-center py-4 text-base" disabled={busy} onClick={() => void ask()}>{busy ? "Aguarde…" : "Ativar notificações"}</button>
          </>
        )}
        {state === "denied" && (
          <>
            <h1 className="font-display text-2xl font-bold text-white">Notificações bloqueadas</h1>
            <p className="text-sm text-neutral-300">Para usar o app, libere as notificações nas configurações do aparelho e volte aqui.</p>
            <div className="rounded-2xl border border-gold/30 bg-white/[.03] p-4 text-left text-sm text-neutral-200">
              {ios
                ? <><b className="text-gold-light">iPhone:</b> Ajustes → Notificações → <b>JG PERFORMANCE</b> → ative <b>Permitir Notificações</b>.</>
                : <><b className="text-gold-light">Android:</b> toque e segure o ícone do app → <b>Informações do app</b> → <b>Notificações</b> → ative. No Chrome: cadeado ao lado do endereço → <b>Permissões</b> → Notificações → Permitir.</>}
            </div>
            <button type="button" className="btn-gold w-full justify-center" onClick={() => void evaluate()}>Já liberei, verificar</button>
          </>
        )}
        {state === "error" && (
          <>
            <h1 className="font-display text-2xl font-bold text-white">Não foi possível ativar</h1>
            <p className="text-sm text-neutral-300">Verifique sua conexão e tente de novo.</p>
            <button type="button" className="btn-gold w-full justify-center" onClick={() => void evaluate()}>Tentar novamente</button>
          </>
        )}
        <form action="/api/student/logout" method="post"><button className="btn-ghost mx-auto text-xs"><LogOut size={14} /> Sair</button></form>
      </div>
    </div>
  );
}
