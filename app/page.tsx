import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { Dumbbell, ShieldCheck } from "lucide-react";
import { BrandBlock } from "@/components/brand";
import { PUBLIC_BRAND } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";
import { isAllowedAdmin } from "@/lib/admin-emails";

export default async function Home() {
  // Aluno com sessão salva vai direto para os treinos (útil quando o app é aberto pela tela inicial)
  if ((await cookies()).get("jg_aluno")) redirect("/aluno/inicio");
  // Personal já logado (ex.: app aberto pela tela inicial) vai direto ao painel
  try {
    const { data: { user } } = await (await createClient()).auth.getUser();
    if (user && isAllowedAdmin(user.email)) redirect("/admin");
  } catch (e) { if (e && typeof e === "object" && "digest" in e) throw e; }
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden p-5">
      <div className="gold-streaks" />
      <div className="relative w-full max-w-md text-center animate-in">
        <BrandBlock name={PUBLIC_BRAND.name} subtitle={PUBLIC_BRAND.subtitle} />
        <h1 className="mt-8 font-display text-3xl font-extrabold uppercase leading-tight">
          <span className="gold-gradient-text">Disciplina</span><br /><span className="text-xl font-semibold text-neutral-200">é o que conecta você aos seus objetivos</span>
        </h1>
        <div className="mt-10 space-y-3">
          <Link href="/aluno" className="btn-gold w-full !py-4 text-base"><Dumbbell size={20} /> Sou aluno</Link>
          <Link href="/login" className="btn-outline w-full !py-4 text-base"><ShieldCheck size={20} /> Sou o personal</Link>
        </div>
      </div>
    </main>
  );
}
