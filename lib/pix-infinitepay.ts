import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { cents as ipCents, createCheckoutLink, getHandle, siteOrigin } from "@/lib/infinitepay";

export type PixData = { refId: string; qr: string; qrB64: string | null; expiresAt: string };

/** Cria a cobrança Pix pela InfinitePay (Pix sem taxa): gera a página de pagamento deles e guarda o endereço em ip_link e mp_qr (começa com https://), com validade de 24 h.
 *  A baixa vem pelo aviso automático da InfinitePay (settleByNsu). Null se não deu certo. */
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
