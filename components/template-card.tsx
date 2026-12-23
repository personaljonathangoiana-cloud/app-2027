import Link from "next/link";
import { Clock, Dumbbell } from "lucide-react";
import TemplateThumb from "@/components/template-thumb";
import { templateCategoryLabel } from "@/lib/templates";
import type { TemplateCardData } from "@/lib/templates-data";

/** Card com miniatura de um treino da biblioteca. */
export default function TemplateCard({ t, href, inactive }: { t: TemplateCardData; href: string; inactive?: boolean }) {
  return (
    <Link href={href} className={`group card overflow-hidden transition active:scale-[.99] hover:border-gold/50 ${inactive ? "opacity-60" : ""}`}>
      <div className="relative flex h-52 flex-col items-center overflow-hidden" style={{ background: "radial-gradient(80% 90% at 50% 25%, rgba(214,168,79,.22), transparent 70%), linear-gradient(180deg,#14110b,#0a0a0a)" }}>
        <span className="mt-3 shrink-0 self-start ml-3 rounded-full border border-gold/50 bg-black/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gold-light">{templateCategoryLabel(t.category)}</span>
        <TemplateThumb id={t.id} primary={t.primary} secondary={t.secondary} className="min-h-0 flex-1 w-auto py-2 transition duration-500 group-hover:scale-105" />
        {inactive && <span className="absolute right-3 top-3 rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-neutral-300">Oculto</span>}
      </div>
      <div className="p-4">
        <p className="truncate font-display text-base font-bold text-white">{t.name}</p>
        <p className="mt-1 flex items-center gap-3 text-xs text-neutral-400">
          <span className="inline-flex items-center gap-1"><Dumbbell size={12} /> {t.count} exercícios</span>
          {t.count > 0 && <span className="inline-flex items-center gap-1"><Clock size={12} /> ~{t.minutes} min</span>}
        </p>
      </div>
    </Link>
  );
}
