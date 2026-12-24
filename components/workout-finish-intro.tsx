"use client";
import { useEffect, useRef, useState } from "react";
import { contractionLabel } from "@/lib/contraction";
import { delta, type Report } from "@/lib/workout-report";

const fmt = (v: number, d = 0) => v.toLocaleString("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: 0 });
const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const seg = (t: number, a: number, b: number) => ease((t - a) / (b - a));

type Scene = { id: "a" | "b" | "c" | "d"; from: number; to: number };

/** Animação de encerramento do treino (com os números lançados hoje). O resumo do mês só aparece na aula 10, 20, 30… */
export default function WorkoutFinishIntro({ report, onDone }: { report: Report; onDone: () => void }) {
  const showMonth = !!report.classNo && report.classNo % 10 === 0;
  const scenes: Scene[] = [{ id: "a", from: 0, to: 4500 }, { id: "b", from: 4500, to: 9000 }, { id: "c", from: 9000, to: 14700 }, ...(showMonth ? [{ id: "d" as const, from: 14700, to: 19700 }] : [])];
  const end = scenes[scenes.length - 1].to + 300;
  const [t, setT] = useState(0);
  const done = useRef(false);
  const finish = () => { if (!done.current) { done.current = true; onDone(); } };

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { finish(); return; }
    const t0 = performance.now(); let raf = 0;
    const loop = (now: number) => { const e = now - t0; setT(e); if (e >= end) finish(); else raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sc = scenes.find(s => t >= s.from && t < s.to) || scenes[scenes.length - 1];
  // cenas mais lentas: as animações internas foram pensadas para a duração original, então esticamos o tempo local
  const ORIG: Record<string, number> = { a: 3300, b: 3200, c: 4000, d: 4200 };
  const dur = sc.to - sc.from, real = t - sc.from;
  const lt = real * (ORIG[sc.id] / dur);
  const op = Math.min(1, real / 350, (dur - real) / 350 + 0.0001);
  const c = report.current, s = report.score;
  const dPrev = s.prev ? delta(s.total, s.prev.total) : null;

  const Pill = ({ pct, label, a }: { pct: number; label: string; a: number }) => (
    <div className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-base font-semibold" style={{ opacity: a, transform: `scale(${0.85 + 0.15 * a})`, borderColor: pct >= 0 ? "rgba(52,211,153,.6)" : "rgba(251,113,133,.6)", background: pct >= 0 ? "rgba(16,120,80,.35)" : "rgba(150,40,60,.3)", color: pct >= 0 ? "#6ee7b7" : "#fda4af" }}>
      <span aria-hidden>{pct >= 0 ? "▲" : "▼"}</span> {pct > 0 ? "+" : ""}{fmt(pct, 1)}% {label}
    </div>
  );
  const Tile = ({ k, v, i }: { k: string; v: string; i: number }) => {
    const a = seg(lt, 250 + i * 250, 800 + i * 250);
    return <div className="rounded-2xl border border-white/10 bg-white/[.04] px-4 py-5 text-center" style={{ opacity: a, transform: `translateY(${(1 - a) * 24}px)` }}>
      <div className="text-xs text-neutral-400">{k}</div><div className="mt-1 font-display text-3xl font-bold text-white">{v}</div></div>;
  };

  let body: React.ReactNode = null;
  if (sc.id === "a") {
    const sc1 = seg(lt, 500, 2300);
    body = (
      <div className="space-y-6 text-center">
        <div className="text-xs font-semibold uppercase tracking-[.25em] text-gold-soft" style={{ opacity: seg(lt, 100, 600) }}>Treino concluído</div>
        <div style={{ opacity: seg(lt, 200, 800), transform: `translateY(${(1 - seg(lt, 200, 800)) * 16}px)` }}>
          <div className="font-display text-4xl font-bold text-white sm:text-5xl">{report.studentFirstName}</div>
          <div className="mt-1 text-base text-neutral-400">{report.planName}</div>
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-[.2em] text-gold-soft" style={{ opacity: seg(lt, 400, 900) }}>Pontuação JG</div>
          <div className="font-display text-[110px] font-bold leading-none text-white sm:text-[150px]" style={{ opacity: seg(lt, 300, 800) }}>{fmt(s.total * sc1)}</div>
          <div className="text-sm text-neutral-400" style={{ opacity: seg(lt, 1200, 1700) }}>pontos neste treino</div>
        </div>
        {dPrev && dPrev.pct !== null ? <Pill pct={dPrev.pct} label="vs último treino" a={seg(lt, 2200, 2800)} /> : <div className="text-sm text-neutral-400" style={{ opacity: seg(lt, 2200, 2800) }}>Primeira pontuação desta ficha</div>}
      </div>
    );
  } else if (sc.id === "b") {
    const tiles = [
      c.sets != null ? { k: "Séries", v: fmt(c.sets * seg(lt, 300, 1500)) } : null,
      c.reps != null ? { k: "Repetições", v: fmt(c.reps * seg(lt, 550, 1750)) } : null,
      c.volume != null ? { k: "Volume", v: `${fmt(c.volume * seg(lt, 800, 2000))} kg` } : null,
      c.duration != null ? { k: "Duração", v: `${fmt(c.duration * seg(lt, 1050, 2250))} min` } : null
    ].filter((x): x is { k: string; v: string } => !!x);
    body = (
      <div className="space-y-6">
        <div className="text-center font-display text-2xl font-bold text-white" style={{ opacity: seg(lt, 0, 500) }}>Seus números de hoje</div>
        <div className="grid grid-cols-2 gap-3">{tiles.map((x, i) => <Tile key={x.k} k={x.k} v={x.v} i={i} />)}</div>
      </div>
    );
  } else if (sc.id === "c") {
    const lines = [...s.lines].sort((a, b) => b.points - a.points).slice(0, 6);
    const mx = Math.max(1, ...lines.map(l => l.points));
    body = (
      <div className="space-y-5">
        <div className="text-center font-display text-2xl font-bold text-white" style={{ opacity: seg(lt, 0, 500) }}>Pontos por exercício</div>
        <div className="space-y-3">
          {lines.map((l, i) => {
            const a = seg(lt, 300 + i * 350, 800 + i * 350), g = seg(lt, 500 + i * 350, 1500 + i * 350);
            return (
              <div key={i} className="rounded-2xl border border-gold/25 bg-white/[.03] p-3" style={{ opacity: a, transform: `translateX(${(1 - a) * -30}px)` }}>
                <div className="flex items-baseline justify-between gap-3"><span className="truncate font-semibold text-white">{l.name}</span><span className="font-display text-2xl font-bold text-gold-light">{fmt(l.points * g)}</span></div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gold-soft" style={{ width: `${(l.points / mx) * 100 * g}%` }} /></div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded-full border border-white/15 px-2 py-0.5 text-neutral-300">{contractionLabel(l.kind)}{l.mult !== 1 ? ` ×${String(l.mult).replace(".", ",")}` : ""}</span>
                  {l.bonus && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300">+10% evolução</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  } else {
    const m = s.month, dm = m.prevTotal != null ? delta(m.total, m.prevTotal) : null;
    body = (
      <div className="space-y-6 text-center">
        <div className="text-xs font-semibold uppercase tracking-[.25em] text-gold-soft" style={{ opacity: seg(lt, 0, 500) }}>Aula {report.classNo} concluída</div>
        <div className="font-display text-3xl font-bold text-white" style={{ opacity: seg(lt, 100, 600) }}>Resumo do mês</div>
        <div><div className="font-display text-[90px] font-bold leading-none text-white sm:text-[120px]">{fmt(m.total * seg(lt, 400, 2000))}</div><div className="text-sm text-neutral-400">pontos em 30 dias</div></div>
        {dm && dm.pct !== null && <Pill pct={dm.pct} label="vs 30 dias anteriores" a={seg(lt, 1800, 2400)} />}
        <div className="grid grid-cols-2 gap-3">
          <Tile k="Média por treino" v={`${fmt(m.avg)} pts`} i={4} />
          <Tile k="Melhor treino" v={`${fmt(m.best)} pts`} i={5} />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-[#070707]" role="dialog" aria-label="Resumo do treino">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(214,168,79,.22),transparent_60%)]" />
      <div className="relative mx-auto flex min-h-full max-w-xl flex-col px-5 pb-10 pt-6">
        <div className="flex items-center justify-between">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/jg-logo.png" alt="JG Performance" className="h-14 w-auto" />
          <button type="button" onClick={finish} className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-neutral-200">Pular</button>
        </div>
        <div className="flex flex-1 items-center py-6"><div className="w-full" style={{ opacity: op }}>{body}</div></div>
        <div className="mx-auto flex gap-1.5" aria-hidden>{scenes.map(x => <span key={x.id} className="h-1 w-8 rounded-full" style={{ background: x.id === sc.id ? "#E8C46A" : "rgba(255,255,255,.15)" }} />)}</div>
      </div>
    </div>
  );
}
