import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Recebe o link de e-mail do Supabase (redefinição de senha) e cria a sessão. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") || "/admin";
  const safeNext = next.startsWith("/admin") ? next : "/admin";
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext, url.origin));
  }
  return NextResponse.redirect(new URL("/login?erro=link-invalido", url.origin));
}
