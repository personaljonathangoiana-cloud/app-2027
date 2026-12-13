"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Dumbbell, TrendingUp, MessageCircle } from "lucide-react";

const ITEMS = [
  { href: "/aluno/inicio", label: "Início", Icon: Home },
  { href: "/aluno/treinos", label: "Treinos", Icon: Dumbbell },
  { href: "/aluno/evolucao", label: "Evolução", Icon: TrendingUp },
  { href: "/aluno/mensagens", label: "Mensagens", Icon: MessageCircle }
];

export default function StudentNav({ unread }: { unread: number }) {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/20 bg-black/90 backdrop-blur-lg" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="mx-auto grid max-w-lg grid-cols-4">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = path === href || path.startsWith(href + "/");
          return (
            <Link key={href} href={href} className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${active ? "text-gold-light" : "text-neutral-500"}`}>
              {active && <span className="absolute top-0 h-0.5 w-10 rounded-full gold-gradient" />}
              <Icon size={22} strokeWidth={active ? 2.2 : 1.7} />
              {label}
              {href === "/aluno/mensagens" && unread > 0 && <span className="absolute right-[calc(50%-20px)] top-1.5 h-2.5 w-2.5 rounded-full bg-red-500" />}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
