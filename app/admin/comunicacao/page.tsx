import Link from "next/link";
import { BellRing, Megaphone, MessageSquare, Trash2, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Avatar, EmptyState, PageHeader } from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/confirm-button";
import { createAnnouncement, deleteAnnouncement, markAlertRead, markAllAlertsRead } from "./actions";
import { fmtDate } from "@/lib/format";
import { rows, type Announcement } from "@/lib/types";

export const metadata = { title: "Comunicação" };

type Msg = { id: string; student_id: string; sender: string; body: string; created_at: string; read_at: string | null; students: { full_name: string } | null };

export default async function CommunicationPage() {
  const { supabase } = await requireAdmin();
  const [alertRes, msgRes, annRes, stRes] = await Promise.all([
    supabase.from("admin_alerts").select("id, title, body, url, created_at").is("read_at", null).order("created_at", { ascending: false }).limit(30),
    supabase.from("messages").select("id, student_id, sender, body, created_at, read_at, students(full_name)").order("created_at", { ascending: false }).limit(400),
    supabase.from("announcements").select("*, students(full_name)").order("created_at", { ascending: false }).limit(30),
    supabase.from("students").select("id, full_name").eq("status", "active").order("full_name")
  ]);
  const alerts = rows<{ id: string; title: string; body: string | null; url: string | null; created_at: string }>(alertRes.data);
  const conv = new Map<string, { name: string; last: Msg; unread: number }>();
  for (const m of rows<Msg>(msgRes.data)) {
    const c = conv.get(m.student_id) || { name: m.students?.full_name || "Aluno", last: m, unread: 0 };
    if (m.sender === "student" && !m.read_at) c.unread++;
    conv.set(m.student_id, c);
  }
  const conversations = [...conv.entries()];
  const announcements = rows<Announcement>(annRes.data);
  const students = rows<{ id: string; full_name: string }>(stRes.data);
  const withoutConv = students.filter(s => !conv.has(s.id));

  return (
    <div className="animate-in">
      <PageHeader title="Comunicação" subtitle="Mensagens com os alunos e avisos que aparecem no app deles." />
      {alerts.length > 0 && (
        <div className="card card-glow mb-5 overflow-hidden border-gold/40">
          <div className="flex items-center justify-between gap-2 border-b border-neutral-800 px-5 py-4">
            <p className="flex items-center gap-2 font-semibold"><BellRing size={18} className="text-gold" /> Alertas ({alerts.length})</p>
            <form action={markAllAlertsRead}><button className="btn-ghost btn-sm">Marcar todos como lidos</button></form>
          </div>
          <ul className="divide-y divide-neutral-900">
            {alerts.map(a => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{a.title}</p>
                  {a.body && <p className="text-sm text-neutral-300">{a.body}</p>}
                  <p className="text-[11px] text-neutral-500">{fmtDate(a.created_at, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</p>
                </div>
                {a.url && <Link href={a.url} className="btn-outline btn-sm">Abrir aluno</Link>}
                <form action={markAlertRead.bind(null, a.id)}><button className="btn-ghost btn-sm">Entendi</button></form>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-[1fr_440px]">
        <div className="card overflow-hidden">
          <p className="flex items-center gap-2 border-b border-neutral-800 px-5 py-4 font-semibold"><MessageSquare size={18} className="text-gold" /> Conversas</p>
          {conversations.length === 0 ? <EmptyState Icon={MessageSquare} title="Nenhuma conversa ainda" text="Quando um aluno enviar uma mensagem pelo app (ou você iniciar uma), ela aparece aqui." /> : (
            <ul className="divide-y divide-neutral-900">
              {conversations.map(([sid, c]) => (
                <li key={sid}>
                  <Link href={`/admin/comunicacao/${sid}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-white/[.02]">
                    <Avatar name={c.name} size={42} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2"><p className="truncate font-semibold">{c.name}</p><span className="shrink-0 text-[11px] text-neutral-500">{fmtDate(c.last.created_at, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span></div>
                      <p className={`truncate text-sm ${c.unread ? "font-medium text-white" : "text-neutral-500"}`}>{c.last.sender === "trainer" ? "Você: " : ""}{c.last.body}</p>
                    </div>
                    {c.unread > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-red-600 px-1.5 text-xs font-bold">{c.unread}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {withoutConv.length > 0 && (
            <form action="/admin/comunicacao/nova" className="flex gap-2 border-t border-neutral-800 p-4">
              <select name="aluno" required defaultValue="" className="input flex-1"><option value="" disabled>Iniciar conversa com...</option>{withoutConv.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select>
              <button className="btn-outline">Abrir</button>
            </form>
          )}
        </div>

        <div className="space-y-4">
          <form action={createAnnouncement} className="card card-glow space-y-3 p-5">
            <h3 className="card-title"><Megaphone size={18} className="text-gold" /> Novo aviso</h3>
            <select name="student_id" defaultValue="" className="input"><option value="">📢 Todos os alunos</option>{students.map(s => <option key={s.id} value={s.id}>Somente: {s.full_name}</option>)}</select>
            <input name="title" required maxLength={120} className="input" placeholder="Título (ex.: Feriado de Natal)" />
            <textarea name="body" required maxLength={3000} className="input" placeholder="Mensagem do aviso" />
            <SubmitButton className="btn-gold w-full" pendingText="Publicando...">Publicar aviso</SubmitButton>
          </form>
          <div className="card p-5">
            <h3 className="card-title mb-3">Avisos publicados</h3>
            {announcements.length === 0 ? <p className="text-sm text-neutral-500">Nenhum aviso publicado.</p> : (
              <ul className="space-y-3">
                {announcements.map(a => (
                  <li key={a.id} className="rounded-xl border border-neutral-800 bg-black/40 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div><p className="font-semibold">{a.title}</p><p className="mt-0.5 flex items-center gap-1 text-[11px] text-neutral-500"><Users size={11} /> {a.students?.full_name || "Todos"} · {fmtDate(a.created_at)}</p></div>
                      <form action={deleteAnnouncement.bind(null, a.id)}><ConfirmButton className="btn-ghost !p-1.5" message="Remover este aviso?"><Trash2 size={13} /></ConfirmButton></form>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm text-neutral-300">{a.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
