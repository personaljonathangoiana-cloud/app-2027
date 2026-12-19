import { BellRing, Settings2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/confirm-button";
import PopupForm from "@/components/popup-form";
import { sendPopup, saveAutoPopups } from "./actions";
import { fmtDate } from "@/lib/format";
import { rows } from "@/lib/types";

export const metadata = { title: "Pop-ups" };

type Row = { id: string; title: string; kind: string; seen_at: string | null; created_at: string; students: { full_name: string } | null };
const KIND: Record<string, string> = { manual: "Manual", checkin: "Check-in", pagamento: "Cobrança", vencimento: "Vencimento", lembrete: "Lembrete", aviso: "Aviso" };

const AUTO: { name: string; title: string; text: string; field: "auto_checkin" | "auto_payments" | "auto_due" | "auto_remind_12h" | "notify_class_reminder" }[] = [
  { name: "auto_checkin", title: "Check-in de aula", text: "Quando você marca a aula como feita (ou registra um check-in).", field: "auto_checkin" },
  { name: "auto_payments", title: "Pagamentos", text: "Pagamento confirmado e nova cobrança lançada.", field: "auto_payments" },
  { name: "auto_due", title: "Vencimentos e pendências", text: "3 dias antes, no dia do vencimento e quando estiver em atraso.", field: "auto_due" },
  { name: "auto_remind_12h", title: "Lembrete 12 horas antes da aula", text: "Aviso automático com dia e horário da aula.", field: "auto_remind_12h" },
  { name: "notify_class_reminder", title: "Lembrete 1 hora antes da aula", text: "Aviso automático pouco antes de começar.", field: "notify_class_reminder" }
];

export default async function PopupsPage() {
  const { supabase, user } = await requireAdmin();
  const [stRes, setRes, recRes] = await Promise.all([
    supabase.from("students").select("id, full_name").eq("status", "active").order("full_name"),
    supabase.from("trainer_settings").select("auto_checkin, auto_payments, auto_due, auto_remind_12h, notify_class_reminder").eq("admin_id", user.id).maybeSingle(),
    supabase.from("student_notifications").select("id, title, kind, seen_at, created_at, students(full_name)").order("created_at", { ascending: false }).limit(30)
  ]);
  const students = rows<{ id: string; full_name: string }>(stRes.data);
  const st = (setRes.data || {}) as Record<string, boolean | null>;
  const recent = rows<Row>(recRes.data);
  return (
    <div className="animate-in">
      <PageHeader title="Pop-ups" subtitle="Notificações que aparecem no celular do aluno e na tela de notificações do app." />
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="space-y-5">
          <div className="card space-y-3 p-5 sm:p-6">
            <h3 className="card-title"><BellRing size={18} className="text-gold" /> Novo pop-up</h3>
            <PopupForm students={students} action={sendPopup} />
          </div>
          <div className="card overflow-hidden">
            <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Enviadas recentemente</p>
            {recent.length === 0 ? <p className="p-5 text-sm text-neutral-500">Nenhum pop-up enviado ainda.</p> : (
              <ul className="divide-y divide-neutral-900">
                {recent.map(n => (
                  <li key={n.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{n.title}</p>
                      <p className="truncate text-xs text-neutral-500">{n.students?.full_name || "Aluno"} · {KIND[n.kind] || "Aviso"} · {fmtDate(n.created_at, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${n.seen_at ? "bg-emerald-500/15 text-emerald-400" : "bg-neutral-800 text-neutral-400"}`}>{n.seen_at ? "Visto" : "Não visto"}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <form action={saveAutoPopups} className="card h-fit space-y-4 p-5 sm:p-6">
          <h3 className="card-title"><Settings2 size={18} className="text-gold" /> Pop-ups automáticos</h3>
          <p className="text-sm text-neutral-400">Enviados sozinhos pelo app. Desmarque o que não quiser.</p>
          <div className="space-y-3">
            {AUTO.map(a => (
              <label key={a.name} className="flex items-start gap-3 rounded-xl border border-neutral-800 p-3">
                <input type="checkbox" name={a.name} defaultChecked={st[a.field] !== false} className="mt-1" />
                <span><span className="block text-sm font-semibold">{a.title}</span><span className="block text-xs text-neutral-400">{a.text}</span></span>
              </label>
            ))}
          </div>
          <SubmitButton className="btn-gold">Salvar</SubmitButton>
          <p className="text-xs text-neutral-500">O aluno precisa tocar em “Ativar notificações” no app. No iPhone, o app precisa estar instalado na tela inicial.</p>
        </form>
      </div>
    </div>
  );
}
