const PUSH_CACHE = "richlist-push-state-v1";
const BASELINE_PATH = "/__richlist_push_baseline__";
const HOME_URL = "/my-updates.html";

function followIds(follow) {
  return {
    news: (follow.news || []).map(item => String(item.id || item.url || "")).filter(Boolean).slice(0, 100),
    events: (follow.events || []).map(item => String(item.id || "")).filter(Boolean).slice(0, 100)
  };
}

async function readBaseline(cache) {
  const response = await cache.match(new URL(BASELINE_PATH, self.location.origin).toString());
  if (!response) return null;
  try {
    const data = await response.json();
    return data && data.state && typeof data.state === "object" ? data.state : {};
  } catch {
    return {};
  }
}

async function writeBaseline(cache, state) {
  await cache.put(
    new URL(BASELINE_PATH, self.location.origin).toString(),
    new Response(JSON.stringify({ version: 1, state, updatedAt: Date.now() }), {
      headers: { "content-type": "application/json" }
    })
  );
}

async function buildNotification() {
  const response = await fetch(new URL("/api/follows/updates", self.location.origin), {
    credentials: "include",
    cache: "no-store",
    headers: { accept: "application/json" }
  });
  if (!response.ok) return null;

  const data = await response.json();
  const cache = await caches.open(PUSH_CACHE);
  const previous = await readBaseline(cache);
  const next = { ...(previous || {}) };
  const newItems = [];

  // No baseline means this push cannot be reliably distinguished from old items.
  // Refresh the baseline silently instead of sending historical notifications.
  if (!previous) {
    (data.follows || []).forEach(follow => { next[follow.slug] = followIds(follow); });
    await writeBaseline(cache, next);
    return null;
  }

  (data.follows || []).forEach(follow => {
    const ids = followIds(follow);
    const before = previous[follow.slug] || { news: [], events: [] };
    const oldNews = new Set(before.news || []);
    const oldEvents = new Set(before.events || []);

    if (follow.preferences?.newsEnabled !== false) {
      (follow.news || []).forEach(item => {
        const id = String(item.id || item.url || "");
        if (id && !oldNews.has(id)) newItems.push({
          slug: follow.slug,
          name: follow.name || follow.slug,
          kind: "News",
          title: item.title || "A new news update is available."
        });
      });
    }
    if (follow.preferences?.eventsEnabled !== false) {
      (follow.events || []).forEach(item => {
        const id = String(item.id || "");
        if (id && !oldEvents.has(id)) newItems.push({
          slug: follow.slug,
          name: follow.name || follow.slug,
          kind: "Event",
          title: item.title || "A new public event has been announced."
        });
      });
    }
    next[follow.slug] = ids;
  });

  await writeBaseline(cache, next);
  if (!newItems.length) return {
    title: "RICHLIST updates",
    body: "New information is available for someone you follow. Open My Updates to view it.",
    url: HOME_URL,
    tag: "richlist-updates"
  };

  const item = newItems[0];
  return {
    title: item.name + " · RICHLIST",
    body: item.kind + ": " + item.title,
    url: HOME_URL + "?person=" + encodeURIComponent(item.slug),
    tag: "richlist-" + item.slug + "-" + item.kind.toLowerCase()
  };
}

self.addEventListener("push", event => {
  event.waitUntil((async () => {
    try {
      const notification = await buildNotification();
      // No active RICHLIST session: do not display a user-specific update.
      if (!notification) return;
      await self.registration.showNotification(notification.title, {
        body: notification.body,
        icon: "/assets/favicon.svg",
        badge: "/assets/favicon.svg",
        tag: notification.tag,
        renotify: true,
        data: { url: notification.url }
      });
    } catch {
      // Never expose subscription or account data in a notification fallback.
    }
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || HOME_URL, self.location.origin).toString();
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientsList) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        if ("navigate" in client) await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
