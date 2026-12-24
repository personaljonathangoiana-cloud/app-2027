import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { BrandBlock } from "@/components/brand";
import { PUBLIC_BRAND } from "@/lib/brand";
import TrialScheduler from "@/components/trial-scheduler";
import { getTrialDays, TRIAL_MARK } from "@/lib/trial-slots";

export const metadata = { title: "Aula experimental" };
export const dynamic = "force-dynamic";

export default async function AgendarExperimental() {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const { data: inv } = await db.from("student_invites").select("id").eq("student_id", ctx.student.id).eq("trial", true).limit(1).maybeSingle();
  if (!inv) redirect("/aluno/inicio");
  const { data: ex } = await db.from("appointments").select("starts_at").eq("student_id", ctx.student.id).neq("status", "cancelled").ilike("notes", `%${TRIAL_MARK}%`).limit(1).maybeSingle();
  const done = ex ? new Date((ex as { starts_at: string }).starts_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : null;
  const days = done ? [] : await getTrialDays(db, ctx.adminId);
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden p-5" style={{ paddingTop: "calc(env(safe-area-inset-top) + 20px)" }}>
      <div className="gold-streaks" />
      <div className="card card-glow relative w-full max-w-md p-6 animate-in">
        <BrandBlock name={PUBLIC_BRAND.name} subtitle={PUBLIC_BRAND.subtitle} />
        <div className="mt-5"><TrialScheduler days={days} done={done} /></div>
      </div>
    </main>
  );
}
