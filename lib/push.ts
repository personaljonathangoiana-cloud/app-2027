import "server-only";
import webpush from "web-push";
import { createServiceClient } from "@/lib/supabase/admin";

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

let configured = false;
function configure() {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://jgperformance.vercel.app", pub, priv);
  configured = true;
  return true;
}

/** Envia a notificação para todos os aparelhos dos alunos. Nunca lança erro (notificar não pode quebrar a ação principal). */
export async function pushToStudents(studentIds: string[], payload: PushPayload): Promise<number> {
  try {
    if (!studentIds.length || !configure()) return 0;
    const db = createServiceClient();
    const { data } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("student_id", studentIds);
    const subs = (data || []) as { id: string; endpoint: string; p256dh: string; auth: string }[];
    const body = JSON.stringify({ title: payload.title, body: payload.body, url: payload.url || "/aluno/inicio", tag: payload.tag });
    const dead: string[] = [];
    let sent = 0;
    await Promise.allSettled(subs.map(async s => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 86_400, urgency: "high" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.id); // aparelho desinstalou/revogou
      }
    }));
    if (dead.length) await db.from("push_subscriptions").delete().in("id", dead);
    return sent;
  } catch { return 0; }
}

/** Todos os alunos ativos de um personal. */
export async function pushToAllStudentsOf(adminId: string, payload: PushPayload): Promise<number> {
  try {
    const { data } = await createServiceClient().from("students").select("id").eq("admin_id", adminId).eq("status", "active");
    return pushToStudents(((data || []) as { id: string }[]).map(r => r.id), payload);
  } catch { return 0; }
}
