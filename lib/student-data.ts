import "server-only";
import { cache } from "react";
import { createServiceClient } from "@/lib/supabase/admin";
import { DEFAULT_SETTINGS } from "@/lib/auth";
import type { TrainerSettings } from "@/lib/types";

/** Marca e contato do personal responsável pelo aluno logado. */
export const getTrainerForStudent = cache(async (adminId: string): Promise<Omit<TrainerSettings, "admin_id">> => {
  const { data } = await createServiceClient().from("trainer_settings")
    .select("display_name, brand_name, brand_subtitle, motto, monthly_goal, whatsapp, hero_image_url").eq("admin_id", adminId).maybeSingle();
  return { ...DEFAULT_SETTINGS, ...(data || {}) };
});
