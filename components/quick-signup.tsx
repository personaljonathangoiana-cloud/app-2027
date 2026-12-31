"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Send, X, Zap } from "lucide-react";
import { createQuickInvite } from "@/app/admin/cadastro-rapido-actions";
import { DEFAULT_QUICK_MESSAGE, maskBrPhone, normalizeBrPhone } from "@/lib/quick-signup-shared";

/** Cartão "Cadastro rápido de aluno" do dashboard + janela para enviar o link de cadastro pelo WhatsApp. */
export default function QuickSignup({ personalName, savedMessage, compact = false }: { personalName: string; savedMessage: string | null; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState(savedMessage || DEFAULT_QUICK_MESSAGE);
  const [error, setError] = useState<string | null>(null);
  const [trial, setTrial] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [pending, start] = useTransition();
  const phoneRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    phoneRef.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  function send() {
    setError(null);
    start(async () => {
      const r = await createQuickInvite(phone, message, trial);
      if (r.error || !r.url || !r.phone) { setError(r.error || "Não foi possível gerar o link."); return; }
      const text = message.replace(/\{link\}/g, r.url).replace(/\{personal\}/g, personalName);
      const wa = `https://wa.me/${r.phone}?text=${encodeURIComponent(text)}`;
      const w = window.open(wa, "_blank");
      if (!w) window.location.href = wa;
      setOpen(false);
      setPhone(""); setTrial(false); setPhoneTouched(false);
    });
  }

  return (
    <>
      {compact ? (
        <button type="button" onClick={() => setOpen(true)} className="btn-outline"><Zap size={17} /> Cadastro rápido</button>
      ) : (
      <section className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="min-w-0">
          <h3 className="text-[17px] font-semibold text-white">Cadastro rápido de aluno</h3>
          <p className="mt-1 text-sm text-neutral-400">Digite o WhatsApp e mande o link: o aluno se cadastra sozinho e já entra no app.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="btn-gold !px-5 !py-3"><Zap size={18} /> Cadastro rápido</button>
      </section>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Cadastro rápido" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="relative flex max-h-full w-full max-w-lg flex-col rounded-2xl border border-gold/40 bg-[#0e0e0e] shadow-[0_20px_60px_-20px_rgba(0,0,0,.9)]">
          <div className="shrink-0 border-b border-white/10 px-6 pb-3 pt-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="flex items-center gap-2 text-[17px] font-semibold text-white"><Zap size={18} className="text-gold" /> Cadastro rápido</h3>
                <p className="mt-1 text-sm text-neutral-400">O aluno recebe um link no WhatsApp, faz o cadastro sozinho e já entra no app.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fechar"
                className="tap relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-neutral-700 bg-black/50 text-neutral-200 hover:border-gold/50"><X size={18} /></button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4">
            <label className="mt-5 block">
              <span className="label">WhatsApp do aluno</span>
              <input ref={phoneRef} type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={e => setPhone(maskBrPhone(e.target.value))} onBlur={() => setPhoneTouched(true)}
                placeholder="(11) 99999-9999" className="input !border-gold/60 !py-3.5 text-lg" />
              {phoneTouched && phone.trim() !== "" && !normalizeBrPhone(phone) && <span className="mt-1 block text-xs text-red-300" role="alert">Confira o número: DDD + telefone, por exemplo (11) 99999-8888.</span>}
            </label>

            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-gold/40 bg-gold/[.06] p-3">
              <input type="checkbox" checked={trial} onChange={e => setTrial(e.target.checked)} className="mt-1 h-5 w-5 accent-[#E8C46A]" />
              <span><span className="block text-sm font-bold uppercase tracking-wide text-gold-soft">Aula experimental</span><span className="block text-xs text-neutral-400">Depois do cadastro, a pessoa escolhe um horário livre da sua agenda.</span></span>
            </label>

            <label className="mt-4 block">
              <span className="label">Mensagem que o aluno vai receber</span>
              <textarea value={message} onChange={e => setMessage(e.target.value)} rows={5} maxLength={1500} className="input !min-h-[120px]" />
            </label>
            <p className="mt-2 text-xs leading-relaxed text-neutral-400">
              Use <b className="text-gold-soft">{"{link}"}</b> onde o link de cadastro deve aparecer e <b className="text-gold-soft">{"{personal}"}</b> para o seu nome. A mensagem fica salva para os próximos envios.
            </p>

            {error && <p className="mt-3 rounded-xl border border-red-500/40 bg-red-950/60 p-3 text-sm text-red-100" role="alert">{error}</p>}


          </div>
          <div className="shrink-0 border-t border-white/10 px-6 pb-6 pt-3">
            <button type="button" onClick={send} disabled={pending} className="btn-gold w-full !py-3.5 text-base">
              <Send size={18} /> {pending ? "Gerando link..." : "Enviar pelo WhatsApp"}
            </button>
          </div>
          </div>
        </div>
      )}
    </>
  );
}
