"use server";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/admin";
import { requireStudent } from "@/lib/student-session";
import { flash, intOrNull, isUuid, s } from "@/lib/forms";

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
  for (const it of (plan.workout_plan_items || []) as { exercise_id: string; exercises: { name: string } | null }[]) allowed.set(it.exercise_id, it.exercises?.name || "");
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
