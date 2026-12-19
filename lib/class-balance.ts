import "server-only";
import type { ServerSupabase } from "@/lib/auth";

export type ClassBalance = { credits: number; used: number; remaining: number; hasPackages: boolean; adjust: number };

/**
 * Saldo de aulas: soma das aulas dos pagamentos PAGOS (campo "Aulas do pacote") menos os check-ins (aulas experimentais não contam).
 * Só entram pagamentos de até 60 dias antes do primeiro check-in registrado no app, para não misturar pacotes antigos.
 */
export async function getClassBalance(supabase: ServerSupabase, studentId: string): Promise<ClassBalance> {
  const { data: cks } = await supabase.from("student_checkins").select("checked_in_at, is_trial").eq("student_id", studentId).order("checked_in_at");
  const checkins = (cks || []) as { checked_in_at: string; is_trial: boolean }[];
  const { data: stu } = await supabase.from("students").select("classes_adjust").eq("id", studentId).maybeSingle();
  const adjust = Number((stu as { classes_adjust?: number } | null)?.classes_adjust || 0);
  const used = checkins.filter(c => !c.is_trial).length + adjust;
  const first = checkins[0]?.checked_in_at;
  const since = first ? new Date(new Date(first).getTime() - 60 * 86_400_000).toISOString() : null;
  const { data: pays } = await supabase.from("payments").select("classes, paid_at, created_at").eq("student_id", studentId).eq("status", "paid").gt("classes", 0);
  const credits = ((pays || []) as { classes: number; paid_at: string | null; created_at: string | null }[])
    .filter(p => !since || new Date(p.paid_at || p.created_at || 0).toISOString() >= since)
    .reduce((t, p) => t + p.classes, 0);
  return { credits, used, remaining: credits - used, hasPackages: credits > 0, adjust };
}
