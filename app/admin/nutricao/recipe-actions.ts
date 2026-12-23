"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, intOrNull, isUuid, s, sOrNull } from "@/lib/forms";

const BACK = "/admin/nutricao";
const VIDEO_HOSTS = /^https:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com|drive\.google\.com|instagram\.com)\//i;

export async function saveRecipe(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = s(fd, "id");
  const title = s(fd, "title", 140);
  if (!title) flash(BACK, "Dê um nome à receita.", "erro");
  const photo = s(fd, "photo_url", 600), video = s(fd, "video_url", 500);
  const row = {
    admin_id: user.id, title, category: s(fd, "category", 60) || "Almoço e jantar",
    summary: sOrNull(fd, "summary", 200),
    photo_url: /^https:\/\//i.test(photo) ? photo : null,
    prep_minutes: intOrNull(fd, "prep_minutes"), servings: intOrNull(fd, "servings"),
    kcal: intOrNull(fd, "kcal"), protein_g: intOrNull(fd, "protein_g"),
    ingredients: sOrNull(fd, "ingredients", 4000), steps: sOrNull(fd, "steps", 6000),
    video_url: VIDEO_HOSTS.test(video) ? video : null,
    sort_order: intOrNull(fd, "sort_order") ?? 0,
    published: fd.get("published") === "on"
  };
  const q = isUuid(id) ? supabase.from("fit_recipes").update(row).eq("id", id) : supabase.from("fit_recipes").insert(row);
  const { error } = await q;
  if (error) flash(BACK, "Não foi possível salvar a receita: " + error.message, "erro");
  revalidatePath(BACK); revalidatePath("/aluno/nutricao");
  flash(BACK, "Receita salva.");
}

export async function toggleRecipe(id: string, value: boolean) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) flash(BACK, "Receita inválida.", "erro");
  await supabase.from("fit_recipes").update({ published: value }).eq("id", id);
  revalidatePath(BACK); revalidatePath("/aluno/nutricao");
  flash(BACK, value ? "Receita publicada." : "Receita escondida dos alunos.");
}

export async function deleteRecipe(id: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) flash(BACK, "Receita inválida.", "erro");
  await supabase.from("fit_recipes").delete().eq("id", id);
  revalidatePath(BACK); revalidatePath("/aluno/nutricao");
  flash(BACK, "Receita excluída.");
}
