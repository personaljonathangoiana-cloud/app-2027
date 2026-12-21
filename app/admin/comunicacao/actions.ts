"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, isUuid, s } from "@/lib/forms";
import { pushToAllStudentsOf, pushToStudents } from "@/lib/push";

export async function sendTrainerMessage(studentId: string, fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const body = s(fd, "body", 2000);
  if (!isUuid(studentId) || !body) return;
  const { error } = await supabase.from("messages").insert({ admin_id: user.id, student_id: studentId, sender: "trainer", body });
  if (error) flash(`/admin/comunicacao/${studentId}`, "Erro ao enviar: " + error.message, "erro");
  await pushToStudents([studentId], { title: "Nova mensagem do seu personal", body: body.length > 120 ? body.slice(0, 117) + "…" : body, url: "/aluno/mensagens", tag: "mensagem" });
  revalidatePath(`/admin/comunicacao/${studentId}`);
}

export async function createAnnouncement(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const title = s(fd, "title", 120), body = s(fd, "body", 3000), target = s(fd, "student_id");
  if (!title || !body) flash("/admin/comunicacao", "Preencha título e mensagem do aviso.", "erro");
  const { error } = await supabase.from("announcements").insert({ admin_id: user.id, title, body, student_id: isUuid(target) ? target : null });
  if (error) flash("/admin/comunicacao", "Erro: " + error.message, "erro");
  const note = { title, body: body.length > 120 ? body.slice(0, 117) + "…" : body, url: "/aluno/inicio", tag: "aviso" };
  if (isUuid(target)) await pushToStudents([target], note); else await pushToAllStudentsOf(user.id, note);
  revalidatePath("/admin/comunicacao");
  flash("/admin/comunicacao", isUuid(target) ? "Aviso enviado ao aluno." : "Aviso publicado para todos os alunos.");
}

export async function deleteAnnouncement(id: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) return;
  await supabase.from("announcements").delete().eq("id", id);
  revalidatePath("/admin/comunicacao");
  flash("/admin/comunicacao", "Aviso removido.");
}

export async function markAlertRead(id: string) {
  const { supabase } = await requireAdmin();
  if (isUuid(id)) await supabase.from("admin_alerts").update({ read_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/admin/comunicacao"); revalidatePath("/admin");
}
export async function markAllAlertsRead() {
  const { supabase, user } = await requireAdmin();
  await supabase.from("admin_alerts").update({ read_at: new Date().toISOString() }).eq("admin_id", user.id).is("read_at", null);
  revalidatePath("/admin/comunicacao"); revalidatePath("/admin");
}
