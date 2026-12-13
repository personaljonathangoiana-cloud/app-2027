import { PageHeader } from "@/components/ui";
import StudentForm from "@/components/student-form";
import { createStudent } from "../actions";

export const metadata = { title: "Novo aluno" };

export default function NewStudentPage() {
  return (
    <div className="mx-auto max-w-3xl animate-in">
      <PageHeader title="Novo aluno" back="/admin/alunos" subtitle="Depois de salvar, você poderá gerar o código de acesso ao app." />
      <StudentForm action={createStudent} submitLabel="Cadastrar aluno" />
    </div>
  );
}
