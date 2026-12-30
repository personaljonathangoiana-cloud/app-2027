"use client";
import { useState } from "react";
import { ExternalLink, PlayCircle, X } from "lucide-react";
import ScienceThumb from "@/components/science-thumb";
import { youtubeEmbed } from "@/components/exercise-demo";

export type ScienceCard = { id: string; category: string; title: string; summary: string | null; body: string | null; videoSrc: string | null; videoUrl: string | null; sourceUrl: string | null };

function Detail({ it, onClose }: { it: ScienceCard; onClose: () => void }) {
  const embed = youtubeEmbed(it.videoUrl);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className="card max-h-[92dvh] w-full max-w-xl space-y-3 overflow-y-auto rounded-b-none p-4 pb-8 sm:rounded-b-2xl sm:pb-4" onClick={e => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-wider text-gold-soft">{it.category}</p>
            <h3 className="font-display text-lg font-bold leading-snug">{it.title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="tap relative btn-ghost btn-sm"><X size={16} /></button>
        </div>
        {it.summary && <p className="text-sm text-neutral-400">{it.summary}</p>}
        {it.videoSrc ? (
          <video src={it.videoSrc} controls playsInline preload="metadata" className="aspect-video w-full rounded-xl bg-black object-contain" />
        ) : embed ? (
          <iframe src={embed} title={it.title} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen className="aspect-video w-full rounded-xl border-0 bg-black" />
        ) : it.videoUrl ? (
          <a href={it.videoUrl} target="_blank" rel="noreferrer" className="btn-gold btn-sm"><PlayCircle size={15} /> Assistir vídeo</a>
        ) : null}
        {it.body && <div className="whitespace-pre-line rounded-xl border border-gold/20 bg-black/40 p-4 text-sm leading-relaxed text-neutral-200">{it.body}</div>}
        {it.sourceUrl && <a href={it.sourceUrl} target="_blank" rel="noreferrer" className="btn-ghost btn-sm"><ExternalLink size={14} /> Ver estudo original</a>}
      </div>
    </div>
  );
}

function Card({ it, onOpen }: { it: ScienceCard; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="group card block w-full overflow-hidden text-left transition active:scale-[.99] hover:border-gold/50">
        <ScienceThumb videoSrc={it.videoSrc} videoUrl={it.videoUrl} hasText={!!it.body} className="aspect-video w-full" />
        <div className="p-3">
          <p className="line-clamp-2 font-display text-sm font-bold leading-snug text-white">{it.title}</p>
          {it.summary && <p className="mt-1 line-clamp-2 text-xs text-neutral-400">{it.summary}</p>}
        </div>
      </button>
    </li>
  );
}

export default function ScienceList({ groups }: { groups: { category: string; items: ScienceCard[] }[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const all = groups.flatMap(g => g.items);
  const current = all.find(i => i.id === openId) || null;
  return (
    <div className="space-y-6">
      {groups.map(g => (
        <section key={g.category}>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gold-soft">{g.category}</h2>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">{g.items.map(it => <Card key={it.id} it={it} onOpen={() => setOpenId(it.id)} />)}</ul>
        </section>
      ))}
      {current && <Detail it={current} onClose={() => setOpenId(null)} />}
    </div>
  );
}
