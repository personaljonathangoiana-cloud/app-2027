import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { clientIpHash, createStudentSession, hashAccessCode, isPlausibleCode, isRateLimited, recordAttempt } from "@/lib/student-session";

const GENERIC_ERROR = "Código inválido ou acesso bloqueado. Confira com seu personal.";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const code = typeof body?.code === "string" ? body.code : "";
    const ipHash = await clientIpHash();
    if (await isRateLimited(ipHash)) {
      return NextResponse.json({ error: "Muitas tentativas. Aguarde 15 minutos e tente novamente." }, { status: 429 });
    }
    if (!isPlausibleCode(code)) {
      await recordAttempt(ipHash, false);
      return NextResponse.json({ error: "Digite o código completo (4 caracteres depois do JG-)." }, { status: 400 });
    }
    const db = createServiceClient();
    const { data } = await db.from("student_access_codes")
      .select("id, student_id, admin_id, active, expires_at, students(status, admin_id)")
      .eq("code_hash", hashAccessCode(code)).maybeSingle();
    const rec = data as unknown as { id: string; student_id: string; admin_id: string; active: boolean; expires_at: string | null; students: { status: string; admin_id: string } | null } | null;
    if (!rec || !rec.active || (rec.expires_at && new Date(rec.expires_at) < new Date()) || rec.students?.status !== "active" || rec.students.admin_id !== rec.admin_id) {
      await recordAttempt(ipHash, false);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
    }
    await recordAttempt(ipHash, true);
    await db.from("student_access_codes").update({ last_used_at: new Date().toISOString() }).eq("id", rec.id);
    await createStudentSession(rec.student_id, rec.admin_id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("student access error", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Não foi possível validar o código agora. Tente novamente em instantes." }, { status: 500 });
  }
}
