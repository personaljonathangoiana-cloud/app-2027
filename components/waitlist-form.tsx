"use client";
import { useState, useTransition } from "react";
import { Bell } from "lucide-react";

/** Aluno escolhe o dia e o horário cheio em que quer ser avisado se abrir vaga. */
export default function WaitlistForm({ days, times, action }: { days: { date: string; label: string }[]; times: string[]; action: (date: string, time: string) => Promise<void> }) {
  const [date, setDate] = useState(days[0]?.date || "");
  const [time, setTime] = useState("18:00");
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className="label">Dia</span>
          <select value={date} onChange={e => setDate(e.target.value)} className="input">{days.map(d => <option key={d.date} value={d.date}>{d.label}</option>)}</select>
        </label>
        <label className="block"><span className="label">Horário</span>
          <select value={time} onChange={e => setTime(e.target.value)} className="input">{times.map(t => <option key={t} value={t}>{t}</option>)}</select>
        </label>
      </div>
      <button type="button" disabled={pending || !date} className="btn-gold w-full justify-center" onClick={() => start(() => { void action(date, time); })}>
        <Bell size={16} /> {pending ? "Entrando..." : "Avisar se abrir vaga"}
      </button>
    </div>
  );
}
