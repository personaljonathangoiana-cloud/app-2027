"use client";
import { useState } from "react";

/** Data de nascimento digitada (DD/MM/AAAA, com barras automáticas). Envia AAAA-MM-DD no campo oculto birth_date. */
export default function BirthInput() {
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);

  function toIso(v: string) {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
    if (!m) return "";
    const d = +m[1], mo = +m[2], y = +m[3];
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return "";
    if (y < 1920 || dt.getTime() > Date.now()) return "";
    return `${m[3]}-${m[2]}-${m[1]}`;
  }
  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
    let out = digits;
    if (digits.length > 4) out = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    else if (digits.length > 2) out = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    setText(out);
    e.target.setCustomValidity(toIso(out) ? "" : "Digite a data no formato DD/MM/AAAA.");
  }
  const iso = toIso(text);
  const bad = touched && !iso;
  return (
    <>
      <input type="hidden" name="birth_date" value={iso} />
      <input value={text} onChange={onChange} onBlur={() => setTouched(true)} required inputMode="numeric" autoComplete="bday" maxLength={10}
        placeholder="DD/MM/AAAA" aria-invalid={bad} aria-describedby="birth-hint"
        className={`input ${bad ? "!border-red-500/60" : ""}`}
        onFocus={e => e.currentTarget.setCustomValidity(toIso(text) ? "" : "Digite a data no formato DD/MM/AAAA.")} />
      {bad && <p id="birth-hint" className="mt-1 text-xs text-red-300">Data inválida. Use o formato DD/MM/AAAA, por exemplo 25/03/1990.</p>}
    </>
  );
}
