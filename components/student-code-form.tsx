"use client";
import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";

/** Formata enquanto digita: JG-XXXX-XXXX */
function format(v: string) {
  let raw = v.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (raw.startsWith("JG")) raw = raw.slice(2);
  raw = raw.slice(0, 8);
  return `JG-${raw.slice(0, 4)}${raw.length > 4 ? "-" + raw.slice(4) : ""}`; // "JG-" fica sempre preenchido
}

export default function StudentCodeForm() {
  const [code, setCode] = useState("JG-");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError("");
    try {
      const r = await fetch("/api/student/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }), credentials: "same-origin" });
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
        <input aria-label="Código de acesso" required autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} inputMode="text"
          value={code} onChange={e => setCode(format(e.target.value))} placeholder="JG-XXXX-XXXX" enterKeyHint="go"
          className="input !py-4 !pl-11 text-center font-mono text-lg tracking-[.2em]" />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button disabled={loading || code.length < 12} className="btn-gold w-full !py-3.5 text-base">
        {loading ? <><Loader2 size={18} className="animate-spin" /> Validando...</> : "Acessar meus treinos"}
      </button>
    </form>
  );
}
