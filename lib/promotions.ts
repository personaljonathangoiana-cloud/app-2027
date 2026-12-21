export type Promotion = {
  id: string; title: string; description: string | null; benefit_type: string; benefit_value: number | string | null; benefit_text: string | null;
  starts_on: string; ends_on: string | null; student_ids: string[] | null; campaign_id: string | null; active: boolean; created_at: string;
};

export function benefitLabel(p: Pick<Promotion, "benefit_type" | "benefit_value" | "benefit_text">) {
  const v = Number(p.benefit_value || 0);
  if (p.benefit_type === "percent") return `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% de desconto`;
  if (p.benefit_type === "valor") return `${v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} de desconto`;
  return p.benefit_text || "Benefício especial";
}

export type PromoState = "ativa" | "agendada" | "encerrada" | "pausada";
export function promoState(p: Pick<Promotion, "active" | "starts_on" | "ends_on">, today: string): PromoState {
  if (!p.active) return "pausada";
  if (p.ends_on && p.ends_on < today) return "encerrada";
  if (p.starts_on > today) return "agendada";
  return "ativa";
}
export const PROMO_STATE_NAME: Record<PromoState, string> = { ativa: "Ativa", agendada: "Agendada", encerrada: "Encerrada", pausada: "Pausada" };
export const dBR = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");
