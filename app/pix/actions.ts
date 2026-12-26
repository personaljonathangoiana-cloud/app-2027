"use server";
import { createServiceClient } from "@/lib/supabase/admin";
import { settleMp } from "@/lib/mercadopago";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** A tela do Pix pergunta de tempos em tempos se o pagamento já caiu. O código do pedido/cobrança é um UUID impossível de adivinhar e só devolve "pago ou não". */
export async function checkPix(refId: string): Promise<{ paid: boolean }> {
  const m = new RegExp(`^(nm|pay)-(${UUID})$`, "i").exec(String(refId || ""));
  if (!m) return { paid: false };
  const db = createServiceClient();
  const id = m[2].toLowerCase();
  if (m[1].toLowerCase() === "nm") {
    const { data } = await db.from("nutrition_orders").select("status, mp_payment_id").eq("id", id).maybeSingle();
    const o = data as { status: string; mp_payment_id: string | null } | null;
    if (!o) return { paid: false };
    if (o.status !== "aguardando" && o.status !== "cancelado") return { paid: true };
    return { paid: o.mp_payment_id ? (await settleMp(o.mp_payment_id).catch(() => ({ ok: false }))).ok : false };
  }
  const { data } = await db.from("payments").select("status, mp_payment_id").eq("id", id).maybeSingle();
  const p = data as { status: string; mp_payment_id: string | null } | null;
  if (!p) return { paid: false };
  if (p.status === "paid") return { paid: true };
  return { paid: p.mp_payment_id ? (await settleMp(p.mp_payment_id).catch(() => ({ ok: false }))).ok : false };
}
