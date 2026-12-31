import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/forms";
import type { Choice } from "@/lib/marmitas";

export type RawChoice = { dishId: string; qty: number };

/** Confere no servidor: pratos ativos do personal e soma igual à quantidade do pack. */
export async function validateChoices(adminId: string, packQty: number, raw: unknown): Promise<{ ok: true; choices: Choice[] } | { ok: false; error: string }> {
  const list = Array.isArray(raw) ? (raw as RawChoice[]).slice(0, 60) : [];
  const want = new Map<string, number>();
  for (const r of list) {
    const q = Math.floor(Number(r?.qty));
    if (!isUuid(String(r?.dishId)) || !Number.isFinite(q) || q < 1 || q > 500) continue;
    want.set(String(r.dishId), (want.get(String(r.dishId)) || 0) + q);
  }
  const total = Array.from(want.values()).reduce((a: number, b: number) => a + b, 0);
  if (total !== packQty) return { ok: false, error: `Escolha exatamente ${packQty} marmitas.` };
  const { data } = await createServiceClient().from("nutrition_dishes").select("id, name").eq("admin_id", adminId).eq("active", true).in("id", Array.from(want.keys()));
  const names = new Map(((data || []) as { id: string; name: string }[]).map(d => [d.id, d.name]));
  const choices: Choice[] = [];
  for (const [id, qty] of want) {
    const name = names.get(id);
    if (!name) return { ok: false, error: "Um dos pratos escolhidos não está mais disponível. Atualize a página." };
    choices.push({ name, qty });
  }
  return { ok: true, choices };
}
