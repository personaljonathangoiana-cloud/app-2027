import Link from "next/link";
import LoginForm from "@/components/login-form";
import { BrandBlock } from "@/components/brand";
import { PUBLIC_BRAND } from "@/lib/brand";

export const metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden p-5">
      <div className="gold-streaks" />
      <div className="card card-glow relative w-full max-w-md p-8 animate-in">
        <div className="mb-8"><BrandBlock name={PUBLIC_BRAND.name} subtitle={PUBLIC_BRAND.subtitle} /></div>
        <p className="mb-6 text-center text-sm text-neutral-400">Painel administrativo</p>
        {erro === "nao-autorizado" && <p className="mb-4 rounded-xl border border-red-900/60 bg-red-950/40 p-3 text-sm text-red-200">Este e-mail não tem permissão para acessar o painel.</p>}
        {erro === "link-invalido" && <p className="mb-4 rounded-xl border border-red-900/60 bg-red-950/40 p-3 text-sm text-red-200">Link expirado ou inválido. Solicite um novo.</p>}
        <LoginForm />
        <div className="mt-6 border-t border-neutral-800 pt-5 text-center text-sm">
          <Link href="/aluno" className="text-gold-soft hover:text-gold-light">Sou aluno → entrar com meu código</Link>
        </div>
      </div>
    </main>
  );
}
