import { Lock } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { MEDALS, TIERS, progress } from "@/lib/gamification";
import LevelCard from "@/components/level-card";
import XpCard from "@/components/xp-card";

export const metadata = { title: "Conquistas" };
export const dynamic = "force-dynamic";

export default async function Conquistas() {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const { count } = await db.from("student_checkins").select("id", { count: "exact", head: true }).eq("student_id", ctx.student.id).eq("is_trial", false);
  const n = count || 0, p = progress(n);
  return (
    <div className="space-y-6 animate-in">
      <h1 className="font-display text-2xl font-bold">Conquistas</h1>
      <XpCard count={n} href="/aluno/conquistas" />
      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-gold-soft">Medalhas</h2>
        <div className="grid grid-cols-3 gap-2.5">
          {MEDALS.map(m => {
            const got = m.at <= n;
            return (
              <div key={m.at} className={`rounded-2xl border p-3 text-center ${got ? "border-gold/50 bg-gold/10" : "border-white/10 bg-white/[.02]"}`}>
                <div className={`mx-auto grid h-14 w-14 place-items-center rounded-full ${got ? "gold-gradient text-black" : "bg-neutral-800 text-neutral-600"}`}>{got ? <span className="font-display text-xl font-bold">{m.at}</span> : <Lock size={18} />}</div>
                <p className={`mt-2 text-xs font-semibold ${got ? "text-gold-soft" : "text-neutral-500"}`}>{m.at} aulas</p>
                <p className="text-[10px] text-neutral-500">{got ? `+${m.xp} XP` : `faltam ${m.at - n}`}</p>
              </div>
            );
          })}
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-gold-soft">Minhas cartas · {p.cards.length}/{TIERS.length}</h2>
        <div className="grid grid-cols-2 gap-3">
          {TIERS.map(t => <LevelCard key={t.level} tier={t} locked={t.level > p.level} />)}
        </div>
        <p className="mt-3 text-center text-[11px] text-neutral-500">Cada aula vale 30 XP. A cada 150 XP você sobe um nível, e as medalhas dão XP extra.</p>
      </section>
    </div>
  );
}
