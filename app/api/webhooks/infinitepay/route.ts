import { NextResponse } from "next/server";
import { settleByNsu } from "@/lib/infinitepay";

export const dynamic = "force-dynamic";

/** Aviso automático da InfinitePay. Não confiamos no conteúdo: cada aviso é confirmado de novo na InfinitePay (payment_check). */
export async function POST(req: Request) {
  try {
    const b = (await req.json()) as Record<string, unknown>;
    const orderNsu = String(b.order_nsu || ""), slug = String(b.invoice_slug || b.slug || ""), tx = String(b.transaction_nsu || "");
    if (!orderNsu) return NextResponse.json({ ok: false }, { status: 400 });
    const r = await settleByNsu({ orderNsu, slug, transactionNsu: tx });
    return NextResponse.json({ ok: r.ok });
  } catch (e) {
    console.error("[infinitepay] webhook", e);
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
