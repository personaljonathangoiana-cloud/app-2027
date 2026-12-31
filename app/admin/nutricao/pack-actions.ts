"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, intOrNull, isUuid, nOrNull, s, sOrNull } from "@/lib/forms";
import { notifyStudents } from "@/lib/notify";
import { ORDER_STATUS, type OrderStatus } from "@/lib/marmitas";

const BACK = "/admin/nutricao";
const refresh = () => { revalidatePath(BACK); revalidatePath("/aluno/nutricao"); };

export async function savePack(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = s(fd, "id");
  const name = s(fd, "name", 80);
  const qty = intOrNull(fd, "quantity"), price = nOrNull(fd, "price");
  if (!name) flash(BACK, "Dê um nome ao pack.", "erro");
  if (!qty || qty < 1 || qty > 500) flash(BACK, "Informe a quantidade de marmitas.", "erro");
  if (price === null || price < 0) flash(BACK, "Informe o preço do pack.", "erro");
  const url = s(fd, "pay_url", 600);
  const row = { admin_id: user.id, name, quantity: qty!, price: price!, description: sOrNull(fd, "description", 400), pay_url: /^https:\/\//i.test(url) ? url : null, photo_url: /^https:\/\//i.test(s(fd, "photo_url", 600)) ? s(fd, "photo_url", 600) : null, kcal: intOrNull(fd, "kcal"), protein_g: intOrNull(fd, "protein_g"), menu: sOrNull(fd, "menu", 2000), badge: sOrNull(fd, "badge", 24), featured: fd.get("featured") === "on", custom: fd.get("custom") === "on", sort_order: intOrNull(fd, "sort_order") ?? 0, active: fd.get("active") === "on" };
  const q = isUuid(id) ? supabase.from("nutrition_packs").update(row).eq("id", id) : supabase.from("nutrition_packs").insert(row);
  const { error } = await q;
  if (error) flash(BACK, "Não foi possível salvar o pack: " + error.message, "erro");
  refresh();
  flash(BACK, "Pack salvo.");
}

export async function deletePack(id: string) {
  const { supabase } = await requireAdmin();
  if (isUuid(id)) await supabase.from("nutrition_packs").delete().eq("id", id);
  refresh();
  flash(BACK, "Pack excluído. Os pedidos antigos continuam no histórico.");
}

export async function setOrderStatus(id: string, status: string) {
  const { supabase, user } = await requireAdmin();
  if (!isUuid(id) || !(ORDER_STATUS as readonly string[]).includes(status)) flash(BACK, "Pedido inválido.", "erro");
  const st = status as OrderStatus;
  const { data } = await supabase.from("nutrition_orders").update({ status: st, updated_at: new Date().toISOString() }).eq("id", id).select("student_id, pack_name").maybeSingle();
  const o = data as { student_id: string | null; pack_name: string } | null;
  const msg: Partial<Record<OrderStatus, string>> = { pago: "Pagamento confirmado!", preparo: "Suas marmitas estão em preparo.", entregue: "Suas marmitas foram entregues. Bom apetite!", cancelado: "Seu pedido foi cancelado." };
  if (o?.student_id && msg[st]) await notifyStudents(user.id, [o.student_id], { title: `🥗 ${o.pack_name}`, body: msg[st]!, kind: "aviso", url: "/aluno/nutricao", ref: `marmita-${id}-${st}` });
  refresh();
  flash(BACK, "Pedido atualizado.");
}

export async function saveDish(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = s(fd, "id");
  const name = s(fd, "name", 80);
  if (!name) flash(BACK, "Dê um nome ao prato.", "erro");
  const row = { admin_id: user.id, name, detail: sOrNull(fd, "detail", 120), sort_order: intOrNull(fd, "sort_order") ?? 0, active: fd.get("active") === "on" };
  const q = isUuid(id) ? supabase.from("nutrition_dishes").update(row).eq("id", id) : supabase.from("nutrition_dishes").insert(row);
  const { error } = await q;
  if (error) flash(BACK, "Não foi possível salvar o prato: " + error.message, "erro");
  refresh();
  flash(BACK, "Prato salvo.");
}

export async function deleteDish(id: string) {
  const { supabase } = await requireAdmin();
  if (isUuid(id)) await supabase.from("nutrition_dishes").delete().eq("id", id);
  refresh();
  flash(BACK, "Prato excluído. Os pedidos antigos continuam no histórico.");
}
