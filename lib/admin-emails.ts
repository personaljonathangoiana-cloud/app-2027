/** Lista de e-mails autorizados no painel (variável ADMIN_EMAILS). Sem lista = qualquer usuário do Supabase Auth. */
export function isAllowedAdmin(email?: string | null) {
  const list = (process.env.ADMIN_EMAILS || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!list.length) return true;
  return !!email && list.includes(email.toLowerCase());
}
