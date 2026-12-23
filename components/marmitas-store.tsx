"use client";
import { useState, useTransition } from "react";
import { Check, Copy, ExternalLink, UtensilsCrossed, Flame, Beef } from "lucide-react";
import { orderPack, orderPaid } from "@/app/aluno/nutricao/actions";
import { ORDER_BADGE, ORDER_LABEL, type OrderStatus } from "@/lib/marmitas";

export type StorePack = { id: string; name: string; quantity: number; priceLabel: string; unitLabel: string; description: string | null; photoUrl: string | null; kcal: number | null; protein: number | null; menu: string | null; badge: string | null; featured: boolean; savePct: number };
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

export default function MarmitasStore({ packs, orders }: { packs: StorePack[]; orders: StoreOrder[] }) {
  const [msg, setMsg] = useState(""), [pending, start] = useTransition();
  return (
    <section className="space-y-3">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-gold-soft">Escolha seu pack</h2>
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {packs.map(p => {
          const menu = (p.menu || "").split("\n").map(x => x.trim()).filter(Boolean);
          return (
            <div key={p.id} className={`card w-[72%] max-w-[280px] shrink-0 snap-start overflow-hidden ${p.featured ? "!border-gold" : ""}`}>
              <div className="relative h-32 overflow-hidden" style={{ background: "radial-gradient(80% 90% at 50% 25%, rgba(214,168,79,.22), transparent 70%), linear-gradient(180deg,#14110b,#0a0a0a)" }}>
                {p.photoUrl
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={p.photoUrl} alt={p.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                  : <div className="absolute inset-0 grid place-items-center text-gold/60"><UtensilsCrossed size={38} strokeWidth={1.4} /></div>}
                <span className="absolute left-2.5 top-2.5 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gold-light">{p.quantity} marmitas</span>
                {(p.badge || p.savePct > 0) && <span className="absolute right-2.5 top-2.5 rounded-full bg-gold-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-black">{p.badge || `Economize ${p.savePct}%`}</span>}
              </div>
              <div className="space-y-2 p-3.5">
                <div>
                  <p className="font-display text-base font-bold leading-tight">{p.name}</p>
                  <p className="text-xs text-neutral-400">{p.unitLabel} cada{p.badge && p.savePct > 0 ? ` · economize ${p.savePct}%` : ""}</p>
                </div>
                {(p.kcal || p.protein) && (
                  <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-neutral-300">
                    {p.kcal ? <span className="inline-flex items-center gap-1"><Flame size={12} className="text-gold" /> {p.kcal} kcal</span> : null}
                    {p.protein ? <span className="inline-flex items-center gap-1"><Beef size={12} className="text-gold" /> {p.protein} g proteína</span> : null}
                    <span className="text-neutral-500">por marmita</span>
                  </p>
                )}
                {p.description && <p className="text-sm text-neutral-300">{p.description}</p>}
                {menu.length > 0 && (
                  <details className="rounded-lg border border-neutral-800 bg-black/40">
                    <summary className="cursor-pointer list-none px-3 py-2 text-xs font-semibold text-gold-light">Ver cardápio</summary>
                    <ul className="space-y-1 px-3 pb-3 text-xs text-neutral-300">{menu.map((m, i) => <li key={i} className="flex gap-2"><span className="text-gold">•</span>{m}</li>)}</ul>
                  </details>
                )}
                <p className="font-display text-xl font-bold text-gold-light">{p.priceLabel}</p>
                <button type="button" disabled={pending} className="btn-gold btn-sm w-full"
                  onClick={() => start(async () => { const r = await orderPack(p.id).catch(() => ({ ok: false })); setMsg(r.ok ? "Pedido criado! Veja abaixo como pagar." : "Não foi possível pedir agora. Tente de novo."); })}>Quero este pack</button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-neutral-500">Entrega a combinar com seu personal.</p>
      {msg && <p className="text-xs text-gold-light">{msg}</p>}
      {orders.length > 0 && (
        <div>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold-soft">Meus pedidos</h2>
          <ul className="space-y-2">{orders.map(o => <OrderCard key={o.id} o={o} />)}</ul>
        </div>
      )}
    </section>
  );
}
