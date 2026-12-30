"use client";
import { useState } from "react";
import { maskBrPhone, normalizeBrPhone } from "@/lib/quick-signup-shared";

const MSG_PHONE = "Confira o número: DDD + telefone, por exemplo (11) 99999-8888.";
const MSG_EMAIL = "Confira o e-mail, por exemplo aluno@email.com.";

/** Aceita o telefone em qualquer formato (com ou sem parênteses, traço, espaço, 0 ou +55) e mostra a máscara. Avisa ao sair do campo. */
export function PhoneInput({ name = "phone", defaultValue = "", required = false, className = "input", placeholder = "(11) 99999-9999", autoComplete = "tel" }:
  { name?: string; defaultValue?: string; required?: boolean; className?: string; placeholder?: string; autoComplete?: string }) {
  const [text, setText] = useState(defaultValue ? maskBrPhone(defaultValue) : "");
  const [touched, setTouched] = useState(false);
  const [edited, setEdited] = useState(false);
  const invalid = text.trim() !== "" && !normalizeBrPhone(text);
  const bad = touched && (invalid || (required && !text.trim()));
  // Se a pessoa não mexeu no campo, o valor guardado segue exatamente como estava.
  const value = edited ? text : defaultValue;
  return (
    <>
      <input type="hidden" name={name} value={value} />
      <input type="tel" inputMode="tel" autoComplete={autoComplete} required={required} value={text} placeholder={placeholder} aria-invalid={bad}
        onChange={e => { setEdited(true); setText(maskBrPhone(e.target.value)); }} onBlur={() => setTouched(true)}
        className={`${className} ${bad ? "!border-red-500/60" : ""}`} />
      {bad && <p className="mt-1 text-xs text-red-300" role="alert">{MSG_PHONE}</p>}
    </>
  );
}

/** E-mail com aviso ao sair do campo (o servidor continua conferindo). */
export function EmailInput({ name = "email", defaultValue = "", required = false, className = "input", placeholder = "aluno@email.com" }:
  { name?: string; defaultValue?: string; required?: boolean; className?: string; placeholder?: string }) {
  const [touched, setTouched] = useState(false);
  const [v, setV] = useState(defaultValue);
  const bad = touched && v.trim() !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  return (
    <>
      <input name={name} type="email" required={required} value={v} placeholder={placeholder} autoComplete="email" aria-invalid={bad}
        onChange={e => setV(e.target.value)} onBlur={() => { setV(x => x.trim()); setTouched(true); }}
        className={`${className} ${bad ? "!border-red-500/60" : ""}`} />
      {bad && <p className="mt-1 text-xs text-red-300" role="alert">{MSG_EMAIL}</p>}
    </>
  );
}
