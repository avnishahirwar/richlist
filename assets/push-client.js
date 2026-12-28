const BASELINE_CACHE = "richlist-push-state-v1";
const BASELINE_PATH = "/__richlist_push_baseline__";

function base64UrlToBytes(value) {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function idsForFollow(follow) {
  return {
    news: (follow.news || []).map(item => String(item.id || item.url || "")).filter(Boolean).slice(0, 100),
    events: (follow.events || []).map(item => String(item.id || "")).filter(Boolean).slice(0, 100)
  };
}

async function savePushBaseline() {
  const response = await fetch("/api/follows/updates", {
    credentials: "same-origin",
    cache: "no-store"
  });
  if (!response.ok) return false;
  const data = await response.json();
  const state = {};
  (data.follows || []).forEach(follow => {
    state[follow.slug] = idsForFollow(follow);
  });
  const cache = await caches.open(BASELINE_CACHE);
  await cache.put(
    new URL(BASELINE_PATH, window.location.origin).toString(),
    new Response(JSON.stringify({ version: 1, state, updatedAt: Date.now() }), {
      headers: { "content-type": "application/json" }
    })
  );
  return true;
}

export async function ensurePushSubscription() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    throw new Error("This browser does not support background push notifications.");
  }
  if (!window.isSecureContext) {
    throw new Error("Background alerts require a secure HTTPS connection.");
  }

  let permission = Notification.permission;
  if (permission === "default") permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission was not granted. Enable it in your browser settings.");
  }

  const keyResponse = await fetch("/api/push/key", { cache: "no-store" });
  const keyData = await keyResponse.json().catch(() => ({}));
  if (!keyResponse.ok || !keyData.available || !keyData.publicKey) {
    throw new Error("Background push is not configured on RICHLIST yet.");
  }

  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToBytes(keyData.publicKey)
    });
  }

  const response = await fetch("/api/push/subscribe", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ subscription: subscription.toJSON() })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "This device could not be registered for background alerts.");

  // Baseline existing items so a new device is not notified about old news/events.
  const baselineSaved = await savePushBaseline();
  if (!baselineSaved) throw new Error("Your existing updates could not be saved as the alert baseline. Try again while signed in.");
  return { registered: true };
}


export async function disablePushSubscription() {
  if (!("serviceWorker" in navigator)) {
    throw new Error("This browser does not have a RICHLIST service worker.");
  }

  const registration = await navigator.serviceWorker.getRegistration("/");
  if (!registration) return { removed: false };

  const subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    const response = await fetch("/api/push/subscribe", {
      method: "DELETE",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint: subscription.endpoint })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "This device's push subscription could not be removed.");
    const unsubscribed = await subscription.unsubscribe();
    if (!unsubscribed) throw new Error("The browser did not remove this device's push subscription.");
  }

  await caches.delete(BASELINE_CACHE);
  await registration.unregister();
  return { removed: true };
}
