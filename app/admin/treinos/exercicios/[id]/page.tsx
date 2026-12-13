import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import ExerciseForm from "@/components/exercise-form";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteExercise, updateExercise } from "../../actions";
import { isUuid } from "@/lib/forms";
import { row, type Exercise } from "@/lib/types";

export const metadata = { title: "Editar exercício" };

export default async function EditExercisePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("exercises").select("*").eq("id", id).maybeSingle();
  const ex = row<Exercise>(data);
  if (!ex) notFound();
  let preview: string | null = null;
  if (ex.video_path) {
    const { data: signed } = await supabase.storage.from("exercise-videos").createSignedUrl(ex.video_path, 3600);
    preview = signed?.signedUrl || null;
  }
  return (
    <div className="animate-in">
      <PageHeader title={ex.name} back="/admin/treinos/exercicios" actions={
        <form action={deleteExercise.bind(null, id)}><ConfirmButton message={`Excluir o exercício “${ex.name}”?`}>Excluir</ConfirmButton></form>
      } />
      <ExerciseForm action={updateExercise.bind(null, id)} exercise={ex} adminId={user.id} videoPreviewUrl={preview} submitLabel="Salvar alterações" />
    </div>
  );
}
