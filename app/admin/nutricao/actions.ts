"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, intOrNull, isUuid, s, sOrNull } from "@/lib/forms";
import { activeStudentIds, notifyStudents } from "@/lib/notify";

const BACK = "/admin/nutricao";
const VIDEO_HOSTS = /^https:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com|drive\.google\.com|instagram\.com)\//i;

export async function saveNutrition(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = s(fd, "id");
  const title = s(fd, "title", 140), category = s(fd, "category", 60) || "Alimentação";
  if (!title) flash(BACK, "Dê um título ao conteúdo.", "erro");
  const videoPath = s(fd, "video_path", 300), videoUrl = s(fd, "video_url", 500), source = s(fd, "source_url", 600);
  const row = {
    admin_id: user.id, category, title,
    summary: sOrNull(fd, "summary", 300), body: sOrNull(fd, "body", 8000),
    video_path: videoPath && videoPath.startsWith(`${user.id}/`) && !videoPath.includes("..") ? videoPath : null,
    video_url: VIDEO_HOSTS.test(videoUrl) ? videoUrl : null,
    source_url: /^https:\/\//i.test(source) ? source : null,
    sort_order: intOrNull(fd, "sort_order") ?? 0,
    published: fd.get("published") === "on"
  };
  let itemId = id;
  if (isUuid(id)) {
    const { data: old } = await supabase.from("nutrition_items").select("video_path").eq("id", id).maybeSingle();
    const { error } = await supabase.from("nutrition_items").update(row).eq("id", id);
    if (error) flash(BACK, "Não foi possível salvar: " + error.message, "erro");
    if (old?.video_path && old.video_path !== row.video_path) await supabase.storage.from("exercise-videos").remove([old.video_path]);
  } else {
    const { data, error } = await supabase.from("nutrition_items").insert(row).select("id").single();
    if (error || !data) flash(BACK, "Não foi possível salvar: " + (error?.message || ""), "erro");
    itemId = data!.id;
  }
  // aviso opcional aos alunos (celular e/ou pop-up no app)
  const push = fd.get("notify_push") === "on", popup = fd.get("notify_popup") === "on";
  let extra = "";
  if (row.published && (push || popup)) {
    const ids = await activeStudentIds(user.id);
    if (ids.length) {
      await notifyStudents(user.id, ids, { title: "🥗 Novo conteúdo em Nutrição", body: title, kind: "aviso", url: "/aluno/nutricao", ref: `nutricao-${itemId}-${Date.now()}`, push, popup });
      extra = ` Aviso enviado a ${ids.length} aluno${ids.length > 1 ? "s" : ""}.`;
    }
  }
  revalidatePath(BACK); revalidatePath("/aluno/nutricao");
  flash(BACK, "Conteúdo salvo." + extra);
}

export async function togglePublished(id: string, value: boolean) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) flash(BACK, "Conteúdo inválido.", "erro");
  await supabase.from("nutrition_items").update({ published: value }).eq("id", id);
  revalidatePath(BACK); revalidatePath("/aluno/nutricao");
  flash(BACK, value ? "Conteúdo publicado." : "Conteúdo escondido dos alunos.");
}

export async function deleteNutrition(id: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) flash(BACK, "Conteúdo inválido.", "erro");
  const { data: old } = await supabase.from("nutrition_items").select("video_path").eq("id", id).maybeSingle();
  await supabase.from("nutrition_items").delete().eq("id", id);
  if (old?.video_path) await supabase.storage.from("exercise-videos").remove([old.video_path]);
  revalidatePath(BACK); revalidatePath("/aluno/nutricao");
  flash(BACK, "Conteúdo excluído.");
}
