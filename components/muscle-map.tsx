"use client";
import { useEffect, useId, useMemo, useState } from "react";
import { MUSCLES, ROLE_LABELS, type MuscleRole } from "@/lib/muscles";
import { BODY_ANCHORS, BODY_H, BODY_PATHS, BODY_W, type ViewKey } from "@/components/muscle-map-data";

type Gender = "m" | "f";
type Side = "f" | "b";

/** Principal: laranja nítido e brilhante; secundário: salmão mais claro; estabilizador: só contorno tracejado azul. */
const ROLE_DOT: Record<MuscleRole, string> = { primary: "#FF4A1C", secondary: "#E0735A", stabilizer: "transparent" };
const ROLE_GLOW: Record<MuscleRole, string> = {
  primary: "drop-shadow(0 0 8px rgba(255,90,20,.85))",
  secondary: "drop-shadow(0 0 6px rgba(224,115,90,.5))",
  stabilizer: "none"
};
const STAB = "#1E88FF";
const GOLD = "#D6A84F";
const STORAGE_KEY = "jg-muscle-gender";

const SHORT: Record<string, string> = {
  peitoral: "PEITORAL", deltoides: "OMBROS", biceps: "BÍCEPS", triceps: "TRÍCEPS", antebracos: "ANTEBRAÇO", trapezio: "TRAPÉZIO",
  dorsais: "DORSAIS", lombar: "LOMBAR", abdomen: "ABDÔMEN", obliquos: "OBLÍQUOS", gluteos: "GLÚTEOS", abdutores: "GLÚTEO MÉDIO",
  quadriceps: "QUADRÍCEPS", posteriores: "POSTERIORES", adutores: "ADUTORES", panturrilhas: "PANTURRILHA"
};

const VW = 860;                    // largura total do desenho (corpo no centro, etiquetas nas laterais)
const OFF = (VW - BODY_W) / 2;     // deslocamento do corpo
const PILL_H = 40;
const GAP = 56;

export type MuscleMapProps = {
  primary?: string[] | null;
  secondary?: string[] | null;
  stabilizer?: string[] | null;
  onMuscleClick?: (id: string) => void;
  showLegend?: boolean;
  className?: string;
  /** Força o modelo masculino ou feminino. Sem isso, o usuário escolhe pelos botões. */
  gender?: Gender;
  /** Cores sólidas por papel (usado na escolha de exercícios da ficha). Sem isso, usa o visual padrão. */
  solidColors?: Record<MuscleRole, string>;
};

type Callout = { id: string; role: MuscleRole; text: string; ax: number; ay: number; side: "L" | "R"; y: number; w: number };

function Segmented<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { key: T; label: string }[]; label: string }) {
  return (
    <div className="inline-flex rounded-full border border-gold/40 bg-black/60 p-0.5" role="group" aria-label={label}>
      {items.map(it => (
        <button key={it.key} type="button" onClick={() => onChange(it.key)} aria-pressed={value === it.key}
          className={`rounded-full px-3.5 py-1 text-[12px] font-semibold transition ${value === it.key ? "bg-gold-soft text-black" : "text-neutral-200 hover:text-gold-light"}`}>
          {it.label}
        </button>
      ))}
    </div>
  );
}

export default function MuscleMap({ primary, secondary, stabilizer, onMuscleClick, showLegend = true, className = "", gender, solidColors }: MuscleMapProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [chosen, setChosen] = useState<Gender>("m");
  useEffect(() => {
    if (gender) return;
    try { const s = window.localStorage.getItem(STORAGE_KEY); if (s === "m" || s === "f") setChosen(s); } catch { /* sem armazenamento */ }
  }, [gender]);
  const current: Gender = gender ?? chosen;
  const choose = (g: Gender) => { setChosen(g); try { window.localStorage.setItem(STORAGE_KEY, g); } catch { /* sem armazenamento */ } };

  const roleOf = (id: string): MuscleRole | null =>
    primary?.includes(id) ? "primary" : secondary?.includes(id) ? "secondary" : stabilizer?.includes(id) ? "stabilizer" : null;
  const label = (id: string) => MUSCLES.find(m => m.id === id)?.label || id;

  const countIn = (side: Side) => Object.keys(BODY_PATHS[`m${side}` as ViewKey]).filter(id => roleOf(id)).length;
  const [side, setSide] = useState<Side>(() => (countIn("f") === 0 && countIn("b") > 0 ? "b" : "f"));
  const key = `${current}${side}` as ViewKey;
  const paths = BODY_PATHS[key];

  const callouts = useMemo<Callout[]>(() => {
    const cx = VW / 2;
    const items = Object.keys(paths).map(id => ({ id, role: roleOf(id) })).filter((x): x is { id: string; role: MuscleRole } => !!x.role)
      .map(x => ({ ...x, pts: (BODY_ANCHORS[key][x.id] || []).map(([px, py]) => [px + OFF, py] as [number, number]) }))
      .filter(x => x.pts.length)
      .sort((a, b) => a.pts[0][1] - b.pts[0][1]);
    const count = { L: 0, R: 0 };
    const out: Callout[] = [];
    for (const it of items) {
      const cands = it.pts.map(p => ({ p, s: (p[0] < cx - 20 ? "L" : p[0] > cx + 20 ? "R" : null) as "L" | "R" | null }));
      const sided = cands.filter(c => c.s);
      let pick: { p: [number, number]; s: "L" | "R" };
      if (sided.length) {
        const best = sided.reduce((a, b) => (count[b.s as "L" | "R"] < count[a.s as "L" | "R"] ? b : a));
        pick = { p: best.p, s: best.s as "L" | "R" };
      } else {
        const s: "L" | "R" = count.L <= count.R ? "L" : "R";
        pick = { p: cands[0].p, s };
      }
      count[pick.s]++;
      const text = SHORT[it.id] || label(it.id).toUpperCase();
      out.push({ id: it.id, role: it.role, text, ax: pick.p[0], ay: pick.p[1], side: pick.s, y: pick.p[1], w: 34 + text.length * 12.6 });
    }
    for (const s of ["L", "R"] as const) {
      let prev = 10 + PILL_H / 2 - GAP;
      for (const c of out.filter(o => o.side === s).sort((a, b) => a.y - b.y)) { c.y = Math.max(c.y, prev + GAP); prev = c.y; }
      const arr = out.filter(o => o.side === s).sort((a, b) => b.y - a.y);
      let next = BODY_H - 10 - PILL_H / 2 + GAP;
      for (const c of arr) { c.y = Math.min(c.y, next - GAP); next = c.y; }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, primary, secondary, stabilizer]);

  const active = (["primary", "secondary", "stabilizer"] as MuscleRole[])
    .map(r => ({ r, ids: (r === "primary" ? primary : r === "secondary" ? secondary : stabilizer) || [] }))
    .filter(x => x.ids.length);

  return (
    <div className={className}>
      <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
        {!gender && <Segmented value={current} onChange={choose} label="Modelo do corpo" items={[{ key: "m", label: "Masculino" }, { key: "f", label: "Feminino" }]} />}
        <Segmented value={side} onChange={setSide} label="Lado do corpo" items={[{ key: "f", label: "Frente" }, { key: "b", label: "Costas" }]} />
      </div>
      <svg viewBox={`0 0 ${VW} ${BODY_H}`} className="mx-auto w-full max-w-[560px]" role="img" aria-label={`Mapa muscular: ${side === "f" ? "frente" : "costas"}`}>
        <defs>
          {Object.entries(paths).map(([id, d]) => <clipPath key={id} id={`${uid}-${id}`}><path d={d} /></clipPath>)}
        </defs>
        <g transform={`translate(${OFF} 0)`}>
          <image href={`/body/v2-${key}-base.webp`} x="0" y="0" width={BODY_W} height={BODY_H} />
          {Object.entries(paths).map(([id, d]) => {
            const role = roleOf(id);
            if (!role) return null;
            if (solidColors) {
              const c = solidColors[role];
              return <path key={id} d={d} fill={c} fillOpacity={0.62} stroke={c} strokeWidth="3" strokeLinejoin="round" pointerEvents="none" style={{ filter: `drop-shadow(0 0 7px ${c})` }} />;
            }
            if (role === "stabilizer") return <path key={id} d={d} fill="none" stroke={STAB} strokeWidth="4.5" strokeDasharray="11 7" strokeLinejoin="round" pointerEvents="none" style={{ filter: "drop-shadow(0 0 5px rgba(30,136,255,.9))" }} />;
            return (
              <g key={id} pointerEvents="none" style={{ filter: ROLE_GLOW[role] }}>
                <image href={`/body/v3-${key}-${role === "primary" ? "pri" : "sec"}.webp`} x="0" y="0" width={BODY_W} height={BODY_H} clipPath={`url(#${uid}-${id})`} />
              </g>
            );
          })}
          {Object.entries(paths).map(([id, d]) => {
            const role = roleOf(id);
            return (
              <path key={id} d={d} fill="transparent" onClick={onMuscleClick ? () => onMuscleClick(id) : undefined} style={{ cursor: onMuscleClick ? "pointer" : "default" }}>
                <title>{`${label(id)}${role ? ` — ${ROLE_LABELS[role]}` : ""}`}</title>
              </path>
            );
          })}
        </g>
        {callouts.map(c => {
          const xr = c.side === "L" ? OFF - 12 : VW - OFF + 12;           // borda da etiqueta voltada para o corpo
          const x0 = c.side === "L" ? xr - c.w : xr;
          const strong = c.role === "primary";
          return (
            <g key={c.id} pointerEvents="none">
              <line x1={xr} y1={c.y} x2={c.ax} y2={c.ay} stroke={GOLD} strokeWidth="2" opacity={strong ? 0.95 : 0.7} />
              <circle cx={c.ax} cy={c.ay} r="8" fill="#0a0a0a" stroke={GOLD} strokeWidth="3" opacity={strong ? 1 : 0.8} />
              <rect x={x0} y={c.y - PILL_H / 2} width={c.w} height={PILL_H} rx={PILL_H / 2} fill="#0a0a0a" stroke={GOLD} strokeWidth={strong ? 3 : 2} opacity={strong ? 1 : 0.85} />
              <text x={x0 + c.w / 2} y={c.y} textAnchor="middle" dominantBaseline="central" fill="#fff" fontSize="19" fontWeight="800" textLength={c.w - 34} lengthAdjust="spacingAndGlyphs" className="font-display">{c.text}</text>
            </g>
          );
        })}
      </svg>
      {showLegend && (
        <div className="mt-3 space-y-2 text-xs">
          <div className="flex flex-wrap justify-center gap-3">
            {(["primary", "secondary", "stabilizer"] as MuscleRole[]).map(r => (
              <span key={r} className="inline-flex items-center gap-1.5 text-neutral-300">
                <span className="h-2.5 w-2.5 rounded-full" style={solidColors ? { background: solidColors[r] } : r === "stabilizer" ? { border: `1.5px dashed ${STAB}` } : { background: ROLE_DOT[r] }} />{ROLE_LABELS[r]}
              </span>
            ))}
          </div>
          {active.length > 0 && (
            <div className="space-y-1 text-center text-neutral-400">
              {active.map(({ r, ids }) => (
                <p key={r}><span style={{ color: solidColors ? solidColors[r] : r === "stabilizer" ? STAB : ROLE_DOT[r] }} className="font-semibold">{ROLE_LABELS[r]}:</span> {ids.map(label).join(", ")}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
