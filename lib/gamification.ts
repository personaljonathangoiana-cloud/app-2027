/** XP, níveis, medalhas e cartas: tudo calculado a partir dos check-ins reais (sem aulas experimentais). */
export const XP_PER_CLASS = 30;
export const XP_PER_LEVEL = 150;
export const MEDALS = [{ at: 10, xp: 100 }, { at: 15, xp: 150 }, { at: 30, xp: 250 }, { at: 50, xp: 400 }, { at: 75, xp: 600 }, { at: 100, xp: 1000 }];

export type Tier = { level: number; name: string; rarity: string; c1: string; c2: string; ink: string; glow: string; kind: "target" | "shield" | "dumb" | "flame" | "crown" };
export const TIERS: Tier[] = [
  { level: 2, name: "Primeiro Suor", rarity: "COMUM", c1: "#b07048", c2: "#623822", ink: "#ffecd6", glow: "#d68246", kind: "target" },
  { level: 5, name: "Constante", rarity: "RARA", c1: "#e2e6ec", c2: "#808896", ink: "#222630", glow: "#bec8dc", kind: "shield" },
  { level: 10, name: "Ferro", rarity: "ÉPICA", c1: "#f6ce62", c2: "#b0781c", ink: "#3a2404", glow: "#ffbe3c", kind: "dumb" },
  { level: 15, name: "Elite JG", rarity: "DIAMANTE", c1: "#a6e2f8", c2: "#3c80c4", ink: "#08223f", glow: "#6ec8ff", kind: "flame" },
  { level: 20, name: "Lenda JG", rarity: "LENDÁRIA", c1: "#781818", c2: "#220608", ink: "#f4ce6e", glow: "#ff7828", kind: "crown" }
];

export function progress(count: number) {
  const n = Math.max(0, Math.floor(count));
  const medals = MEDALS.filter(m => m.at <= n);
  const xp = n * XP_PER_CLASS + medals.reduce((t, m) => t + m.xp, 0);
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const into = xp - (level - 1) * XP_PER_LEVEL;
  const cards = TIERS.filter(t => t.level <= level);
  const tier = cards[cards.length - 1] || null;
  const nextMedal = MEDALS.find(m => m.at > n) || null;
  return { count: n, xp, level, into, toNext: XP_PER_LEVEL - into, pct: Math.round((into / XP_PER_LEVEL) * 100), medals, cards, tier, nextMedal, title: tier?.name || "Iniciante" };
}
export const levelOf = (count: number) => progress(count).level;
