"use client";
import { useState } from "react";
import { Eye, EyeOff, ExternalLink, PlayCircle } from "lucide-react";
import { youtubeEmbed } from "@/components/exercise-demo";

export type ScienceCard = { id: string; category: string; title: string; summary: string | null; body: string | null; videoSrc: string | null; videoUrl: string | null; sourceUrl: string | null };

function Card({ it }: { it: ScienceCard }) {
  const [open, setOpen] = useState(false);
  const embed = youtubeEmbed(it.videoUrl);
  return (
    <li className="card space-y-3 p-4">
      <div>
        <h3 className="font-semibold leading-snug">{it.title}</h3>
        {it.summary && <p className="mt-1 text-sm text-neutral-400">{it.summary}</p>}
      </div>
      {it.videoSrc ? (
        <video src={it.videoSrc} controls playsInline preload="metadata" className="aspect-video w-full rounded-xl bg-black object-contain" />
      ) : embed ? (
        <iframe src={embed} title={it.title} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen className="aspect-video w-full rounded-xl border-0 bg-black" />
      ) : it.videoUrl ? (
        <a href={it.videoUrl} target="_blank" rel="noreferrer" className="btn-gold btn-sm"><PlayCircle size={15} /> Assistir vídeo</a>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {it.body && (
          <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="btn-outline btn-sm">
            {open ? <EyeOff size={15} /> : <Eye size={15} />} {open ? "Fechar texto" : "Ler resumo"}
          </button>
        )}
        {it.sourceUrl && <a href={it.sourceUrl} target="_blank" rel="noreferrer" className="btn-ghost btn-sm"><ExternalLink size={14} /> Ver estudo original</a>}
      </div>
      {open && it.body && (
        <div className="max-h-72 overflow-y-auto whitespace-pre-line rounded-xl border border-gold/20 bg-black/40 p-4 text-sm leading-relaxed text-neutral-200">{it.body}</div>
      )}
    </li>
  );
}

export default function ScienceList({ groups }: { groups: { category: string; items: ScienceCard[] }[] }) {
  return (
    <div className="space-y-6">
      {groups.map(g => (
        <section key={g.category}>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gold-soft">{g.category}</h2>
          <ul className="space-y-3">{g.items.map(it => <Card key={it.id} it={it} />)}</ul>
        </section>
      ))}
    </div>
  );
}
