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
    referral_benefit: s(fd, "referral_benefit", 140) || null,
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
  let erro: string | null = null;
  try {
    const { supabase, user } = await requireAdmin();
    let link = s(fd, "payment_link", 500);
    if (link && !/^https?:\/\//i.test(link)) link = "https://" + link;
    if (link) {
      try { const u = new URL(link); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".")) throw new Error("x"); }
      catch { erro = "O link de pagamento parece inválido. Cole o endereço completo (ex.: https://...)."; }
    }
    if (!erro) {
      const { error } = await supabase.from("trainer_settings").upsert({
        admin_id: user.id, pix_key: s(fd, "pix_key", 140) || null, pix_name: s(fd, "pix_name", 25) || null, pix_city: s(fd, "pix_city", 15) || null, pix_method: s(fd, "pix_method", 12) === "chave" ? "chave" : "infinitepay",
        payment_link: link || null, pix_qr_url: /^https:\/\//i.test(s(fd, "pix_qr_url", 600)) ? s(fd, "pix_qr_url", 600) : null,
        updated_at: new Date().toISOString()
      }, { onConflict: "admin_id" });
      if (error) { console.error("savePix", error); erro = "Erro ao salvar: " + error.message; }
    }
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
    console.error("savePix", e);
    erro = "Erro ao salvar: " + (e instanceof Error ? e.message : "tente novamente.");
  }
  if (erro) flash("/admin/configuracoes", erro, "erro");
  flash("/admin/configuracoes", "Pix e link de pagamento salvos.");
}

/** Pagamentos e loja: taxa de entrega das marmitas, cartão e parcelamento (o Pix da InfinitePay não tem chave aqui). */
export async function savePaymentsStore(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const fee = Math.min(500, Math.max(0, nOrNull(fd, "marmita_delivery_fee") ?? 0));
  const pct = Math.min(30, Math.max(0, nOrNull(fd, "card_fee_pct") ?? 4.2));
  // "2=6,1; 3=7,3" -> {"2":6.1,"3":7.3}
  const table: Record<string, number> = {};
  for (const part of s(fd, "card_fee_table", 300).split(/[;\n]+/)) {
    const m = /^\s*(\d{1,2})\s*x?\s*[=:]\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*%?\s*$/.exec(part);
    if (!m) continue;
    const n = Number(m[1]), v = Number(m[2].replace(",", "."));
    if (n >= 2 && n <= 12 && v >= 0 && v <= 30) table[String(n)] = v;
  }
  const { error } = await supabase.from("trainer_settings").update({
    marmita_delivery_fee: fee,
    card_enabled: fd.get("card_enabled") === "on",
    card_fee_pct: pct,
    installments_enabled: fd.get("installments_enabled") === "on",
    card_fee_table: table,
    updated_at: new Date().toISOString()
  }).eq("admin_id", user.id);
  if (error) flash("/admin/configuracoes", "Erro ao salvar: " + error.message, "erro");
  revalidatePath("/admin/configuracoes");
  flash("/admin/configuracoes", "Pagamentos e loja salvos.");
}
