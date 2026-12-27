import Link from "next/link";
import { ChevronRight, Receipt } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { fmtDate, money } from "@/lib/format";

export const metadata = { title: "Meus pagamentos" };
export const dynamic = "force-dynamic";

type Line = { ref: string; title: string; when: string; amount: number };

export default async function MyPayments() {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const [{ data: pays }, { data: ords }] = await Promise.all([
    db.from("payments").select("id, amount, classes, notes, paid_at").eq("student_id", ctx.student.id).eq("status", "paid").gt("amount", 0).order("paid_at", { ascending: false }).limit(60),
    db.from("nutrition_orders").select("id, pack_name, price, delivery_fee, paid_at").eq("student_id", ctx.student.id).not("status", "in", "(aguardando,cancelado)").not("paid_at", "is", null).order("paid_at", { ascending: false }).limit(60)
  ]);
  const lines: Line[] = [
    ...((pays || []) as { id: string; amount: number | string; classes: number | null; notes: string | null; paid_at: string | null }[]).map(p => ({ ref: `p-${p.id}`, title: p.classes ? `Pacote de ${p.classes} aulas` : (p.notes || "Pagamento"), when: p.paid_at || "", amount: Number(p.amount) })),
    ...((ords || []) as { id: string; pack_name: string; price: number | string; delivery_fee: number | string | null; paid_at: string | null }[]).map(o => ({ ref: `m-${o.id}`, title: `Marmitas: ${o.pack_name}`, when: o.paid_at || "", amount: Number(o.price) + Number(o.delivery_fee || 0) }))
  ].sort((a, b) => b.when.localeCompare(a.when));
  return (
    <div className="space-y-4 animate-in">
      <h1 className="font-display text-2xl font-bold">Meus pagamentos</h1>
      {lines.length === 0
        ? <p className="card p-4 text-sm text-neutral-400">Quando você fizer um pagamento, o recibo aparece aqui.</p>
        : <ul className="space-y-2">{lines.map(l => (
          <li key={l.ref}>
            <Link href={`/aluno/pagamentos/${l.ref}`} className="card flex items-center gap-3 p-3.5">
              <span className="icon-tile !h-10 !w-10"><Receipt size={18} /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{l.title}</span><span className="block text-xs text-neutral-400">{fmtDate(l.when, { dateStyle: "short", timeZone: "America/Sao_Paulo" })}</span></span>
              <span className="text-sm font-semibold gold-text">{money(l.amount, true)}</span>
              <ChevronRight size={16} className="text-neutral-500" />
            </Link>
          </li>
        ))}</ul>}
    </div>
  );
}
