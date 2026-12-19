import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getStudentSession } from "@/lib/student-session";

export const dynamic = "force-dynamic";

/** Entrega uma única vez o código gerado no cadastro (cookie de 15 min) e apaga o cookie. */
export async function GET() {
  const ctx = await getStudentSession();
  if (!ctx) return NextResponse.json({ code: null }, { status: 401 });
  const jar = await cookies();
  const code = jar.get("jg_welcome")?.value || null;
  const res = NextResponse.json({ code: code && /^JG-[A-Z0-9]{4}$/.test(code) ? code : null }, { headers: { "Cache-Control": "no-store" } });
  if (code) res.cookies.set("jg_welcome", "", { path: "/", maxAge: 0 });
  return res;
}
