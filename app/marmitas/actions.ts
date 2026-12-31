"use server";
import { createServiceClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/forms";
import type { PixData } from "@/lib/pix-infinitepay";
import { validateChoices } from "@/lib/marmita-choices";
import { effectivePrice } from "@/lib/marmitas";
import { todayISO } from "@/lib/format";
import { asDelivery, attachPix, deliveryFee } from "@/lib/marmita-order";

export type PublicOrderInput = { packId: string; delivery: string; name: string; phone: string; address: string; website?: string; method?: string; installments?: number; choices?: unknown };

/** Pedido de quem não é aluno (vem do Instagram). Sem login: valida tudo no servidor e limita abusos. */
export async function orderPublic(input: PublicOrderInput): Promise<{ ok: boolean; url?: string | null; error?: string; pix?: PixData & { total: number } }> {
  if (input.website) return { ok: true, url: null }; // campo-isca preenchido: robô
  if (!isUuid(input.packId)) return { ok: false, error: "Pack inválido." };
  const name = String(input.name || "").trim().slice(0, 80);
  const phone = String(input.phone || "").replace(/\D/g, "").replace(/^55/, "");
  const delivery = asDelivery(input.delivery);
  const address = String(input.address || "").trim().slice(0, 240);
  if (name.length < 2) return { ok: false, error: "Digite seu nome." };
  if (phone.length < 10 || phone.length > 11) return { ok: false, error: "Digite seu WhatsApp com DDD." };
  if (delivery === "entrega" && address.length < 8) return { ok: false, error: "Digite o endereço para a entrega." };
  const db = createServiceClient();
  const { data } = await db.from("nutrition_packs").select("id, admin_id, name, quantity, price, active, custom, promo_price, promo_until").eq("id", input.packId).maybeSingle();
  const p = data as { id: string; admin_id: string; name: string; quantity: number; price: number | string; active: boolean; custom: boolean; promo_price: number | string | null; promo_until: string | null } | null;
  if (!p || !p.active) return { ok: false, error: "Este pack não está disponível." };
  const price = effectivePrice(p, todayISO());
  let choices: { name: string; qty: number }[] | null = null;
  if (p.custom) { const v = await validateChoices(p.admin_id, p.quantity, input.choices); if (!v.ok) return { ok: false, error: v.error }; choices = v.choices; }
  const { data: part } = await db.from("nutrition_partner").select("enabled, status").eq("admin_id", p.admin_id).maybeSingle();
  const pt = part as { enabled: boolean; status: string } | null;
  if (!pt?.enabled || pt.status !== "aberto") return { ok: false, error: "As vendas estão fechadas no momento." };
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const [{ count: byPhone }, { count: all }] = await Promise.all([
    db.from("nutrition_orders").select("id", { count: "exact", head: true }).eq("customer_phone", phone).gte("created_at", hourAgo),
    db.from("nutrition_orders").select("id", { count: "exact", head: true }).is("student_id", null).gte("created_at", hourAgo)
  ]);
  if ((byPhone || 0) >= 5 || (all || 0) >= 60) return { ok: false, error: "Muitos pedidos agora. Tente novamente em alguns minutos." };
  const fee = delivery === "entrega" ? await deliveryFee(p.admin_id) : 0;
  const { data: ins, error } = await db.from("nutrition_orders").insert({ admin_id: p.admin_id, student_id: null, pack_id: p.id, pack_name: p.name, quantity: p.quantity, price, delivery_method: delivery, delivery_fee: fee, customer_name: name, customer_phone: phone, customer_address: delivery === "entrega" ? address : null, choices }).select("id").maybeSingle();
  const orderId = (ins as { id: string } | null)?.id;
  if (error || !orderId) return { ok: false, error: "Não foi possível criar o pedido agora. Tente de novo." };
  const pix = await attachPix({ orderId, packName: p.name, price: price, fee, name });
  if (!pix) await db.from("admin_alerts").upsert({ admin_id: p.admin_id, student_id: null, kind: "pedido_externo", title: `Novo pedido de marmitas: ${name}`, body: `${p.name} · WhatsApp ${phone} · sem Pix automático, combine direto`, url: "/admin/nutricao", ref: `mext-${orderId}` }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
  return { ok: true, pix: pix ? { ...pix, total: price + fee } : undefined };
}
