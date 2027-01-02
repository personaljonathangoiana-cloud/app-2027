"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, intOrNull, isDate, isUuid, nOrNull, s, sOrNull } from "@/lib/forms";
import { cleanInstagram, isValidInstagram } from "@/lib/instagram";
import { CODE_VALID_DAYS, codeHint, generateAccessCode, hashAccessCode } from "@/lib/student-session";

function studentPayload(fd: FormData) {
  const due = intOrNull(fd, "due_day");
  const birth = s(fd, "birth_date"), start = s(fd, "start_date");
  return {
    full_name: s(fd, "full_name", 120),
    phone: sOrNull(fd, "phone", 30),
    email: sOrNull(fd, "email", 120),
    birth_date: isDate(birth) ? birth : null,
    start_date: isDate(start) ? start : null,
    monthly_fee: nOrNull(fd, "monthly_fee") ?? 0,
    due_day: due && due >= 1 && due <= 31 ? due : null,
    goals: sOrNull(fd, "goals", 2000),
    restrictions: sOrNull(fd, "restrictions", 2000),
    notes: sOrNull(fd, "notes", 4000),
    remote_training: s(fd, "remote_training") === "1",
    instagram: (() => { const raw = s(fd, "instagram", 60); const u = cleanInstagram(raw); return isValidInstagram(u) ? u : raw.toLowerCase() === "não tenho" ? "não tenho" : null; })()
  };
}

export async function createStudent(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const data = studentPayload(fd);
  if (data.full_name.length < 2) flash("/admin/alunos/novo", "Informe o nome do aluno.", "erro");
  const { data: created, error } = await supabase.from("students").insert({ ...data, admin_id: user.id }).select("id").single();
  if (error || !created) flash("/admin/alunos/novo", "Não foi possível salvar: " + (error?.message || "erro"), "erro");
  revalidatePath("/admin/alunos");
  flash(`/admin/alunos/${created.id}`, "Aluno cadastrado! Gere o código de acesso abaixo.");
}

export async function updateStudent(id: string, fd: FormData) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) flash("/admin/alunos", "Aluno inválido.", "erro");
  const data = studentPayload(fd);
  const status = s(fd, "status") === "inactive" ? "inactive" : "active";
  if (data.full_name.length < 2) flash(`/admin/alunos/${id}/editar`, "Informe o nome do aluno.", "erro");
  const { error } = await supabase.from("students").update({ ...data, status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) flash(`/admin/alunos/${id}/editar`, "Erro ao salvar: " + error.message, "erro");
  if (status === "inactive") await supabase.from("student_sessions").update({ revoked_at: new Date().toISOString() }).eq("student_id", id).is("revoked_at", null);
  revalidatePath("/admin/alunos");
  flash(`/admin/alunos/${id}`, "Dados atualizados.");
}

export async function deleteStudent(id: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) flash("/admin/alunos", "Aluno inválido.", "erro");
  const { error } = await supabase.from("students").delete().eq("id", id);
  if (error) flash(`/admin/alunos/${id}`, "Não foi possível excluir: " + error.message, "erro");
  revalidatePath("/admin/alunos");
  flash("/admin/alunos", "Aluno e todos os dados vinculados foram excluídos.");
}

export type CodeState = { code?: string; error?: string };

/** Gera um novo código (desativa os anteriores). O código só é exibido uma vez. */
export async function generateCode(studentId: string, _prev: CodeState, _fd: FormData): Promise<CodeState> {
  try {
    const { supabase, user } = await requireAdmin();
    if (!isUuid(studentId)) return { error: "Aluno inválido." };
    const { data: st } = await supabase.from("students").select("id, status").eq("id", studentId).maybeSingle();
    if (!st) return { error: "Aluno não encontrado." };
    if (st.status !== "active") return { error: "Ative o aluno antes de gerar um código." };
    const { error: revErr } = await supabase.from("student_access_codes").update({ active: false, revoked_at: new Date().toISOString() }).eq("student_id", studentId).eq("active", true);
    if (revErr) return { error: "Não foi possível desativar o código atual: " + revErr.message };
    await supabase.from("student_access_codes").delete().eq("active", false); // libera códigos curtos antigos para reuso
    for (let attempt = 0; attempt < 12; attempt++) {
      const code = generateAccessCode();
      const { error } = await supabase.from("student_access_codes").insert({
        student_id: studentId, admin_id: user.id, code_hash: hashAccessCode(code), code_hint: codeHint(code), active: true, expires_at: new Date(Date.now() + CODE_VALID_DAYS * 86_400_000).toISOString()
      });
      if (!error) { revalidatePath(`/admin/alunos/${studentId}`); return { code }; }
      if (!error.message.includes("duplicate")) return { error: "Erro ao gerar código: " + error.message };
    }
    return { error: "Não foi possível achar um código livre. Tente novamente." };
  } catch (e) {
    // redirect() do requireAdmin precisa seguir adiante (sessão expirada → login)
    if (e && typeof e === "object" && "digest" in e && String((e as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")) throw e;
    console.error("generateCode falhou", e);
    return { error: "Falha ao gerar o código: " + (e instanceof Error ? e.message : "erro desconhecido") };
  }
}

export async function revokeAccess(studentId: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(studentId)) flash("/admin/alunos", "Aluno inválido.", "erro");
  const now = new Date().toISOString();
  await supabase.from("student_access_codes").update({ active: false, revoked_at: now }).eq("student_id", studentId).eq("active", true);
  await supabase.from("student_sessions").update({ revoked_at: now }).eq("student_id", studentId).is("revoked_at", null);
  revalidatePath(`/admin/alunos/${studentId}`);
  flash(`/admin/alunos/${studentId}`, "Acesso bloqueado: código desativado e aparelhos desconectados.");
}

export async function endSessions(studentId: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(studentId)) flash("/admin/alunos", "Aluno inválido.", "erro");
  await supabase.from("student_sessions").update({ revoked_at: new Date().toISOString() }).eq("student_id", studentId).is("revoked_at", null);
  revalidatePath(`/admin/alunos/${studentId}`);
  flash(`/admin/alunos/${studentId}`, "Todos os aparelhos do aluno foram desconectados.");
}
