import { requireStudent } from "@/lib/student-session";
import { getStudentPlans } from "@/lib/student-queries";
import { createServiceClient } from "@/lib/supabase/admin";
import { loadTemplateCards } from "@/lib/templates-data";
import StudentPlanList from "@/components/student-plan-list";
import StudentTemplateList from "@/components/student-template-list";

export const metadata = { title: "Meus treinos" };

export default async function StudentPlans({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const { cat = "" } = await searchParams;
  const ctx = await requireStudent();
  const [plans, templates] = await Promise.all([
    getStudentPlans(ctx.student.id),
    loadTemplateCards(createServiceClient(), { adminId: ctx.adminId, onlyActive: true }).catch(() => [])
  ]);
  return (
    <div className="space-y-4 animate-in">
      <h1 className="font-display text-2xl font-bold">Meus treinos</h1>
      <p className="text-sm text-neutral-400">Siga a sequência ou escolha outro treino. Toque em cada exercício para ver o vídeo e os músculos trabalhados.</p>
      <StudentPlanList plans={plans} />
      <StudentTemplateList templates={templates} cat={cat} />
    </div>
  );
}
