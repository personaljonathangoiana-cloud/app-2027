"use server";
import { headers } from "next/headers";
import { requireAdmin } from "@/lib/auth";
import { generateInviteToken, hashInviteToken, INVITE_DAYS } from "@/lib/quick-signup";
import { normalizeBrPhone } from "@/lib/quick-signup-shared";

export type QuickInviteResult = { url?: string; phone?: string; error?: string };

/** Gera um link de cadastro de uso único e salva a mensagem para os próximos envios. */
export async function createQuickInvite(phoneRaw: string, message: string, trial = false): Promise<QuickInviteResult> {
  const { supabase, user } = await requireAdmin();
  const phone = normalizeBrPhone(typeof phoneRaw === "string" ? phoneRaw : "");
  if (!phone) return { error: "Digite um WhatsApp válido, com DDD." };
  const msg = typeof message === "string" ? message.trim().slice(0, 1500) : "";
  if (!msg.includes("{link}")) return { error: "A mensagem precisa ter {link} no lugar do link de cadastro." };

  const token = generateInviteToken();
  const expires = new Date(Date.now() + INVITE_DAYS * 86_400_000);
  const { error } = await supabase.from("student_invites").insert({
    admin_id: user.id, token_hash: hashInviteToken(token), phone, expires_at: expires.toISOString(), trial: trial === true
  });
  if (error) return { error: "Não foi possível gerar o link: " + error.message };

  await supabase.from("trainer_settings").upsert({ admin_id: user.id, quick_signup_message: msg }, { onConflict: "admin_id" });

  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || "https";
  return { url: `${proto}://${host}/cadastro/${token}`, phone };
}
