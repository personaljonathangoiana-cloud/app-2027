import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { createServiceClient } from "@/lib/supabase/admin";
import { pushToStudents } from "@/lib/push";

export const dynamic = "force-dynamic";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = request.headers.get("authorization") || "";
  const want = `Bearer ${secret}`;
  const a = Buffer.from(got), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Chamado a cada 5 minutos pelo agendador do banco: avisa o aluno 1 hora antes da aula (uma única vez por aula). */
export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = createServiceClient();
  const now = new Date();
  const limit = new Date(now.getTime() + 60 * 60_000);
  const { data } = await db.from("appointments").select("id, admin_id, student_id, starts_at, created_at, location")
    .eq("status", "confirmed").is("reminder_sent_at", null).gt("starts_at", now.toISOString()).lte("starts_at", limit.toISOString()).limit(200);
  const list = (data || []) as { id: string; admin_id: string; student_id: string; starts_at: string; created_at: string | null; location: string | null }[];
  if (!list.length) return NextResponse.json({ ok: true, sent: 0 });

  const adminIds = [...new Set(list.map(a => a.admin_id))];
  const { data: sets } = await db.from("trainer_settings").select("admin_id, notify_class_reminder").in("admin_id", adminIds);
  const enabled = new Map(((sets || []) as { admin_id: string; notify_class_reminder: boolean }[]).map(s => [s.admin_id, s.notify_class_reminder]));

  let sent = 0;
  for (const a of list) {
    const startMs = new Date(a.starts_at).getTime();
    const createdMs = a.created_at ? new Date(a.created_at).getTime() : 0;
    const justBooked = createdMs > startMs - 60 * 60_000; // agendada de última hora: o aluno já foi avisado agora
    if (enabled.get(a.admin_id) !== false && !justBooked) {
      const hhmm = new Date(a.starts_at).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
      sent += await pushToStudents([a.student_id], { title: "Lembrete de aula", body: `Sua aula começa às ${hhmm}${a.location ? ` · ${a.location}` : ""}.`, url: "/aluno/inicio", tag: `aula-${a.id}` });
    }
    await db.from("appointments").update({ reminder_sent_at: now.toISOString() }).eq("id", a.id);
  }
  return NextResponse.json({ ok: true, sent });
}
