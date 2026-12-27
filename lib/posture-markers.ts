// Adesivos de referência: acha manchas da cor escolhida na imagem e encaixa os pontos do corpo nelas.
// Roda no navegador; nada sai do aparelho.
import { isSide, LM, type Pt, type PostureKind } from "@/lib/posture";

export type Marker = { h: number; s: number; v: number; tol: number };
export type Blob = { x: number; y: number; area: number };

export function rgbToHsv(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

export function hsvToHex(h: number, s: number, v: number) {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  const x = (n: number) => Math.round(f(n) * 255).toString(16).padStart(2, "0");
  return `#${x(5)}${x(3)}${x(1)}`;
}

let tmp: HTMLCanvasElement | null = null;
function scratch(w: number, h: number) {
  if (!tmp) tmp = document.createElement("canvas");
  tmp.width = w; tmp.height = h;
  return tmp.getContext("2d", { willReadFrequently: true })!;
}

/** Cor do adesivo tocado: média de uma pequena área ao redor do ponto (x, y em 0..1). */
export function sampleMarker(src: HTMLCanvasElement, x: number, y: number): Marker | null {
  const ctx = src.getContext("2d", { willReadFrequently: true }); if (!ctx) return null;
  const cx = Math.round(x * src.width), cy = Math.round(y * src.height), r = 3;
  const x0 = Math.max(0, cx - r), y0 = Math.max(0, cy - r);
  const w = Math.min(src.width - x0, r * 2 + 1), h = Math.min(src.height - y0, r * 2 + 1);
  if (w < 1 || h < 1) return null;
  const d = ctx.getImageData(x0, y0, w, h).data;
  let R = 0, G = 0, B = 0; const n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; }
  const c = rgbToHsv(R / n, G / n, B / n);
  return { h: Math.round(c.h), s: +c.s.toFixed(2), v: +c.v.toFixed(2), tol: 18 };
}

export function findBlobs(src: HTMLCanvasElement, m: Marker): Blob[] {
  const sc = Math.min(1, 480 / Math.max(src.width, src.height));
  const w = Math.max(8, Math.round(src.width * sc)), h = Math.max(8, Math.round(src.height * sc));
  const ctx = scratch(w, h);
  ctx.drawImage(src, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const mask = new Uint8Array(w * h);
  const chroma = m.s >= 0.25;
  const minS = Math.max(0.35, m.s * 0.55), minV = Math.max(0.2, m.v * 0.5);
  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    const c = rgbToHsv(px[p], px[p + 1], px[p + 2]);
    if (chroma) {
      let dh = Math.abs(c.h - m.h); if (dh > 180) dh = 360 - dh;
      if (dh <= m.tol && c.s >= minS && c.v >= minV) mask[i] = 1;
    } else if (c.s < 0.28 && Math.abs(c.v - m.v) < 0.22) mask[i] = 1;
  }
  const minA = Math.max(5, w * h * 0.00008), maxA = w * h * 0.012;
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h), out: Blob[] = [];
  for (let s0 = 0; s0 < mask.length; s0++) {
    if (!mask[s0] || seen[s0]) continue;
    let top = 0, area = 0, sx = 0, sy = 0;
    stack[top++] = s0; seen[s0] = 1;
    while (top) {
      const i = stack[--top]; const x = i % w, y = (i / w) | 0;
      area++; sx += x; sy += y;
      if (x > 0 && mask[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack[top++] = i - 1; }
      if (x < w - 1 && mask[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack[top++] = i + 1; }
      if (y > 0 && mask[i - w] && !seen[i - w]) { seen[i - w] = 1; stack[top++] = i - w; }
      if (y < h - 1 && mask[i + w] && !seen[i + w]) { seen[i + w] = 1; stack[top++] = i + w; }
    }
    if (area >= minA && area <= maxA) out.push({ x: sx / area / w, y: sy / area / h, area });
  }
  return out;
}

/** Pontos do corpo que recebem adesivo em cada tipo de avaliação. */
export function stickerTargets(kind: PostureKind, lm: Pt[]): number[] {
  if (isSide(kind)) {
    const left = [7, 11, 23, 25, 27].reduce((s, i) => s + (lm[i]?.v ?? 0.5), 0) >= [8, 12, 24, 26, 28].reduce((s, i) => s + (lm[i]?.v ?? 0.5), 0);
    return left ? [LM.earL, LM.shL, LM.hipL, LM.knL, LM.anL] : [LM.earR, LM.shR, LM.hipR, LM.knR, LM.anR];
  }
  return [LM.shL, LM.shR, LM.hipL, LM.hipR, LM.knL, LM.knR, LM.anL, LM.anR];
}

/** Encaixa cada ponto do corpo no adesivo mais próximo (até ~9% da altura da imagem). */
export function snapToMarkers(lm: Pt[], blobs: Blob[], w: number, h: number, targets: number[]) {
  const R = 0.09 * h;
  const pairs: { t: number; b: number; d: number }[] = [];
  for (const t of targets) {
    if (!lm[t]) continue;
    blobs.forEach((b, bi) => {
      const d = Math.hypot((lm[t].x - b.x) * w, (lm[t].y - b.y) * h);
      if (d <= R) pairs.push({ t, b: bi, d });
    });
  }
  pairs.sort((a, b) => a.d - b.d);
  const usedT = new Set<number>(), usedB = new Set<number>();
  const out: Pt[] = lm.map(p => ({ ...p, s: false }));
  for (const p of pairs) {
    if (usedT.has(p.t) || usedB.has(p.b)) continue;
    usedT.add(p.t); usedB.add(p.b);
    out[p.t] = { ...out[p.t], x: blobs[p.b].x, y: blobs[p.b].y, s: true };
  }
  return { lm: out, found: usedT.size, total: targets.length };
}

export const STICKER_GUIDE: Record<PostureKind, string[]> = {
  frente: ["Ponta do ombro (acrômio), direito e esquerdo", "Osso da frente do quadril, direito e esquerdo", "Centro da patela (joelho), direito e esquerdo", "Meio do tornozelo, direito e esquerdo"],
  costas: ["Ponta do ombro (acrômio), direito e esquerdo", "Covinhas laterais da lombar (quadril), direita e esquerda", "Meio da dobra atrás do joelho, direito e esquerdo", "Meio do tornozelo, atrás, direito e esquerdo"],
  lado: ["Orelha (na frente do furinho do ouvido)", "Ponta do ombro (acrômio)", "Osso lateral do quadril (trocânter)", "Lateral do joelho, na linha da articulação", "Osso lateral do tornozelo"],
  agachamento_frente: ["Ponta do ombro (acrômio), direito e esquerdo", "Osso da frente do quadril, direito e esquerdo", "Centro da patela (joelho), direito e esquerdo", "Meio do tornozelo, direito e esquerdo"],
  agachamento_lado: ["Orelha (na frente do furinho do ouvido)", "Ponta do ombro (acrômio)", "Osso lateral do quadril (trocânter)", "Lateral do joelho, na linha da articulação", "Osso lateral do tornozelo"]
};
