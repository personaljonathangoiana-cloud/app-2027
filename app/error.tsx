"use client";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-[70dvh] place-items-center p-6 text-center">
      <div className="card max-w-md p-8">
        <h1 className="font-display text-xl font-bold">Algo deu errado</h1>
        <p className="mt-2 text-sm text-neutral-400">Não foi possível carregar esta página. Verifique sua conexão e tente novamente.</p>
        <button onClick={reset} className="btn-gold mt-6 w-full">Tentar novamente</button>
      </div>
    </main>
  );
}
