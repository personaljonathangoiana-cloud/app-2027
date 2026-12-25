import "server-only";
import { localInputToISO } from "@/lib/format";
import { notifyStudents } from "@/lib/notify";

type Db = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export const WAIT_MIN_LEAD_MIN = 30; // só vale para horários com pelo menos 30 min de antecedência
const weekdayOfISO = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const brWhen = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
export const waitWhen = brWhen;

/** O horário está ocupado? (aulas marcadas que não foram canceladas + horários fixos dos alunos) */
export async function slotBusy(db: Db, adminId: string, startISO: string, minutes = 60, exceptStudentId?: string): Promise<boolean> {
  const s = new Date(startISO).getTime(), e = s + minutes * 60_000;
  const { data } = await db.from("appointments").select("starts_at, ends_at, student_id").eq("admin_id", adminId).neq("status", "cancelled")
    .gte("starts_at", new Date(s - 6 * 3_600_000).toISOString()).lt("starts_at", new Date(e).toISOString()).limit(200);
  const clash = ((data || []) as { starts_at: string; ends_at: string | null; student_id: string }[]).some(a => {
    if (exceptStudentId && a.student_id === exceptStudentId) return false;
    const as = new Date(a.starts_at).getTime(), ae = a.ends_at ? new Date(a.ends_at).getTime() : as + 60 * 60_000;
    return as < e && ae > s;
  });
  if (clash) return true;
  const dateISO = new Date(s - 3 * 3_600_000).toISOString().slice(0, 10); // dia no horário de Brasília
  const wd = weekdayOfISO(dateISO);
  const { data: fx } = await db.from("student_fixed_slots").select("weekday, start_time, duration_min, student_id").eq("admin_id", adminId).eq("active", true).eq("weekday", wd);
  return ((fx || []) as { start_time: string; duration_min: number; student_id: string }[]).some(f => {
    const fs = new Date(localInputToISO(`${dateISO}T${f.start_time.slice(0, 5)}`)).getTime(), fe = fs + f.duration_min * 60_000;
    return fs < e && fe > s;
  });
}

/** Chamado quando uma aula futura é cancelada/remarcada/excluída: abre a vaga e avisa quem está na lista daquele horário. */
export async function notifyWaitlist(db: Db, adminId: string, startsAtISO: string, endsAtISO: string | null, exceptStudentId?: string) {
  try {
    const start = new Date(startsAtISO);
    if (start.getTime() < Date.now() + WAIT_MIN_LEAD_MIN * 60_000) return;
    const { data } = await db.from("waitlist_entries").select("student_id").eq("admin_id", adminId).eq("slot_at", start.toISOString()).eq("status", "waiting");
    const ids = ((data || []) as { student_id: string }[]).map(r => r.student_id).filter(id => id !== exceptStudentId);
    if (!ids.length) return;
    const dur = endsAtISO ? Math.max(15, Math.round((new Date(endsAtISO).getTime() - start.getTime()) / 60_000)) : 60;
    const { data: offer } = await db.from("waitlist_offers").insert({ admin_id: adminId, slot_at: start.toISOString(), duration_min: dur }).select("id").single();
    if (!offer) return;
    await notifyStudents(adminId, ids, {
      title: "Abriu uma vaga!", body: `Vaga ${brWhen(start.toISOString())}. Quem tocar primeiro em "Quero" fica com ela.`,
      kind: "aviso", url: "/aluno/agenda", ref: `vaga-${(offer as { id: string }).id}`
    });
  } catch { /* melhor esforço: nunca quebra o cancelamento */ }
}
