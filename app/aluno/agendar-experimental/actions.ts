"use server";
import { revalidatePath } from "next/cache";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { getTrialDays, TRIAL_MARK, TRIAL_MINUTES } from "@/lib/trial-slots";
import { localInputToISO } from "@/lib/format";
import { notifyStudents } from "@/lib/notify";

export type BookResult = { ok: true; when: string } | { ok: false; error: string };

/** Agenda a aula experimental do aluno que acabou de se cadastrar. Só horários livres e uma única vez. */
export async function bookTrial(date: string, time: string): Promise<BookResult> {
  try {
    const ctx = await requireStudent();
    const db = createServiceClient();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return { ok: false, error: "Horário inválido." };
    const { data: inv } = await db.from("student_invites").select("id").eq("student_id", ctx.student.id).eq("trial", true).limit(1).maybeSingle();
    if (!inv) return { ok: false, error: "Agendamento indisponível para este cadastro." };
    const { data: ex } = await db.from("appointments").select("id").eq("student_id", ctx.student.id).neq("status", "cancelled").ilike("notes", `%${TRIAL_MARK}%`).limit(1).maybeSingle();
    if (ex) return { ok: false, error: "Você já tem uma aula experimental agendada." };
    const days = await getTrialDays(db, ctx.adminId);
    if (!days.find(d => d.date === date)?.times.includes(time)) return { ok: false, error: "Esse horário acabou de ser ocupado. Escolha outro." };
    const start = new Date(localInputToISO(`${date}T${time}`));
    const { data: appt, error } = await db.from("appointments").insert({
      admin_id: ctx.adminId, student_id: ctx.student.id, starts_at: start.toISOString(), ends_at: new Date(start.getTime() + TRIAL_MINUTES * 60_000).toISOString(),
      category: "Personal", status: "confirmed", notes: `${TRIAL_MARK} (agendada pelo próprio aluno no cadastro)`
    }).select("id").single();
    if (error || !appt) return { ok: false, error: "Não foi possível agendar agora. Tente novamente." };
    const when = start.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    await db.from("admin_alerts").upsert({ admin_id: ctx.adminId, student_id: ctx.student.id, kind: "aula_experimental", title: `Aula experimental agendada: ${ctx.student.full_name}`, body: `${ctx.student.full_name} agendou a aula experimental para ${when}.`, url: "/admin/agenda", ref: `trial-${(appt as { id: string }).id}` }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
    await notifyStudents(ctx.adminId, [ctx.student.id], { title: "Aula experimental confirmada", body: `Sua aula experimental está marcada para ${when}. Te espero!`, kind: "lembrete", url: "/aluno/inicio", ref: `trial-${(appt as { id: string }).id}` });
    revalidatePath("/admin/agenda"); revalidatePath("/admin");
    return { ok: true, when };
  } catch { return { ok: false, error: "Algo deu errado. Tente novamente." }; }
}
