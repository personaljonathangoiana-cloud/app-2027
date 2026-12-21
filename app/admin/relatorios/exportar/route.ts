import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";

const esc = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Evita injeção de fórmulas no Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const toCsv = (header: string[], data: unknown[][]) => "﻿" + [header, ...data].map(r => r.map(esc).join(";")).join("\r\n");

export async function GET(request: Request) {
  const { supabase } = await requireAdmin();
  const tipo = new URL(request.url).searchParams.get("tipo");
  let csv = "";
  if (tipo === "alunos") {
    const { data } = await supabase.from("students").select("full_name, phone, email, start_date, monthly_fee, due_day, status").order("full_name");
    csv = toCsv(["Nome", "Telefone", "E-mail", "Início", "Mensalidade", "Vencimento", "Status"],
      (data || []).map((r: Record<string, unknown>) => [r.full_name, r.phone, r.email, r.start_date, String(r.monthly_fee ?? "").replace(".", ","), r.due_day, r.status === "active" ? "Ativo" : "Inativo"]));
  } else if (tipo === "pagamentos") {
    const { data } = await supabase.from("payments").select("due_at, amount, status, paid_at, payment_method, notes, students(full_name)").order("due_at", { ascending: false });
    csv = toCsv(["Aluno", "Vencimento", "Valor", "Status", "Pago em", "Forma", "Descrição"],
      ((data || []) as unknown as (Record<string, unknown> & { students?: { full_name?: string } | null })[]).map(r => [r.students?.full_name, r.due_at, String(r.amount ?? "").replace(".", ","), r.status, r.paid_at ? String(r.paid_at).slice(0, 10) : "", r.payment_method, r.notes]));
  } else if (tipo === "treinos") {
    const { data } = await supabase.from("workout_sessions").select("completed_at, plan_name, duration_minutes, effort, notes, students(full_name)").order("completed_at", { ascending: false });
    csv = toCsv(["Aluno", "Data", "Ficha", "Duração (min)", "Esforço (1-10)", "Comentário"],
      ((data || []) as unknown as (Record<string, unknown> & { students?: { full_name?: string } | null })[]).map(r => [r.students?.full_name, String(r.completed_at).slice(0, 16).replace("T", " "), r.plan_name, r.duration_minutes, r.effort, r.notes]));
  } else {
    return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
  }
  return new NextResponse(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${tipo}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" }
  });
}
