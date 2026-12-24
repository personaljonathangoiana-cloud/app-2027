import "server-only";
import { spDateOf } from "@/lib/format";

export type ClassReport = { name: string; size: number; dates: string[] };
type Db = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Relatório de aulas: datas dos check-ins (sem experimentais) do pacote atual. O tamanho do pacote vem do último pagamento com aulas (padrão 10). */
export async function getClassReport(db: Db, student: { id: string; full_name: string }): Promise<ClassReport> {
  const [{ data: cks }, { data: pay }] = await Promise.all([
    db.from("student_checkins").select("checked_in_at, is_trial").eq("student_id", student.id).order("checked_in_at"),
    db.from("payments").select("classes").eq("student_id", student.id).gt("classes", 0).order("created_at", { ascending: false }).limit(1).maybeSingle()
  ]);
  const list = ((cks || []) as { checked_in_at: string; is_trial: boolean }[]).filter(c => !c.is_trial);
  const raw = Number((pay as { classes?: number } | null)?.classes || 10);
  const size = Math.min(20, Math.max(1, raw));
  const start = list.length ? Math.floor((list.length - 1) / size) * size : 0;
  const dates = list.slice(start, start + size).map(c => { const [, m, d] = spDateOf(c.checked_in_at).split("-"); return `${d}/${m}`; });
  return { name: student.full_name, size, dates };
}
