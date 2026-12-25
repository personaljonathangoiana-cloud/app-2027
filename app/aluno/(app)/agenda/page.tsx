import { Bell, CalendarDays, CheckCircle2, MapPin, RefreshCw, X, Zap } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import CancelClassButton from "@/components/cancel-class-button";
import { cancelMyAppointment, claimWaitlistOffer, joinWaitlist, leaveWaitlist, respondToClass } from "@/app/aluno/actions";
import WaitlistForm from "@/components/waitlist-form";
import { waitWhen } from "@/lib/waitlist";
import { CANCEL_LIMIT_HOURS } from "@/lib/class-balance";
import { addDaysISO, fmtDate, fmtTime, spDateOf, todayISO } from "@/lib/format";
import { rows, type Appointment } from "@/lib/types";

export const metadata = { title: "Agenda" };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default async function StudentAgenda() {
  const ctx = await requireStudent();
  const { data } = await createServiceClient().from("appointments").select("id, starts_at, category, location, status, notes, confirmation")
    .eq("student_id", ctx.student.id).in("status", ["confirmed", "completed"]).order("starts_at", { ascending: false }).limit(80);
  const db = createServiceClient();
  const nowISO = new Date().toISOString();
  const { data: ent } = await db.from("waitlist_entries").select("id, slot_at").eq("student_id", ctx.student.id).eq("status", "waiting").gte("slot_at", nowISO).order("slot_at");
  const myWait = (ent || []) as { id: string; slot_at: string }[];
  const { data: off } = myWait.length
    ? await db.from("waitlist_offers").select("id, slot_at").eq("admin_id", ctx.adminId).eq("status", "open").gte("slot_at", nowISO).in("slot_at", myWait.map(w => w.slot_at))
    : { data: [] as { id: string; slot_at: string }[] };
  const offers = (off || []) as { id: string; slot_at: string }[];
  const WD_NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  const waitDays: { date: string; label: string }[] = [];
  for (let i = 0; i <= 14; i++) {
    const date = addDaysISO(todayISO(), i); const [y, m, d] = date.split("-").map(Number);
    const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); if (wd === 0) continue;
    waitDays.push({ date, label: `${WD_NAMES[wd]} ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}` });
  }
  const waitTimes: string[] = []; for (let m = 6 * 60; m < 20 * 60; m += 30) waitTimes.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  const all = rows<Appointment>(data);
  const now = Date.now();
  const upcoming = all.filter(a => a.status === "confirmed" && new Date(a.starts_at).getTime() >= now).reverse();
  const past = all.filter(a => !(a.status === "confirmed" && new Date(a.starts_at).getTime() >= now)).slice(0, 15);
  const when = (a: Appointment) => (spDateOf(a.starts_at) === todayISO() ? "Hoje" : cap(fmtDate(a.starts_at, { weekday: "long", day: "2-digit", month: "2-digit" })));
  const Item = ({ a, dim = false, cancellable = false }: { a: Appointment; dim?: boolean; cancellable?: boolean }) => {
    const open = new Date(a.starts_at).getTime() - now >= CANCEL_LIMIT_HOURS * 3_600_000;
    return (
      <li className={`card p-4 ${dim ? "opacity-70" : ""}`}>
        <div className="flex items-center gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-gold/30 text-gold"><CalendarDays size={22} /></div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{when(a)} • {fmtTime(a.starts_at)}</p>
            <p className="text-xs text-neutral-400">{a.category || "Personal"}{a.location ? <> · <MapPin size={10} className="inline" /> {a.location}</> : null}</p>
          </div>
          {cancellable && open && <CancelClassButton action={cancelMyAppointment.bind(null, a.id)} label={`${when(a)} às ${fmtTime(a.starts_at)}`} />}
        </div>
        {cancellable && new Date(a.starts_at).getTime() - now <= 48 * 3_600_000 && (
          a.confirmation === "confirmed" ? <p className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-300"><CheckCircle2 size={14} /> Presença confirmada</p>
          : a.confirmation === "reschedule" ? <p className="mt-3 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-200"><RefreshCw size={14} /> Você pediu para remarcar. Seu personal vai combinar um novo horário.</p>
          : (
            <div className="mt-3">
              <p className="mb-2 text-xs text-neutral-300">Você confirma esta aula?</p>
              <div className="grid grid-cols-2 gap-2">
                <form action={respondToClass.bind(null, a.id, "confirmed")}><button className="btn-gold w-full justify-center !py-2.5 text-sm"><CheckCircle2 size={15} /> Confirmo</button></form>
                <form action={respondToClass.bind(null, a.id, "reschedule")}><button className="btn-outline w-full justify-center !py-2.5 text-sm"><RefreshCw size={15} /> Preciso remarcar</button></form>
              </div>
            </div>
          )
        )}
        {cancellable && !open && <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-200">O prazo para desmarcar ({CANCEL_LIMIT_HOURS} h antes) já passou. Esta aula será descontada do pacote.</p>}
      </li>
    );
  };
  return (
    <div className="space-y-6 animate-in">
      <h1 className="font-display text-2xl font-bold">Minha agenda</h1>
      {offers.map(o => (
        <section key={o.id} className="card card-glow border-gold/60 p-4">
          <p className="flex items-center gap-2 font-semibold text-gold-light"><Zap size={18} /> Abriu uma vaga!</p>
          <p className="mt-1 text-sm text-neutral-200">{cap(waitWhen(o.slot_at))}. Quem tocar primeiro fica com ela.</p>
          <form action={claimWaitlistOffer.bind(null, o.id)} className="mt-3"><button className="btn-gold w-full justify-center py-3 text-base">Quero essa vaga</button></form>
        </section>
      ))}
      <p className="rounded-xl border border-gold/25 bg-gold/[.05] p-3 text-xs text-neutral-300">Você pode desmarcar uma aula até <b className="text-gold-light">{CANCEL_LIMIT_HOURS} horas antes</b> do horário. Depois disso, a aula é considerada feita e descontada do seu pacote.</p>
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gold-soft">Próximas aulas</h2>
        {upcoming.length === 0 ? <div className="card p-5 text-center text-sm text-neutral-400">Nenhuma aula agendada. Fale com seu personal para marcar.</div> : <ul className="space-y-3">{upcoming.map(a => <Item key={a.id} a={a} cancellable />)}</ul>}
      </section>
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gold-soft">Lista de espera</h2>
        <div className="card space-y-4 p-4">
          <p className="text-xs text-neutral-300">Quer um horário que está cheio? Entre na lista e avisamos por notificação se a aula daquele horário for desmarcada.</p>
          {myWait.length > 0 && (
            <ul className="space-y-2">
              {myWait.map(w => (
                <li key={w.id} className="flex items-center gap-3 rounded-xl border border-gold/25 bg-black/30 px-3 py-2.5 text-sm">
                  <Bell size={15} className="shrink-0 text-gold" /><span className="min-w-0 flex-1">{cap(waitWhen(w.slot_at))}</span>
                  <form action={leaveWaitlist.bind(null, w.id)}><button title="Sair da lista" className="btn-ghost !p-1.5"><X size={15} /></button></form>
                </li>
              ))}
            </ul>
          )}
          <WaitlistForm days={waitDays} times={waitTimes} action={joinWaitlist} />
        </div>
      </section>
      {past.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-400">Aulas anteriores</h2>
          <ul className="space-y-3">{past.map(a => <Item key={a.id} a={a} dim />)}</ul>
        </section>
      )}
    </div>
  );
}
