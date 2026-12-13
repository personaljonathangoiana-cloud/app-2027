/** Monograma "JG" dourado + nome da marca, no estilo da referência. */
export function Monogram({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.72} viewBox="0 0 100 72" aria-hidden="true">
      <defs>
        <linearGradient id="jg-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F8E2A8" />
          <stop offset=".45" stopColor="#D6A84F" />
          <stop offset=".75" stopColor="#9E7128" />
          <stop offset="1" stopColor="#F1CE7A" />
        </linearGradient>
      </defs>
      <text x="50" y="56" textAnchor="middle" fontSize="62" fontWeight="800" fill="url(#jg-gold)"
        style={{ fontFamily: "var(--font-montserrat), sans-serif", letterSpacing: "-4px" }}>JG</text>
      <rect x="4" y="34" width="30" height="4.5" rx="2" fill="url(#jg-gold)" />
    </svg>
  );
}

export function BrandBlock({ name, subtitle, compact = false }: { name: string; subtitle: string; compact?: boolean }) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? "gap-1" : "gap-2"}`}>
      <Monogram size={compact ? 52 : 76} />
      <div>
        <p className={`font-display font-extrabold uppercase tracking-wide gold-gradient-text ${compact ? "text-sm" : "text-[17px]"}`}>{name}</p>
        <p className="text-[10px] font-semibold uppercase tracking-[.28em] text-neutral-300">{subtitle}</p>
      </div>
    </div>
  );
}
