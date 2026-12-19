"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, intOrNull, isUuid, s, sOrNull } from "@/lib/forms";
import { localInputToISO, spDateOf } from "@/lib/format";
import { pushToStudents } from "@/lib/push";

export async function createAppointment(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const studentId = s(fd, "student_id");
  const when = s(fd, "starts_at");
  if (!isUuid(studentId) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(when)) flash("/admin/agenda#nova", "Selecione o aluno, a data e o horário.", "erro");
  const duration = Math.min(Math.max(intOrNull(fd, "duration") ?? 60, 15), 300);
  const repeat = Math.min(Math.max(intOrNull(fd, "repeat_weeks") ?? 0, 0), 26);
  const start = new Date(localInputToISO(when));
  const base = { admin_id: user.id, student_id: studentId, category: sOrNull(fd, "category", 60), location: sOrNull(fd, "location", 120), notes: sOrNull(fd, "notes", 1000), status: "confirmed" };
  const rowsToInsert = Array.from({ length: repeat + 1 }, (_, i) => {
    const st = new Date(start.getTime() + i * 7 * 86_400_000);
    return { ...base, starts_at: st.toISOString(), ends_at: new Date(st.getTime() + duration * 60_000).toISOString() };
  });
  const { error } = await supabase.from("appointments").insert(rowsToInsert);
  if (error) flash("/admin/agenda#nova", "Erro ao agendar: " + error.message, "erro");
  const when1 = start.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  await pushToStudents([studentId], { title: rowsToInsert.length > 1 ? "Novas aulas agendadas" : "Aula agendada", body: rowsToInsert.length > 1 ? `Primeira aula: ${when1} (+${rowsToInsert.length - 1} semanas)` : when1, url: "/aluno/inicio", tag: "agenda" });
  revalidatePath("/admin/agenda"); revalidatePath("/admin");
  flash(`/admin/agenda?semana=${spDateOf(start)}`, rowsToInsert.length > 1 ? `${rowsToInsert.length} aulas agendadas.` : "Aula agendada.");
}

const whenText = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export async function setAppointmentStatus(id: string, status: "confirmed" | "completed" | "cancelled", back: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) return;
  const { data: before } = await supabase.from("appointments").select("student_id, starts_at, status").eq("id", id).maybeSingle();
  await supabase.from("appointments").update({ status }).eq("id", id);
  const b = before as { student_id: string; starts_at: string; status: string } | null;
  if (status === "cancelled" && b && b.status === "confirmed" && new Date(b.starts_at).getTime() > Date.now())
    await pushToStudents([b.student_id], { title: "Aula cancelada", body: `Sua aula de ${whenText(b.starts_at)} foi cancelada.`, url: "/aluno/inicio", tag: `aula-${id}` });
  revalidatePath("/admin/agenda"); revalidatePath("/admin");
  flash(back, status === "completed" ? "Aula marcada como concluída." : status === "cancelled" ? "Aula cancelada." : "Aula confirmada.");
}

export async function rescheduleAppointment(id: string, back: string, fd: FormData) {
  const { supabase } = await requireAdmin();
  const when = s(fd, "starts_at");
  if (!isUuid(id) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(when)) flash(back, "Informe a nova data e horário.", "erro");
  const { data: before } = await supabase.from("appointments").select("student_id, starts_at, ends_at, status").eq("id", id).maybeSingle();
  const b = before as { student_id: string; starts_at: string; ends_at: string | null; status: string } | null;
  if (!b) flash(back, "Agendamento não encontrado.", "erro");
  const start = new Date(localInputToISO(when));
  const dur = b!.ends_at ? new Date(b!.ends_at).getTime() - new Date(b!.starts_at).getTime() : 60 * 60_000;
  const changed = start.getTime() !== new Date(b!.starts_at).getTime();
  if (changed) {
    await supabase.from("appointments").update({ starts_at: start.toISOString(), ends_at: new Date(start.getTime() + dur).toISOString(), reminder_sent_at: null }).eq("id", id);
    if (b!.status === "confirmed") await pushToStudents([b!.student_id], { title: "Aula alterada", body: `Novo horário: ${whenText(start.toISOString())}.`, url: "/aluno/inicio", tag: `aula-${id}` });
  }
  revalidatePath("/admin/agenda"); revalidatePath("/admin");
  flash(back, changed ? "Horário alterado e aluno avisado." : "O horário continua o mesmo.");
}

export async function deleteAppointment(id: string, back: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) return;
  const { data: before } = await supabase.from("appointments").select("student_id, starts_at, status").eq("id", id).maybeSingle();
  await supabase.from("appointments").delete().eq("id", id);
  const b = before as { student_id: string; starts_at: string; status: string } | null;
  if (b && b.status === "confirmed" && new Date(b.starts_at).getTime() > Date.now())
    await pushToStudents([b.student_id], { title: "Aula cancelada", body: `Sua aula de ${whenText(b.starts_at)} foi cancelada.`, url: "/aluno/inicio", tag: `aula-${id}` });
  revalidatePath("/admin/agenda"); revalidatePath("/admin");
  flash(back, "Agendamento excluído.");
}
