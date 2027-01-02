import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Fichas publicadas e ativas do aluno que valem como treino à distância: a ficha decide; se ela não definir, vale a chave do aluno. */
export async function remotePlanIds(db: SupabaseClient, studentId: string): Promise<Set<string>> {
  const [{ data: st }, { data: plans }] = await Promise.all([
    db.from("students").select("remote_training").eq("id", studentId).maybeSingle(),
    db.from("workout_plans").select("id, remote").eq("student_id", studentId).not("published_at", "is", null).or("active.is.null,active.eq.true")
  ]);
  const studentRemote = (st as { remote_training: boolean | null } | null)?.remote_training === true;
  return new Set(((plans || []) as { id: string; remote: boolean | null }[]).filter(p => (p.remote ?? studentRemote)).map(p => p.id));
}
