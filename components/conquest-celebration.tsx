"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { MEDALS, XP_PER_CLASS, progress, type Tier } from "@/lib/gamification";
import LevelCard from "@/components/level-card";
import Confetti from "@/components/confetti";

/** Tela de comemoração: aparece uma vez quando o aluno ganha medalha ou sobe para um nível com carta nova. */
export default function ConquestCelebration({ studentId, count }: { studentId: string; count: number }) {
  const [show, setShow] = useState<null | { medal: number | null; bonus: number; newCard: Tier | null; level: number; prevLevel: number; xp: number; pct: number; toNext: number }>(null);
  useEffect(() => {
    const key = `jg_conq_${studentId}`;
    try {
      const raw = localStorage.getItem(key);
      const seen = raw == null ? Math.max(0, count - 1) : Number(raw) || 0;
      if (count <= seen) return;
      const now = progress(count), before = progress(seen);
      const newMedals = MEDALS.filter(m => m.at > seen && m.at <= count);
      const medal = newMedals.length ? newMedals[newMedals.length - 1].at : null;
      const newCard = now.cards.length > before.cards.length ? now.cards[now.cards.length - 1] : null;
      localStorage.setItem(key, String(count));
      if (medal || newCard) setShow({ medal, bonus: newMedals.reduce((t, m) => t + m.xp, 0), newCard, level: now.level, prevLevel: before.level, xp: now.xp, pct: now.pct, toNext: now.toNext });
    } catch { /* sem storage */ }
  }, [studentId, count]);
  if (!show) return null;
  const close = () => setShow(null);
  return (
    <>
    <Confetti />
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-black/90 p-4" role="dialog" aria-modal="true">
      <div className="my-auto w-full max-w-sm rounded-3xl border border-gold/40 bg-[#12100a] p-5 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/jg-logo.png" alt="" className="mx-auto h-10 w-auto" />
        {show.medal && (
          <>
            <div className="pop-in mx-auto mt-4 grid h-36 w-36 place-items-center rounded-full gold-gradient text-black shadow-[0_0_60px_-10px_rgba(232,196,106,.7)]" style={{ boxShadow: "inset 0 0 0 8px #e8c46a, inset 0 0 0 11px #0e0c08, 0 0 60px -10px rgba(232,196,106,.7)" }}>
              <div><p className="font-display text-5xl font-bold leading-none">{show.medal}</p><p className="text-[11px] font-bold">AULAS</p></div>
            </div>
            <p className="mt-4 font-display text-2xl font-bold">Medalha desbloqueada!</p>
            <p className="text-sm text-neutral-400">{show.medal} aulas concluídas</p>
          </>
        )}
        {!show.medal && <p className="mt-5 font-display text-2xl font-bold">Você subiu de nível!</p>}
        <div className="mt-4 grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl border border-white/10 bg-white/[.04] py-2"><p className="font-display text-xl font-bold text-gold-soft">+{XP_PER_CLASS} XP</p><p className="text-[11px] text-neutral-400">aula de hoje</p></div>
          <div className="rounded-xl border border-white/10 bg-white/[.04] py-2"><p className="font-display text-xl font-bold text-gold-soft">{show.bonus ? `+${show.bonus} XP` : `${show.xp} XP`}</p><p className="text-[11px] text-neutral-400">{show.bonus ? "bônus da medalha" : "total"}</p></div>
        </div>
        <div className="mt-3 rounded-xl bg-white/[.04] p-3">
          <p className="flex justify-between text-sm font-bold"><span className="text-neutral-400">{show.level > show.prevLevel ? `Nível ${show.prevLevel}` : `Nível ${show.level}`}</span>{show.level > show.prevLevel && <span className="text-gold-soft">Nível {show.level}</span>}</p>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-neutral-800"><div className="h-full rounded-full gold-gradient" style={{ width: `${show.pct}%` }} /></div>
          <p className="mt-1 text-[11px] text-neutral-400">{show.xp} XP · faltam {show.toNext} XP para o nível {show.level + 1}</p>
        </div>
        {show.newCard && (
          <div className="mt-3 flex items-center gap-3 rounded-2xl border border-gold/60 bg-white/[.04] p-3 text-left">
            <div className="card-flip-in w-20 shrink-0" style={{ animationDelay: ".5s" }}><LevelCard tier={show.newCard} className="-rotate-6" /></div>
            <div><p className="text-[11px] font-semibold tracking-wider text-gold-soft">VOCÊ GANHOU UMA CARTA</p><p className="font-display text-xl font-bold">{show.newCard.name}</p><p className="text-xs text-neutral-400">Nível {show.newCard.level} · {show.newCard.rarity.toLowerCase()}</p></div>
          </div>
        )}
        <Link href="/aluno/conquistas" onClick={close} className="btn-gold mt-4 w-full">Ver minhas cartas</Link>
        <button type="button" onClick={close} className="mt-2 w-full py-2 text-sm text-neutral-400">Continuar</button>
      </div>
    </div>
    </>
  );
}
