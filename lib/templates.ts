/** Categorias da biblioteca de treinos (compartilhada entre o painel e o app do aluno). */
export const TEMPLATE_CATEGORIES = [
  { key: "casa", label: "Treino em casa" },
  { key: "academia", label: "Treino academia" },
  { key: "eletro", label: "Treino com eletro" }
] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]["key"];
export const TEMPLATE_CATEGORY_KEYS: string[] = TEMPLATE_CATEGORIES.map(c => c.key);
export const templateCategoryLabel = (k: string | null | undefined) => TEMPLATE_CATEGORIES.find(c => c.key === k)?.label ?? "Treino";
export const isTemplateCategory = (k: string | null | undefined): k is TemplateCategory => !!k && TEMPLATE_CATEGORY_KEYS.includes(k);
