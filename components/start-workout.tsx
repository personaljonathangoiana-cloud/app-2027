"use client";
import Link from "next/link";
import { isCardio } from "@/lib/cardio";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Activity, ArrowLeft, ArrowRight, Check, ChevronRight, Clock, Dumbbell, Heart, Info, Pause, Play, Plus, Repeat, SkipForward, Timer, TrendingDown, TrendingUp, Trophy, X } from "lucide-react";
import ExerciseDemo from "@/components/exercise-demo";
import WorkoutReportView from "@/components/workout-report-view";
import WorkoutFinishIntro from "@/components/workout-finish-intro";
import { Player as RetroPlayer } from "@/components/retrospective";
import type { RetroData } from "@/lib/retrospective";
import SetLog from "@/components/set-log";
import { aggregateRows, effectiveRows, rowsToDetail, type SetRow } from "@/lib/set-log";
import { checkInStudent, saveTrainerWorkout } from "@/app/admin/alunos/[id]/treino-actions";
import { saveRemoteWorkout } from "@/app/aluno/remote-actions";
import type { Report } from "@/lib/workout-report";
import { CONTRACTION_OPTIONS } from "@/lib/contraction";
import type { SheetExercise, SheetPlan } from "@/lib/start-workout-data";

type Entry = { sets: string; load: string; reps: string; hr: string; on: string; off: string; iso: string; speed: string; rpe: string; notes: string; done: boolean; skipped: boolean; contraction?: string; series?: SetRow[] };
type Stage = "pick" | "run" | "summary";
type Draft = { planId: string; idx: number; step: "show" | "ready" | "log"; startedAt: number; entries: Record<string, Entry>; savedAt: number; checkinId?: string | null };

const SPEEDS = ["Lenta", "Controlada", "Moderada", "Rápida", "Explosiva"];
const MUSCLE: Record<string, string> = {
  peitoral: "Peitoral", deltoides: "Deltoides", biceps: "Bíceps", triceps: "Tríceps", antebracos: "Antebraços", trapezio: "Trapézio", dorsais: "Dorsais",
  lombar: "Lombar", abdomen: "Abdômen", obliquos: "Oblíquos", gluteos: "Glúteos", abdutores: "Abdutores", quadriceps: "Quadríceps",
  posteriores: "Posteriores de coxa", adutores: "Adutores", panturrilhas: "Panturrilhas"
};
const PHRASES = [
  "Hoje é dia de superar quem você foi ontem.",
  "Disciplina vence motivação. Vamos?",
  "Cada repetição te aproxima do seu objetivo.",
  "Foco, respiração e execução. O resto vem.",
  "Treino feito é compromisso cumprido.",
  "Seu corpo aguenta. Convença a sua mente.",
  "Resultado é consequência de treino bem feito.",
  "Pequenos esforços diários constroem grandes transformações.",
  "Não é sobre perfeição, é sobre progresso.",
  "Faça hoje o que o seu eu do futuro vai agradecer.",
  "Capricho na execução, respeito ao seu limite.",
  "O resultado vem para quem não desiste.",
  "Mais uma série, mais um passo.",
  "Energia lá em cima: vamos treinar!",
  "Você já venceu ao chegar aqui. Agora é com você."
];
const DRAFT_TTL = 8 * 3600 * 1000;
const EASE = "cubic-bezier(.22,1,.36,1)";
const AUTO_MS = 4000; // cada exercício fica 4 segundos na tela e passa sozinho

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

/** Uma linha por série prevista; começa com o que foi feito na última vez (ou o previsto na ficha). */
function buildSeries(ex: SheetExercise, e: Pick<Entry, "load" | "reps" | "hr" | "on" | "off" | "iso">): SetRow[] {
  const n = Math.max(1, toNum(((e as Entry).sets) ?? "") ?? ex.sets ?? 3);
  return Array.from({ length: Math.min(n, 50) }, (_, i) => {
    const ls = ex.last?.series?.[i];
    return {
      load: ls?.load != null ? String(ls.load).replace(".", ",") : e.load,
      reps: ex.isTime ? e.reps : ls?.reps != null ? String(ls.reps) : e.reps,
      hr: e.hr, on: e.on, off: e.off, iso: e.iso, done: false
    };
  });
}

function defaults(ex: SheetExercise): Entry {
  return {
    sets: String(ex.sets || 3),
    load: ex.last?.loadKg != null ? String(ex.last.loadKg).replace(".", ",") : firstDec(ex.load),
    reps: ex.isTime ? firstInt(ex.reps) : (ex.last?.reps != null ? String(ex.last.reps) : firstInt(ex.reps)),
    hr: firstInt(ex.hz), on: ex.onSec != null ? String(ex.onSec) : "", off: ex.offSec != null ? String(ex.offSec) : "", iso: ex.isoSec != null ? String(ex.isoSec) : "", speed: "", rpe: "", notes: "", done: false, skipped: false,
    contraction: ex.contraction || (ex.isTime ? "iso" : "conc_exc")
  };
}

function Tile({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-gold/20 bg-gradient-to-b from-white/[.05] to-white/[.015] p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-soft/90">{icon}{label}</div>
      <div className="mt-1 font-display text-xl font-bold leading-tight text-white md:text-3xl">{value}</div>
      {sub && <div className="text-[11px] text-neutral-400">{sub}</div>}
    </div>
  );
}

export default function StartWorkout({ studentId, studentName, plans, todayCheckin, newPlanHref, viewOnly = false, remote = false, trigger }: { studentId: string; studentName: string; plans: SheetPlan[]; todayCheckin: { id: string; at: string } | null; newPlanHref: string; /** só mostra os exercícios (sem check-in, registro nem relatório) — usado na biblioteca de treinos */ viewOnly?: boolean; /** treino à distância: o aluno faz pelo próprio celular (sem check-in; salva como treino do aluno) */ remote?: boolean; /** no modo viewOnly, o botão que abre o treino */ trigger?: (open: () => void) => React.ReactNode }) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [stage, setStage] = useState<Stage>("pick");
  const [planId, setPlanId] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);
  const [step, setStep] = useState<"show" | "ready" | "log">("show");
  const [dir, setDir] = useState<1 | -1>(1);
  const [leaving, setLeaving] = useState<1 | -1 | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [openEx, setOpenEx] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [report, setReport] = useState<Report | null>(null);
  const [saving, setSaving] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [retro, setRetro] = useState<RetroData | null>(null);
  const [retroDone, setRetroDone] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [rest, setRest] = useState<number | null>(null);
  const [checkinId, setCheckinId] = useState<string | null>(todayCheckin?.id ?? null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [ckBusy, setCkBusy] = useState(false);
  const [ckError, setCkError] = useState<string | null>(null);
  const [trial, setTrial] = useState(false);
  const [extraMode, setExtraMode] = useState(false);
  const [auto, setAuto] = useState(true);
  const [videoHold, setVideoHold] = useState(false); // aluno tocou no vídeo: espera ele terminar para seguir
  const autoLeft = useRef(AUTO_MS);
  const autoT0 = useRef(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const draftKey = `${remote ? "jg-remote-draft" : "jg-trainer-draft"}-${studentId}`;

  const plan = useMemo(() => plans.find(p => p.id === planId) || null, [plans, planId]);
  const ex = plan?.items[idx] || null;
  const suggested = plans.find(p => p.suggested) || plans[0] || null;

  useEffect(() => { setMounted(true); }, []);

  const loadDraft = useCallback((): Draft | null => {
    if (viewOnly) return null;
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) return null;
      const d = JSON.parse(raw) as Draft;
      if (!d || Date.now() - d.savedAt > DRAFT_TTL || !plans.some(p => p.id === d.planId)) { window.localStorage.removeItem(draftKey); return null; }
      return d;
    } catch { return null; }
  }, [draftKey, plans, viewOnly]);
  const clearDraft = useCallback(() => { try { window.localStorage.removeItem(draftKey); } catch { /* sem armazenamento */ } setDraft(null); }, [draftKey]);

  // salva o rascunho a cada mudança durante o treino
  useEffect(() => {
    if (viewOnly || stage !== "run" || !planId) return;
    try { window.localStorage.setItem(draftKey, JSON.stringify({ planId, idx, step, startedAt, entries, savedAt: Date.now(), checkinId } satisfies Draft)); } catch { /* sem armazenamento */ }
  }, [stage, planId, idx, step, startedAt, entries, draftKey, checkinId, viewOnly]);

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
  // modo "só ver": abre direto no primeiro exercício, sem check-in nem registro
  const viewStart = () => {
    if (!plans[0]) return;
    begin(plans[0]); setOpen(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
  };
  // clicar em COMEÇAR TREINO: se ainda não houve check-in hoje, pergunta antes
  const startFlow = () => {
    setCkError(null);
    if (stage === "run") { openSheet(); return; }              // treino em andamento: só retoma
    if (stage === "summary") { setReport(null); setStage("pick"); } // treino anterior já concluído: começa outro
    if (remote) { openSheet(); return; } // à distância: sem check-in, abre direto (openSheet já retoma o rascunho)
    if (checkinId) {
      if (stage !== "summary" && loadDraft()) { openSheet(); return; } // rascunho de hoje: retoma
      setExtraMode(true); setTrial(false); setConfirmOpen(true);       // já houve check-in hoje: pergunta se é outra aula
    } else { void autoCheckin(); } // primeiro check-in do dia: registra direto, sem perguntar
  };
  const autoCheckin = async () => {
    if (ckBusy) return;
    setCkBusy(true); setExtraMode(false); setTrial(false);
    openSheet(); // interface otimista: a ficha abre na hora; se o registro falhar, ela fecha e o motivo aparece
    const res = await checkInStudent(studentId, false, false).catch(() => null);
    setCkBusy(false);
    if (!res || !res.ok) {
      closeSheet(); clearDraft(); setPlanId(null); setStage("pick");
      setCkError(res && !res.ok ? res.error : "Não foi possível registrar o check-in agora. Tente novamente."); setConfirmOpen(true); return;
    }
    setCheckinId(res.id);
  };
  const confirmCheckin = async () => {
    setCkBusy(true); setCkError(null);
    const res = await checkInStudent(studentId, trial, extraMode).catch(() => null);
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
  useEffect(() => () => { if (leaveTimer.current) clearTimeout(leaveTimer.current); }, []);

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
  // Transição "sai e entra": o exercício atual sai (0,22 s) e o próximo entra do lado oposto
  const goto = (i: number, s: "show" | "ready" | "log") => {
    if (leaving !== null) return;
    const d: 1 | -1 = i > idx || (i === idx && s !== "show") ? 1 : -1;
    const apply = () => { setDir(d); setIdx(i); setStep(s); setRest(null); setLeaving(null); };
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { apply(); return; }
    setDir(d); setLeaving(d);
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(apply, 210);
  };

  async function finish(p: SheetPlan, ents: Record<string, Entry>) {
    setStage("summary"); setSaving(true); setError(null);
    const items = p.items.filter(i => !(ents[i.itemId]?.skipped)).map(i => {
      const e = ents[i.itemId] || defaults(i);
      const rows: SetRow[] = e.series && e.series.length ? e.series : buildSeries(i, e);
      const agg = aggregateRows(rows), first = effectiveRows(rows)[0];
      return {
        planItemId: i.itemId, exerciseId: i.exerciseId, name: i.name, setsPlanned: i.sets,
        sets: agg.sets, loadKg: agg.loadKg, reps: agg.reps, isTime: i.isTime, contraction: e.contraction || (i.isTime ? "iso" : "conc_exc"),
        onSec: toNum(first?.on ?? ""), offSec: toNum(first?.off ?? ""), isoSec: toNum(first?.iso ?? ""), hr: toNum(first?.hr ?? ""), speed: e.speed || null, rpe: toNum(e.rpe), notes: e.notes.trim() || null,
        series: rowsToDetail(rows)
      };
    });
    if (items.length === 0) { setSaving(false); setError("Todos os exercícios estão marcados como não realizados. Volte e ajuste a lista."); return; }
    const payload = { planId: p.planId, workoutNo: p.workoutNo, startedAt, notes: null, checkinId: remote ? null : checkinId, items };
    const res = await (remote ? saveRemoteWorkout(payload) : saveTrainerWorkout(studentId, payload)).catch(() => null);
    setSaving(false);
    if (!res) { setError("Não foi possível salvar agora. Seus dados continuam guardados — tente novamente."); return; }
    if (!res.ok) { setError(res.error); return; }
    setIntroDone(false); setRetro(res.retro ?? null); setRetroDone(!res.retro); setReport(res.report);
    clearDraft();
  }

  // o último exercício leva, ao deslizar, à tela final "INICIAR TREINO" (9/9); o botão "Ir para o registro" vai direto ao registro
  function slideNext() { if (step === "ready") return; if (idx + 1 >= total) goto(idx, "ready"); else goto(idx + 1, "show"); }
  function slidePrev() { if (step === "ready") goto(idx, "show"); else if (idx > 0) goto(idx - 1, "show"); }
  const toggleSkip = (itemId: string, e: Entry) => setEntries(prev => ({ ...prev, [itemId]: { ...e, skipped: !e.skipped } }));
  const setField = (itemId: string, e: Entry, p: Partial<Entry>) => setEntries(prev => ({ ...prev, [itemId]: { ...e, ...p } }));
  const onTouchStart = (ev: React.TouchEvent) => { const t = ev.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; };
  const onTouchEnd = (ev: React.TouchEvent) => {
    const st = touch.current; touch.current = null;
    if (!st || stage !== "run" || step === "log") return;
    const t = ev.changedTouches[0]; const dx = t.clientX - st.x, dy = t.clientY - st.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (dx < 0) slideNext(); else slidePrev();
  };
  useEffect(() => {
    if (!open || stage !== "run" || step === "log") return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.("input,textarea")) return;
      if (e.key === "ArrowRight") slideNext(); else if (e.key === "ArrowLeft") slidePrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stage, step, idx, total]);

  // avanço automático: cada exercício fica AUTO_MS na tela e passa sozinho (pausar guarda o tempo que faltava)
  useEffect(() => { if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setAuto(false); }, []);
  useEffect(() => { autoLeft.current = AUTO_MS; setVideoHold(false); }, [idx, step, stage]);
  useEffect(() => {
    if (!open || stage !== "run" || step !== "show" || !auto || videoHold) return;
    autoT0.current = Date.now();
    const id = window.setTimeout(() => slideNext(), autoLeft.current);
    return () => { window.clearTimeout(id); autoLeft.current = Math.max(0, autoLeft.current - (Date.now() - autoT0.current)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stage, step, idx, auto, videoHold]);

  const finalize = () => { clearDraft(); setStage("pick"); setPlanId(null); setReport(null); closeSheet(); router.refresh(); };

  // ----- conteúdo por estágio -----
  const cur = step === "ready" ? total : idx;
  const dots = (
    <div className="flex items-center gap-1">
      {Array.from({ length: total + 1 }).map((_, i) => {
        const isCur = i === cur && step !== "log";
        const st = isCur ? "bg-white/15" : i < cur || step === "log" ? "bg-gold" : "bg-white/15";
        return <button key={i} type="button" onClick={() => (i === total ? goto(total - 1, "ready") : goto(i, "show"))} aria-label={i === total ? "Iniciar treino" : `Exercício ${i + 1}`} className="group flex h-6 flex-1 items-center"><span className={`relative h-1.5 w-full overflow-hidden rounded-full transition-all duration-500 ${st} ${isCur ? "shadow-[0_0_10px_rgba(243,212,139,.7)]" : "group-hover:bg-gold/60"}`}>
          {isCur && (step === "show"
            ? <span key={`fill-${idx}`} className="absolute inset-y-0 left-0 rounded-full bg-gold-light" style={{ animation: `jg-fill ${AUTO_MS}ms linear forwards`, animationPlayState: auto && !videoHold ? "running" : "paused" }} />
            : <span className="absolute inset-0 rounded-full bg-gold-light" />)}
        </span></button>;
      })}
    </div>
  );

  const phase = stage === "pick" ? 0 : stage === "run" ? (step === "log" ? 2 : 1) : 3;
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
        <h2 className="font-display text-2xl font-bold text-white">{plans.length > 1 ? "Escolha o treino" : "Treino"}</h2>
        <p className="text-sm text-neutral-400">{remote ? "Seus treinos, na ordem da ficha." : `Treinos de ${studentName.split(" ")[0]}, na ordem da ficha.`} Os dados ficam guardados se você fechar esta tela.</p>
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
                <div className="truncate font-display text-lg font-bold text-white">{p.title}</div>
                {p.title !== p.name && <div className="truncate text-[11px] text-neutral-500">{p.name.slice(0, -(p.title.length + 3))}</div>}
                <div className="text-xs text-neutral-400">{p.items.length} exercícios · ~{p.minutes} min{p.weekday ? ` · ${p.weekday}` : ""}</div>
              </div>
              <ChevronRight className="mt-1 shrink-0 text-gold transition group-hover:translate-x-1" size={20} />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {p.suggested && plans.length > 1 && <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-[11px] font-bold text-black">Próximo da sequência</span>}
              {p.lastDoneAt && <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] text-neutral-300">Último: {fmtShort(p.lastDoneAt)}</span>}
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  const soft = step !== "log"; // exercícios e tela final: transição leve (some e aparece); registro: desliza
  const slide = (leaving !== null
    ? { animation: soft ? ".21s ease-in both jg-soft-out" : `${leaving === 1 ? "jg-out-left" : "jg-out-right"} .21s ease-in both`, pointerEvents: "none" }
    : { animation: soft ? `jg-soft-in .5s ${EASE} both` : `${dir === 1 ? "jg-in-right" : "jg-in-left"} .34s ${EASE} both` }) as CSSProperties;

  const hasText = !!(ex && (ex.instructions || ex.description || plan?.notes));
  const showView = plan && ex && (
    <div key={`show-${idx}`} className="flex flex-col gap-3 p-4 sm:p-6 md:h-full md:p-4 lg:p-5" style={slide}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-gold-soft">Exercício {idx + 1} de {total}</div>
          <h2 className="font-display text-2xl font-bold leading-tight text-white sm:text-3xl">{ex.name}</h2>
          {(ex.equipment || ex.category) && <div className="mt-0.5 text-xs text-neutral-400">{[ex.category, ex.equipment].filter(Boolean).join(" · ")}</div>}
        </div>
        <div className="grid w-full grid-cols-3 gap-2 sm:grid-cols-5 md:flex md:w-auto [&>*]:md:min-w-[10rem]">
          <Tile icon={<Repeat size={13} />} label={isCardio(ex.category) ? "Ciclos" : "Séries"} value={String(ex.sets)} />
          <Tile icon={ex.isTime ? <Timer size={13} /> : <Dumbbell size={13} />} label={ex.isTime ? "Tempo" : "Repetições"} value={ex.reps || "—"} sub={ex.isTime ? (isCardio(ex.category) ? "por ciclo" : "isometria") : undefined} />
          <Tile icon={<Clock size={13} />} label="Descanso" value={ex.rest ? `${ex.rest}s` : "—"} />
          {(ex.load || ex.last?.loadKg != null) && <Tile icon={<Dumbbell size={13} />} label="Carga" value={ex.load || "—"} sub={ex.last?.loadKg != null ? `última vez: ${kg(ex.last.loadKg)}` : undefined} />}
          {ex.hz && <Tile icon={<Activity size={13} />} label="HTZ" value={ex.hz} />}
        </div>
      </div>
      <div className="md:relative md:min-h-[250px] md:flex-1">
        <div className="md:absolute md:inset-0">
        <ExerciseDemo fill onVideoHold={h => { setVideoHold(h); if (!h) autoLeft.current = Math.max(autoLeft.current, 1500); }} primary={ex.primary} secondary={ex.secondary} stabilizer={ex.stabilizer} isTime={ex.isTime} videoUrl={ex.videoUrl} externalUrl={ex.externalUrl} />
        </div>
      </div>
      <div className={`grid gap-3 ${hasText ? "md:grid-cols-[.7fr_1.4fr]" : ""}`}>
        {hasText && (
          <div className="space-y-3">
            {(ex.instructions || ex.description) && (
              <div className="rounded-2xl border border-gold/20 bg-gold/[.05] p-3.5">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold-light"><Info size={13} /> Orientações</div>
                {ex.instructions && <p className="whitespace-pre-line text-sm leading-relaxed text-neutral-100">{ex.instructions}</p>}
                {ex.description && <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-neutral-400">{ex.description}</p>}
              </div>
            )}
            {plan.notes && (
              <div className="rounded-2xl border border-white/10 bg-white/[.03] p-3.5">
                <div className="mb-1 text-xs font-bold uppercase tracking-wider text-neutral-300">Observações da ficha</div>
                <p className="whitespace-pre-line text-sm leading-relaxed text-neutral-200">{plan.notes}</p>
              </div>
            )}
          </div>
        )}
        <div className="flex flex-wrap content-start justify-between gap-x-6 gap-y-3 rounded-2xl border border-white/10 bg-white/[.025] p-3.5">
          {roleChips(ex.primary, "border-[#FF4A1C]/60 bg-[#FF4A1C]/15 text-[#FFB59F]", "Principais")}
          {roleChips(ex.secondary, "border-[#E0735A]/60 bg-[#E0735A]/15 text-[#F5C2B6]", "Secundários")}
          {roleChips(ex.stabilizer, "border-[#1E88FF]/60 bg-[#1E88FF]/15 text-[#A9D2FF]", "Estabilizadores")}
          {ex.primary.length + ex.secondary.length + ex.stabilizer.length === 0 && <div className="text-xs text-neutral-500">Nenhum músculo cadastrado neste exercício.</div>}
        </div>
      </div>
    </div>
  );

  const registerView = plan && (
    <div key="register" className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6" style={slide}>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-gold-soft">Registro do treino de hoje</div>
        <h2 className="font-display text-2xl font-bold text-white">Dados reais da execução</h2>
        <p className="text-xs text-neutral-400">Lance série a série: carga, repetições e eletro. Se não marcar nenhuma série, vale o previsto.</p>
      </div>
      {plan.items.map((it, n) => {
        const e0 = entries[it.itemId] || defaults(it);
        const rows: SetRow[] = e0.series && e0.series.length ? e0.series : buildSeries(it, e0);
        const e: Entry = { ...e0, series: rows };
        const cont = e.contraction || (it.isTime ? "iso" : "conc_exc");
        const iso = cont === "iso";
        const base = defaults(it);
        const open = openEx === n && !e.skipped;
        const doneN = rows.filter(r => r.done).length;
        const allDone = rows.length > 0 && doneN === rows.length;
        const loads = rows.map(r => r.load.trim()).filter(Boolean);
        const evalRows = doneN ? rows.filter(r => r.done) : rows;
        const l0 = toNum(evalRows[0]?.load ?? ""), l1 = toNum(evalRows[evalRows.length - 1]?.load ?? "");
        const delta = l0 && l1 !== null && l0 > 0 ? Math.round(((l1 - l0) / l0) * 100) : null;
        const prevLine = [`${it.sets} ${isCardio(it.category) ? "ciclos" : "séries"}`, it.reps ? (it.isTime ? `${it.reps}` : `${it.reps} reps`) : null, it.load, it.hz ? `HTZ ${it.hz}` : null, it.onSec != null || it.offSec != null ? `ON/OFF ${it.onSec ?? "—"}s/${it.offSec ?? "—"}s` : null, it.isoSec != null ? `Isometria ${it.isoSec}s` : null, it.rest ? `${it.rest}s descanso` : null].filter(Boolean).join(" · ");
        const lastLine = it.last ? `Última vez (${fmtShort(it.last.date)}): ${it.last.series ? it.last.series.map(x => (x.load != null ? `${x.load}` : "—")).join(" · ") + " kg" : [it.last.sets ? `${it.last.sets} séries` : null, it.last.loadKg != null ? kg(it.last.loadKg) : null, it.last.reps != null ? (it.isTime ? `${it.last.reps}s` : `${it.last.reps} reps`) : null].filter(Boolean).join(" · ")}` : null;
        return (
          <div key={it.itemId} className={`overflow-hidden rounded-2xl border transition ${open ? "border-gold-light bg-gradient-to-b from-[#1b150a] to-[#0f0f0f] shadow-[0_0_26px_rgba(214,168,79,.14)]" : "border-gold/20 bg-white/[.025]"} ${e.skipped ? "opacity-50" : ""}`}>
            <div className="flex items-center gap-3 p-3.5">
              <button type="button" onClick={() => setOpenEx(open ? -1 : n)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border text-sm font-extrabold ${allDone && !e.skipped ? "border-gold-light bg-gold-light text-black" : "border-gold/40 text-gold-light"}`}>{allDone && !e.skipped ? <Check size={16} /> : n + 1}</span>
                <span className="min-w-0">
                  <span className="block truncate font-display text-base font-bold leading-tight text-white">{it.name}</span>
                  <span className="block truncate text-[11px] text-neutral-400">{doneN}/{rows.length} séries{loads.length ? ` · ${loads.join(" → ")} kg` : ""}</span>
                </span>
                {!e.skipped && <span className={`ml-auto shrink-0 text-xs font-extrabold ${delta !== null && delta > 0 ? "text-emerald-300" : "text-neutral-500"}`}>{delta !== null && delta > 0 ? `▲ +${delta}%` : doneN ? "carga igual" : "pendente"}</span>}
              </button>
              <button type="button" aria-pressed={e.skipped} onClick={() => toggleSkip(it.itemId, e)} className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${e.skipped ? "border-rose-400/60 bg-rose-500/15 text-rose-200" : "border-white/15 text-neutral-300 hover:border-gold/50"}`}>{e.skipped ? "Não realizado" : "Realizado"}</button>
            </div>
            {open && (
              <div className="space-y-3 px-3.5 pb-4">
                <SetLog rows={rows} onRows={r => setField(it.itemId, e, { series: r })} base={{ hr: base.hr, on: base.on, off: base.off, iso: base.iso }} timeMode={iso || it.isTime}
                  prevLine={prevLine} lastLine={lastLine} last={it.last ? { loadKg: it.last.loadKg, series: it.last.series } : null}
                  onAllDone={() => setOpenEx(n + 1 < plan.items.length ? n + 1 : -1)} />
                <label className="block"><span className="label">Contração realizada</span>
                  <select className="input" value={cont} onChange={ev => setField(it.itemId, e, { contraction: ev.target.value })} aria-label={`Contração de ${it.name}`}>
                    {CONTRACTION_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select></label>
                <input className="input" maxLength={500} placeholder="Observações (opcional)" aria-label={`Observações de ${it.name}`} value={e.notes} onChange={ev => setField(it.itemId, e, { notes: ev.target.value })} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  // ----- resumo -----
  const summaryView = (
    <div>
      {saving && (
        <div className="grid place-items-center gap-3 py-24 text-center">
          <div className="h-12 w-12 animate-spin rounded-full border-2 border-gold/25 border-t-gold-light" />
          <div className="font-display text-lg font-bold text-white">Gerando o relatório…</div>
          <div className="text-xs text-neutral-400">Comparando com o treino anterior</div>
        </div>
      )}
      {!saving && error && (
        <div className="mx-auto max-w-3xl p-4 sm:p-6">
          <div className="space-y-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-5 text-center">
            <div className="text-sm text-rose-200">{error}</div>
            <div className="flex flex-wrap justify-center gap-2">
              {plan && <button type="button" className="btn-gold btn-sm" onClick={() => void finish(plan, entries)}>Tentar novamente</button>}
              <button type="button" className="btn-outline btn-sm" onClick={() => { setStage("run"); goto(Math.max(0, total - 1), "log"); }}>Voltar ao registro</button>
            </div>
          </div>
        </div>
      )}
      {!saving && !error && report && !introDone && <WorkoutFinishIntro report={report} onDone={() => setIntroDone(true)} />}
      {!saving && !error && report && introDone && !retroDone && retro && <RetroPlayer d={retro} onClose={() => setRetroDone(true)} />}
      {!saving && !error && report && introDone && retroDone && <WorkoutReportView report={report} plan={plan} onHome={finalize} />}
    </div>
  );

  const readyView = plan && (
    <div key="ready" className="relative grid min-h-[58dvh] place-items-center overflow-hidden px-6 py-10 text-center" style={slide}>
      <div className="pointer-events-none absolute inset-0 jg-ready-glow" style={{ background: "radial-gradient(55% 45% at 50% 38%, rgba(214,168,79,.28), transparent 70%)" }} />
      <div className="relative flex flex-col items-center">
        <div className="jg-ready-logo">
          <img src="/jg-logo.png" alt="JG Performance" width={200} height={157} style={{ width: 200, height: "auto" }} />
        </div>
        <p className="jg-ready-text mt-7 max-w-md font-display text-xl font-bold leading-snug text-white sm:text-2xl">“{PHRASES[Math.abs(startedAt) % PHRASES.length]}”</p>
        <button type="button" onClick={() => (viewOnly ? closeSheet() : goto(idx, "log"))} className="btn-gold jg-ready-btn mt-8 justify-center px-10 py-4 text-lg font-extrabold tracking-wider" style={{ animation: "jg-ring 2.6s ease-out infinite" }}>
          <Play size={20} className="fill-current" /> {viewOnly ? "CONCLUIR" : "INICIAR TREINO"}
        </button>
      </div>
    </div>
  );

  // ----- rodapé -----
  const footer = stage === "run" && plan ? (
    <div className="flex items-center gap-2 border-t border-gold/15 bg-black/60 px-3 py-3 backdrop-blur sm:px-6" style={{ paddingBottom: "max(.75rem, env(safe-area-inset-bottom))" }}>
      <button type="button" className="btn-ghost" onClick={() => (step === "log" ? goto(total - 1, "show") : slidePrev())} disabled={step === "show" && idx === 0} aria-label="Voltar">
        <ArrowLeft size={16} /> <span className="hidden sm:inline">Voltar</span>
      </button>
      <div className="flex flex-1 items-center justify-center gap-2 text-[11px] font-semibold text-neutral-500">
        {step === "show" && <button type="button" onClick={() => setAuto(a => !a)} aria-pressed={!auto} aria-label={auto ? "Pausar a apresentação automática" : "Continuar a apresentação automática"} className="tap relative grid h-10 w-10 place-items-center rounded-full border border-gold/40 text-gold-light transition hover:bg-gold/10 active:scale-95">{auto ? <Pause size={16} /> : <Play size={16} className="fill-current" />}</button>}
        <span>{step === "log" ? "Registro" : `${step === "ready" ? total + 1 : idx + 1} / ${total + 1}`}</span>
      </div>
      {step === "show"
        ? <button type="button" className="btn-gold px-6" onClick={slideNext}>Próximo <ArrowRight size={16} /></button>
        : step === "log"
          ? <button type="button" className="btn-gold px-6" onClick={() => void finish(plan, entries)}>Terminar treino <Check size={16} /></button>
          : <span className="w-10" aria-hidden />}
    </div>
  ) : null;

  const inRun = stage === "run" && !!plan;

  return (
    <>
      {viewOnly ? trigger?.(viewStart) : <section className="relative overflow-hidden rounded-3xl border border-gold/40 p-4 sm:p-5" style={{ background: "radial-gradient(90% 140% at 0% 0%, rgba(214,168,79,.22), transparent 65%), linear-gradient(180deg,#14110b,#0a0a0a)" }}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[.2em] text-gold-soft">{remote ? "Treino à distância" : "Treino guiado"}</div>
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
      </section>}

      {mounted && confirmOpen && createPortal(
        <div className="fixed inset-0 z-[70] grid place-items-center p-4" role="alertdialog" aria-modal="true" aria-label="Confirmar check-in">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={() => !ckBusy && setConfirmOpen(false)} style={{ animation: "jg-fade .25s ease both" }} />
          <style>{`@keyframes jg-fade{from{opacity:0}to{opacity:1}}@keyframes jg-pop-in{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}`}</style>
          <div className="relative w-full max-w-sm rounded-3xl border border-gold/40 bg-[#0a0908] p-6 text-center shadow-[0_0_60px_rgba(214,168,79,.2)]" style={{ animation: "jg-pop-in .35s cubic-bezier(.22,1,.36,1) both" }}>
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-gold-soft text-black"><Check size={22} /></div>
            <h3 className="mt-3 font-display text-xl font-bold text-white">{extraMode ? "Contar outra aula hoje?" : "Fazer check-in?"}</h3>
            <p className="mt-1 text-sm text-neutral-300">{extraMode
              ? <>Já existe um check-in de <b className="text-white">{studentName.split(" ")[0]}</b> hoje{todayCheckin ? ` às ${new Date(todayCheckin.at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}` : ""}. Este treino é uma segunda aula? Contar mais um check-in desconta mais 1 aula do pacote.</>
              : <>Registrar a presença de <b className="text-white">{studentName.split(" ")[0]}</b> agora e começar o treino.</>}</p>
            <label className="mt-4 flex items-center justify-center gap-2 text-xs text-neutral-300"><input type="checkbox" checked={trial} onChange={e => setTrial(e.target.checked)} className="h-4 w-4 accent-[#D6A84F]" /> Aula experimental (não desconta do pacote)</label>
            {ckError && <p className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{ckError}</p>}
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" className="btn-gold justify-center" disabled={ckBusy} onClick={() => void confirmCheckin()}>{ckBusy ? "Registrando…" : extraMode ? "Sim, contar mais um check-in" : "Sim, fazer check-in e continuar"}</button>
              {extraMode && <button type="button" className="btn-outline justify-center" disabled={ckBusy} onClick={() => { setConfirmOpen(false); openSheet(); }}>Não, continuar sem contar</button>}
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
            @keyframes jg-out-left{from{opacity:1;transform:none}to{opacity:0;transform:translateX(-40px)}}
            @keyframes jg-out-right{from{opacity:1;transform:none}to{opacity:0;transform:translateX(40px)}}
            @keyframes jg-soft-in{from{opacity:0;transform:translateY(12px) scale(.985)}to{opacity:1;transform:none}}
            @keyframes jg-soft-out{from{opacity:1;transform:none}to{opacity:0;transform:translateY(-8px) scale(.99)}}
            @keyframes jg-fill{from{width:0}to{width:100%}}
            @media (prefers-reduced-motion: reduce){@keyframes jg-soft-in{from{opacity:0}to{opacity:1}}@keyframes jg-soft-out{from{opacity:1}to{opacity:0}}}
            @keyframes jg-pop{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:none}}
            @keyframes jg-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
            @keyframes jg-ring{0%{box-shadow:0 0 0 0 rgba(214,168,79,.55)}70%,100%{box-shadow:0 0 0 16px rgba(214,168,79,0)}}
            @keyframes jg-pulse{0%,100%{opacity:.2}45%,60%{opacity:1}}
            @keyframes jg-pulse-sec{0%,100%{opacity:.15}45%,60%{opacity:.7}}
            @keyframes jg-dash{to{stroke-dashoffset:-40}}
            @keyframes jg-phase-a{0%,8%{opacity:0}18%,52%{opacity:1}62%,100%{opacity:0}}
            @keyframes jg-phase-b{0%,56%{opacity:0}66%,92%{opacity:1}100%{opacity:0}}
            @keyframes jg-logo-in{from{opacity:0;transform:scale(.7) translateY(10px)}to{opacity:1;transform:none}}
            @keyframes jg-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
            @keyframes jg-glow{0%,100%{opacity:.55}50%{opacity:1}}
            @keyframes jg-fade-up{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
            .jg-ready-logo{animation:jg-logo-in .8s ${EASE} both, jg-float 4.2s ease-in-out .8s infinite;filter:drop-shadow(0 0 22px rgba(214,168,79,.55))}
            .jg-ready-glow{animation:jg-glow 3.6s ease-in-out infinite}
            .jg-ready-text{animation:jg-fade-up .7s ease .35s both}
            .jg-ready-btn{animation-delay:0s}
            @media (prefers-reduced-motion: reduce){.jg-ready-logo,.jg-ready-glow,.jg-ready-text{animation:none}}
            .jg-demo-pulse{animation:jg-pulse 4s ease-in-out infinite}
            .jg-demo-pulse-sec{animation:jg-pulse-sec 4s ease-in-out infinite}
            .jg-demo-dash{animation:jg-dash 1.6s linear infinite}
            .jg-demo-phase-a{animation:jg-phase-a 4s ease-in-out infinite}
            .jg-demo-phase-b{animation:jg-phase-b 4s ease-in-out infinite}
            @media (prefers-reduced-motion: reduce){.jg-demo-pulse,.jg-demo-pulse-sec,.jg-demo-dash,.jg-demo-phase-a,.jg-demo-phase-b{animation:none}.jg-demo-pulse,.jg-demo-pulse-sec{opacity:.9}.jg-demo-phase-b{opacity:0}.jg-demo-phase-a{opacity:1}}
          `}</style>
          <div onClick={closeSheet} className="absolute inset-0 bg-black/55 backdrop-blur-md" style={{ opacity: shown ? 1 : 0, transition: "opacity .4s ease" }} />
          <div className="absolute inset-x-0 bottom-0 top-[calc(env(safe-area-inset-top)+0.75rem)] mx-auto flex max-w-[980px] flex-col overflow-hidden rounded-t-[28px] border border-gold/40 bg-[#0a0908] shadow-[0_-10px_80px_rgba(214,168,79,.18)] sm:top-6 sm:bottom-6 sm:rounded-[28px]"
            style={{ transform: shown ? "translateY(0) scale(1)" : "translateY(7%) scale(.97)", opacity: shown ? 1 : 0, transition: `transform .42s ${EASE}, opacity .3s ease` }}>
            <div className="border-b border-gold/15 px-3 pb-2 pt-3 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-semibold uppercase tracking-[.18em] text-gold-soft">{studentName}</div>
                  <div className="truncate font-display text-base font-bold text-white">{plan && stage !== "pick" ? plan.title : "Começar treino"}</div>
                  {!viewOnly && plans.length > 1 && stage === "run" && step === "show" && !Object.keys(entries).length && <button type="button" onClick={() => { clearDraft(); setPlanId(null); setStage("pick"); }} className="mt-0.5 text-xs font-semibold text-gold-light underline underline-offset-2">Trocar treino</button>}
                </div>
                {viewOnly ? <div className="flex-1" /> : stepper}
                <div className="flex flex-1 justify-end"><button type="button" onClick={closeSheet} aria-label="Fechar" className="tap relative grid h-10 w-10 place-items-center rounded-full border border-white/15 text-neutral-200 transition hover:border-gold/60 hover:text-gold-light"><X size={18} /></button></div>
              </div>
              {inRun && <div className="mt-2">{dots}</div>}
            </div>
            <div ref={bodyRef} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="min-h-0 flex-1 overflow-y-auto overscroll-contain" style={{ touchAction: "pan-y" }}>
              {stage === "pick" && pickView}
              {inRun && (step === "show" ? showView : step === "ready" ? readyView : registerView)}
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
