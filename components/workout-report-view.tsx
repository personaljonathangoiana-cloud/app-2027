"use client";
import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Clock, Download, Dumbbell, Home, Layers, Repeat, TrendingDown, TrendingUp, Trophy, User, CalendarDays, AlertCircle, Weight } from "lucide-react";
import MuscleThumb from "@/components/muscle-thumb";
import { delta, type ExerciseLine, type Report } from "@/lib/workout-report";
import { contractionLabel } from "@/lib/contraction";
import { doneLines, downloadReportPdf, plannedLines, reportDate, reportTime } from "@/lib/report-print";
import type { SheetPlan } from "@/lib/start-workout-data";

const n = (v: number | null | undefined, d = 1) => (v === null || v === undefined ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: d }));
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 px-3 py-3 sm:px-4">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-gold/40 text-gold-soft">{icon}</div>
      <div className="min-w-0">
        <div className="truncate text-[11px] text-neutral-400">{label}</div>
        <div className="truncate font-display text-lg font-bold leading-tight text-white">{value}</div>
      </div>
    </div>
  );
}

function VolumeChart({ points }: { points: { date: string; volume: number }[] }) {
  const W = 320, H = 150, L = 34, R = 14, T = 16, B = 26;
  const max = Math.max(...points.map(p => p.volume)) * 1.1 || 1;
  const x = (i: number) => L + (i * (W - L - R)) / (points.length - 1);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.volume).toFixed(1)}`).join(" ");
  const ticks = [0, max / 2, max].map(t => Math.round(t / 100) * 100);
  const fmtTick = (t: number) => (t >= 1000 ? `${n(t / 1000, 1)}k` : String(t));
  const last = points.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Evolução do volume de treino">
      {ticks.map((t, i) => <g key={i}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,.1)" /><text x={L - 6} y={y(t) + 3} textAnchor="end" fontSize="9" fill="#9a9183">{fmtTick(t)}</text></g>)}
      <path d={d} fill="none" stroke="#E3B85F" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" pathLength={1} style={{ strokeDasharray: 1, animation: "jg-draw 1.2s ease-out both" }} />
      {points.map((p, i) => <g key={i}><circle cx={x(i)} cy={y(p.volume)} r={i === last ? 5 : 3.5} fill={i === last ? "#F3D48B" : "#D6A84F"} /><text x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === last ? "end" : "middle"} fontSize="9.5" fill="#9a9183">{shortDate(p.date)}</text></g>)}
      <g transform={`translate(${Math.min(Math.max(x(last) - 34, L), W - R - 68)}, ${Math.max(y(points[last].volume) - 28, 0)})`}>
        <rect width="68" height="20" rx="6" fill="#E3B85F" /><text x="34" y="14" textAnchor="middle" fontSize="11" fontWeight="700" fill="#111">{n(points[last].volume, 0)} kg</text>
      </g>
    </svg>
  );
}

function Delta({ label, cur, base, pct, unit = "" }: { label: string; cur: number | null; base: number | null; pct: boolean; unit?: string }) {
  const d = delta(cur, base);
  if (!d) return null;
  const up = d.abs > 0, down = d.abs < 0;
  const txt = pct ? (d.pct === null ? `${up ? "+" : ""}${n(d.abs)}${unit}` : `${d.pct > 0 ? "+" : ""}${n(d.pct)}%`) : `${up ? "+" : ""}${n(d.abs)}${unit}`;
  return (
    <div className="text-center">
      <div className={`flex items-center justify-center gap-1 font-display text-xl font-bold ${up ? "text-emerald-400" : down ? "text-rose-400" : "text-neutral-300"}`}>
        {up ? <TrendingUp size={16} /> : down ? <TrendingDown size={16} /> : null}{txt}
      </div>
      <div className="text-[11px] text-neutral-400">{label}</div>
    </div>
  );
}

function Lines({ items, tone }: { items: string[]; tone: "plan" | "done" }) {
  return (
    <div>
      <div className={`text-[11px] font-semibold ${tone === "done" ? "text-emerald-400" : "text-neutral-300"}`}>{tone === "done" ? "Realizado (Hoje)" : "Prescrito (Ficha Mensal)"}</div>
      <div className="mt-0.5 space-y-0.5 text-[13px] leading-snug text-neutral-100">{items.length ? items.map((t, i) => <div key={i}>{t}</div>) : <div className="text-neutral-500">—</div>}</div>
    </div>
  );
}

function Row({ l, plan }: { l: ExerciseLine; plan: SheetPlan | null }) {
  const [open, setOpen] = useState(false);
  const ex = plan?.items.find(i => i.exerciseId === l.exerciseId) || null;
  const complete = l.planned?.sets == null || (l.sets ?? 0) >= l.planned.sets;
  const hasMore = !!l.notes || l.prevLoadKg != null || l.prevReps != null || l.prevSets != null;
  return (
    <div className="rounded-2xl border border-gold/30 bg-black/40">
      <button type="button" onClick={() => hasMore && setOpen(o => !o)} aria-expanded={open} className={`flex w-full items-center gap-3 p-2.5 text-left sm:gap-4 ${hasMore ? "cursor-pointer" : "cursor-default"}`}>
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-neutral-900 sm:h-[72px] sm:w-[88px]">
          {ex && <MuscleThumb primary={ex.primary} secondary={ex.secondary} stabilizer={ex.stabilizer} className="h-full w-full" />}
        </div>
        <div className="grid min-w-0 flex-1 gap-x-4 gap-y-2 sm:grid-cols-[1fr_1.25fr_1.25fr] sm:items-center">
          <div className="font-display text-[15px] font-bold leading-tight text-white sm:text-base">{l.name}</div>
          <div className="grid grid-cols-2 gap-3 sm:contents">
            <div className="sm:border-l sm:border-gold/25 sm:pl-4"><Lines items={plannedLines(l)} tone="plan" /></div>
            <div className="sm:border-l sm:border-gold/25 sm:pl-4"><Lines items={doneLines(l)} tone="done" /></div>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1.5">
          <span className={`grid h-7 w-7 place-items-center rounded-full ${complete ? "bg-emerald-500 text-black" : "bg-amber-400 text-black"}`} title={complete ? "Concluído" : "Menos séries que o previsto"}>{complete ? <Check size={16} strokeWidth={3} /> : <AlertCircle size={16} />}</span>
          {hasMore && (open ? <ChevronUp size={16} className="text-gold-soft" /> : <ChevronDown size={16} className="text-gold-soft" />)}
        </div>
      </button>
      {open && hasMore && (
        <div className="space-y-1 border-t border-gold/20 px-4 py-3 text-xs text-neutral-300">
          {(l.prevLoadKg != null || l.prevReps != null || l.prevSets != null) && (
            <div>Última vez{l.prevDate ? ` (${shortDate(l.prevDate)})` : ""}: {[l.prevSets != null ? `${l.prevSets} séries` : null, l.prevLoadKg != null ? `${n(l.prevLoadKg)} kg` : null, l.prevReps != null ? (l.isTime ? `${l.prevReps}s` : `${l.prevReps} reps`) : null].filter(Boolean).join(" • ")}</div>
          )}
          {l.notes && <div className="italic text-neutral-400">Obs.: {l.notes}</div>}
        </div>
      )}
    </div>
  );
}

export default function WorkoutReportView({ report, plan, onHome }: { report: Report; plan: SheetPlan | null; onHome: () => void }) {
  const [listOpen, setListOpen] = useState(false);
  const [pdfErr, setPdfErr] = useState(false);
  const [cmp, setCmp] = useState<"prev" | "month">(report.prev ? "prev" : "month");
  const c = report.current, pv = report.prev?.metrics ?? null;
  const base = cmp === "prev" ? pv : report.month?.metrics ?? null;
  const volD = pv ? delta(c.volume, pv.volume) : report.month ? delta(c.volume, report.month.metrics.volume) : null;
  const good = !!volD && volD.abs > 0;
  const cheer = !pv && !report.month ? { t: "Treino concluído!", s: "Primeiro registro desta ficha" } : good ? { t: "Excelente desempenho!", s: "Continue evoluindo!" } : { t: "Treino registrado!", s: "Constância é o que gera resultado" };

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6" style={{ animation: "jg-in-right .45s cubic-bezier(.22,1,.36,1) both" }}>
      {/* cabeçalho */}
      <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
        <div className="flex items-center gap-4">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-b from-gold-light to-gold text-black shadow-[0_0_40px_rgba(214,168,79,.45)] sm:h-20 sm:w-20" style={{ animation: "jg-pop .7s cubic-bezier(.34,1.56,.64,1) both" }}><Check size={34} strokeWidth={2.6} /></div>
          <div>
            <h2 className="font-display text-2xl font-bold leading-tight text-white sm:text-3xl">Treino realizado com sucesso!</h2>
            <p className="text-sm text-neutral-300">Confira abaixo o seu relatório completo.</p>
          </div>
        </div>
        <div className="grid grid-cols-3 divide-x divide-gold/25 rounded-2xl border border-gold/40 bg-black/40 text-sm">
          <div className="flex items-center gap-2 p-3"><User size={26} className="shrink-0 text-neutral-400" /><div className="min-w-0"><div className="truncate font-semibold text-white">{report.studentName}</div><div className="text-[11px] text-neutral-400">Aluno</div></div></div>
          <div className="flex flex-col items-center justify-center gap-0.5 p-3 text-center"><Dumbbell size={20} className="text-gold-soft" /><div className="max-w-[7rem] truncate font-semibold text-white">{report.planName}</div></div>
          <div className="flex flex-col items-center justify-center gap-0.5 p-3 text-center"><CalendarDays size={20} className="text-gold-soft" /><div className="font-semibold text-white">{reportDate(report.date)}</div><div className="text-[11px] text-neutral-400">às {reportTime(report.date)}</div></div>
        </div>
      </div>

      {/* indicadores */}
      <div className="grid grid-cols-2 divide-gold/20 overflow-hidden rounded-2xl border border-gold/40 bg-black/40 sm:grid-cols-3 lg:grid-cols-5 lg:divide-x [&>*]:border-b [&>*]:border-gold/15 lg:[&>*]:border-b-0">
        <Stat icon={<Clock size={20} />} label="Duração Total" value={c.duration != null ? `${c.duration} min` : "—"} />
        <Stat icon={<Check size={20} />} label="Exercícios Realizados" value={`${c.exercises} de ${report.plannedCount}`} />
        <Stat icon={<Layers size={20} />} label="Total de Séries" value={n(c.sets, 0)} />
        <Stat icon={<Repeat size={20} />} label="Total de Repetições" value={n(c.reps, 0)} />
        <Stat icon={<Weight size={20} />} label="Volume Total" value={c.volume != null ? `${n(c.volume, 0)} kg` : "—"} />
      </div>


      {/* Pontuação JG */}
      <div className="rounded-2xl border border-gold/40 bg-gradient-to-b from-gold/10 to-black/40 p-4">
        <div className="grid gap-4 md:grid-cols-[auto_1fr] md:items-center">
          <div className="text-center md:px-6">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-gold-soft">Pontuação JG</div>
            <div className="font-display text-6xl font-bold leading-none text-white">{n(report.score.total, 0)}</div>
            <div className="mt-1 text-xs text-neutral-400">pontos neste treino</div>
          </div>
          <div className="space-y-3">
            <div className="flex flex-wrap justify-around gap-3">
              {report.score.prev ? <Delta label="vs último treino" cur={report.score.total} base={report.score.prev.total} pct /> : <p className="text-xs text-neutral-500">Primeira pontuação desta ficha.</p>}
              <Delta label="vs média do mês" cur={report.score.total} base={report.score.month.sessions > 1 ? Math.round((report.score.month.total - report.score.total) / (report.score.month.sessions - 1)) : null} pct />
            </div>
            <div className="space-y-1.5">
              {report.score.lines.map((l, i) => (
                <div key={i} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate text-neutral-200">{l.name}</span>
                  <span className="hidden shrink-0 text-[11px] text-neutral-500 sm:inline">{contractionLabel(l.kind)}{l.mult !== 1 ? ` ×${String(l.mult).replace(".", ",")}` : ""}</span>
                  {l.bonus && <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">+10% evolução</span>}
                  <span className="w-14 shrink-0 text-right font-display font-bold text-gold-light">{n(l.points, 0)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-gold/20 pt-3 text-center sm:grid-cols-4">
          <div><div className="font-display text-lg font-bold text-white">{n(report.score.month.total, 0)}</div><div className="text-[11px] text-neutral-400">Total em 30 dias</div></div>
          <div><div className="font-display text-lg font-bold text-white">{n(report.score.month.avg, 0)}</div><div className="text-[11px] text-neutral-400">Média por treino</div></div>
          <div><div className="font-display text-lg font-bold text-white">{n(report.score.month.best, 0)}</div><div className="text-[11px] text-neutral-400">Melhor treino</div></div>
          <div>{report.score.month.prevTotal != null ? <Delta label="vs 30 dias anteriores" cur={report.score.month.total} base={report.score.month.prevTotal} pct /> : <div className="text-[11px] text-neutral-500">Sem 30 dias anteriores para comparar</div>}</div>
        </div>
      </div>

      {/* detalhamento */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-gold-soft sm:text-xl"><Dumbbell size={20} /> Detalhamento dos Exercícios ({report.exercises.length})</h3>
          <button type="button" onClick={() => setListOpen(o => !o)} aria-expanded={listOpen} aria-controls="jg-ex-list"
            className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 px-3.5 py-1.5 text-xs font-semibold text-gold-light transition hover:bg-gold/10 active:scale-95">
            {listOpen ? "Ocultar exercícios" : "Mostrar exercícios"} {listOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
        <div id="jg-ex-list" style={{ display: "grid", gridTemplateRows: listOpen ? "1fr" : "0fr", opacity: listOpen ? 1 : 0, transition: "grid-template-rows .4s cubic-bezier(.22,1,.36,1), opacity .3s ease" }}>
          <div className="overflow-hidden">
            <div className="space-y-2 pb-1">{report.exercises.map((l, i) => <Row key={`${l.exerciseId}-${i}`} l={l} plan={plan} />)}</div>
          </div>
        </div>
      </div>

      {/* progresso */}
      <div className="rounded-2xl border border-gold/40 bg-black/40 p-4">
        <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-white"><TrendingUp size={20} className="text-gold-soft" /> Seu Progresso</h3>
        <div className="grid gap-5 md:grid-cols-[1.3fr_1.1fr_.9fr] md:items-center">
          <div>
            <div className="mb-1 text-sm font-semibold text-white">Volume de Treino (kg)</div>
            {report.trend.length >= 2 ? <VolumeChart points={report.trend} /> : <p className="text-xs leading-relaxed text-neutral-500">O gráfico aparece a partir do segundo treino desta ficha com carga registrada.</p>}
          </div>
          <div className="md:border-l md:border-gold/25 md:pl-5">
            {report.prev && report.month ? (
              <div className="mb-3 inline-flex rounded-full border border-gold/30 bg-black/50 p-0.5 text-[11px] font-semibold">
                <button type="button" aria-pressed={cmp === "prev"} onClick={() => setCmp("prev")} className={`rounded-full px-3 py-1.5 transition ${cmp === "prev" ? "bg-gold-soft text-black" : "text-neutral-300"}`}>Último treino</button>
                <button type="button" aria-pressed={cmp === "month"} onClick={() => setCmp("month")} className={`rounded-full px-3 py-1.5 transition ${cmp === "month" ? "bg-gold-soft text-black" : "text-neutral-300"}`}>Média do mês</button>
              </div>
            ) : null}
            <div className="mb-3 text-sm text-neutral-300">
              {cmp === "prev"
                ? (report.prev ? `Comparativo com o último treino (${shortDate(report.prev.date)})` : "Comparativo com o último treino")
                : (report.month ? `Comparativo com a média do mês (${report.month.sessions} ${report.month.sessions === 1 ? "treino" : "treinos"})` : "Comparativo com a média do mês")}
            </div>
            {base && (c.volume != null || c.sets != null || c.reps != null) && (base.volume != null || base.sets != null || base.reps != null) ? (
              <div className="flex flex-wrap justify-around gap-3">
                <Delta label="Volume Total" cur={c.volume} base={base.volume} pct />
                <Delta label="Séries" cur={c.sets} base={base.sets} pct={false} />
                <Delta label="Repetições" cur={c.reps} base={base.reps} pct={false} />
              </div>
            ) : <p className="text-xs leading-relaxed text-neutral-500">{base ? "O período de comparação não tem dados suficientes." : cmp === "prev" ? "Ainda não há treino anterior desta ficha para comparar." : "Ainda não há treinos desta ficha no último mês para calcular a média."}</p>}
          </div>
          <div className="grid place-items-center rounded-2xl border border-gold/30 bg-gradient-to-b from-gold/10 to-transparent p-4 text-center">
            <Trophy size={32} className="text-gold-light" />
            <div className="mt-1 font-display font-bold text-gold-light">{cheer.t}</div>
            <div className="text-xs text-neutral-200">{cheer.s}</div>
          </div>
        </div>
      </div>

      {pdfErr && <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">O navegador bloqueou a janela do relatório. Permita pop-ups para este site e tente de novo.</div>}
      <div className="grid gap-3 pb-2 sm:grid-cols-2" style={{ paddingBottom: "max(.5rem, env(safe-area-inset-bottom))" }}>
        <button type="button" className="btn-outline justify-center py-3.5" onClick={() => setPdfErr(!downloadReportPdf(report))}><Download size={18} /> Baixar Relatório</button>
        <button type="button" className="btn-gold justify-center py-3.5" onClick={onHome}><Home size={18} /> Voltar ao Início</button>
      </div>
    </div>
  );
}
