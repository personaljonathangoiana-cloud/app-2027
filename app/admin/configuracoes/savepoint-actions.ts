"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/admin";
import { flash, isUuid, s } from "@/lib/forms";

const BACK = "/admin/configuracoes#savepoints";

export async function createSavepoint(fd: FormData) {
  const { user } = await requireAdmin();
  const now = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
  const name = s(fd, "name", 100) || `Save point ${now}`;
  const { error } = await createServiceClient().rpc("create_savepoint", { p_admin: user.id, p_name: name, p_auto: false });
  if (error) flash(BACK, "Erro ao criar save point: " + error.message, "erro");
  revalidatePath("/admin/configuracoes");
  flash(BACK, "Save point criado ✅");
}

export async function restoreSavepoint(id: string) {
  const { user } = await requireAdmin();
  if (!isUuid(id)) flash(BACK, "Save point inválido.", "erro");
  const { error } = await createServiceClient().rpc("restore_savepoint", { p_admin: user.id, p_id: id });
  if (error) flash(BACK, "Não foi possível restaurar (nada foi alterado): " + error.message, "erro");
  revalidatePath("/admin", "layout");
  revalidatePath("/aluno", "layout");
  flash(BACK, "Dados restaurados. Um save point automático do estado anterior foi guardado.");
}

export async function deleteSavepoint(id: string) {
  const { user } = await requireAdmin();
  if (!isUuid(id)) flash(BACK, "Save point inválido.", "erro");
  await createServiceClient().from("savepoints").delete().eq("id", id).eq("admin_id", user.id);
  revalidatePath("/admin/configuracoes");
  flash(BACK, "Save point excluído.");
}
