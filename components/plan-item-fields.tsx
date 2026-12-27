"use client";
import { useState } from "react";
import { CONTRACTION_OPTIONS } from "@/lib/contraction";
import { CARDIO_TIMES, cardioDescription } from "@/lib/cardio";

export type ItemFieldValues = {
  sets: number | null; reps: string | null; suggested_load: string | null; rest_seconds: number | null; hz: string | null;
  on_sec: number | null; off_sec: number | null; iso_sec: number | null; contraction_type: string | null; instructions: string | null;
};

/** Campos de séries, repetições, carga etc. de um exercício da ficha. Cardio troca séries/repetições por ciclos e tempo. */
export default function PlanItemFields({ item, cardio = false }: { item?: Partial<ItemFieldValues>; cardio?: boolean }) {
  return (
    <>
      {cardio ? <CardioFields key="cardio" item={item} /> : <>
        <label className="block"><span className="label">Séries</span><input name="sets" type="number" min={1} max={20} defaultValue={item?.sets ?? 3} className="input" /></label>
        <label className="block"><span className="label">Repetições</span><input name="reps" defaultValue={item?.reps ?? "10-12"} className="input" placeholder="10-12 / 30s" /></label>
      </>}
      <label className="block"><span className="label">Carga</span><input name="suggested_load" defaultValue={item?.suggested_load ?? ""} className="input" placeholder="20 kg" /></label>
      <label className="block"><span className="label">Descanso (s)</span><input name="rest_seconds" type="number" min={0} max={600} step={5} defaultValue={item?.rest_seconds ?? 60} className="input" /></label>
      <label className="block"><span className="label">HTZ</span><input name="hz" defaultValue={item?.hz ?? ""} className="input" placeholder="Ex.: 85 Hz" /></label>
      <label className="block"><span className="label">Tempo ON (s)</span><input name="on_sec" type="number" min={0} max={600} defaultValue={item?.on_sec ?? ""} className="input" placeholder="Ex.: 4" /></label>
      <label className="block"><span className="label">Tempo OFF (s)</span><input name="off_sec" type="number" min={0} max={600} defaultValue={item?.off_sec ?? ""} className="input" placeholder="Ex.: 2" /></label>
      <label className="block"><span className="label">Tempo isometria (s)</span><input name="iso_sec" type="number" min={0} max={3600} defaultValue={item?.iso_sec ?? ""} className="input" placeholder="Ex.: 20" /></label>
      <label className="block"><span className="label">Contração</span>
        <select name="contraction_type" defaultValue={item?.contraction_type ?? ""} className="input">
          <option value="">—</option>
          {CONTRACTION_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="col-span-2 block sm:col-span-4"><span className="label">Instruções para o aluno</span><input name="instructions" defaultValue={item?.instructions ?? ""} className="input" placeholder="Ex.: cadência lenta na descida, drop-set na última série" /></label>
    </>
  );
}

function CardioFields({ item }: { item?: Partial<ItemFieldValues> }) {
  const [sets, setSets] = useState(String(item?.sets ?? 2));
  const [time, setTime] = useState(item?.reps || "30 segundos");
  const opts = CARDIO_TIMES.includes(time) ? CARDIO_TIMES : [time, ...CARDIO_TIMES];
  return (
    <>
      <label className="block"><span className="label">Ciclos</span><input name="sets" type="number" min={1} max={20} value={sets} onChange={e => setSets(e.target.value)} className="input" /></label>
      <label className="block"><span className="label">Tempo de cada ciclo</span>
        <select name="reps" value={time} onChange={e => setTime(e.target.value)} className="input">{opts.map(t => <option key={t} value={t}>{t}</option>)}</select>
      </label>
      <p className="col-span-2 self-end pb-2 text-xs text-gold-soft">O aluno vê: {cardioDescription(sets, time)}</p>
    </>
  );
}
