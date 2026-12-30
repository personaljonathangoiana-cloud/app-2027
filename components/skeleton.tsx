/** Blocos cinza no lugar do branco enquanto a tela carrega (mesmo formato do conteúdo final). */
const base = "animate-pulse rounded-lg bg-white/[.06]";

export function SkeletonLine({ className = "h-4 w-full" }: { className?: string }) {
  return <div className={`${base} ${className}`} />;
}

export function SkeletonHeader() {
  return (
    <div className="mb-6 space-y-2">
      <SkeletonLine className="h-3 w-20" />
      <SkeletonLine className="h-8 w-56" />
    </div>
  );
}

export function SkeletonStats({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card flex items-center gap-5 p-5">
          <div className={`${base} h-14 w-14 shrink-0 !rounded-full`} />
          <div className="flex-1 space-y-2"><SkeletonLine className="h-3 w-24" /><SkeletonLine className="h-7 w-32" /></div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonList({ rows = 6, avatar = true }: { rows?: number; avatar?: boolean }) {
  return (
    <div className="card divide-y divide-white/5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          {avatar && <div className={`${base} h-10 w-10 shrink-0 !rounded-full`} />}
          <div className="flex-1 space-y-2"><SkeletonLine className="h-4 w-2/5" /><SkeletonLine className="h-3 w-3/5" /></div>
          <SkeletonLine className="h-6 w-16" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card space-y-3 p-5"><SkeletonLine className="h-4 w-1/3" /><SkeletonLine className="h-3 w-full" /><SkeletonLine className="h-3 w-4/5" /></div>
      ))}
    </div>
  );
}

/** Esqueleto de uma página de lista do admin (cabeçalho + lista). */
export function AdminListSkeleton({ rows = 7 }: { rows?: number }) {
  return (<div role="status" aria-busy="true" aria-label="Carregando"><SkeletonHeader /><SkeletonList rows={rows} /></div>);
}

/** Esqueleto de uma página de números do admin (cabeçalho + cartões + bloco). */
export function AdminStatsSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Carregando">
      <SkeletonHeader />
      <SkeletonStats />
      <div className="mt-6"><SkeletonCards count={2} /></div>
    </div>
  );
}

/** Esqueleto de uma tela do aluno (celular). */
export function StudentSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Carregando" className="space-y-4">
      <div className="card space-y-3 p-5"><SkeletonLine className="h-5 w-1/2" /><SkeletonLine className="h-3 w-3/4" /><SkeletonLine className="h-11 w-full" /></div>
      <SkeletonCards count={3} />
    </div>
  );
}
