"use client";
import { useEffect, useRef, useState } from "react";
import { Play, X } from "lucide-react";
import type { RetroData } from "@/lib/retrospective";

const GOLD = "#E8C46A", BLK = "#0e0c08", CREAM = "#f6f0e0";
const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const seg = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const fmt = (v: number, d = 0) => v.toLocaleString("pt-BR", { maximumFractionDigits: d });
const dm = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

type Slide = { id: "open" | "const" | "evo" | "end"; ms: number; bg: string; dark: boolean };

export function Player({ d, onClose }: { d: RetroData; onClose: () => void }) {
  const slides: Slide[] = [
    { id: "open", ms: 2300, bg: BLK, dark: false },
    { id: "const", ms: 2000, bg: GOLD, dark: true },
    ...(d.evolution ? [{ id: "evo" as const, ms: 2000, bg: BLK, dark: false }] : []),
    { id: "end", ms: 2400, bg: BLK, dark: false }
  ];
  const total = slides.reduce((a, s) => a + s.ms, 0);
  const [e, setE] = useState(0);
  const [offset, setOffset] = useState(0); // avanço manual por toque
  const t0 = useRef(performance.now());
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    let raf = 0;
    const loop = (now: number) => { setE(now - t0.current + offset); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [offset]);
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const el = reduce ? total - 1 : e;

  let acc = 0, idx = slides.length - 1, lt = 0;
  for (let i = 0; i < slides.length; i++) { if (el < acc + slides[i].ms) { idx = i; lt = el - acc; break; } acc += slides[i].ms; if (i === slides.length - 1) lt = slides[i].ms; }
  const s = slides[idx];
  const fg = s.dark ? BLK : CREAM, mut = s.dark ? "#3c2d0a" : "#a09680", accent = s.dark ? BLK : GOLD;
  const t = lt / 1000;
  const go = (dir: 1 | -1) => {
    const starts = slides.map((_, i) => slides.slice(0, i).reduce((a, x) => a + x.ms, 0));
    const target = dir === 1 ? (starts[idx + 1] ?? total) : (starts[Math.max(0, idx - 1)]);
    if (target >= total) { onClose(); return; }
    t0.current = performance.now(); setOffset(target);
  };
  const A = (a: number, b: number) => seg(t, a, b);
  const line = (a: number, b: number, style: React.CSSProperties = {}): React.CSSProperties => ({ opacity: A(a, b), transform: `translateY(${(1 - A(a, b)) * 22}px)`, ...style });
  const ringLen = 2 * Math.PI * 120;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black" role="dialog" aria-label="Retrospectiva das 10 aulas">
      <div className="relative h-full w-full max-w-[460px] overflow-hidden" style={{ background: s.bg, color: fg, transition: "background .3s" }}>
        <div className="absolute inset-x-3 top-3 z-10 flex gap-1.5">
          {slides.map((x, i) => <span key={x.id} className="h-1 flex-1 overflow-hidden rounded-full" style={{ background: s.dark ? "rgba(0,0,0,.2)" : "rgba(255,255,255,.2)" }}><span className="block h-full rounded-full" style={{ width: `${i < idx ? 100 : i === idx ? Math.min(100, (lt / x.ms) * 100) : 0}%`, background: fg }} /></span>)}
        </div>
        <button type="button" onClick={onClose} aria-label="Fechar" className="absolute right-3 top-8 z-20 rounded-full p-2" style={{ color: fg }}><X size={22} /></button>
        <button type="button" aria-label="Voltar" onClick={() => go(-1)} className="absolute inset-y-0 left-0 z-10 w-1/3" />
        <button type="button" aria-label="Avançar" onClick={() => go(1)} className="absolute inset-y-0 right-0 z-10 w-1/3" />

        <div className="flex h-full flex-col items-center justify-center px-6 text-center">
          {s.id === "open" && (
            <div className="w-full space-y-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/jg-logo.png" alt="JG" className="mx-auto h-24 w-auto" style={line(0, .5)} />
              <div className="text-xs font-semibold tracking-[.18em]" style={line(.2, .7, { color: GOLD })}>{d.brandSubtitle}</div>
              <div className="mx-auto h-px w-14" style={{ background: GOLD, opacity: A(.3, .8) }} />
              <div className="pt-8 text-sm font-medium tracking-[.14em]" style={line(.4, .8, { color: mut })}>SUA RETROSPECTIVA</div>
              <div className="font-display text-[56px] font-bold leading-[1] sm:text-6xl" style={line(.5, .95)}>VOCÊ NÃO</div>
              <div className="font-display text-[56px] font-bold leading-[1] sm:text-6xl" style={line(.7, 1.15, { color: GOLD })}>PAROU.</div>
              <p className="pt-8 text-base" style={line(1.1, 1.6, { color: mut })}>{d.firstName}, olha o que {d.classes} aulas<br />fizeram por você.</p>
            </div>
          )}
          {s.id === "const" && (
            <div className="w-full space-y-5">
              <div className="text-sm font-semibold tracking-[.16em]" style={line(0, .4)}>CONSTÂNCIA</div>
              <div className="relative mx-auto h-[280px] w-[280px]">
                <svg viewBox="0 0 280 280" className="h-full w-full -rotate-90"><circle cx="140" cy="140" r="120" fill="none" stroke="rgba(0,0,0,.15)" strokeWidth="22" /><circle cx="140" cy="140" r="120" fill="none" stroke={BLK} strokeWidth="22" strokeLinecap="round" strokeDasharray={ringLen} strokeDashoffset={ringLen * (1 - A(.2, 1.4))} /></svg>
                <div className="absolute inset-0 grid place-items-center"><div><div className="font-display text-[96px] font-bold leading-none">{Math.round(d.classes * A(.2, 1.4))}</div><div className="text-base font-medium">aulas concluídas</div></div></div>
              </div>
              <div className="font-display text-2xl font-bold" style={line(1.1, 1.6)}>em {d.weeks} {d.weeks > 1 ? "semanas" : "semana"}</div>
              <div className="text-sm" style={line(1.2, 1.7, { color: mut })}>de {dm(d.from)} a {dm(d.to)}</div>
              <p className="text-base" style={line(1.4, 1.9, { color: mut })}>Sua presença é o seu superpoder.</p>
            </div>
          )}
          {s.id === "evo" && d.evolution && (
            <div className="w-full space-y-4">
              <div className="text-sm font-semibold tracking-[.16em]" style={line(0, .4, { color: GOLD })}>EVOLUÇÃO</div>
              <div className="font-display text-3xl font-bold leading-tight" style={line(.1, .5)}>{d.evolution.exercise}</div>
              <div className="font-display text-[92px] font-bold leading-none" style={{ color: GOLD, opacity: A(1.0, 1.4), transform: `scale(${0.7 + 0.3 * A(1.0, 1.5)})` }}>+{fmt(d.evolution.deltaKg, 1)} kg</div>
              <div className="mx-auto flex h-[230px] max-w-[300px] items-end justify-center gap-8">
                {[{ l: "1ª vez", v: d.evolution.fromKg, c: "#5f512d" }, { l: "agora", v: d.evolution.toKg, c: GOLD }].map((b, i) => {
                  const h = (b.v / Math.max(d.evolution!.toKg, d.evolution!.fromKg)) * 170 * A(.4 + i * .4, 1.1 + i * .4);
                  return <div key={i} className="flex flex-col items-center gap-2"><div className="text-lg font-bold" style={{ color: i ? GOLD : CREAM, opacity: A(.8 + i * .4, 1.2 + i * .4) }}>{fmt(b.v, 1)} kg</div><div className="w-24 rounded-xl" style={{ height: Math.max(4, h), background: b.c }} /><div className="text-xs" style={{ color: mut }}>{b.l}</div></div>;
                })}
              </div>
              <p className="text-base" style={line(1.4, 1.9, { color: mut })}>Força em construção.</p>
            </div>
          )}
          {s.id === "end" && (
            <div className="w-full space-y-4">
              {d.score != null && (<>
                <div className="text-sm font-semibold tracking-[.16em]" style={line(0, .4, { color: GOLD })}>PONTUAÇÃO JG</div>
                <div className="font-display text-[88px] font-bold leading-none" style={line(0, .4)}>{fmt(d.score * A(.1, 1.3))}</div>
                <div className="text-base" style={line(.5, 1, { color: mut })}>pontos em {d.classes} aulas</div>
              </>)}
              <div className="mx-auto grid h-36 w-36 place-items-center rounded-full" style={{ background: GOLD, color: BLK, transform: `scale(${A(.8, 1.4)})`, boxShadow: `inset 0 0 0 10px ${GOLD}, inset 0 0 0 13px ${BLK}` }}>
                <div><div className="font-display text-5xl font-bold leading-none">{d.classes}</div><div className="text-xs font-semibold">AULAS</div></div>
              </div>
              <div className="font-display text-xl font-bold" style={line(1.1, 1.6, { color: GOLD })}>Ciclo de {d.classes} aulas completo</div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/jg-logo.png" alt="" className="mx-auto h-16 w-auto" style={line(1.3, 1.8)} />
              <p className="text-sm" style={line(1.4, 1.9, { color: mut })}>Bora pras próximas {d.classes}, {d.firstName}!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RetrospectiveCard({ data, studentId }: { data: RetroData; studentId: string }) {
  const [open, setOpen] = useState(false);
  const key = `jg_retro_${studentId}_${data.n}`;
  useEffect(() => { try { if (!localStorage.getItem(key)) setOpen(true); } catch { /* sem storage */ } }, [key]);
  const close = () => { setOpen(false); try { localStorage.setItem(key, "1"); } catch { /* sem storage */ } };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-4 rounded-2xl border border-gold/50 bg-gradient-to-b from-gold/15 to-gold/[.03] p-4 text-left">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gold-soft text-black"><Play size={22} fill="currentColor" /></span>
        <span className="min-w-0 flex-1"><span className="block text-xs font-semibold uppercase tracking-wider text-gold-soft">Retrospectiva</span><span className="block font-display text-lg font-bold leading-tight text-white">Suas {data.classes} aulas</span><span className="block text-xs text-neutral-400">Toque para assistir</span></span>
      </button>
      {open && <Player d={data} onClose={close} />}
    </>
  );
}
