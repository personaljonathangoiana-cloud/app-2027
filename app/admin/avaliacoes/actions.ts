"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, isDate, isUuid, list, nOrNull, s, sOrNull } from "@/lib/forms";
import { MEASUREMENTS } from "@/lib/measurements";

export async function createAssessment(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const studentId = s(fd, "student_id");
  const date = s(fd, "assessed_at");
  if (!isUuid(studentId) || !isDate(date)) flash("/admin/avaliacoes/nova", "Selecione o aluno e a data.", "erro");
  const measurements: Record<string, number> = {};
  for (const m of MEASUREMENTS) { const v = nOrNull(fd, `m_${m.key}`); if (v !== null && v > 0 && v < 400) measurements[m.key] = v; }
  const photos = list(fd, "photo_paths").filter(p => p.startsWith(`${user.id}/${studentId}/`) && !p.includes("..")).slice(0, 8);
  const { error } = await supabase.from("physical_assessments").insert({
    admin_id: user.id, student_id: studentId, assessed_at: date,
    weight_kg: nOrNull(fd, "weight_kg"), height_cm: nOrNull(fd, "height_cm"), body_fat_percent: nOrNull(fd, "body_fat_percent"),
    measurements, photo_paths: photos, notes: sOrNull(fd, "notes", 3000)
  });
  if (error) flash(`/admin/avaliacoes/nova?aluno=${studentId}`, "Erro: " + error.message, "erro");
  revalidatePath("/admin/avaliacoes");
  flash(`/admin/avaliacoes?aluno=${studentId}`, "Avaliação registrada.");
}

export async function deleteAssessment(id: string, studentId: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) return;
  const { data } = await supabase.from("physical_assessments").select("photo_paths").eq("id", id).maybeSingle();
  await supabase.from("physical_assessments").delete().eq("id", id);
  if (data?.photo_paths?.length) await supabase.storage.from("student-progress").remove(data.photo_paths);
  revalidatePath("/admin/avaliacoes");
  flash(`/admin/avaliacoes?aluno=${studentId}`, "Avaliação excluída.");
}
