"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, isDate, isUuid, nOrNull, s, sOrNull } from "@/lib/forms";
import { DRE_CATEGORIES, shiftMonth } from "@/lib/dre";

const back = (mes: string) => `/admin/dre${/^\d{4}-\d{2}-01$/.test(mes) ? `?mes=${mes}` : ""}`;
const done = (mes: string, msg: string) => { revalidatePath("/admin/dre"); flash(back(mes), msg); };
const cat = (fd: FormData) => { const c = s(fd, "category", 60); return DRE_CATEGORIES.includes(c) ? c : "Outros"; };

export async function saveExpense(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const mes = s(fd, "mes"), id = s(fd, "id");
  const description = s(fd, "description", 120), amount = nOrNull(fd, "amount"), date = s(fd, "spent_on");
  if (!description || amount === null || amount < 0 || !isDate(date)) flash(back(mes), "Preencha descrição, valor e data.", "erro");
  const row = { description, amount, spent_on: date, category: cat(fd), is_investment: fd.get("is_investment") === "on", notes: sOrNull(fd, "notes", 300) };
  const { error } = isUuid(id) ? await supabase.from("expenses").update(row).eq("id", id) : await supabase.from("expenses").insert({ ...row, admin_id: user.id });
  if (error) flash(back(mes), "Erro: " + error.message, "erro");
  done(mes, isUuid(id) ? "Despesa atualizada." : "Despesa lançada.");
}

export async function deleteExpense(id: string, mes: string) {
  const { supabase } = await requireAdmin();
  if (isUuid(id)) await supabase.from("expenses").delete().eq("id", id);
  done(mes, "Despesa excluída.");
}

export async function addFixedCost(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const mes = s(fd, "mes");
  const description = s(fd, "description", 120), amount = nOrNull(fd, "amount");
  const day = Math.min(31, Math.max(1, Math.round(nOrNull(fd, "due_day") ?? 5)));
  if (!description || amount === null || amount < 0) flash(back(mes), "Preencha descrição e valor do custo fixo.", "erro");
  const start = /^\d{4}-\d{2}-01$/.test(mes) ? mes : new Date().toISOString().slice(0, 7) + "-01";
  const { error } = await supabase.from("fixed_costs").insert({ admin_id: user.id, description, amount, due_day: day, category: cat(fd), start_month: start });
  if (error) flash(back(mes), "Erro: " + error.message, "erro");
  done(mes, "Custo fixo cadastrado. Ele entra na DRE todo mês.");
}

/** Muda o valor a partir do mês exibido; os meses anteriores continuam com o valor antigo. */
export async function changeFixedCost(id: string, fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const mes = s(fd, "mes"), amount = nOrNull(fd, "amount");
  if (!isUuid(id) || amount === null || amount < 0 || !/^\d{4}-\d{2}-01$/.test(mes)) flash(back(mes), "Valor inválido.", "erro");
  const { data } = await supabase.from("fixed_costs").select("*").eq("id", id).maybeSingle();
  const c = data as { description: string; due_day: number; category: string; start_month: string; end_month: string | null; amount: number } | null;
  if (!c) flash(back(mes), "Custo não encontrado.", "erro");
  if (c!.start_month >= mes) await supabase.from("fixed_costs").update({ amount }).eq("id", id);
  else {
    await supabase.from("fixed_costs").update({ end_month: shiftMonth(mes, -1) }).eq("id", id);
    await supabase.from("fixed_costs").insert({ admin_id: user.id, description: c!.description, amount, due_day: c!.due_day, category: c!.category, start_month: mes, end_month: c!.end_month });
  }
  done(mes, "Valor do custo fixo atualizado a partir deste mês.");
}

/** Encerra o custo a partir do mês exibido (os meses anteriores ficam como estavam). */
export async function endFixedCost(id: string, mes: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id) || !/^\d{4}-\d{2}-01$/.test(mes)) return;
  const { data } = await supabase.from("fixed_costs").select("start_month").eq("id", id).maybeSingle();
  if (!data) return;
  if ((data as { start_month: string }).start_month >= mes) await supabase.from("fixed_costs").delete().eq("id", id);
  else await supabase.from("fixed_costs").update({ end_month: shiftMonth(mes, -1) }).eq("id", id);
  done(mes, "Custo fixo encerrado a partir deste mês.");
}

export async function saveDreSettings(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const mes = s(fd, "mes");
  const { error } = await supabase.from("trainer_settings").upsert({
    admin_id: user.id, prolabore: Math.max(0, nOrNull(fd, "prolabore") ?? 0), result_goal: Math.max(0, nOrNull(fd, "result_goal") ?? 0), updated_at: new Date().toISOString()
  }, { onConflict: "admin_id" });
  if (error) flash(back(mes), "Erro ao salvar: " + error.message, "erro");
  done(mes, "Pró-labore e meta salvos.");
}
