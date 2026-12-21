import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAllowedAdmin } from "@/lib/admin-emails";

const STUDENT_COOKIE = "jg_aluno";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Área do aluno: checagem rápida do cookie (a validação real é feita no servidor em cada página/ação).
  if (pathname.startsWith("/aluno/") && !request.cookies.get(STUDENT_COOKIE)) {
    return NextResponse.redirect(new URL("/aluno", request.url));
  }
  if (pathname.startsWith("/aluno")) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet: { name: string; value: string; options: CookieOptions }[]) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      }
    } }
  );
  const { data: { user } } = await supabase.auth.getUser();
  const allowed = !!user && isAllowedAdmin(user.email);
  // verificação em duas etapas: se o admin ativou, a sessão precisa estar no nível aal2
  let mfaOk = true;
  if (allowed) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") mfaOk = false;
  }
  if (pathname.startsWith("/admin") && allowed && !mfaOk) return NextResponse.redirect(new URL("/login", request.url));
  if (pathname.startsWith("/admin") && !allowed) {
    const url = new URL("/login", request.url);
    if (user) url.searchParams.set("erro", "nao-autorizado");
    return NextResponse.redirect(url);
  }
  if (pathname === "/login" && allowed && mfaOk) return NextResponse.redirect(new URL("/admin", request.url));
  return response;
}

export const config = { matcher: ["/admin/:path*", "/login", "/aluno/:path*"] };
