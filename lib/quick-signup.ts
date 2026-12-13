import "server-only";
import { createHmac, randomBytes } from "crypto";

export const INVITE_DAYS = 7;

function secret() {
  const s = process.env.STUDENT_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("Defina STUDENT_SESSION_SECRET com pelo menos 32 caracteres.");
  return s;
}

/** Token do link de cadastro (só o hash fica no banco). */
export function generateInviteToken() { return randomBytes(24).toString("base64url"); }
export function hashInviteToken(token: string) {
  return createHmac("sha256", secret()).update(`invite:${token}`).digest("hex");
}
export function isPlausibleInviteToken(token: string) { return /^[A-Za-z0-9_-]{20,60}$/.test(token); }
