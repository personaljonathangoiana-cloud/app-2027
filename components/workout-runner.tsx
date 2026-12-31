"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cardioDescription } from "@/lib/cardio";
import { useFormStatus } from "react-dom";
import { Check, ChevronDown, Clock, ExternalLink, Pause, Play, SkipForward, Timer, Trophy, X } from "lucide-react";
import MuscleMap from "@/components/muscle-map";

export type RunnerItem = {
  id: string; exerciseId: string; name: string; description: string | null; equipment: string | null;
  cardio?: boolean; extra?: string; vars?: { label: string; value: string }[]; sets: number; reps: string | null; load: string | null; rest: number | null; instructions: string | null;
  videoUrl: string | null; externalUrl: string | null; primary: string[]; secondary: string[]; stabilizer: string[]; lastLoad: string | null;
};
type Saved = { start: number; done: Record<string, number[]>; loads: Record<string, string> };

function youtubeEmbed(url: string | null) {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0&playsinline=1` : null;
}
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.value = 0.15;
    o.start(); o.stop(ctx.currentTime + 0.35);
  } catch { /* sem áudio */ }
  try { navigator.vibrate?.([200, 100, 200]); } catch { /* sem vibração */ }
}

const TIMER_POS_KEY = "jg-rest-timer-pos";

/** Temporizador flutuante: segure (meio segundo) e arraste para mudar de lugar. A posição fica guardada neste aparelho. */
function FloatingTimer({ children, onClose }: { children: React.ReactNode; onClose?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPosState] = useState<{ x: number; y: number } | null>(null);
  const posRef = useRef<{ x: number; y: number } | null>(null);
  const [drag, setDrag] = useState(false);
  const st = useRef<{ timer: ReturnType<typeof setTimeout> | null; active: boolean; ox: number; oy: number; sx: number; sy: number; block: boolean }>({ timer: null, active: false, ox: 0, oy: 0, sx: 0, sy: 0, block: false });
  const setPos = (p: { x: number; y: number } | null) => { posRef.current = p; setPosState(p); };
  const clamp = (x: number, y: number) => {
    const el = ref.current, w = el?.offsetWidth ?? 320, h = el?.offsetHeight ?? 100;
    return { x: Math.min(Math.max(8, x), Math.max(8, window.innerWidth - w - 8)), y: Math.min(Math.max(8, y), Math.max(8, window.innerHeight - h - 8)) };
  };
  useEffect(() => {
    try { const raw = localStorage.getItem(TIMER_POS_KEY); if (raw) { const p = JSON.parse(raw); if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) setPos(clamp(p.x, p.y)); } } catch { /* ignore */ }
    const onResize = () => { if (posRef.current) setPos(clamp(posRef.current.x, posRef.current.y)); };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function down(e: React.PointerEvent) {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect(), s = st.current, id = e.pointerId;
    s.sx = e.clientX; s.sy = e.clientY; s.ox = e.clientX - r.left; s.oy = e.clientY - r.top;
    if (s.timer) clearTimeout(s.timer);
    s.timer = setTimeout(() => {
      s.active = true; s.block = true; setDrag(true);
      try { el.setPointerCapture(id); } catch { /* ignore */ }
      try { navigator.vibrate?.(25); } catch { /* ignore */ }
      setPos(clamp(r.left, r.top));
    }, 450);
  }
  function move(e: React.PointerEvent) {
    const s = st.current;
    if (!s.active) { if (s.timer && Math.hypot(e.clientX - s.sx, e.clientY - s.sy) > 12) { clearTimeout(s.timer); s.timer = null; } return; }
    setPos(clamp(e.clientX - s.ox, e.clientY - s.oy));
  }
  function up() {
    const s = st.current;
    if (s.timer) { clearTimeout(s.timer); s.timer = null; }
    if (s.active) {
      s.active = false; setDrag(false);
      setTimeout(() => { s.block = false; }, 300);
      try { if (posRef.current) localStorage.setItem(TIMER_POS_KEY, JSON.stringify(posRef.current)); } catch { /* ignore */ }
    }
  }
  const place = pos ? { left: pos.x, top: pos.y } : { left: "50%", transform: "translateX(-50%)", bottom: "calc(76px + env(safe-area-inset-bottom))" };
  return (
    <div ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={e => e.preventDefault()}
      onClickCapture={e => { if (st.current.block) { e.stopPropagation(); e.preventDefault(); } }}
      className={`fixed z-[80] select-none ${drag ? "scale-[1.02]" : ""}`}
      style={{ ...place, width: "min(calc(100vw - 2rem), 32rem)", touchAction: "none", WebkitTouchCallout: "none" }}>
      <div className={`card card-glow relative flex items-center gap-3 !bg-black/95 p-3.5 ${drag ? "!border-gold shadow-2xl" : ""}`}>
        {children}
        {onClose && <button type="button" aria-label="Fechar temporizador" onClick={onClose} className="tap absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full border border-gold/50 bg-black text-neutral-200 shadow-lg hover:text-white"><X size={14} /></button>}
      </div>
      <p className="mt-1 text-center text-[11px] text-neutral-500">Segure e arraste para mover</p>
    </div>
  );
}

function FinishButton() {
  const { pending } = useFormStatus();
  return <button disabled={pending} className="btn-gold w-full !py-3.5 text-base">{pending ? "Salvando..." : <><Trophy size={18} /> Salvar treino concluído</>}</button>;
}

export default function WorkoutRunner({ planId, planName, notes, items, action, mode = "track" }: {
  planId: string; planName: string; notes: string | null; items: RunnerItem[]; action?: (fd: FormData) => Promise<void>;
  /** "view": só para ver e se preparar (ficha do personal). "track": marca séries, descanso e finaliza (treinos da biblioteca). */
  mode?: "view" | "track";
}) {
  const track = mode === "track" && !!action;
  const key = `jg-workout-${planId}`;
  const [state, setState] = useState<Saved>({ start: 0, done: {}, loads: {} });
  const [open, setOpen] = useState<string | null>(items[0]?.id || null);
  const [now, setNow] = useState(0);
  const [rest, setRest] = useState<{ until: number; total: number; paused?: number } | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [effort, setEffort] = useState(7);
  const loaded = useRef(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // carrega progresso salvo (se o app foi fechado no meio do treino)
  useEffect(() => {
    if (!track) return;
    let saved: Saved | null = null;
    try { const raw = localStorage.getItem(key); if (raw) saved = JSON.parse(raw); } catch { /* ignore */ }
    const fresh = saved && Date.now() - saved.start < 6 * 3600_000 ? saved : null;
    setState(fresh || { start: Date.now(), done: {}, loads: {} });
    setNow(Date.now());
    loaded.current = true;
  }, [key, track]);
  useEffect(() => { if (loaded.current) try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* ignore */ } }, [key, state]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (rest && !rest.paused && now >= rest.until) { beep(); setRest(null); }
  }, [now, rest]);

  const totalSets = items.reduce((s, i) => s + i.sets, 0);
  const doneSets = items.reduce((s, i) => s + (state.done[i.id]?.length || 0), 0);
  const pct = totalSets ? Math.round((doneSets / totalSets) * 100) : 0;
  const elapsed = state.start && now ? Math.max(0, Math.floor((now - state.start) / 1000)) : 0;

  const toggleSet = (it: RunnerItem, n: number) => {
    const cur = state.done[it.id] || [];
    const isDone = cur.includes(n);
    setState(s => ({ ...s, done: { ...s.done, [it.id]: isDone ? cur.filter(x => x !== n) : [...cur, n] } }));
    if (!isDone && it.rest && it.rest > 0) setRest({ until: Date.now() + it.rest * 1000, total: it.rest });
    if (!isDone && cur.length + 1 === it.sets) {
      const idx = items.findIndex(x => x.id === it.id);
      if (items[idx + 1]) setTimeout(() => setOpen(items[idx + 1].id), 400);
    }
  };

  const payload = useMemo(() => JSON.stringify(items.map(i => ({
    exercise_id: i.exerciseId, completed: (state.done[i.id]?.length || 0) >= i.sets,
    actual_load: state.loads[i.id] || "", actual_reps: `${state.done[i.id]?.length || 0}/${i.sets} séries`
  }))), [items, state]);

  const restLeft = rest ? Math.max(0, Math.ceil(((rest.paused ?? now) <= rest.until ? rest.until - (rest.paused ?? now) : 0) / 1000)) : 0;

  return (
    <div className="space-y-4 pb-28 animate-in">
      <div className="card card-glow sticky top-[62px] z-20 p-4 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0"><p className="text-[11px] uppercase tracking-widest text-gold-soft">Treino de hoje</p><h1 className="truncate font-display text-xl font-bold">{planName}</h1></div>
          {track && <div className="flex items-center gap-1.5 rounded-lg bg-black/60 px-2.5 py-1.5 font-mono text-sm text-gold-light"><Clock size={14} /> {mmss(elapsed)}</div>}
        </div>
        {track && <>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-neutral-800"><div className="h-full gold-gradient transition-all" style={{ width: `${pct}%` }} /></div>
          <p className="mt-1.5 text-xs text-neutral-400">{doneSets} de {totalSets} séries · {pct}%</p>
        </>}
      </div>

      {notes && <div className="card whitespace-pre-line p-4 text-sm text-neutral-300"><span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gold-soft">Orientações</span>{notes}</div>}
      {items.length === 0 && <div className="card p-6 text-center text-sm text-neutral-400">Esta ficha ainda não tem exercícios.</div>}

      <ul className="space-y-3">
        {items.map((it, idx) => {
          const done = state.done[it.id] || [];
          const complete = track && done.length >= it.sets;
          const isOpen = open === it.id;
          const yt = youtubeEmbed(it.externalUrl);
          return (
            <li key={it.id} className={`card overflow-hidden transition ${complete ? "!border-emerald-600/40" : isOpen ? "!border-gold/40" : ""}`}>
              <button type="button" onClick={() => setOpen(isOpen ? null : it.id)} className="flex w-full items-center gap-3 p-4 text-left">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl font-display font-bold ${complete ? "bg-emerald-500 text-black" : "gold-gradient text-black"}`}>{complete ? <Check size={20} /> : idx + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className={`font-semibold ${complete ? "text-neutral-400 line-through decoration-emerald-500/60" : ""}`}>{it.name}</p>
                  <p className="text-xs text-neutral-400">{it.cardio ? cardioDescription(it.sets, it.reps) : <>{it.sets} × {it.reps || "—"}</>}{it.load ? ` · ${it.load}` : ""}{it.rest ? ` · ${it.rest}s desc.` : ""}{it.extra ? ` · ${it.extra}` : ""}</p>
                </div>
                <ChevronDown size={18} className={`text-gold transition ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && (
                <div className="space-y-4 border-t border-neutral-800 p-4">
                  {it.videoUrl && <video src={it.videoUrl} controls playsInline loop preload="metadata" className="w-full rounded-xl bg-black" />}
                  {!it.videoUrl && yt && <div className="aspect-video overflow-hidden rounded-xl"><iframe src={yt} title={it.name} className="h-full w-full" allow="encrypted-media; picture-in-picture" allowFullScreen /></div>}
                  {!it.videoUrl && !yt && it.externalUrl && <a href={it.externalUrl} target="_blank" rel="noreferrer" className="btn-outline w-full"><ExternalLink size={15} /> Ver vídeo do exercício</a>}

                  {!track && it.vars && it.vars.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {it.vars.map(v => <div key={v.label} className="rounded-xl border border-neutral-800 bg-black/40 px-3 py-2"><p className="text-[11px] text-neutral-400">{v.label}</p><p className="text-sm font-semibold text-gold-light">{v.value}</p></div>)}
                    </div>
                  )}

                  {it.instructions && <p className="rounded-xl border border-gold/25 bg-gold/5 p-3 text-sm text-gold-light">💡 {it.instructions}</p>}

                  {track && <div>
                    <p className="label">Séries — toque ao concluir cada uma</p>
                    <div className="flex flex-wrap gap-2">
                      {Array.from({ length: it.sets }, (_, n) => n + 1).map(n => {
                        const on = done.includes(n);
                        return (
                          <button type="button" key={n} onClick={() => toggleSet(it, n)}
                            className={`h-12 min-w-12 rounded-xl border px-3 font-display text-lg font-bold transition active:scale-95 ${on ? "border-emerald-500 bg-emerald-500 text-black" : "border-neutral-700 bg-black/50 text-neutral-200"}`}>
                            {on ? <Check size={20} className="mx-auto" /> : n}
                          </button>
                        );
                      })}
                    </div>
                  </div>}

                  {track && <label className="block">
                    <span className="label">Carga que usei hoje</span>
                    <input value={state.loads[it.id] || ""} onChange={e => setState(s => ({ ...s, loads: { ...s.loads, [it.id]: e.target.value.slice(0, 40) } }))}
                      placeholder={it.lastLoad ? `Última vez: ${it.lastLoad}` : it.load || "Ex.: 20 kg"} className="input" />
                  </label>}

                  {(it.primary.length > 0 || it.secondary.length > 0 || it.stabilizer.length > 0) && (
                    <div className="rounded-xl border border-neutral-800 bg-black/40 p-3">
                      <p className="label text-center">Músculos trabalhados</p>
                      <MuscleMap primary={it.primary} secondary={it.secondary} stabilizer={it.stabilizer} />
                    </div>
                  )}
                  {it.description && <div className="text-sm text-neutral-300"><p className="label">Como executar</p><p className="whitespace-pre-line">{it.description}</p></div>}
                  {it.equipment && <p className="text-xs text-neutral-500">Equipamento: {it.equipment}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {track && items.length > 0 && <button type="button" onClick={() => setFinishing(true)} className="btn-gold w-full !py-4 text-base"><Trophy size={19} /> Finalizar treino</button>}

      {/* Cronômetro de descanso (fora da página, para ficar sempre por cima e poder ser arrastado) */}
      {track && mounted && rest && createPortal(
        <FloatingTimer onClose={() => setRest(null)}>
          <Timer className="text-gold" size={22} />
          <div className="flex-1">
            <p className="text-[11px] uppercase tracking-wider text-neutral-400">Descanso</p>
            <p className="font-mono text-2xl font-bold text-gold-light">{mmss(restLeft)}</p>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-neutral-800"><div className="h-full gold-gradient" style={{ width: `${(restLeft / rest.total) * 100}%` }} /></div>
          </div>
          <button type="button" className="btn-ghost !p-2.5" aria-label="+15 segundos" onClick={() => setRest(r => r && { ...r, until: r.until + 15000, total: r.total + 15 })}>+15</button>
          <button type="button" className="btn-ghost !p-2.5" aria-label={rest.paused ? "Continuar" : "Pausar"}
            onClick={() => setRest(r => r && (r.paused ? { ...r, until: r.until + (Date.now() - r.paused), paused: undefined } : { ...r, paused: Date.now() }))}>
            {rest.paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
          <button type="button" className="btn-ghost !p-2.5" aria-label="Pular descanso" onClick={() => setRest(null)}><SkipForward size={16} /></button>
        </FloatingTimer>, document.body)}

      {/* Finalização (também fora da página, senão a barra de baixo cobre o botão) */}
      {track && mounted && finishing && createPortal(
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true">
          <form action={action} onSubmit={() => { try { localStorage.removeItem(key); } catch { /* ignore */ } }}
            className="card max-h-[100dvh] w-full max-w-lg space-y-5 overflow-y-auto overscroll-contain rounded-b-none p-6 sm:rounded-2xl" style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Treino concluído? 🏆</h2>
              <button className="tap relative" type="button" onClick={() => setFinishing(false)} aria-label="Fechar"><X size={20} /></button>
            </div>
            <p className="text-sm text-neutral-400">{doneSets} de {totalSets} séries em {Math.max(1, Math.round(elapsed / 60))} minutos.</p>
            <input type="hidden" name="items" value={payload} />
            <input type="hidden" name="duration_minutes" value={Math.max(1, Math.round(elapsed / 60))} />
            <div>
              <p className="label">Como foi o esforço? <span className="text-gold-light">{effort}/10</span></p>
              <input type="range" name="effort" min={1} max={10} value={effort} onChange={e => setEffort(Number(e.target.value))} className="w-full accent-[#D6A84F]" />
              <div className="flex justify-between text-[11px] text-neutral-500"><span>Leve</span><span>Moderado</span><span>Máximo</span></div>
            </div>
            <label className="block"><span className="label">Comentário para o personal (opcional)</span><textarea name="notes" maxLength={1000} className="input" placeholder="Senti o joelho no agachamento, aumentei a carga no supino..." /></label>
            <FinishButton />
          </form>
        </div>, document.body)}
    </div>
  );
}
