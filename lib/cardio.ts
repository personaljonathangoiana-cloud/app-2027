// Cardio na ficha: "Séries" vira ciclos e "Repetições" vira o tempo de cada ciclo (ex.: 2 ciclos de 30 segundos).
export const isCardio = (category: string | null | undefined) => /^\s*cardio\s*$/i.test(category ?? "");

export const CARDIO_TIMES = ["15 segundos", "20 segundos", "30 segundos", "45 segundos", "1 minuto", "2 minutos", "3 minutos", "5 minutos", "10 minutos", "15 minutos", "20 minutos", "30 minutos"];

export function cardioDescription(sets: number | string | null | undefined, time: string | null | undefined) {
  const n = Math.max(1, parseInt(String(sets ?? ""), 10) || 1);
  const t = (time || "").trim();
  return t ? `${n} ${n === 1 ? "ciclo" : "ciclos"} de ${t}` : `${n} ${n === 1 ? "ciclo" : "ciclos"}`;
}
