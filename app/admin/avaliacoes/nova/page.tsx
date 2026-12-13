import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import AssessmentForm from "@/components/assessment-form";
import { createAssessment } from "../actions";
import { todayISO } from "@/lib/format";
import { rows } from "@/lib/types";

export const metadata = { title: "Nova avaliação" };

export default async function NewAssessmentPage({ searchParams }: { searchParams: Promise<{ aluno?: string }> }) {
  const { aluno = "" } = await searchParams;
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("students").select("id, full_name").eq("status", "active").order("full_name");
  return (
    <div className="mx-auto max-w-4xl animate-in">
      <PageHeader title="Nova avaliação física" back={aluno ? `/admin/avaliacoes?aluno=${aluno}` : "/admin/avaliacoes"} />
      <AssessmentForm action={createAssessment} students={rows<{ id: string; full_name: string }>(data)} defaultStudent={aluno} adminId={user.id} today={todayISO()} />
    </div>
  );
}
