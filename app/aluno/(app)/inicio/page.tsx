import Link from "next/link";
import { CalendarDays, Flame, Megaphone, Trophy, MapPin } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { getTrainerForStudent } from "@/lib/student-data";
import { getStudentPlans } from "@/lib/student-queries";
import { createServiceClient } from "@/lib/supabase/admin";
import StudentPlanList from "@/components/student-plan-list";
import InstallPrompt from "@/components/install-prompt";
import { addDaysISO, firstName, fmtDate, fmtTime, monthISO, spDateOf, spMidnight, spParts, todayISO } from "@/lib/format";
import { rows, type Announcement, type Appointment } from "@/lib/types";

export const metadata = { title: "Início" };

export default async function StudentHome() {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const trainer = await getTrainerForStudent(ctx.adminId);
  const [{ plans, lastDone }, apptRes, annRes, sessRes] = await Promise.all([
    getStudentPlans(ctx.student.id),
    db.from("appointments").select("id, starts_at, category, location, status").eq("student_id", ctx.student.id).eq("status", "confirmed").gte("starts_at", new Date().toISOString()).order("starts_at").limit(2),
    db.from("announcements").select("id, title, body, created_at, student_id").eq("admin_id", ctx.adminId).or(`student_id.is.null,student_id.eq.${ctx.student.id}`).order("created_at", { ascending: false }).limit(3),
    db.from("workout_sessions").select("completed_at").eq("student_id", ctx.student.id).gte("completed_at", spMidnight(addDaysISO(todayISO(), -60)))
  ]);
  const appts = rows<Appointment>(apptRes.data);
  const anns = rows<Announcement>(annRes.data);
  const days = new Set(rows<{ completed_at: string }>(sessRes.data).map(s => spDateOf(s.completed_at)));
  const monthCount = rows<{ completed_at: string }>(sessRes.data).filter(s => spDateOf(s.completed_at) >= monthISO(0)).length;
  // sequência de semanas seguidas com pelo menos um treino
  let streak = 0;
  for (let w = 0; w < 8; w++) {
    const end = addDaysISO(todayISO(), -7 * w), start = addDaysISO(end, -6);
    if ([...days].some(d => d >= start && d <= end)) streak++; else break;
  }
  const { hour } = spParts();
  const greet = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  return (
    <div className="space-y-6 animate-in">
      <section>
        <p className="text-sm text-neutral-400">{greet},</p>
        <h1 className="font-display text-3xl font-bold">{firstName(ctx.student.full_name)}! 👊</h1>
        <p className="mt-1 text-sm text-gold-soft">{trainer.motto}</p>
      </section>

      <InstallPrompt />

      <section className="grid grid-cols-2 gap-3">
        <div className="card p-4"><Flame className="mb-2 text-gold" size={22} /><p className="font-display text-2xl font-bold">{monthCount}</p><p className="text-xs text-neutral-400">treinos este mês</p></div>
        <div className="card p-4"><Trophy className="mb-2 text-gold" size={22} /><p className="font-display text-2xl font-bold">{streak} {streak === 1 ? "semana" : "semanas"}</p><p className="text-xs text-neutral-400">seguidas treinando</p></div>
      </section>

      {appts.length > 0 && (
        <section className="card card-glow p-4">
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gold-soft"><CalendarDays size={14} /> Próxima aula</p>
          {appts.map(a => (
            <div key={a.id} className="flex items-center justify-between py-1">
              <div><p className="font-semibold capitalize">{spDateOf(a.starts_at) === todayISO() ? "Hoje" : fmtDate(a.starts_at, { weekday: "long", day: "2-digit", month: "2-digit" })} às {fmtTime(a.starts_at)}</p>
                <p className="text-xs text-neutral-400">{a.category || "Personal"}{a.location ? <> · <MapPin size={10} className="inline" /> {a.location}</> : null}</p></div>
            </div>
          ))}
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="font-display text-lg font-bold">Meus treinos</h2></div>
        <StudentPlanList plans={plans} lastDone={lastDone} />
      </section>

      {anns.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-bold">Avisos</h2>
          <ul className="space-y-3">
            {anns.map(a => (
              <li key={a.id} className="card p-4">
                <p className="flex items-center gap-2 font-semibold"><Megaphone size={15} className="text-gold" /> {a.title}</p>
                <p className="mt-1.5 whitespace-pre-line text-sm text-neutral-300">{a.body}</p>
                <p className="mt-2 text-[11px] text-neutral-500">{fmtDate(a.created_at)}</p>
              </li>
            ))}
          </ul>
          <Link href="/aluno/mensagens" className="mt-3 block text-center text-sm text-gold-soft">Falar com {firstName(trainer.display_name)}</Link>
        </section>
      )}
    </div>
  );
}
