import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { createServiceClient } from "@/lib/supabase/admin";
import { getAutoSettings, notifyStudents } from "@/lib/notify";
import { addDaysISO, spParts, todayISO } from "@/lib/format";
import { upcomingBirthdays } from "@/lib/birthdays";
import { localInputToISO } from "@/lib/format";

export const dynamic = "force-dynamic";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = request.headers.get("authorization") || "";
  const want = `Bearer ${secret}`;
  const a = Buffer.from(got), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Appt = { id: string; admin_id: string; student_id: string; starts_at: string; created_at: string | null; location: string | null };
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const brDay = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit" });

/** Chamado a cada 5 minutos pelo agendador do banco: lembretes de aula (12 h e 1 h antes) e avisos de vencimento. */
export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = createServiceClient();
  const now = new Date();
  const cache = new Map<string, Awaited<ReturnType<typeof getAutoSettings>>>();
  const cfgOf = async (adminId: string) => { if (!cache.has(adminId)) cache.set(adminId, await getAutoSettings(adminId)); return cache.get(adminId)!; };
  let sent = 0;

  // 1) lembrete 1 hora antes (uma única vez por aula)
  {
    const limit = new Date(now.getTime() + 60 * 60_000);
    const { data } = await db.from("appointments").select("id, admin_id, student_id, starts_at, created_at, location")
      .eq("status", "confirmed").is("reminder_sent_at", null).gt("starts_at", now.toISOString()).lte("starts_at", limit.toISOString()).limit(200);
    for (const a of (data || []) as Appt[]) {
      const startMs = new Date(a.starts_at).getTime();
      const createdMs = a.created_at ? new Date(a.created_at).getTime() : 0;
      const justBooked = createdMs > startMs - 60 * 60_000; // agendada de última hora: o aluno já foi avisado agora
      if ((await cfgOf(a.admin_id)).remind1 && !justBooked)
        sent += await notifyStudents(a.admin_id, [a.student_id], { title: "⏰ Lembrete de aula", body: `Sua aula começa às ${hhmm(a.starts_at)}${a.location ? ` · ${a.location}` : ""}.`, kind: "lembrete", url: "/aluno/inicio", ref: `r1-${a.id}-${a.starts_at}` });
      await db.from("appointments").update({ reminder_sent_at: now.toISOString() }).eq("id", a.id);
    }
  }

  // 2) lembrete 12 horas antes (só aulas marcadas com mais de 12 h de antecedência)
  {
    const from = new Date(now.getTime() + 60 * 60_000), to = new Date(now.getTime() + 12 * 60 * 60_000);
    const { data } = await db.from("appointments").select("id, admin_id, student_id, starts_at, created_at, location")
      .eq("status", "confirmed").is("reminder12_sent_at", null).gt("starts_at", from.toISOString()).lte("starts_at", to.toISOString()).limit(200);
    for (const a of (data || []) as Appt[]) {
      const startMs = new Date(a.starts_at).getTime();
      const createdMs = a.created_at ? new Date(a.created_at).getTime() : 0;
      if ((await cfgOf(a.admin_id)).remind12 && createdMs <= startMs - 12 * 60 * 60_000)
        sent += await notifyStudents(a.admin_id, [a.student_id], { title: "📅 Aula em breve", body: `Você tem aula ${brDay(a.starts_at)} às ${hhmm(a.starts_at)}${a.location ? ` · ${a.location}` : ""}. Toque para confirmar sua presença.`, kind: "lembrete", url: "/aluno/agenda", ref: `r12-${a.id}-${a.starts_at}` });
      await db.from("appointments").update({ reminder12_sent_at: now.toISOString() }).eq("id", a.id);
    }
  }

  // 3) vencimentos: 3 dias antes, no dia e em atraso (uma vez cada, entre 8h e 20h)
  const hour = spParts(now).hour;
  if (hour >= 8 && hour < 20) {
    const today = todayISO(), in3 = addDaysISO(today, 3), floor = addDaysISO(today, -60);
    const { data } = await db.from("payments").select("id, admin_id, student_id, due_at, amount, overdue_notified_at")
      .in("status", ["pending", "overdue"]).gte("due_at", floor).lte("due_at", in3).limit(500);
    for (const p of (data || []) as { id: string; admin_id: string; student_id: string; due_at: string; overdue_notified_at: string | null }[]) {
      if (!(await cfgOf(p.admin_id)).due) continue;
      const [, m, d] = p.due_at.split("-");
      if (p.due_at === in3)
        sent += await notifyStudents(p.admin_id, [p.student_id], { title: "📌 Sua mensalidade vence em 3 dias", body: `Vencimento em ${d}/${m}. Qualquer dúvida, fale com seu personal.`, kind: "vencimento", url: "/aluno/inicio", ref: `due3-${p.id}` });
      else if (p.due_at === today)
        sent += await notifyStudents(p.admin_id, [p.student_id], { title: "📌 Sua mensalidade vence hoje", body: "Fique atento ao pagamento para manter suas aulas em dia.", kind: "vencimento", url: "/aluno/inicio", ref: `due0-${p.id}` });
      else if (p.due_at < today && !p.overdue_notified_at) {
        sent += await notifyStudents(p.admin_id, [p.student_id], { title: "⚠️ Pagamento pendente", body: `Há uma mensalidade com vencimento em ${d}/${m} sem pagamento registrado.`, kind: "vencimento", url: "/aluno/inicio", ref: `late-${p.id}` });
        await db.from("payments").update({ overdue_notified_at: now.toISOString() }).eq("id", p.id);
      }
    }
  }
  // 4) aniversários: alertas para o personal (1 semana e 1 dia antes) e parabéns ao aluno a partir das 09:00 (uma única vez por ano)
  {
    const today = todayISO(), year = Number(today.slice(0, 4));
    const { data } = await db.from("students").select("id, admin_id, full_name, birth_date").eq("status", "active").not("birth_date", "is", null).limit(2000);
    const sts = (data || []) as { id: string; admin_id: string; full_name: string; birth_date: string }[];
    const byId = new Map(sts.map(x => [x.id, x]));
    for (const b of upcomingBirthdays(sts, today, 7)) {
      const st = byId.get(b.id); if (!st) continue;
      const dd = `${String(b.day).padStart(2, "0")}/${String(b.month).padStart(2, "0")}`;
      if (b.daysUntil === 7 || b.daysUntil === 1)
        await db.from("admin_alerts").insert({ admin_id: st.admin_id, student_id: st.id, kind: "aniversario", title: `Aniversário ${b.daysUntil === 7 ? "em 1 semana" : "amanhã"}: ${st.full_name}`, body: `${st.full_name} faz aniversário ${b.daysUntil === 7 ? "em 1 semana" : "amanhã"} (${dd})${b.turning ? `, completando ${b.turning} anos` : ""}.`, url: `/admin/alunos/${st.id}`, ref: `bday-admin-${st.id}-${year}-${b.daysUntil}` });
      if (b.daysUntil === 0 && hour >= 9) {
        const first = st.full_name.trim().split(/\s+/)[0];
        sent += await notifyStudents(st.admin_id, [st.id], { title: `🎂 Feliz aniversário, ${first}!`, body: `Parabéns pelo seu dia, ${first}! Que o novo ciclo venha com muita saúde, força e performance. Conte comigo nessa jornada. 💪`, kind: "aviso", url: "/aluno/inicio", ref: `bday-${st.id}-${year}` });
      }
    }
  }
  // 5) horários fixos: mantém a agenda abastecida para as próximas 8 semanas (nunca recria aula que já existe ou foi cancelada)
  if (hour === 4) {
    const { data } = await db.from("student_fixed_slots").select("admin_id, student_id, weekday, start_time, duration_min, category, location, students(status)").eq("active", true).limit(1000);
    const today = todayISO();
    for (const f of (data || []) as { admin_id: string; student_id: string; weekday: number; start_time: string; duration_min: number; category: string | null; location: string | null; students: { status: string } | { status: string }[] | null }[]) {
      const stt = Array.isArray(f.students) ? f.students[0]?.status : f.students?.status;
      if (stt !== "active") continue;
      const from = localInputToISO(`${today}T00:00`), to = localInputToISO(`${addDaysISO(today, 57)}T00:00`);
      const { data: ex } = await db.from("appointments").select("starts_at").eq("student_id", f.student_id).gte("starts_at", from).lt("starts_at", to);
      const have = new Set(((ex || []) as { starts_at: string }[]).map(a => new Date(a.starts_at).getTime()));
      const add: Record<string, unknown>[] = [];
      for (let k = 0; k < 56; k++) {
        const date = addDaysISO(today, k); const [yy, mm, dd] = date.split("-").map(Number);
        if (new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay() !== f.weekday) continue;
        const st = new Date(localInputToISO(`${date}T${f.start_time.slice(0, 5)}`));
        if (st.getTime() <= now.getTime() || have.has(st.getTime())) continue;
        add.push({ admin_id: f.admin_id, student_id: f.student_id, starts_at: st.toISOString(), ends_at: new Date(st.getTime() + f.duration_min * 60_000).toISOString(), category: f.category, location: f.location, status: "confirmed", notes: "Horário fixo" });
      }
      if (add.length) await db.from("appointments").insert(add);
    }
  }
  return NextResponse.json({ ok: true, sent });
}
