import type { Metadata } from "next";
import Link from "next/link";
import { createServiceClient } from "@/lib/supabase/admin";
import { settleByNsu } from "@/lib/infinitepay";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pedido de marmitas", robots: { index: false, follow: false } };

export default async function Obrigado({ searchParams }: { searchParams: Promise<{ order_nsu?: string; slug?: string; transaction_nsu?: string }> }) {
  const { order_nsu, slug, transaction_nsu } = await searchParams;
  let paid = false;
  if (order_nsu && slug && transaction_nsu) paid = (await settleByNsu({ orderNsu: order_nsu, slug, transactionNsu: transaction_nsu }).catch(() => ({ ok: false }))).ok;
  let wa: string | null = null;
  const m = /^nm-([0-9a-f-]{36})$/i.exec(order_nsu || "");
  if (m) {
    const db = createServiceClient();
    const { data: o } = await db.from("nutrition_orders").select("admin_id").eq("id", m[1]).maybeSingle();
    const adminId = (o as { admin_id: string } | null)?.admin_id;
    if (adminId) { const { data: st } = await db.from("trainer_settings").select("whatsapp").eq("admin_id", adminId).maybeSingle(); const n = (st as { whatsapp: string | null } | null)?.whatsapp; if (n) wa = `https://wa.me/55${n.replace(/\D/g, "").replace(/^55/, "")}`; }
  }
  return (
    <main className="mx-auto grid min-h-screen max-w-lg place-items-center px-4">
      <div className="card w-full space-y-4 p-6 text-center">
        <svg viewBox="0 0 60 60" className="mx-auto h-20 w-20" aria-hidden>
          <circle cx="30" cy="30" r="27" fill="none" stroke="#D6A84F" strokeWidth="2.5" strokeLinecap="round" className="jg-draw" style={{ "--len": 170 } as React.CSSProperties} />
          <path d="M18 31 L26 39 L42 22" fill="none" stroke="#F3D48B" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="jg-draw-2" />
        </svg>
        <h1 className="gold-text font-serif text-2xl font-bold">{paid ? "Pagamento confirmado" : "Pedido recebido"}</h1>
        <p className="text-sm text-neutral-400">{paid ? "Obrigado! Vamos te chamar no WhatsApp para combinar a entrega ou a retirada." : "Assim que o pagamento for confirmado, vamos te chamar no WhatsApp para combinar a entrega ou a retirada."}</p>
        {wa && <a href={wa} className="btn-gold w-full">Falar no WhatsApp</a>}
        <Link href="/marmitas" className="btn-outline w-full">Voltar para as marmitas</Link>
      </div>
    </main>
  );
}
