import { requireStudent } from "@/lib/student-session";
import { getStudentPlans } from "@/lib/student-queries";
import { createServiceClient } from "@/lib/supabase/admin";
import { loadTemplateCards } from "@/lib/templates-data";
import StudentPlanList from "@/components/student-plan-list";
import StudentTemplateList from "@/components/student-template-list";
import StartWorkout from "@/components/start-workout";
import { buildStartPlans } from "@/lib/start-workout-data";
import { remotePlanIds } from "@/lib/remote-training";
import type { ServerSupabase } from "@/lib/auth";

export const metadata = { title: "Meus treinos" };

export default async function StudentPlans({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const { cat = "" } = await searchParams;
  const ctx = await requireStudent();
  const db = createServiceClient();
  const [plans, templates, remoteIds] = await Promise.all([
    getStudentPlans(ctx.student.id),
    loadTemplateCards(db, { adminId: ctx.adminId, onlyActive: true }).catch(() => []),
    remotePlanIds(db, ctx.student.id).catch(() => new Set<string>())
  ]);
  // treino à distância: cartão para iniciar o treino e registrar séries, cargas e repetições
  const remotePlans = remoteIds.size ? (await buildStartPlans(db as unknown as ServerSupabase, ctx.student.id).catch(() => [])).filter(p => remoteIds.has(p.planId)) : [];
  return (
    <div className="space-y-4 animate-in">
      <h1 className="font-display text-2xl font-bold">Meus treinos</h1>
      <p className="text-sm text-neutral-400">Siga a sequência ou escolha outro treino. Toque em cada exercício para ver o vídeo e os músculos trabalhados.</p>
      {remotePlans.length > 0 && <StartWorkout remote studentId={ctx.student.id} studentName={ctx.student.full_name} plans={remotePlans} todayCheckin={null} newPlanHref="/aluno/treinos" />}
      <StudentPlanList plans={plans} />
      <StudentTemplateList templates={templates} cat={cat} />
    </div>
  );
}
