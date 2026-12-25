"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, MessageCircle } from "lucide-react";
import InstallGuide, { usePlatform } from "@/components/install-guide";
import CopyButton from "@/components/copy-button";
import { waLink } from "@/lib/format";

/** Tela logo após o cadastro: instalar o app e guardar o código de acesso. */
export default function Welcome({ name, phone }: { name: string; phone: string | null }) {
  const { ios, standalone, ready } = usePlatform();
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = sessionStorage.getItem("jg-welcome-code"); } catch { /* ignore */ }
    if (saved) { setCode(saved); return; }
    fetch("/api/student/welcome", { credentials: "same-origin", cache: "no-store" }).then(r => r.json()).then(d => {
      if (d?.code) { setCode(d.code); try { sessionStorage.setItem("jg-welcome-code", d.code); } catch { /* ignore */ } }
    }).catch(() => undefined);
  }, []);

  const msg = code ? `Olá, ${name}! 💪 Meu acesso ao app JG PERFORMANCE:\n\n🔑 Código: ${code}\n📲 ${typeof window !== "undefined" ? window.location.origin : ""}/aluno\n\nGuarde esta mensagem: o código pode ser pedido quando eu abrir o app instalado.` : "";

  return (
    <div className="mt-6 space-y-5 text-center">
      <div>
        <CheckCircle2 className="mx-auto text-emerald-400" size={44} />
        <h1 className="mt-3 font-display text-2xl font-bold">Conta criada, {name}!</h1>
        <p className="mt-2 text-sm text-neutral-300">{standalone ? "Tudo certo: você já está usando o app." : "Guarde seu código e já pode entrar. Instalar o app na tela inicial é opcional."}</p>
      </div>

      {code && (
        <div className="rounded-xl border border-gold/40 bg-gold/5 p-4">
          <p className="text-xs uppercase tracking-widest text-neutral-400">Seu código de acesso</p>
          <p className="my-2 select-all font-mono text-3xl font-bold tracking-[.3em] text-gold-light">{code}</p>
          <p className="mb-3 text-xs text-amber-200/80">Guarde agora: ele não aparece de novo. Vale por 7 dias.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <CopyButton text={code} label="Copiar código" />
            {phone && <a className="btn-gold btn-sm" target="_blank" rel="noreferrer" href={waLink(phone, msg)}><MessageCircle size={14} /> Enviar para meu WhatsApp</a>}
          </div>
        </div>
      )}

      <a href="/aluno/inicio" className="btn-gold w-full justify-center py-3.5 text-base">{standalone ? "Entrar" : "Continuar no navegador"}</a>

      {ready && !standalone && <p className="text-xs text-neutral-400">Instalar o app é opcional. Se quiser, é só tocar abaixo.</p>}
      {ready && !standalone && <InstallGuide />}

      {ready && !standalone && (
        <p className="text-xs text-neutral-400">
          {ios ? "No iPhone, o app instalado pede o código acima na primeira vez que você abrir." : "No Android, ao abrir o app pelo ícone você já entra direto. Se pedir o código, use o de cima."}
        </p>
      )}

    </div>
  );
}
