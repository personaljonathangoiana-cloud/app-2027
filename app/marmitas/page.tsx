import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/admin";
import MarmitasStore from "@/components/marmitas-store";
import { toStorePacks } from "@/lib/marmita-packs";
import { deliveryFee, getCardOptions } from "@/lib/marmita-order";
import type { Dish, Pack } from "@/lib/marmitas";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Marmitas Fitness JG", description: "Packs de marmitas fitness prontas. Peça com Pix ou cartão.", robots: { index: true, follow: true } };

export default async function PublicMarmitas() {
  const db = createServiceClient();
  const { data: part } = await db.from("nutrition_partner").select("admin_id, enabled, status, title, subtitle").eq("enabled", true).eq("status", "aberto").limit(1).maybeSingle();
  const pt = part as { admin_id: string; title: string; subtitle: string | null } | null;
  let packs: Pack[] = [], dishes: Dish[] = [], fee = 10, cardOpts: { n: number; pct: number }[] = [], whatsapp: string | null = null;
  if (pt) {
    const [{ data: pd }, { data: st }, { data: dd }] = await Promise.all([
      db.from("nutrition_packs").select("*").eq("admin_id", pt.admin_id).eq("active", true).order("sort_order").order("quantity"),
      db.from("trainer_settings").select("whatsapp").eq("admin_id", pt.admin_id).maybeSingle(),
      db.from("nutrition_dishes").select("id, name, detail, sort_order, active").eq("admin_id", pt.admin_id).eq("active", true).order("sort_order").order("created_at")
    ]);
    dishes = (dd || []) as Dish[];
    packs = (pd || []) as Pack[];
    whatsapp = (st as { whatsapp: string | null } | null)?.whatsapp || null;
    fee = await deliveryFee(pt.admin_id);
    cardOpts = await getCardOptions(pt.admin_id);
  }
  const wa = whatsapp ? `https://wa.me/55${whatsapp.replace(/\D/g, "").replace(/^55/, "")}` : null;
  return (
    <main className="mx-auto min-h-dvh max-w-lg space-y-6 px-4 pb-16 pt-10">
      <header className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/jg-logo.png" alt="JG Performance" width={96} height={75} className="mx-auto h-auto w-24" />
        <h1 className="gold-text mt-4 font-serif text-3xl font-bold">{pt?.title || "Marmitas Fitness JG"}</h1>
        <p className="mt-2 text-sm text-neutral-400">{pt?.subtitle || "Packs de marmitas saudáveis, prontas para a sua semana."}</p>
      </header>
      {packs.length > 0
        ? <MarmitasStore packs={toStorePacks(packs.filter(p => !p.custom))} customPacks={toStorePacks(packs.filter(p => p.custom))} dishes={dishes.map(d => ({ id: d.id, name: d.name, detail: d.detail }))} orders={[]} deliveryFee={fee} cardOptions={cardOpts} publicMode />
        : <div className="card p-6 text-center text-sm text-neutral-400">Os pedidos estão fechados no momento. Volte em breve!</div>}
      {wa && <p className="text-center text-sm text-neutral-500">Dúvidas? <a href={wa} className="text-gold-light underline">Chame no WhatsApp</a></p>}
    </main>
  );
}
