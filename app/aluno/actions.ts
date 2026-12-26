"use server";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/admin";
import { requireStudent } from "@/lib/student-session";
import { flash, intOrNull, isUuid, s } from "@/lib/forms";
import { CANCEL_LIMIT_HOURS, getClassBalance } from "@/lib/class-balance";
import { asPayMethod, cardSurcharge, cents, createCheckoutLink, getCardOptions, getHandle, optionFor, siteOrigin } from "@/lib/infinitepay";
import { pushToStudents } from "@/lib/push";
import { todayISO } from "@/lib/format";
import { checkPlanPenultimate } from "@/lib/plan-alerts";
import { notifyWaitlist, slotBusy, waitWhen, WAIT_MIN_LEAD_MIN } from "@/lib/waitlist";
import { localInputToISO as toLocalISO } from "@/lib/format";
import { notifyStudents } from "@/lib/notify";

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
    await db.from("admin_alerts").insert({
      admin_id: ctx.adminId, student_id: ctx.student.id, kind: "remarcar", title: `${ctx.student.full_name} precisa remarcar`,
      body: `Aula de ${when}. Combine um novo horário com o aluno.`, url: "/admin/agenda", ref: `remarcar-${id}-${a!.starts_at}`
    });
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
  await db.from("admin_alerts").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, kind: "vaga_ocupada", title: `${ctx.student.full_name} ocupou uma vaga`, body: `Aula ${when}, pela lista de espera.`, url: "/admin/agenda", ref: `vaga-ocupada-${offerId}` });
  revalidatePath("/aluno/agenda"); revalidatePath("/aluno/inicio"); revalidatePath("/admin/agenda"); revalidatePath("/admin");
  flash("/aluno/agenda", `Vaga sua! Aula marcada para ${when}. 💪`);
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

/** Renovação do pacote pelo app: cria a cobrança e a página de pagamento (Pix ou cartão). A baixa é automática quando o pagamento cai. */
export async function startRenewalPayment(method?: string, installments?: number): Promise<{ ok: boolean; url?: string | null }> {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const bal = await getClassBalance(db as never, ctx.student.id).catch(() => null);
  if (!bal?.hasPackages || bal.credits <= 0 || bal.used < bal.credits) return { ok: false };
  const { data: pend } = await db.from("payments").select("id, ip_link").eq("student_id", ctx.student.id).gt("classes", 0).in("status", ["pending", "overdue"]).order("created_at", { ascending: false }).limit(5);
  const open = (pend || []) as { id: string; ip_link: string | null }[];
  const mine = open.find(x => x.ip_link);
  if (open.length && !mine) return { ok: false }; // o personal já lançou uma cobrança manual
  const { data: last } = await db.from("payments").select("amount, classes").eq("student_id", ctx.student.id).gt("classes", 0).order("created_at", { ascending: false }).limit(1).maybeSingle();
  const lp = last as { amount: number | string; classes: number | null } | null;
  const handle = await getHandle(ctx.adminId);
  let id = mine?.id || "";
  let amount = Number(lp?.amount || 0);
  if (mine) {
    const { data: cur } = await db.from("payments").select("amount").eq("id", mine.id).maybeSingle();
    amount = Number((cur as { amount: number | string } | null)?.amount || 0);
  }
  if (!handle || amount <= 0) return { ok: false };
  if (!id) {
    const { data: ins } = await db.from("payments").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, amount, classes: lp?.classes ?? null, due_at: todayISO(), status: "pending", notes: "Renovação pelo app" }).select("id").maybeSingle();
    id = (ins as { id: string } | null)?.id || "";
    if (!id) return { ok: false };
  }
  const opts = await getCardOptions(ctx.adminId);
  const m = opts.length ? asPayMethod(method) : "pix";
  const opt = optionFor(opts, installments);
  const extra = m === "cartao" ? cardSurcharge(amount, opt.pct) : 0;
  const origin = await siteOrigin();
  const items = [{ description: `Renovação do pacote${lp?.classes ? ` (${lp.classes} aulas)` : ""}`, price: cents(amount), quantity: 1 }, ...(extra > 0 ? [{ description: opt.n > 1 ? `Taxa do cartão (${opt.n}x)` : "Taxa do cartão", price: cents(extra), quantity: 1 }] : [])];
  const url = await createCheckoutLink({ handle, orderNsu: `pay-${id}-${m === "cartao" ? `c${opt.n}` : "p"}`, items, redirectUrl: `${origin}/aluno/inicio?pago=1`, webhookUrl: `${origin}/api/webhooks/infinitepay`, customerName: ctx.student.full_name });
  if (!url) { if (!mine) await db.from("payments").delete().eq("id", id); return { ok: false }; }
  await db.from("payments").update({ ip_link: url }).eq("id", id);
  revalidatePath("/aluno/inicio"); revalidatePath("/admin");
  return { ok: true, url };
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
