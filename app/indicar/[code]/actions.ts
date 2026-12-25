"use server";
import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/admin";
import { generateInviteToken, hashInviteToken, INVITE_DAYS } from "@/lib/quick-signup";

const OK = /^[a-f0-9]{10}$/;

/** O amigo toca no botão: gera um link de cadastro de aula experimental ligado a quem indicou. */
export async function startReferral(code: string) {
  if (!OK.test(code)) redirect("/aluno");
  const db = createServiceClient();
  const { data } = await db.from("students").select("id, admin_id, status").eq("referral_code", code).maybeSingle();
  const st = data as { id: string; admin_id: string; status: string } | null;
  if (!st || st.status !== "active") redirect(`/indicar/${code}`);
  // limite simples: no máximo 30 links por indicador a cada 24 horas
  const { count } = await db.from("student_invites").select("id", { count: "exact", head: true }).eq("referred_by", st.id).gte("created_at", new Date(Date.now() - 86_400_000).toISOString());
  if ((count || 0) >= 30) redirect(`/indicar/${code}?erro=${encodeURIComponent("Muitos cadastros por este link hoje. Tente novamente amanhã.")}`);
  const token = generateInviteToken();
  const { error } = await db.from("student_invites").insert({
    admin_id: st.admin_id, token_hash: hashInviteToken(token), phone: "", expires_at: new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString(), trial: true, referred_by: st.id
  });
  if (error) redirect(`/indicar/${code}?erro=${encodeURIComponent("Não foi possível abrir o cadastro agora. Tente novamente.")}`);
  redirect(`/cadastro/${token}`);
}
