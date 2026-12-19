"use client";
import { useEffect, useId, useState } from "react";
import { BODY_ANCHORS, BODY_H, BODY_PATHS, BODY_W, type ViewKey } from "@/components/muscle-map-data";

/** Miniatura estática do boneco 2D com os músculos do exercício (usa os mesmos modelos do mapa muscular). */
export default function MuscleThumb({ primary, secondary, stabilizer, className = "" }: { primary: string[]; secondary: string[]; stabilizer: string[]; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [gender, setGender] = useState<"m" | "f">("m");
  useEffect(() => { try { const g = window.localStorage.getItem("jg-muscle-gender"); if (g === "m" || g === "f") setGender(g); } catch { /* sem armazenamento */ } }, []);
  const roleOf = (id: string) => (primary.includes(id) ? "primary" : secondary.includes(id) ? "secondary" : stabilizer.includes(id) ? "stabilizer" : null);
  const count = (side: "f" | "b") => Object.keys(BODY_PATHS[`m${side}` as ViewKey]).filter(id => primary.includes(id)).length;
  const side: "f" | "b" = count("b") > count("f") ? "b" : "f";
  const key = `${gender}${side}` as ViewKey;
  const paths = BODY_PATHS[key];
  const active = Object.keys(paths).filter(id => roleOf(id));

  // enquadra no músculo principal (ou no primeiro ativo)
  let vb = `0 0 ${BODY_W} ${BODY_H}`;
  const first = active.find(id => roleOf(id) === "primary") || active[0];
  const pts = first ? BODY_ANCHORS[key][first] || [] : [];
  if (pts.length) {
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const size = 340;
    const x = Math.min(BODY_W - size, Math.max(0, cx - size / 2)), y = Math.min(BODY_H - size, Math.max(0, cy - size / 2));
    vb = `${x} ${y} ${size} ${size}`;
  }
  return (
    <svg viewBox={vb} preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label="Músculos trabalhados">
      <defs>{Object.entries(paths).map(([id, d]) => <clipPath key={id} id={`${uid}-${id}`}><path d={d} /></clipPath>)}</defs>
      <image href={`/body/v2-${key}-base.webp`} x="0" y="0" width={BODY_W} height={BODY_H} />
      {Object.entries(paths).map(([id, d]) => {
        const role = roleOf(id);
        if (!role) return null;
        if (role === "stabilizer") return <path key={id} d={d} fill="none" stroke="#1E88FF" strokeWidth="6" strokeDasharray="12 8" strokeLinejoin="round" />;
        return <image key={id} href={`/body/v3-${key}-${role === "primary" ? "pri" : "sec"}.webp`} x="0" y="0" width={BODY_W} height={BODY_H} clipPath={`url(#${uid}-${id})`} />;
      })}
    </svg>
  );
}
