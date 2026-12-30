import { Lock } from "lucide-react";
import type { Tier } from "@/lib/gamification";

function Icon({ kind, ink }: { kind: Tier["kind"]; ink: string }) {
  const p = { stroke: ink, fill: "none", strokeWidth: 9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (kind === "target") return <g {...p}><circle cx="0" cy="0" r="62" /><circle cx="0" cy="0" r="36" /><circle cx="0" cy="0" r="8" fill={ink} /><path d="M-92 0H-56M56 0H92M0 -92V-56M0 56V92" /></g>;
  if (kind === "shield") return <g {...p}><path d="M-60 -68H60V8L0 76L-60 8Z" /><path d="M-26 -2L-4 22L30 -24" /></g>;
  if (kind === "dumb") return <g fill={ink}><rect x="-48" y="-7" width="96" height="14" rx="6" /><rect x="-67" y="-36" width="18" height="72" rx="6" /><rect x="49" y="-36" width="18" height="72" rx="6" /><rect x="-87" y="-24" width="14" height="48" rx="5" /><rect x="73" y="-24" width="14" height="48" rx="5" /></g>;
  if (kind === "flame") return <g><path d="M0 -86L34 -30L56 8L46 52L0 82L-46 52L-56 8L-28 -18L-12 -50Z" fill={ink} /><path d="M0 -10L20 24L14 52L0 64L-14 52L-20 24Z" fill="#bee8fc" /></g>;
  return <g fill={ink}><path d="M-80 56V-28L-40 12L0 -56L40 12L80 -28V56Z" /><circle cx="-80" cy="-36" r="9" /><circle cx="0" cy="-66" r="9" /><circle cx="80" cy="-36" r="9" /></g>;
}

/** Carta colecionável de nível. `locked` mostra a carta apagada, com cadeado. */
export default function LevelCard({ tier, locked = false, className = "" }: { tier: Tier; locked?: boolean; className?: string }) {
  return (
    <div className={`relative aspect-[9/13] overflow-hidden rounded-2xl ${className}`} style={{ background: locked ? "linear-gradient(160deg,#2a2720,#16140f)" : `linear-gradient(160deg,${tier.c1},${tier.c2})`, color: locked ? "#6b6552" : tier.ink, boxShadow: locked ? "none" : `0 8px 28px -8px ${tier.glow}99` }}>
      {!locked && <span className={`holo-shine ${tier.level >= 20 ? "holo-rainbow" : ""}`} />}
      <div className="absolute inset-[5px] rounded-[14px] border" style={{ borderColor: "currentColor", opacity: 0.35 }} />
      <span className="absolute left-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold" style={{ background: locked ? "#3a362a" : tier.ink, color: locked ? "#8a826a" : tier.c1 }}>JG</span>
      <span className="absolute right-3 top-3.5 text-[11px] font-semibold tracking-wider">{tier.rarity}</span>
      <svg viewBox="-100 -100 200 200" className="absolute left-1/2 top-[40%] w-[62%] -translate-x-1/2 -translate-y-1/2" style={{ opacity: locked ? 0.35 : 1 }}><Icon kind={tier.kind} ink={locked ? "#6b6552" : tier.ink} /></svg>
      {locked && <Lock size={20} className="absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2" />}
      <div className="absolute inset-x-3 bottom-3"><p className="text-[11px] font-medium tracking-wider opacity-80">NÍVEL {tier.level}</p><p className="font-display text-[17px] font-bold leading-tight">{tier.name}</p></div>
    </div>
  );
}
