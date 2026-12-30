// При обновлении CSS и JS меняй также ?v= в index.html и SHELL_ASSETS.
const VERSION = "v8";
const CACHE_PREFIX = "trip-";
const SHELL_CACHE = `${CACHE_PREFIX}shell-${VERSION}`;
const MEDIA_CACHE = `${CACHE_PREFIX}media-${VERSION}`;

const SHELL_ASSETS = [
  "./",
  "style.css?v=8",
  "guide.js?v=8",
  "atlas.js?v=8",
  "paper.svg",
  "vendor/motion-15.0.4/motion.js",
];

const MEDIA_ASSETS = [
  "literata.woff2",
  "istanbul-1200.webp",
  "istanbul-1600.webp",
  "istanbul.webp",
  "photos/menemen-small.webp",
  "photos/kahvalti-small.webp",
  "photos/mercimek-small.webp",
  "photos/tantuni-small.webp",
  "photos/ayasofya-small.webp",
  "photos/balat-small.webp",
  "photos/bazaar-small.webp",
  "photos/blue-mosque-small.webp",
  "photos/boris-small.webp",
  "photos/bridge-small.webp",
  "photos/cistern-small.webp",
  "photos/fener-small.webp",
  "photos/karakoy-small.webp",
  "photos/market-small.webp",
  "photos/moda-small.webp",
  "photos/modern-small.webp",
  "photos/sec-small.webp",
  "photos/suleymaniye-small.webp",
  "photos/topkapi-small.webp",
  "photos/tower-small.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS.map(url => new Request(url, { cache: "reload" })))),
      caches.open(MEDIA_CACHE).then((cache) => cache.addAll(MEDIA_ASSETS)),
    ]).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith(CACHE_PREFIX) &&
                key !== SHELL_CACHE &&
                key !== MEDIA_CACHE,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isMedia(pathname) {
  return (
    pathname.includes("/photos/") ||
    /\/istanbul(?:-\d+)?\.webp$/.test(pathname) ||
    /\/literata\.(?:woff2|ttf)$/.test(pathname)
  );
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request, { cache: "no-cache" });
    if (response.ok && response.type === "basic") {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached =
      (await cache.match(request, { ignoreSearch: true })) ||
      (request.mode === "navigate" ? await cache.match("./") : undefined);
    if (cached) return cached;
    if (request.mode === "navigate") {
      return new Response("Нет подключения к сети.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, SHELL_CACHE));
  } else if (isMedia(url.pathname)) {
    event.respondWith(cacheFirst(request, MEDIA_CACHE));
  } else {
    event.respondWith(networkFirst(request, SHELL_CACHE));
  }
});
