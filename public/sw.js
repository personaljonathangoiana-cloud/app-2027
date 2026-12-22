/* Service worker do JG PERFORMANCE:
   - arquivos estáticos (/_next/static, ícones, bonecos): cache-first
   - app do ALUNO (início, treinos/ficha, ciência, nutrição): abre na hora com a cópia guardada no celular
     e atualiza em segundo plano (stale-while-revalidate); sem internet, abre a última cópia
   - qualquer ação do aluno (salvar treino, sair, entrar...) apaga as cópias para nunca mostrar dado velho
   - painel do personal (admin), APIs, Supabase e vídeos: sempre da rede, nunca guardados */
const VERSION = "jg-v7";
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;
const CACHEABLE = /^\/aluno\/(inicio|treinos|ciencia|nutricao)(\/|$)/;
const MAX_PAGES = 40;
const lastNotify = new Map();

function pageKey(url, rsc) {
  const p = new URLSearchParams(url.search); p.delete("_rsc");
  const q = p.toString();
  return new Request(url.origin + url.pathname + "?" + (q ? q + "&" : "") + "__jg=" + (rsc ? "rsc" : "html"));
}
async function notifyUpdated(url) {
  const last = lastNotify.get(url.pathname) || 0;
  if (Date.now() - last < 20000) return;
  lastNotify.set(url.pathname, Date.now());
  const cs = await self.clients.matchAll({ type: "window" });
  for (const c of cs) c.postMessage({ type: "jg-page-updated", path: url.pathname });
}
async function trimPages(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_PAGES; i++) await cache.delete(keys[i]);
}
async function pageSWR(e, req, url, rsc) {
  const cache = await caches.open(PAGES);
  const key = pageKey(url, rsc);
  let hit = await cache.match(key, { ignoreVary: true });
  const age = hit ? Date.now() - new Date(hit.headers.get("date") || 0).getTime() : 0;
  if (hit && age > 14 * 86400000) { await cache.delete(key); hit = undefined; } // cópia muito antiga não é usada
  const hitCopy = hit ? hit.clone() : null; // o corpo de "hit" será consumido pela página
  const update = fetch(req).then(async (res) => {
    if (res.redirected) { // sessão expirou: apaga a cópia e avisa para recarregar
      if (hit) { await cache.delete(key); await notifyUpdated(url); }
      return res;
    }
    if (res.status !== 200) return res;
    const copy = res.clone(), compare = res.clone();
    if (hit) {
      const [a, b] = await Promise.all([hitCopy.text(), compare.text()]);
      if (a !== b) {
        await cache.put(key, copy);
        if (!rsc) await cache.delete(pageKey(url, true)); // o recarregar interno busca a versão nova
        await notifyUpdated(url);
      }
    } else {
      await cache.put(key, copy);
    }
    await trimPages(cache);
    return res;
  });
  if (hit) { e.waitUntil(update.catch(() => {})); return hit; }
  return update.catch(async () => {
    if (req.mode === "navigate") return (await caches.match("/offline")) || new Response("Sem conexão", { status: 503 });
    throw new Error("offline");
  });
}
const PRECACHE = ["/offline", "/icons/icon-192-v2.png", "/icons/icon-512-v2.png", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET") {
    // qualquer ação do aluno (salvar treino, entrar, sair...) invalida as cópias guardadas
    if (url.origin === self.location.origin && url.pathname.startsWith("/aluno")) {
      e.respondWith(fetch(req).then(async (res) => { await caches.delete(PAGES); return res; }));
    }
    return;
  }
  if (url.origin !== self.location.origin) return; // Supabase, vídeos, YouTube: direto da rede
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  if (CACHEABLE.test(url.pathname) && !url.searchParams.has("ok") && !url.searchParams.has("erro") && !req.headers.get("next-router-prefetch")) {
    const rsc = req.headers.get("rsc") === "1";
    if (req.mode === "navigate" || rsc) { e.respondWith(pageSWR(e, req, url, rsc)); return; }
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/body/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(STATIC).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match("/offline").then((r) => r || new Response("Sem conexão", { status: 503 }))));
  }
});

/* ---- Notificações push ---- */
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "JG Performance", body: e.data ? e.data.text() : "" }; }
  const title = d.title || "JG Performance";
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || "",
    icon: "/icons/icon-192-v2.png",
    badge: "/icons/icon-192-v2.png",
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url: d.url || "/aluno/inicio" }
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/aluno/inicio";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ("focus" in c) { c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
