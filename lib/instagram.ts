/** Extrai o @usuario de qualquer coisa que o aluno cole ("@ana.silva", "instagram.com/ana.silva?igsh=...", "ana silva"). */
export function cleanInstagram(input: string): string {
  let v = (input || "").trim();
  const m = v.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
  if (m) v = m[1];
  v = v.replace(/^@+/, "").replace(/\s+/g, "").toLowerCase().replace(/[^a-z0-9._]/g, "");
  return v.slice(0, 30);
}
export const isValidInstagram = (u: string) => /^[a-z0-9._]{1,30}$/.test(u) && !u.endsWith(".") && !u.includes("..");
