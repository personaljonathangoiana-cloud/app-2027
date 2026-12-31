import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Avatar, PageHeader } from "@/components/ui";
import ChatThread from "@/components/chat-thread";
import ChatComposer from "@/components/chat-composer";
import { sendTrainerMessage } from "../actions";
import { isUuid } from "@/lib/forms";
import { waLink } from "@/lib/format";
import { rows, type Message } from "@/lib/types";

export const metadata = { title: "Conversa" };

export default async function ThreadPage({ params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params;
  if (!isUuid(studentId)) notFound();
  const { supabase } = await requireAdmin();
  const { data: st } = await supabase.from("students").select("id, full_name, phone").eq("id", studentId).maybeSingle();
  if (!st) notFound();
  await supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("student_id", studentId).eq("sender", "student").is("read_at", null);
  const { data } = await supabase.from("messages").select("*").eq("student_id", studentId).order("created_at").limit(300);
  return (
    <div className="mx-auto max-w-3xl animate-in">
      <PageHeader title={st.full_name} back="/admin/comunicacao" actions={<>
        <Link href={`/admin/alunos/${studentId}`} className="btn-ghost">Ver perfil</Link>
        {st.phone && <a href={waLink(st.phone, "")} target="_blank" rel="noreferrer" className="btn-ghost"><MessageCircle size={16} /> WhatsApp</a>}
      </>} />
      <div className="card flex h-[calc(100dvh-260px)] min-h-[min(420px,65dvh)] flex-col">
        <div className="flex items-center gap-3 border-b border-neutral-800 px-5 py-3"><Avatar name={st.full_name} size={36} /><p className="text-sm text-neutral-400">As mensagens aparecem na área do aluno no app.</p></div>
        <div className="flex flex-1 flex-col-reverse overflow-y-auto p-5"><div><ChatThread messages={rows<Message>(data)} me="trainer" /></div></div>
        <div className="border-t border-neutral-800 p-4"><ChatComposer action={sendTrainerMessage.bind(null, studentId)} /></div>
      </div>
    </div>
  );
}
