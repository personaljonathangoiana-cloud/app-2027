import "server-only";
import { headers } from "next/headers";
import { createServiceClient } from "@/lib/supabase/admin";
import { notifyStudents } from "@/lib/notify";
import { money } from "@/lib/format";

const API = "https://api.checkout.infinitepay.io";

export const cents = (v: number | string) => Math.round(Number(v) * 100);
/** Taxa do cartão (% que o InfinitePay cobra do personal), repassada ao cliente quando ele escolhe cartão. */
export async function getCardFeePct(adminId: string): Promise<number> {
  const { data } = await createServiceClient().from("trainer_settings").select("card_fee_pct").eq("admin_id", adminId).maybeSingle();
  const v = Number((data as { card_fee_pct: number | string | null } | null)?.card_fee_pct);
  return Number.isFinite(v) && v >= 0 && v < 30 ? v : 4.2;
}
export type CardOption = { n: number; pct: number };
/** Opções de cartão: sempre 1x; as parcelas só entram com o parcelamento ativado (trainer_settings.installments_enabled) e a taxa de cada parcela preenchida em card_fee_table, ex.: {"2":6.1,"3":7.3}. */
export async function getCardOptions(adminId: string): Promise<CardOption[]> {
  const { data } = await createServiceClient().from("trainer_settings").select("card_fee_pct, installments_enabled, card_fee_table, card_enabled").eq("admin_id", adminId).maybeSingle();
  const d = data as { card_fee_pct: number | string | null; installments_enabled: boolean | null; card_fee_table: Record<string, number | string> | null; card_enabled: boolean | null } | null;
  if (!d?.card_enabled) return []; // só Pix por enquanto: ligue com trainer_settings.card_enabled = true
  const p1 = Number(d?.card_fee_pct);
  const out: CardOption[] = [{ n: 1, pct: Number.isFinite(p1) && p1 >= 0 && p1 < 30 ? p1 : 4.2 }];
  if (d?.installments_enabled && d.card_fee_table && typeof d.card_fee_table === "object") {
    for (let n = 2; n <= 12; n++) { const v = Number(d.card_fee_table[String(n)]); if (Number.isFinite(v) && v > 0 && v < 60) out.push({ n, pct: v }); }
  }
  return out;
}
export const optionFor = (opts: CardOption[], n: unknown): CardOption => opts.find(o => o.n === Number(n)) || opts[0] || { n: 1, pct: 0 };

/** Valor extra para que o personal receba o valor cheio depois da taxa do cartão (em reais, 2 casas). */
export function cardSurcharge(base: number, pct: number): number {
  if (!(base > 0) || !(pct > 0)) return 0;
  return Math.round((base / (1 - pct / 100) - base) * 100) / 100;
}
export type PayMethod = "pix" | "cartao";
export const asPayMethod = (v: unknown): PayMethod => (v === "cartao" ? "cartao" : "pix");

export type IpItem = { description: string; price: number; quantity: number };

/** Endereço público do app (usado para o retorno do cliente e para o aviso automático de pagamento). */
export async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "jgperformance.vercel.app";
  const proto = h.get("x-forwarded-proto") || "https";
  return `${proto}://${host}`;
}

function findUrl(v: unknown, depth = 0): string | null {
  if (depth > 4 || v == null) return null;
  if (typeof v === "string") return /^https:\/\//i.test(v) ? v : null;
  if (Array.isArray(v)) { for (const x of v) { const r = findUrl(x, depth + 1); if (r) return r; } return null; }
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    for (const k of ["url", "link", "checkout_url", "checkoutUrl", "payment_url", "paymentUrl"]) { const r = findUrl(o[k], depth + 1); if (r) return r; }
    for (const k of Object.keys(o)) { const r = findUrl(o[k], depth + 1); if (r) return r; }
  }
  return null;
}

/** Cria a página de pagamento (Pix ou cartão) de um pedido. Devolve o endereço, ou null se a InfinitePay não respondeu.
 *  Nome, telefone e e-mail do aluno já vão preenchidos, para a página pedir o mínimo. Se existir a chave de integração (INFINITEPAY_API_KEY, só na Vercel), também desliga o pedido de endereço de entrega. */
export async function createCheckoutLink(p: { handle: string; orderNsu: string; items: IpItem[]; redirectUrl: string; webhookUrl: string; customerName?: string | null; customerPhone?: string | null; customerEmail?: string | null }): Promise<string | null> {
  try {
    const digits = (p.customerPhone || "").replace(/\D/g, "").replace(/^55/, "");
    const customer: Record<string, string> = {};
    if (p.customerName) customer.name = p.customerName.slice(0, 80);
    if (digits.length === 10 || digits.length === 11) customer.phone_number = `+55${digits}`;
    const mail = (p.customerEmail || "").trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) && mail.length <= 120) customer.email = mail;
    const apiKey = process.env.INFINITEPAY_API_KEY || "";
    const base = { handle: p.handle, order_nsu: p.orderNsu, items: p.items, redirect_url: p.redirectUrl, webhook_url: p.webhookUrl, ...(Object.keys(customer).length ? { customer } : {}) };
    const call = async (body: Record<string, unknown>) => {
      const res = await fetch(`${API}/links`, {
        method: "POST", headers: { "Content-Type": "application/json", ...(apiKey ? { "X-Api-Key": apiKey } : {}) }, cache: "no-store", signal: AbortSignal.timeout(12_000), body: JSON.stringify(body)
      });
      return { ok: res.ok, status: res.status, txt: await res.text() };
    };
    let r = await call(apiKey ? { ...base, options: { require_delivery_address: false } } : base);
    if (!r.ok && apiKey) r = await call(base); // se a chave ou a opção forem recusadas, tenta o link comum
    if (!r.ok) { console.error("[infinitepay] criar link falhou", r.status, r.txt.slice(0, 300)); return null; }
    let json: unknown = null;
    try { json = JSON.parse(r.txt); } catch { /* resposta fora do padrão */ }
    const url = findUrl(json);
    if (!url) console.error("[infinitepay] resposta sem endereço", r.txt.slice(0, 300));
    return url;
  } catch (e) { console.error("[infinitepay] erro ao criar link", e); return null; }
}

export type PaymentCheck = { paid: boolean; amount: number; paidAmount: number; method: string | null };
/** Pergunta à InfinitePay se o pagamento foi feito. O aviso automático não tem assinatura, então tudo é confirmado aqui. */
export async function paymentCheck(p: { handle: string; orderNsu: string; transactionNsu: string; slug: string }): Promise<PaymentCheck> {
  const res = await fetch(`${API}/payment_check`, {
    method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(12_000),
    body: JSON.stringify({ handle: p.handle, order_nsu: p.orderNsu, transaction_nsu: p.transactionNsu, slug: p.slug })
  });
  const j = (await res.json().catch(() => ({}))) as { success?: boolean; paid?: boolean; amount?: number; paid_amount?: number; capture_method?: string };
  return { paid: res.ok && j.success !== false && j.paid === true, amount: Number(j.amount || 0), paidAmount: Number(j.paid_amount || 0), method: j.capture_method || null };
}

export async function getHandle(adminId: string): Promise<string | null> {
  const { data } = await createServiceClient().from("trainer_settings").select("infinitepay_handle").eq("admin_id", adminId).maybeSingle();
  const h = (data as { infinitepay_handle: string | null } | null)?.infinitepay_handle?.trim().replace(/^\$/, "");
  return h || null;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const METHOD: Record<string, string> = { pix: "Pix", credit_card: "Cartão de crédito", debit_card: "Cartão de débito" };

/** Confirma um pagamento (pedido de marmitas ou renovação) junto à InfinitePay e dá baixa sozinho. Pode ser chamado várias vezes. */
export async function settleByNsu(p: { orderNsu: string; slug: string; transactionNsu: string }): Promise<{ ok: boolean; kind?: "pedido" | "renovacao"; studentId?: string | null }> {
  const m = new RegExp(`^(nm|pay)-(${UUID})(?:-(?:p|c\\d*))?$`, "i").exec(p.orderNsu);
  if (!m || !p.slug || !p.transactionNsu) return { ok: false };
  const kind = m[1].toLowerCase() === "nm" ? "pedido" : "renovacao";
  const id = m[2].toLowerCase();
  const db = createServiceClient();
  const now = new Date().toISOString();

  if (kind === "pedido") {
    const { data } = await db.from("nutrition_orders").select("id, admin_id, student_id, pack_name, quantity, price, delivery_fee, delivery_method, status, customer_name").eq("id", id).maybeSingle();
    const o = data as { id: string; admin_id: string; student_id: string | null; pack_name: string; quantity: number; price: number | string; delivery_fee: number | string; delivery_method: string; status: string; customer_name: string | null } | null;
    if (!o) return { ok: false };
    if (o.status !== "aguardando" && o.status !== "cancelado") return { ok: true, kind, studentId: o.student_id };
    const handle = await getHandle(o.admin_id); if (!handle) return { ok: false };
    const chk = await paymentCheck({ handle, orderNsu: p.orderNsu, transactionNsu: p.transactionNsu, slug: p.slug });
    const total = Number(o.price) + Number(o.delivery_fee || 0);
    if (!chk.paid || chk.amount < cents(total) - 1) { if (chk.paid) console.error("[infinitepay] valor menor que o pedido", p.orderNsu, chk.amount, cents(total)); return { ok: false }; }
    const { data: upd } = await db.from("nutrition_orders").update({ status: "pago", paid_at: now, student_paid_at: now, ip_slug: p.slug, ip_transaction: p.transactionNsu, capture_method: chk.method, updated_at: now })
      .eq("id", id).in("status", ["aguardando", "cancelado"]).select("id").maybeSingle();
    if (upd) {
      let who = o.customer_name || "Cliente";
      if (o.student_id) { const { data: st } = await db.from("students").select("full_name").eq("id", o.student_id).maybeSingle(); who = (st as { full_name: string } | null)?.full_name || "Aluno"; }
      await db.from("admin_alerts").upsert({ admin_id: o.admin_id, student_id: o.student_id, kind: "pedido_pago", title: `Pedido de marmitas pago: ${who}`, body: `${o.pack_name} · ${money(total, true)} · ${o.delivery_method === "entrega" ? "Entrega" : "Retirada (combinar pelo WhatsApp)"}`, url: "/admin/nutricao", ref: `mpago-${id}` }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
      if (o.student_id) await notifyStudents(o.admin_id, [o.student_id], { title: "🧾 Pagamento confirmado", body: "Recebemos o pagamento do seu pedido de marmitas. Obrigado!", kind: "pagamento", url: `/aluno/pagamentos/m-${id}`, ref: `mpago-${id}` });
    }
    return { ok: true, kind, studentId: o.student_id };
  }

  const { data } = await db.from("payments").select("id, admin_id, student_id, amount, classes, status").eq("id", id).maybeSingle();
  const pay = data as { id: string; admin_id: string; student_id: string; amount: number | string; classes: number | null; status: string } | null;
  if (!pay) return { ok: false };
  if (pay.status === "paid") return { ok: true, kind, studentId: pay.student_id };
  const handle = await getHandle(pay.admin_id); if (!handle) return { ok: false };
  const chk = await paymentCheck({ handle, orderNsu: p.orderNsu, transactionNsu: p.transactionNsu, slug: p.slug });
  if (!chk.paid || chk.amount < cents(pay.amount) - 1) { if (chk.paid) console.error("[infinitepay] valor menor que a cobrança", p.orderNsu, chk.amount, cents(pay.amount)); return { ok: false }; }
  const { data: upd } = await db.from("payments").update({ status: "paid", paid_at: now, payment_method: METHOD[chk.method || ""] || "Pix", ip_slug: p.slug, ip_transaction: p.transactionNsu })
    .eq("id", id).in("status", ["pending", "overdue"]).select("id").maybeSingle();
  if (upd) {
    const { data: st } = await db.from("students").select("full_name").eq("id", pay.student_id).maybeSingle();
    const who = (st as { full_name: string } | null)?.full_name || "Aluno";
    await db.from("admin_alerts").upsert({ admin_id: pay.admin_id, student_id: pay.student_id, kind: "renovacao_paga", title: `Renovação paga pelo app: ${who}`, body: `${money(pay.amount, true)}${pay.classes ? ` · ${pay.classes} aulas` : ""}`, url: `/admin/alunos/${pay.student_id}`, ref: `ippay-${id}` }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
    await notifyStudents(pay.admin_id, [pay.student_id], { title: "🧾 Pagamento recebido", body: "Obrigado!", kind: "pagamento", url: `/aluno/pagamentos/p-${id}`, ref: `paid-${id}` });
  }
  return { ok: true, kind, studentId: pay.student_id };
}
