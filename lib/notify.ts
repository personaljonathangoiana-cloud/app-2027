import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { pushToStudents } from "@/lib/push";

export type NotifyKind = "manual" | "checkin" | "pagamento" | "vencimento" | "lembrete" | "aviso";
export type NotifyInput = { title: string; body: string; kind: NotifyKind; url?: string; ref?: string; push?: boolean; popup?: boolean };

export type AutoSettings = { checkin: boolean; payments: boolean; due: boolean; remind12: boolean; remind1: boolean };

/** Lê os 5 pop-ups automáticos do personal (tudo ligado por padrão). */
export async function getAutoSettings(adminId: string): Promise<AutoSettings> {
  try {
    const { data } = await createServiceClient().from("trainer_settings")
      .select("auto_checkin, auto_payments, auto_due, auto_remind_12h, notify_class_reminder").eq("admin_id", adminId).maybeSingle();
    const d = (data || {}) as Record<string, boolean | null>;
    return { checkin: d.auto_checkin !== false, payments: d.auto_payments !== false, due: d.auto_due !== false, remind12: d.auto_remind_12h !== false, remind1: d.notify_class_reminder !== false };
  } catch { return { checkin: true, payments: true, due: true, remind12: true, remind1: true }; }
}

/** Guarda o pop-up na tela de notificações do aluno e envia o push. Com `ref`, nunca repete o mesmo aviso. Nunca lança erro. */
export async function notifyStudents(adminId: string, studentIds: string[], n: NotifyInput): Promise<number> {
  try {
    const db = createServiceClient();
    const url = n.url || "/aluno/notificacoes";
    const targets: string[] = [];
    for (const sid of studentIds) {
      const { error } = await db.from("student_notifications").insert({ admin_id: adminId, student_id: sid, title: n.title, body: n.body, kind: n.kind, url, ref: n.ref ?? null, popup: n.popup !== false });
      if (!error) targets.push(sid); // 23505 = já enviado antes
    }
    if (!targets.length) return 0;
    if (n.push === false) return targets.length;
    return await pushToStudents(targets, { title: n.title, body: n.body, url, tag: n.ref || n.kind });
  } catch { return 0; }
}

export async function activeStudentIds(adminId: string): Promise<string[]> {
  const { data } = await createServiceClient().from("students").select("id").eq("admin_id", adminId).eq("status", "active");
  return ((data || []) as { id: string }[]).map(r => r.id);
}
