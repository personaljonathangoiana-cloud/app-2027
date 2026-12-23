import { FlaskConical, PlayCircle, FileText } from "lucide-react";

export function youtubeId(url: string | null) {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

/** Miniatura (thumbnail) de um conteúdo de Ciência: frame do vídeo, capa do YouTube ou arte padrão. */
export default function ScienceThumb({ videoSrc, videoUrl, hasText, className = "" }: { videoSrc: string | null; videoUrl: string | null; hasText?: boolean; className?: string }) {
  const yt = youtubeId(videoUrl);
  const hasVideo = !!(videoSrc || videoUrl);
  return (
    <div className={`relative overflow-hidden bg-black ${className}`} style={{ background: "radial-gradient(80% 90% at 50% 25%, rgba(214,168,79,.22), transparent 70%), linear-gradient(180deg,#14110b,#0a0a0a)" }}>
      {videoSrc ? (
        <video src={`${videoSrc}#t=0.5`} preload="metadata" muted playsInline tabIndex={-1} className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
      ) : yt ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`https://img.youtube.com/vi/${yt}/hqdefault.jpg`} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 grid place-items-center text-gold/60">{hasText && !hasVideo ? <FileText size={40} strokeWidth={1.4} /> : <FlaskConical size={40} strokeWidth={1.4} />}</div>
      )}
      {hasVideo && <div className="absolute inset-0 grid place-items-center bg-black/25"><PlayCircle size={42} strokeWidth={1.4} className="text-white/90 drop-shadow" /></div>}
    </div>
  );
}
