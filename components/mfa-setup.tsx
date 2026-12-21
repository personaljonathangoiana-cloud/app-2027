"use client";
import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Enroll = { factorId: string; qr: string; secret: string };

/** Verificação em duas etapas (app autenticador) para o login do painel. */
export default function MfaSetup() {
  const [active, setActive] = useState<string | null>(null); // id do fator verificado
  const [enroll, setEnroll] = useState<Enroll | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false); const [loaded, setLoaded] = useState(false);

  async function load() {
    const { data } = await createClient().auth.mfa.listFactors();
    setActive(data?.totp?.find(f => f.status === "verified")?.id || null);
    setLoaded(true);
  }
  useEffect(() => { void load(); }, []);

  async function start() {
    setBusy(true); setErr(""); setMsg("");
    const supabase = createClient();
    const { data: f } = await supabase.auth.mfa.listFactors();
    for (const x of (f?.all || []).filter(x => x.factor_type === "totp" && x.status !== "verified")) await supabase.auth.mfa.unenroll({ factorId: x.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `JG ${Date.now()}` });
    setBusy(false);
    if (error || !data) { setErr("Não foi possível iniciar agora. Tente de novo."); return; }
    setEnroll({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }
  async function confirm(e: React.FormEvent) {
    e.preventDefault(); if (!enroll) return;
    setBusy(true); setErr("");
    const { error } = await createClient().auth.mfa.challengeAndVerify({ factorId: enroll.factorId, code: code.replace(/\s/g, "") });
    setBusy(false);
    if (error) { setErr("Código incorreto. Confira o app autenticador e tente de novo."); setCode(""); return; }
    setEnroll(null); setCode(""); setMsg("Verificação em duas etapas ativada. No próximo login será pedido o código."); await load();
  }
  async function disable() {
    if (!active) return;
    setBusy(true); setErr("");
    const { error } = await createClient().auth.mfa.unenroll({ factorId: active });
    setBusy(false);
    if (error) { setErr("Não foi possível desativar. Saia e entre de novo com o código e tente outra vez."); return; }
    setMsg("Verificação em duas etapas desativada."); await load();
  }

  return (
    <div className="card space-y-3 p-5 sm:p-6 md:col-span-2">
      <h3 className="card-title"><ShieldCheck size={18} className="text-gold" /> Verificação em duas etapas</h3>
      <p className="text-xs text-neutral-400">Além da senha, o login passa a pedir um código de 6 dígitos de um app autenticador (Google Authenticator, Microsoft Authenticator, Authy). Protege o painel mesmo se a senha vazar.</p>
      {!loaded ? <p className="text-sm text-neutral-500">Carregando…</p> : active ? (
        <div className="space-y-2">
          <p className="text-sm text-emerald-300">Ativada ✅</p>
          <details><summary className="btn-ghost btn-sm cursor-pointer list-none">Desativar</summary>
            <button type="button" disabled={busy} onClick={() => void disable()} className="btn-danger btn-sm mt-2">Confirmar desativação</button></details>
        </div>
      ) : enroll ? (
        <form onSubmit={confirm} className="space-y-3">
          <p className="text-sm">1. No app autenticador, adicione uma conta e escaneie o QR code.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enroll.qr} alt="QR code para o app autenticador" className="h-44 w-44 rounded-xl bg-white p-2" />
          <p className="text-xs text-neutral-400">Sem câmera? Digite esta chave no app: <span className="select-all break-all font-mono text-gold-light">{enroll.secret}</span></p>
          <p className="text-sm">2. Digite o código de 6 dígitos que o app mostrar.</p>
          <input required inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={e => setCode(e.target.value)} className="input max-w-[180px] text-center tracking-[0.3em]" placeholder="000000" />
          <div className="flex gap-2"><button disabled={busy} className="btn-gold btn-sm">{busy ? "Verificando…" : "Ativar"}</button><button type="button" className="btn-ghost btn-sm" onClick={() => setEnroll(null)}>Cancelar</button></div>
        </form>
      ) : <button type="button" disabled={busy} onClick={() => void start()} className="btn-gold btn-sm w-fit">{busy ? "Aguarde…" : "Ativar verificação em duas etapas"}</button>}
      {msg && <p className="text-sm text-emerald-300">{msg}</p>}
      {err && <p className="text-sm text-red-400">{err}</p>}
    </div>
  );
}
