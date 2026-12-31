import Link from "next/link";
export default function NotFound() {
  return (
    <main className="grid min-h-[70dvh] place-items-center p-6 text-center">
      <div><p className="font-display text-6xl font-extrabold gold-gradient-text">404</p><p className="mt-2 text-neutral-400">Página não encontrada.</p><Link href="/" className="btn-outline mt-6">Voltar ao início</Link></div>
    </main>
  );
}
