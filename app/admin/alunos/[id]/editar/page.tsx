import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import StudentForm from "@/components/student-form";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteStudent, updateStudent } from "../../actions";
import { isUuid } from "@/lib/forms";
import { row, type Student } from "@/lib/types";

export const metadata = { title: "Editar aluno" };

export default async function EditStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("students").select("*").eq("id", id).maybeSingle();
  const student = row<Student>(data);
  if (!student) notFound();
  return (
    <div className="mx-auto max-w-3xl animate-in">
      <PageHeader title={`Editar: ${student.full_name}`} back={`/admin/alunos/${id}`} />
      <StudentForm action={updateStudent.bind(null, id)} student={student} submitLabel="Salvar alterações" />
      <form action={deleteStudent.bind(null, id)} className="card mt-8 flex flex-wrap items-center justify-between gap-3 border-red-900/50 p-5">
        <div><p className="font-semibold text-red-300">Excluir aluno</p><p className="text-xs text-neutral-400">Remove o aluno e todos os treinos, pagamentos, avaliações e mensagens. Não pode ser desfeito.</p></div>
        <ConfirmButton message={`Excluir ${student.full_name} e TODOS os dados vinculados? Esta ação não pode ser desfeita.`}>Excluir definitivamente</ConfirmButton>
      </form>
    </div>
  );
}
