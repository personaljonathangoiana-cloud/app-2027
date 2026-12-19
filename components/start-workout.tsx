"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Activity, ArrowLeft, ArrowRight, Check, ChevronRight, Clock, Dumbbell, Heart, Info, Minus, Play, Plus, Repeat, SkipForward, Timer, TrendingDown, TrendingUp, Trophy, X } from "lucide-react";
import ExerciseDemo from "@/components/exercise-demo";
import { checkInStudent, saveTrainerWorkout } from "@/app/admin/alunos/[id]/treino-actions";
import { delta, headline, type Metrics, type Report } from "@/lib/workout-report";
import type { SheetExercise, SheetPlan } from "@/lib/start-workout-data";

type Entry = { sets: string; load: string; reps: string; hr: string; speed: string; rpe: string; notes: string; done: boolean; skipped: boolean };
type Stage = "pick" | "run" | "summary";
type Draft = { planId: string; idx: number; step: "show" | "log"; startedAt: number; entries: Record<string, Entry>; savedAt: number; checkinId?: string | null };

const SPEEDS = ["Lenta", "Controlada", "Moderada", "Rápida", "Explosiva"];
const MUSCLE: Record<string, string> = {
  peitoral: "Peitoral", deltoides: "Deltoides", biceps: "Bíceps", triceps: "Tríceps", antebracos: "Antebraços", trapezio: "Trapézio", dorsais: "Dorsais",
  lombar: "Lombar", abdomen: "Abdômen", obliquos: "Oblíquos", gluteos: "Glúteos", abdutores: "Abdutores", quadriceps: "Quadríceps",
  posteriores: "Posteriores de coxa", adutores: "Adutores", panturrilhas: "Panturrilhas"
};
const DRAFT_TTL = 8 * 3600 * 1000;
const EASE = "cubic-bezier(.22,1,.36,1)";

const toNum = (v: string): number | null => {
  const t = v.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};
const firstInt = (v: string | null): string => { const m = v?.match(/\d+/); return m ? m[0] : ""; };
const firstDec = (v: string | null): string => { const m = v?.replace(",", ".").match(/\d+(\.\d+)?/); return m ? m[0].replace(".", ",") : ""; };
const kg = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`);
const pct = (n: number) => `${n > 0 ? "+" : ""}${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const fmtShort = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function defaults(ex: SheetExercise): Entry {
  return {
    sets: String(ex.sets || 3),
    load: ex.last?.loadKg != null ? String(ex.last.loadKg).replace(".", ",") : firstDec(ex.load),
    reps: ex.isTime ? firstInt(ex.reps) : (ex.last?.reps != null ? String(ex.last.reps) : firstInt(ex.reps)),
    hr: firstInt(ex.hz), speed: "", rpe: "", notes: "", done: false, skipped: false
  };
}

function useCountUp(target: number, run: boolean, ms = 1100) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!run) { setV(0); return; }
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setV(target); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / ms); setV(target * (1 - Math.pow(1 - p, 3))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, ms]);
  return v;
}

function Stepper({ value, onChange, step = 1, min = 0, max = 9999, suffix, label, decimals = false }: {
  value: string; onChange: (v: string) => void; step?: number; min?: number; max?: number; suffix?: string; label: string; decimals?: boolean;
}) {
  const bump = (d: number) => {
    const cur = toNum(value) ?? 0;
    const next = Math.min(max, Math.max(min, Math.round((cur + d) * 100) / 100));
    onChange(String(next).replace(".", ","));
  };
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex items-center gap-1.5 rounded-2xl border border-gold/25 bg-black/50 p-1.5">
        <button type="button" aria-label={`Diminuir ${label}`} onClick={() => bump(-step)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 text-gold-light transition active:scale-95 hover:bg-gold/10"><Minus size={17} /></button>
        <div className="relative min-w-0 flex-1">
          <input value={value} onChange={e => onChange(e.target.value.replace(/[^\d.,]/g, "").slice(0, 7))} inputMode={decimals ? "decimal" : "numeric"} placeholder="—"
            className="h-11 w-full min-w-0 bg-transparent text-center font-display text-xl font-bold text-white outline-none placeholder:text-neutral-600" aria-label={label} />
          {suffix && <span className="pointer-events-none absolute inset-x-0 -bottom-0.5 text-center text-[10px] font-semibold uppercase tracking-wider text-neutral-500">{suffix}</span>}
        </div>
        <button type="button" aria-label={`Aumentar ${label}`} onClick={() => bump(step)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 text-gold-light transition active:scale-95 hover:bg-gold/10"><Plus size={17} /></button>
      </div>
    </div>
  );
}

function Tile({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-gold/20 bg-gradient-to-b from-white/[.05] to-white/[.015] p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-soft/90">{icon}{label}</div>
      <div className="mt-1 font-display text-xl font-bold leading-tight text-white">{value}</div>
      {sub && <div className="text-[11px] text-neutral-400">{sub}</div>}
    </div>
  );
}

function Sparkline({ points }: { points: { date: string; loadAvg: number }[] }) {
  if (points.length < 2) return null;
  const W = 300, H = 70, pad = 8;
  const vals = points.map(p => p.loadAvg);
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const xy = points.map((p, i) => [pad + (i * (W - pad * 2)) / (points.length - 1), H - pad - ((p.loadAvg - min) / span) * (H - pad * 2)] as const);
  const d = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${d} L${xy[xy.length - 1][0]} ${H} L${xy[0][0]} ${H} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-20 w-full" role="img" aria-label="Evolução da carga média nos últimos treinos desta ficha">
      <defs><linearGradient id="jg-spark" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#D6A84F" stopOpacity=".35" /><stop offset="1" stopColor="#D6A84F" stopOpacity="0" /></linearGradient></defs>
      <path d={area} fill="url(#jg-spark)" />
      <path d={d} fill="none" stroke="#F3D48B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" pathLength={1} style={{ strokeDasharray: 1, strokeDashoffset: 0, animation: "jg-draw 1.2s ease-out both" }} />
      {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === xy.length - 1 ? 4.5 : 2.8} fill={i === xy.length - 1 ? "#F3D48B" : "#D6A84F"} />)}
    </svg>
  );
}

function DeltaRow({ label, cur, base, unit, good = true, digits = 1, showPct = true }: { label: string; cur: number | null; base: number | null; unit: string; good?: boolean; digits?: number; showPct?: boolean }) {
  const d = delta(cur, base);
  if (cur === null) return null;
  const up = d ? d.abs > 0 : false, down = d ? d.abs < 0 : false;
  const tone = !d || !good || (!up && !down) ? "text-neutral-300" : up ? "text-emerald-400" : "text-rose-400";
  const f = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: digits });
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[.03] px-4 py-3">
      <div className="min-w-0">
        <div className="text-[13px] font-semibold text-white">{label}</div>
        <div className="text-[11px] text-neutral-400">{f(cur)} {unit}{base !== null ? ` · antes ${f(base)} ${unit}` : ""}</div>
      </div>
      {d ? (
        <div className={`flex shrink-0 items-center gap-1 font-display text-base font-bold ${tone}`}>
          {up ? <TrendingUp size={16} /> : down ? <TrendingDown size={16} /> : null}
          {showPct && d.pct !== null ? pct(d.pct) : `${d.abs > 0 ? "+" : ""}${f(d.abs)} ${unit}`}
        </div>
      ) : <span className="text-[11px] text-neutral-500">sem base</span>}
    </div>
  );
}

export default function StartWorkout({ studentId, studentName, plans, todayCheckin, newPlanHref }: { studentId: string; studentName: string; plans: SheetPlan[]; todayCheckin: { id: string; at: string } | null; newPlanHref: string }) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [stage, setStage] = useState<Stage>("pick");
  const [planId, setPlanId] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);
  const [step, setStep] = useState<"show" | "log">("show");
  const [dir, setDir] = useState<1 | -1>(1);
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [startedAt, setStartedAt] = useState(0);
  const [report, setReport] = useState<Report | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cmp, setCmp] = useState<"prev" | "month">("prev");
  const [showFull, setShowFull] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [rest, setRest] = useState<number | null>(null);
  const [checkinId, setCheckinId] = useState<string | null>(todayCheckin?.id ?? null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [ckBusy, setCkBusy] = useState(false);
  const [ckError, setCkError] = useState<string | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const draftKey = `jg-trainer-draft-${studentId}`;

  const plan = useMemo(() => plans.find(p => p.id === planId) || null, [plans, planId]);
  const ex = plan?.items[idx] || null;
  const suggested = plans.find(p => p.suggested === "weekday") || plans.find(p => p.suggested === "rotation") || plans[0] || null;

  useEffect(() => { setMounted(true); }, []);

  const loadDraft = useCallback((): Draft | null => {
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) return null;
      const d = JSON.parse(raw) as Draft;
      if (!d || Date.now() - d.savedAt > DRAFT_TTL || !plans.some(p => p.id === d.planId)) { window.localStorage.removeItem(draftKey); return null; }
      return d;
    } catch { return null; }
  }, [draftKey, plans]);
  const clearDraft = useCallback(() => { try { window.localStorage.removeItem(draftKey); } catch { /* sem armazenamento */ } setDraft(null); }, [draftKey]);

  // salva o rascunho a cada mudança durante o treino
  useEffect(() => {
    if (stage !== "run" || !planId) return;
    try { window.localStorage.setItem(draftKey, JSON.stringify({ planId, idx, step, startedAt, entries, savedAt: Date.now(), checkinId } satisfies Draft)); } catch { /* sem armazenamento */ }
  }, [stage, planId, idx, step, startedAt, entries, draftKey, checkinId]);

  // abrir / fechar com animação
  const openSheet = () => {
    const d = loadDraft(); setDraft(d);
    setError(null);
    if (stage !== "run" && stage !== "summary") {
      if (d) setStage("pick");
      else if (suggested) begin(suggested);
      else setStage("pick");
    }
    setOpen(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
  };
  // clicar em COMEÇAR TREINO: se ainda não houve check-in hoje, pergunta antes
  const startFlow = () => {
    setCkError(null);
    if (checkinId || stage === "run" || stage === "summary") openSheet();
    else setConfirmOpen(true);
  };
  const confirmCheckin = async () => {
    setCkBusy(true); setCkError(null);
    const res = await checkInStudent(studentId).catch(() => null);
    setCkBusy(false);
    if (!res) { setCkError("Não foi possível registrar o check-in agora. Tente novamente."); return; }
    if (!res.ok) { setCkError(res.error); return; }
    setCheckinId(res.id); setConfirmOpen(false); openSheet();
  };
  const closeSheet = useCallback(() => {
    setShown(false);
    window.setTimeout(() => setOpen(false), 400);
  }, []);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeSheet(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [open, closeSheet]);

  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [idx, step, stage]);

  // cronômetro de descanso
  useEffect(() => {
    if (rest === null) return;
    if (rest <= 0) { setRest(null); return; }
    const t = window.setTimeout(() => setRest(r => (r === null ? null : r - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [rest]);

  function begin(p: SheetPlan) {
    setPlanId(p.id); setIdx(0); setStep("show"); setDir(1); setEntries({}); setStartedAt(Date.now()); setReport(null); setError(null); setRest(null);
    setStage("run");
  }
  function resume(d: Draft) {
    setCheckinId(d.checkinId ?? checkinId); setPlanId(d.planId); setIdx(Math.min(d.idx, (plans.find(p => p.id === d.planId)?.items.length || 1) - 1)); setStep(d.step); setDir(1);
    setEntries(d.entries); setStartedAt(d.startedAt); setReport(null); setError(null); setRest(null); setStage("run");
  }

  const total = plan?.items.length || 0;
  const goto = (i: number, s: "show" | "log") => { setDir(i > idx || (i === idx && s === "log") ? 1 : -1); setIdx(i); setStep(s); setRest(null); };

  async function finish(p: SheetPlan, ents: Record<string, Entry>) {
    setStage("summary"); setSaving(true); setError(null); setShowFull(false);
    const items = p.items.filter(i => !(ents[i.itemId]?.skipped)).map(i => {
      const e = ents[i.itemId] || defaults(i);
      return {
        planItemId: i.itemId, exerciseId: i.exerciseId, name: i.name, setsPlanned: i.sets,
        sets: toNum(e.sets), loadKg: toNum(e.load), reps: toNum(e.reps), isTime: i.isTime,
        hr: toNum(e.hr), speed: e.speed || null, rpe: toNum(e.rpe), notes: e.notes.trim() || null
      };
    });
    if (items.length === 0) { setSaving(false); setError("Todos os exercícios estão marcados como não realizados. Volte e ajuste a lista."); return; }
    const res = await saveTrainerWorkout(studentId, { planId: p.id, startedAt, notes: null, checkinId, items }).catch(() => null);
    setSaving(false);
    if (!res) { setError("Não foi possível salvar agora. Seus dados continuam guardados — tente novamente."); return; }
    if (!res.ok) { setError(res.error); return; }
    setReport(res.report);
    setCmp(res.report.prev ? "prev" : "month");
    clearDraft();
  }

  function slideNext() { if (idx + 1 >= total) goto(idx, "log"); else goto(idx + 1, "show"); }
  function slidePrev() { if (idx > 0) goto(idx - 1, "show"); }
  const toggleSkip = (itemId: string, e: Entry) => setEntries(prev => ({ ...prev, [itemId]: { ...e, skipped: !e.skipped } }));
  const setField = (itemId: string, e: Entry, p: Partial<Entry>) => setEntries(prev => ({ ...prev, [itemId]: { ...e, ...p } }));
  const onTouchStart = (ev: React.TouchEvent) => { const t = ev.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; };
  const onTouchEnd = (ev: React.TouchEvent) => {
    const st = touch.current; touch.current = null;
    if (!st || stage !== "run" || step !== "show") return;
    const t = ev.changedTouches[0]; const dx = t.clientX - st.x, dy = t.clientY - st.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (dx < 0) slideNext(); else slidePrev();
  };
  useEffect(() => {
    if (!open || stage !== "run" || step !== "show") return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.("input,textarea")) return;
      if (e.key === "ArrowRight") slideNext(); else if (e.key === "ArrowLeft") slidePrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stage, step, idx, total]);

  const finalize = () => { clearDraft(); setStage("pick"); setPlanId(null); setReport(null); closeSheet(); router.refresh(); };

  // ----- conteúdo por estágio -----
  const dots = (
    <div className="flex items-center gap-1">
      {Array.from({ length: total }).map((_, i) => {
        const st = i === idx ? "bg-gold-light" : i < idx || step === "log" ? "bg-gold" : "bg-white/15";
        return <button key={i} type="button" onClick={() => goto(i, "show")} aria-label={`Exercício ${i + 1}`} className="group flex h-6 flex-1 items-center"><span className={`h-1.5 w-full rounded-full transition-all duration-500 ${st} ${i === idx ? "shadow-[0_0_10px_rgba(243,212,139,.7)]" : "group-hover:bg-gold/60"}`} /></button>;
      })}
    </div>
  );

  const phase = stage === "pick" ? 0 : stage === "run" ? (step === "show" ? 1 : 2) : 3;
  const stepper = (
    <div className="flex items-center justify-center gap-2 text-[11px] font-semibold sm:gap-3">
      {["Exercício", "Registro", "Resumo"].map((l, i) => {
        const n = i + 1, active = phase === n, doneP = phase > n;
        return (
          <div key={l} className="flex items-center gap-2 sm:gap-3">
            <div className={`flex items-center gap-1.5 ${active ? "text-gold-light" : doneP ? "text-gold-soft/80" : "text-neutral-500"}`}>
              <span className={`grid h-6 w-6 place-items-center rounded-full border text-[11px] ${active ? "border-gold-light bg-gold-soft text-black" : doneP ? "border-gold/60 bg-gold/15" : "border-white/15"}`}>{doneP ? <Check size={12} /> : n}</span>
              <span className="hidden sm:inline">{l}</span>
            </div>
            {i < 2 && <span className={`h-px w-6 sm:w-10 ${phase > n ? "bg-gold/70" : "bg-white/15"}`} />}
          </div>
        );
      })}
    </div>
  );

  const roleChips = (ids: string[], tone: string, title: string) => ids.length > 0 && (
    <div>
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">{title}</div>
      <div className="flex flex-wrap gap-1.5">{ids.map(id => <span key={id} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${tone}`}>{MUSCLE[id] || id}</span>)}</div>
    </div>
  );

  const pickView = (
    <div className="space-y-4 p-4 sm:p-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white">{plans.length > 1 ? "Escolha a ficha do treino" : "Ficha do treino"}</h2>
        <p className="text-sm text-neutral-400">Fichas vigentes de {studentName.split(" ")[0]}. Os dados ficam guardados se você fechar esta tela.</p>
      </div>
      {draft && (() => {
        const dp = plans.find(p => p.id === draft.planId)!;
        const done = (Object.values(draft.entries) as Entry[]).filter(e => e.done).length;
        return (
          <div className="rounded-2xl border border-gold/50 bg-gold/10 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-gold-light">Treino em andamento</div>
            <div className="mt-1 font-display text-lg font-bold text-white">{dp.name}</div>
            <div className="text-xs text-neutral-300">{done} de {dp.items.length} exercícios registrados</div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn-gold btn-sm" onClick={() => resume(draft)}><Play size={14} /> Continuar</button>
              <button type="button" className="btn-ghost btn-sm" onClick={() => { clearDraft(); if (suggested) begin(suggested); }}>Descartar e começar do início</button>
            </div>
          </div>
        );
      })()}
      <div className="grid gap-3 sm:grid-cols-2">
        {plans.map(p => (
          <button key={p.id} type="button" onClick={() => begin(p)} className="group card-glow relative overflow-hidden rounded-2xl border border-gold/25 bg-white/[.03] p-4 text-left transition hover:border-gold/70 active:scale-[.99]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-display text-lg font-bold text-white">{p.name}</div>
                <div className="text-xs text-neutral-400">{p.items.length} exercícios · ~{p.minutes} min{p.weekday ? ` · ${p.weekday}` : ""}</div>
              </div>
              <ChevronRight className="mt-1 shrink-0 text-gold transition group-hover:translate-x-1" size={20} />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {p.suggested === "weekday" && <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-[11px] font-bold text-black">Sugerida para hoje</span>}
              {p.suggested === "rotation" && <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-[11px] font-bold text-black">Próxima da sequência</span>}
              {p.lastDoneAt && <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] text-neutral-300">Último: {fmtShort(p.lastDoneAt)}</span>}
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  const slide = { animation: `${dir === 1 ? "jg-in-right" : "jg-in-left"} .45s ${EASE} both` } as const;

  const showView = plan && ex && (
    <div key={`show-${idx}`} className="space-y-4 p-4 sm:p-6" style={slide}>
      <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
        <ExerciseDemo primary={ex.primary} secondary={ex.secondary} stabilizer={ex.stabilizer} isTime={ex.isTime} videoUrl={ex.videoUrl} externalUrl={ex.externalUrl} />
        <div className="space-y-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-gold-soft">Exercício {idx + 1} de {total} · deslize para o lado</div>
            <h2 className="font-display text-2xl font-bold leading-tight text-white sm:text-3xl">{ex.name}</h2>
            {(ex.equipment || ex.category) && <div className="mt-0.5 text-xs text-neutral-400">{[ex.category, ex.equipment].filter(Boolean).join(" · ")}</div>}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Tile icon={<Repeat size={13} />} label="Séries" value={String(ex.sets)} />
            <Tile icon={ex.isTime ? <Timer size={13} /> : <Dumbbell size={13} />} label={ex.isTime ? "Tempo" : "Repetições"} value={ex.reps || "—"} sub={ex.isTime ? "isometria" : undefined} />
            <Tile icon={<Clock size={13} />} label="Descanso" value={ex.rest ? `${ex.rest}s` : "—"} />
            <Tile icon={<Dumbbell size={13} />} label="Carga" value={ex.load || "—"} sub={ex.last?.loadKg != null ? `última vez: ${kg(ex.last.loadKg)}` : undefined} />
            <Tile icon={<Activity size={13} />} label="HTZ" value={ex.hz || "—"} />
          </div>
          <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[.025] p-3.5">
            {roleChips(ex.primary, "border-[#FF4A1C]/60 bg-[#FF4A1C]/15 text-[#FFB59F]", "Principais")}
            {roleChips(ex.secondary, "border-[#E0735A]/60 bg-[#E0735A]/15 text-[#F5C2B6]", "Secundários")}
            {roleChips(ex.stabilizer, "border-[#1E88FF]/60 bg-[#1E88FF]/15 text-[#A9D2FF]", "Estabilizadores")}
            {ex.primary.length + ex.secondary.length + ex.stabilizer.length === 0 && <div className="text-xs text-neutral-500">Nenhum músculo cadastrado neste exercício.</div>}
          </div>
        </div>
      </div>
      {(ex.instructions || ex.description || plan.notes) && (
        <div className="grid gap-3 md:grid-cols-2">
          {(ex.instructions || ex.description) && (
            <div className="rounded-2xl border border-gold/20 bg-gold/[.05] p-4">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold-light"><Info size={13} /> Orientações</div>
              {ex.instructions && <p className="whitespace-pre-line text-sm leading-relaxed text-neutral-100">{ex.instructions}</p>}
              {ex.description && <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-neutral-400">{ex.description}</p>}
            </div>
          )}
          {plan.notes && (
            <div className="rounded-2xl border border-white/10 bg-white/[.03] p-4">
              <div className="mb-1 text-xs font-bold uppercase tracking-wider text-neutral-300">Observações da ficha</div>
              <p className="whitespace-pre-line text-sm leading-relaxed text-neutral-200">{plan.notes}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const registerView = plan && (
    <div key="register" className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6" style={{ animation: `jg-in-right .45s ${EASE} both` }}>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-gold-soft">Registro do treino de hoje</div>
        <h2 className="font-display text-2xl font-bold text-white">Dados reais da execução</h2>
        <p className="text-xs text-neutral-400">Os campos já vêm com o previsto na ficha. Altere o que foi diferente e toque em “Gerar relatório”.</p>
      </div>
      {plan.items.map((it, n) => {
        const e = entries[it.itemId] || defaults(it);
        const prevLine = [`${it.sets} séries`, it.reps ? (it.isTime ? `${it.reps}` : `${it.reps} reps`) : null, it.load, it.hz ? `HTZ ${it.hz}` : null, it.rest ? `${it.rest}s descanso` : null].filter(Boolean).join(" · ");
        return (
          <div key={it.itemId} className={`rounded-2xl border border-gold/20 bg-white/[.025] p-4 transition ${e.skipped ? "opacity-50" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-gold-soft">Exercício {n + 1}</div>
                <div className="font-display text-lg font-bold leading-tight text-white">{it.name}</div>
                <div className="mt-0.5 text-[11px] text-neutral-400">Previsto: {prevLine}</div>
                {it.last && <div className="text-[11px] text-neutral-500">Última vez ({fmtShort(it.last.date)}): {[it.last.sets ? `${it.last.sets} séries` : null, it.last.loadKg != null ? kg(it.last.loadKg) : null, it.last.reps != null ? (it.isTime ? `${it.last.reps}s` : `${it.last.reps} reps`) : null].filter(Boolean).join(" · ")}</div>}
              </div>
              <button type="button" aria-pressed={e.skipped} onClick={() => toggleSkip(it.itemId, e)} className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${e.skipped ? "border-rose-400/60 bg-rose-500/15 text-rose-200" : "border-white/15 text-neutral-300 hover:border-gold/50"}`}>{e.skipped ? "Não realizado" : "Realizado"}</button>
            </div>
            {!e.skipped && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Stepper label="Séries feitas" value={e.sets} onChange={v => setField(it.itemId, e, { sets: v })} max={50} />
                  <Stepper label="Carga" suffix="kg" value={e.load} onChange={v => setField(it.itemId, e, { load: v })} step={2.5} max={2000} decimals />
                  <Stepper label={it.isTime ? "Tempo / isometria" : "Repetições"} suffix={it.isTime ? "segundos" : "por série"} value={e.reps} onChange={v => setField(it.itemId, e, { reps: v })} step={it.isTime ? 5 : 1} max={3600} />
                  <Stepper label="HTZ" suffix="Hz" value={e.hr} onChange={v => setField(it.itemId, e, { hr: v })} step={5} min={1} max={400} />
                </div>
                <input className="input" maxLength={500} placeholder="Observações (opcional)" aria-label={`Observações de ${it.name}`} value={e.notes} onChange={ev => setField(it.itemId, e, { notes: ev.target.value })} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  // ----- resumo -----
  const base: Metrics | null = report ? (cmp === "prev" ? report.prev?.metrics ?? null : report.month?.metrics ?? null) : null;
  const head = report ? headline(report.current, base) : null;
  const headVal = useCountUp(Math.abs(head?.pct ?? 0), !!head && !saving);
  const summaryView = (
    <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6" style={{ animation: `jg-in-right .45s ${EASE} both` }}>
      {saving && (
        <div className="grid place-items-center gap-3 py-20 text-center">
          <div className="h-12 w-12 animate-spin rounded-full border-2 border-gold/25 border-t-gold-light" />
          <div className="font-display text-lg font-bold text-white">Gerando o relatório…</div>
          <div className="text-xs text-neutral-400">Comparando com o treino anterior e com o mês</div>
        </div>
      )}
      {!saving && error && (
        <div className="space-y-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-5 text-center">
          <div className="text-sm text-rose-200">{error}</div>
          <div className="flex flex-wrap justify-center gap-2">
            {plan && <button type="button" className="btn-gold btn-sm" onClick={() => void finish(plan, entries)}>Tentar novamente</button>}
            <button type="button" className="btn-outline btn-sm" onClick={() => { setStage("run"); goto(Math.max(0, total - 1), "log"); }}>Voltar ao registro</button>
          </div>
        </div>
      )}
      {!saving && !error && report && (
        <>
          <div className="relative overflow-hidden rounded-3xl border border-gold/40 p-6 text-center" style={{ background: "radial-gradient(80% 90% at 50% 0%, rgba(214,168,79,.25), transparent 70%), #0c0b09" }}>
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gold-soft text-black shadow-[0_0_40px_rgba(214,168,79,.55)]" style={{ animation: "jg-pop .7s cubic-bezier(.34,1.56,.64,1) both" }}><Trophy size={26} /></div>
            <div className="mt-3 text-xs font-semibold uppercase tracking-[.2em] text-gold-soft">Treino concluído!</div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">Excelente trabalho, {report.studentFirstName}!</h2>
            <div className="mt-0.5 text-xs text-neutral-400">{report.planName} · {report.current.exercises} exercícios{report.current.duration ? ` · ${report.current.duration} min` : ""}</div>
            <div className="mt-5">
              {head ? (
                <>
                  <div className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Seu progresso hoje · {head.label}</div>
                  <div className={`font-display text-5xl font-bold ${head.pct >= 0 ? "gold-gradient" : "text-rose-400"}`}>{head.pct >= 0 ? "+" : "−"}{headVal.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%</div>
                  <div className="text-xs text-neutral-400">{cmp === "prev" ? "em relação ao treino anterior" : "em relação à média do mês"}</div>
                </>
              ) : <div className="text-sm text-neutral-300">Primeiro registro desta ficha — nos próximos treinos a evolução aparece aqui.</div>}
            </div>
          </div>

          {(report.prev || report.month) && (
            <div className="inline-flex w-full rounded-full border border-gold/30 bg-black/50 p-1 sm:w-auto">
              <button type="button" disabled={!report.prev} onClick={() => setCmp("prev")} className={`flex-1 rounded-full px-4 py-2 text-xs font-bold transition disabled:opacity-40 sm:flex-none ${cmp === "prev" ? "bg-gold-soft text-black" : "text-neutral-300"}`}>Vs. treino anterior{report.prev ? ` (${fmtShort(report.prev.date)})` : ""}</button>
              <button type="button" disabled={!report.month} onClick={() => setCmp("month")} className={`flex-1 rounded-full px-4 py-2 text-xs font-bold transition disabled:opacity-40 sm:flex-none ${cmp === "month" ? "bg-gold-soft text-black" : "text-neutral-300"}`}>Vs. média do mês{report.month ? ` (${report.month.sessions})` : ""}</button>
            </div>
          )}

          <div>
            <h3 className="mb-2 font-display text-lg font-bold text-white">Principais evoluções</h3>
            <div className="space-y-2">
              <DeltaRow label="Carga média" cur={report.current.loadAvg} base={base?.loadAvg ?? null} unit="kg" />
              <DeltaRow label="Volume total" cur={report.current.volume} base={base?.volume ?? null} unit="kg" digits={0} />
              <DeltaRow label="Repetições" cur={report.current.reps} base={base?.reps ?? null} unit="reps" digits={0} />
              <DeltaRow label="HTZ médio (eletroestimulação)" cur={report.current.hrAvg} base={base?.hrAvg ?? null} unit="Hz" digits={0} good={false} showPct={false} />
              <DeltaRow label="Esforço médio" cur={report.current.rpeAvg} base={base?.rpeAvg ?? null} unit="/10" good={false} showPct={false} />
              <DeltaRow label="Duração" cur={report.current.duration} base={base?.duration ?? null} unit="min" digits={0} good={false} showPct={false} />
            </div>
            {!base && <p className="mt-2 text-xs text-neutral-500">Sem treino anterior desta ficha para comparar ainda.</p>}
          </div>

          {report.trend.length > 1 && (
            <div className="rounded-2xl border border-white/10 bg-white/[.025] p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Carga média · últimos treinos da ficha</div>
              <Sparkline points={report.trend} />
            </div>
          )}

          <button type="button" onClick={() => setShowFull(v => !v)} className="btn-outline w-full">{showFull ? "Ocultar relatório completo" : "Ver relatório completo"}</button>
          {showFull && (
            <div className="space-y-2.5" style={{ animation: `jg-in-right .35s ${EASE} both` }}>
              {report.exercises.map((l, i) => (
                <div key={i} className="rounded-2xl border border-white/10 bg-white/[.03] p-3.5">
                  <div className="font-display text-base font-bold text-white">{l.name}</div>
                  {l.planned && (
                    <div className="mt-1.5 rounded-xl bg-black/40 px-3 py-2 text-[11px] text-neutral-400">
                      <span className="font-semibold text-gold-soft">Previsto:</span> {[l.planned.sets != null ? `${l.planned.sets} séries` : null, l.planned.reps, l.planned.load, l.planned.hz ? `HTZ ${l.planned.hz}` : null, l.planned.rest ? `${l.planned.rest}s descanso` : null].filter(Boolean).join(" · ") || "—"}
                    </div>
                  )}
                  <div className="mt-1.5 text-[11px] font-semibold text-gold-soft">Realizado</div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-neutral-300 sm:grid-cols-4">
                    <div>Séries: <b className="text-white">{l.sets ?? "—"}</b></div>
                    <div>Carga: <b className="text-white">{kg(l.loadKg)}</b>{l.prevLoadKg != null && <span className="text-neutral-500"> (antes {kg(l.prevLoadKg)})</span>}</div>
                    <div>{l.isTime ? "Tempo" : "Reps"}: <b className="text-white">{l.reps ?? "—"}{l.isTime && l.reps != null ? "s" : ""}</b>{l.prevReps != null && <span className="text-neutral-500"> (antes {l.prevReps})</span>}</div>
                    <div>HTZ: <b className="text-white">{l.hr ?? "—"}</b></div>
                  </div>
                  {l.notes && <div className="mt-1.5 text-xs italic text-neutral-400">“{l.notes}”</div>}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );

  // ----- rodapé -----
  const lastEx = idx + 1 >= total;
  const footer = stage === "run" && plan ? (
    <div className="flex items-center gap-2 border-t border-gold/15 bg-black/60 px-3 py-3 backdrop-blur sm:px-6" style={{ paddingBottom: "max(.75rem, env(safe-area-inset-bottom))" }}>
      <button type="button" className="btn-ghost" onClick={() => (step === "log" ? goto(total - 1, "show") : slidePrev())} disabled={step === "show" && idx === 0} aria-label="Voltar">
        <ArrowLeft size={16} /> <span className="hidden sm:inline">Voltar</span>
      </button>
      <div className="flex-1 text-center text-[11px] font-semibold text-neutral-500">{step === "show" ? `${idx + 1} / ${total}` : "Registro"}</div>
      {step === "show"
        ? <button type="button" className="btn-gold px-6" onClick={slideNext}>{lastEx ? "Ir para o registro" : "Próximo"} <ArrowRight size={16} /></button>
        : <button type="button" className="btn-gold px-6" onClick={() => void finish(plan, entries)}>Gerar relatório <Check size={16} /></button>}
    </div>
  ) : stage === "summary" && !saving && report ? (
    <div className="border-t border-gold/15 bg-black/60 px-3 py-3 backdrop-blur sm:px-6" style={{ paddingBottom: "max(.75rem, env(safe-area-inset-bottom))" }}>
      <button type="button" className="btn-gold w-full" onClick={finalize}><Check size={16} /> Finalizar</button>
    </div>
  ) : null;

  const inRun = stage === "run" && !!plan;

  return (
    <>
      <section className="relative overflow-hidden rounded-3xl border border-gold/40 p-4 sm:p-5" style={{ background: "radial-gradient(90% 140% at 0% 0%, rgba(214,168,79,.22), transparent 65%), linear-gradient(180deg,#14110b,#0a0a0a)" }}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[.2em] text-gold-soft">Treino guiado</div>
            {suggested ? (
              <>
                <div className="truncate font-display text-xl font-bold text-white sm:text-2xl">{suggested.name}</div>
                <div className="text-xs text-neutral-400">{suggested.items.length} exercícios · ~{suggested.minutes} min{plans.length > 1 ? ` · ${plans.length} fichas ativas` : ""}</div>
              </>
            ) : (
              <>
                <div className="font-display text-xl font-bold text-white">Nenhuma ficha ativa</div>
                <div className="text-xs text-neutral-400">Crie uma ficha para começar o treino guiado.</div>
              </>
            )}
          </div>
          {suggested ? (
            <button type="button" onClick={startFlow} className="btn-gold relative w-full justify-center py-3.5 text-base font-extrabold tracking-wide sm:w-auto sm:px-8" style={{ animation: "jg-ring 2.6s ease-out infinite" }}>
              <Play size={18} className="fill-current" /> COMEÇAR TREINO
            </button>
          ) : (
            <Link href={newPlanHref} className="btn-gold w-full justify-center sm:w-auto"><Plus size={16} /> Criar ficha</Link>
          )}
        </div>
      </section>

      {mounted && confirmOpen && createPortal(
        <div className="fixed inset-0 z-[70] grid place-items-center p-4" role="alertdialog" aria-modal="true" aria-label="Confirmar check-in">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={() => !ckBusy && setConfirmOpen(false)} style={{ animation: "jg-fade .25s ease both" }} />
          <style>{`@keyframes jg-fade{from{opacity:0}to{opacity:1}}@keyframes jg-pop-in{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}`}</style>
          <div className="relative w-full max-w-sm rounded-3xl border border-gold/40 bg-[#0a0908] p-6 text-center shadow-[0_0_60px_rgba(214,168,79,.2)]" style={{ animation: "jg-pop-in .35s cubic-bezier(.22,1,.36,1) both" }}>
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-gold-soft text-black"><Check size={22} /></div>
            <h3 className="mt-3 font-display text-xl font-bold text-white">Fazer check-in?</h3>
            <p className="mt-1 text-sm text-neutral-300">Registrar a presença de <b className="text-white">{studentName.split(" ")[0]}</b> agora e começar o treino.</p>
            {ckError && <p className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{ckError}</p>}
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" className="btn-gold justify-center" disabled={ckBusy} onClick={() => void confirmCheckin()}>{ckBusy ? "Registrando…" : "Sim, fazer check-in e continuar"}</button>
              <button type="button" className="btn-ghost justify-center" disabled={ckBusy} onClick={() => setConfirmOpen(false)}>Cancelar</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {mounted && open && createPortal(
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Começar treino">
          <style>{`
            @keyframes jg-in-right{from{opacity:0;transform:translateX(34px)}to{opacity:1;transform:none}}
            @keyframes jg-in-left{from{opacity:0;transform:translateX(-34px)}to{opacity:1;transform:none}}
            @keyframes jg-pop{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:none}}
            @keyframes jg-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
            @keyframes jg-ring{0%{box-shadow:0 0 0 0 rgba(214,168,79,.55)}70%,100%{box-shadow:0 0 0 16px rgba(214,168,79,0)}}
            @keyframes jg-pulse{0%,100%{opacity:.2}45%,60%{opacity:1}}
            @keyframes jg-pulse-sec{0%,100%{opacity:.15}45%,60%{opacity:.7}}
            @keyframes jg-dash{to{stroke-dashoffset:-40}}
            @keyframes jg-phase-a{0%,8%{opacity:0}18%,52%{opacity:1}62%,100%{opacity:0}}
            @keyframes jg-phase-b{0%,56%{opacity:0}66%,92%{opacity:1}100%{opacity:0}}
            .jg-demo-pulse{animation:jg-pulse 4s ease-in-out infinite}
            .jg-demo-pulse-sec{animation:jg-pulse-sec 4s ease-in-out infinite}
            .jg-demo-dash{animation:jg-dash 1.6s linear infinite}
            .jg-demo-phase-a{animation:jg-phase-a 4s ease-in-out infinite}
            .jg-demo-phase-b{animation:jg-phase-b 4s ease-in-out infinite}
            @media (prefers-reduced-motion: reduce){.jg-demo-pulse,.jg-demo-pulse-sec,.jg-demo-dash,.jg-demo-phase-a,.jg-demo-phase-b{animation:none}.jg-demo-pulse,.jg-demo-pulse-sec{opacity:.9}.jg-demo-phase-b{opacity:0}.jg-demo-phase-a{opacity:1}}
          `}</style>
          <div onClick={closeSheet} className="absolute inset-0 bg-black/55 backdrop-blur-md" style={{ opacity: shown ? 1 : 0, transition: "opacity .4s ease" }} />
          <div className="absolute inset-x-0 bottom-0 top-3 mx-auto flex max-w-[980px] flex-col overflow-hidden rounded-t-[28px] border border-gold/40 bg-[#0a0908] shadow-[0_-10px_80px_rgba(214,168,79,.18)] sm:top-6 sm:bottom-6 sm:rounded-[28px]"
            style={{ transform: shown ? "translateY(0) scale(1)" : "translateY(7%) scale(.97)", opacity: shown ? 1 : 0, transition: `transform .42s ${EASE}, opacity .3s ease` }}>
            <div className="border-b border-gold/15 px-3 pb-2 pt-3 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-semibold uppercase tracking-[.18em] text-gold-soft">{studentName}</div>
                  <div className="truncate font-display text-base font-bold text-white">{plan ? plan.name : "Começar treino"}</div>
                </div>
                {stepper}
                <div className="flex flex-1 justify-end"><button type="button" onClick={closeSheet} aria-label="Fechar" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-neutral-200 transition hover:border-gold/60 hover:text-gold-light"><X size={18} /></button></div>
              </div>
              {inRun && <div className="mt-2">{dots}</div>}
            </div>
            <div ref={bodyRef} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="min-h-0 flex-1 overflow-y-auto overscroll-contain" style={{ touchAction: "pan-y" }}>
              {stage === "pick" && pickView}
              {inRun && (step === "show" ? showView : registerView)}
              {stage === "summary" && summaryView}
            </div>
            {footer}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
