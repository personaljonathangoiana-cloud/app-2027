"use client";
import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import { sendTestPush } from "@/app/aluno/actions";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
function keyToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
type St = "checking" | "unsupported" | "denied" | "off" | "on";

/** Perfil do aluno: liga as notificações do celular e envia um teste. */
export default function PushSettings() {
  const [st, setSt] = useState<St>("checking");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const subscribe = useCallback(async (): Promise<string | null> => {
    if (!KEY) return "Chave de notificações ausente no app.";
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(KEY) as unknown as BufferSource });
      const res = await fetch("/api/student/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      if (!res.ok) return `O app não conseguiu registrar este aparelho (erro ${res.status}).`;
      return null;
    } catch (e) { return "Seu navegador não conseguiu ativar: " + (e instanceof Error ? e.message : "erro desconhecido"); }
  }, []);

  const check = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) { setSt("unsupported"); return; }
    if (Notification.permission === "denied") { setSt("denied"); return; }
    if (Notification.permission !== "granted") { setSt("off"); return; }
    const err = await subscribe();
    if (err) { setMsg({ ok: false, text: err }); setSt("off"); } else setSt("on");
  }, [subscribe]);
  useEffect(() => { void check(); }, [check]);

  async function enable() {
    setBusy(true); setMsg(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm === "denied") { setSt("denied"); return; }
      if (perm !== "granted") { setMsg({ ok: false, text: "Você não permitiu as notificações. Toque em Ativar e escolha “Permitir”." }); return; }
      const err = await subscribe();
      if (err) setMsg({ ok: false, text: err }); else { setSt("on"); setMsg({ ok: true, text: "Notificações ativadas neste aparelho ✅" }); }
    } finally { setBusy(false); }
  }
  async function test() {
    setBusy(true); setMsg(null);
    try {
      const r = await sendTestPush();
      setMsg(r.ok ? { ok: true, text: "Teste enviado! A notificação deve aparecer em instantes na tela do celular." }
        : r.devices === 0 ? { ok: false, text: "Nenhum aparelho ativado ainda. Toque em “Ativar notificações”." }
        : { ok: false, text: "O envio falhou. Toque em “Ativar notificações” de novo e tente outra vez." });
    } finally { setBusy(false); }
  }

  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-center gap-3">
        <span className="text-gold">{st === "on" ? <BellRing size={20} /> : st === "denied" || st === "unsupported" ? <BellOff size={20} /> : <Bell size={20} />}</span>
        <div className="flex-1">
          <p className="text-sm font-semibold">Notificações no celular</p>
          <p className="text-xs text-neutral-400">
            {st === "checking" ? "Verificando…" : st === "on" ? "Ativadas neste aparelho." : st === "denied" ? "Bloqueadas pelo navegador deste aparelho." : st === "unsupported" ? "Este navegador não suporta. No iPhone, instale o app na tela inicial." : "Desativadas neste aparelho."}
          </p>
        </div>
      </div>
      {st === "denied" && <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200">Para liberar: toque no cadeado ao lado do endereço do app (ou segure o ícone do app → Informações → Notificações) e escolha “Permitir”. Depois volte aqui.</p>}
      {msg && <p className={`rounded-xl border p-3 text-xs ${msg.ok ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-200" : "border-rose-500/30 bg-rose-500/5 text-rose-200"}`}>{msg.text}</p>}
      <div className="flex gap-2">
        {st !== "on" && st !== "unsupported" && st !== "denied" && <button type="button" disabled={busy} onClick={() => void enable()} className="btn-gold btn-sm flex-1">{busy ? "Aguarde…" : "Ativar notificações"}</button>}
        {st === "on" && <button type="button" disabled={busy} onClick={() => void test()} className="btn-outline btn-sm flex-1">{busy ? "Enviando…" : "Enviar notificação de teste"}</button>}
        {st === "denied" && <button type="button" onClick={() => void check()} className="btn-outline btn-sm flex-1">Já liberei, verificar de novo</button>}
      </div>
    </div>
  );
}
