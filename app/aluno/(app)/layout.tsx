import { Suspense } from "react";
import { requireStudent } from "@/lib/student-session";
import { getTrainerForStudent } from "@/lib/student-data";
import { createServiceClient } from "@/lib/supabase/admin";
import StudentHeader from "@/components/student-header";
import StudentNav from "@/components/student-nav";
import Flash from "@/components/flash";
import SwUpdateListener from "@/components/sw-update-listener";
import PushGate from "@/components/push-gate";
import NotificationPopup, { type PopupItem } from "@/components/notification-popup";

export const dynamic = "force-dynamic";

export default async function StudentAppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireStudent();
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [trainer, { data: fresh, count: unseen }] = await Promise.all([getTrainerForStudent(ctx.adminId), createServiceClient().from("student_notifications").select("id, title, body, url, ref, kind", { count: "exact" })
    .eq("student_id", ctx.student.id).is("seen_at", null).eq("popup", true).gte("created_at", since).order("created_at", { ascending: true }).limit(5)]);
  return (
    <div className="min-h-dvh pb-24" style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}>
      <StudentHeader brand={trainer.brand_name} subtitle={trainer.brand_subtitle} unseen={unseen || 0} />
      <Suspense fallback={null}><Flash /></Suspense>
      <main className="mx-auto max-w-lg px-4 pt-5">{children}</main>
      <StudentNav />
      <SwUpdateListener />
      <PushGate />
      <NotificationPopup items={(fresh || []) as PopupItem[]} />
    </div>
  );
}
