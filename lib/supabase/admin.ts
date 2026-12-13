import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente com a chave service_role. Ignora RLS — use SOMENTE no servidor,
 * e sempre filtrando pelo student_id/admin_id obtido de uma sessão validada.
 */
export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase não configurado: defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
