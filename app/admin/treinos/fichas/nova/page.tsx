import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import PlanFields from "@/components/plan-fields";
import { SubmitButton } from "@/components/confirm-button";
import { createPlan } from "../../actions";
import { rows } from "@/lib/types";

export const metadata = { title: "Nova ficha" };

export default async function NewPlanPage({ searchParams }: { searchParams: Promise<{ aluno?: string }> }) {
  const { aluno = "" } = await searchParams;
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("students").select("id, full_name").eq("status", "active").order("full_name");
  const students = rows<{ id: string; full_name: string }>(data);
  return (
    <div className="mx-auto max-w-3xl animate-in">
      <PageHeader title="Nova ficha de treino" back={aluno ? `/admin/alunos/${aluno}` : "/admin/treinos"} />
      {students.length === 0 ? (
        <div className="card p-6 text-center text-sm text-neutral-400">Cadastre um aluno antes de criar fichas. <Link href="/admin/alunos/novo" className="text-gold-soft">Cadastrar aluno</Link></div>
      ) : (
        <form action={createPlan} className="card space-y-5 p-5 sm:p-6">
          <label className="block"><span className="label">Aluno *</span>
            <select name="student_id" required defaultValue={aluno} className="input">
              <option value="" disabled>Selecione o aluno</option>
              {students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </select>
          </label>
          <PlanFields />
          <div className="flex justify-end"><SubmitButton>Criar ficha e adicionar exercícios</SubmitButton></div>
        </form>
      )}
    </div>
  );
}
