"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, isUuid, s } from "@/lib/forms";
import { activeStudentIds, notifyStudents } from "@/lib/notify";

const PAGES = ["/aluno/notificacoes", "/aluno/inicio", "/aluno/treinos", "/aluno/mensagens", "/aluno/evolucao"];

export async function sendPopup(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const title = s(fd, "title", 80), body = s(fd, "body", 300), target = s(fd, "target"), openUrl = s(fd, "url");
  if (!title || !body) flash("/admin/notificacoes", "Preencha o título e a mensagem do pop-up.", "erro");
  const url = PAGES.includes(openUrl) ? openUrl : "/aluno/notificacoes";
  let ids: string[];
  if (isUuid(target)) {
    const { data } = await supabase.from("students").select("id").eq("id", target).maybeSingle();
    if (!data) flash("/admin/notificacoes", "Aluno não encontrado.", "erro");
    ids = [target];
  } else ids = await activeStudentIds(user.id);
  if (!ids.length) flash("/admin/notificacoes", "Não há alunos ativos para receber.", "erro");
  await notifyStudents(user.id, ids, { title, body, kind: "manual", url });
  revalidatePath("/admin/notificacoes");
  flash("/admin/notificacoes", ids.length === 1 ? "Pop-up enviado ao aluno." : `Pop-up enviado para ${ids.length} alunos.`);
}

export async function saveAutoPopups(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const on = (k: string) => fd.get(k) === "on";
  const { error } = await supabase.from("trainer_settings").upsert({
    admin_id: user.id, auto_checkin: on("auto_checkin"), auto_payments: on("auto_payments"), auto_due: on("auto_due"),
    auto_remind_12h: on("auto_remind_12h"), notify_class_reminder: on("notify_class_reminder"), updated_at: new Date().toISOString()
  }, { onConflict: "admin_id" });
  if (error) flash("/admin/notificacoes", "Erro ao salvar: " + error.message, "erro");
  revalidatePath("/admin/configuracoes");
  flash("/admin/notificacoes", "Pop-ups automáticos salvos.");
}
