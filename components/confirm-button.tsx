"use client";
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
  return <button type="submit" disabled={pending} className={className}>{pending ? pendingText : children}</button>;
}
