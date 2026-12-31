"use server";
import { checkPlanPenultimate } from "@/lib/plan-alerts";
import { checkRenewalAlert } from "@/lib/renewal-alerts";
import { validWorkout, workoutFullTitle, workoutKey, type WorkoutsPlan } from "@/lib/plan-workouts";
import { getAutoSettings, notifyStudents } from "@/lib/notify";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { getRetrospective, type RetroData } from "@/lib/retrospective";
import { isUuid } from "@/lib/forms";
import { firstName, spMidnight, todayISO } from "@/lib/format";
import { getClassBalance } from "@/lib/class-balance";
import { CONTRACTION_VALUES } from "@/lib/contraction";
import { buildReport, type HistSession, type Planned, type Report, type SaveItem } from "@/lib/workout-report";

export type SaveInput = {
  planId: string; workoutNo: number; startedAt: number; notes: string | null; checkinId?: string | null;
  items: {
    planItemId: string | null; exerciseId: string; name: string; setsPlanned: number;
    sets: number | null; loadKg: number | null; reps: number | null; isTime: boolean;
    hr: number | null; speed: string | null; rpe: number | null; notes: string | null; contraction?: string | null;
    onSec?: number | null; offSec?: number | null; isoSec?: number | null;
    series?: { n: number; load: number | null; reps: number | null; hz: number | null; on: number | null; off: number | null; iso: number | null; done: boolean }[] | null;
  }[];
};
export type SaveResult = { ok: true; report: Report; retro?: RetroData | null } | { ok: false; error: string };

const SPEEDS = ["Lenta", "Controlada", "Moderada", "Rápida", "Explosiva"];
const clampNum = (v: unknown, min: number, max: number, decimals = 0): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
};
const text = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** Salva o treino conduzido pelo personal e devolve o relatório de evolução (vs treino anterior e vs mês). */
export async function saveTrainerWorkout(studentId: string, input: SaveInput): Promise<SaveResult> {
  try {
    if (!isUuid(studentId) || !input || !isUuid(input.planId) || !Array.isArray(input.items)) return { ok: false, error: "Dados inválidos." };
    const { supabase, user } = await requireAdmin();

    const { data: student } = await supabase.from("students").select("id, full_name").eq("id", studentId).maybeSingle();
    if (!student) return { ok: false, error: "Aluno não encontrado." };
    const { data: plan } = await supabase.from("workout_plans").select("id, name, student_id, workouts, workout_names").eq("id", input.planId).maybeSingle();
    if (!plan || (plan as { student_id: string }).student_id !== studentId) return { ok: false, error: "Ficha não encontrada para este aluno." };
    const workoutNo = validWorkout(plan as WorkoutsPlan, input.workoutNo);
    if (!workoutNo) return { ok: false, error: "Este treino não existe mais na ficha. Atualize a tela." };
    const planTitle = workoutFullTitle(plan as WorkoutsPlan, workoutNo);

    // só aceita exercícios que realmente fazem parte da ficha
    const { data: planItems } = await supabase.from("workout_plan_items").select("*, exercises(name)").eq("plan_id", input.planId).eq("workout_no", workoutNo);
    const allowed = new Map<string, string>();
    const prescribed = new Map<string, Planned>(); // prescrição lida da ficha no servidor (não vem do navegador)
    for (const pi of (planItems || []) as unknown as { exercise_id: string; sets: number | null; reps: string | null; suggested_load: string | null; rest_seconds: number | null; hz?: string | null; on_sec?: number | null; off_sec?: number | null; iso_sec?: number | null; exercises: { name: string } | null }[]) {
      allowed.set(pi.exercise_id, pi.exercises?.name || "Exercício");
      prescribed.set(pi.exercise_id, { sets: pi.sets ?? null, reps: pi.reps ?? null, load: pi.suggested_load ?? null, rest: pi.rest_seconds ?? null, hz: pi.hz ?? null, onSec: pi.on_sec ?? null, offSec: pi.off_sec ?? null, isoSec: pi.iso_sec ?? null });
    }

    const items: SaveItem[] = [];
    for (const raw of input.items.slice(0, 60)) {
      if (!raw || !isUuid(raw.exerciseId) || !allowed.has(raw.exerciseId)) continue;
      const it: SaveItem = {
        planItemId: isUuid(raw.planItemId) ? raw.planItemId : null, exerciseId: raw.exerciseId, name: allowed.get(raw.exerciseId) || "Exercício",
        setsPlanned: clampNum(raw.setsPlanned, 0, 50) ?? 0, sets: clampNum(raw.sets, 0, 50),
        loadKg: clampNum(raw.loadKg, 0, 2000, 2), reps: clampNum(raw.reps, 0, 3600), isTime: !!raw.isTime || raw.contraction === "iso",
        contraction: typeof raw.contraction === "string" && CONTRACTION_VALUES.includes(raw.contraction) ? raw.contraction : null,
        onSec: clampNum(raw.onSec, 0, 600), offSec: clampNum(raw.offSec, 0, 600), isoSec: clampNum(raw.isoSec, 0, 3600),
        hr: clampNum(raw.hr, 1, 400), speed: typeof raw.speed === "string" && SPEEDS.includes(raw.speed) ? raw.speed : null,
        rpe: clampNum(raw.rpe, 1, 10), notes: text(raw.notes, 500), planned: prescribed.get(raw.exerciseId),
        series: Array.isArray(raw.series) ? raw.series.slice(0, 50).map((s, k) => ({
          n: k + 1, load: clampNum(s?.load, 0, 2000, 2), reps: clampNum(s?.reps, 0, 3600), hz: clampNum(s?.hz, 1, 400),
          on: clampNum(s?.on, 0, 600), off: clampNum(s?.off, 0, 600), iso: clampNum(s?.iso, 0, 3600), done: s?.done === true
        })) : null
      };
      if (it.sets === null && it.loadKg === null && it.reps === null && it.hr === null && it.rpe === null && !it.speed && !it.notes) continue;
      items.push(it);
    }
    if (items.length === 0) return { ok: false, error: "Registre ao menos um exercício antes de concluir." };

    const now = new Date();
    const startedMs = Number(input.startedAt);
    const startedAt = Number.isFinite(startedMs) && startedMs > now.getTime() - 12 * 3600_000 && startedMs <= now.getTime() ? new Date(startedMs) : null;
    const duration = startedAt ? Math.min(599, Math.max(1, Math.round((now.getTime() - startedAt.getTime()) / 60_000))) : null;
    const rpes = items.map(i => i.rpe).filter((x): x is number => x !== null);
    const effort = rpes.length ? Math.min(10, Math.max(1, Math.round(rpes.reduce((a, b) => a + b, 0) / rpes.length))) : null;

    // histórico (antes de inserir a sessão nova)
    const { data: histData } = await supabase.from("workout_sessions")
      .select("id, plan_id, workout_no, completed_at, duration_minutes, effort, workout_session_items(exercise_id, exercise_name, completed, actual_load, actual_reps, sets_done, load_kg, reps_done, is_time, hr_bpm, speed, rpe, contraction_type, sets_detail)")
      .eq("student_id", studentId).order("completed_at", { ascending: false }).limit(60);
    // Treino A se compara com Treino A, B com B...
    const history = ((histData || []) as unknown as (HistSession & { workout_no: number | null })[]).map(h => ({ ...h, plan_id: h.plan_id ? workoutKey(h.plan_id, h.workout_no) : null }));

    const { data: session, error } = await supabase.from("workout_sessions").insert({
      student_id: studentId, admin_id: user.id, plan_id: input.planId, workout_no: workoutNo, plan_name: planTitle,
      started_at: startedAt ? startedAt.toISOString() : null, completed_at: now.toISOString(),
      duration_minutes: duration, effort, notes: text(input.notes, 1000), trainer_led: true
    }).select("id").single();
    if (error || !session) return { ok: false, error: "Não foi possível salvar o treino agora. Tente novamente." };
    const sessionId = (session as { id: string }).id;

    const { error: itemsError } = await supabase.from("workout_session_items").insert(items.map(i => ({
      session_id: sessionId, exercise_id: i.exerciseId, exercise_name: i.name,
      completed: i.setsPlanned > 0 ? (i.sets ?? 0) >= i.setsPlanned : true,
      actual_load: i.loadKg !== null ? `${i.loadKg} kg` : null,
      actual_reps: i.reps !== null ? `${i.reps}${i.isTime ? "s" : ""}` : null,
      sets_done: i.sets, load_kg: i.loadKg, reps_done: i.reps, is_time: i.isTime, hr_bpm: i.hr, speed: i.speed, rpe: i.rpe, contraction_type: i.contraction ?? null,
      on_sec: i.onSec ?? null, off_sec: i.offSec ?? null, iso_sec: i.isoSec ?? null,
      notes: i.notes, sets_detail: i.series && i.series.length ? i.series : null,
      planned_sets: i.planned?.sets ?? null, planned_reps: i.planned?.reps ?? null, planned_load: i.planned?.load ?? null,
      planned_rest: i.planned?.rest ?? null, planned_hz: i.planned?.hz ?? null
    })));
    if (itemsError) {
      await supabase.from("workout_sessions").delete().eq("id", sessionId); // não deixa sessão pela metade
      return { ok: false, error: "Não foi possível salvar as métricas do treino. Tente novamente." };
    }

    await checkPlanPenultimate(supabase, user.id, studentId, input.planId);
    // aviso de renovação para o aluno: só ao terminar o treino (aulas experimentais não entram)
    if (isUuid(input.checkinId)) {
      const { data: ck } = await supabase.from("student_checkins").select("is_trial").eq("id", input.checkinId).eq("student_id", studentId).maybeSingle();
      if (ck && !(ck as { is_trial: boolean | null }).is_trial) await feeNotices(supabase, user.id, studentId, "finish");
    }
    if (isUuid(input.checkinId)) await supabase.from("student_checkins").update({ session_id: sessionId, plan_id: input.planId }).eq("id", input.checkinId).eq("student_id", studentId);

    const report = buildReport({
      sessionId, planId: workoutKey(input.planId, workoutNo), planName: planTitle, nowISO: now.toISOString(),
      studentFirstName: firstName((student as { full_name: string }).full_name), studentName: (student as { full_name: string }).full_name,
      plannedCount: (planItems || []).length, durationMinutes: duration, items, history
    });
    try { const bal = await getClassBalance(supabase, studentId); report.classNo = bal.hasPackages ? bal.used : null; } catch { report.classNo = null; }
    // retrospectiva só ao fechar um ciclo de 10 aulas (10, 20, 30...)
    let retro: RetroData | null = null;
    if (report.classNo && report.classNo % 10 === 0) { try { retro = await getRetrospective(supabase as never, student as { id: string; full_name: string }, user.id); } catch { retro = null; } }
    revalidatePath(`/admin/alunos/${studentId}`);
    revalidatePath("/admin");
    return { ok: true, report, retro };
  } catch {
    return { ok: false, error: "Algo deu errado ao salvar. Tente novamente." };
  }
}

export type CheckinResult = { ok: true; id: string; at: string; already: boolean } | { ok: false; error: string };

/** Check-in do aluno ao começar o treino. Se já houve check-in hoje, devolve o mesmo (não duplica). */
export async function checkInStudent(studentId: string, isTrial = false, extra = false): Promise<CheckinResult> {
  try {
    if (!isUuid(studentId)) return { ok: false, error: "Aluno inválido." };
    const { supabase, user } = await requireAdmin();
    const { data: student } = await supabase.from("students").select("id").eq("id", studentId).maybeSingle();
    if (!student) return { ok: false, error: "Aluno não encontrado." };
    const { data: existing } = await supabase.from("student_checkins").select("id, checked_in_at").eq("student_id", studentId)
      .gte("checked_in_at", spMidnight(todayISO())).order("checked_in_at", { ascending: false }).limit(1);
    const ex = (existing || [])[0] as { id: string; checked_in_at: string } | undefined;
    if (ex && !extra) return { ok: true, id: ex.id, at: ex.checked_in_at, already: true };
    const { data: created, error } = await supabase.from("student_checkins").insert({ student_id: studentId, admin_id: user.id, is_trial: !!isTrial }).select("id, checked_in_at").single();
    if (error || !created) return { ok: false, error: "Não foi possível registrar o check-in agora. Tente novamente." };
    if (!extra && (await getAutoSettings(user.id)).checkin)
      await notifyStudents(user.id, [studentId], { title: "✅ Check-in confirmado!", body: isTrial ? "Sua aula experimental foi registrada. Bom treino!" : "Sua aula de hoje foi registrada. Bom treino!", kind: "checkin", url: "/aluno/inicio" });
    await referralNotice(supabase, user.id, studentId); // indicação: primeira aula do amigo
    if (!isTrial) await retroNotice(supabase, user.id, studentId); // 1º: retrospectiva (aula 10, 20, 30…)
    if (!isTrial) await feeNotices(supabase, user.id, studentId, "checkin"); // 2º: avisos de renovação
    revalidatePath(`/admin/alunos/${studentId}`);
    const c = created as { id: string; checked_in_at: string };
    return { ok: true, id: c.id, at: c.checked_in_at, already: false };
  } catch {
    return { ok: false, error: "Algo deu errado no check-in. Tente novamente." };
  }
}

type Db = Awaited<ReturnType<typeof requireAdmin>>["supabase"];

/** Primeira aula de um aluno que veio por indicação: avisa o personal para liberar o benefício e agradece a quem indicou. */
async function referralNotice(supabase: Db, adminId: string, studentId: string) {
  try {
    const { data: st } = await supabase.from("students").select("full_name, referred_by, referral_first_class_at").eq("id", studentId).maybeSingle();
    const s = st as { full_name: string; referred_by: string | null; referral_first_class_at: string | null } | null;
    if (!s?.referred_by || s.referral_first_class_at) return;
    const { data: claimed } = await supabase.from("students").update({ referral_first_class_at: new Date().toISOString() }).eq("id", studentId).is("referral_first_class_at", null).select("id");
    if (!claimed || claimed.length === 0) return;
    const [{ data: ref }, { data: cfg }] = await Promise.all([
      supabase.from("students").select("full_name").eq("id", s.referred_by).maybeSingle(),
      supabase.from("trainer_settings").select("referral_benefit").eq("admin_id", adminId).maybeSingle()
    ]);
    const who = (ref as { full_name: string } | null)?.full_name || "um aluno";
    const benefit = (cfg as { referral_benefit: string | null } | null)?.referral_benefit || null;
    await supabase.from("admin_alerts").upsert({
      admin_id: adminId, student_id: s.referred_by, kind: "indicacao", title: `Indicação virou aula: ${s.full_name}`,
      body: `${s.full_name} fez a primeira aula, indicado por ${who}.${benefit ? ` Libere o benefício: ${benefit}.` : " Libere o benefício combinado."}`,
      url: `/admin/alunos/${s.referred_by}`, ref: `indicacao-${studentId}`
    }, { onConflict: "admin_id,ref", ignoreDuplicates: true });
    await notifyStudents(adminId, [s.referred_by], {
      title: "Seu amigo fez a primeira aula! 🎉", body: benefit ? `Obrigado pela indicação! Seu benefício: ${benefit}. Combine com seu personal.` : "Obrigado pela indicação!",
      kind: "aviso", url: "/aluno/inicio", ref: `indicacao-${studentId}`
    });
  } catch { /* opcional */ }
}

/** Na aula 10, 20, 30…: aviso com a retrospectiva pronta (aparece logo depois do "Check-in confirmado" e antes dos avisos de renovação). */
async function retroNotice(supabase: Db, adminId: string, studentId: string) {
  try {
    const { count } = await supabase.from("student_checkins").select("id", { count: "exact", head: true }).eq("student_id", studentId).eq("is_trial", false);
    const n = count || 0;
    if (n > 0 && n % 10 === 0)
      await notifyStudents(adminId, [studentId], { title: `Aula ${n} concluída! 🏆`, body: `Você completou ${n === 10 ? "suas primeiras 10 aulas" : "mais 10 aulas"}. Sua retrospectiva está pronta, toque em "Ver agora" para assistir. Ela aparece só uma vez.`, kind: "aviso", url: "/aluno/inicio?retro=1", ref: `retro-${studentId}-${n / 10}` });
  } catch { /* opcional */ }
}

/** Avisos financeiros discretos, disparados só no check-in do aluno (nunca quebram o check-in). */
async function feeNotices(supabase: Db, adminId: string, studentId: string, phase: "checkin" | "finish") {
  try {
    const { data: st } = await supabase.from("trainer_settings").select("notify_fee, fee_reminder_class, notify_overdue").eq("admin_id", adminId).maybeSingle();
    const cfg = { fee: true, nth: 10, overdue: true, ...(st ? { fee: (st as { notify_fee: boolean }).notify_fee, nth: (st as { fee_reminder_class: number }).fee_reminder_class, overdue: (st as { notify_overdue: boolean }).notify_overdue } : {}) };

    // 1) pacote de aulas: aviso na última aula do pacote (saldo = aulas pagas − check-ins). O aviso de renovação do ALUNO só sai ao terminar o treino.
    const bal = await getClassBalance(supabase, studentId);
    if (phase === "checkin") await checkRenewalAlert(supabase, adminId, studentId); // alerta para o personal (independe do aviso ao aluno)
    if (phase === "finish" && bal.hasPackages && cfg.fee && bal.used === bal.credits)
      await notifyStudents(adminId, [studentId], { title: "Seu pacote está completo", body: "Obrigado pela confiança e pela dedicação. A renovação já está disponível no app.", kind: "vencimento", url: "/aluno/inicio", ref: `renov-pop-${studentId}-${bal.credits}-${todayISO()}` });

    // 1b) novo pacote já pago: aviso na primeira aula dele
    if (phase === "checkin" && cfg.fee && bal.hasPackages) {
      const { data: lastPaid } = await supabase.from("payments").select("classes").eq("student_id", studentId).eq("status", "paid").gt("classes", 0).order("paid_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
      const L = Number((lastPaid as { classes: number } | null)?.classes || 0);
      if (L > 0 && bal.credits > L && bal.used === bal.credits - L + 1)
        await notifyStudents(adminId, [studentId], { title: "Novo pacote iniciado", body: `Aula 1 de ${L}. Bom treino!`, kind: "aviso", url: "/aluno/inicio", ref: `pack-start-${studentId}-${bal.credits}` });
    }

    // 2) atraso: uma única vez — primeira aula além do pacote sem novo pagamento, ou aula após vencimento em aberto
    if (phase === "finish" && cfg.overdue && bal.hasPackages && bal.used === bal.credits + 1) {
      // 1ª aula depois do pacote: só avisa se já existe uma cobrança de novo pacote em aberto (sem cobrança lançada, o aluno não recebe pop-up; o personal já tem o alerta)
      const { count: pendCount } = await supabase.from("payments").select("id", { count: "exact", head: true }).eq("student_id", studentId).gt("classes", 0).in("status", ["pending", "overdue"]);
      if (pendCount)
        await notifyStudents(adminId, [studentId], { title: "Renovação disponível", body: "Seu pacote está disponível para renovação no app.", kind: "vencimento", url: "/aluno/inicio" });
    }
    else if (phase === "finish" && cfg.overdue) {
      const { data: late } = await supabase.from("payments").select("id, due_at").eq("student_id", studentId).gt("classes", 0).in("status", ["pending", "overdue"]).is("overdue_notified_at", null).lt("due_at", todayISO()).order("due_at", { ascending: false });
      const list = (late || []) as { id: string; due_at: string }[];
      if (list.length) {
        const [y, m, d] = list[0].due_at.split("-");
        await notifyStudents(adminId, [studentId], { title: "Renovação disponível", body: "Seu pacote terminou e a renovação já está disponível no app.", kind: "vencimento", url: "/aluno/inicio" });
        await supabase.from("payments").update({ overdue_notified_at: new Date().toISOString() }).in("id", list.map(p => p.id));
        void y;
      }
    }
  } catch { /* aviso é opcional */ }
}


/** Ajuste manual: aulas do pacote que o aluno já usou antes do app registrar check-ins (0 a 200). */
export async function setClassAdjust(studentId: string, fd: FormData) {
  if (!isUuid(studentId)) return;
  const { supabase } = await requireAdmin();
  const n = Math.max(0, Math.min(200, Math.round(Number(String(fd.get("adjust") || "0").replace(",", ".")) || 0)));
  await supabase.from("students").update({ classes_adjust: n }).eq("id", studentId);
  revalidatePath(`/admin/alunos/${studentId}`);
}

/** O personal entrega uma medalha personalizada ao aluno (aparece em Conquistas e como aviso). */
export async function giveBadge(studentId: string, fd: FormData) {
  const { supabase, user } = await requireAdmin();
  if (!isUuid(studentId)) return;
  const title = String(fd.get("title") || "").trim().slice(0, 60);
  const message = String(fd.get("message") || "").trim().slice(0, 240);
  if (!title) return;
  const { data: st } = await supabase.from("students").select("id").eq("id", studentId).maybeSingle();
  if (!st) return;
  const { error } = await supabase.from("student_badges").insert({ admin_id: user.id, student_id: studentId, title, message: message || null });
  if (error) return;
  await notifyStudents(user.id, [studentId], { title: `Medalha nova: ${title} 🏅`, body: message || `Você conquistou a medalha ${title}. Veja em Conquistas.`, kind: "aviso", url: "/aluno/conquistas" });
  revalidatePath(`/admin/alunos/${studentId}`);
}

export async function removeBadge(studentId: string, badgeId: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(studentId) || !isUuid(badgeId)) return;
  await supabase.from("student_badges").delete().eq("id", badgeId).eq("student_id", studentId);
  revalidatePath(`/admin/alunos/${studentId}`);
}
