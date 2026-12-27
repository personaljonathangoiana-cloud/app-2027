import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Chamado depois que um treino de uma ficha é concluído. Se a ficha tem "treinos nesta ficha" definido
 * e este foi o PENÚLTIMO, cria um alerta para o personal (uma única vez por ficha).
 * Nunca lança erro: falhar aqui não pode atrapalhar o registro do treino.
 */
export async function checkPlanPenultimate(db: SupabaseClient, adminId: string, studentId: string, planId: string | null | undefined) {
  try {
    if (!planId) return;
    const { data: plan } = await db.from("workout_plans").select("name, total_sessions").eq("id", planId).maybeSingle();
    const p = plan as { name: string; total_sessions: number | null } | null;
    if (!p || !p.total_sessions || p.total_sessions < 2) return;
    const { count } = await db.from("workout_sessions").select("id", { count: "exact", head: true }).eq("plan_id", planId).eq("student_id", studentId);
    if ((count || 0) !== p.total_sessions - 1) return;
    const { data: st } = await db.from("students").select("full_name").eq("id", studentId).maybeSingle();
    const who = (st as { full_name: string } | null)?.full_name || "O aluno";
    await db.from("admin_alerts").upsert({
      admin_id: adminId, student_id: studentId, kind: "ficha_penultimo",
      title: `Penúltimo treino da ficha “${p.name}”`,
      body: `${who} fez o penúltimo treino desta ficha (${count} de ${p.total_sessions}). Está na hora de preparar a próxima.`,
      url: `/admin/alunos/${studentId}`, ref: `ficha-penultimo-${planId}`
    }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
  } catch { /* melhor esforço */ }
}
