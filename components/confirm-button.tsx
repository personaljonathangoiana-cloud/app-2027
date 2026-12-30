"use client";
import { useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

/** Botão de envio que pede confirmação (para excluir, revogar etc.) e mostra estado de carregamento. */
export function ConfirmButton({ message, className = "btn-danger btn-sm", children }: { message: string; className?: string; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}
      onClick={e => { if (!window.confirm(message)) e.preventDefault(); }}>
      {pending ? "Aguarde..." : children}
    </button>
  );
}

export function SubmitButton({ className = "btn-gold", children, pendingText = "Salvando..." }: { className?: string; children: React.ReactNode; pendingText?: string }) {
  const { pending } = useFormStatus();
  const sent = useRef(false);
  useEffect(() => { if (!pending) sent.current = false; }, [pending]);
  // Trava o toque duplo no mesmo instante (antes de o estado "pending" chegar).
  return <button type="submit" disabled={pending} aria-busy={pending} className={className}
    onClick={e => { if (sent.current) { e.preventDefault(); return; } sent.current = true; }}>{pending ? pendingText : children}</button>;
}
