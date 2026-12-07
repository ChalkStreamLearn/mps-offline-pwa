const CACHE_NAME = "mpse-offline-pwa-v3";
const CACHE_PREFIX = "mpse-offline-pwa-";
const STATIC_ASSETS = [
  "./index.html",
  "./app.js",
  "./mpse_engine.js",
  "./engine_dictionary.js",
  "./style.css",
  "./manifest.webmanifest",
  "./offline.html",
  "./icons/icon-72.svg",
  "./icons/icon-96.svg",
  "./icons/icon-128.svg",
  "./icons/icon-144.svg",
  "./icons/icon-152.svg",
  "./icons/icon-192.svg",
  "./icons/icon-384.svg",
  "./icons/icon-512.svg",
];
const APP_BASE = new URL(self.registration.scope);
const STATIC_PATHS = new Set(
  STATIC_ASSETS.map((asset) => new URL(asset, APP_BASE).pathname)
);
const INDEX_PATH = new URL("./index.html", APP_BASE).pathname;
const OFFLINE_PATH = new URL("./offline.html", APP_BASE).pathname;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== APP_BASE.origin || !url.pathname.startsWith(APP_BASE.pathname)) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      if (request.method !== "GET") {
        return new Response("Offline app: network requests are disabled.", { status: 503 });
      }

      if (request.mode === "navigate") {
        return (
          (await cache.match(INDEX_PATH)) ||
          (await cache.match(OFFLINE_PATH)) ||
          new Response("Offline files have not been installed yet.", { status: 503 })
        );
      }

      if (!STATIC_PATHS.has(url.pathname)) {
        return new Response("Offline app: this resource is not available.", { status: 404 });
      }

      return (
        (await cache.match(url.pathname)) ||
        new Response("Offline asset is not cached.", { status: 503 })
      );
    })
  );
});
