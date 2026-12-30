import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Clock, Dumbbell } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/forms";
import { contractionLabel } from "@/lib/contraction";
import { templateCategoryLabel } from "@/lib/templates";
import { buildTemplateSheet } from "@/lib/templates-data";
import TemplateStart from "@/components/template-start";
import WorkoutRunner from "@/components/workout-runner";
import { finishTemplateWorkout } from "@/app/aluno/actions";
import { isCardio } from "@/lib/cardio";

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
        <span className="rounded-full border border-gold/50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-light">{templateCategoryLabel(template.category)}</span>
        <h1 className="mt-2 font-display text-2xl font-bold">{template.name}</h1>
        <p className="mt-1 flex items-center gap-3 text-xs text-neutral-400">
          <span className="inline-flex items-center gap-1"><Dumbbell size={12} /> {plan.items.length} exercícios</span>
          {plan.items.length > 0 && <span className="inline-flex items-center gap-1"><Clock size={12} /> ~{plan.minutes} min</span>}
        </p>
        {template.description && <p className="mt-2 whitespace-pre-line text-sm text-neutral-300">{template.description}</p>}
      </div>
      <TemplateStart plan={plan} label={ctx.student.full_name} className="btn-gold w-full justify-center py-3.5 text-base font-extrabold tracking-wide" />
      <WorkoutRunner mode="track" planId={`modelo-${template.id}`} planName={template.name} notes={null} action={finishTemplateWorkout.bind(null, template.id)}
        items={plan.items.map((ex, n) => ({
          id: ex.itemId, exerciseId: ex.exerciseId, name: ex.name, description: ex.description, equipment: ex.equipment, cardio: isCardio(ex.category),
          extra: [ex.hz ? `HTZ ${ex.hz}` : null, contractionLabel(items[n]?.contraction_type)].filter(Boolean).join(" · ") || undefined,
          sets: ex.sets, reps: ex.reps, load: ex.load, rest: ex.rest, instructions: ex.instructions, videoUrl: ex.videoUrl, externalUrl: ex.externalUrl,
          primary: ex.primary, secondary: ex.secondary, stabilizer: ex.stabilizer, lastLoad: null
        }))} />
    </div>
  );
}
