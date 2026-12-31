import { UtensilsCrossed, Apple, Eye, EyeOff, Pencil } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import ScienceThumb from "@/components/science-thumb";
import ScienceForm, { type ScienceRow } from "@/components/science-form";
import { NUTRITION_CATEGORIES } from "@/lib/nutrition";
import { rows } from "@/lib/types";
import { deleteNutrition, saveNutrition, savePartner, togglePublished } from "./actions";
import { ORDER_BADGE, ORDER_LABEL, ORDER_STATUS, choicesLabel, type Dish, type Order, type OrderStatus, type Pack } from "@/lib/marmitas";
import { money, todayISO } from "@/lib/format";
import { deleteDish, deletePack, saveDish, savePack, setOrderStatus } from "./pack-actions";
import { SubmitButton } from "@/components/confirm-button";
import RecipePhotoUpload from "@/components/recipe-photo-upload";
import RecipeForm, { type RecipeRow } from "@/components/recipe-form";
import { deleteRecipe, saveRecipe, toggleRecipe } from "./recipe-actions";
import { ChefHat } from "lucide-react";

export const metadata = { title: "Nutrição" };

export default async function NutricaoPage() {
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("nutrition_items").select("id, category, title, summary, body, video_path, video_url, source_url, sort_order, published").order("category").order("sort_order").order("created_at");
  const items = rows<ScienceRow>(data);
  const thumbs: Record<string, string | null> = {};
  await Promise.all(items.map(async it => { thumbs[it.id] = it.video_path ? (await supabase.storage.from("exercise-videos").createSignedUrl(it.video_path, 3600)).data?.signedUrl || null : null; }));
  const { data: rdata } = await supabase.from("fit_recipes").select("*").order("category").order("sort_order").order("created_at");
  const recipes = rows<RecipeRow>(rdata);
  const [{ data: pd }, { data: intr }] = await Promise.all([
    supabase.from("nutrition_partner").select("*").maybeSingle(),
    supabase.from("nutrition_interest").select("student_id, created_at, students(full_name)").order("created_at")
  ]);
  const [{ data: pk }, { data: od }, { data: dsh }] = await Promise.all([
    supabase.from("nutrition_packs").select("*").order("sort_order").order("quantity"),
    supabase.from("nutrition_orders").select("*, students(full_name)").order("created_at", { ascending: false }).limit(60),
    supabase.from("nutrition_dishes").select("*").order("sort_order").order("created_at")
  ]);
  const dishList = rows<Dish>(dsh);
  const packs = rows<Pack>(pk);
  const orders = ((od || []) as unknown as (Order & { paid_at: string | null; students: { full_name: string } | { full_name: string }[] | null })[]).map(o => ({ ...o, who: (Array.isArray(o.students) ? o.students[0] : o.students)?.full_name || o.customer_name || "Aluno" }));
  const openOrders = orders.filter(o => o.status === "aguardando" || o.status === "pago" || o.status === "preparo").length;
  const P = (pd || {}) as { enabled?: boolean; status?: string; title?: string; subtitle?: string | null; description?: string | null; partner_name?: string | null; cta_label?: string | null; cta_url?: string | null };
  const interested = ((intr || []) as unknown as { student_id: string; students: { full_name: string } | { full_name: string }[] | null }[]).map(r => (Array.isArray(r.students) ? r.students[0] : r.students)?.full_name || "Aluno");
  return (
    <div className="animate-in">
      <PageHeader title="Nutrição" subtitle="Vídeos, dicas e materiais de alimentação que o aluno acessa dentro do app (aba Nutrição)." />
      <details className="card mb-5" open={!pd}>
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-4 font-semibold text-gold-light">
          <UtensilsCrossed size={18} /> Parceria · Marmitas Fitness
          <span className={`ml-auto ${P.enabled === false ? "badge-gray" : P.status === "aberto" ? "badge-green" : "badge-gold"}`}>{P.enabled === false ? "Oculta" : P.status === "aberto" ? "Vendas abertas" : "Em breve"}</span>
        </summary>
        <form action={savePartner} className="space-y-4 border-t border-neutral-800 p-5">
          <p className="text-xs text-neutral-400">Este destaque aparece no topo da aba Nutrição do aluno. Enquanto está “Em breve”, o aluno toca em “Tenho interesse” e você recebe a lista. Quando a parceria estiver pronta, mude para “Vendas abertas” e informe o link de pedido.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="label">Título</span><input name="title" maxLength={100} defaultValue={P.title || "Marmitas Fitness JG"} className="input" /></label>
            <label className="block"><span className="label">Subtítulo</span><input name="subtitle" maxLength={160} defaultValue={P.subtitle ?? "Packs de marmitas saudáveis, prontas para a sua semana"} className="input" /></label>
            <label className="block sm:col-span-2"><span className="label">Descrição</span><textarea name="description" maxLength={1500} defaultValue={P.description ?? "Estamos preparando uma parceria com uma equipe de nutrição para você receber packs de marmitas fitness equilibradas, pensadas para o seu objetivo. Toque em “Tenho interesse” para ser avisado primeiro."} className="input min-h-[90px]" /></label>
            <label className="block"><span className="label">Equipe parceira (quando definir)</span><input name="partner_name" maxLength={100} defaultValue={P.partner_name || ""} className="input" /></label>
            <label className="block"><span className="label">Situação</span>
              <select name="status" defaultValue={P.status || "em_breve"} className="input"><option value="em_breve">Em breve (coletar interesse)</option><option value="aberto">Vendas abertas (botão de pedido)</option></select></label>
            <label className="block"><span className="label">Texto do botão de pedido</span><input name="cta_label" maxLength={40} defaultValue={P.cta_label || ""} className="input" placeholder="Quero meu pack" /></label>
            <label className="block"><span className="label">Link de pedido (WhatsApp, site…)</span><input name="cta_url" type="url" defaultValue={P.cta_url || ""} className="input" placeholder="https://wa.me/..." /></label>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={P.enabled !== false} className="h-4 w-4 accent-[#D6A84F]" /> Mostrar para os alunos</label>
          <div className="space-y-2 rounded-xl border border-gold/25 bg-gold/[.04] p-3">
            <p className="text-xs font-semibold text-gold-light">Avisar os alunos ao salvar (opcional)</p>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_push" className="h-4 w-4 accent-[#D6A84F]" /> Notificação no celular</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_popup" className="h-4 w-4 accent-[#D6A84F]" /> Pop-up dentro do app</label>
          </div>
          <SubmitButton className="btn-gold w-full sm:w-auto">Salvar parceria</SubmitButton>
          <div className="border-t border-neutral-800 pt-4">
            <p className="text-sm font-semibold">Alunos interessados ({interested.length})</p>
            <p className="mt-1 text-sm text-neutral-400">{interested.length ? interested.join(", ") : "Ninguém ainda."}</p>
          </div>
        </form>
      </details>
      <div className="mb-5 grid gap-5 xl:grid-cols-2">
        <div className="card p-5">
          <h3 className="card-title"><UtensilsCrossed size={18} className="text-gold" /> Packs de marmitas ({packs.length})</h3>
          <form action={savePack} className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2"><span className="label">Nome do pack</span><input name="name" required maxLength={80} className="input" placeholder="Ex.: Pack 7 marmitas" /></label>
            <label className="block"><span className="label">Quantidade de marmitas</span><input name="quantity" required inputMode="numeric" className="input" placeholder="7" /></label>
            <label className="block"><span className="label">Preço do pack (R$)</span><input name="price" required inputMode="decimal" className="input" placeholder="140,00" /></label>
            <label className="block sm:col-span-2"><span className="label">Descrição (opcional)</span><input name="description" maxLength={400} className="input" placeholder="Ex.: frango, carne e peixe, com legumes" /></label>
            <label className="block sm:col-span-2"><span className="label">Link de pagamento (opcional, https://)</span><input name="pay_url" type="url" className="input" placeholder="Link da equipe parceira" /></label>
                        <div className="sm:col-span-2"><span className="label">Foto da marmita (thumbnail do card)</span><RecipePhotoUpload adminId={user.id} initial={null} /></div>
            <label className="block"><span className="label">Calorias por marmita (kcal)</span><input name="kcal" inputMode="numeric" defaultValue="" className="input" /></label>
            <label className="block"><span className="label">Proteína por marmita (g)</span><input name="protein_g" inputMode="numeric" defaultValue="" className="input" /></label>
            <label className="block sm:col-span-2"><span className="label">Cardápio (o que vem no pack, um item por linha)</span><textarea name="menu" maxLength={2000} defaultValue="" className="input min-h-[80px]" placeholder={"Frango grelhado com batata-doce\nCarne moída com arroz integral"} /></label>
            <label className="block"><span className="label">Selo (opcional, ex.: Mais vendido)</span><input name="badge" maxLength={24} defaultValue="" className="input" /></label>
            <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="featured" defaultChecked={false} className="h-4 w-4 accent-[#D6A84F]" /> Pack em destaque</label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="custom" defaultChecked={false} className="h-4 w-4 accent-[#D6A84F]" /> Marmitas personalizadas (o aluno escolhe os pratos)</label>
            <div className="grid gap-3 rounded-xl border border-gold/25 p-3 sm:col-span-2 sm:grid-cols-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold-soft sm:col-span-2">Promoção (opcional)</p>
              <label className="block"><span className="label">Preço promocional (R$)</span><input name="promo_price" inputMode="decimal" defaultValue="" className="input" placeholder="Ex.: 100,00" /></label>
              <label className="block"><span className="label">Vale até (inclusive)</span><input name="promo_until" type="date" defaultValue="" className="input" /></label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_popup" className="h-4 w-4 accent-[#D6A84F]" /> Avisar com pop-up</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_push" className="h-4 w-4 accent-[#D6A84F]" /> Avisar no celular</label>
              <p className="text-xs text-neutral-500 sm:col-span-2">Deixe o preço promocional vazio para não ter promoção. Ao passar a data, o preço normal volta sozinho. O aviso vai ao salvar, só para alunos ativos.</p>
            </div>
            <label className="block"><span className="label">Ordem</span><input name="sort_order" type="number" defaultValue={0} className="input" /></label>
            <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="active" defaultChecked className="h-4 w-4 accent-[#D6A84F]" /> Ativo (visível quando as vendas abrirem)</label>
            <div className="sm:col-span-2"><SubmitButton className="btn-gold w-full">Salvar pack</SubmitButton></div>
          </form>
          {packs.length > 0 && <ul className="mt-4 divide-y divide-neutral-900">{packs.map(p => (
            <li key={p.id} className="py-3">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1"><p className="font-medium">{p.name} <span className={p.active ? "badge-green" : "badge-gray"}>{p.active ? "Ativo" : "Inativo"}</span>{p.custom && <> <span className="badge-gold">Personalizado</span></>}{p.promo_price != null && (!p.promo_until || p.promo_until >= todayISO()) && <> <span className="badge-gold">Promoção {String(p.promo_price).replace(".", ",")}{p.promo_until ? ` até ${p.promo_until.split("-").reverse().slice(0, 2).join("/")}` : ""}</span></>}</p><p className="text-xs text-neutral-500">{p.quantity} marmitas · {money(p.price, true)}</p></div>
                <details className="inline-block align-top"><summary className="btn-ghost btn-sm cursor-pointer list-none">Excluir</summary><form action={deletePack.bind(null, p.id)} className="mt-1"><button className="btn-danger btn-sm">Confirmar exclusão</button></form></details>
              </div>
              <details className="mt-2 rounded-xl border border-neutral-800"><summary className="cursor-pointer list-none px-3 py-2 text-xs text-gold-light"><Pencil size={13} className="mr-1 inline" /> Editar</summary>
                <form action={savePack} className="grid gap-3 p-3 sm:grid-cols-2">
                  <input type="hidden" name="id" value={p.id} />
                  <label className="block sm:col-span-2"><span className="label">Nome</span><input name="name" required maxLength={80} defaultValue={p.name} className="input" /></label>
                  <label className="block"><span className="label">Quantidade</span><input name="quantity" required inputMode="numeric" defaultValue={p.quantity} className="input" /></label>
                  <label className="block"><span className="label">Preço (R$)</span><input name="price" required inputMode="decimal" defaultValue={String(p.price).replace(".", ",")} className="input" /></label>
                  <label className="block sm:col-span-2"><span className="label">Descrição</span><input name="description" maxLength={400} defaultValue={p.description || ""} className="input" /></label>
                  <label className="block sm:col-span-2"><span className="label">Link de pagamento</span><input name="pay_url" type="url" defaultValue={p.pay_url || ""} className="input" /></label>
                              <div className="sm:col-span-2"><span className="label">Foto da marmita (thumbnail do card)</span><RecipePhotoUpload adminId={user.id} initial={p.photo_url} /></div>
            <label className="block"><span className="label">Calorias por marmita (kcal)</span><input name="kcal" inputMode="numeric" defaultValue={p.kcal ?? ""} className="input" /></label>
            <label className="block"><span className="label">Proteína por marmita (g)</span><input name="protein_g" inputMode="numeric" defaultValue={p.protein_g ?? ""} className="input" /></label>
            <label className="block sm:col-span-2"><span className="label">Cardápio (o que vem no pack, um item por linha)</span><textarea name="menu" maxLength={2000} defaultValue={p.menu || ""} className="input min-h-[80px]" placeholder={"Frango grelhado com batata-doce\nCarne moída com arroz integral"} /></label>
            <label className="block"><span className="label">Selo (opcional, ex.: Mais vendido)</span><input name="badge" maxLength={24} defaultValue={p.badge || ""} className="input" /></label>
            <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="featured" defaultChecked={p.featured} className="h-4 w-4 accent-[#D6A84F]" /> Pack em destaque</label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="custom" defaultChecked={!!p.custom} className="h-4 w-4 accent-[#D6A84F]" /> Marmitas personalizadas (o aluno escolhe os pratos)</label>
            <div className="grid gap-3 rounded-xl border border-gold/25 p-3 sm:col-span-2 sm:grid-cols-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold-soft sm:col-span-2">Promoção (opcional)</p>
              <label className="block"><span className="label">Preço promocional (R$)</span><input name="promo_price" inputMode="decimal" defaultValue={p.promo_price != null ? String(p.promo_price).replace(".", ",") : ""} className="input" placeholder="Ex.: 100,00" /></label>
              <label className="block"><span className="label">Vale até (inclusive)</span><input name="promo_until" type="date" defaultValue={p.promo_until || ""} className="input" /></label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_popup" className="h-4 w-4 accent-[#D6A84F]" /> Avisar com pop-up</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_push" className="h-4 w-4 accent-[#D6A84F]" /> Avisar no celular</label>
              <p className="text-xs text-neutral-500 sm:col-span-2">Deixe o preço promocional vazio para não ter promoção. Ao passar a data, o preço normal volta sozinho. O aviso vai ao salvar, só para alunos ativos.</p>
            </div>
                  <label className="block"><span className="label">Ordem</span><input name="sort_order" type="number" defaultValue={p.sort_order} className="input" /></label>
                  <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="active" defaultChecked={p.active} className="h-4 w-4 accent-[#D6A84F]" /> Ativo</label>
                  <div className="sm:col-span-2"><SubmitButton className="btn-gold w-full">Salvar alterações</SubmitButton></div>
                </form></details>
            </li>))}</ul>}
          <p className="mt-3 text-xs text-neutral-500">Os packs aparecem para o aluno quando a parceria estiver em “Vendas abertas”. O Pix usa a chave de Configurações; a entrega é combinada com o aluno.</p>
        </div>
        <div className="card overflow-hidden">
          <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Pedidos de marmitas ({orders.length}) · {openOrders} em andamento</p>
          {orders.length === 0 ? <p className="p-5 text-sm text-neutral-500">Nenhum pedido ainda.</p> : (
            <ul className="divide-y divide-neutral-900">{orders.map(o => (
              <li key={o.id} className="px-5 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><p className="font-medium">{o.who}</p><p className="text-xs text-neutral-500">{o.pack_name} · {o.quantity} marmitas · {money(Number(o.price) + Number(o.delivery_fee || 0), true)} · {o.delivery_method === "entrega" ? "Entrega" : "Retirada"}{o.student_paid_at && o.status === "aguardando" ? " · aluno avisou que pagou" : ""}{o.paid_at ? " · pago pelo app" : ""}</p>{o.choices && o.choices.length > 0 && <p className="text-xs text-gold-light">Pratos: {choicesLabel(o.choices)}</p>}{!o.student_id && <p className="text-xs text-gold-soft">Cliente externo · WhatsApp {o.customer_phone}{o.customer_address ? ` · ${o.customer_address}` : ""}</p>}</div>
                  <span className={ORDER_BADGE[o.status as OrderStatus]}>{ORDER_LABEL[o.status as OrderStatus]}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ORDER_STATUS.filter(st => st !== o.status).map(st => (
                    <form key={st} action={setOrderStatus.bind(null, o.id, st)}><button className={st === "cancelado" ? "btn-ghost btn-sm" : "btn-outline btn-sm"}>{st === "aguardando" ? "Voltar p/ aguardando" : ORDER_LABEL[st]}</button></form>
                  ))}
                </div>
              </li>))}</ul>)}
        </div>
      </div>
      <details className="card mb-5">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-4 font-semibold text-gold-light">
          <UtensilsCrossed size={18} /> Pratos das marmitas personalizadas ({dishList.length})
          <span className="ml-auto text-xs font-normal text-neutral-400">O aluno escolhe entre estes pratos</span>
        </summary>
        <div className="grid gap-5 border-t border-neutral-800 p-5 xl:grid-cols-[420px_1fr]">
          <form action={saveDish} className="grid h-fit gap-3">
            <h3 className="card-title">Novo prato</h3>
            <label className="block"><span className="label">Nome do prato</span><input name="name" required maxLength={80} className="input" placeholder="Ex.: Tilápia com legumes" /></label>
            <label className="block"><span className="label">Acompanhamento (opcional)</span><input name="detail" maxLength={120} className="input" placeholder="Ex.: Arroz integral e cenoura" /></label>
            <label className="block"><span className="label">Ordem</span><input name="sort_order" type="number" defaultValue={0} className="input" /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked className="h-4 w-4 accent-[#D6A84F]" /> Disponível para escolha</label>
            <SubmitButton className="btn-gold w-full">Salvar prato</SubmitButton>
          </form>
          <div>
            {dishList.length === 0 ? <p className="text-sm text-neutral-500">Nenhum prato ainda. Cadastre o primeiro ao lado.</p> : (
              <ul className="divide-y divide-neutral-900">{dishList.map(d => (
                <li key={d.id} className="py-3">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1"><p className="font-medium">{d.name} <span className={d.active ? "badge-green" : "badge-gray"}>{d.active ? "Disponível" : "Escondido"}</span></p>{d.detail && <p className="text-xs text-neutral-500">{d.detail}</p>}</div>
                    <form action={deleteDish.bind(null, d.id)}><ConfirmButton message={`Excluir "${d.name}"?`}>Excluir</ConfirmButton></form>
                  </div>
                  <details className="mt-2 rounded-xl border border-neutral-800"><summary className="cursor-pointer list-none px-3 py-2 text-xs text-gold-light"><Pencil size={13} className="mr-1 inline" /> Editar</summary>
                    <form action={saveDish} className="grid gap-3 p-3 sm:grid-cols-2">
                      <input type="hidden" name="id" value={d.id} />
                      <label className="block"><span className="label">Nome</span><input name="name" required maxLength={80} defaultValue={d.name} className="input" /></label>
                      <label className="block"><span className="label">Acompanhamento</span><input name="detail" maxLength={120} defaultValue={d.detail || ""} className="input" /></label>
                      <label className="block"><span className="label">Ordem</span><input name="sort_order" type="number" defaultValue={d.sort_order} className="input" /></label>
                      <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="active" defaultChecked={d.active} className="h-4 w-4 accent-[#D6A84F]" /> Disponível</label>
                      <div className="sm:col-span-2"><SubmitButton className="btn-gold w-full">Salvar alterações</SubmitButton></div>
                    </form></details>
                </li>))}</ul>)}
          </div>
        </div>
      </details>
      <details className="card mb-5">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-4 font-semibold text-gold-light">
          <ChefHat size={18} /> Receitas fit ({recipes.length})
          <span className="ml-auto text-xs font-normal text-neutral-400">Botão “Receitas fit” na aba Nutrição do aluno</span>
        </summary>
        <div className="grid gap-5 border-t border-neutral-800 p-5 xl:grid-cols-[480px_1fr]">
          <div className="space-y-3">
            <h3 className="card-title"><ChefHat size={18} className="text-gold" /> Nova receita</h3>
            <RecipeForm action={saveRecipe} adminId={user.id} submitLabel="Salvar receita" />
          </div>
          <div>
            {recipes.length === 0 ? <p className="text-sm text-neutral-500">Nenhuma receita ainda. Cadastre a primeira ao lado.</p> : (
              <ul className="divide-y divide-neutral-900">
                {recipes.map(r => (
                  <li key={r.id} className="py-4">
                    <div className="flex items-start gap-3">
                      {r.photo_url
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={r.photo_url} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" />
                        : <div className="grid h-14 w-20 shrink-0 place-items-center rounded-lg border border-dashed border-neutral-700 text-neutral-600"><ChefHat size={18} /></div>}
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] uppercase tracking-wider text-gold-soft">{r.category}</p>
                        <p className="truncate font-medium">{r.title}</p>
                        <p className="text-xs text-neutral-500">{r.published ? "Publicada" : "Escondida"}</p>
                      </div>
                      <form action={toggleRecipe.bind(null, r.id, !r.published)}><button className="btn-ghost btn-sm" title={r.published ? "Esconder dos alunos" : "Publicar"}>{r.published ? <EyeOff size={14} /> : <Eye size={14} />}</button></form>
                      <form action={deleteRecipe.bind(null, r.id)}><ConfirmButton message={`Excluir "${r.title}"?`}>Excluir</ConfirmButton></form>
                    </div>
                    <details className="mt-3 rounded-xl border border-neutral-800">
                      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs text-gold-light"><Pencil size={13} /> Editar</summary>
                      <div className="p-3"><RecipeForm action={saveRecipe} item={r} adminId={user.id} submitLabel="Salvar alterações" /></div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </details>
      <div className="grid gap-5 xl:grid-cols-[480px_1fr]">
        <div className="card h-fit space-y-3 p-5 sm:p-6">
          <h3 className="card-title"><Apple size={18} className="text-gold" /> Novo conteúdo</h3>
          <ScienceForm categories={NUTRITION_CATEGORIES} filePrefix="nutricao" titleHint="Ex.: O que comer antes do treino" urlHint="https://..." sourceLabel="Link da fonte (opcional)" action={saveNutrition} adminId={user.id} submitLabel="Salvar conteúdo" />
        </div>
        <div className="card overflow-hidden">
          <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Conteúdos ({items.length})</p>
          {items.length === 0 ? <p className="p-5 text-sm text-neutral-500">Nenhum conteúdo ainda. Cadastre o primeiro ao lado.</p> : (
            <ul className="divide-y divide-neutral-900">
              {items.map(it => (
                <li key={it.id} className="px-5 py-4">
                  <div className="flex items-start gap-3">
                    <ScienceThumb videoSrc={thumbs[it.id]} videoUrl={it.video_url} hasText={!!it.body} className="aspect-video w-28 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] uppercase tracking-wider text-gold-soft">{it.category}</p>
                      <p className="truncate font-medium">{it.title}</p>
                      <p className="text-xs text-neutral-500">{[it.video_path || it.video_url ? "Vídeo" : null, it.body ? "Texto" : null, it.source_url ? "Fonte" : null].filter(Boolean).join(" · ") || "Sem anexos"} · {it.published ? "Publicado" : "Escondido"}</p>
                    </div>
                    <form action={togglePublished.bind(null, it.id, !it.published)}>
                      <button className="btn-ghost btn-sm" title={it.published ? "Esconder dos alunos" : "Publicar"}>{it.published ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                    </form>
                    <form action={deleteNutrition.bind(null, it.id)}><ConfirmButton message={`Excluir "${it.title}"?`}>Excluir</ConfirmButton></form>
                  </div>
                  <details className="mt-3 rounded-xl border border-neutral-800">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs text-gold-light"><Pencil size={13} /> Editar</summary>
                    <div className="p-3"><ScienceForm categories={NUTRITION_CATEGORIES} filePrefix="nutricao" titleHint="Ex.: O que comer antes do treino" urlHint="https://..." sourceLabel="Link da fonte (opcional)" action={saveNutrition} item={it} adminId={user.id} submitLabel="Salvar alterações" /></div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
