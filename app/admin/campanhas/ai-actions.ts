"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin, getSettings } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { todayISO } from "@/lib/format";
import { upcomingSeasons, type Campaign } from "@/lib/marketing";
import { AI_MODES, buildPrompt, templateFor, type AiContext, type AiMode } from "@/lib/marketing-ai";
import { getOpportunities, getPriceList } from "@/lib/marketing-data";

export type AiResult = { ok: boolean; text?: string; source?: "ia" | "modelo"; note?: string; error?: string };

export async function generateMarketing(input: { mode: string; campaignId?: string; extra?: string }): Promise<AiResult> {
  const { supabase, user } = await requireAdmin();
  const mode = AI_MODES.find(m => m.key === input.mode)?.key as AiMode | undefined;
  if (!mode) return { ok: false, error: "Escolha o que você quer gerar." };
  const extra = (input.extra || "").trim().slice(0, 800);
  const [st, prices, opp, camps, leadsRes, campRes] = await Promise.all([
    getSettings(), getPriceList(supabase), getOpportunities(supabase),
    supabase.from("marketing_campaigns").select("name, kind, status").in("status", ["programada", "ativa"]).limit(10),
    supabase.from("marketing_leads").select("stage"),
    isUuid(input.campaignId) ? supabase.from("marketing_campaigns").select("*").eq("id", input.campaignId!).maybeSingle() : Promise.resolve({ data: null })
  ]);
  const leads = (leadsRes.data || []) as { stage: string }[];
  const today = todayISO();
  const ctx: AiContext = {
    brand: st.brand_name || "JG Performance", owner: st.display_name || "o personal", motto: st.motto, whatsapp: st.whatsapp,
    prices, activeStudents: opp.activeCount, renewals: opp.renewals.length, inactive: opp.reactivation.length,
    openLeads: leads.filter(l => ["interesse", "informacao", "experimental"].includes(l.stage)).length, lostLeads: leads.filter(l => l.stage === "perdido").length,
    campaigns: (camps.data || []) as { name: string; kind: string; status: string }[], seasons: upcomingSeasons(today, 6), today,
    campaign: (campRes.data as Campaign | null) || null
  };
  let text = "", source: "ia" | "modelo" = "modelo", note = "";
  const key = process.env.ANTHROPIC_API_KEY;
  if (key) {
    try {
      const { system, user: prompt } = buildPrompt(mode, ctx, extra);
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5", max_tokens: 1800, system, messages: [{ role: "user", content: prompt }] }),
        signal: AbortSignal.timeout(45_000)
      });
      if (res.ok) {
        const j = (await res.json()) as { content?: { type: string; text?: string }[] };
        text = (j.content || []).filter(b => b.type === "text").map(b => b.text).join("\n").trim();
        if (text) source = "ia";
      } else note = `A IA não respondeu (erro ${res.status}); usei os modelos prontos.`;
    } catch { note = "A IA demorou para responder; usei os modelos prontos."; }
  } else note = "A chave da IA ainda não está conectada; estes são modelos prontos preenchidos com os dados do seu negócio.";
  if (!text) text = templateFor(mode, ctx, extra);
  await supabase.from("marketing_ai_notes").insert({ admin_id: user.id, campaign_id: ctx.campaign ? (ctx.campaign as Campaign).id : null, mode, prompt: extra || null, content: text });
  revalidatePath("/admin/campanhas");
  return { ok: true, text, source, note };
}
