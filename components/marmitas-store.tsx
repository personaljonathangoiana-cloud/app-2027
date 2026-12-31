"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Copy, ExternalLink, X } from "lucide-react";
import { newOrderPix, orderPack } from "@/app/aluno/nutricao/actions";
import { orderPublic } from "@/app/marmitas/actions";
import PixPanel from "@/components/pix-panel";
import { maskBrPhone, normalizeBrPhone } from "@/lib/quick-signup-shared";
import { ORDER_BADGE, ORDER_LABEL, type OrderStatus } from "@/lib/marmitas";

export type StorePack = { id: string; name: string; quantity: number; price: number; priceLabel: string; unitLabel: string; description: string | null; photoUrl: string | null; kcal: number | null; protein: number | null; menu: string | null; badge: string | null; featured: boolean; custom?: boolean; savePct: number; saveLabel: string | null; oldPriceLabel?: string | null; promoPct?: number; promoUntil?: string | null };
export type StoreDish = { id: string; name: string; detail: string | null };
export type StoreOrder = { id: string; packName: string; quantity: number; choicesLabel?: string; priceLabel: string; status: OrderStatus; paid: boolean; pix: string | null; payUrl: string | null; deliveryLabel: string; mpQr?: string | null; mpQrB64?: string | null };

function OrderCard({ o }: { o: StoreOrder }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [fresh, setFresh] = useState<{ qr: string; qrB64: string | null } | null>(null), [gen, setGen] = useState(false), [genErr, setGenErr] = useState(false);
  async function newPix() { setGen(true); setGenErr(false); const r = await newOrderPix(o.id).catch(() => ({ ok: false, pix: undefined })); setGen(false); if (r.ok && r.pix) setFresh({ qr: r.pix.qr, qrB64: r.pix.qrB64 }); else setGenErr(true); }
  async function copy() {
    if (!o.pix) return;
    try { await navigator.clipboard.writeText(o.pix); } catch { const t = document.createElement("textarea"); t.value = o.pix; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch { /* ignore */ } t.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 2500);
  }
  return (
    <li className="rounded-xl border border-neutral-800 bg-black/40 p-3">
      <div className="flex items-start justify-between gap-2">
        <div><p className="text-sm font-semibold">{o.packName}</p><p className="text-xs text-neutral-400">{o.quantity} marmitas · {o.priceLabel} · {o.deliveryLabel}</p>{o.choicesLabel && <p className="mt-1 text-xs text-gold-light">{o.choicesLabel}</p>}</div>
        <span className={ORDER_BADGE[o.status]}>{ORDER_LABEL[o.status]}</span>
      </div>
      {o.status === "aguardando" && o.mpQr && <div className="mt-3"><PixPanel refId={`nm-${o.id}`} qr={o.mpQr} qrB64={o.mpQrB64 ?? null} amountLabel={o.priceLabel} onPaid={() => router.refresh()} /></div>}
      {o.status === "aguardando" && !o.mpQr && fresh && <div className="mt-3"><PixPanel refId={`nm-${o.id}`} qr={fresh.qr} qrB64={fresh.qrB64} amountLabel={o.priceLabel} onPaid={() => router.refresh()} /></div>}
      {o.status === "aguardando" && !o.mpQr && !fresh && (
        <div className="mt-3 space-y-2">
          <button type="button" disabled={gen} onClick={() => void newPix()} className="btn-gold btn-sm w-full">{gen ? "Gerando…" : "Gerar novo Pix"}</button>
          {genErr && <p className="text-xs text-red-300">Não foi possível gerar agora. Tente de novo em instantes.</p>}
          {o.payUrl && <a href={o.payUrl} className="btn-gold btn-sm jg-shine w-full"><ExternalLink size={14} /> Pagar agora (Pix ou cartão)</a>}
          {o.pix && <button type="button" onClick={() => void copy()} className={`${o.payUrl ? "btn-outline" : "btn-gold"} btn-sm w-full`}>{copied ? <><Check size={15} /> Copiado!</> : <><Copy size={15} /> Copiar Pix copia e cola</>}</button>}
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

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
type OrderInput = { delivery: "entrega" | "retirada"; name: string; phone: string; address: string; website: string; method: "pix" | "cartao"; installments: number; choices?: { dishId: string; qty: number }[] };

function Sheet({ p, dishes, fee, cardOptions, publicMode, pending, error, onClose, onOrder }: { p: StorePack; dishes: StoreDish[]; fee: number; cardOptions: { n: number; pct: number }[]; publicMode: boolean; pending: boolean; error: string; onClose: () => void; onOrder: (d: OrderInput) => void }) {
  const [shown, setShown] = useState(false);
  const [delivery, setDelivery] = useState<"entrega" | "retirada">("entrega");
  const [name, setName] = useState(""), [phone, setPhone] = useState(""), [address, setAddress] = useState(""), [website, setWebsite] = useState("");
  const [method, setMethod] = useState<"pix" | "cartao">("pix");
  const [inst, setInst] = useState(1);
  const cardPct = (cardOptions.find(o => o.n === inst) || cardOptions[0] || { n: 1, pct: 0 }).pct;
  const [localErr, setLocalErr] = useState("");
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [qty, setQty] = useState<Record<string, number>>({});
  const picked = Object.values(qty).reduce((a: number, b: number) => a + b, 0);
  const left = p.quantity - picked;
  const bump = (id: string, d: number) => { setLocalErr(""); setQty(q => { const n = (q[id] || 0) + d; if (n < 0 || (d > 0 && picked >= p.quantity)) return q; return { ...q, [id]: n }; }); };
  const equal = () => { const n = dishes.length; if (!n) return; const b = Math.floor(p.quantity / n), r = p.quantity - b * n; setQty(Object.fromEntries(dishes.map((d, i) => [d.id, b + (i < r ? 1 : 0)]))); setLocalErr(""); };
  const menu = (p.menu || "").split("\n").map(x => x.trim()).filter(Boolean);
  const base = p.price + (delivery === "entrega" ? fee : 0);
  const cardFee = method === "cartao" && cardPct > 0 ? Math.round((base / (1 - cardPct / 100) - base) * 100) / 100 : 0;
  const total = base + cardFee;
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => { cancelAnimationFrame(id); window.removeEventListener("keydown", key); };
  }, [onClose]);
  function submit() {
    setLocalErr("");
    if (p.custom && picked !== p.quantity) return setLocalErr(left > 0 ? `Faltam ${left} marmita${left > 1 ? "s" : ""} para completar o pack.` : "Escolha as marmitas do pack.");
    if (publicMode) {
      const ph = phone.replace(/\D/g, "").replace(/^55/, "");
      if (name.trim().length < 2) return setLocalErr("Digite seu nome.");
      if (ph.length < 10 || ph.length > 11) return setLocalErr("Digite seu WhatsApp com DDD.");
      if (delivery === "entrega" && address.trim().length < 8) return setLocalErr("Digite o endereço para a entrega.");
    }
    onOrder({ delivery, name, phone, address, website, method, installments: method === "cartao" ? inst : 1, choices: p.custom ? Object.entries(qty).filter(([, n]) => n > 0).map(([dishId, n]) => ({ dishId, qty: n })) : undefined });
  }
  const opt = (v: "entrega" | "retirada", title: string, sub: string) => {
    const sel = delivery === v;
    return (
      <button type="button" onClick={() => setDelivery(v)} aria-pressed={sel}
        className={`relative rounded-[18px] border-2 p-3.5 text-left transition ${sel ? "border-gold bg-gold/10" : "border-white/10 bg-[#141414]"}`}>
        <span className={`absolute right-3 top-3 grid h-4 w-4 place-items-center rounded-full border ${sel ? "border-gold" : "border-neutral-600"}`}>{sel && <span className="h-2 w-2 rounded-full bg-gold" />}</span>
        <span className={`block font-display text-base font-bold ${sel ? "text-white" : "text-neutral-300"}`}>{title}</span>
        <span className={`mt-0.5 block text-xs ${sel ? "text-gold-light" : "text-neutral-500"}`}>{sub}</span>
      </button>
    );
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={p.name} className="fixed inset-0 z-[100] flex items-end justify-center" onClick={onClose}
      style={{ background: shown ? "rgba(0,0,0,.72)" : "rgba(0,0,0,0)", transition: "background .35s ease" }}>
      <div onClick={e => e.stopPropagation()} className="relative max-h-[94dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[28px] border border-b-0 border-gold/40 bg-[#101010] px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-20px_60px_-20px_rgba(0,0,0,.9)]"
        style={{ transform: shown ? "none" : "translateY(100%)", transition: "transform .45s cubic-bezier(.2,.8,.2,1)" }}>
        <button type="button" aria-label="Fechar" onClick={onClose} className="tap absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-neutral-400 hover:text-white"><X size={18} /></button>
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
        {p.custom && (
          <div className="mt-5">
            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              <span className="text-[11px] font-bold uppercase tracking-[.25em] text-gold-soft">Escolha as suas marmitas</span>
              <span className={`text-sm font-semibold ${left === 0 ? "text-gold-light" : "text-neutral-300"}`}>{picked} de {p.quantity}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gold transition-all" style={{ width: `${Math.min(100, (picked / p.quantity) * 100)}%` }} /></div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={equal} className="rounded-full border border-gold/40 px-3 py-1.5 text-xs text-gold-light">Dividir igual</button>
              <button type="button" onClick={() => { setQty({}); setLocalErr(""); }} className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-neutral-300">Limpar</button>
            </div>
            {dishes.length === 0 ? <p className="mt-3 text-sm text-neutral-400">Os pratos ainda não foram cadastrados.</p> : (
              <ul className="mt-3 space-y-2">
                {dishes.map(d => {
                  const n = qty[d.id] || 0;
                  return (
                    <li key={d.id} className={`flex items-center gap-3 rounded-2xl border p-3 ${n > 0 ? "border-gold/70 bg-gold/[.07]" : "border-white/10 bg-[#141414]"}`}>
                      <div className="min-w-0 flex-1"><p className="text-sm font-medium leading-snug">{d.name}</p>{d.detail && <p className="text-xs text-neutral-500">{d.detail}</p>}</div>
                      <div className="flex items-center gap-2">
                        <button type="button" aria-label={`Tirar uma ${d.name}`} disabled={n === 0} onClick={() => bump(d.id, -1)} className="tap grid h-9 w-9 place-items-center rounded-full border border-gold/60 text-lg text-gold-light disabled:opacity-30">−</button>
                        <span className="w-6 text-center text-base font-semibold">{n}</span>
                        <button type="button" aria-label={`Adicionar uma ${d.name}`} disabled={left === 0} onClick={() => bump(d.id, 1)} className="tap grid h-9 w-9 place-items-center rounded-full border border-gold/60 text-lg text-gold-light disabled:opacity-30">+</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
        {!p.custom && menu.length > 0 && (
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
        <div className="mt-5 border-t border-white/10 pt-5">
          {p.oldPriceLabel && <p className="text-base text-neutral-500 line-through">{p.oldPriceLabel}</p>}
          <Price label={p.priceLabel} className="text-[40px]" />
          {p.oldPriceLabel && <p className="mt-2 text-sm font-semibold text-gold-light">Promoção, {p.promoPct}% de desconto{p.promoUntil ? `, até ${p.promoUntil.split("-").reverse().slice(0, 2).join("/")}` : ""}</p>}
          {p.saveLabel && <p className="mt-2 text-sm text-gold-soft">Você economiza {p.saveLabel}</p>}
        </div>
        <div className="mt-5">
          <div className="text-[11px] font-bold uppercase tracking-[.25em] text-gold-soft">Receber o pedido</div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {opt("entrega", "Entrega", `+ ${brl(fee)}`)}
            {opt("retirada", "Retirar", "Sem taxa")}
          </div>
          <p className="mt-3 text-xs text-neutral-500">{delivery === "entrega" ? "Entrega combinada pelo WhatsApp." : "Retirada combinada depois pelo WhatsApp."}</p>
        </div>
        {cardOptions.length > 0 && <div className="mt-5">
          <div className="text-[11px] font-bold uppercase tracking-[.25em] text-gold-soft">Forma de pagamento</div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {(["pix", "cartao"] as const).map(v => {
              const sel = method === v;
              return (
                <button key={v} type="button" onClick={() => setMethod(v)} aria-pressed={sel}
                  className={`relative rounded-[18px] border-2 p-3.5 text-left transition ${sel ? "border-gold bg-gold/10" : "border-white/10 bg-[#141414]"}`}>
                  <span className={`absolute right-3 top-3 grid h-4 w-4 place-items-center rounded-full border ${sel ? "border-gold" : "border-neutral-600"}`}>{sel && <span className="h-2 w-2 rounded-full bg-gold" />}</span>
                  <span className={`block font-display text-base font-bold ${sel ? "text-white" : "text-neutral-300"}`}>{v === "pix" ? "Pix" : "Cartão"}</span>
                  <span className={`mt-0.5 block text-xs ${sel ? "text-gold-light" : "text-neutral-500"}`}>{v === "pix" ? "Sem taxa" : cardPct > 0 ? `+ taxa de ${String(cardPct).replace(".", ",")}%` : "Sem taxa"}</span>
                </button>
              );
            })}
          </div>
          {method === "cartao" && cardOptions.length > 1 && (
            <label className="mt-3 block"><span className="label">Parcelas</span>
              <select value={inst} onChange={e => setInst(Number(e.target.value))} className="input">
                {cardOptions.map(o => <option key={o.n} value={o.n}>{o.n === 1 ? "À vista (1x)" : `${o.n}x`} · taxa de {String(o.pct).replace(".", ",")}%</option>)}
              </select>
            </label>
          )}
          {method === "cartao" && cardOptions.length <= 1 && <p className="mt-3 text-xs text-neutral-500">Cartão à vista. Escolha 1x na página de pagamento.</p>}
        </div>}
        {publicMode && (
          <div className="mt-4 space-y-3">
            <label className="block"><span className="label">Seu nome</span><input value={name} onChange={e => setName(e.target.value)} className="input" autoComplete="name" maxLength={80} /></label>
            <label className="block"><span className="label">WhatsApp com DDD</span><input value={phone} onChange={e => setPhone(maskBrPhone(e.target.value))} onBlur={() => setPhoneTouched(true)} className={`input ${phoneTouched && phone.trim() !== "" && !normalizeBrPhone(phone) ? "!border-red-500/60" : ""}`} inputMode="tel" autoComplete="tel" placeholder="(11) 99999-9999" maxLength={20} />{phoneTouched && phone.trim() !== "" && !normalizeBrPhone(phone) && <span className="mt-1 block text-xs text-red-300" role="alert">Confira o número: DDD + telefone, por exemplo (11) 99999-8888.</span>}</label>
            {delivery === "entrega" && <label className="block"><span className="label">Endereço da entrega</span><textarea value={address} onChange={e => setAddress(e.target.value)} className="input min-h-[72px]" autoComplete="street-address" maxLength={240} placeholder="Rua, número, bairro e complemento" /></label>}
            <input value={website} onChange={e => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" name="website" />
          </div>
        )}
        <div className="mt-5 space-y-1.5 border-t border-white/10 pt-4 text-sm">
          <div className="flex justify-between text-neutral-400"><span>Pack</span><span className="text-neutral-200">{brl(p.price)}</span></div>
          <div className="flex justify-between text-neutral-400"><span>{delivery === "entrega" ? "Entrega" : "Retirada"}</span><span className="text-neutral-200">{delivery === "entrega" ? brl(fee) : "Sem taxa"}</span></div>
          {cardFee > 0 && <div className="flex justify-between text-neutral-400"><span>Taxa do cartão</span><span className="text-neutral-200">{brl(cardFee)}</span></div>}
          <div className="flex items-baseline justify-between pt-2"><span className="font-medium">Total</span><Price label={brl(total)} className="text-[34px]" /></div>
        </div>
        <div className="sticky bottom-0 z-10 -mx-5 mt-4 -mb-[calc(1.5rem+env(safe-area-inset-bottom))] border-t border-white/10 bg-[#101010] px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
          {(localErr || error) && <p className="mb-2 text-sm text-red-300">{localErr || error}</p>}
          <button type="button" disabled={pending} onClick={submit} className="btn-gold jg-shine w-full !rounded-2xl !py-4 !text-base">
            {pending ? "Abrindo o pagamento…" : <>{p.custom ? "Quero montar este pack" : "Quero este pack"} <ArrowRight size={18} /></>}
          </button>
        </div>
      </div>
    </div>
  );
}

function Confirmed({ paid, text }: { paid?: boolean; text?: string }) {
  return (
    <div className="card flex items-center gap-4 p-4 animate-in">
      <svg viewBox="0 0 60 60" className="h-14 w-14 shrink-0" aria-hidden>
        <circle cx="30" cy="30" r="27" fill="none" stroke="#D6A84F" strokeWidth="2.5" strokeLinecap="round" className="jg-draw" style={{ "--len": 170 } as React.CSSProperties} />
        <path d="M18 31 L26 39 L42 22" fill="none" stroke="#F3D48B" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="jg-draw-2" />
      </svg>
      <div><p className="gold-text font-serif text-xl font-bold leading-tight">{paid ? "Pagamento confirmado" : "Pedido confirmado"}</p><p className="mt-1 text-sm text-neutral-400">{text || (paid ? "Recebemos seu pagamento. Combinamos a entrega ou retirada pelo WhatsApp." : "Falta só o pagamento. Escolha como pagar abaixo.")}</p></div>
    </div>
  );
}

export default function MarmitasStore({ packs, customPacks = [], dishes = [], orders, deliveryFee, cardOptions = [], publicMode = false, paidNow = false }: { packs: StorePack[]; customPacks?: StorePack[]; dishes?: StoreDish[]; orders: StoreOrder[]; deliveryFee: number; cardOptions?: { n: number; pct: number }[]; publicMode?: boolean; paidNow?: boolean }) {
  const [open, setOpen] = useState<StorePack | null>(null), [error, setError] = useState(""), [done, setDone] = useState(false), [redirecting, setRedirecting] = useState(false), [pending, start] = useTransition();
  const router = useRouter();
  const [pixNow, setPixNow] = useState<{ refId: string; qr: string; qrB64: string | null; total: number } | null>(null), [paidLocal, setPaidLocal] = useState(false);
  const ordersRef = useRef<HTMLDivElement>(null);
  const busy = pending || redirecting;
  const close = () => { if (!busy) { setOpen(null); setError(""); } };
  function order(p: StorePack, d: OrderInput) {
    start(async () => {
      const r: { ok: boolean; url?: string | null; error?: string; pix?: { refId: string; qr: string; qrB64: string | null; total: number } } = publicMode ? await orderPublic({ packId: p.id, delivery: d.delivery, name: d.name, phone: d.phone, address: d.address, website: d.website, method: d.method, installments: d.installments, choices: d.choices }).catch(() => ({ ok: false, url: null, error: "" }))
        : await orderPack(p.id, d.delivery, d.method, d.installments, d.choices).catch(() => ({ ok: false, url: null }));
      if (r.ok && r.url) { setRedirecting(true); window.location.href = r.url; return; }
      if (r.ok && r.pix) { setOpen(null); setError(""); setPixNow(r.pix); setPaidLocal(false); setTimeout(() => ordersRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 450); return; }
      if (r.ok) { setOpen(null); setError(""); setDone(true); setTimeout(() => ordersRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 450); }
      else setError(r.error || "Não foi possível pedir agora. Tente de novo.");
    });
  }
  const renderPack = (p: StorePack, i: number) => (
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
                  <div>{p.oldPriceLabel && <p className="text-xs text-neutral-500 line-through">{p.oldPriceLabel}</p>}<Price label={p.priceLabel} className="text-[26px]" /></div>
                  {(p.oldPriceLabel || p.badge || p.savePct > 0) && <span className="shrink-0 rounded-full bg-gold-soft px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-black">{p.oldPriceLabel ? `Promoção ${p.promoPct}% off` : p.badge || `Economize ${p.savePct}%`}</span>}
                </div>
              </div>
            </button>
          </li>
  );
  return (
    <section className="space-y-3">
      {(paidNow || paidLocal) && <Confirmed paid />}
      {packs.length > 0 && <h2 className="text-xs font-semibold uppercase tracking-[.2em] text-gold-soft">Escolha seu pack</h2>}
      <ul className="space-y-3">{packs.map(renderPack)}</ul>
      {customPacks.length > 0 && (
        <>
          <h2 className="pt-2 text-xs font-semibold uppercase tracking-[.2em] text-gold-soft">Marmitas personalizadas</h2>
          <p className="text-xs text-neutral-400">Você escolhe quais pratos vêm no seu pack.</p>
          <ul className="space-y-3">{customPacks.map(renderPack)}</ul>
        </>
      )}
      {packs.length + customPacks.length > 0 && <p className="text-xs text-neutral-500">{publicMode ? "Pagamento por Pix. Entrega ou retirada combinada pelo WhatsApp." : "Entrega a combinar com seu personal."}</p>}
      {pixNow && !paidLocal && (
        <div ref={ordersRef} className="scroll-mt-4 space-y-2">
          <p className="text-sm text-neutral-300">Pedido feito! Falta só pagar com Pix.</p>
          <PixPanel refId={pixNow.refId} qr={pixNow.qr} qrB64={pixNow.qrB64} amountLabel={brl(pixNow.total)} onPaid={() => { setPaidLocal(true); setPixNow(null); router.refresh(); }} />
        </div>
      )}
      {(done || (!publicMode && orders.length > 0)) && (
        <div ref={pixNow ? undefined : ordersRef} className="scroll-mt-4 space-y-3 pt-1">
          {done && <Confirmed text={publicMode ? "Recebemos o seu pedido. Vamos te chamar no WhatsApp para combinar o pagamento." : undefined} />}
          {!publicMode && orders.length > 0 && (
            <div>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-[.2em] text-gold-soft">Meus pedidos</h2>
              <ul className="space-y-2">{orders.map(o => <OrderCard key={o.id} o={o} />)}</ul>
            </div>
          )}
        </div>
      )}
      {open && <Sheet p={open} dishes={dishes} fee={deliveryFee} cardOptions={cardOptions} publicMode={publicMode} pending={busy} error={error} onClose={close} onOrder={d => order(open, d)} />}
    </section>
  );
}
