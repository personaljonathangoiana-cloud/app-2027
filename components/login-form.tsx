"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError(""); setInfo("");
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error) { setError("Não foi possível entrar. Verifique e-mail e senha."); setLoading(false); return; }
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
