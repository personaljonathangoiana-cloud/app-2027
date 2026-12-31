import { MessageCircle, Megaphone } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { getTrainerForStudent } from "@/lib/student-data";
import ChatThread from "@/components/chat-thread";
import ChatComposer from "@/components/chat-composer";
import { sendStudentMessage } from "@/app/aluno/actions";
import { firstName, fmtDate, waLink } from "@/lib/format";
import { rows, type Announcement, type Message } from "@/lib/types";

export const metadata = { title: "Mensagens" };

export default async function StudentMessages() {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const trainer = await getTrainerForStudent(ctx.adminId);
  await db.from("messages").update({ read_at: new Date().toISOString() }).eq("student_id", ctx.student.id).eq("sender", "trainer").is("read_at", null);
  const [mRes, aRes] = await Promise.all([
    db.from("messages").select("id, student_id, sender, body, created_at, read_at").eq("student_id", ctx.student.id).order("created_at").limit(200),
    db.from("announcements").select("id, title, body, created_at, student_id").eq("admin_id", ctx.adminId).or(`student_id.is.null,student_id.eq.${ctx.student.id}`).order("created_at", { ascending: false }).limit(10)
  ]);
  const anns = rows<Announcement>(aRes.data);
  return (
    <div className="space-y-5 animate-in">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">Fale com {firstName(trainer.display_name)}</h1>
        {trainer.whatsapp && <a href={waLink(trainer.whatsapp, "Olá! ")} target="_blank" rel="noreferrer" className="btn-ghost btn-sm"><MessageCircle size={14} /> WhatsApp</a>}
      </div>
      <div className="card flex min-h-[50dvh] flex-col">
        <div className="flex-1 p-4"><ChatThread messages={rows<Message>(mRes.data)} me="student" /></div>
        <div className="border-t border-neutral-800 p-3"><ChatComposer action={sendStudentMessage} placeholder="Dúvidas, como foi o treino..." /></div>
      </div>
      {anns.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold"><Megaphone size={18} className="text-gold" /> Avisos</h2>
          <ul className="space-y-3">{anns.map(a => (
            <li key={a.id} className="card p-4"><p className="font-semibold">{a.title}</p><p className="mt-1 whitespace-pre-line text-sm text-neutral-300">{a.body}</p><p className="mt-2 text-[11px] text-neutral-500">{fmtDate(a.created_at)}</p></li>
          ))}</ul>
        </section>
      )}
    </div>
  );
}
