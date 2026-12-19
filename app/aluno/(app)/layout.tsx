import { Suspense } from "react";
import { requireStudent } from "@/lib/student-session";
import { getTrainerForStudent } from "@/lib/student-data";
import { createServiceClient } from "@/lib/supabase/admin";
import StudentHeader from "@/components/student-header";
import StudentNav from "@/components/student-nav";
import Flash from "@/components/flash";
import PushGate from "@/components/push-gate";

export const dynamic = "force-dynamic";

export default async function StudentAppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireStudent();
  const trainer = await getTrainerForStudent(ctx.adminId);
  const { count: unseen } = await createServiceClient().from("student_notifications").select("id", { count: "exact", head: true })
    .eq("student_id", ctx.student.id).is("seen_at", null);
  return (
    <div className="min-h-screen pb-24">
      <StudentHeader brand={trainer.brand_name} subtitle={trainer.brand_subtitle} unseen={unseen || 0} />
      <Suspense fallback={null}><Flash /></Suspense>
      <main className="mx-auto max-w-lg px-4 pt-5">{children}</main>
      <StudentNav />
      <PushGate />
    </div>
  );
}
