"use server";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/admin";
import { requireStudent } from "@/lib/student-session";

/** O aluno registra interesse nas marmitas fitness: o personal vê a lista e recebe uma mensagem. */
export async function showInterest(): Promise<{ ok: boolean }> {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const { error } = await db.from("nutrition_interest").insert({ admin_id: ctx.adminId, student_id: ctx.student.id });
  if (!error) await db.from("messages").insert({ admin_id: ctx.adminId, student_id: ctx.student.id, sender: "student", body: "Tenho interesse nas marmitas fitness (pack)." });
  revalidatePath("/aluno/nutricao"); revalidatePath("/admin/nutricao");
  return { ok: !error || error.code === "23505" };
}
