import { NextResponse } from "next/server";
import { settleMp, validSignature } from "@/lib/mercadopago";

export const dynamic = "force-dynamic";

/** Aviso automático do Mercado Pago. Não confiamos no aviso: o pagamento é conferido de novo direto no Mercado Pago antes da baixa. */
export async function POST(req: Request) {
  try {
    const url = new URL(req.url);
    let body: { type?: string; action?: string; data?: { id?: string | number } } = {};
    try { body = await req.json(); } catch { /* aviso sem corpo */ }
    const dataId = String(url.searchParams.get("data.id") || body.data?.id || "");
    const type = String(body.type || url.searchParams.get("type") || url.searchParams.get("topic") || "");
    if (!validSignature(req.headers, dataId)) return NextResponse.json({ ok: false }, { status: 401 });
    if (!dataId || (type && type !== "payment")) return NextResponse.json({ ok: true });
    const r = await settleMp(dataId);
    return NextResponse.json({ ok: r.ok });
  } catch (e) {
    console.error("[mercadopago] webhook", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export async function GET() { return NextResponse.json({ ok: true }); }
