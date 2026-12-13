import { redirect } from "next/navigation";

export function s(fd: FormData, key: string, max = 5000) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
export function sOrNull(fd: FormData, key: string, max = 5000) { const v = s(fd, key, max); return v ? v : null; }
export function nOrNull(fd: FormData, key: string) {
  // Aceita "1.234,56", "1234,56" e "1234.56"
  const raw = s(fd, key).replace(/\s|R\$/g, "");
  const v = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
export function intOrNull(fd: FormData, key: string) { const n = nOrNull(fd, key); return n === null ? null : Math.round(n); }
export function list(fd: FormData, key: string) { return fd.getAll(key).filter((v): v is string => typeof v === "string" && v.length > 0); }
export function isUuid(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
export function isDate(v: string) { return /^\d{4}-\d{2}-\d{2}$/.test(v); }
/** Redireciona com uma mensagem de retorno (?ok= ou ?erro=) exibida como aviso. */
export function flash(path: string, message: string, kind: "ok" | "erro" = "ok"): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}${kind}=${encodeURIComponent(message)}`);
}
