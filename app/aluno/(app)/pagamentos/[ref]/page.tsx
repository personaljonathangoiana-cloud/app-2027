import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { getTrainerForStudent } from "@/lib/student-data";
import { fmtDate, money } from "@/lib/format";
import PrintButton from "@/components/print-button";

export const metadata = { title: "Recibo" };
export const dynamic = "force-dynamic";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

export default async function Receipt({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const m = new RegExp(`^([pm])-(${UUID})$`, "i").exec(ref);
  if (!m) notFound();
  const ctx = await requireStudent();
  const db = createServiceClient();
  let title = "", method = "Pix", when = "", amount = 0;
  const id = m[2].toLowerCase();
  if (m[1].toLowerCase() === "p") {
    const { data } = await db.from("payments").select("amount, classes, notes, paid_at, payment_method").eq("id", id).eq("student_id", ctx.student.id).eq("status", "paid").maybeSingle();
    const p = data as { amount: number | string; classes: number | null; notes: string | null; paid_at: string | null; payment_method: string | null } | null;
    if (!p) notFound();
    title = p.classes ? `Pacote de ${p.classes} aulas` : (p.notes || "Pagamento"); method = p.payment_method || "Pix"; when = p.paid_at || ""; amount = Number(p.amount);
  } else {
    const { data } = await db.from("nutrition_orders").select("pack_name, quantity, price, delivery_fee, paid_at, status").eq("id", id).eq("student_id", ctx.student.id).maybeSingle();
    const o = data as { pack_name: string; quantity: number; price: number | string; delivery_fee: number | string | null; paid_at: string | null; status: string } | null;
    if (!o || !o.paid_at || o.status === "aguardando" || o.status === "cancelado") notFound();
    title = `Marmitas: ${o.pack_name} (${o.quantity})`; when = o.paid_at ?? ""; amount = Number(o.price) + Number(o.delivery_fee || 0);
  }
  const trainer = await getTrainerForStudent(ctx.adminId);
  const date = fmtDate(when, { dateStyle: "long", timeZone: "America/Sao_Paulo" });
  const rows: [string, string][] = [["Aluno", ctx.student.full_name], ["Descrição", title], ["Forma de pagamento", method], ["Data do pagamento", date]];
  return (
    <div className="space-y-4 animate-in">
      <Link href="/aluno/pagamentos" className="inline-flex items-center gap-1 text-sm text-neutral-400 print:hidden"><ArrowLeft size={15} /> Meus pagamentos</Link>
      <article className="rounded-2xl bg-white p-5 text-black">
        <p className="text-xs font-semibold uppercase tracking-[.2em] text-neutral-500">Recibo de pagamento</p>
        <p className="mt-1 text-lg font-bold">{trainer.display_name || trainer.brand_name}</p>
        <p className="mt-4 text-3xl font-light">{money(amount, true)}</p>
        <dl className="mt-4 divide-y divide-neutral-200 text-sm">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-neutral-500">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
        </dl>
        <p className="mt-4 text-xs text-neutral-500">Recibo nº {id.slice(0, 8).toUpperCase()}. Pagamento recebido, obrigado!</p>
      </article>
      <PrintButton />
    </div>
  );
}
