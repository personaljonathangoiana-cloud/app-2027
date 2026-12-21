"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, nOrNull, s } from "@/lib/forms";

export async function saveSettings(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const hero = s(fd, "hero_image_url", 500);
  const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const payload = {
    admin_id: user.id,
    display_name: s(fd, "display_name", 60) || "Personal",
    brand_name: s(fd, "brand_name", 60) || "Personal Trainer",
    brand_subtitle: s(fd, "brand_subtitle", 60) || "Personal Trainer",
    motto: s(fd, "motto", 140) || "Disciplina é o que conecta você aos seus objetivos.",
    monthly_goal: Math.max(0, nOrNull(fd, "monthly_goal") ?? 0),
    whatsapp: s(fd, "whatsapp", 30) || null,
    // só aceita imagens do bucket público "branding" do próprio projeto
    hero_image_url: hero && hero.startsWith(`${supaUrl}/storage/v1/object/public/branding/${user.id}/`) ? hero : null,
    updated_at: new Date().toISOString()
  };
  const { error } = await supabase.from("trainer_settings").upsert(payload, { onConflict: "admin_id" });
  if (error) flash("/admin/configuracoes", "Erro ao salvar: " + error.message, "erro");
  revalidatePath("/admin", "layout");
  flash("/admin/configuracoes", "Configurações salvas.");
}

export async function changePassword(fd: FormData) {
  const { supabase } = await requireAdmin();
  const p1 = s(fd, "password", 200), p2 = s(fd, "password2", 200);
  if (p1.length < 10) flash("/admin/configuracoes", "A nova senha precisa ter pelo menos 10 caracteres.", "erro");
  if (p1 !== p2) flash("/admin/configuracoes", "As senhas não coincidem.", "erro");
  const { error } = await supabase.auth.updateUser({ password: p1 });
  if (error) flash("/admin/configuracoes", "Não foi possível alterar: " + error.message, "erro");
  flash("/admin/configuracoes", "Senha alterada com sucesso.");
}

export async function saveNotifySettings(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const { error } = await supabase.from("trainer_settings").upsert({
    admin_id: user.id, notify_class_reminder: fd.get("notify_class_reminder") === "on", notify_fee: fd.get("notify_fee") === "on",
    notify_overdue: fd.get("notify_overdue") === "on", updated_at: new Date().toISOString()
  }, { onConflict: "admin_id" });
  if (error) flash("/admin/configuracoes", "Erro ao salvar: " + error.message, "erro");
  flash("/admin/configuracoes", "Notificações salvas.");
}

export async function savePix(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const { error } = await supabase.from("trainer_settings").upsert({
    admin_id: user.id, pix_key: s(fd, "pix_key", 140) || null, pix_name: s(fd, "pix_name", 25) || null, pix_city: s(fd, "pix_city", 15) || null,
    updated_at: new Date().toISOString()
  }, { onConflict: "admin_id" });
  if (error) flash("/admin/configuracoes", "Erro ao salvar: " + error.message, "erro");
  flash("/admin/configuracoes", "Pix salvo.");
}
