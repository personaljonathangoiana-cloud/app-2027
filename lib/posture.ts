// Cálculo das medidas da avaliação postural a partir dos pontos do corpo (33 pontos do MediaPipe).
// Tudo roda no navegador; aqui não há nada que dependa de rede.

export type PostureKind = "frente" | "lado" | "costas" | "agachamento_frente" | "agachamento_lado";
export type Pt = { x: number; y: number; v?: number; s?: boolean };
export type Status = "ok" | "atencao" | "alerta";
export type Metric = { key: string; label: string; display: string; status: Status; note: string; text: string };

export const KINDS: { key: PostureKind; label: string; hint: string }[] = [
  { key: "frente", label: "Em pé: frente", hint: "Aluno de frente, de pé, pés na largura do quadril, corpo inteiro no enquadramento." },
  { key: "lado", label: "Em pé: lado", hint: "Aluno de lado, de pé, olhando para frente, corpo inteiro no enquadramento." },
  { key: "costas", label: "Em pé: costas", hint: "Aluno de costas, de pé, pés na largura do quadril, corpo inteiro no enquadramento." },
  { key: "agachamento_frente", label: "Agachamento (frente)", hint: "Aluno de frente, agachando. O app escolhe o ponto mais baixo do movimento." },
  { key: "agachamento_lado", label: "Agachamento (lado)", hint: "Aluno de lado, agachando. O app escolhe o ponto mais baixo do movimento." },
];
export const kindLabel = (k: string) => KINDS.find(x => x.key === k)?.label || k;
export const isSquat = (k: PostureKind) => k === "agachamento_frente" || k === "agachamento_lado";
export const isSide = (k: PostureKind) => k === "lado" || k === "agachamento_lado";

// Índices dos pontos (MediaPipe Pose)
export const LM = { nose: 0, earL: 7, earR: 8, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28, heL: 29, heR: 30, ftL: 31, ftR: 32 };
/** Pontos que aparecem e podem ser arrastados na tela. */
export const KEY_POINTS = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32];
export const BONES: [number, number][] = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [29, 31], [28, 30], [30, 32]];

const f1 = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const deg = (r: number) => (r * 180) / Math.PI;
const grade = (v: number, okMax: number, warnMax: number): Status => (v < okMax ? "ok" : v < warnMax ? "atencao" : "alerta");

type P = { x: number; y: number };
const px = (lm: Pt[], i: number, w: number, h: number): P => ({ x: lm[i].x * w, y: lm[i].y * h });
const has = (lm: Pt[], ...idx: number[]) => idx.every(i => lm[i] && Number.isFinite(lm[i].x) && Number.isFinite(lm[i].y));

/** Inclinação (graus) da linha entre dois pontos em relação à horizontal e qual deles está mais alto. */
function tilt(a: P, b: P) {
  const dx = Math.abs(b.x - a.x) || 1e-6;
  return { angle: deg(Math.atan(Math.abs(b.y - a.y) / dx)), higherIsA: a.y < b.y };
}

function pairMetric(key: string, label: string, lm: Pt[], w: number, h: number, iL: number, iR: number, okMax: number, warnMax: number, nameL: string, nameR: string): Metric | null {
  if (!has(lm, iL, iR)) return null;
  const t = tilt(px(lm, iL, w, h), px(lm, iR, w, h));
  const status = grade(t.angle, okMax, warnMax);
  const higher = t.higherIsA ? nameL : nameR;
  const lower = t.higherIsA ? nameR : nameL;
  const display = `${f1(t.angle)}°`;
  return {
    key, label, display, status,
    note: status === "ok" ? "alinhado" : `${higher} mais alto`,
    text: `${label}: ${higher} cerca de ${f1(t.angle)}° mais alto que o ${lower}.`
  };
}

/** Desvio do joelho em relação à linha quadril–tornozelo, vista de frente ou de costas. */
function kneeMetric(lm: Pt[], w: number, h: number, hip: number, kn: number, an: number, name: string): Metric | null {
  if (!has(lm, hip, kn, an, LM.hipL, LM.hipR)) return null;
  const H = px(lm, hip, w, h), K = px(lm, kn, w, h), A = px(lm, an, w, h);
  const upper = K.y - H.y, lower = A.y - K.y;
  if (upper < 10 || lower < 10) return null;
  const lineX = H.x + ((K.y - H.y) / (A.y - H.y)) * (A.x - H.x);
  const dx = K.x - lineX;
  const midX = (lm[LM.hipL].x + lm[LM.hipR].x) / 2 * w;
  const inward = dx * Math.sign(midX - H.x) > 0;
  const angle = deg(Math.atan(Math.abs(dx) / upper)) + deg(Math.atan(Math.abs(dx) / lower));
  const status = grade(angle, 4, 8);
  const kind = inward ? "para dentro (valgo)" : "para fora (varo)";
  return {
    key: `knee_${name}`, label: `Joelho ${name}`, display: `${f1(angle)}°`, status,
    note: status === "ok" ? "alinhado" : kind,
    text: `Joelho ${name} com desvio de cerca de ${f1(angle)}° ${kind}.`
  };
}

function frontal(lm: Pt[], w: number, h: number, kind: PostureKind): Metric[] {
  const out: (Metric | null)[] = [];
  const back = kind === "costas";
  // Quando o aluno está de frente, o lado esquerdo da imagem é o lado direito dele; de costas, o contrário.
  const nameL = "ombro esquerdo", nameR = "ombro direito";
  out.push(pairMetric("ombros", "Ombros", lm, w, h, LM.shL, LM.shR, 1.5, 3.5, nameL, nameR));
  out.push(pairMetric("pelve", "Pelve", lm, w, h, LM.hipL, LM.hipR, 1.5, 3.5, "lado esquerdo", "lado direito"));
  const ears = pairMetric("cabeca", "Cabeça", lm, w, h, LM.earL, LM.earR, 2, 4.5, "lado esquerdo", "lado direito");
  if (ears && (lm[LM.earL].v ?? 1) > 0.3 && (lm[LM.earR].v ?? 1) > 0.3) out.push(ears);
  if (has(lm, LM.earL, LM.earR, LM.anL, LM.anR, LM.shL, LM.shR)) {
    const sw = Math.abs(lm[LM.shL].x - lm[LM.shR].x) * w || 1;
    const head = ((lm[LM.earL].x + lm[LM.earR].x) / 2 - (lm[LM.anL].x + lm[LM.anR].x) / 2) * w;
    const pct = (Math.abs(head) / sw) * 100;
    const status = grade(pct, 8, 15);
    const imageLeftIsRight = !back;
    const side = (head < 0) === imageLeftIsRight ? "direito" : "esquerdo";
    out.push({
      key: "cabeca_eixo", label: "Cabeça em relação aos pés", display: `${f1(pct)}%`, status,
      note: status === "ok" ? "centralizada" : `deslocada para o lado ${side}`,
      text: `Cabeça deslocada para o lado ${side} em relação à linha dos pés (${f1(pct)}% da largura dos ombros).`
    });
  }
  if (has(lm, LM.shL, LM.shR, LM.hipL, LM.hipR)) {
    const sw = Math.abs(lm[LM.shL].x - lm[LM.shR].x) * w || 1;
    const sh = (lm[LM.shL].x + lm[LM.shR].x) / 2 * w, hp = (lm[LM.hipL].x + lm[LM.hipR].x) / 2 * w;
    const pct = (Math.abs(sh - hp) / sw) * 100;
    const status = grade(pct, 6, 12);
    const imageLeftIsRight = !back;
    const side = ((sh - hp) < 0) === imageLeftIsRight ? "direito" : "esquerdo";
    out.push({
      key: "tronco_lateral", label: "Tronco sobre o quadril", display: `${f1(pct)}%`, status,
      note: status === "ok" ? "centralizado" : `deslocado para o lado ${side}`,
      text: `Tronco deslocado para o lado ${side} em relação ao quadril (${f1(pct)}% da largura dos ombros).`
    });
  }
  out.push(kneeMetric(lm, w, h, LM.hipR, LM.knR, LM.anR, "direito"));
  out.push(kneeMetric(lm, w, h, LM.hipL, LM.knL, LM.anL, "esquerdo"));
  return out.filter((m): m is Metric => !!m);
}

/** Lado do corpo mais visível na foto de perfil. */
function visibleSide(lm: Pt[]) {
  const sum = (ids: number[]) => ids.reduce((s, i) => s + (lm[i]?.v ?? 0.5), 0);
  return sum([7, 11, 23, 25, 27]) >= sum([8, 12, 24, 26, 28]) ? "esquerdo" : "direito";
}

function sideIdx(lm: Pt[]) {
  const left = visibleSide(lm) === "esquerdo";
  return left
    ? { name: "esquerdo", ear: LM.earL, sh: LM.shL, hip: LM.hipL, kn: LM.knL, an: LM.anL, ft: LM.ftL, he: LM.heL }
    : { name: "direito", ear: LM.earR, sh: LM.shR, hip: LM.hipR, kn: LM.knR, an: LM.anR, ft: LM.ftR, he: LM.heR };
}

/** +1 se o aluno olha para a direita da imagem, -1 para a esquerda. */
function facing(lm: Pt[], w: number, ear: number, ft: number, he: number) {
  if (has(lm, LM.nose, ear) && Math.abs(lm[LM.nose].x - lm[ear].x) * w > 4) return Math.sign(lm[LM.nose].x - lm[ear].x);
  if (has(lm, ft, he)) return Math.sign(lm[ft].x - lm[he].x) || 1;
  return 1;
}

function lateral(lm: Pt[], w: number, h: number): Metric[] {
  const s = sideIdx(lm);
  if (!has(lm, s.ear, s.sh, s.hip, s.kn, s.an)) return [];
  const out: Metric[] = [];
  const dir = facing(lm, w, s.ear, s.ft, s.he);
  const E = px(lm, s.ear, w, h), S = px(lm, s.sh, w, h), H = px(lm, s.hip, w, h), K = px(lm, s.kn, w, h), A = px(lm, s.an, w, h);

  const headFwd = deg(Math.atan(((E.x - S.x) * dir) / Math.max(10, S.y - E.y)));
  const hs = grade(Math.max(0, headFwd), 10, 18);
  out.push({
    key: "cabeca_frente", label: "Cabeça à frente", display: `${f1(Math.abs(headFwd))}°`, status: hs,
    note: headFwd < 0 ? "alinhada ou recuada" : hs === "ok" ? "alinhada" : "projetada à frente",
    text: `Cabeça projetada à frente do ombro (${f1(headFwd)}° em relação à vertical).`
  });

  const trunk = deg(Math.atan(Math.abs(S.x - H.x) / Math.max(10, H.y - S.y)));
  const ts = grade(trunk, 4, 8);
  const trunkDir = (S.x - H.x) * dir > 0 ? "para frente" : "para trás";
  out.push({
    key: "tronco", label: "Inclinação do tronco", display: `${f1(trunk)}°`, status: ts,
    note: ts === "ok" ? "alinhado" : `inclinado ${trunkDir}`,
    text: `Tronco inclinado ${trunkDir} cerca de ${f1(trunk)}° em relação à vertical.`
  });

  const torso = Math.max(10, Math.hypot(S.x - H.x, S.y - H.y));
  const shOff = ((S.x - A.x) * dir) / torso * 100;
  const ps = grade(Math.abs(shOff), 15, 30);
  out.push({
    key: "ombro_prumo", label: "Ombro em relação ao tornozelo", display: `${f1(Math.abs(shOff))}%`, status: ps,
    note: ps === "ok" ? "sobre a linha" : shOff > 0 ? "à frente da linha" : "atrás da linha",
    text: `Ombro ${shOff > 0 ? "à frente" : "atrás"} da linha do tornozelo (${f1(Math.abs(shOff))}% do comprimento do tronco).`
  });

  const lineX = H.x + ((K.y - H.y) / (A.y - H.y || 1)) * (A.x - H.x);
  const upper = Math.max(10, K.y - H.y), lower = Math.max(10, A.y - K.y);
  const dx = (K.x - lineX) * dir;
  const kneeAng = deg(Math.atan(Math.abs(dx) / upper)) + deg(Math.atan(Math.abs(dx) / lower));
  const ks = grade(kneeAng, 5, 10);
  const kneeKind = dx > 0 ? "flexão" : "hiperextensão";
  out.push({
    key: "joelho_perfil", label: `Joelho ${s.name}`, display: `${f1(kneeAng)}°`, status: ks,
    note: ks === "ok" ? "estendido" : kneeKind,
    text: `Joelho ${s.name} com ${kneeKind} de cerca de ${f1(kneeAng)}° em pé.`
  });
  return out;
}

function squatFront(lm: Pt[], w: number, h: number): Metric[] {
  const out: Metric[] = [];
  if (has(lm, LM.knL, LM.knR, LM.anL, LM.anR)) {
    const kd = Math.abs(lm[LM.knL].x - lm[LM.knR].x) * w, ad = Math.abs(lm[LM.anL].x - lm[LM.anR].x) * w || 1;
    const ratio = (kd / ad) * 100;
    const status: Status = ratio >= 95 ? "ok" : ratio >= 80 ? "atencao" : "alerta";
    out.push({
      key: "joelhos_dist", label: "Distância dos joelhos", display: `${f1(ratio)}%`, status,
      note: status === "ok" ? "joelhos alinhados com os pés" : "joelhos entrando",
      text: `Joelhos se aproximam na descida: a distância entre eles é ${f1(ratio)}% da distância entre os tornozelos.`
    });
  }
  out.push(kneeMetric(lm, w, h, LM.hipR, LM.knR, LM.anR, "direito") as Metric);
  out.push(kneeMetric(lm, w, h, LM.hipL, LM.knL, LM.anL, "esquerdo") as Metric);
  const hip = pairMetric("pelve", "Pelve", lm, w, h, LM.hipL, LM.hipR, 2, 4, "lado esquerdo", "lado direito");
  if (hip) out.push(hip);
  const sh = pairMetric("ombros", "Ombros", lm, w, h, LM.shL, LM.shR, 2, 4, "ombro esquerdo", "ombro direito");
  if (sh) out.push(sh);
  if (has(lm, LM.hipL, LM.hipR, LM.anL, LM.anR)) {
    const ad = Math.abs(lm[LM.anL].x - lm[LM.anR].x) * w || 1;
    const shift = ((lm[LM.hipL].x + lm[LM.hipR].x) / 2 - (lm[LM.anL].x + lm[LM.anR].x) / 2) * w;
    const pct = (Math.abs(shift) / ad) * 100;
    const status = grade(pct, 8, 15);
    const side = shift < 0 ? "direito" : "esquerdo"; // aluno de frente: lado esquerdo da imagem = lado direito dele
    out.push({
      key: "quadril_lateral", label: "Quadril na descida", display: `${f1(pct)}%`, status,
      note: status === "ok" ? "centralizado" : `deslocado para o lado ${side}`,
      text: `Quadril deslocado para o lado ${side} durante a descida (${f1(pct)}% da distância entre os tornozelos).`
    });
  }
  return out.filter(Boolean);
}

function squatSide(lm: Pt[], w: number, h: number): Metric[] {
  const s = sideIdx(lm);
  if (!has(lm, s.sh, s.hip, s.kn, s.an)) return [];
  const out: Metric[] = [];
  const dir = facing(lm, w, s.ear, s.ft, s.he);
  const S = px(lm, s.sh, w, h), H = px(lm, s.hip, w, h), K = px(lm, s.kn, w, h), A = px(lm, s.an, w, h);

  const thigh = deg(Math.atan2(K.y - H.y, Math.max(1, Math.abs(K.x - H.x))));
  const depth = thigh > 10 ? "acima do paralelo" : thigh >= -10 ? "no paralelo" : "abaixo do paralelo";
  out.push({
    key: "profundidade", label: "Profundidade", display: `${f1(Math.abs(thigh))}°`, status: "ok", note: depth,
    text: `Profundidade ${depth} (coxa a ${f1(Math.abs(thigh))}° da horizontal).`
  });

  const trunk = deg(Math.atan(Math.abs(S.x - H.x) / Math.max(10, H.y - S.y)));
  const forward = (S.x - H.x) * dir > 0;
  const ts: Status = trunk <= 55 ? "ok" : trunk <= 70 ? "atencao" : "alerta";
  out.push({
    key: "tronco_agacho", label: "Inclinação do tronco", display: `${f1(trunk)}°`, status: ts,
    note: ts === "ok" ? "dentro do esperado" : "muito inclinado",
    text: `Tronco inclinado ${forward ? "para frente" : "para trás"} cerca de ${f1(trunk)}° em relação à vertical.`
  });

  const shin = deg(Math.atan(Math.abs(K.x - A.x) / Math.max(10, A.y - K.y)));
  const ss: Status = shin <= 45 ? "ok" : "atencao";
  out.push({
    key: "canela", label: "Inclinação da canela", display: `${f1(shin)}°`, status: ss,
    note: ss === "ok" ? "dentro do esperado" : "joelho muito à frente",
    text: `Canela inclinada ${f1(shin)}° em relação à vertical, com o joelho bem à frente do tornozelo.`
  });
  return out;
}

export function computeMetrics(kind: PostureKind, lm: Pt[], w: number, h: number): Metric[] {
  if (!lm || lm.length < 29) return [];
  switch (kind) {
    case "frente": case "costas": return frontal(lm, w, h, kind);
    case "lado": return lateral(lm, w, h);
    case "agachamento_frente": return squatFront(lm, w, h);
    case "agachamento_lado": return squatSide(lm, w, h);
  }
}

/** Texto automático da análise; o personal pode editar antes de salvar. */
export function buildAnalysis(kind: PostureKind, metrics: Metric[]): string {
  if (!metrics.length) return "Não consegui medir esta imagem. Confira se o corpo inteiro aparece e ajuste os pontos.";
  const issues = metrics.filter(m => m.status !== "ok");
  const goods = metrics.filter(m => m.status === "ok" && !isSquat(kind));
  const parts: string[] = [];
  if (isSquat(kind)) {
    parts.push(metrics.map(m => m.text).filter((_, i) => metrics[i].status !== "ok" || metrics[i].key === "profundidade").join(" "));
    if (!issues.length) parts.push("Sem desvios relevantes nas medidas calculadas.");
  } else {
    if (issues.length) parts.push("Pontos de atenção: " + issues.map(m => m.text).join(" "));
    if (goods.length) parts.push("Dentro do esperado: " + goods.map(m => m.label.toLowerCase()).join(", ") + ".");
    if (!issues.length) parts.push("Sem desvios relevantes nas medidas calculadas.");
  }
  return parts.filter(Boolean).join("\n\n");
}

export const STATUS_COLOR: Record<Status, string> = { ok: "#7fd99a", atencao: "#E3B85F", alerta: "#f87171" };
