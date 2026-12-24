import Link from "next/link";
import { Medal, ChevronRight } from "lucide-react";
import { progress } from "@/lib/gamification";

/** Cartão do Início: nível, XP e barra até o próximo nível. */
export default function XpCard({ count, href = "/aluno/conquistas" }: { count: number; href?: string }) {
  const p = progress(count);
  return (
    <Link href={href} className="block rounded-2xl border border-gold/25 bg-gradient-to-b from-white/[.05] to-white/[.01] p-4">
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full gold-gradient font-display text-xl font-bold text-black">{p.level}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-soft">Nível {p.level} · {p.title}</p>
          <p className="text-sm text-neutral-200">{p.xp} XP · {p.medals.length} {p.medals.length === 1 ? "medalha" : "medalhas"}</p>
        </div>
        <Medal size={22} className="text-gold" /><ChevronRight size={18} className="text-neutral-500" />
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-neutral-800"><div className="h-full rounded-full gold-gradient" style={{ width: `${p.pct}%` }} /></div>
      <p className="mt-1.5 text-[11px] text-neutral-400">Faltam {p.toNext} XP para o nível {p.level + 1}{p.nextMedal ? ` · próxima medalha em ${p.nextMedal.at - p.count} ${p.nextMedal.at - p.count === 1 ? "aula" : "aulas"}` : ""}</p>
    </Link>
  );
}
