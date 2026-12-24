"use client";
import { useMemo } from "react";

const COLORS = ["#E8C46A", "#D6A84F", "#F6F0E0", "#B07048", "#6EC8FF", "#FF7828"];
/** Confete dourado que cai uma vez (CSS puro). */
export default function Confetti({ n = 36 }: { n?: number }) {
  const pieces = useMemo(() => Array.from({ length: n }, (_, i) => ({
    left: Math.random() * 100, dx: Math.round((Math.random() - 0.5) * 160), delay: Math.random() * 0.9, dur: 2.2 + Math.random() * 1.8,
    w: 6 + Math.round(Math.random() * 6), h: 10 + Math.round(Math.random() * 8), c: COLORS[i % COLORS.length]
  })), [n]);
  return (
    <div className="pointer-events-none fixed inset-0 z-[95] overflow-hidden" aria-hidden>
      {pieces.map((p, i) => <span key={i} className="absolute top-0 rounded-[2px]" style={{ left: `${p.left}%`, width: p.w, height: p.h, background: p.c, animation: `confetti-fall ${p.dur}s ${p.delay}s ease-in both`, ["--dx" as string]: `${p.dx}px` }} />)}
    </div>
  );
}
