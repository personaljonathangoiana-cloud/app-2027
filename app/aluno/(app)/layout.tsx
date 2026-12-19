import { Suspense } from "react";
import Link from "next/link";
import { Bell, LogOut } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { getTrainerForStudent } from "@/lib/student-data";
import { createServiceClient } from "@/lib/supabase/admin";
import { Monogram } from "@/components/brand";
import StudentNav from "@/components/student-nav";
import Flash from "@/components/flash";
import PushGate from "@/components/push-gate";

export const dynamic = "force-dynamic";

export default async function StudentAppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireStudent();
  const trainer = await getTrainerForStudent(ctx.adminId);
  const { count } = await createServiceClient().from("messages").select("id", { count: "exact", head: true })
    .eq("student_id", ctx.student.id).eq("sender", "trainer").is("read_at", null);
  const { count: unseen } = await createServiceClient().from("student_notifications").select("id", { count: "exact", head: true })
    .eq("student_id", ctx.student.id).is("seen_at", null);
  return (
    <div className="min-h-screen pb-24">
      <header className="sticky top-0 z-30 border-b border-gold/10 bg-black/80 backdrop-blur-lg" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-2.5">
          <Monogram size={40} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-display text-[13px] font-bold uppercase gold-gradient-text">{trainer.brand_name}</p>
            <p className="text-[10px] uppercase tracking-[.2em] text-neutral-400">{trainer.brand_subtitle}</p>
          </div>
          <Link href="/aluno/notificacoes" className="btn-ghost relative !p-2" aria-label="Notificações" title="Notificações">
            <Bell size={16} />{(unseen || 0) > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-red-500" />}
          </Link>
          <form action="/api/student/logout" method="post">
            <button className="btn-ghost !p-2" aria-label="Sair" title="Sair"><LogOut size={16} /></button>
          </form>
        </div>
      </header>
      <Suspense fallback={null}><Flash /></Suspense>
      <main className="mx-auto max-w-lg px-4 pt-5">{children}</main>
      <StudentNav unread={count || 0} />
      <PushGate />
    </div>
  );
}
