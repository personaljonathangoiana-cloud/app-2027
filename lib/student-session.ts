import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, randomBytes, randomInt } from "crypto";
import { createServiceClient } from "@/lib/supabase/admin";

export const STUDENT_COOKIE = "jg_aluno";
const SESSION_DAYS = 30;
const RATE_WINDOW_MINUTES = 15;
const RATE_MAX_FAILS = 6;
const GLOBAL_MAX_FAILS = 40; // trava geral: protege o código curto contra tentativas vindas de muitos aparelhos
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sem 0/O, 1/I/L para evitar confusão

function secret() {
  const s = process.env.STUDENT_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("Defina STUDENT_SESSION_SECRET com pelo menos 32 caracteres.");
  return s;
}
function hmac(purpose: string, value: string) {
  return createHmac("sha256", secret()).update(`${purpose}:${value}`).digest("hex");
}

/** Gera o código curto JG-XXXX (4 caracteres). Vale por CODE_VALID_DAYS dias e tem limite global de tentativas. */
export const CODE_VALID_DAYS = 7;
export function generateAccessCode() {
  let s = "";
  for (let i = 0; i < 4; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `JG-${s}`;
}
function normalizeCode(input: string) {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return (raw.length === 6 || raw.length === 10) && raw.startsWith("JG") ? raw.slice(2) : raw;
}
// aceita o código curto (4) e os códigos longos antigos (8)
export function isPlausibleCode(input: string) { const n = normalizeCode(input).length; return n === 4 || n === 8; }
export function hashAccessCode(input: string) { return hmac("code", normalizeCode(input)); }
/** Pista exibida ao personal: nunca revela o código curto inteiro. */
export function codeHint(code: string) { const n = normalizeCode(code); return n.length <= 4 ? n.slice(-2) : n.slice(-4); }

/* ----------------------------- rate limiting ----------------------------- */
export async function clientIpHash() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "desconhecido";
  return hmac("ip", ip);
}
export async function isRateLimited(ipHash: string) {
  const db = createServiceClient();
  const since = new Date(Date.now() - RATE_WINDOW_MINUTES * 60_000).toISOString();
  const { count } = await db.from("access_attempts").select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash).eq("success", false).gte("created_at", since);
  if ((count || 0) >= RATE_MAX_FAILS) return true;
  const { count: all } = await db.from("access_attempts").select("id", { count: "exact", head: true }).eq("success", false).gte("created_at", since);
  return (all || 0) >= GLOBAL_MAX_FAILS;
}
export async function recordAttempt(ipHash: string, success: boolean) {
  await createServiceClient().from("access_attempts").insert({ ip_hash: ipHash, success });
}

/* -------------------------------- sessões -------------------------------- */
/** Cria a sessão do aluno e grava o cookie HttpOnly. Só pode ser chamada em Route Handler ou Server Action. */
export async function createStudentSession(studentId: string, adminId: string) {
  const token = randomBytes(32).toString("base64url");
  const h = await headers();
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const { error } = await createServiceClient().from("student_sessions").insert({
    student_id: studentId, admin_id: adminId, token_hash: hmac("session", token),
    user_agent: (h.get("user-agent") || "").slice(0, 300), expires_at: expires.toISOString()
  });
  if (error) throw new Error("Falha ao criar sessão");
  const jar = await cookies();
  jar.set(STUDENT_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires
  });
}

export type StudentContext = {
  sessionId: string;
  adminId: string;
  student: { id: string; full_name: string; goals: string | null; start_date: string | null };
};

/** Lê e valida a sessão do aluno a partir do cookie. Retorna null se inválida/expirada/revogada. */
export const getStudentSession = cache(async (): Promise<StudentContext | null> => {
  const jar = await cookies();
  const token = jar.get(STUDENT_COOKIE)?.value;
  if (!token || token.length < 30 || token.length > 100) return null;
  const db = createServiceClient();
  const { data } = await db.from("student_sessions")
    .select("id, admin_id, expires_at, revoked_at, last_seen_at, students(id, full_name, goals, start_date, status, admin_id)")
    .eq("token_hash", hmac("session", token)).maybeSingle();
  if (!data) return null;
  const sess = data as unknown as {
    id: string; admin_id: string; expires_at: string; revoked_at: string | null; last_seen_at: string;
    students: { id: string; full_name: string; goals: string | null; start_date: string | null; status: string; admin_id: string } | null;
  };
  if (sess.revoked_at || new Date(sess.expires_at) < new Date()) return null;
  if (!sess.students || sess.students.status !== "active" || sess.students.admin_id !== sess.admin_id) return null;
  if (Date.now() - new Date(sess.last_seen_at).getTime() > 10 * 60_000) {
    await db.from("student_sessions").update({ last_seen_at: new Date().toISOString() }).eq("id", sess.id);
  }
  const { id, full_name, goals, start_date } = sess.students;
  return { sessionId: sess.id, adminId: sess.admin_id, student: { id, full_name, goals, start_date } };
});

/** Use no início de toda página/ação da área do aluno. */
export async function requireStudent() {
  const ctx = await getStudentSession();
  if (!ctx) redirect("/aluno?sessao=expirada");
  return ctx;
}

export async function destroyStudentSession() {
  const ctx = await getStudentSession();
  if (ctx) await createServiceClient().from("student_sessions").update({ revoked_at: new Date().toISOString() }).eq("id", ctx.sessionId);
  (await cookies()).delete(STUDENT_COOKIE);
}
