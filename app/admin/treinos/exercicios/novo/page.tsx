import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import ExerciseForm from "@/components/exercise-form";
import { createExercise } from "../../actions";

export const metadata = { title: "Novo exercício" };

export default async function NewExercisePage() {
  const { user } = await requireAdmin();
  return (
    <div className="animate-in">
      <PageHeader title="Novo exercício" back="/admin/treinos/exercicios" />
      <ExerciseForm action={createExercise} adminId={user.id} submitLabel="Salvar exercício" />
    </div>
  );
}
