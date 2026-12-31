import type { Pack } from "@/lib/marmitas";
import { money } from "@/lib/format";
import type { StorePack } from "@/components/marmitas-store";

/** Packs no formato da loja (preço por marmita, economia entre packs). Valores iguais para aluno e público. */
export function toStorePacks(rows: Pack[]): StorePack[] {
  const unit = (p: Pack) => Number(p.price) / p.quantity;
  const maxUnit = Math.max(0, ...rows.map(unit));
  return rows.map(p => {
    const save = maxUnit > 0 ? Math.round((1 - unit(p) / maxUnit) * 100) : 0;
    const saveAmt = maxUnit * p.quantity - Number(p.price);
    return { id: p.id, name: p.name, quantity: p.quantity, price: Number(p.price), priceLabel: money(p.price, true), unitLabel: money(unit(p), true), description: p.description, photoUrl: p.photo_url, kcal: p.kcal, protein: p.protein_g, menu: p.menu, badge: p.badge || (p.featured ? "Destaque" : null), featured: p.featured, custom: !!p.custom, savePct: save >= 3 ? save : 0, saveLabel: save >= 3 && saveAmt > 0.005 ? money(saveAmt, true) : null };
  });
}
