"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Dumbbell, TrendingUp, CalendarDays, User, FlaskConical, Apple } from "lucide-react";

const ITEMS = [
  { href: "/aluno/inicio", label: "Início", Icon: Home },
  { href: "/aluno/treinos", label: "Treinos", Icon: Dumbbell },
  { href: "/aluno/agenda", label: "Agenda", Icon: CalendarDays },
  { href: "/aluno/evolucao", label: "Evolução", Icon: TrendingUp },
  { href: "/aluno/nutricao", label: "Nutrição", Icon: Apple },
  { href: "/aluno/ciencia", label: "Ciência", Icon: FlaskConical },
  { href: "/aluno/perfil", label: "Perfil", Icon: User }
];

export default function StudentNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/20 bg-black/95" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="mx-auto grid max-w-lg grid-cols-7">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = path === href || path.startsWith(href + "/");
          return (
            <Link key={href} href={href} className={`relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium ${active ? "text-gold-light" : "text-neutral-500"}`}>
              {active && <span className="absolute top-0 h-0.5 w-10 rounded-full gold-gradient" />}
              <Icon size={22} strokeWidth={active ? 2.2 : 1.7} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
