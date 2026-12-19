import Link from "next/link";
import { Bell } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { fmtDate } from "@/lib/format";

export const metadata = { title: "Notificações" };

type N = { id: string; title: string; body: string; url: string; seen_at: string | null; created_at: string };

export default async function StudentNotifications() {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const { data } = await db.from("student_notifications").select("id, title, body, url, seen_at, created_at").eq("student_id", ctx.student.id).order("created_at", { ascending: false }).limit(60);
  const list = (data || []) as N[];
  await db.from("student_notifications").update({ seen_at: new Date().toISOString() }).eq("student_id", ctx.student.id).is("seen_at", null);
  return (
    <div className="space-y-5 animate-in">
      <h1 className="flex items-center gap-2 font-display text-2xl font-bold"><Bell size={22} className="text-gold" /> Notificações</h1>
      {list.length === 0 ? <div className="card p-6 text-center text-sm text-neutral-400">Nenhuma notificação por enquanto.</div> : (
        <ul className="space-y-3">
          {list.map(n => (
            <li key={n.id}>
              <Link href={n.url && n.url !== "/aluno/notificacoes" ? n.url : "#"} className={`card block p-4 ${n.seen_at ? "" : "border-gold/50"}`}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1"><p className="font-semibold">{n.title}</p><p className="mt-1 whitespace-pre-line text-sm text-neutral-300">{n.body}</p></div>
                  {!n.seen_at && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-gold" />}
                </div>
                <p className="mt-2 text-[11px] text-neutral-500">{fmtDate(n.created_at, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
