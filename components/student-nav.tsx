"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Home, Dumbbell, CalendarDays, User, FlaskConical, Apple } from "lucide-react";

const ITEMS = [
  { href: "/aluno/inicio", label: "Início", Icon: Home },
  { href: "/aluno/treinos", label: "Treinos", Icon: Dumbbell },
  { href: "/aluno/agenda", label: "Agenda", Icon: CalendarDays },
  { href: "/aluno/nutricao", label: "Nutrição", Icon: Apple },
  { href: "/aluno/ciencia", label: "Ciência", Icon: FlaskConical },
  { href: "/aluno/perfil", label: "Perfil", Icon: User }
];

export default function StudentNav() {
  const path = usePathname();
  // celular: enquanto o teclado está aberto, a barra inferior sai da frente do campo e do botão de enviar
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia("(pointer: coarse)").matches) return;
    const isField = (el: EventTarget | null) => el instanceof HTMLElement && (el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "range", "file", "color"].includes((el as HTMLInputElement).type)));
    let t: ReturnType<typeof setTimeout> | undefined;
    const on = (e: FocusEvent) => { if (isField(e.target)) { clearTimeout(t); setTyping(true); } };
    const off = () => { clearTimeout(t); t = setTimeout(() => setTyping(false), 150); };
    document.addEventListener("focusin", on); document.addEventListener("focusout", off);
    return () => { clearTimeout(t); document.removeEventListener("focusin", on); document.removeEventListener("focusout", off); };
  }, []);
  return (
    <nav className={`fixed inset-x-0 bottom-0 z-40 border-t border-gold/20 bg-black/95 print:hidden ${typing ? "hidden" : ""}`} style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="mx-auto grid max-w-lg grid-cols-6">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = path === href || path.startsWith(href + "/");
          return (
            <Link key={href} href={href} className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${active ? "text-gold-light" : "text-neutral-500"}`}>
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
