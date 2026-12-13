import { WifiOff } from "lucide-react";

export const metadata = { title: "Sem conexão" };
export const dynamic = "force-static";

export default function Offline() {
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div className="card max-w-sm p-8">
        <WifiOff className="mx-auto mb-4 text-gold" size={40} />
        <h1 className="font-display text-xl font-bold">Você está sem internet</h1>
        <p className="mt-2 text-sm text-neutral-400">Conecte-se para carregar seus treinos. Se estava no meio de um treino, seu progresso foi salvo neste aparelho.</p>
        <a href="/" className="btn-gold mt-6 w-full">Tentar novamente</a>
      </div>
    </main>
  );
}
