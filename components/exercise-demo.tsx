"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Maximize2, Minimize2, Play, Video } from "lucide-react";
import { BODY_ANCHORS, BODY_H, BODY_PATHS, BODY_W, type ViewKey } from "@/components/muscle-map-data";

type Gender = "m" | "f";
type Side = "f" | "b";
const STORAGE_KEY = "jg-muscle-gender"; // mesma escolha do mapa muscular
const STAB = "#1E88FF";

export function youtubeEmbed(url: string | null) {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0&playsinline=1` : null;
}

function Seg<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { key: T; label: string; dot?: boolean }[]; label: string }) {
  return (
    <div className="inline-flex rounded-full border border-gold/30 bg-black/60 p-0.5 backdrop-blur" role="group" aria-label={label}>
      {items.map(it => (
        <button key={it.key} type="button" onClick={() => onChange(it.key)} aria-pressed={value === it.key}
          className={`relative rounded-full px-3 py-1 text-[11px] font-semibold transition ${value === it.key ? "bg-gold-soft text-black" : "text-neutral-300 hover:text-gold-light"}`}>
          {it.label}
          {it.dot && value !== it.key && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#FF4A1C]" />}
        </button>
      ))}
    </div>
  );
}

/** Demonstração do exercício: o boneco 2D com os músculos pulsando no ritmo do movimento (ou o vídeo cadastrado). */
export default function ExerciseDemo({ primary, secondary, stabilizer, isTime, videoUrl, externalUrl, fill = false, onVideoHold }: {
  primary: string[]; secondary: string[]; stabilizer: string[]; isTime: boolean; videoUrl: string | null; externalUrl: string | null;
  /** em telas maiores, vídeo e músculos ficam lado a lado e ocupam a altura disponível (sem rolar); no celular continua empilhado */
  fill?: boolean;
  /** só no modo lado a lado: avisa quando o aluno toca no vídeo (true, segura o avanço automático) e quando ele termina (false) */
  onVideoHold?: (hold: boolean) => void;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [gender, setGender] = useState<Gender>("m");
  useEffect(() => { try { const g = window.localStorage.getItem(STORAGE_KEY); if (g === "m" || g === "f") setGender(g); } catch { /* sem armazenamento */ } }, []);
  const chooseGender = (g: Gender) => { setGender(g); try { window.localStorage.setItem(STORAGE_KEY, g); } catch { /* sem armazenamento */ } };

  const roleOf = (id: string) => (primary.includes(id) ? "primary" : secondary.includes(id) ? "secondary" : stabilizer.includes(id) ? "stabilizer" : null);
  const count = (side: Side) => Object.keys(BODY_PATHS[`m${side}` as ViewKey]).filter(id => roleOf(id)).length;
  const frontN = count("f"), backN = count("b");
  const [side, setSide] = useState<Side>(backN > frontN ? "b" : "f");
  const [zoom, setZoom] = useState(false);
  const vref = useRef<HTMLVideoElement>(null);
  const [held, setHeld] = useState(false);
  // toque no vídeo: ele deixa de repetir e roda até o final; o avanço automático espera
  const holdVideo = () => {
    const v = vref.current;
    if (!v || held) return;
    setHeld(true); onVideoHold?.(true);
    v.loop = false;
    if (v.paused || v.ended) void v.play().catch(() => { /* sem permissão para tocar */ });
  };
  const releaseVideo = () => { setHeld(false); onVideoHold?.(false); };

  const key = `${gender}${side}` as ViewKey;
  const paths = BODY_PATHS[key];
  const embed = youtubeEmbed(externalUrl);
  const hasVideo = !!(videoUrl || externalUrl);
  const anyMuscle = frontN + backN > 0;
  const cycle = isTime ? 3.2 : 4;

  // câmera: aproxima do músculo principal (ou do primeiro ativo)
  const cam = useMemo(() => {
    const ids = Object.keys(paths).filter(id => roleOf(id));
    const first = ids.find(id => roleOf(id) === "primary") || ids[0];
    const pts = first ? BODY_ANCHORS[key][first] || [] : [];
    if (!pts.length) return { s: 1, tx: 0, ty: 0 };
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const s = 1.8;
    const tx = Math.min(0, Math.max(BODY_W - BODY_W * s, BODY_W / 2 - s * cx));
    const ty = Math.min(0, Math.max(BODY_H - BODY_H * s, BODY_H * 0.4 - s * cy));
    return { s, tx, ty };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, primary, secondary, stabilizer]);

  const bodyPanel = (
    <div className={`relative overflow-hidden rounded-3xl border border-gold/20${fill ? " flex flex-col md:h-full" : ""}`}
      style={{ background: "radial-gradient(70% 55% at 50% 36%, rgba(214,168,79,.18), transparent 72%), linear-gradient(180deg,#141210 0%,#0a0a0a 100%)" }}>
      <div className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-2 p-3">
        <span className="rounded-full border border-gold/30 bg-black/60 px-3 py-1 text-[11px] font-semibold text-gold-soft backdrop-blur">Músculos</span>
        {(
          <div className="flex flex-wrap items-center gap-2">
            <Seg value={gender} onChange={chooseGender} label="Modelo do corpo" items={[{ key: "m", label: "Masc." }, { key: "f", label: "Fem." }]} />
            <Seg value={side} onChange={setSide} label="Lado do corpo" items={[{ key: "f", label: "Frente", dot: frontN > 0 }, { key: "b", label: "Costas", dot: backN > 0 }]} />
          </div>
        )}
      </div>

      <div className={fill ? "relative h-[300px] w-full sm:h-[400px] md:h-auto md:min-h-0 md:flex-1" : "relative h-[330px] w-full sm:h-[440px]"}>
        {(
          <>
            <svg viewBox={`0 0 ${BODY_W} ${BODY_H}`} preserveAspectRatio="xMidYMax meet" className="absolute inset-0 h-full w-full pt-12" role="img" aria-label="Boneco 2D com os músculos trabalhados">
              <defs>{Object.entries(paths).map(([id, d]) => <clipPath key={id} id={`${uid}-${id}`}><path d={d} /></clipPath>)}</defs>
              <ellipse cx={BODY_W / 2} cy={BODY_H - 8} rx="150" ry="14" fill="rgba(214,168,79,.16)" />
              <g style={{ transform: zoom ? `translate(${cam.tx}px, ${cam.ty}px) scale(${cam.s})` : "none", transformOrigin: "0 0", transition: "transform 1s cubic-bezier(.22,1,.36,1)" }}>
                <image href={`/body/v2-${key}-base.webp`} x="0" y="0" width={BODY_W} height={BODY_H} />
                {Object.entries(paths).map(([id, d]) => {
                  const role = roleOf(id);
                  if (!role) return null;
                  if (role === "stabilizer") return <path key={id} d={d} fill="none" stroke={STAB} strokeWidth="5" strokeDasharray="12 8" strokeLinejoin="round" className="jg-demo-dash" style={{ filter: "drop-shadow(0 0 6px rgba(30,136,255,.9))" }} />;
                  return (
                    <g key={id} className={role === "primary" ? "jg-demo-pulse" : "jg-demo-pulse-sec"} style={{ animationDuration: `${cycle}s` }}>
                      <image href={`/body/v3-${key}-${role === "primary" ? "pri" : "sec"}.webp`} x="0" y="0" width={BODY_W} height={BODY_H} clipPath={`url(#${uid}-${id})`} />
                    </g>
                  );
                })}
              </g>
            </svg>

            {anyMuscle && (
              <button type="button" onClick={() => setZoom(z => !z)} aria-pressed={zoom} aria-label={zoom ? "Ver corpo inteiro" : "Aproximar do músculo"}
                className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full border border-gold/40 bg-black/70 text-gold-light backdrop-blur transition hover:bg-gold/15">
                {zoom ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              </button>
            )}
            <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-full border border-white/10 bg-black/65 px-3.5 py-1.5 text-[12px] font-semibold backdrop-blur">
              <Play size={13} className="fill-gold text-gold" />
              {!anyMuscle ? <span className="text-neutral-400">Sem músculos cadastrados</span> : isTime
                ? <span className="text-white">Isometria · mantenha a contração</span>
                : (
                  <span className="relative inline-block h-[1.1em] w-[7.5rem] text-white">
                    <span className="jg-demo-phase-a absolute inset-0" style={{ animationDuration: `${cycle}s` }}>Contração</span>
                    <span className="jg-demo-phase-b absolute inset-0" style={{ animationDuration: `${cycle}s` }}>Retorno controlado</span>
                  </span>
                )}
            </div>
          </>
        )}
      </div>
    </div>
  );

  if (!hasVideo) return fill ? <div className="md:h-full">{bodyPanel}</div> : bodyPanel;
  return (
    <div className={`grid gap-3${fill ? " md:h-full md:grid-cols-2" : ""}`}>
      {fill ? <div className="md:order-2 md:h-full">{bodyPanel}</div> : bodyPanel}
      <div className={`relative overflow-hidden rounded-3xl border border-gold/20 bg-black${fill ? " md:order-1 md:h-full" : ""}`}>
        <div className="absolute inset-x-0 top-0 z-10 flex items-center p-3">
          <span className="rounded-full border border-gold/30 bg-black/60 px-3 py-1 text-[11px] font-semibold text-gold-soft backdrop-blur">Vídeo do exercício</span>
        </div>
        <div className={fill ? "relative h-[240px] w-full sm:h-[300px] md:h-full" : "relative h-[260px] w-full sm:h-[300px]"}>
          <div className="absolute inset-0 grid place-items-center p-3 pt-14">
            {videoUrl ? (
              fill ? (
              <button type="button" onClick={holdVideo} aria-label={held ? "Vídeo rodando até o fim" : "Tocar para ver o vídeo até o fim"} className="relative h-full w-full cursor-pointer overflow-hidden rounded-2xl bg-black">
                <video ref={vref} src={videoUrl} playsInline loop muted autoPlay preload="auto" onEnded={releaseVideo} className="h-full w-full object-contain" />
                <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-black/70 px-3 py-1 text-[11px] font-semibold text-gold-light backdrop-blur">{held ? "Rodando até o fim" : "Toque para ver até o fim"}</span>
              </button>
            ) : (
              <video src={videoUrl} controls playsInline loop muted preload="metadata" className="h-full w-full rounded-2xl bg-black object-contain" />
            )
            ) : embed ? (
              <iframe src={fill ? `${embed}&autoplay=1&mute=1` : embed} title="Vídeo do exercício" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen className="h-full w-full rounded-2xl border-0 bg-black" />
            ) : externalUrl ? (
              <a href={externalUrl} target="_blank" rel="noreferrer" className="btn-gold"><Video size={16} /> Abrir vídeo do exercício</a>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
