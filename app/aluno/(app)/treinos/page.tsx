import { requireStudent } from "@/lib/student-session";
import { getStudentPlans } from "@/lib/student-queries";
import StudentPlanList from "@/components/student-plan-list";

export const metadata = { title: "Meus treinos" };

export default async function StudentPlans() {
  const ctx = await requireStudent();
  const { plans, lastDone } = await getStudentPlans(ctx.student.id);
  return (
    <div className="space-y-4 animate-in">
      <h1 className="font-display text-2xl font-bold">Meus treinos</h1>
      <p className="text-sm text-neutral-400">Escolha a ficha do dia. Toque em cada exercício para ver o vídeo e os músculos trabalhados.</p>
      <StudentPlanList plans={plans} lastDone={lastDone} />
    </div>
  );
}
