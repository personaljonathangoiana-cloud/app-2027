"use client";
import { useActionState, useEffect, useState } from "react";
import { KeyRound, MessageCircle, RefreshCw } from "lucide-react";
import CopyButton from "@/components/copy-button";
import { waLink } from "@/lib/format";
import type { CodeState } from "@/app/admin/alunos/actions";

export default function AccessCodePanel({ action, studentName, phone, hint, hasCode, expiresAt = null }: {
  action: (prev: CodeState, fd: FormData) => Promise<CodeState>;
  studentName: string; phone: string | null; hint: string | null; hasCode: boolean; expiresAt?: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [origin, setOrigin] = useState("");
  const [sure, setSure] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  // fecha a confirmação só quando a geração termina (não desmonta o formulário durante o envio)
  const [wasPending, setWasPending] = useState(false);
  useEffect(() => { if (pending) setWasPending(true); else if (wasPending) { setWasPending(false); setSure(false); } }, [pending, wasPending]);
  const first = studentName.split(" ")[0];
  const msg = state.code ? `Olá, ${first}! 💪 Seu acesso ao app de treinos está liberado.\n\n🔑 Código: ${state.code}\n📲 Acesse: ${origin}/aluno\n\nDica: depois de entrar, adicione o app à tela inicial do celular.` : "";

  return (
    <div className="space-y-4">
      {state.code ? (
        <div className="rounded-xl border border-gold/40 bg-gold/5 p-4 text-center">
          <p className="text-xs uppercase tracking-widest text-neutral-400">Novo código de acesso</p>
          <p className="my-2 select-all font-mono text-3xl font-bold tracking-[.3em] text-gold-light">{state.code}</p>
          <p className="mb-3 text-xs text-amber-200/80">Anote ou envie agora: por segurança, ele não será exibido novamente. Vale por 7 dias.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <CopyButton text={state.code} label="Copiar código" />
            {phone && <a className="btn-gold btn-sm" target="_blank" rel="noreferrer" href={waLink(phone, msg)}><MessageCircle size={14} /> Enviar no WhatsApp</a>}
            {!phone && <CopyButton text={msg} label="Copiar mensagem" />}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-neutral-800 bg-black/40 p-4">
          <KeyRound className="text-gold" size={20} />
          <p className="text-sm">{hasCode ? <>Código ativo terminado em <b className="font-mono text-gold-light">{hint}</b>{expiresAt && (new Date(expiresAt) < new Date() ? <span className="block text-xs text-amber-300">Expirado: gere um novo código.</span> : <span className="block text-xs text-neutral-500">Vale até {new Date(expiresAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.</span>)}</> : "Nenhum código ativo. Gere um para liberar o app."}</p>
        </div>
      )}
      {state.error && <p className="text-sm text-red-400">{state.error}</p>}
      {(hasCode || state.code) && sure ? (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-center">
          <p className="mb-2 text-xs text-amber-200">O código atual deixará de funcionar. Gerar um novo?</p>
          <div className="flex gap-2">
            <button type="button" disabled={pending} className="btn-ghost btn-sm flex-1" onClick={() => setSure(false)}>Cancelar</button>
            <form action={formAction} className="flex-1">
              <button disabled={pending} className="btn-gold btn-sm w-full">{pending ? "Gerando…" : "Sim, gerar novo"}</button>
            </form>
          </div>
        </div>
      ) : (hasCode || state.code) ? (
        <button type="button" disabled={pending} className="btn-outline w-full" onClick={() => setSure(true)}>
          <RefreshCw size={15} className={pending ? "animate-spin" : ""} /> Gerar novo código
        </button>
      ) : (
        <form action={formAction}>
          <button disabled={pending} className="btn-gold w-full">
            <RefreshCw size={15} className={pending ? "animate-spin" : ""} /> Gerar código de acesso
          </button>
        </form>
      )}
    </div>
  );
}
