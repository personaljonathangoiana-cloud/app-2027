import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import PartnerCard, { type PartnerData } from "@/components/partner-card";
import MarmitasStore, { type StoreOrder, type StorePack } from "@/components/marmitas-store";
import { pixPayload } from "@/lib/pix";
import { settleByNsu } from "@/lib/infinitepay";
import { toStorePacks } from "@/lib/marmita-packs";
import { deliveryFee, getCardOptions } from "@/lib/marmita-order";
import { money } from "@/lib/format";
import { choicesLabel, type Dish, type Order, type Pack } from "@/lib/marmitas";
import ScienceList, { type ScienceCard } from "@/components/science-list";
import { NUTRITION_CATEGORIES } from "@/lib/nutrition";
import Link from "next/link";
import RecipeList, { type RecipeCard } from "@/components/recipe-list";
import { RECIPE_CATEGORIES } from "@/lib/recipes";

export const metadata = { title: "Nutrição" };
export const dynamic = "force-dynamic";

type Row = { id: string; category: string; title: string; summary: string | null; body: string | null; video_path: string | null; video_url: string | null; source_url: string | null };

export default async function StudentNutrition({ searchParams }: { searchParams: Promise<{ aba?: string; pago?: string; order_nsu?: string; slug?: string; transaction_nsu?: string }> }) {
  const { aba, pago, order_nsu, slug, transaction_nsu } = await searchParams;
  const receitas = aba === "receitas";
  const ctx = await requireStudent();
  const db = createServiceClient();
  // volta do pagamento: confirma na InfinitePay (caso o aviso automático ainda não tenha chegado)
  let paidNow = false;
  if (order_nsu && slug && transaction_nsu) paidNow = (await settleByNsu({ orderNsu: order_nsu, slug, transactionNsu: transaction_nsu }).catch(() => ({ ok: false }))).ok;
  if (receitas) {
    const { data: rd } = await db.from("fit_recipes").select("*").eq("admin_id", ctx.adminId).eq("published", true).order("sort_order").order("created_at");
    const rl = (rd || []) as { id: string; category: string; title: string; summary: string | null; photo_url: string | null; prep_minutes: number | null; servings: number | null; kcal: number | null; protein_g: number | null; ingredients: string | null; steps: string | null; video_url: string | null }[];
    const rc: RecipeCard[] = rl.map(r => ({ id: r.id, category: r.category, title: r.title, summary: r.summary, photoUrl: r.photo_url, prep: r.prep_minutes, servings: r.servings, kcal: r.kcal, protein: r.protein_g, ingredients: r.ingredients, steps: r.steps, videoUrl: r.video_url }));
    const rcats = [...RECIPE_CATEGORIES.filter(c => rc.some(x => x.category === c)), ...Array.from(new Set(rc.map(c => c.category))).filter(c => !RECIPE_CATEGORIES.includes(c))];
    return (
      <div className="space-y-5 animate-in">
        <Header receitas />
        {rc.length === 0 ? <div className="card p-6 text-center text-sm text-neutral-400">Em breve, receitas fit do seu personal.</div> : <RecipeList groups={rcats.map(c => ({ category: c, items: rc.filter(x => x.category === c) }))} />}
      </div>
    );
  }
  const [{ data: pd }, { data: myInt }] = await Promise.all([
    db.from("nutrition_partner").select("*").eq("admin_id", ctx.adminId).maybeSingle(),
    db.from("nutrition_interest").select("id").eq("admin_id", ctx.adminId).eq("student_id", ctx.student.id).maybeSingle()
  ]);
  const pr = pd as { enabled: boolean; status: string; title: string; subtitle: string | null; description: string | null; partner_name: string | null; cta_label: string | null; cta_url: string | null } | null;
  const partner: PartnerData | null = pr ? (pr.enabled ? { title: pr.title, subtitle: pr.subtitle, description: pr.description, partnerName: pr.partner_name, status: pr.status === "aberto" ? "aberto" : "em_breve", ctaLabel: pr.cta_label, ctaUrl: pr.cta_url, interested: !!myInt } : null)
    : { title: "Marmitas Fitness JG", subtitle: "Packs de marmitas saudáveis, prontas para a sua semana", description: "Em breve, uma parceria com uma equipe de nutrição para você receber packs de marmitas fitness. Toque em “Tenho interesse” para ser avisado primeiro.", partnerName: null, status: "em_breve", ctaLabel: null, ctaUrl: null, interested: !!myInt };
  const open = !!pr && pr.enabled && pr.status === "aberto";
  const [{ data: packData }, { data: orderData }, { data: stg }, { data: dishData }] = await Promise.all([
    open ? db.from("nutrition_packs").select("*").eq("admin_id", ctx.adminId).eq("active", true).order("sort_order").order("quantity") : Promise.resolve({ data: [] }),
    db.from("nutrition_orders").select("*").eq("student_id", ctx.student.id).neq("status", "cancelado").order("created_at", { ascending: false }).limit(20),
    db.from("trainer_settings").select("pix_key, pix_name, pix_city, display_name").eq("admin_id", ctx.adminId).maybeSingle(),
    open ? db.from("nutrition_dishes").select("id, name, detail, sort_order, active").eq("admin_id", ctx.adminId).eq("active", true).order("sort_order").order("created_at") : Promise.resolve({ data: [] })
  ]);
  const cfg = stg as { pix_key: string | null; pix_name: string | null; pix_city: string | null; display_name: string | null } | null;
  const packRows = (packData || []) as Pack[];
  const orderRows = (orderData || []) as Order[];
  const packUrl = new Map(packRows.map(p => [p.id, p.pay_url]));
  const trainerName = cfg?.display_name || "Personal";
  const storePacks: StorePack[] = toStorePacks(packRows.filter(p => !p.custom));
  const customPacks: StorePack[] = toStorePacks(packRows.filter(p => p.custom));
  const dishes = ((dishData || []) as Dish[]).map(d => ({ id: d.id, name: d.name, detail: d.detail }));
  const fee = await deliveryFee(ctx.adminId);
  const cardOpts = await getCardOptions(ctx.adminId);
  const storeOrders: StoreOrder[] = orderRows.map(o => ({
    id: o.id, packName: o.pack_name, quantity: o.quantity, choicesLabel: choicesLabel(o.choices), priceLabel: money(Number(o.price) + Number(o.delivery_fee || 0), true), deliveryLabel: o.delivery_method === "entrega" ? `Entrega (+${money(o.delivery_fee, true)})` : "Retirada", status: o.status, paid: !!o.student_paid_at,
    pix: cfg?.pix_key && Number(o.price) > 0 ? pixPayload({ key: cfg.pix_key, name: cfg.pix_name || trainerName, city: cfg.pix_city || "Sao Paulo", amount: Number(o.price) + Number(o.delivery_fee || 0) }) : null,
    payUrl: null,
    mpQr: o.mp_qr && (!o.mp_expires_at || new Date(o.mp_expires_at).getTime() > Date.now()) ? o.mp_qr : null, mpQrB64: o.mp_qr_b64 || null
  }));
  const { data } = await db.from("nutrition_items").select("id, category, title, summary, body, video_path, video_url, source_url")
    .eq("admin_id", ctx.adminId).eq("published", true).order("sort_order").order("created_at");
  const list = (data || []) as Row[];
  const cards: (ScienceCard & { cat: string })[] = await Promise.all(list.map(async r => {
    let videoSrc: string | null = null;
    if (r.video_path) videoSrc = (await db.storage.from("exercise-videos").createSignedUrl(r.video_path, 3600)).data?.signedUrl || null;
    return { id: r.id, cat: r.category, category: r.category, title: r.title, summary: r.summary, body: r.body, videoSrc, videoUrl: r.video_url, sourceUrl: r.source_url };
  }));
  const cats = [...NUTRITION_CATEGORIES.filter(c => cards.some(x => x.cat === c)), ...Array.from(new Set(cards.map(c => c.cat))).filter(c => !NUTRITION_CATEGORIES.includes(c))];
  const groups = cats.map(c => ({ category: c, items: cards.filter(x => x.cat === c) }));
  return (
    <div className="space-y-5 animate-in">
      <Header />
      {partner && <PartnerCard d={{ ...partner, store: storePacks.length + customPacks.length > 0 }} />}
      {storePacks.length + customPacks.length > 0 || storeOrders.length > 0 ? <MarmitasStore packs={storePacks} customPacks={customPacks} dishes={dishes} orders={storeOrders} deliveryFee={fee} cardOptions={cardOpts} paidNow={paidNow || (pago === "1" && storeOrders.some(o => o.status === "pago" && o.paid))} /> : null}
      {groups.length === 0 ? <div className="card p-6 text-center text-sm text-neutral-400">Em breve, conteúdos de nutrição do seu personal.</div> : <ScienceList groups={groups} />}
    </div>
  );
}

function Header({ receitas }: { receitas?: boolean }) {
  const pill = (on: boolean) => `rounded-full border px-4 py-2 text-sm font-semibold transition ${on ? "border-gold-soft bg-gold-soft text-black" : "border-neutral-700 text-neutral-300 hover:border-gold/50"}`;
  return (
    <div className="space-y-3">
      <div>
        <h1 className="font-display text-2xl font-bold">Nutrição</h1>
        <p className="text-sm text-neutral-400">{receitas ? "Receitas fit práticas, com ingredientes e modo de preparo." : "Dicas de alimentação, hidratação e suplementação para potencializar seus resultados."}</p>
      </div>
      <div className="flex gap-2">
        <Link href="/aluno/nutricao" className={pill(!receitas)}>Dicas e marmitas</Link>
        <Link href="/aluno/nutricao?aba=receitas" className={pill(!!receitas)}>Receitas fit</Link>
      </div>
    </div>
  );
}
