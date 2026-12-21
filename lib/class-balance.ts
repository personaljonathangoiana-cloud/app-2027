import "server-only";
import type { ServerSupabase } from "@/lib/auth";
import { spDateOf } from "@/lib/format";

/** Regra de desmarcação: até 4 h antes. Aulas marcadas depois desta data e não desmarcadas a tempo são descontadas do pacote. */
export const CANCEL_LIMIT_HOURS = 4;
const CHARGE_FROM = "2026-12-19T22:30:00Z";

export type ClassBalance = { credits: number; used: number; remaining: number; hasPackages: boolean; adjust: number; late: number };

/**
 * Saldo de aulas: soma das aulas dos pagamentos PAGOS (campo "Aulas do pacote") menos os check-ins (aulas experimentais não contam).
 * Só entram pagamentos de até 60 dias antes do primeiro check-in registrado no app, para não misturar pacotes antigos.
 */
export async function getClassBalance(supabase: ServerSupabase, studentId: string): Promise<ClassBalance> {
  // todas as consultas em paralelo (antes eram 4 em sequência)
  const [cksRes, stuRes, apsRes, paysRes] = await Promise.all([
    supabase.from("student_checkins").select("checked_in_at, is_trial").eq("student_id", studentId).order("checked_in_at"),
    supabase.from("students").select("classes_adjust").eq("id", studentId).maybeSingle(),
    // aulas que passaram sem desmarcação (e sem check-in no dia) contam como feitas
    supabase.from("appointments").select("starts_at").eq("student_id", studentId)
      .in("status", ["confirmed", "completed"]).gte("starts_at", CHARGE_FROM).lt("starts_at", new Date().toISOString()),
    supabase.from("payments").select("classes, paid_at, created_at").eq("student_id", studentId).eq("status", "paid").gt("classes", 0)
  ]);
  const checkins = (cksRes.data || []) as { checked_in_at: string; is_trial: boolean }[];
  const adjust = Number((stuRes.data as { classes_adjust?: number } | null)?.classes_adjust || 0);
  const checkDays = new Set(checkins.map(c => spDateOf(c.checked_in_at)));
  const late = ((apsRes.data || []) as { starts_at: string }[]).filter(a => !checkDays.has(spDateOf(a.starts_at))).length;
  const used = checkins.filter(c => !c.is_trial).length + adjust + late;
  const first = checkins[0]?.checked_in_at;
  const since = first ? new Date(new Date(first).getTime() - 60 * 86_400_000).toISOString() : null;
  const credits = ((paysRes.data || []) as { classes: number; paid_at: string | null; created_at: string | null }[])
    .filter(p => !since || new Date(p.paid_at || p.created_at || 0).toISOString() >= since)
    .reduce((t, p) => t + p.classes, 0);
  return { credits, used, remaining: credits - used, hasPackages: credits > 0, adjust, late };
}
