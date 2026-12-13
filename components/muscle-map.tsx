import { MUSCLES, ROLE_COLORS, ROLE_LABELS, type MuscleRole } from "@/lib/muscles";

type Shape =
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number; rot?: number }
  | { kind: "path"; d: string }
  | { kind: "rect"; x: number; y: number; w: number; h: number; r: number };

const mirrorE = (cx: number, cy: number, rx: number, ry: number, rot = 0): Shape[] => [
  { kind: "ellipse", cx, cy, rx, ry, rot }, { kind: "ellipse", cx: 200 - cx, cy, rx, ry, rot: -rot }
];

/** Regiões musculares desenhadas sobre a silhueta (coordenadas 0–200 x 0–400). */
const FRONT: Record<string, Shape[]> = {
  deltoides: mirrorE(58, 87, 11, 12),
  peitoral: [
    { kind: "path", d: "M99 82 Q80 77 67 90 Q66 112 82 120 Q96 123 99 114 Z" },
    { kind: "path", d: "M101 82 Q120 77 133 90 Q134 112 118 120 Q104 123 101 114 Z" }
  ],
  biceps: mirrorE(50, 124, 8, 20, 10),
  antebracos: mirrorE(40, 192, 7, 22, 7),
  abdomen: [{ kind: "rect", x: 89, y: 126, w: 22, h: 68, r: 7 }],
  obliquos: mirrorE(79, 162, 6, 26),
  quadriceps: mirrorE(84, 268, 12, 34, 1),
  adutores: mirrorE(95, 246, 4.5, 17),
  panturrilhas: mirrorE(84, 336, 7, 22)
};
const BACK: Record<string, Shape[]> = {
  trapezio: [{ kind: "path", d: "M100 54 L121 76 L109 126 L100 134 L91 126 L79 76 Z" }],
  deltoides: mirrorE(58, 87, 11, 12),
  dorsais: [
    { kind: "path", d: "M86 102 Q69 108 70 130 Q75 158 92 172 L96 138 Z" },
    { kind: "path", d: "M114 102 Q131 108 130 130 Q125 158 108 172 L104 138 Z" }
  ],
  triceps: mirrorE(50, 124, 8, 20, 10),
  antebracos: mirrorE(40, 192, 7, 22, 7),
  lombar: [{ kind: "rect", x: 89, y: 168, w: 22, h: 32, r: 7 }],
  abdutores: mirrorE(75, 211, 5.5, 10),
  gluteos: mirrorE(88, 222, 13, 15),
  posteriores: mirrorE(85, 274, 11, 30, 1),
  panturrilhas: mirrorE(84, 332, 10, 22)
};

function Silhouette() {
  const c = "#1b1b1b";
  return (
    <g>
      <circle cx="100" cy="32" r="18" fill={c} />
      <rect x="92" y="46" width="16" height="16" rx="4" fill={c} />
      <path d="M62 72 Q100 60 138 72 L146 94 L132 150 L125 206 L75 206 L68 150 L54 94 Z" fill={c} />
      <path d="M75 200 L125 200 L130 238 L70 238 Z" fill={c} />
      <g stroke={c} strokeLinecap="round" fill="none">
        <path d="M56 86 L44 160" strokeWidth="22" /><path d="M144 86 L156 160" strokeWidth="22" />
        <path d="M44 160 L36 226" strokeWidth="17" /><path d="M156 160 L164 226" strokeWidth="17" />
        <path d="M85 226 L84 306" strokeWidth="30" /><path d="M115 226 L116 306" strokeWidth="30" />
        <path d="M84 306 L84 374" strokeWidth="20" /><path d="M116 306 L116 374" strokeWidth="20" />
      </g>
      <circle cx="35" cy="236" r="8" fill={c} /><circle cx="165" cy="236" r="8" fill={c} />
      <ellipse cx="81" cy="384" rx="12" ry="6" fill={c} /><ellipse cx="119" cy="384" rx="12" ry="6" fill={c} />
    </g>
  );
}

function ShapeEl({ s, fill, stroke }: { s: Shape; fill: string; stroke: string }) {
  if (s.kind === "ellipse") return <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} transform={s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : undefined} fill={fill} stroke={stroke} strokeWidth="1" />;
  if (s.kind === "rect") return <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r} fill={fill} stroke={stroke} strokeWidth="1" />;
  return <path d={s.d} fill={fill} stroke={stroke} strokeWidth="1" />;
}

export type MuscleMapProps = {
  primary?: string[] | null;
  secondary?: string[] | null;
  stabilizer?: string[] | null;
  onMuscleClick?: (id: string) => void;
  showLegend?: boolean;
  className?: string;
};

export default function MuscleMap({ primary, secondary, stabilizer, onMuscleClick, showLegend = true, className = "" }: MuscleMapProps) {
  const roleOf = (id: string): MuscleRole | null =>
    primary?.includes(id) ? "primary" : secondary?.includes(id) ? "secondary" : stabilizer?.includes(id) ? "stabilizer" : null;
  const label = (id: string) => MUSCLES.find(m => m.id === id)?.label || id;

  const renderView = (map: Record<string, Shape[]>, offsetX: number) => (
    <g transform={`translate(${offsetX} 0)`}>
      <Silhouette />
      {Object.entries(map).map(([id, shapes]) => {
        const role = roleOf(id);
        const fill = role ? ROLE_COLORS[role] : "#2b2b2b";
        const stroke = role ? "rgba(255,255,255,.35)" : "#3a3a3a";
        return (
          <g key={id} onClick={onMuscleClick ? () => onMuscleClick(id) : undefined}
            style={{ cursor: onMuscleClick ? "pointer" : "default", filter: role ? `drop-shadow(0 0 4px ${fill})` : undefined }}
            opacity={role ? 0.92 : 1}>
            <title>{`${label(id)}${role ? ` — ${ROLE_LABELS[role]}` : ""}`}</title>
            {shapes.map((s, i) => <ShapeEl key={i} s={s} fill={fill} stroke={stroke} />)}
          </g>
        );
      })}
      {/* detalhes do abdômen (decorativos) */}
      {map === FRONT && (
        <g stroke="rgba(0,0,0,.45)" strokeWidth="1.2" pointerEvents="none">
          <line x1="100" y1="128" x2="100" y2="192" /><line x1="90" y1="148" x2="110" y2="148" /><line x1="90" y1="170" x2="110" y2="170" />
        </g>
      )}
    </g>
  );

  const active = (["primary", "secondary", "stabilizer"] as MuscleRole[])
    .map(r => ({ r, ids: (r === "primary" ? primary : r === "secondary" ? secondary : stabilizer) || [] }))
    .filter(x => x.ids.length);

  return (
    <div className={className}>
      <svg viewBox="0 0 400 412" className="mx-auto w-full max-w-[420px]" role="img" aria-label="Mapa muscular: frente e costas">
        {renderView(FRONT, 0)}
        {renderView(BACK, 200)}
        <text x="100" y="408" textAnchor="middle" fill="#8a8a8a" fontSize="11" letterSpacing="2">FRENTE</text>
        <text x="300" y="408" textAnchor="middle" fill="#8a8a8a" fontSize="11" letterSpacing="2">COSTAS</text>
      </svg>
      {showLegend && (
        <div className="mt-3 space-y-2 text-xs">
          <div className="flex flex-wrap justify-center gap-3">
            {(["primary", "secondary", "stabilizer"] as MuscleRole[]).map(r => (
              <span key={r} className="inline-flex items-center gap-1.5 text-neutral-300">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: ROLE_COLORS[r] }} />{ROLE_LABELS[r]}
              </span>
            ))}
          </div>
          {active.length > 0 && (
            <div className="space-y-1 text-center text-neutral-400">
              {active.map(({ r, ids }) => (
                <p key={r}><span style={{ color: ROLE_COLORS[r] }} className="font-semibold">{ROLE_LABELS[r]}:</span> {ids.map(label).join(", ")}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
