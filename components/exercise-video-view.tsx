"use client";
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { youtubeEmbed } from "@/components/exercise-demo";

/** Vídeo do exercício no painel do personal (arquivo enviado, YouTube ou link externo). */
export default function ExerciseVideoView({ path, url, title }: { path: string | null; url: string | null; title: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let alive = true; setSrc(null); setErr(false);
    if (!path) return;
    createClient().storage.from("exercise-videos").createSignedUrl(path, 3600).then(({ data, error }) => {
      if (!alive) return;
      if (error || !data?.signedUrl) setErr(true); else setSrc(data.signedUrl);
    });
    return () => { alive = false; };
  }, [path]);
  const embed = youtubeEmbed(url);
  if (path) return err ? <p className="text-sm text-rose-300">Não foi possível carregar o vídeo.</p>
    : src ? <video src={src} controls playsInline preload="metadata" className="aspect-video w-full rounded-xl bg-black object-contain" />
    : <div className="grid aspect-video w-full place-items-center rounded-xl bg-black/50 text-sm text-neutral-400">Carregando vídeo…</div>;
  if (embed) return <iframe src={embed} title={title} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen className="aspect-video w-full rounded-xl border-0 bg-black" />;
  if (url) return <a href={url} target="_blank" rel="noreferrer" className="btn-outline btn-sm w-fit"><ExternalLink size={14} /> Abrir vídeo</a>;
  return null;
}

/** Botão "Ver vídeo" que abre o vídeo embaixo do exercício já adicionado à ficha. */
export function ItemVideoToggle({ path, url, title }: { path: string | null; url: string | null; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="btn-ghost btn-sm">{open ? "Fechar vídeo" : "Ver vídeo"}</button>
      {open && <div className="mt-2 max-w-md"><ExerciseVideoView path={path} url={url} title={title} /></div>}
    </div>
  );
}
