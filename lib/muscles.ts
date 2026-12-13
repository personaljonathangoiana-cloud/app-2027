export type MuscleRole = "primary" | "secondary" | "stabilizer";
export const MUSCLES = [
  { id: "peitoral", label: "Peitoral" },
  { id: "deltoides", label: "Deltoides (ombros)" },
  { id: "biceps", label: "Bíceps" },
  { id: "triceps", label: "Tríceps" },
  { id: "antebracos", label: "Antebraços" },
  { id: "trapezio", label: "Trapézio" },
  { id: "dorsais", label: "Dorsais (latíssimo)" },
  { id: "lombar", label: "Lombar (eretores)" },
  { id: "abdomen", label: "Abdômen (reto)" },
  { id: "obliquos", label: "Oblíquos" },
  { id: "gluteos", label: "Glúteo máximo" },
  { id: "abdutores", label: "Glúteo médio / abdutores" },
  { id: "quadriceps", label: "Quadríceps" },
  { id: "posteriores", label: "Posteriores de coxa" },
  { id: "adutores", label: "Adutores" },
  { id: "panturrilhas", label: "Panturrilhas" }
] as const;
export type MuscleId = (typeof MUSCLES)[number]["id"];
export const MUSCLE_IDS = MUSCLES.map(m => m.id) as string[];
export const muscleLabel = (id: string) => MUSCLES.find(m => m.id === id)?.label || id;

/** Cores do mapa muscular (mesma convenção dos vídeos: vermelho principal, azul secundário, verde estabilizador). */
export const ROLE_COLORS: Record<MuscleRole, string> = { primary: "#EF4444", secondary: "#3B82F6", stabilizer: "#22C55E" };
export const ROLE_LABELS: Record<MuscleRole, string> = { primary: "Principal", secondary: "Secundário", stabilizer: "Estabilizador" };

export const EXERCISE_CATEGORIES = ["Peito", "Costas", "Ombros", "Bíceps", "Tríceps", "Pernas", "Glúteos", "Core / Abdômen", "Panturrilhas", "Corpo inteiro", "Cardio", "Mobilidade", "Eletroestimulação"];
