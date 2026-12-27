import Link from "next/link";
import { Plus, Dumbbell, ChevronRight } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Avatar, EmptyState, PageHeader } from "@/components/ui";
import TreinosTabs from "@/components/treinos-tabs";
import { focusLabel } from "@/lib/format";
import { workoutsLabel } from "@/lib/plan-workouts";
import { rows } from "@/lib/types";

export const metadata = { title: "Treinos" };

type PlanRow = { id: string; name: string; focus: string | null; workouts: number | null; active: boolean | null; student_id: string; students: { full_name: string; status: string } | null; workout_plan_items: { count: number }[] };

export default async function PlansPage() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("workout_plans")
    .select("id, name, focus, workouts, active, student_id, students(full_name, status), workout_plan_items(count)")
    .order("sort_order").order("name");
  const plans = rows<PlanRow>(data).filter(p => p.students?.status !== "inactive");
  const byStudent = new Map<string, { name: string; plans: PlanRow[] }>();
  for (const p of plans) {
    const g = byStudent.get(p.student_id) || { name: p.students?.full_name || "Aluno", plans: [] };
    g.plans.push(p); byStudent.set(p.student_id, g);
  }
  const groups = [...byStudent.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
  return (
    <div className="animate-in">
      <PageHeader title="Treinos" subtitle="Fichas individuais com séries, repetições, carga, descanso e vídeo."
        actions={<Link href="/admin/treinos/fichas/nova" className="btn-gold"><Plus size={17} /> Nova ficha</Link>} />
      <TreinosTabs active="fichas" />
      {groups.length === 0 ? (
        <div className="card"><EmptyState Icon={Dumbbell} title="Nenhuma ficha criada" text="Primeiro cadastre exercícios na biblioteca; depois crie a ficha de cada aluno com os treinos A, B, C...."
          action={<div className="flex gap-2"><Link href="/admin/treinos/exercicios" className="btn-ghost btn-sm">Biblioteca</Link><Link href="/admin/treinos/fichas/nova" className="btn-gold btn-sm"><Plus size={14} /> Nova ficha</Link></div>} /></div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.map(([sid, g]) => (
            <div key={sid} className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <Link href={`/admin/alunos/${sid}`} className="flex items-center gap-3 hover:text-gold-light"><Avatar name={g.name} size={36} /><span className="font-semibold">{g.name}</span></Link>
                <Link href={`/admin/treinos/fichas/nova?aluno=${sid}`} className="btn-ghost btn-sm"><Plus size={13} /> Ficha</Link>
              </div>
              <ul className="divide-y divide-neutral-800">
                {g.plans.map(p => (
                  <li key={p.id}>
                    <Link href={`/admin/treinos/fichas/${p.id}`} className="flex items-center gap-3 py-3 hover:text-gold-light">
                      <span className="grid h-9 w-9 place-items-center rounded-lg bg-gold/10 font-display text-sm font-bold text-gold-light">{p.name.replace(/^treino\s*/i, "").slice(0, 2).toUpperCase() || "T"}</span>
                      <div className="flex-1"><p className="font-medium">{p.name}</p><p className="text-xs text-neutral-500">{focusLabel(p.focus)} · {workoutsLabel(p)} · {p.workout_plan_items?.[0]?.count ?? 0} exercícios</p></div>
                      {!p.active && <span className="badge-gray">Inativa</span>}
                      <ChevronRight size={16} className="text-neutral-600" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
