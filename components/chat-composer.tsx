"use client";
import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { Send } from "lucide-react";

function SendBtn() {
  const { pending } = useFormStatus();
  return <button disabled={pending} className="btn-gold !px-3.5" aria-label="Enviar"><Send size={17} /></button>;
}

/** Caixa de mensagem: envia com Enter (Shift+Enter quebra linha) e limpa após enviar. */
export default function ChatComposer({ action, placeholder = "Escreva uma mensagem..." }: { action: (fd: FormData) => Promise<void>; placeholder?: string }) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} action={async fd => { await action(fd); ref.current?.reset(); }} className="flex items-end gap-2">
      <textarea name="body" required maxLength={2000} rows={1} placeholder={placeholder}
        onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ref.current?.requestSubmit(); } }}
        className="input max-h-40 min-h-[46px] flex-1 resize-none scroll-mb-28" />
      <SendBtn />
    </form>
  );
}
