"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, Check, Copy, ExternalLink, X } from "lucide-react";
import { orderPack, orderPaid } from "@/app/aluno/nutricao/actions";
import { ORDER_BADGE, ORDER_LABEL, type OrderStatus } from "@/lib/marmitas";

export type StorePack = { id: string; name: string; quantity: number; priceLabel: string; unitLabel: string; description: string | null; photoUrl: string | null; kcal: number | null; protein: number | null; menu: string | null; badge: string | null; featured: boolean; savePct: number; saveLabel: string | null };
export type StoreOrder = { id: string; packName: string; quantity: number; priceLabel: string; status: OrderStatus; paid: boolean; pix: string | null; payUrl: string | null };

function OrderCard({ o }: { o: StoreOrder }) {
  const [copied, setCopied] = useState(false), [paid, setPaid] = useState(o.paid), [pending, start] = useTransition();
  async function copy() {
    if (!o.pix) return;
    try { await navigator.clipboard.writeText(o.pix); } catch { const t = document.createElement("textarea"); t.value = o.pix; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch { /* ignore */ } t.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 2500);
  }
  return (
    <li className="rounded-xl border border-neutral-800 bg-black/40 p-3">
      <div className="flex items-start justify-between gap-2">
        <div><p className="text-sm font-semibold">{o.packName}</p><p className="text-xs text-neutral-400">{o.quantity} marmitas · {o.priceLabel}</p></div>
        <span className={ORDER_BADGE[o.status]}>{ORDER_LABEL[o.status]}</span>
      </div>
      {o.status === "aguardando" && (
        <div className="mt-3 space-y-2">
          {o.pix && <button type="button" onClick={() => void copy()} className="btn-gold btn-sm w-full">{copied ? <><Check size={15} /> Copiado!</> : <><Copy size={15} /> Copiar Pix copia e cola</>}</button>}
          {o.payUrl && <a href={o.payUrl} target="_blank" rel="noreferrer" className="btn-outline btn-sm w-full"><ExternalLink size={14} /> Pagar pelo link</a>}
          <button type="button" disabled={paid || pending} className="btn-outline btn-sm w-full" onClick={() => start(async () => { const r = await orderPaid(o.id).catch(() => ({ ok: false })); if (r.ok) setPaid(true); })}>
            {paid ? "Seu personal foi avisado ✅" : pending ? "Enviando…" : "Já paguei, avisar meu personal"}
          </button>
        </div>
      )}
    </li>
  );
}

function Ornament({ n, size, photo }: { n: number; size: number; photo?: string | null }) {
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      {photo
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full rounded-full object-cover opacity-40" />
        : null}
      <svg viewBox="0 0 100 100" className="absolute inset-0" aria-hidden>
        <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(214,168,79,.28)" strokeWidth=".8" />
        <circle cx="50" cy="50" r="36" fill="none" stroke="rgba(214,168,79,.43)" strokeWidth=".8" />
        <circle cx="50" cy="50" r="26" fill="none" stroke="rgba(214,168,79,.63)" strokeWidth=".8" />
      </svg>
      <div className="relative text-center leading-none">
        <span className="gold-text block font-serif font-bold" style={{ fontSize: size * 0.38 }}>{n}</span>
        <span className="mt-1 block font-semibold uppercase text-gold-soft" style={{ fontSize: Math.max(6, size * 0.065), letterSpacing: ".22em" }}>marmitas</span>
      </div>
    </div>
  );
}

function Chips({ p, big }: { p: StorePack; big?: boolean }) {
  const cls = `rounded-full border border-gold/40 text-[#E1CD96] ${big ? "px-3.5 py-1.5 text-[13px]" : "px-2.5 py-1 text-[11px]"}`;
  return (
    <div className="flex flex-wrap gap-2">
      {p.kcal ? <span className={cls}>{p.kcal} kcal</span> : null}
      {p.protein ? <span className={cls}>{p.protein} g proteína</span> : null}
    </div>
  );
}

function Price({ label, className = "" }: { label: string; className?: string }) {
  return <span className={`gold-text font-display font-light leading-none tracking-tight ${className}`}>{label}</span>;
}

function Sheet({ p, pending, error, onClose, onOrder }: { p: StorePack; pending: boolean; error: string; onClose: () => void; onOrder: () => void }) {
  const [shown, setShown] = useState(false);
  const menu = (p.menu || "").split("\n").map(x => x.trim()).filter(Boolean);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => { cancelAnimationFrame(id); window.removeEventListener("keydown", key); };
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={p.name} className="fixed inset-0 z-[100] flex items-end justify-center" onClick={onClose}
      style={{ background: shown ? "rgba(0,0,0,.72)" : "rgba(0,0,0,0)", transition: "background .35s ease" }}>
      <div onClick={e => e.stopPropagation()} className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[28px] border border-b-0 border-gold/40 bg-[#101010] px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-20px_60px_-20px_rgba(0,0,0,.9)]"
        style={{ transform: shown ? "none" : "translateY(100%)", transition: "transform .45s cubic-bezier(.2,.8,.2,1)" }}>
        <button type="button" aria-label="Fechar" onClick={onClose} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-neutral-400 hover:text-white"><X size={18} /></button>
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-neutral-600" />
        <div className="flex items-center gap-4">
          <Ornament n={p.quantity} size={76} photo={p.photoUrl} />
          <div className="min-w-0">
            <h3 className="font-display text-xl font-bold leading-tight">{p.name}</h3>
            <p className="mt-1 text-xs text-neutral-400">{p.quantity} marmitas · {p.unitLabel} por marmita</p>
          </div>
        </div>
        <div className="mt-4"><Chips p={p} big /></div>
        {p.description && <p className="mt-4 text-sm leading-relaxed text-neutral-400">{p.description}</p>}
        {menu.length > 0 && (
          <div className="mt-5">
            <div className="border-t border-white/10 pt-4 text-[11px] font-bold uppercase tracking-[.25em] text-gold-soft">Cardápio</div>
            <ul className="mt-2">
              {menu.map((m, i) => (
                <li key={i} className="flex gap-3 border-b border-white/[.07] py-2.5 text-sm text-neutral-200 last:border-0">
                  <span className="pt-0.5 text-[11px] font-semibold text-gold">{String(i + 1).padStart(2, "0")}</span><span>{m}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-5">
          <Price label={p.priceLabel} className="text-[40px]" />
          {p.saveLabel && <p className="mt-2 text-sm text-gold-soft">Você economiza {p.saveLabel}</p>}
        </div>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        <button type="button" disabled={pending} onClick={onOrder} className="btn-gold jg-shine mt-4 w-full !rounded-2xl !py-4 !text-base">
          {pending ? "Enviando…" : <>Quero este pack <ArrowRight size={18} /></>}
        </button>
      </div>
    </div>
  );
}

function Confirmed() {
  return (
    <div className="card flex items-center gap-4 p-4 animate-in">
      <svg viewBox="0 0 60 60" className="h-14 w-14 shrink-0" aria-hidden>
        <circle cx="30" cy="30" r="27" fill="none" stroke="#D6A84F" strokeWidth="2.5" strokeLinecap="round" className="jg-draw" style={{ "--len": 170 } as React.CSSProperties} />
        <path d="M18 31 L26 39 L42 22" fill="none" stroke="#F3D48B" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="jg-draw-2" />
      </svg>
      <div><p className="gold-text font-serif text-xl font-bold leading-tight">Pedido confirmado</p><p className="mt-1 text-sm text-neutral-400">Falta só o pagamento. Escolha como pagar abaixo.</p></div>
    </div>
  );
}

export default function MarmitasStore({ packs, orders }: { packs: StorePack[]; orders: StoreOrder[] }) {
  const [open, setOpen] = useState<StorePack | null>(null), [error, setError] = useState(""), [done, setDone] = useState(false), [pending, start] = useTransition();
  const ordersRef = useRef<HTMLDivElement>(null);
  const close = () => { if (!pending) { setOpen(null); setError(""); } };
  function order(p: StorePack) {
    start(async () => {
      const r = await orderPack(p.id).catch(() => ({ ok: false }));
      if (r.ok) { setOpen(null); setError(""); setDone(true); setTimeout(() => ordersRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 450); }
      else setError("Não foi possível pedir agora. Tente de novo.");
    });
  }
  return (
    <section className="space-y-3">
      {packs.length > 0 && <h2 className="text-xs font-semibold uppercase tracking-[.2em] text-gold-soft">Escolha seu pack</h2>}
      <ul className="space-y-3">
        {packs.map((p, i) => (
          <li key={p.id} className="jg-rise" style={{ animationDelay: `${i * 90}ms` }}>
            <button type="button" onClick={() => { setError(""); setDone(false); setOpen(p); }}
              className={`relative grid w-full grid-cols-[104px_1fr] overflow-hidden rounded-[22px] border bg-[#111] text-left transition active:scale-[.985] ${p.featured ? "border-gold" : "border-gold/[.18]"}`}>
              <div className="relative grid place-items-center border-r border-gold/15 py-4" style={{ background: "radial-gradient(90% 80% at 50% 50%, rgba(214,168,79,.22), transparent 75%)" }}>
                <Ornament n={p.quantity} size={84} photo={p.photoUrl} />
              </div>
              <div className="min-w-0 space-y-2 p-3.5">
                <div>
                  <p className="font-display text-base font-bold leading-tight">{p.name}</p>
                  <p className="text-xs text-neutral-400">{p.unitLabel} por marmita</p>
                </div>
                <Chips p={p} />
                <div className="flex items-end justify-between gap-2">
                  <Price label={p.priceLabel} className="text-[26px]" />
                  {(p.badge || p.savePct > 0) && <span className="shrink-0 rounded-full bg-gold-soft px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-black">{p.badge || `Economize ${p.savePct}%`}</span>}
                </div>
              </div>
            </button>
          </li>
        ))}
      </ul>
      {packs.length > 0 && <p className="text-xs text-neutral-500">Entrega a combinar com seu personal.</p>}
      {(done || orders.length > 0) && (
        <div ref={ordersRef} className="scroll-mt-4 space-y-3 pt-1">
          {done && <Confirmed />}
          {orders.length > 0 && (
            <div>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-[.2em] text-gold-soft">Meus pedidos</h2>
              <ul className="space-y-2">{orders.map(o => <OrderCard key={o.id} o={o} />)}</ul>
            </div>
          )}
        </div>
      )}
      {open && <Sheet p={open} pending={pending} error={error} onClose={close} onOrder={() => order(open)} />}
    </section>
  );
}
