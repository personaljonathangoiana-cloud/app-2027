/** Logo "JG" (imagem oficial) + nome da marca. */
export function Monogram({ size = 64 }: { size?: number }) {
  const w = Math.round(size * 1.15);
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/jg-logo.png" alt="JG" width={w} height={Math.round(w * 0.787)} style={{ width: w, height: "auto" }} />;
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
