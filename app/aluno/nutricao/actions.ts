"use server";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/admin";
import { requireStudent } from "@/lib/student-session";
import { isUuid } from "@/lib/forms";
import { money } from "@/lib/format";
import { choicesLabel, effectivePrice } from "@/lib/marmitas";
import { todayISO } from "@/lib/format";
import { validateChoices } from "@/lib/marmita-choices";
import type { PixData } from "@/lib/pix-infinitepay";
import { asDelivery, attachPix, deliveryFee } from "@/lib/marmita-order";

/** O aluno registra interesse nas marmitas fitness: o personal vê a lista e recebe uma mensagem. */
export async function showInterest(): Promise<{ ok: boolean }> {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const { error } = await db.from("nutrition_interest").insert({ admin_id: ctx.adminId, student_id: ctx.student.id });
  if (!error) await db.from("messages").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, sender: "student", body: "Tenho interesse nas marmitas fitness (pack)." });
  revalidatePath("/aluno/nutricao"); revalidatePath("/admin/nutricao");
  return { ok: !error || error.code === "23505" };
}

/** O aluno pede um pack. O preço e a taxa vêm sempre do banco, nunca do navegador. */
export async function orderPack(packId: string, deliveryChoice?: string, payMethod?: string, installments?: number, rawChoices?: unknown): Promise<{ ok: boolean; error?: string; url?: string | null; pix?: PixData & { total: number } }> {
  const ctx = await requireStudent();
  if (!isUuid(packId)) return { ok: false };
  const db = createServiceClient();
  const { data } = await db.from("nutrition_packs").select("id, name, quantity, price, active, custom, promo_price, promo_until").eq("id", packId).eq("admin_id", ctx.adminId).maybeSingle();
  const p = data as { id: string; name: string; quantity: number; price: number | string; active: boolean; custom: boolean; promo_price: number | string | null; promo_until: string | null } | null;
  if (!p || !p.active) return { ok: false };
  const price = effectivePrice(p, todayISO());
  let choices: { name: string; qty: number }[] | null = null;
  if (p.custom) { const v = await validateChoices(ctx.adminId, p.quantity, rawChoices); if (!v.ok) return { ok: false, error: v.error }; choices = v.choices; }
  const delivery = asDelivery(deliveryChoice);
  const fee = delivery === "entrega" ? await deliveryFee(ctx.adminId) : 0;
  // um pedido em aberto do mesmo pack é substituído pelo novo (o cliente pode ter mudado entrega/retirada)
  await db.from("nutrition_orders").update({ status: "cancelado", updated_at: new Date().toISOString() }).eq("student_id", ctx.student.id).eq("pack_id", p.id).eq("status", "aguardando");
  const { data: ins, error } = await db.from("nutrition_orders").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, pack_id: p.id, pack_name: p.name, quantity: p.quantity, price, delivery_method: delivery, delivery_fee: fee, choices }).select("id").maybeSingle();
  const orderId = (ins as { id: string } | null)?.id;
  if (error || !orderId) return { ok: false };
  const pix = await attachPix({ orderId, packName: p.name, price: price, fee, name: ctx.student.full_name });
  await db.from("messages").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, sender: "student", body: `Fiz um pedido de marmitas: ${p.name} (${p.quantity} marmitas, ${money(price + fee, true)}, ${delivery === "entrega" ? "entrega" : "retirada"})${choices ? `. Escolhas: ${choicesLabel(choices)}` : ""}.` });
  revalidatePath("/aluno/nutricao"); revalidatePath("/admin/nutricao"); revalidatePath("/admin");
  return { ok: true, pix: pix ? { ...pix, total: price + fee } : undefined };
}

/** O aluno avisa que pagou; a confirmação do pagamento continua sendo do personal. */
export async function orderPaid(orderId: string): Promise<{ ok: boolean }> {
  const ctx = await requireStudent();
  if (!isUuid(orderId)) return { ok: false };
  const db = createServiceClient();
  const { data } = await db.from("nutrition_orders").update({ student_paid_at: new Date().toISOString() }).eq("id", orderId).eq("student_id", ctx.student.id).eq("status", "aguardando").is("student_paid_at", null).select("pack_name, price").maybeSingle();
  const o = data as { pack_name: string; price: number | string } | null;
  if (o) await db.from("messages").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, sender: "student", body: `Paguei o pedido de marmitas (${o.pack_name}, ${money(o.price, true)}). Pode conferir?` });
  revalidatePath("/aluno/nutricao"); revalidatePath("/admin/nutricao"); revalidatePath("/admin");
  return { ok: !!o };
}

/** Pix vencido (vale 24 h): gera um novo para o mesmo pedido em aberto. */
export async function newOrderPix(orderId: string): Promise<{ ok: boolean; pix?: PixData }> {
  const ctx = await requireStudent();
  if (!isUuid(orderId)) return { ok: false };
  const db = createServiceClient();
  const { data } = await db.from("nutrition_orders").select("id, pack_name, price, delivery_fee").eq("id", orderId).eq("student_id", ctx.student.id).eq("status", "aguardando").maybeSingle();
  const o = data as { id: string; pack_name: string; price: number | string; delivery_fee: number | string | null } | null;
  if (!o) return { ok: false };
  const pix = await attachPix({ orderId: o.id, packName: o.pack_name, price: Number(o.price), fee: Number(o.delivery_fee || 0), name: ctx.student.full_name });
  revalidatePath("/aluno/nutricao");
  return pix ? { ok: true, pix } : { ok: false };
}
