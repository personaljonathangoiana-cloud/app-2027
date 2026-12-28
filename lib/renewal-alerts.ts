import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getClassBalance } from "@/lib/class-balance";

/**
 * Chamado quando o aluno faz check-in. Se falta 1 aula para acabar o pacote, ou se foi a última aula do pacote (ou já passou do pacote sem novo pagamento),
 * cria um alerta para o personal (uma vez por situação). Nunca lança erro.
 */
export async function checkRenewalAlert(db: SupabaseClient, adminId: string, studentId: string) {
  try {
    const bal = await getClassBalance(db, studentId);
    if (!bal.hasPackages || bal.credits <= 0) return;
    if (bal.used >= 1 && bal.used === bal.credits - 1) { // falta 1 aula para acabar o pacote
      const { data: s1 } = await db.from("students").select("full_name").eq("id", studentId).maybeSingle();
      const w = (s1 as { full_name: string } | null)?.full_name || "O aluno";
      await db.from("admin_alerts").upsert({
        admin_id: adminId, student_id: studentId, kind: "renovacao",
        title: `Falta 1 aula para acabar o pacote: ${w}`,
        body: `${w} fez a aula ${bal.used} de ${bal.credits}. Falta 1 aula para o pacote acabar. Bom momento para combinar a renovação.`,
        url: `/admin/alunos/${studentId}`, ref: `renov-1left-${studentId}-${bal.credits}`
      }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
      return;
    }
    if (bal.used < bal.credits) return;
    const { data: st } = await db.from("students").select("full_name").eq("id", studentId).maybeSingle();
    const who = (st as { full_name: string } | null)?.full_name || "O aluno";
    const late = bal.used > bal.credits;
    await db.from("admin_alerts").upsert({
      admin_id: adminId, student_id: studentId, kind: "renovacao",
      title: late ? `Pacote encerrado sem renovação: ${who}` : `Última aula do pacote: ${who}`,
      body: late
        ? `${who} já passou do pacote (aula ${bal.used} de ${bal.credits}) e não há novo pagamento registrado.`
        : `${who} fez a última aula do pacote (${bal.used} de ${bal.credits}). Renovação pendente.`,
      url: `/admin/alunos/${studentId}`, ref: late ? `renov-late-${studentId}-${bal.credits}` : `renov-last-${studentId}-${bal.credits}`
    }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
  } catch { /* melhor esforço */ }
}
