"use client";
import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";

/** O aluno digita só os 4 caracteres depois do "JG-" (fixo na tela). Aceita colar o código inteiro e os códigos longos antigos. */
function format(v: string) {
  let raw = v.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if ((raw.length === 6 || raw.length === 10) && raw.startsWith("JG")) raw = raw.slice(2);
  raw = raw.slice(0, 8);
  return `${raw.slice(0, 4)}${raw.length > 4 ? "-" + raw.slice(4) : ""}`;
}

export default function StudentCodeForm() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError("");
    const typed = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (typed.length < 4) { setError("Digite os 4 caracteres que seu personal enviou (depois do JG-)."); return; }
    setLoading(true);
    try {
      const r = await fetch("/api/student/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: `JG-${typed}` }), credentials: "same-origin" });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { setError(data.error || "Código inválido."); setLoading(false); return; }
      window.location.href = "/aluno/inicio";
    } catch {
      setError("Sem conexão. Verifique sua internet e tente de novo."); setLoading(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="relative">
        <KeyRound size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gold" />
        <span className="pointer-events-none absolute left-12 top-1/2 -translate-y-1/2 select-none font-mono text-lg font-bold tracking-[.2em] text-gold-light">JG-</span>
        <input aria-label="Código de acesso (depois do JG-)" required autoComplete="off" autoCapitalize="characters" spellCheck={false} inputMode="text"
          value={code} onChange={e => setCode(format(e.target.value))} placeholder="XXXX" maxLength={20}
          className="input !py-4 !pl-[5.2rem] text-left font-mono text-xl tracking-[.35em]" />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button disabled={loading} className="btn-gold w-full !py-3.5 text-base">
        {loading ? <><Loader2 size={18} className="animate-spin" /> Validando...</> : "Acessar meus treinos"}
      </button>
    </form>
  );
}
