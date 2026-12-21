import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAllowedAdmin } from "@/lib/admin-emails";
import type { TrainerSettings } from "@/lib/types";

export type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

/** Garante que existe um personal logado e autorizado. Use no início de toda página/ação do painel. */
export const requireAdmin = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!isAllowedAdmin(user.email)) redirect("/login?erro=nao-autorizado");
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") redirect("/login");
  return { supabase, user };
});

export const DEFAULT_SETTINGS: Omit<TrainerSettings, "admin_id"> = {
  display_name: "Jonathan", brand_name: "Jonathan Goiana", brand_subtitle: "Personal Trainer",
  motto: "Disciplina é o que conecta você aos seus objetivos.", monthly_goal: 20000, whatsapp: null, hero_image_url: null
};

export const getSettings = cache(async (): Promise<TrainerSettings> => {
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("trainer_settings").select("*").eq("admin_id", user.id).maybeSingle();
  if (data) return { ...DEFAULT_SETTINGS, ...(data as TrainerSettings), monthly_goal: Number((data as TrainerSettings).monthly_goal || 0) };
  await supabase.from("trainer_settings").insert({ admin_id: user.id });
  return { admin_id: user.id, ...DEFAULT_SETTINGS };
});
