import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { asPayMethod, cardSurcharge, cents, createCheckoutLink, getCardOptions, getHandle, optionFor, siteOrigin } from "@/lib/infinitepay";

export type Delivery = "entrega" | "retirada";
export const asDelivery = (v: unknown): Delivery => (v === "entrega" ? "entrega" : "retirada");

/** Taxa de entrega configurada (padrão R$ 10,00). */
export async function deliveryFee(adminId: string): Promise<number> {
  const { data } = await createServiceClient().from("trainer_settings").select("marmita_delivery_fee").eq("admin_id", adminId).maybeSingle();
  const v = Number((data as { marmita_delivery_fee: number | string | null } | null)?.marmita_delivery_fee);
  return Number.isFinite(v) && v >= 0 ? v : 10;
}

/** Cria a página de pagamento do pedido e guarda o endereço dela. Devolve null se a InfinitePay não estiver disponível. */
export async function attachCheckout(o: { orderId: string; adminId: string; packName: string; price: number; fee: number; method?: string; installments?: number; name?: string | null; phone?: string | null; returnPath: string }): Promise<string | null> {
  const handle = await getHandle(o.adminId);
  if (!handle) return null;
  const origin = await siteOrigin();
  const opts = await getCardOptions(o.adminId);
  const method = opts.length ? asPayMethod(o.method) : "pix";
  const opt = optionFor(opts, o.installments);
  const card = method === "cartao" ? cardSurcharge(o.price + o.fee, opt.pct) : 0;
  const items = [{ description: o.packName.slice(0, 80), price: cents(o.price), quantity: 1 }, ...(o.fee > 0 ? [{ description: "Taxa de entrega", price: cents(o.fee), quantity: 1 }] : []), ...(card > 0 ? [{ description: opt.n > 1 ? `Taxa do cartão (${opt.n}x)` : "Taxa do cartão", price: cents(card), quantity: 1 }] : [])];
  const url = await createCheckoutLink({ handle, orderNsu: `nm-${o.orderId}-${method === "cartao" ? `c${opt.n}` : "p"}`, items, redirectUrl: `${origin}${o.returnPath}`, webhookUrl: `${origin}/api/webhooks/infinitepay`, customerName: o.name, customerPhone: o.phone });
  if (url) await createServiceClient().from("nutrition_orders").update({ ip_link: url }).eq("id", o.orderId);
  return url;
}

export { getCardOptions };

/** Cria o Pix (InfinitePay) do pedido. Null se não foi possível: aí o aluno ainda tem o Pix copia e cola do personal. */
export async function attachPix(o: { orderId: string; packName: string; price: number; fee: number; name?: string | null }) {
  const { createPixFor } = await import("@/lib/pix-infinitepay");
  return createPixFor({ kind: "nm", id: o.orderId, amount: o.price + o.fee, description: `Marmitas: ${o.packName}`, name: o.name });
}
