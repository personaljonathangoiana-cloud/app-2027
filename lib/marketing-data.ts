import "server-only";
import type { ServerSupabase } from "@/lib/auth";
import { getClassBalance } from "@/lib/class-balance";
import { spDateOf, todayISO } from "@/lib/format";

export type RenewalItem = { id: string; name: string; phone: string | null; left: number; total: number };
export type ReactivationItem = { id: string; name: string; phone: string | null; status: string; lastClass: string | null; daysAgo: number | null };

/** Alunos com pacote acabando/concluído e alunos para reativar (sem aula há 30+ dias ou inativos). */
export async function getOpportunities(supabase: ServerSupabase) {
  const { data: stu } = await supabase.from("students").select("id, full_name, phone, status");
  const students = (stu || []) as { id: string; full_name: string; phone: string | null; status: string }[];
  const active = students.filter(x => x.status === "active");
  const { data: cks } = await supabase.from("student_checkins").select("student_id, checked_in_at");
  const last = new Map<string, string>();
  for (const c of (cks || []) as { student_id: string; checked_in_at: string }[]) if (!last.has(c.student_id) || c.checked_in_at > last.get(c.student_id)!) last.set(c.student_id, c.checked_in_at);

  const renewals: RenewalItem[] = [];
  await Promise.all(active.map(async st => {
    const b = await getClassBalance(supabase, st.id).catch(() => null);
    if (b?.hasPackages) { const left = Math.max(0, b.credits - b.used); if (left <= 2) renewals.push({ id: st.id, name: st.full_name, phone: st.phone, left, total: b.credits }); }
  }));
  renewals.sort((a, b) => a.left - b.left);

  const today = new Date(todayISO() + "T00:00:00Z").getTime();
  const reactivation: ReactivationItem[] = [];
  for (const st of students) {
    const l = last.get(st.id) || null;
    const daysAgo = l ? Math.floor((today - new Date(spDateOf(l) + "T00:00:00Z").getTime()) / 86_400_000) : null;
    if (st.status !== "active" || (daysAgo !== null && daysAgo > 30)) reactivation.push({ id: st.id, name: st.full_name, phone: st.phone, status: st.status, lastClass: l, daysAgo });
  }
  reactivation.sort((a, b) => (a.daysAgo ?? 9999) - (b.daysAgo ?? 9999));
  return { renewals, reactivation, activeCount: active.length };
}

/** Preço médio por tamanho de pacote, a partir dos pagamentos já lançados. */
export async function getPriceList(supabase: ServerSupabase) {
  const { data } = await supabase.from("payments").select("classes, amount").gt("classes", 0).neq("status", "cancelled");
  const g = new Map<number, number[]>();
  for (const p of (data || []) as { classes: number; amount: number | string }[]) g.set(p.classes, [...(g.get(p.classes) || []), Number(p.amount)]);
  return [...g.entries()].map(([classes, a]) => ({ classes, avg: a.reduce((t, x) => t + x, 0) / a.length })).sort((x, y) => x.classes - y.classes);
}
