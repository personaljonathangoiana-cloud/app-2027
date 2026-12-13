import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowDown, ArrowUp, ChevronLeft } from "lucide-react";
import { STATUS_LABEL } from "@/lib/format";

export function PageHeader({ title, subtitle, back, actions }: { title: string; subtitle?: string; back?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {back && <Link href={back} className="mb-2 inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-gold-light"><ChevronLeft size={14} /> Voltar</Link>}
        <p className="text-[11px] font-semibold uppercase tracking-[.25em] text-gold-soft">Gestão</p>
        <h2 className="mt-1 font-display text-2xl font-bold sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-neutral-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Trend({ value, suffix = "%" }: { value: number; suffix?: string }) {
  const up = value >= 0;
  return (
    <span className={`inline-flex items-center gap-1 text-[15px] font-semibold ${up ? "text-emerald-400" : "text-red-400"}`}>
      {up ? <ArrowUp size={16} strokeWidth={2.5} /> : <ArrowDown size={16} strokeWidth={2.5} />}{up ? "+" : ""}{value}{suffix}
    </span>
  );
}

export function StatCard({ label, value, trend, Icon, href }: { label: string; value: string; trend?: number; Icon: LucideIcon; href?: string }) {
  const body = (
    <div className="card card-glow flex h-full items-center gap-5 p-5 transition hover:border-gold/35">
      <div className="grid h-16 w-16 shrink-0 place-items-center"><Icon size={46} className="fill-gold/90 text-gold" strokeWidth={1.4} /></div>
      <div className="min-w-0">
        <p className="text-[15px] text-neutral-200">{label}</p>
        <p className="mt-0.5 font-display text-[30px] font-bold leading-tight">{value}</p>
        {trend !== undefined && <Trend value={trend} />}
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function EmptyState({ Icon, title, text, action }: { Icon: LucideIcon; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="grid place-items-center gap-3 px-6 py-14 text-center">
      <div className="icon-tile !h-14 !w-14"><Icon size={26} /></div>
      <p className="font-semibold">{title}</p>
      {text && <p className="max-w-sm text-sm text-neutral-400">{text}</p>}
      {action}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const cls = status === "active" || status === "paid" || status === "confirmed" ? "badge-green"
    : status === "overdue" || status === "cancelled" ? "badge-red"
    : status === "completed" ? "badge-blue" : status === "pending" ? "badge-gold" : "badge-gray";
  return <span className={cls}>{STATUS_LABEL[status] || status}</span>;
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const ini = name.trim().split(/\s+/).map(p => p[0]).filter(Boolean);
  const text = ((ini[0] || "") + (ini.length > 1 ? ini[ini.length - 1] : "")).toUpperCase();
  return (
    <div style={{ width: size, height: size, fontSize: size * 0.36 }}
      className="grid shrink-0 place-items-center rounded-full border border-gold/50 bg-gradient-to-br from-[#3a2c14] via-[#1a150c] to-black font-display font-bold text-gold-light">
      {text}
    </div>
  );
}

export function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="label">{label}</span>{children}</label>;
}

export function Tabs({ items, active }: { items: { href: string; label: string; key: string }[]; active: string }) {
  return (
    <div className="mb-6 flex flex-wrap gap-1.5 rounded-xl border border-neutral-800 bg-black/40 p-1.5">
      {items.map(i => <Link key={i.key} href={i.href} className={i.key === active ? "tab-active" : "tab"}>{i.label}</Link>)}
    </div>
  );
}
