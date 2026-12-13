import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { focusLabel } from "@/lib/format";

export type StudentPlan = { id: string; name: string; focus: string | null; weekday: string | null; workout_plan_items: { count: number }[] };

export default function StudentPlanList({ plans, lastDone }: { plans: StudentPlan[]; lastDone: Map<string, string> }) {
  if (!plans.length) return <div className="card p-6 text-center text-sm text-neutral-400">Seu personal ainda não liberou fichas de treino. Elas aparecerão aqui. 💪</div>;
  return (
    <ul className="space-y-3">
      {plans.map(p => (
        <li key={p.id}>
          <Link href={`/aluno/treinos/${p.id}`} className="card flex items-center gap-4 p-4 transition active:scale-[.99] hover:border-gold/40">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl gold-gradient font-display text-lg font-extrabold text-black">
              {p.name.replace(/^treino\s*/i, "").slice(0, 1).toUpperCase() || "T"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{p.name}</p>
              <p className="text-xs text-neutral-400">{focusLabel(p.focus)} · {p.workout_plan_items?.[0]?.count ?? 0} exercícios{p.weekday ? ` · ${p.weekday}` : ""}</p>
              {lastDone.get(p.id) && <p className="mt-0.5 text-[11px] text-gold-soft">Último: {lastDone.get(p.id)}</p>}
            </div>
            <ChevronRight className="text-gold" size={20} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
