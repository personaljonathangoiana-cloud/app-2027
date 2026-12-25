"use server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/admin";
import { CODE_VALID_DAYS, clientIpHash, codeHint, createStudentSession, generateAccessCode, hashAccessCode, isRateLimited, recordAttempt } from "@/lib/student-session";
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
  const num = (v: string) => Number(v.replace(",", ".").replace(/[^0-9.]/g, ""));
  let height = num(s(fd, "height", 10)); if (height > 3 && height < 260) height = height / 100; // aceita 170 como 1,70
  const weight = num(s(fd, "weight", 10));
  const birth = s(fd, "birth_date", 12);
  const ig = s(fd, "instagram", 60);
  const health = s(fd, "restrictions", 2000);
  if (fullName.length < 2) back("Informe seu nome completo.");
  if (!phone) back("Informe um WhatsApp válido, com DDD.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth) || birth < "1920-01-01" || birth > new Date().toISOString().slice(0, 10)) back("Informe sua data de nascimento.");
  if (!(height >= 0.5 && height <= 2.6)) back("Informe uma altura válida, por exemplo 1,70.");
  if (!(weight >= 20 && weight <= 400)) back("Informe um peso válido, por exemplo 68,5.");
  const igUser = cleanInstagram(ig);
  if (!(isValidInstagram(igUser) || ig.toLowerCase() === "não tenho")) back("Escolha seu perfil do Instagram no menu ou marque “Não tenho Instagram”.");
  if (health.length < 2) back("Preencha as observações de saúde. Se não tiver nada, escreva “Nenhuma”.");

  const db = createServiceClient();
  const { data: inv } = await db.from("student_invites").select("id, admin_id, expires_at, used_at, trial, referred_by")
    .eq("token_hash", hashInviteToken(token)).maybeSingle();
  const invite = inv as { id: string; admin_id: string; expires_at: string; used_at: string | null; trial: boolean; referred_by: string | null } | null;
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
    birth_date: birth,
    height_m: Math.round(height * 100) / 100,
    weight_kg: Math.round(weight * 10) / 10,
    instagram: isValidInstagram(igUser) ? igUser : "não tenho",
    restrictions: health,
    start_date: new Date().toISOString().slice(0, 10),
    monthly_fee: 0,
    referred_by: invite.referred_by,
    status: "active"
  }).select("id").single();
  if (error || !student) {
    await db.from("student_invites").update({ used_at: null }).eq("id", invite.id);
    back("Não foi possível concluir o cadastro agora. Tente novamente.");
  }

  await db.from("student_invites").update({ student_id: student.id }).eq("id", invite.id);
  await recordAttempt(ipHash, true);
  await createStudentSession(student.id, invite.admin_id);
  // gera o código de acesso (para o aluno entrar no app instalado, principalmente no iPhone)
  for (let i = 0; i < 12; i++) {
    const code = generateAccessCode();
    const { error: ce } = await db.from("student_access_codes").insert({
      student_id: student.id, admin_id: invite.admin_id, code_hash: hashAccessCode(code), code_hint: codeHint(code), active: true,
      expires_at: new Date(Date.now() + CODE_VALID_DAYS * 86_400_000).toISOString()
    });
    if (!ce) {
      (await cookies()).set("jg_welcome", code, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: invite.trial ? 3600 : 900 });
      break;
    }
  }
  revalidatePath("/admin/alunos");
  revalidatePath("/admin");
  redirect(invite.trial ? "/aluno/agendar-experimental" : "/aluno/bem-vindo");
}
