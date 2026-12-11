/* eslint-disable no-undef */
// Service worker for Firebase Cloud Messaging Web Push on teacher sites (step 9.4, FR-N03).
// Handles standard Web Push events without external importScripts so strict CSP stays clean.

function safeRelativeUrl(raw) {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/learn/notifications";
  }
  // Reject backslashes and ASCII control characters before WHATWG URL resolution.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001F\u007F\\]/.test(raw)) return "/learn/notifications";
  try {
    const parsed = new URL(raw, self.location.origin);
    if (parsed.origin !== self.location.origin) return "/learn/notifications";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/learn/notifications";
  }
}

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    const text = event.data ? event.data.text() : "";
    payload = text ? { data: { title: "Itqan", body: text } } : {};
  }

  const data = payload.data || {};
  const notif = payload.notification || {};
  const title = data.title || notif.title || "Itqan";
  const body = data.body || notif.body || "";
  const url = safeRelativeUrl(data.url || (payload.fcmOptions && payload.fcmOptions.link));
  const tag = data.notificationId || data.type || "itqan-notification";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      let anyFocused = false;
      for (const client of windowClients) {
        if (client.focused) anyFocused = true;
        try {
          client.postMessage({ type: "itqan-push", payload: data });
        } catch {
          // Ignore clients that cannot receive messages.
        }
      }

      // Skip OS alert when a student tab is already focused (SSE updates the bell live).
      if (anyFocused) return;

      return self.registration.showNotification(title, {
        body,
        icon: "/icon.svg",
        badge: "/icon.svg",
        tag,
        data: { url },
      });
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath = safeRelativeUrl(event.notification.data && event.notification.data.url);
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          return client
            .navigate(targetUrl)
            .catch(() => client)
            .then(() => client.focus());
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    }),
  );
});
