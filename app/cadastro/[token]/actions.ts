"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/admin";
import { clientIpHash, createStudentSession, isRateLimited, recordAttempt } from "@/lib/student-session";
import { hashInviteToken, isPlausibleInviteToken } from "@/lib/quick-signup";
import { formatBrPhone, normalizeBrPhone } from "@/lib/quick-signup-shared";
import { cleanInstagram, isValidInstagram } from "@/lib/instagram";
import { s, sOrNull } from "@/lib/forms";

/** Conclui o cadastro feito pelo próprio aluno: cria o aluno, abre a sessão e leva para o app. */
export async function completeSignup(token: string, fd: FormData) {
  if (!isPlausibleInviteToken(token)) redirect("/aluno");
  const back: (msg: string) => never = (msg) => redirect(`/cadastro/${token}?erro=${encodeURIComponent(msg)}`);

  const ipHash = await clientIpHash();
  if (await isRateLimited(ipHash)) back("Muitas tentativas. Aguarde alguns minutos e tente novamente.");

  const fullName = s(fd, "full_name", 120);
  const phone = normalizeBrPhone(s(fd, "phone", 30));
  const email = sOrNull(fd, "email", 120);
  if (fullName.length < 2) back("Informe seu nome completo.");
  if (!phone) back("Informe um WhatsApp válido, com DDD.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) back("Informe um e-mail válido ou deixe o campo em branco.");

  const db = createServiceClient();
  const { data: inv } = await db.from("student_invites").select("id, admin_id, expires_at, used_at")
    .eq("token_hash", hashInviteToken(token)).maybeSingle();
  const invite = inv as { id: string; admin_id: string; expires_at: string; used_at: string | null } | null;
  if (!invite || invite.used_at || new Date(invite.expires_at) < new Date()) {
    await recordAttempt(ipHash, false);
    redirect(`/cadastro/${token}`);
  }

  // Reserva o link (uso único): se outra pessoa já usou, nenhuma linha é atualizada.
  const { data: claimed } = await db.from("student_invites").update({ used_at: new Date().toISOString() })
    .eq("id", invite.id).is("used_at", null).select("id");
  if (!claimed || claimed.length === 0) redirect(`/cadastro/${token}`);

  const { data: student, error } = await db.from("students").insert({
    admin_id: invite.admin_id,
    full_name: fullName,
    phone: formatBrPhone(phone),
    email,
    instagram: (() => { const u = cleanInstagram(s(fd, "instagram", 60)); return u && isValidInstagram(u) ? u : null; })(),
    goals: sOrNull(fd, "goals", 2000),
    restrictions: sOrNull(fd, "restrictions", 2000),
    start_date: new Date().toISOString().slice(0, 10),
    monthly_fee: 0,
    status: "active"
  }).select("id").single();
  if (error || !student) {
    await db.from("student_invites").update({ used_at: null }).eq("id", invite.id);
    back("Não foi possível concluir o cadastro agora. Tente novamente.");
  }

  await db.from("student_invites").update({ student_id: student.id }).eq("id", invite.id);
  await recordAttempt(ipHash, true);
  await createStudentSession(student.id, invite.admin_id);
  revalidatePath("/admin/alunos");
  revalidatePath("/admin");
  redirect("/aluno/inicio");
}
