/** Tipo de contração do exercício na ficha (campo opcional, ao lado do HTZ). */
export const CONTRACTION_OPTIONS = [
  { value: "conc_exc", label: "Concêntrico/Excêntrico" },
  { value: "exc", label: "Excêntrico" },
  { value: "iso", label: "Isométrico" }
] as const;
export const CONTRACTION_VALUES: string[] = CONTRACTION_OPTIONS.map(o => o.value);
export const contractionLabel = (v: string | null | undefined) => CONTRACTION_OPTIONS.find(o => o.value === v)?.label ?? null;
