
const CACHE_NAME = "copycat-static-v3";
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll([
        OFFLINE_URL,
        "/copycat-icon-192.png",
        "/copycat-icon-512.png",
      ])
    )
  );

  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // Next.js serves versioned assets and development HMR chunks under this path.
  if (url.pathname.startsWith("/_next/")) {
    return;
  }

  // Never cache API requests or authenticated data.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/auth/")
  ) {
    return;
  }

  // Network-first navigation with an offline fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(OFFLINE_URL);
        return cached || Response.error();
      })
    );
    return;
  }

  // Cache static assets only.
  if (
    ["style", "script", "image", "font"].includes(request.destination)
  ) {
    event.respondWith(
      caches.match(request).then(async (cached) => {
        if (cached) return cached;

        try {
          const response = await fetch(request);

          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone());
          }

          return response;
        } catch {
          return Response.error();
        }
      })
    );
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "Copy Cat", body: event.data.text() };
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || "Copy Cat", {
      body: payload.body || "You have a new notification.",
      icon: "/copycat-icon-192.png",
      data: { url: payload.url || "/notifications" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const path = event.notification.data?.url || "/notifications";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true })
      .then(async (clients) => {
        const target = new URL(path, self.location.origin);
        if (target.origin !== self.location.origin) {
          target.href = new URL("/notifications", self.location.origin).href;
        }

        const client = clients.find(
          (candidate) => new URL(candidate.url).origin === target.origin,
        );
        if (client) {
          await client.navigate(target.href);
          return client.focus();
        }

        return self.clients.openWindow(target.href);
      }),
  );
});
