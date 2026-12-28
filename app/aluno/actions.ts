"use server";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/admin";
import { requireStudent } from "@/lib/student-session";
import { flash, intOrNull, isUuid, s } from "@/lib/forms";
import { CANCEL_LIMIT_HOURS, getClassBalance } from "@/lib/class-balance";
import { createPixFor } from "@/lib/mercadopago";
import { pushToStudents } from "@/lib/push";
import { todayISO } from "@/lib/format";
import { validWorkout, workoutFullTitle, type WorkoutsPlan } from "@/lib/plan-workouts";
import { checkPlanPenultimate } from "@/lib/plan-alerts";
import { notifyWaitlist, slotBusy, waitWhen, WAIT_MIN_LEAD_MIN } from "@/lib/waitlist";
import { localInputToISO as toLocalISO } from "@/lib/format";
import { notifyStudents } from "@/lib/notify";
import { buildTemplateSheet } from "@/lib/templates-data";

type ItemIn = { exercise_id: string; completed: boolean; actual_load?: string; actual_reps?: string };

/** Registra um treino concluído (workoutNo: 1 = Treino A, 2 = B...). Valida que a ficha pertence ao aluno da sessão. */
export async function finishWorkout(planId: string, workoutNo: number, fd: FormData) {
  const ctx = await requireStudent();
  if (!isUuid(planId)) flash("/aluno/inicio", "Ficha inválida.", "erro");
  const db = createServiceClient();
  const { data: plan } = await db.from("workout_plans").select("id, name, student_id, active, workouts, workout_names, workout_plan_items(exercise_id, workout_no, exercises(name))")
    .eq("id", planId).eq("student_id", ctx.student.id).maybeSingle();
  if (!plan || plan.active === false) flash("/aluno/inicio", "Ficha não encontrada.", "erro");

  const no = validWorkout(plan!, workoutNo);
  if (!no) flash("/aluno/treinos", "Este treino não existe mais na ficha.", "erro");
  const allowed = new Map<string, string>();
  for (const it of (plan!.workout_plan_items || []) as unknown as { exercise_id: string; workout_no: number | null; exercises: { name: string } | null }[]) if ((it.workout_no || 1) === no) allowed.set(it.exercise_id, it.exercises?.name || "");
  let items: ItemIn[] = [];
  try { const parsed = JSON.parse(s(fd, "items", 20000) || "[]"); if (Array.isArray(parsed)) items = parsed; } catch { items = []; }
  items = items.filter(i => i && typeof i.exercise_id === "string" && allowed.has(i.exercise_id)).slice(0, 60);

  const duration = intOrNull(fd, "duration_minutes");
  const effort = intOrNull(fd, "effort");
  const { data: session, error } = await db.from("workout_sessions").insert({
    student_id: ctx.student.id, admin_id: ctx.adminId, plan_id: planId, workout_no: no, plan_name: workoutFullTitle(plan as WorkoutsPlan, no!),
    duration_minutes: duration && duration > 0 && duration < 600 ? duration : null,
    effort: effort && effort >= 1 && effort <= 10 ? effort : null,
    notes: s(fd, "notes", 1000) || null
  }).select("id").single();
  if (error || !session) flash(`/aluno/treinos/${planId}?treino=${no}`, "Não foi possível salvar o treino. Tente novamente.", "erro");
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

/** Conclui um treino da biblioteca de treinos feito pelo próprio aluno (séries marcadas, cargas, esforço). */
export async function finishTemplateWorkout(templateId: string, fd: FormData) {
  const ctx = await requireStudent();
  if (!isUuid(templateId)) flash("/aluno/treinos", "Treino inválido.", "erro");
  const back = `/aluno/treinos/modelo/${templateId}`;
  const db = createServiceClient();
  const built = await buildTemplateSheet(db, templateId, ctx.adminId);
  if (!built || !built.template.active) flash("/aluno/treinos", "Treino não encontrado.", "erro");
  const allowed = new Map<string, string>();
  for (const it of built!.plan.items) allowed.set(it.exerciseId, it.name);
  let items: ItemIn[] = [];
  try { const parsed = JSON.parse(s(fd, "items", 20000) || "[]"); if (Array.isArray(parsed)) items = parsed; } catch { items = []; }
  items = items.filter(i => i && typeof i.exercise_id === "string" && allowed.has(i.exercise_id)).slice(0, 60);
  const duration = intOrNull(fd, "duration_minutes");
  const effort = intOrNull(fd, "effort");
  const { data: session, error } = await db.from("workout_sessions").insert({
    student_id: ctx.student.id, admin_id: ctx.adminId, plan_id: null, workout_no: null, plan_name: built!.template.name,
    duration_minutes: duration && duration > 0 && duration < 600 ? duration : null,
    effort: effort && effort >= 1 && effort <= 10 ? effort : null,
    notes: s(fd, "notes", 1000) || null
  }).select("id").single();
  if (error || !session) flash(back, "Não foi possível salvar o treino. Tente novamente.", "erro");
  if (items.length) {
    await db.from("workout_session_items").insert(items.map(i => ({
      session_id: session.id, exercise_id: i.exercise_id, exercise_name: allowed.get(i.exercise_id) || null, completed: !!i.completed,
      actual_load: typeof i.actual_load === "string" ? i.actual_load.slice(0, 40) || null : null,
      actual_reps: typeof i.actual_reps === "string" ? i.actual_reps.slice(0, 40) || null : null
    })));
  }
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
  const { data } = await db.from("appointments").select("id, starts_at, ends_at, status, notes").eq("id", id).eq("student_id", ctx.student.id).maybeSingle();
  const a = data as { id: string; starts_at: string; ends_at: string | null; status: string; notes: string | null } | null;
  if (!a || a.status !== "confirmed") flash("/aluno/agenda", "Aula não encontrada.", "erro");
  const msLeft = new Date(a!.starts_at).getTime() - Date.now();
  if (msLeft < CANCEL_LIMIT_HOURS * 3_600_000)
    flash("/aluno/agenda", `O prazo para desmarcar (${CANCEL_LIMIT_HOURS} horas antes) já passou. Esta aula será descontada do pacote.`, "erro");
  const when = new Date(a!.starts_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const stamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  await db.from("appointments").update({ status: "cancelled", notes: [a!.notes, `Desmarcada pelo aluno em ${stamp}`].filter(Boolean).join(" · ") }).eq("id", id);
  await db.from("messages").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, sender: "student", body: `Desmarquei minha aula de ${when}.` });
  await notifyWaitlist(db, ctx.adminId, a!.starts_at, a!.ends_at, ctx.student.id);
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
    await db.from("admin_alerts").upsert({
      admin_id: ctx.adminId, student_id: ctx.student.id, kind: "remarcar", title: `${ctx.student.full_name} precisa remarcar`,
      body: `Aula de ${when}. Combine um novo horário com o aluno.`, url: "/admin/agenda", ref: `remarcar-${id}-${a!.starts_at}`
    }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
  }
  revalidatePath("/aluno/agenda"); revalidatePath("/admin/agenda"); revalidatePath("/admin");
  flash("/aluno/agenda", answer === "confirmed" ? "Presença confirmada. Até lá! 💪" : "Pedido enviado. Seu personal vai combinar um novo horário.");
}

/** Entra na lista de espera de um horário que está cheio. */
export async function joinWaitlist(date: string, time: string) {
  const ctx = await requireStudent();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) flash("/aluno/agenda", "Horário inválido.", "erro");
  const slot = new Date(toLocalISO(`${date}T${time}`));
  const now = Date.now();
  if (isNaN(slot.getTime()) || slot.getTime() < now + WAIT_MIN_LEAD_MIN * 60_000 || slot.getTime() > now + 15 * 86_400_000) flash("/aluno/agenda", "Escolha um horário dos próximos 14 dias.", "erro");
  const db = createServiceClient();
  const iso = slot.toISOString();
  const { count } = await db.from("waitlist_entries").select("id", { count: "exact", head: true }).eq("student_id", ctx.student.id).eq("status", "waiting").gte("slot_at", new Date().toISOString());
  if ((count || 0) >= 5) flash("/aluno/agenda", "Você já está em 5 listas de espera. Saia de uma para entrar em outra.", "erro");
  if (!(await slotBusy(db, ctx.adminId, iso, 60))) flash("/aluno/agenda", "Esse horário está livre. Fale com seu personal para marcar.", "erro");
  const { data: own } = await db.from("appointments").select("id").eq("student_id", ctx.student.id).neq("status", "cancelled")
    .gte("starts_at", new Date(slot.getTime() - 59 * 60_000).toISOString()).lt("starts_at", new Date(slot.getTime() + 60 * 60_000).toISOString()).limit(1);
  if (own && own.length) flash("/aluno/agenda", "Você já tem aula nesse horário.", "erro");
  const { error } = await db.from("waitlist_entries").upsert({ admin_id: ctx.adminId, student_id: ctx.student.id, slot_at: iso, status: "waiting" }, { onConflict: "student_id,slot_at" });
  if (error) flash("/aluno/agenda", "Não foi possível entrar na lista agora. Tente novamente.", "erro");
  revalidatePath("/aluno/agenda"); revalidatePath("/admin/agenda");
  flash("/aluno/agenda", `Você está na lista de espera de ${waitWhen(iso)}. Avisamos se abrir vaga.`);
}

export async function leaveWaitlist(entryId: string) {
  const ctx = await requireStudent();
  if (!isUuid(entryId)) flash("/aluno/agenda", "Pedido inválido.", "erro");
  await createServiceClient().from("waitlist_entries").update({ status: "closed" }).eq("id", entryId).eq("student_id", ctx.student.id);
  revalidatePath("/aluno/agenda"); revalidatePath("/admin/agenda");
  flash("/aluno/agenda", "Você saiu da lista de espera.");
}

/** "Quero": o primeiro aluno a tocar fica com a vaga. A troca de "aberta" para "ocupada" é uma só operação no banco, então dois alunos nunca levam a mesma vaga. */
export async function claimWaitlistOffer(offerId: string) {
  const ctx = await requireStudent();
  if (!isUuid(offerId)) flash("/aluno/agenda", "Vaga inválida.", "erro");
  const db = createServiceClient();
  const { data: o } = await db.from("waitlist_offers").select("id, slot_at, duration_min, status").eq("id", offerId).eq("admin_id", ctx.adminId).maybeSingle();
  const offer = o as { id: string; slot_at: string; duration_min: number; status: string } | null;
  if (!offer || offer.status !== "open" || new Date(offer.slot_at).getTime() < Date.now()) flash("/aluno/agenda", "Essa vaga já foi preenchida.", "erro");
  const { data: mine } = await db.from("waitlist_entries").select("id").eq("student_id", ctx.student.id).eq("slot_at", offer!.slot_at).eq("status", "waiting").maybeSingle();
  if (!mine) flash("/aluno/agenda", "Você não está na lista desse horário.", "erro");
  if (await slotBusy(db, ctx.adminId, offer!.slot_at, offer!.duration_min)) flash("/aluno/agenda", "Essa vaga já foi preenchida.", "erro");
  const { data: taken } = await db.from("waitlist_offers").update({ status: "taken", taken_by: ctx.student.id }).eq("id", offerId).eq("status", "open").select("id");
  if (!taken || taken.length === 0) flash("/aluno/agenda", "Essa vaga já foi preenchida.", "erro");
  const start = new Date(offer!.slot_at);
  const { data: appt, error } = await db.from("appointments").insert({
    admin_id: ctx.adminId, student_id: ctx.student.id, starts_at: start.toISOString(), ends_at: new Date(start.getTime() + offer!.duration_min * 60_000).toISOString(),
    category: "Personal", status: "confirmed", confirmation: "confirmed", confirmation_at: new Date().toISOString(), notes: "Vaga ocupada pela lista de espera"
  }).select("id").single();
  if (error || !appt) {
    await db.from("waitlist_offers").update({ status: "open", taken_by: null }).eq("id", offerId);
    flash("/aluno/agenda", "Não foi possível ocupar a vaga agora. Tente novamente.", "erro");
  }
  const when = waitWhen(offer!.slot_at);
  const { data: others } = await db.from("waitlist_entries").select("student_id").eq("admin_id", ctx.adminId).eq("slot_at", offer!.slot_at).eq("status", "waiting");
  await db.from("waitlist_entries").update({ status: "closed" }).eq("admin_id", ctx.adminId).eq("slot_at", offer!.slot_at).eq("status", "waiting");
  const lost = ((others || []) as { student_id: string }[]).map(r => r.student_id).filter(id => id !== ctx.student.id);
  if (lost.length) await notifyStudents(ctx.adminId, lost, { title: "Vaga preenchida", body: `A vaga de ${when} já foi ocupada por outro aluno. Fique de olho nos próximos avisos.`, kind: "aviso", url: "/aluno/agenda", ref: `vaga-fim-${offerId}` });
  await db.from("admin_alerts").upsert({ admin_id: ctx.adminId, student_id: ctx.student.id, kind: "vaga_ocupada", title: `${ctx.student.full_name} ocupou uma vaga`, body: `Aula ${when}, pela lista de espera.`, url: "/admin/agenda", ref: `vaga-ocupada-${offerId}` }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
  revalidatePath("/aluno/agenda"); revalidatePath("/aluno/inicio"); revalidatePath("/admin/agenda"); revalidatePath("/admin");
  flash("/aluno/agenda", `Vaga sua! Aula marcada para ${when}. 💪`);
}

/** Marca avisos como vistos (usado ao fechar o pop-up). */
/** Avisos de pagamento ainda não vistos: o pop-up consulta de tempos em tempos para aparecer assim que o pagamento é confirmado. */
export async function fetchPaymentPopups(): Promise<{ id: string; title: string; body: string; url: string; ref: string | null; kind: string | null }[]> {
  const ctx = await requireStudent();
  const since = new Date(Date.now() - 2 * 86_400_000).toISOString();
  const { data } = await createServiceClient().from("student_notifications").select("id, title, body, url, ref, kind")
    .eq("student_id", ctx.student.id).is("seen_at", null).eq("popup", true).eq("kind", "pagamento").gte("created_at", since).order("created_at", { ascending: true }).limit(3);
  return (data || []) as { id: string; title: string; body: string; url: string; ref: string | null; kind: string | null }[];
}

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

/** Renovação do pacote pelo app: gera o Pix (QR code + copia e cola) no Mercado Pago. A baixa das aulas é automática quando o pagamento cai. */
export async function startRenewalPayment(): Promise<{ ok: boolean; pix?: { refId: string; qr: string; qrB64: string | null } }> {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const bal = await getClassBalance(db as never, ctx.student.id).catch(() => null);
  if (!bal?.hasPackages || bal.credits <= 0 || bal.used < bal.credits) return { ok: false };
  const { data: pend } = await db.from("payments").select("id, ip_link, mp_payment_id, mp_qr, mp_qr_b64, mp_expires_at, amount, classes").eq("student_id", ctx.student.id).gt("classes", 0).in("status", ["pending", "overdue"]).order("created_at", { ascending: false }).limit(5);
  const open = (pend || []) as { id: string; ip_link: string | null; mp_payment_id: string | null; mp_qr: string | null; mp_qr_b64: string | null; mp_expires_at: string | null; amount: number | string; classes: number | null }[];
  const mine = open.find(x => x.mp_payment_id || x.ip_link) || open[0]; // reaproveita a cobrança já lançada (inclusive a manual do personal)
  if (mine?.mp_qr && mine.mp_expires_at && new Date(mine.mp_expires_at).getTime() > Date.now() + 60_000) return { ok: true, pix: { refId: `pay-${mine.id}`, qr: mine.mp_qr, qrB64: mine.mp_qr_b64 } };
  let id = mine?.id || "", amount = Number(mine?.amount || 0), classes = mine?.classes ?? null;
  if (!id) {
    const { data: last } = await db.from("payments").select("amount, classes").eq("student_id", ctx.student.id).gt("classes", 0).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const lp = last as { amount: number | string; classes: number | null } | null;
    amount = Number(lp?.amount || 0); classes = lp?.classes ?? null;
    if (amount <= 0) return { ok: false };
    const { data: ins } = await db.from("payments").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, amount, classes, due_at: todayISO(), status: "pending", notes: "Renovação pelo app (Pix)" }).select("id").maybeSingle();
    id = (ins as { id: string } | null)?.id || "";
    if (!id) return { ok: false };
  }
  const pix = await createPixFor({ kind: "pay", id, amount, description: `Renovação do pacote${classes ? ` (${classes} aulas)` : ""}`, name: ctx.student.full_name });
  if (!pix) { if (!mine) await db.from("payments").delete().eq("id", id); return { ok: false }; }
  revalidatePath("/aluno/inicio"); revalidatePath("/admin");
  return { ok: true, pix: { refId: pix.refId, qr: pix.qr, qrB64: pix.qrB64 } };
}

/** Gera o Pix de uma cobrança em aberto do próprio aluno (cobrança avulsa lançada pelo personal, mensalidade etc.). */
export async function startPaymentPix(paymentId: string): Promise<{ ok: boolean; pix?: { refId: string; qr: string; qrB64: string | null } }> {
  const ctx = await requireStudent();
  if (!isUuid(paymentId)) return { ok: false };
  const db = createServiceClient();
  const { data } = await db.from("payments").select("id, amount, classes, mp_qr, mp_qr_b64, mp_expires_at").eq("id", paymentId).eq("student_id", ctx.student.id).in("status", ["pending", "overdue"]).maybeSingle();
  const p = data as { id: string; amount: number | string; classes: number | null; mp_qr: string | null; mp_qr_b64: string | null; mp_expires_at: string | null } | null;
  if (!p || Number(p.amount) <= 0) return { ok: false };
  if (p.mp_qr && p.mp_expires_at && new Date(p.mp_expires_at).getTime() > Date.now() + 60_000) return { ok: true, pix: { refId: `pay-${p.id}`, qr: p.mp_qr, qrB64: p.mp_qr_b64 } };
  const pix = await createPixFor({ kind: "pay", id: p.id, amount: Number(p.amount), description: p.classes ? `Pacote de aulas (${p.classes} aulas)` : "Pagamento", name: ctx.student.full_name });
  if (!pix) return { ok: false };
  revalidatePath("/aluno/inicio"); revalidatePath("/admin");
  return { ok: true, pix: { refId: pix.refId, qr: pix.qr, qrB64: pix.qrB64 } };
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
