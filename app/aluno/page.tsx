import { redirect } from "next/navigation";
import StudentCodeForm from "@/components/student-code-form";
import { BrandBlock } from "@/components/brand";
import { PUBLIC_BRAND } from "@/lib/brand";
import InstallGuide from "@/components/install-guide";
import { getStudentSession } from "@/lib/student-session";

export const metadata = { title: "Área do aluno" };

export default async function StudentLogin({ searchParams }: { searchParams: Promise<{ sessao?: string }> }) {
  const { sessao } = await searchParams;
  if (await getStudentSession()) redirect("/aluno/inicio");
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden p-5">
      <div className="gold-streaks" />
      <div className="card card-glow relative w-full max-w-md p-8 text-center animate-in">
        <BrandBlock name={PUBLIC_BRAND.name} subtitle={PUBLIC_BRAND.subtitle} />
        <h1 className="mt-7 font-display text-2xl font-bold">Área do aluno</h1>
        <p className="mb-7 mt-2 text-sm text-neutral-400">Digite o código individual que você recebeu do seu personal.</p>
        {sessao === "expirada" && <p className="mb-4 rounded-xl border border-amber-800/50 bg-amber-950/30 p-3 text-sm text-amber-200">Sua sessão terminou. Digite o código novamente.</p>}
        <div className="mb-5"><InstallGuide compact /></div>
        <StudentCodeForm />
        <p className="mt-6 text-xs text-neutral-500">Não tem o código? Fale com seu personal trainer.</p>
      </div>
    </main>
  );
}
