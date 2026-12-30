/** Mensagem padrão do cadastro rápido. {personal} = nome do personal, {link} = link de cadastro do aluno. */
export const DEFAULT_QUICK_MESSAGE =
  "Olá! 👋 Que bom ter você com a gente!\n\nFaça seu cadastro no app de treinos do {personal} por este link:\n{link}\n\nLeva menos de 1 minuto. Depois é só acessar seus treinos pelo celular. 💪";

/** Aceita celular/fixo brasileiro com DDD (e opcionalmente +55). Retorna só dígitos com 55 na frente, ou null. */
export function normalizeBrPhone(input: string): string | null {
  let d = String(input || "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 10 && /^[6-9]/.test(d.slice(2))) d = d.slice(0, 2) + "9" + d.slice(2); // celular antigo sem o 9
  if (d.length === 10 || d.length === 11) d = "55" + d;
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return d;
  return null;
}

/** 5511999998888 -> (11) 99999-8888 */
export function formatBrPhone(intl: string): string {
  const d = intl.replace(/\D/g, "").replace(/^55/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}

/** Máscara de digitação: (11) 99999-9999 */
export function maskBrPhone(value: string): string {
  let d = value.replace(/\D/g, "").replace(/^0+/, "");
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2); // colou com +55
  d = d.slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
