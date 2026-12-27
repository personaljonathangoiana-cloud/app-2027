import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { focusLabel } from "@/lib/format";

export type StudentPlan = {
  key: string; planId: string; workoutNo: number; letter: string; name: string; planName: string | null; fullName: string;
  focus: string | null; day: string | null; count: number; lastDone: string | null; next: boolean;
};

export default function StudentPlanList({ plans }: { plans: StudentPlan[] }) {
  if (!plans.length) return <div className="card p-6 text-center text-sm text-neutral-400">Seu personal ainda não liberou fichas de treino. Elas aparecerão aqui. 💪</div>;
  const marked = plans.length > 1;
  return (
    <ul className="space-y-3">
      {plans.map(p => (
        <li key={p.key}>
          <Link href={`/aluno/treinos/${p.planId}?treino=${p.workoutNo}`} className={`card flex items-center gap-4 p-4 transition active:scale-[.99] hover:border-gold/40 ${marked && p.next ? "!border-gold/60" : ""}`}>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl gold-gradient font-display text-lg font-extrabold text-black">{p.letter}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{p.name}</p>
              {p.planName && <p className="truncate text-[11px] text-neutral-500">{p.planName}</p>}
              <p className="text-xs text-neutral-400">{focusLabel(p.focus)} · {p.count} {p.count === 1 ? "exercício" : "exercícios"}{p.day ? ` · ${p.day}` : ""}</p>
              {(p.lastDone || (marked && p.next)) && <p className="mt-0.5 text-[11px] text-gold-soft">{[marked && p.next ? "Próximo da sequência" : "", p.lastDone ? `Último: ${p.lastDone}` : ""].filter(Boolean).join(" · ")}</p>}
            </div>
            <ChevronRight className="shrink-0 text-gold" size={20} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
