"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Users, Dumbbell, CalendarDays, Wallet, ClipboardList, MessageSquare,
  ChartNoAxesCombined, BellRing, FlaskConical, Apple, Megaphone, Landmark, Settings, UserRound, Zap, Menu, X
} from "lucide-react";
import { BrandBlock } from "@/components/brand";

const LINKS = [
  { label: "Dashboard", href: "/admin", Icon: LayoutDashboard },
  { label: "Alunos", href: "/admin/alunos", Icon: Users },
  { label: "Treinos", href: "/admin/treinos", Icon: Dumbbell },
  { label: "Agenda", href: "/admin/agenda", Icon: CalendarDays },
  { label: "Financeiro", href: "/admin/financeiro", Icon: Wallet },
  { label: "Avaliações", href: "/admin/avaliacoes", Icon: ClipboardList },
  { label: "Comunicação", href: "/admin/comunicacao", Icon: MessageSquare },
  { label: "Campanhas", href: "/admin/campanhas", Icon: Megaphone },
  { label: "Nutrição", href: "/admin/nutricao", Icon: Apple },
  { label: "Ciência", href: "/admin/ciencia", Icon: FlaskConical },
  { label: "Pop-ups", href: "/admin/notificacoes", Icon: BellRing },
  { label: "DRE", href: "/admin/dre", Icon: Landmark },
  { label: "Relatórios", href: "/admin/relatorios", Icon: ChartNoAxesCombined },
  { label: "Configurações", href: "/admin/configuracoes", Icon: Settings }
];

function NavContent({ brand, subtitle, unread, onNavigate }: { brand: string; subtitle: string; unread: number; onNavigate?: () => void }) {
  const path = usePathname();
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));
  return (
    <div className="relative flex h-full flex-col">
      <div className="px-2 pb-6 pt-7"><BrandBlock name={brand} subtitle={subtitle} /></div>
      <nav className="flex-1 space-y-1">
        {LINKS.map(({ label, href, Icon }) => {
          const active = isActive(href);
          return (
            <Link key={href} href={href} onClick={onNavigate}
              className={`group flex items-center gap-3.5 rounded-xl px-4 py-3 text-[15px] transition ${active
                ? "btn-gold !justify-start !rounded-xl !px-4 !py-3 !text-[15px] font-semibold"
                : "text-neutral-300 hover:bg-white/[.04] hover:text-white"}`}>
              <Icon size={20} className={active ? "text-black" : "text-gold-soft"} strokeWidth={1.8} />
              <span className="flex-1">{label}</span>
              {href === "/admin/comunicacao" && unread > 0 && (
                <span className={`rounded-full px-1.5 text-[11px] font-bold ${active ? "bg-black/80 text-gold-light" : "bg-red-600 text-white"}`}>{unread}</span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="mt-6 space-y-6 pb-6">
        <Link href="/aluno" target="_blank" className="btn-outline w-full !py-3 text-[15px]"><UserRound size={19} /> Modo Aluno</Link>
        <div className="card flex items-center gap-3 p-4">
          <Zap className="shrink-0 fill-gold text-gold" size={30} />
          <div><p className="text-sm font-semibold">Performance</p><p className="text-[11px] text-neutral-400">em constante evolução</p></div>
        </div>
      </div>
    </div>
  );
}

type NavProps = { brand: string; subtitle: string; unread: number };

export function DesktopNav(props: NavProps) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[244px] shrink-0 overflow-y-auto border-r border-gold/15 bg-gradient-to-b from-[#0d0c0a] to-[#060606] px-4 lg:block">
      <div className="gold-streaks opacity-40" />
      <NavContent {...props} />
    </aside>
  );
}

export function MobileNav(props: NavProps) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);
  return (
    <>
      <button aria-label="Abrir menu" onClick={() => setOpen(true)} className="btn-ghost !p-2.5 lg:hidden"><Menu size={20} /></button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="animate-in absolute inset-y-0 left-0 w-[280px] max-w-[85vw] overflow-y-auto border-r border-gold/20 bg-[#0a0a0a] px-4" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
            <button aria-label="Fechar menu" onClick={() => setOpen(false)} className="tap absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-10 p-2 text-neutral-400"><X size={20} /></button>
            <NavContent {...props} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
