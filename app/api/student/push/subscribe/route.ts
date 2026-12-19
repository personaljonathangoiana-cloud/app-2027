import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** Registra (ou atualiza) o aparelho do aluno para receber notificações. */
export async function POST(request: Request) {
  const ctx = await getStudentSession();
  if (!ctx) return NextResponse.json({ ok: false }, { status: 401 });
  let sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null = null;
  try { sub = await request.json(); } catch { /* corpo inválido */ }
  const endpoint = sub?.endpoint, p256dh = sub?.keys?.p256dh, auth = sub?.keys?.auth;
  if (!endpoint || !p256dh || !auth || !/^https:\/\//.test(endpoint) || endpoint.length > 1000) return NextResponse.json({ ok: false }, { status: 400 });
  const { error } = await createServiceClient().from("push_subscriptions").upsert({
    student_id: ctx.student.id, admin_id: ctx.adminId, endpoint, p256dh, auth,
    user_agent: (request.headers.get("user-agent") || "").slice(0, 300), updated_at: new Date().toISOString()
  }, { onConflict: "endpoint" });
  return NextResponse.json({ ok: !error }, { status: error ? 500 : 200 });
}
