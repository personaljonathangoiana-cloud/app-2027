"use client";
import { useState } from "react";
import { Check, Copy, Minus, Plus, RotateCcw, Zap } from "lucide-react";
import { pctChange, type SetRow } from "@/lib/set-log";

const toNum = (v: string): number | null => {
  const t = (v ?? "").trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};
const fmt = (n: number | null) => (n === null ? "—" : n.toLocaleString("pt-BR", { maximumFractionDigits: 2 }));
const sg = (n: number) => `${n > 0 ? "+" : ""}${n}%`;
const bumpStr = (value: string, d: number, min = 0, max = 9999) => {
  const next = Math.min(max, Math.max(min, Math.round(((toNum(value) ?? 0) + d) * 100) / 100));
  return String(next).replace(".", ",");
};

type Base = { hr: string; on: string; off: string; iso: string };
type Props = {
  rows: SetRow[]; onRows: (rows: SetRow[]) => void;
  base: Base;                        // eletro prevista na ficha
  timeMode: boolean;                 // exercício em segundos (isometria)
  prevLine: string; lastLine: string | null;
  last: { loadKg: number | null; series: { load: number | null; reps: number | null }[] | null } | null;
  onAllDone: () => void;             // última série concluída: abre o próximo exercício
};

function BigStepper({ label, suffix, value, onChange, step, max, decimals }: { label: string; suffix: string; value: string; onChange: (v: string) => void; step: number; max: number; decimals?: boolean }) {
  return (
    <div className="rounded-2xl border border-gold/30 bg-black/40 p-2.5">
      <div className="text-[10px] font-extrabold uppercase tracking-[.16em] text-gold-soft">{label}</div>
      <div className="mt-1.5 flex items-center gap-1.5">
        <button type="button" aria-label={`Diminuir ${label}`} onClick={() => onChange(bumpStr(value, -step, 0, max))} className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-gold/35 bg-neutral-900 text-gold-light transition active:scale-95 active:bg-gold active:text-black"><Minus size={24} /></button>
        <div className="relative min-w-0 flex-1 text-center">
          <input value={value} onChange={e => onChange(e.target.value.replace(/[^\d.,]/g, "").slice(0, 7))} inputMode={decimals ? "decimal" : "numeric"} placeholder="—" aria-label={label}
            className="h-12 w-full min-w-0 bg-transparent text-center font-display text-4xl font-extrabold leading-none text-white outline-none placeholder:text-neutral-600" />
          <div className="text-[10px] font-semibold uppercase tracking-[.14em] text-neutral-500">{suffix}</div>
        </div>
        <button type="button" aria-label={`Aumentar ${label}`} onClick={() => onChange(bumpStr(value, step, 0, max))} className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-gold/35 bg-neutral-900 text-gold-light transition active:scale-95 active:bg-gold active:text-black"><Plus size={24} /></button>
      </div>
    </div>
  );
}

function MiniCell({ label, unit, value, changed, onMinus, onPlus }: { label: string; unit: string; value: string; changed: boolean; onMinus: () => void; onPlus: () => void }) {
  return (
    <div className={`rounded-2xl border p-2 text-center ${changed ? "border-gold-light bg-gold/10" : "border-gold/20 bg-black/40"}`}>
      <div className="text-[9px] font-extrabold uppercase tracking-[.14em] text-gold-soft">{label}</div>
      <div className="my-1 font-display text-2xl font-extrabold leading-none text-white">{value.trim() || "—"}</div>
      <div className="flex justify-center gap-1">
        <button type="button" aria-label={`Diminuir ${label}`} onClick={onMinus} className="grid h-9 w-9 place-items-center rounded-xl border border-gold/35 bg-neutral-900 text-gold-light active:bg-gold active:text-black"><Minus size={16} /></button>
        <button type="button" aria-label={`Aumentar ${label}`} onClick={onPlus} className="grid h-9 w-9 place-items-center rounded-xl border border-gold/35 bg-neutral-900 text-gold-light active:bg-gold active:text-black"><Plus size={16} /></button>
      </div>
      <div className="mt-1 text-[9px] font-semibold uppercase tracking-wider text-neutral-500">{unit}</div>
    </div>
  );
}

/** Gráfico de linha: carga de cada série hoje (dourado) contra a última vez (tracejado). */
function EvolutionLine({ rows, lastLoads, cur }: { rows: SetRow[]; lastLoads: (number | null)[] | null; cur: number }) {
  const n = rows.length;
  const loads = rows.map(r => toNum(r.load));
  const W = 320, H = 118, pl = 34, pr = 34, top = 26, bot = 88;
  const all = [...loads, ...(lastLoads || [])].filter((x): x is number => x !== null);
  if (!all.length) return null;
  const mx = Math.max(...all), mn = Math.min(...all), rg = Math.max(mx - mn, 1);
  const X = (i: number) => (n === 1 ? W / 2 : pl + (i * (W - pl - pr)) / (n - 1));
  const Y = (k: number) => bot - ((k - mn + rg * 0.25) / (rg * 1.5)) * (bot - top);
  const lastPts = lastLoads ? lastLoads.slice(0, n).map((k, i) => (k === null ? null : `${X(i)},${Y(k)}`)).filter(Boolean).join(" ") : "";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Evolução da carga por série">
      <line x1="10" y1={bot + 8} x2={W - 10} y2={bot + 8} stroke="#2a2418" />
      {lastPts && <polyline points={lastPts} fill="none" stroke="#ffffff77" strokeWidth="2" strokeDasharray="5 4" />}
      {rows.map((r, i) => {
        if (i === 0) return null;
        const a = loads[i - 1], b = loads[i];
        if (a === null || b === null) return null;
        const ok = rows[i - 1].done && r.done;
        const p = pctChange(a, b);
        return (
          <g key={`l${i}`}>
            <line x1={X(i - 1)} y1={Y(a)} x2={X(i)} y2={Y(b)} stroke="#E8C46A" strokeWidth="3" strokeDasharray={ok ? undefined : "2 5"} opacity={ok ? 1 : 0.6} />
            {p !== null && p !== 0 && ok && <text x={(X(i - 1) + X(i)) / 2} y={(Y(a) + Y(b)) / 2 - 8} fill={p > 0 ? "#7ee0a0" : "#ff9a9a"} fontSize="10" fontWeight="800" textAnchor="middle">{p > 0 ? "▲ " : "▼ "}{sg(p)}</text>}
          </g>
        );
      })}
      {rows.map((r, i) => loads[i] === null ? null : (
        <g key={`p${i}`}>
          <circle cx={X(i)} cy={Y(loads[i] as number)} r={i === cur ? 8 : 6} fill={r.done ? "#E8C46A" : "#0a0908"} stroke="#E8C46A" strokeWidth="2.5" />
          <text x={X(i)} y={Y(loads[i] as number) - 12} fill="#fff" fontSize="11" fontWeight="700" textAnchor="middle">{fmt(loads[i])} kg</text>
          <text x={X(i)} y={bot + 22} fill={i === cur ? "#F3D48B" : "#A3A3A3"} fontSize="10" fontWeight="700" textAnchor="middle">S{i + 1} · {r.reps.trim() || "—"} reps</text>
        </g>
      ))}
    </svg>
  );
}

export default function SetLog({ rows, onRows, base, timeMode, prevLine, lastLine, last, onAllDone }: Props) {
  const firstOpen = rows.findIndex(r => !r.done);
  const [cur0, setCur] = useState(firstOpen >= 0 ? firstOpen : 0);
  const [carry, setCarry] = useState(true);
  const cur = Math.min(cur0, rows.length - 1);
  const s = rows[cur];
  const setRow = (i: number, p: Partial<SetRow>) => onRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const differs = (r: SetRow) => r.hr !== base.hr || r.on !== base.on || r.off !== base.off || r.iso !== base.iso;
  const eletro = (k: "hr" | "on" | "off" | "iso", v: string) =>
    onRows(rows.map((r, j) => (j === cur || (carry && j > cur && !r.done) ? { ...r, [k]: v } : r)));
  const addSet = () => { const l = rows[rows.length - 1]; onRows([...rows, { ...l, done: false }]); setCur(rows.length); };
  const copyPrev = () => { if (cur > 0) { const a = rows[cur - 1]; setRow(cur, { load: a.load, reps: a.reps, hr: a.hr, on: a.on, off: a.off, iso: a.iso }); } };
  const conclude = () => {
    if (s.done) { setRow(cur, { done: false }); return; }
    const next = rows.map((r, j) => (j === cur ? { ...r, done: true } : r));
    onRows(next);
    const nxt = next.findIndex((r, j) => !r.done && j > cur);
    if (nxt >= 0) setCur(nxt);
    else if (next.every(r => r.done)) onAllDone();
  };
  const doneRows = rows.filter(r => r.done);
  const evalRows = doneRows.length ? doneRows : rows;
  const first = toNum(evalRows[0]?.load ?? ""), lastL = toNum(evalRows[evalRows.length - 1]?.load ?? "");
  const total = pctChange(first, lastL);
  const volume = evalRows.reduce((a, r) => a + (toNum(r.load) ?? 0) * (toNum(r.reps) ?? 0), 0);
  const lastLoads = last ? (last.series ? last.series.map(x => x.load) : rows.map(() => last.loadKg)) : null;

  return (
    <div>
      <div className="mb-3 text-xs text-neutral-400"><b className="text-gold-light">Previsto:</b> {prevLine}{lastLine && <><br />{lastLine}</>}</div>

      <div className="mb-3 mt-4 flex gap-1.5">
        {rows.map((r, i) => {
          const p = i > 0 ? pctChange(toNum(rows[i - 1].load), toNum(r.load)) : null;
          return (
            <button key={i} type="button" onClick={() => setCur(i)} aria-pressed={i === cur}
              className={`relative min-w-0 flex-1 rounded-2xl border px-1 py-2 text-center transition ${i === cur ? "border-gold-light bg-gradient-to-b from-[#2a200c] to-[#15110a]" : "border-gold/20 bg-neutral-950"}`}>
              {p !== null && p !== 0 && <span className={`absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border px-1.5 text-[10px] font-extrabold ${p > 0 ? "border-emerald-700 bg-emerald-950 text-emerald-300" : "border-rose-800 bg-rose-950 text-rose-300"}`}>{p > 0 ? "▲" : "▼"} {sg(p)}</span>}
              {differs(r) && <span className="absolute -top-2 right-1 rounded-full border border-gold bg-[#2a200c] px-1.5 text-gold-light" aria-label="Eletro alterada"><Zap size={10} /></span>}
              <span className="block text-[9px] font-semibold uppercase tracking-[.12em] text-neutral-400">{r.done && <Check size={9} className="mr-0.5 inline text-gold-light" />}Série {i + 1}</span>
              <span className="block font-display text-base font-bold text-white">{r.load.trim() ? `${r.load} kg` : "—"}</span>
            </button>
          );
        })}
        <button type="button" onClick={addSet} aria-label="Adicionar série" className="grid w-12 shrink-0 place-items-center rounded-2xl border border-dashed border-gold/50 text-gold-light"><Plus size={20} /></button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <BigStepper label="Carga" suffix="kg" value={s.load} onChange={v => setRow(cur, { load: v })} step={1} max={2000} decimals />
        <BigStepper label={timeMode ? "Tempo" : "Repetições"} suffix={timeMode ? "segundos" : "por série"} value={s.reps} onChange={v => setRow(cur, { reps: v })} step={timeMode ? 5 : 1} max={3600} />
      </div>

      <div className="mb-1.5 mt-4 flex items-center justify-between gap-2">
        <div className="text-[11px] font-extrabold uppercase tracking-[.14em] text-gold-soft">Eletro da série {cur + 1} · {differs(s) ? "alterada" : "como previsto"}</div>
        <button type="button" role="switch" aria-checked={carry} onClick={() => setCarry(c => !c)} className="flex items-center gap-2 text-xs text-neutral-400">
          Valer para as próximas
          <span className={`relative inline-block h-5 w-9 rounded-full transition ${carry ? "bg-gold" : "bg-neutral-700"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full transition-all ${carry ? "left-[18px] bg-black" : "left-0.5 bg-neutral-400"}`} /></span>
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <MiniCell label="HTZ" unit="Hz" value={s.hr} changed={s.hr !== base.hr} onMinus={() => eletro("hr", bumpStr(s.hr, -5, 1, 400))} onPlus={() => eletro("hr", bumpStr(s.hr, 5, 1, 400))} />
        <MiniCell label="Tempo ON" unit="seg" value={s.on} changed={s.on !== base.on} onMinus={() => eletro("on", bumpStr(s.on, -1, 0, 600))} onPlus={() => eletro("on", bumpStr(s.on, 1, 0, 600))} />
        <MiniCell label="Tempo OFF" unit="seg" value={s.off} changed={s.off !== base.off} onMinus={() => eletro("off", bumpStr(s.off, -1, 0, 600))} onPlus={() => eletro("off", bumpStr(s.off, 1, 0, 600))} />
        <MiniCell label="Isometria" unit="seg" value={s.iso} changed={s.iso !== base.iso} onMinus={() => eletro("iso", bumpStr(s.iso, -5, 0, 3600))} onPlus={() => eletro("iso", bumpStr(s.iso, 5, 0, 3600))} />
      </div>

      {rows.length > 0 && (
        <div className="mt-3 rounded-2xl border border-gold/15 bg-black/40 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-[.14em] text-gold-soft">Evolução da carga <span className="font-medium normal-case tracking-normal text-neutral-500">dourado = hoje · tracejado = última vez</span></div>
          <EvolutionLine rows={rows} lastLoads={lastLoads} cur={cur} />
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <span className={`rounded-full border px-2.5 py-1 text-[11.5px] font-bold ${total !== null && total > 0 ? "border-emerald-700 bg-emerald-950 text-emerald-300" : "border-gold/25 bg-[#141006] text-gold-light"}`}>1ª → última: {total === null ? "—" : sg(total)}</span>
        <span className="rounded-full border border-gold/25 bg-[#141006] px-2.5 py-1 text-[11.5px] font-bold text-gold-light">Volume {fmt(volume)} kg</span>
      </div>

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={copyPrev} disabled={cur === 0} className="btn-outline flex-1 justify-center !py-3.5 disabled:opacity-40"><Copy size={16} /> Copiar série anterior</button>
        <button type="button" onClick={conclude} className="btn-gold flex-[1.6] justify-center !py-3.5 text-base">
          {s.done ? <><RotateCcw size={16} /> Reabrir série {cur + 1}</> : <>Concluir série {cur + 1} <Check size={18} /></>}
        </button>
      </div>
    </div>
  );
}
