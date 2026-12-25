import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Check, X, Trash2, MapPin, CalendarDays, Clock, Bell } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Avatar, PageHeader, StatusBadge } from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/confirm-button";
import { createAppointment, deleteAppointment, rescheduleAppointment, setAppointmentStatus } from "./actions";
import { addDaysISO, CLASS_CATEGORIES, fmtTime, spDateOf, spMidnight, todayISO, isoToLocalInput } from "@/lib/format";
import { rows, type Appointment } from "@/lib/types";

export const metadata = { title: "Agenda" };
const DAY_NAMES = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

function mondayOf(dateISO: string) {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = domingo
  return addDaysISO(dateISO, dow === 0 ? -6 : 1 - dow);
}

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ semana?: string; aluno?: string }> }) {
  const sp = await searchParams;
  const today = todayISO();
  const monday = mondayOf(/^\d{4}-\d{2}-\d{2}$/.test(sp.semana || "") ? sp.semana! : today);
  const sunday = addDaysISO(monday, 7);
  const { supabase } = await requireAdmin();
  const [apRes, stRes] = await Promise.all([
    supabase.from("appointments").select("*, students(full_name)").gte("starts_at", spMidnight(monday)).lt("starts_at", spMidnight(sunday)).order("starts_at"),
    supabase.from("students").select("id, full_name").eq("status", "active").order("full_name")
  ]);
  const { data: waitData } = await supabase.from("waitlist_entries").select("id, slot_at, students(full_name)").eq("status", "waiting").gte("slot_at", new Date().toISOString()).order("slot_at").limit(40);
  const waiting = (waitData || []) as unknown as { id: string; slot_at: string; students: { full_name: string } | null }[];
  const appts = rows<Appointment>(apRes.data);
  const students = rows<{ id: string; full_name: string }>(stRes.data);
  const back = `/admin/agenda?semana=${monday}`;
  const fmtShort = (iso: string) => { const [, m, d] = iso.split("-"); return `${d}/${m}`; };
  const weekCount = appts.filter(a => a.status !== "cancelled").length;
  const defaultStart = isoToLocalInput(new Date(Math.ceil(Date.now() / 3_600_000) * 3_600_000).toISOString());

  return (
    <div className="animate-in">
      <PageHeader title="Agenda" subtitle="Aulas, horários e histórico de atendimentos." actions={<a href="#nova" className="btn-gold"><Plus size={17} /> Agendar aula</a>} />
      <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex items-center gap-2">
          <Link href={`/admin/agenda?semana=${addDaysISO(monday, -7)}`} className="btn-ghost !p-2" aria-label="Semana anterior"><ChevronLeft size={18} /></Link>
          <p className="min-w-[170px] text-center font-semibold">{fmtShort(monday)} – {fmtShort(addDaysISO(monday, 6))}</p>
          <Link href={`/admin/agenda?semana=${addDaysISO(monday, 7)}`} className="btn-ghost !p-2" aria-label="Próxima semana"><ChevronRight size={18} /></Link>
          <Link href="/admin/agenda" className="btn-ghost btn-sm">Hoje</Link>
        </div>
        <p className="text-sm text-neutral-400">{weekCount} {weekCount === 1 ? "aula" : "aulas"} nesta semana</p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
        {DAY_NAMES.map((name, i) => {
          const day = addDaysISO(monday, i);
          const list = appts.filter(a => spDateOf(a.starts_at) === day);
          const isToday = day === today;
          return (
            <div key={day} className={`card min-h-[140px] p-3 ${isToday ? "!border-gold/60 shadow-gold" : ""}`}>
              <div className="mb-2 flex items-baseline justify-between">
                <p className={`text-sm font-semibold ${isToday ? "text-gold-light" : ""}`}>{name}</p>
                <p className="text-xs text-neutral-500">{fmtShort(day)}</p>
              </div>
              {list.length === 0 ? <p className="py-4 text-center text-xs text-neutral-600">Livre</p> : (
                <ul className="space-y-2">
                  {list.map(a => (
                    <li key={a.id} className={`rounded-xl border p-2.5 ${a.status === "cancelled" ? "border-neutral-800 opacity-50" : "border-neutral-800 bg-black/40"}`}>
                      <div className="flex items-center gap-2">
                        <Avatar name={a.students?.full_name || "?"} size={28} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{fmtTime(a.starts_at)} · {a.students?.full_name?.split(" ")[0]}</p>
                          <p className="truncate text-[11px] text-neutral-500">{a.category || "Personal"}{a.ends_at ? ` · até ${fmtTime(a.ends_at)}` : ""}</p>
                        </div>
                      </div>
                      {a.location && <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-neutral-500"><MapPin size={11} /> {a.location}</p>}
                      <div className="mt-2 flex items-center justify-between gap-1">
                        <span className="flex flex-wrap items-center gap-1"><StatusBadge status={a.status} />{a.status === "confirmed" && a.confirmation === "confirmed" && <span className="badge badge-green">Presença confirmada</span>}{a.status === "confirmed" && a.confirmation === "reschedule" && <span className="badge badge-gold">Quer remarcar</span>}</span>
                        <div className="flex gap-1">
                          {a.status === "confirmed" && <form action={setAppointmentStatus.bind(null, a.id, "completed", back)}><button title="Concluir" className="btn-ghost !p-1.5"><Check size={13} /></button></form>}
                          {a.status === "confirmed" && <form action={setAppointmentStatus.bind(null, a.id, "cancelled", back)}><ConfirmButton className="btn-ghost !p-1.5" message="Cancelar esta aula?"><X size={13} /></ConfirmButton></form>}
                          {a.status === "confirmed" && (
                            <details className="relative">
                              <summary title="Alterar horário" className="btn-ghost !p-1.5 cursor-pointer list-none"><Clock size={13} /></summary>
                              <form action={rescheduleAppointment.bind(null, a.id, back)} className="absolute right-0 z-20 mt-1 w-56 space-y-2 rounded-xl border border-gold/30 bg-neutral-950 p-3 shadow-xl">
                                <label className="block text-[11px] text-neutral-400">Novo horário
                                  <input type="datetime-local" name="starts_at" required defaultValue={isoToLocalInput(a.starts_at)} className="input mt-1" />
                                </label>
                                <SubmitButton className="btn-gold btn-sm w-full justify-center" pendingText="Salvando...">Alterar e avisar</SubmitButton>
                              </form>
                            </details>
                          )}
                          {a.status !== "confirmed" && <form action={setAppointmentStatus.bind(null, a.id, "confirmed", back)}><button title="Reabrir" className="btn-ghost !px-2 !py-1 text-[10px]">Reabrir</button></form>}
                          <form action={deleteAppointment.bind(null, a.id, back)}><ConfirmButton className="btn-ghost !p-1.5 hover:!text-red-300" message="Excluir este agendamento?"><Trash2 size={13} /></ConfirmButton></form>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {waiting.length > 0 && (
        <div className="card mt-6 p-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><Bell size={17} className="text-gold" /> Lista de espera <span className="badge badge-gold">{waiting.length}</span></h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {waiting.map(w => (
              <li key={w.id} className="flex items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-black/40 px-3 py-2 text-sm">
                <span className="font-semibold">{w.students?.full_name?.split(" ")[0] || "Aluno"}</span>
                <span className="text-xs text-neutral-400">{new Date(w.slot_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-neutral-500">Se alguém desmarcar um desses horários, estes alunos são avisados e o primeiro a tocar em "Quero" fica com a vaga.</p>
        </div>
      )}
      <form id="nova" action={createAppointment} className="card card-glow mt-6 scroll-mt-24 space-y-4 p-5 sm:p-6">
        <h3 className="card-title"><CalendarDays size={19} className="text-gold" /> Agendar aula</h3>
        {students.length === 0 ? <p className="text-sm text-neutral-400">Cadastre alunos ativos para agendar aulas.</p> : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block lg:col-span-2"><span className="label">Aluno *</span>
                <select name="student_id" required defaultValue={sp.aluno || ""} className="input"><option value="" disabled>Selecione</option>{students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select>
              </label>
              <label className="block"><span className="label">Data e hora *</span><input name="starts_at" type="datetime-local" required defaultValue={defaultStart} className="input" /></label>
              <label className="block"><span className="label">Duração (min)</span><input name="duration" type="number" min={15} max={300} step={5} defaultValue={60} className="input" /></label>
              <label className="block"><span className="label">Tipo de aula</span>
                <select name="category" defaultValue="Personal" className="input">{CLASS_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
              </label>
              <label className="block"><span className="label">Local</span><input name="location" className="input" placeholder="Academia, casa do aluno, online..." /></label>
              <label className="block"><span className="label">Repetir semanalmente</span>
                <select name="repeat_weeks" defaultValue="0" className="input">
                  <option value="0">Não repetir</option><option value="fixo">Horário fixo (repete até eu alterar)</option>{[3, 7, 11, 15, 23].map(n => <option key={n} value={n}>Por mais {n} semanas</option>)}
                </select>
              </label>
              <label className="block"><span className="label">Observações</span><input name="notes" className="input" /></label>
            </div>
            <div className="flex justify-end"><SubmitButton pendingText="Agendando...">Agendar</SubmitButton></div>
          </>
        )}
      </form>
    </div>
  );
}
