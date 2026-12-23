import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Clock, Dumbbell, Play } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/forms";
import { muscleLabel } from "@/lib/muscles";
import { contractionLabel } from "@/lib/contraction";
import { templateCategoryLabel } from "@/lib/templates";
import { buildTemplateSheet } from "@/lib/templates-data";
import TemplateStart from "@/components/template-start";

export const metadata = { title: "Treino" };

export default async function StudentTemplate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const ctx = await requireStudent();
  const built = await buildTemplateSheet(createServiceClient(), id, ctx.adminId);
  if (!built || !built.template.active) notFound();
  const { template, items, plan } = built;
  return (
    <div className="space-y-4 animate-in">
      <Link href="/aluno/treinos" className="inline-flex items-center gap-1 text-xs text-neutral-400"><ChevronLeft size={14} /> Meus treinos</Link>
      <div>
        <span className="rounded-full border border-gold/50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gold-light">{templateCategoryLabel(template.category)}</span>
        <h1 className="mt-2 font-display text-2xl font-bold">{template.name}</h1>
        <p className="mt-1 flex items-center gap-3 text-xs text-neutral-400">
          <span className="inline-flex items-center gap-1"><Dumbbell size={12} /> {plan.items.length} exercícios</span>
          {plan.items.length > 0 && <span className="inline-flex items-center gap-1"><Clock size={12} /> ~{plan.minutes} min</span>}
        </p>
        {template.description && <p className="mt-2 whitespace-pre-line text-sm text-neutral-300">{template.description}</p>}
      </div>
      <TemplateStart plan={plan} label={ctx.student.full_name} className="btn-gold w-full justify-center py-3.5 text-base font-extrabold tracking-wide" />
      <ul className="space-y-3">
        {items.map((it, n) => {
          const ex = plan.items[n];
          const line = [ex.sets ? `${ex.sets} séries` : null, ex.reps ? (ex.isTime ? ex.reps : `${ex.reps} reps`) : null, ex.load, ex.rest ? `${ex.rest}s descanso` : null, ex.hz ? `HTZ ${ex.hz}` : null, contractionLabel(it.contraction_type)].filter(Boolean).join(" · ");
          const muscles = [...ex.primary, ...ex.secondary].map(muscleLabel).join(", ");
          return (
            <li key={it.id} className="card p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg gold-gradient font-display text-sm font-bold text-black">{n + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{ex.name}</p>
                  {line && <p className="text-xs text-neutral-300">{line}</p>}
                  {muscles && <p className="mt-0.5 text-xs text-neutral-500">{muscles}</p>}
                  {ex.instructions && <p className="mt-2 rounded-lg border border-gold/20 bg-gold/[.05] p-2.5 text-xs text-neutral-200">{ex.instructions}</p>}
                  {ex.videoUrl && (
                    <details className="mt-2">
                      <summary className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-gold-soft"><Play size={12} /> Ver vídeo</summary>
                      <video src={ex.videoUrl} controls playsInline preload="none" className="mt-2 w-full rounded-xl bg-black" />
                    </details>
                  )}
                  {!ex.videoUrl && ex.externalUrl && <a href={ex.externalUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-gold-soft"><Play size={12} /> Ver vídeo</a>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
