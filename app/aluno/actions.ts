"use server";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/admin";
import { requireStudent } from "@/lib/student-session";
import { flash, intOrNull, isUuid, s } from "@/lib/forms";
import { CANCEL_LIMIT_HOURS } from "@/lib/class-balance";
import { pushToStudents } from "@/lib/push";
import { todayISO } from "@/lib/format";
import { checkPlanPenultimate } from "@/lib/plan-alerts";

type ItemIn = { exercise_id: string; completed: boolean; actual_load?: string; actual_reps?: string };

/** Registra um treino concluído. Valida que a ficha pertence ao aluno da sessão. */
export async function finishWorkout(planId: string, fd: FormData) {
  const ctx = await requireStudent();
  if (!isUuid(planId)) flash("/aluno/inicio", "Ficha inválida.", "erro");
  const db = createServiceClient();
  const { data: plan } = await db.from("workout_plans").select("id, name, student_id, active, workout_plan_items(exercise_id, exercises(name))")
    .eq("id", planId).eq("student_id", ctx.student.id).maybeSingle();
  if (!plan || plan.active === false) flash("/aluno/inicio", "Ficha não encontrada.", "erro");

  const allowed = new Map<string, string>();
  for (const it of (plan.workout_plan_items || []) as unknown as { exercise_id: string; exercises: { name: string } | null }[]) allowed.set(it.exercise_id, it.exercises?.name || "");
  let items: ItemIn[] = [];
  try { const parsed = JSON.parse(s(fd, "items", 20000) || "[]"); if (Array.isArray(parsed)) items = parsed; } catch { items = []; }
  items = items.filter(i => i && typeof i.exercise_id === "string" && allowed.has(i.exercise_id)).slice(0, 60);

  const duration = intOrNull(fd, "duration_minutes");
  const effort = intOrNull(fd, "effort");
  const { data: session, error } = await db.from("workout_sessions").insert({
    student_id: ctx.student.id, admin_id: ctx.adminId, plan_id: planId, plan_name: plan.name,
    duration_minutes: duration && duration > 0 && duration < 600 ? duration : null,
    effort: effort && effort >= 1 && effort <= 10 ? effort : null,
    notes: s(fd, "notes", 1000) || null
  }).select("id").single();
  if (error || !session) flash(`/aluno/treinos/${planId}`, "Não foi possível salvar o treino. Tente novamente.", "erro");
  if (items.length) {
    await db.from("workout_session_items").insert(items.map(i => ({
      session_id: session.id, exercise_id: i.exercise_id, exercise_name: allowed.get(i.exercise_id) || null, completed: !!i.completed,
      actual_load: typeof i.actual_load === "string" ? i.actual_load.slice(0, 40) || null : null,
      actual_reps: typeof i.actual_reps === "string" ? i.actual_reps.slice(0, 40) || null : null
    })));
  }
  await checkPlanPenultimate(db, ctx.adminId, ctx.student.id, planId);
  revalidatePath("/aluno/inicio");
  flash("/aluno/inicio?concluido=1", "Treino concluído! Mandou bem! 💪");
}

export async function sendStudentMessage(fd: FormData) {
  const ctx = await requireStudent();
  const body = s(fd, "body", 2000);
  if (!body) return;
  const db = createServiceClient();
  // limite simples anti-spam: 30 mensagens por hora
  const { count } = await db.from("messages").select("id", { count: "exact", head: true })
    .eq("student_id", ctx.student.id).eq("sender", "student").gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
  if ((count || 0) >= 30) flash("/aluno/mensagens", "Muitas mensagens em pouco tempo. Aguarde um pouco.", "erro");
  await db.from("messages").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, sender: "student", body });
  revalidatePath("/aluno/mensagens");
}


/** O aluno desmarca a própria aula, até 4 horas antes do horário. Depois disso a aula é descontada do pacote. */
export async function cancelMyAppointment(id: string) {
  const ctx = await requireStudent();
  if (!isUuid(id)) flash("/aluno/agenda", "Aula inválida.", "erro");
  const db = createServiceClient();
  const { data } = await db.from("appointments").select("id, starts_at, status, notes").eq("id", id).eq("student_id", ctx.student.id).maybeSingle();
  const a = data as { id: string; starts_at: string; status: string; notes: string | null } | null;
  if (!a || a.status !== "confirmed") flash("/aluno/agenda", "Aula não encontrada.", "erro");
  const msLeft = new Date(a!.starts_at).getTime() - Date.now();
  if (msLeft < CANCEL_LIMIT_HOURS * 3_600_000)
    flash("/aluno/agenda", `O prazo para desmarcar (${CANCEL_LIMIT_HOURS} horas antes) já passou. Esta aula será descontada do pacote.`, "erro");
  const when = new Date(a!.starts_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const stamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  await db.from("appointments").update({ status: "cancelled", notes: [a!.notes, `Desmarcada pelo aluno em ${stamp}`].filter(Boolean).join(" · ") }).eq("id", id);
  await db.from("messages").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, sender: "student", body: `Desmarquei minha aula de ${when}.` });
  revalidatePath("/aluno/agenda"); revalidatePath("/aluno/inicio"); revalidatePath("/admin/agenda"); revalidatePath("/admin");
  flash("/aluno/agenda", "Aula desmarcada. Seu personal foi avisado.");
}

/** O aluno responde ao lembrete: "Confirmo" ou "Preciso remarcar". Só vale para aulas futuras dele. */
export async function respondToClass(id: string, answer: "confirmed" | "reschedule") {
  const ctx = await requireStudent();
  if (!isUuid(id) || (answer !== "confirmed" && answer !== "reschedule")) flash("/aluno/agenda", "Aula inválida.", "erro");
  const db = createServiceClient();
  const { data } = await db.from("appointments").select("id, starts_at, status, confirmation").eq("id", id).eq("student_id", ctx.student.id).maybeSingle();
  const a = data as { id: string; starts_at: string; status: string; confirmation: string | null } | null;
  if (!a || a.status !== "confirmed" || new Date(a.starts_at).getTime() < Date.now()) flash("/aluno/agenda", "Aula não encontrada.", "erro");
  if (a!.confirmation === answer) flash("/aluno/agenda", answer === "confirmed" ? "Presença já confirmada." : "Seu pedido já foi enviado ao personal.");
  await db.from("appointments").update({ confirmation: answer, confirmation_at: new Date().toISOString() }).eq("id", id).eq("student_id", ctx.student.id);
  if (answer === "reschedule") {
    const when = new Date(a!.starts_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    await db.from("messages").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, sender: "student", body: `Preciso remarcar minha aula de ${when}.` });
    await db.from("admin_alerts").insert({
      admin_id: ctx.adminId, student_id: ctx.student.id, kind: "remarcar", title: `${ctx.student.full_name} precisa remarcar`,
      body: `Aula de ${when}. Combine um novo horário com o aluno.`, url: "/admin/agenda", ref: `remarcar-${id}-${a!.starts_at}`
    });
  }
  revalidatePath("/aluno/agenda"); revalidatePath("/admin/agenda"); revalidatePath("/admin");
  flash("/aluno/agenda", answer === "confirmed" ? "Presença confirmada. Até lá! 💪" : "Pedido enviado. Seu personal vai combinar um novo horário.");
}

/** Marca avisos como vistos (usado ao fechar o pop-up). */
export async function markNotificationsSeen(ids: string[]) {
  const ctx = await requireStudent();
  const clean = (Array.isArray(ids) ? ids : []).filter(i => typeof i === "string" && /^[0-9a-f-]{36}$/i.test(i)).slice(0, 20);
  if (!clean.length) return;
  await createServiceClient().from("student_notifications").update({ seen_at: new Date().toISOString() })
    .eq("student_id", ctx.student.id).in("id", clean).is("seen_at", null);
  revalidatePath("/aluno", "layout");
}

/** Envia uma notificação de teste para os aparelhos do próprio aluno. */
export async function sendTestPush(): Promise<{ ok: boolean; devices: number; sent: number }> {
  const ctx = await requireStudent();
  const { count } = await createServiceClient().from("push_subscriptions").select("id", { count: "exact", head: true }).eq("student_id", ctx.student.id);
  const devices = count || 0;
  if (!devices) return { ok: false, devices: 0, sent: 0 };
  const sent = await pushToStudents([ctx.student.id], { title: "🔔 Teste de notificação", body: "Se você está lendo isto, as notificações do app estão funcionando.", url: "/aluno/perfil", tag: `teste-${Date.now()}` });
  return { ok: sent > 0, devices, sent };
}

/** O aluno avisa o personal que fez o Pix da renovação (a confirmação do pagamento continua sendo do personal). */
export async function notifyPixPaid(amountLabel: string) {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const since = new Date(Date.now() - 6 * 3_600_000).toISOString();
  const { count } = await db.from("messages").select("id", { count: "exact", head: true }).eq("student_id", ctx.student.id).eq("sender", "student").gte("created_at", since).like("body", "Fiz o Pix da renovação%");
  if (!count) await db.from("messages").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, sender: "student", body: `Fiz o Pix da renovação do pacote (${String(amountLabel).slice(0, 20)}). Pode conferir?` });
  revalidatePath("/admin");
}

/** O aluno demonstra interesse numa promoção: o personal recebe uma mensagem e vê quem quer aproveitar. */
export async function claimPromotion(promotionId: string): Promise<{ ok: boolean }> {
  const ctx = await requireStudent();
  if (!isUuid(promotionId)) return { ok: false };
  const db = createServiceClient();
  const { data } = await db.from("promotions").select("id, title, active, starts_on, ends_on, student_ids").eq("id", promotionId).eq("admin_id", ctx.adminId).maybeSingle();
  const p = data as { id: string; title: string; active: boolean; starts_on: string; ends_on: string | null; student_ids: string[] | null } | null;
  const today = todayISO();
  if (!p || !p.active || p.starts_on > today || (p.ends_on && p.ends_on < today) || (p.student_ids && !p.student_ids.includes(ctx.student.id))) return { ok: false };
  const { error } = await db.from("promotion_claims").insert({ admin_id: ctx.adminId, promotion_id: p.id, student_id: ctx.student.id });
  if (!error) await db.from("messages").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, sender: "student", body: `Quero aproveitar a promoção "${p.title.slice(0, 120)}".` });
  revalidatePath("/aluno/inicio"); revalidatePath("/admin/campanhas"); revalidatePath("/admin");
  return { ok: true };
}
