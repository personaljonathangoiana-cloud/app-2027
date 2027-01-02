"use server";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/admin";
import { money } from "@/lib/format";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** A tela do Pix pergunta de tempos em tempos se o pagamento já caiu. O código do pedido/cobrança é um UUID impossível de adivinhar e só devolve "pago ou não". */
export async function checkPix(refId: string): Promise<{ paid: boolean }> {
  const m = new RegExp(`^(nm|pay)-(${UUID})$`, "i").exec(String(refId || ""));
  if (!m) return { paid: false };
  const db = createServiceClient();
  const id = m[2].toLowerCase();
  if (m[1].toLowerCase() === "nm") {
    const { data } = await db.from("nutrition_orders").select("status").eq("id", id).maybeSingle();
    const o = data as { status: string } | null;
    if (!o) return { paid: false };
    if (o.status !== "aguardando" && o.status !== "cancelado") return { paid: true };
    return { paid: false };
  }
  const { data } = await db.from("payments").select("status").eq("id", id).maybeSingle();
  const p = data as { status: string } | null;
  if (!p) return { paid: false };
  if (p.status === "paid") return { paid: true };
  return { paid: false };
}

/** O cliente toca em "Já paguei" no Pix copia e cola: o personal recebe um aviso no sino para conferir o extrato e confirmar. Não dá baixa sozinho. */
export async function informPixPaid(refId: string): Promise<{ ok: boolean }> {
  try {
    const m = new RegExp(`^(nm|pay)-(${UUID})$`, "i").exec(String(refId || ""));
    if (!m) return { ok: false };
    const db = createServiceClient();
    const id = m[2].toLowerCase();
    const now = new Date().toISOString();
    if (m[1].toLowerCase() === "nm") {
      const { data } = await db.from("nutrition_orders").select("id, admin_id, student_id, customer_name, pack_name, price, delivery_fee, status, student_paid_at").eq("id", id).maybeSingle();
      const o = data as { id: string; admin_id: string; student_id: string | null; customer_name: string | null; pack_name: string; price: number | string; delivery_fee: number | string | null; status: string; student_paid_at: string | null } | null;
      if (!o || o.status !== "aguardando") return { ok: false };
      if (!o.student_paid_at) await db.from("nutrition_orders").update({ student_paid_at: now }).eq("id", id);
      let who = o.customer_name || "Um cliente";
      if (o.student_id) { const { data: st } = await db.from("students").select("full_name").eq("id", o.student_id).maybeSingle(); who = (st as { full_name: string } | null)?.full_name || who; }
      await db.from("admin_alerts").upsert({
        admin_id: o.admin_id, student_id: o.student_id, kind: "pix_informado", title: `${who} informou o Pix das marmitas`,
        body: `${o.pack_name}, ${money(Number(o.price) + Number(o.delivery_fee || 0), true)}. Confira no extrato do banco e confirme o pedido.`,
        url: "/admin/nutricao", ref: `pix-informado-nm-${id}`
      }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
      revalidatePath("/admin/nutricao"); revalidatePath("/admin");
      return { ok: true };
    }
    const { data } = await db.from("payments").select("id, admin_id, student_id, amount, classes, status, student_informed_at").eq("id", id).maybeSingle();
    const p = data as { id: string; admin_id: string; student_id: string; amount: number | string; classes: number | null; status: string; student_informed_at: string | null } | null;
    if (!p || (p.status !== "pending" && p.status !== "overdue")) return { ok: false };
    if (!p.student_informed_at) await db.from("payments").update({ student_informed_at: now }).eq("id", id);
    const { data: st } = await db.from("students").select("full_name").eq("id", p.student_id).maybeSingle();
    const who = (st as { full_name: string } | null)?.full_name || "O aluno";
    await db.from("admin_alerts").upsert({
      admin_id: p.admin_id, student_id: p.student_id, kind: "pix_informado", title: `${who} informou um Pix de ${money(Number(p.amount), true)}`,
      body: `${p.classes ? `Pacote de ${p.classes} aulas. ` : ""}Confira no extrato do banco e toque em Receber no financeiro.`,
      url: `/admin/financeiro?aluno=${p.student_id}`, ref: `pix-informado-pay-${id}`
    }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
    revalidatePath("/admin/financeiro"); revalidatePath("/admin");
    return { ok: true };
  } catch { return { ok: false }; }
}
