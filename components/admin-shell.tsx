import AdminInstallBanner from "@/components/admin-install-banner";
import Link from "next/link";
import { Suspense } from "react";
import { Bell, CalendarDays, LogOut } from "lucide-react";
import { requireAdmin, getSettings } from "@/lib/auth";
import BirthdayPopup from "@/components/birthday-popup";
import AlertPopup, { type PopupAlert } from "@/components/alert-popup";
import { upcomingBirthdays } from "@/lib/birthdays";
import { todayISO } from "@/lib/format";
import { DesktopNav, MobileNav } from "@/components/admin-nav";
import Flash from "@/components/flash";
import { initials, TZ } from "@/lib/format";

export default async function AdminShell({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireAdmin();
  const settings = await getSettings();
  const { count: unread } = await supabase.from("messages").select("id", { count: "exact", head: true })
    .eq("admin_id", user.id).eq("sender", "student").is("read_at", null);
  const { count: alerts } = await supabase.from("admin_alerts").select("id", { count: "exact", head: true }).eq("admin_id", user.id).is("read_at", null);
  const bell = (unread || 0) + (alerts || 0);
  const { data: renewRows } = await supabase.from("admin_alerts").select("id, title, body, url").eq("admin_id", user.id).eq("kind", "renovacao").is("read_at", null).gte("created_at", new Date(Date.now() - 5 * 86_400_000).toISOString()).order("created_at", { ascending: false }).limit(5);
  const todayStr = todayISO();
  const { data: bdRows } = await supabase.from("students").select("id, full_name, birth_date").eq("status", "active").not("birth_date", "is", null).limit(2000);
  const bdays = upcomingBirthdays((bdRows || []) as { id: string; full_name: string; birth_date: string | null }[], todayStr, 7).filter(b => b.daysUntil === 7 || b.daysUntil === 1 || b.daysUntil === 0);
  const today = new Date().toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: TZ })
    .replace(/^\w/, c => c.toUpperCase()).replace(".", "").replace(/ de (\w)/, (_m, c: string) => ` de ${c.toUpperCase()}`);
  const nav = { brand: settings.brand_name, subtitle: settings.brand_subtitle, unread: unread || 0 };

  return (
    <div className="min-h-dvh lg:flex">
      <DesktopNav {...nav} />
      <div className="relative min-w-0 flex-1">
        <div className="gold-streaks opacity-60" />
        <div aria-hidden="true" style={{ height: "env(safe-area-inset-top)" }} />
        <header className="relative z-10 flex items-center justify-between gap-4 px-4 pb-2 pt-5 sm:px-6 lg:px-8 lg:pt-7">
          <div className="flex min-w-0 items-center gap-3">
            <MobileNav {...nav} />
            <div className="min-w-0">
              <h1 className="truncate font-display text-2xl font-bold sm:text-[32px]">Olá, {settings.display_name}!</h1>
              <p className="hidden text-[15px] text-neutral-300 sm:block">Aqui está um resumo da sua jornada hoje.</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3 sm:gap-5">
            <div className="hidden items-center gap-2.5 text-sm text-neutral-200 md:flex">
              <CalendarDays size={20} className="text-gold-soft" /> {today}
            </div>
            <div className="hidden h-9 w-px bg-gold/25 md:block" />
            <Link href="/admin/comunicacao" aria-label="Mensagens e alertas" className="relative p-1.5">
              <Bell size={24} className="fill-gold/90 text-gold" />
              {!!bell && <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{bell}</span>}
            </Link>
            <Link href="/admin/configuracoes" title={user.email || ""} className="grid h-11 w-11 place-items-center rounded-full border-2 border-gold/70 bg-gradient-to-br from-[#2a2112] to-black font-display text-sm font-bold text-gold-light">
              {initials(settings.display_name)}
            </Link>
            <form action="/auth/signout" method="post">
              <button className="btn-ghost !p-2.5" aria-label="Sair" title="Sair"><LogOut size={17} /></button>
            </form>
          </div>
        </header>
        <Suspense fallback={null}><Flash /></Suspense>
        <main className="relative z-10 mx-auto max-w-[1600px] px-4 pb-10 pt-4 sm:px-6 lg:px-8"><AdminInstallBanner /><AlertPopup items={(renewRows || []) as PopupAlert[]} /><BirthdayPopup items={bdays} year={Number(todayStr.slice(0, 4))} />{children}</main>
      </div>
    </div>
  );
}
