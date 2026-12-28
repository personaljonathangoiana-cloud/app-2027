import "server-only";
import crypto from "node:crypto";
import { createServiceClient } from "@/lib/supabase/admin";
import { notifyStudents } from "@/lib/notify";
import { money } from "@/lib/format";
import { cents as ipCents, createCheckoutLink, getHandle, siteOrigin } from "@/lib/infinitepay";

const API = "https://api.mercadopago.com";
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const cents = (v: number | string) => Math.round(Number(v) * 100);
const token = () => process.env.MERCADOPAGO_ACCESS_TOKEN || "";

export const mpEnabled = () => !!token();

export type PixData = { refId: string; qr: string; qrB64: string | null; expiresAt: string };
type MpPayment = { id: number | string; status: string; external_reference: string | null; transaction_amount: number; point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string } }; date_of_expiration?: string };

async function mp(path: string, init: RequestInit & { idem?: string } = {}): Promise<{ ok: boolean; status: number; json: unknown }> {
  const { idem, ...rest } = init;
  const r = await fetch(`${API}${path}`, { ...rest, headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", ...(idem ? { "X-Idempotency-Key": idem } : {}), ...(rest.headers || {}) }, cache: "no-store" });
  let json: unknown = null; try { json = await r.json(); } catch { /* ignore */ }
  return { ok: r.ok, status: r.status, json };
}

export async function getPayment(id: string): Promise<MpPayment | null> {
  if (!mpEnabled() || !/^\d{3,20}$/.test(id)) return null;
  const r = await mp(`/v1/payments/${id}`);
  return r.ok ? (r.json as MpPayment) : null;
}

/** Cria a cobrança Pix pela InfinitePay (Pix sem taxa): gera a página de pagamento deles e guarda o endereço em ip_link e mp_qr (começa com https://), com validade de 24 h.
 *  A baixa vem pelo aviso automático da InfinitePay (settleByNsu). O código do Mercado Pago abaixo continua no app, desligado. Null se não deu certo. */
export async function createPixFor(p: { kind: "nm" | "pay"; id: string; amount: number; description: string; name?: string | null }): Promise<PixData | null> {
  if (!(p.amount > 0)) return null;
  const table = p.kind === "nm" ? "nutrition_orders" : "payments";
  const refId = `${p.kind}-${p.id}`;
  try {
    const db = createServiceClient();
    const { data } = await db.from(table).select(p.kind === "nm" ? "admin_id, student_id, customer_name, customer_phone" : "admin_id, student_id").eq("id", p.id).maybeSingle();
    const row = data as { admin_id: string; student_id?: string | null; customer_name?: string | null; customer_phone?: string | null } | null;
    if (!row) return null;
    let cName = p.name || row.customer_name || null, cPhone = row.customer_phone || null, cMail: string | null = null;
    if (row.student_id) {
      const { data: st } = await db.from("students").select("full_name, phone, email").eq("id", row.student_id).maybeSingle();
      const sd = st as { full_name: string | null; phone: string | null; email: string | null } | null;
      cName = cName || sd?.full_name || null; cPhone = cPhone || sd?.phone || null; cMail = sd?.email || null;
    }
    const handle = await getHandle(row.admin_id);
    if (!handle) return null;
    const origin = await siteOrigin();
    const back = p.kind === "pay" ? "/aluno/inicio?pago=1" : row.student_id ? "/aluno/nutricao?pago=1" : "/marmitas/obrigado";
    const url = await createCheckoutLink({
      handle, orderNsu: refId, items: [{ description: `Jonathan Goiana Performance e Saúde - ${p.description}`.slice(0, 80), price: ipCents(p.amount), quantity: 1 }],
      redirectUrl: `${origin}${back}`, webhookUrl: `${origin}/api/webhooks/infinitepay`, customerName: cName, customerPhone: cPhone, customerEmail: cMail
    });
    if (!url) return null;
    const expires = new Date(Date.now() + 24 * 3_600_000);
    await db.from(table).update({ ip_link: url, mp_payment_id: null, mp_qr: url, mp_qr_b64: null, mp_expires_at: expires.toISOString() }).eq("id", p.id);
    return { refId, qr: url, qrB64: null, expiresAt: expires.toISOString() };
  } catch (e) { console.error("[infinitepay] erro ao criar o Pix", e); return null; }
}

/** (Desligado) Pix do Mercado Pago, guardado para o caso de voltarmos a usá-lo. */
export async function createPixMercadoPago(p: { kind: "nm" | "pay"; id: string; amount: number; description: string; name?: string | null }): Promise<PixData | null> {
  if (!mpEnabled() || !(p.amount > 0)) return null;
  const table = p.kind === "nm" ? "nutrition_orders" : "payments";
  const refId = `${p.kind}-${p.id}`;
  const origin = await siteOrigin();
  const expires = new Date(Date.now() + 24 * 3_600_000);
  try {
    const r = await mp("/v1/payments", {
      method: "POST", idem: crypto.randomUUID(),
      body: JSON.stringify({
        transaction_amount: Math.round(p.amount * 100) / 100, description: `Jonathan Goiana Performance e Saúde - ${p.description}`.slice(0, 120), payment_method_id: "pix",
        payer: { email: "cliente@jgperformance.vercel.app", first_name: (p.name || "Cliente").split(" ")[0].slice(0, 40) },
        external_reference: refId, notification_url: `${origin}/api/webhooks/mercadopago`, date_of_expiration: expires.toISOString().replace("Z", "+00:00")
      })
    });
    if (!r.ok) { console.error("[mercadopago] criar pix falhou", r.status, JSON.stringify(r.json).slice(0, 400)); return null; }
    const pay = r.json as MpPayment;
    const td = pay.point_of_interaction?.transaction_data;
    if (!td?.qr_code) { console.error("[mercadopago] resposta sem qr_code"); return null; }
    const db = createServiceClient();
    await db.from(table).update({ mp_payment_id: String(pay.id), mp_qr: td.qr_code, mp_qr_b64: td.qr_code_base64 || null, mp_expires_at: expires.toISOString() }).eq("id", p.id);
    return { refId, qr: td.qr_code, qrB64: td.qr_code_base64 || null, expiresAt: expires.toISOString() };
  } catch (e) { console.error("[mercadopago] erro", e); return null; }
}

/** Confere a assinatura do aviso (x-signature) com a assinatura secreta do painel. */
export function validSignature(headers: Headers, dataId: string): boolean {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return true; // sem segredo configurado: a confirmação continua sendo feita direto no Mercado Pago
  const sig = headers.get("x-signature") || "", reqId = headers.get("x-request-id") || "";
  const ts = /(?:^|,)\s*ts=([^,]+)/.exec(sig)?.[1], v1 = /(?:^|,)\s*v1=([^,]+)/.exec(sig)?.[1];
  if (!ts || !v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${reqId};ts:${ts};`;
  const h = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
  try { return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(v1)); } catch { return false; }
}

/** Confirma um pagamento direto no Mercado Pago e dá baixa (pedido de marmitas ou renovação). Pode ser chamado várias vezes. */
export async function settleMp(paymentId: string): Promise<{ ok: boolean }> {
  const pay = await getPayment(paymentId);
  if (!pay || pay.status !== "approved") return { ok: false };
  const m = new RegExp(`^(nm|pay)-(${UUID})$`, "i").exec(pay.external_reference || "");
  if (!m) return { ok: false };
  const kind = m[1].toLowerCase(), id = m[2].toLowerCase();
  const paid = cents(pay.transaction_amount);
  const db = createServiceClient();
  const now = new Date().toISOString();

  if (kind === "nm") {
    const { data } = await db.from("nutrition_orders").select("id, admin_id, student_id, pack_name, price, delivery_fee, delivery_method, status, customer_name").eq("id", id).maybeSingle();
    const o = data as { id: string; admin_id: string; student_id: string | null; pack_name: string; price: number | string; delivery_fee: number | string; delivery_method: string; status: string; customer_name: string | null } | null;
    if (!o) return { ok: false };
    if (o.status !== "aguardando" && o.status !== "cancelado") return { ok: true };
    const total = Number(o.price) + Number(o.delivery_fee || 0);
    if (paid < cents(total) - 1) { console.error("[mercadopago] valor menor que o pedido", id, paid, cents(total)); return { ok: false }; }
    const { data: upd } = await db.from("nutrition_orders").update({ status: "pago", paid_at: now, student_paid_at: now, capture_method: "pix", mp_payment_id: String(pay.id), updated_at: now }).eq("id", id).in("status", ["aguardando", "cancelado"]).select("id").maybeSingle();
    if (upd) {
      let who = o.customer_name || "Cliente";
      if (o.student_id) { const { data: st } = await db.from("students").select("full_name").eq("id", o.student_id).maybeSingle(); who = (st as { full_name: string } | null)?.full_name || "Aluno"; }
      await db.from("admin_alerts").upsert({ admin_id: o.admin_id, student_id: o.student_id, kind: "pedido_pago", title: `Pedido de marmitas pago: ${who}`, body: `${o.pack_name} · ${money(total, true)} · ${o.delivery_method === "entrega" ? "Entrega" : "Retirada (combinar pelo WhatsApp)"}`, url: "/admin/nutricao", ref: `mpago-${id}` }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
      if (o.student_id) await notifyStudents(o.admin_id, [o.student_id], { title: "🧾 Pagamento confirmado", body: "Recebemos o pagamento do seu pedido de marmitas. Obrigado!", kind: "pagamento", url: `/aluno/pagamentos/m-${id}`, ref: `mpago-${id}` });
    }
    return { ok: true };
  }

  const { data } = await db.from("payments").select("id, admin_id, student_id, amount, classes, status").eq("id", id).maybeSingle();
  const p = data as { id: string; admin_id: string; student_id: string; amount: number | string; classes: number | null; status: string } | null;
  if (!p) return { ok: false };
  if (p.status === "paid") return { ok: true };
  if (paid < cents(p.amount) - 1) { console.error("[mercadopago] valor menor que a cobrança", id, paid, cents(p.amount)); return { ok: false }; }
  const { data: upd } = await db.from("payments").update({ status: "paid", paid_at: now, payment_method: "Pix", mp_payment_id: String(pay.id) }).eq("id", id).in("status", ["pending", "overdue"]).select("id").maybeSingle();
  if (upd) {
    const { data: st } = await db.from("students").select("full_name").eq("id", p.student_id).maybeSingle();
    const who = (st as { full_name: string } | null)?.full_name || "Aluno";
    await db.from("admin_alerts").upsert({ admin_id: p.admin_id, student_id: p.student_id, kind: "renovacao_paga", title: `Renovação paga pelo app: ${who}`, body: `${money(p.amount, true)}${p.classes ? ` · ${p.classes} aulas` : ""}`, url: `/admin/alunos/${p.student_id}`, ref: `ippay-${id}` }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
    await notifyStudents(p.admin_id, [p.student_id], { title: "🧾 Pagamento recebido", body: "Obrigado!", kind: "pagamento", url: `/aluno/pagamentos/p-${id}`, ref: `paid-${id}` });
  }
  return { ok: true };
}
