import { BODY_H, BODY_PATHS, BODY_W, type ViewKey } from "@/components/muscle-map-data";

/** Miniatura do treino: boneco com os músculos principais (laranja) e secundários (salmão) da biblioteca. */
export default function TemplateThumb({ id, primary, secondary, gender = "m", className = "" }: { id: string; primary: string[]; secondary: string[]; gender?: "m" | "f"; className?: string }) {
  const front = `${gender}f` as ViewKey, back = `${gender}b` as ViewKey;
  const score = (k: ViewKey) => Object.keys(BODY_PATHS[k]).filter(m => primary.includes(m)).length * 2 + Object.keys(BODY_PATHS[k]).filter(m => secondary.includes(m)).length;
  const key = score(back) > score(front) ? back : front;
  const uid = `t${id.replace(/[^a-zA-Z0-9]/g, "")}`;
  const paths = BODY_PATHS[key];
  const roles = Object.keys(paths).map(m => ({ m, role: primary.includes(m) ? "pri" : secondary.includes(m) ? "sec" : null })).filter(x => x.role) as { m: string; role: "pri" | "sec" }[];
  return (
    <svg viewBox={`0 0 ${BODY_W} ${BODY_H}`} className={className} role="img" aria-label="Músculos do treino" preserveAspectRatio="xMidYMid meet">
      <defs>{roles.map(({ m }) => <clipPath key={m} id={`${uid}-${m}`}><path d={paths[m]} /></clipPath>)}</defs>
      <image href={`/body/v2-${key}-base.webp`} x="0" y="0" width={BODY_W} height={BODY_H} />
      {roles.map(({ m, role }) => <image key={m} href={`/body/v3-${key}-${role}.webp`} x="0" y="0" width={BODY_W} height={BODY_H} clipPath={`url(#${uid}-${m})`} />)}
    </svg>
  );
}
