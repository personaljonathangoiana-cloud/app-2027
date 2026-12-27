import { NextRequest } from "next/server";
import { cleanInstagram, isValidInstagram } from "@/lib/instagram";

export const runtime = "nodejs";

/** Foto pública do perfil do Instagram para o aluno conferir no cadastro. Melhor esforço: se não achar, devolve 404 e a tela mostra só a inicial. */
const hits = new Map<string, { n: number; t: number }>();
/** Limite simples por IP (30 consultas por minuto) para ninguém usar esta rota como proxy. */
function tooMany(ip: string) {
  const now = Date.now(), h = hits.get(ip);
  if (!h || now - h.t > 60_000) { hits.set(ip, { n: 1, t: now }); if (hits.size > 2000) hits.clear(); return false; }
  h.n += 1; return h.n > 30;
}

export async function GET(req: NextRequest) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "anon";
  if (tooMany(ip)) return new Response(null, { status: 429, headers: { "retry-after": "60" } });
  const user = cleanInstagram(req.nextUrl.searchParams.get("u") || "");
  if (!isValidInstagram(user)) return new Response(null, { status: 400 });
  try {
    const r = await fetch(`https://unavatar.io/instagram/${encodeURIComponent(user)}?fallback=false`, { signal: AbortSignal.timeout(6000), headers: { accept: "image/*" } });
    const type = r.headers.get("content-type") || "";
    if (!r.ok || !type.startsWith("image/")) return new Response(null, { status: 404, headers: { "cache-control": "public, s-maxage=600" } });
    const buf = await r.arrayBuffer();
    if (buf.byteLength > 1_500_000) return new Response(null, { status: 404 });
    return new Response(buf, { headers: { "content-type": type, "cache-control": "public, max-age=3600, s-maxage=86400" } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
