"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, isUuid, s } from "@/lib/forms";

export async function sendTrainerMessage(studentId: string, fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const body = s(fd, "body", 2000);
  if (!isUuid(studentId) || !body) return;
  const { error } = await supabase.from("messages").insert({ admin_id: user.id, student_id: studentId, sender: "trainer", body });
  if (error) flash(`/admin/comunicacao/${studentId}`, "Erro ao enviar: " + error.message, "erro");
  revalidatePath(`/admin/comunicacao/${studentId}`);
}

export async function createAnnouncement(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const title = s(fd, "title", 120), body = s(fd, "body", 3000), target = s(fd, "student_id");
  if (!title || !body) flash("/admin/comunicacao", "Preencha título e mensagem do aviso.", "erro");
  const { error } = await supabase.from("announcements").insert({ admin_id: user.id, title, body, student_id: isUuid(target) ? target : null });
  if (error) flash("/admin/comunicacao", "Erro: " + error.message, "erro");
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
