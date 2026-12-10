const CACHE = "msu-store-v4";
const CORE = ["/", "/icon.svg?v=3", "/site.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put("/", copy));
          return response;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }

  const cacheable =
    url.pathname.startsWith("/_next/static/") ||
    ["/icon.svg", "/icon-192.png", "/icon-512.png", "/favicon.ico", "/site.webmanifest", "/og.png"].includes(url.pathname);
  if (!cacheable) return;

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok && response.type === "basic") {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
      }
      return response;
    })),
  );
});

// Web Push: show the notification sent by /api/push/send, even with no tab open.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = typeof data.title === "string" ? data.title : "Msu Store";
  const body = typeof data.body === "string" ? data.body : "You have a new notification.";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon-192.png",
      badge: "/favicon.ico",
      tag: typeof data.tag === "string" ? data.tag : "msu-store-notification",
      data: { url: typeof data.url === "string" ? data.url : "/inbox" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Only ever navigate within our own origin, even if payload data is tampered with.
  const target = new URL((event.notification.data && event.notification.data.url) || "/inbox", self.location.origin);
  const destination = target.pathname + target.search + target.hash;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          return client.focus().then(() => (typeof client.navigate === "function" ? client.navigate(destination) : undefined));
        }
      }
      return self.clients.openWindow ? self.clients.openWindow(destination) : undefined;
    }),
  );
});
