"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, User } from "lucide-react";
import { Monogram } from "@/components/brand";

/** Topo do app do aluno. Na tela inicial fica transparente sobre a foto; nas outras, fixo com fundo. */
export default function StudentHeader({ brand, subtitle, unseen }: { brand: string; subtitle: string; unseen: number }) {
  const path = usePathname();
  const home = path === "/aluno/inicio";
  return (
    <header className={`print:hidden ${home ? "absolute inset-x-0 top-0 z-30" : "sticky top-0 z-30 border-b border-gold/10 bg-black/90"}`} style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
        <Monogram size={46} />
        <span className="h-9 w-px shrink-0 bg-white/20" aria-hidden="true" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate font-display text-[13px] font-bold uppercase tracking-wide text-white">{brand}</p>
          <p className="truncate text-[10px] font-semibold uppercase tracking-[.16em] text-neutral-400">{subtitle}</p>
        </div>
        <Link href="/aluno/notificacoes" className="relative grid h-11 w-11 place-items-center rounded-full text-gold" aria-label="Notificações" title="Notificações">
          <Bell size={26} strokeWidth={1.7} />
          {unseen > 0 && <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{unseen > 9 ? "9+" : unseen}</span>}
        </Link>
        <Link href="/aluno/perfil" className="grid h-11 w-11 place-items-center rounded-full border-2 border-gold/80 bg-black/50 text-gold" aria-label="Meu perfil" title="Meu perfil"><User size={24} strokeWidth={1.8} /></Link>
      </div>
    </header>
  );
}
