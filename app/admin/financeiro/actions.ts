"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, isDate, isUuid, nOrNull, s, sOrNull } from "@/lib/forms";
import { getAutoSettings, notifyStudents } from "@/lib/notify";
import { money, PAYMENT_METHODS, pad, TZ_OFFSET } from "@/lib/format";

const done = (back: string, msg: string) => { revalidatePath("/admin/financeiro"); revalidatePath("/admin"); flash(back, msg); };

/** Cria as mensalidades do mês para os alunos ativos com valor definido (sem duplicar). */
export async function generateMonthlyCharges(month: string) {
  const { supabase, user } = await requireAdmin();
  const back = `/admin/financeiro?mes=${month}`;
  if (!/^\d{4}-\d{2}-01$/.test(month)) flash("/admin/financeiro", "Mês inválido.", "erro");
  const [y, m] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const [{ data: students }, { data: existing }] = await Promise.all([
    supabase.from("students").select("id, monthly_fee, due_day").eq("status", "active").gt("monthly_fee", 0),
    supabase.from("payments").select("student_id").eq("reference_month", month)
  ]);
  const has = new Set((existing || []).map((p: { student_id: string }) => p.student_id));
  const toInsert = (students || [])
    .filter((st: { id: string }) => !has.has(st.id))
    .map((st: { id: string; monthly_fee: number; due_day: number | null }) => ({
      admin_id: user.id, student_id: st.id, amount: st.monthly_fee, reference_month: month, status: "pending",
      due_at: `${y}-${pad(m)}-${pad(Math.min(st.due_day || 10, lastDay))}`, notes: "Mensalidade"
    }));
  if (toInsert.length) {
    const { error } = await supabase.from("payments").insert(toInsert);
    if (error) flash(back, "Erro ao gerar: " + error.message, "erro");
  }
  done(back, toInsert.length ? `${toInsert.length} mensalidades geradas.` : "Todas as mensalidades deste mês já estavam geradas.");
}

export async function createPayment(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const back = s(fd, "back") || "/admin/financeiro";
  const studentId = s(fd, "student_id");
  const amount = nOrNull(fd, "amount");
  const due = s(fd, "due_at");
  if (!isUuid(studentId) || amount === null || amount < 0 || !isDate(due)) flash(back + "#novo", "Preencha aluno, valor e data do pagamento.", "erro");
  const classes = Math.round(nOrNull(fd, "classes") ?? 0);
  const paidNow = s(fd, "paid_now") === "on";
  const method = s(fd, "payment_method");
  const { error } = await supabase.from("payments").insert({
    admin_id: user.id, student_id: studentId, amount, due_at: due, notes: sOrNull(fd, "notes", 300),
    ...(classes > 0 ? { classes: Math.min(200, classes) } : {}),
    status: paidNow ? "paid" : "pending", paid_at: paidNow ? new Date().toISOString() : null,
    payment_method: paidNow && PAYMENT_METHODS.includes(method) ? method : null
  });
  if (error) flash(back, "Erro: " + error.message, "erro");
  if ((await getAutoSettings(user.id)).payments)
    await notifyStudents(user.id, [studentId], paidNow
      ? { title: "🧾 Pagamento confirmado", body: `Recebemos seu pagamento de ${money(amount)}. Obrigado!`, kind: "pagamento", url: "/aluno/inicio" }
      : { title: "🧾 Nova cobrança", body: `Foi lançada uma cobrança de ${money(amount)} com vencimento em ${due.split("-").reverse().slice(0, 2).join("/")}.`, kind: "pagamento", url: "/aluno/inicio" });
  done(back, paidNow ? "Pagamento registrado." : "Cobrança lançada.");
}

export async function markPaid(id: string, back: string, fd: FormData) {
  const { supabase, user } = await requireAdmin();
  if (!isUuid(id)) return;
  const method = s(fd, "payment_method");
  const date = s(fd, "paid_on");
  const paidAt = isDate(date) ? new Date(`${date}T12:00:00${TZ_OFFSET}`).toISOString() : new Date().toISOString();
  await supabase.from("payments").update({ status: "paid", paid_at: paidAt, payment_method: PAYMENT_METHODS.includes(method) ? method : null }).eq("id", id);
  const { data: pay } = await supabase.from("payments").select("student_id, amount").eq("id", id).maybeSingle();
  if (pay && (await getAutoSettings(user.id)).payments)
    await notifyStudents(user.id, [(pay as { student_id: string }).student_id], { title: "🧾 Pagamento confirmado", body: `Recebemos seu pagamento de ${money(Number((pay as { amount: number }).amount))}. Obrigado!`, kind: "pagamento", url: "/aluno/inicio", ref: `paid-${id}` });
  done(back, "Pagamento recebido! ✅");
}

export async function setPaymentStatus(id: string, status: "pending" | "cancelled", back: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) return;
  await supabase.from("payments").update({ status, paid_at: null, payment_method: null }).eq("id", id);
  done(back, status === "cancelled" ? "Cobrança cancelada." : "Cobrança reaberta.");
}

export async function deletePayment(id: string, back: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id)) return;
  await supabase.from("payments").delete().eq("id", id);
  done(back, "Lançamento excluído.");
}
