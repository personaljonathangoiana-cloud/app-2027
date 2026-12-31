import { effectivePrice, promoActive, type Pack } from "@/lib/marmitas";
import { money, todayISO } from "@/lib/format";
import type { StorePack } from "@/components/marmitas-store";

/** Packs no formato da loja (preço por marmita, economia entre packs). Valores iguais para aluno e público. */
export function toStorePacks(rows: Pack[]): StorePack[] {
  const today = todayISO();
  const eff = (p: Pack) => effectivePrice(p, today);
  const unit = (p: Pack) => eff(p) / p.quantity;
  const maxUnit = Math.max(0, ...rows.map(unit));
  return rows.map(p => {
    const save = maxUnit > 0 ? Math.round((1 - unit(p) / maxUnit) * 100) : 0;
    const saveAmt = maxUnit * p.quantity - eff(p);
    const onPromo = promoActive(p, today);
    return { id: p.id, name: p.name, quantity: p.quantity, price: eff(p), priceLabel: money(eff(p), true), oldPriceLabel: onPromo ? money(p.price, true) : null, promoPct: onPromo ? Math.round((1 - eff(p) / Number(p.price)) * 100) : 0, promoUntil: onPromo ? p.promo_until || null : null, unitLabel: money(unit(p), true), description: p.description, photoUrl: p.photo_url, kcal: p.kcal, protein: p.protein_g, menu: p.menu, badge: p.badge || (p.featured ? "Destaque" : null), featured: p.featured, custom: !!p.custom, savePct: !onPromo && save >= 3 ? save : 0, saveLabel: !onPromo && save >= 3 && saveAmt > 0.005 ? money(saveAmt, true) : null };
  });
}
