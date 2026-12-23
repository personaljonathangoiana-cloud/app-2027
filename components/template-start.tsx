"use client";
import { Play } from "lucide-react";
import StartWorkout from "@/components/start-workout";
import type { SheetPlan } from "@/lib/start-workout-data";

/** Botão "Começar treino" da biblioteca de treinos: só mostra os exercícios (sem check-in nem registro de cargas). */
export default function TemplateStart({ plan, label, className = "btn-gold justify-center py-3 text-base font-extrabold tracking-wide" }: { plan: SheetPlan; label: string; className?: string }) {
  if (plan.items.length === 0) return null;
  return (
    <StartWorkout viewOnly studentId={`modelo-${plan.id}`} studentName={label} plans={[plan]} todayCheckin={null} newPlanHref="#"
      trigger={open => <button type="button" onClick={open} className={className}><Play size={18} className="fill-current" /> COMEÇAR TREINO</button>} />
  );
}
