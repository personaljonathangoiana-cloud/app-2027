"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [needCode, setNeedCode] = useState(false);
  const [code, setCode] = useState("");

  // sessão com senha já validada, falta só o código do autenticador
  useEffect(() => {
    createClient().auth.mfa.getAuthenticatorAssuranceLevel().then(({ data }) => {
      if (data && data.currentLevel === "aal1" && data.nextLevel === "aal2") setNeedCode(true);
    }).catch(() => {});
  }, []);

  async function verify(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError("");
    const supabase = createClient();
    const { data: f } = await supabase.auth.mfa.listFactors();
    const factor = f?.totp?.find(x => x.status === "verified");
    if (!factor) { setError("Não foi possível validar. Entre de novo."); setLoading(false); return; }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.replace(/\s/g, "") });
    if (error) { setError("Código incorreto ou expirado. Confira o app autenticador."); setLoading(false); setCode(""); return; }
    window.location.href = "/admin";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError(""); setInfo("");
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error) { setError("Não foi possível entrar. Verifique e-mail e senha."); setLoading(false); return; }
    const { data: aal } = await createClient().auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") { setNeedCode(true); setLoading(false); return; }
    window.location.href = "/admin";
  }
  async function forgot() {
    setError(""); setInfo("");
    if (!email.trim()) { setError("Digite seu e-mail acima para receber o link de redefinição."); return; }
    setLoading(true);
    await createClient().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/callback?next=/admin/configuracoes` });
    setLoading(false);
    setInfo("Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha (em Configurações).");
  }

  if (needCode) return (
    <form onSubmit={verify} className="space-y-4">
      <p className="text-center text-sm text-neutral-300">Digite o código de 6 dígitos do seu app autenticador.</p>
      <label className="block"><span className="label">Código</span><input required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} value={code} onChange={e => setCode(e.target.value)} className="input !py-3 text-center text-xl tracking-[0.4em]" /></label>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button disabled={loading} className="btn-gold w-full !py-3 text-base">{loading ? "Aguarde..." : "Confirmar e entrar"}</button>
      <button type="button" onClick={() => { void fetch("/auth/signout", { method: "POST", redirect: "manual" }).finally(() => { window.location.href = "/login"; }); }} className="block w-full text-center text-xs text-neutral-400 hover:text-gold-light">Cancelar e sair</button>
    </form>
  );
  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block"><span className="label">E-mail</span><input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="input !py-3" /></label>
      <label className="block"><span className="label">Senha</span><input required type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="input !py-3" /></label>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {info && <p className="text-sm text-emerald-300">{info}</p>}
      <button disabled={loading} className="btn-gold w-full !py-3 text-base">{loading ? "Aguarde..." : "Entrar no painel"}</button>
      <button type="button" onClick={forgot} className="w-full text-center text-xs text-neutral-400 hover:text-gold-light">Esqueci minha senha</button>
    </form>
  );
}
