"use client";
import { useState } from "react";
import { Clock, Flame, Users, UtensilsCrossed, X, PlayCircle } from "lucide-react";
import { youtubeEmbed } from "@/components/exercise-demo";

export type RecipeCard = { id: string; category: string; title: string; summary: string | null; photoUrl: string | null; prep: number | null; servings: number | null; kcal: number | null; protein: number | null; ingredients: string | null; steps: string | null; videoUrl: string | null };

function Photo({ r, className }: { r: RecipeCard; className: string }) {
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: "radial-gradient(80% 90% at 50% 25%, rgba(214,168,79,.22), transparent 70%), linear-gradient(180deg,#14110b,#0a0a0a)" }}>
      {r.photoUrl
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={r.photoUrl} alt={r.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        : <div className="absolute inset-0 grid place-items-center text-gold/60"><UtensilsCrossed size={40} strokeWidth={1.4} /></div>}
    </div>
  );
}

function Meta({ r }: { r: RecipeCard }) {
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400">
      {r.prep ? <span className="inline-flex items-center gap-1"><Clock size={12} /> {r.prep} min</span> : null}
      {r.kcal ? <span className="inline-flex items-center gap-1"><Flame size={12} /> {r.kcal} kcal</span> : null}
      {r.servings ? <span className="inline-flex items-center gap-1"><Users size={12} /> {r.servings} {r.servings > 1 ? "porções" : "porção"}</span> : null}
    </p>
  );
}

function Detail({ r, onClose }: { r: RecipeCard; onClose: () => void }) {
  const embed = youtubeEmbed(r.videoUrl);
  const ing = (r.ingredients || "").split("\n").map(x => x.trim()).filter(Boolean);
  const steps = (r.steps || "").split("\n").map(x => x.trim()).filter(Boolean);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className="card max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-b-none sm:rounded-b-2xl" onClick={e => e.stopPropagation()}>
        <div className="relative">
          <Photo r={r} className="aspect-video w-full" />
          <button type="button" onClick={onClose} aria-label="Fechar" className="tap absolute right-3 top-3 rounded-full bg-black/70 p-2"><X size={16} /></button>
        </div>
        <div className="space-y-4 p-4 pb-8 sm:pb-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-gold-soft">{r.category}</p>
            <h3 className="font-display text-xl font-bold leading-snug">{r.title}</h3>
            {r.summary && <p className="mt-1 text-sm text-neutral-400">{r.summary}</p>}
          </div>
          <Meta r={r} />
          {r.protein ? <p className="text-xs text-gold-light">Proteína: {r.protein} g por porção</p> : null}
          {ing.length > 0 && <div><h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold-soft">Ingredientes</h4><ul className="space-y-1.5 text-sm text-neutral-200">{ing.map((x, i) => <li key={i} className="flex gap-2"><span className="text-gold">•</span>{x}</li>)}</ul></div>}
          {steps.length > 0 && <div><h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold-soft">Modo de preparo</h4><ol className="space-y-2 text-sm leading-relaxed text-neutral-200">{steps.map((x, i) => <li key={i} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-gold/40 text-xs font-bold text-gold-light">{i + 1}</span><span>{x.replace(/^\d+[.)]\s*/, "")}</span></li>)}</ol></div>}
          {embed ? <iframe src={embed} title={r.title} allowFullScreen className="aspect-video w-full rounded-xl border-0 bg-black" /> : r.videoUrl ? <a href={r.videoUrl} target="_blank" rel="noreferrer" className="btn-gold btn-sm"><PlayCircle size={15} /> Assistir vídeo</a> : null}
        </div>
      </div>
    </div>
  );
}

export default function RecipeList({ groups }: { groups: { category: string; items: RecipeCard[] }[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const current = groups.flatMap(g => g.items).find(i => i.id === openId) || null;
  return (
    <div className="space-y-6">
      {groups.map(g => (
        <section key={g.category}>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gold-soft">{g.category}</h2>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {g.items.map(r => (
              <li key={r.id}>
                <button type="button" onClick={() => setOpenId(r.id)} className="card block w-full overflow-hidden text-left transition active:scale-[.99] hover:border-gold/50">
                  <Photo r={r} className="aspect-[4/3] w-full" />
                  <div className="space-y-1.5 p-3">
                    <p className="line-clamp-2 font-display text-sm font-bold leading-snug text-white">{r.title}</p>
                    <Meta r={r} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {current && <Detail r={current} onClose={() => setOpenId(null)} />}
    </div>
  );
}
