"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import { bookTrial } from "@/app/aluno/agendar-experimental/actions";
import type { TrialDay } from "@/lib/trial-slots";

const WD = ["Seg", "Ter", "Qua", "Qui", "Sex"];
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const dayNum = (d: string) => Number(d.slice(8, 10));

/** Calendário (segunda a sexta) com os horários livres para a aula experimental. */
export default function TrialScheduler({ days, done }: { days: TrialDay[]; done: string | null }) {
  const first = days.find(d => d.times.length) || days[0];
  const [sel, setSel] = useState<string | null>(first?.date || null);
  const [time, setTime] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [okWhen, setOkWhen] = useState<string | null>(done);
  const [pending, start] = useTransition();
  const byDate = new Map(days.map(d => [d.date, d]));
  // monta as semanas (colunas seg-sex) a partir do primeiro dia disponível
  const weeks: (TrialDay | null)[][] = [];
  for (const d of days) {
    const col = d.weekday - 1;
    if (!weeks.length || col === 0 || weeks[weeks.length - 1][col]) weeks.push([null, null, null, null, null]);
    weeks[weeks.length - 1][col] = d;
  }
  const cur = sel ? byDate.get(sel) : null;
  function confirm() {
    if (!sel || !time) return;
    setErr(null);
    start(async () => { const r = await bookTrial(sel, time); if (r.ok) setOkWhen(r.when); else setErr(r.error); });
  }
  if (okWhen) {
    return (
      <div className="text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full gold-gradient text-black"><CalendarCheck size={30} /></div>
        <p className="mt-4 font-display text-2xl font-bold">Aula confirmada!</p>
        <p className="mt-2 text-neutral-300">Sua aula experimental está marcada para <b className="text-gold-soft">{okWhen}</b>.</p>
        <Link href="/aluno/bem-vindo" className="btn-gold mt-6 w-full">Continuar</Link>
      </div>
    );
  }
  return (
    <div>
      <h2 className="font-display text-2xl font-bold">Agende sua aula experimental</h2>
      <p className="mt-1 text-sm text-neutral-400">Escolha o dia e o horário que ficam melhores para você. Aula de 30 minutos.</p>
      <div className="mt-4 grid grid-cols-5 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-gold-soft">{WD.map(w => <span key={w}>{w}</span>)}</div>
      <div className="mt-1.5 space-y-1.5">
        {weeks.map((w, i) => (
          <div key={i} className="grid grid-cols-5 gap-1.5">
            {w.map((d, j) => {
              if (!d) return <span key={j} />;
              const free = d.times.length > 0, on = sel === d.date;
              return (
                <button key={j} type="button" disabled={!free} onClick={() => { setSel(d.date); setTime(null); }}
                  className={`rounded-xl border py-2 text-center transition ${on ? "border-gold gold-gradient text-black" : free ? "border-gold/30 bg-white/[.04] text-white" : "border-white/5 text-neutral-600"}`}>
                  <span className="block text-base font-bold leading-none">{dayNum(d.date)}</span>
                  <span className="block text-[11px] uppercase opacity-70">{MONTHS[Number(d.date.slice(5, 7)) - 1]}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {cur && (
        <div className="mt-5">
          <p className="mb-2 text-sm font-semibold">Horários livres · {dayNum(cur.date)}/{cur.date.slice(5, 7)}</p>
          {cur.times.length === 0 ? <p className="text-sm text-neutral-400">Sem horários neste dia.</p> : (
            <div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto pr-1">
              {cur.times.map(t => <button key={t} type="button" onClick={() => setTime(t)} className={`rounded-xl border py-2 text-sm font-semibold ${time === t ? "border-gold gold-gradient text-black" : "border-gold/30 bg-white/[.04]"}`}>{t}</button>)}
            </div>
          )}
        </div>
      )}
      {err && <p className="mt-3 rounded-xl border border-red-500/40 bg-red-950/60 p-3 text-sm text-red-100" role="alert">{err}</p>}
      <button type="button" onClick={confirm} disabled={!sel || !time || pending} className="btn-gold mt-5 w-full">{pending ? "Agendando…" : time ? `Confirmar ${dayNum(sel!)}/${sel!.slice(5, 7)} às ${time}` : "Escolha um horário"}</button>
      <Link href="/aluno/bem-vindo" className="mt-3 block text-center text-sm text-neutral-400">Agendar depois</Link>
    </div>
  );
}
