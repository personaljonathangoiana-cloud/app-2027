"use client";
import { useState, useTransition } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { orderPack, orderPaid } from "@/app/aluno/nutricao/actions";
import { ORDER_BADGE, ORDER_LABEL, type OrderStatus } from "@/lib/marmitas";

export type StorePack = { id: string; name: string; quantity: number; priceLabel: string; unitLabel: string; description: string | null };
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
      <div className="space-y-2">
        {packs.map(p => (
          <div key={p.id} className="card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="font-semibold">{p.name}</p><p className="text-xs text-neutral-400">{p.quantity} marmitas · {p.unitLabel} cada</p></div>
              <p className="font-display text-lg font-bold text-gold-light">{p.priceLabel}</p>
            </div>
            {p.description && <p className="mt-2 text-sm text-neutral-300">{p.description}</p>}
            <button type="button" disabled={pending} className="btn-gold btn-sm mt-3 w-full"
              onClick={() => start(async () => { const r = await orderPack(p.id).catch(() => ({ ok: false })); setMsg(r.ok ? "Pedido criado! Veja abaixo como pagar." : "Não foi possível pedir agora. Tente de novo."); })}>Quero este pack</button>
          </div>
        ))}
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
