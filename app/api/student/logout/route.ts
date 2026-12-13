import { NextResponse } from "next/server";
import { destroyStudentSession } from "@/lib/student-session";

export async function POST(request: Request) {
  await destroyStudentSession();
  return NextResponse.redirect(new URL("/aluno", request.url), { status: 303 });
}
