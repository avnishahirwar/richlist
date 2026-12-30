const byId = id => document.getElementById(id);
const POLL_INTERVAL_MS = 15 * 60 * 1000;
const STORAGE_PREFIX = "richlist:my-updates:v1:";

const state = {
  follows: [],
  profileMap: new Map(),
  filter: "all",
  polling: null,
  refreshing: false,
  storageKey: STORAGE_PREFIX + "anonymous",
  seen: {}
};

function make(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined && value !== null) node.textContent = String(value);
  return node;
}

function safeHttps(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function profileName(slug) {
  const record = state.profileMap.get(slug);
  return record?.name || slug.split("-").map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function dateLabel(value, timeZone = "Asia/Kolkata") {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

function readSeen() {
  try {
    const parsed = JSON.parse(localStorage.getItem(state.storageKey) || "{}");
    state.seen = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    state.seen = {};
  }
}

function writeSeen() {
  try {
    localStorage.setItem(state.storageKey, JSON.stringify(state.seen));
  } catch {
    // The in-memory feed still works when local storage is unavailable.
  }
}

async function accountStorageKey() {
  try {
    const response = await fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    const email = String(data.user?.email || "").trim().toLowerCase();
    if (!email || !crypto?.subtle) return;
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email));
    const hash = [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, "0")).join("");
    state.storageKey = STORAGE_PREFIX + hash.slice(0, 24);
  } catch {
    // Use the local fallback key without blocking the feed.
  }
}

function collectIds(follow) {
  return [
    ...(follow.news || []).map(item => "news:" + (item.id || item.url)).filter(Boolean),
    ...(follow.events || []).map(item => "event:" + item.id).filter(Boolean)
  ];
}

function detectNewItems(follows) {
  let hasStoredBaseline = false;
  try {
    hasStoredBaseline = localStorage.getItem(state.storageKey) !== null;
  } catch {
    hasStoredBaseline = Object.keys(state.seen).length > 0;
  }

  for (const follow of follows) {
    const ids = collectIds(follow);
    const previous = new Set(Array.isArray(state.seen[follow.slug]) ? state.seen[follow.slug] : []);
    const isFirstSnapshot = !hasStoredBaseline || !Array.isArray(state.seen[follow.slug]);
    const fresh = isFirstSnapshot ? [] : ids.filter(id => !previous.has(id));
    if (fresh.length) notifyNewItems(follow, fresh);
    state.seen[follow.slug] = [...new Set([...previous, ...ids])].slice(-200);
  }
  writeSeen();
}

function notifyNewItems(follow, freshIds) {
  const prefs = follow.preferences || {};
  const newsAllowed = prefs.newsEnabled !== false;
  const eventsAllowed = prefs.eventsEnabled !== false;
  const freshNews = freshIds.some(id => id.startsWith("news:")) && newsAllowed;
  const freshEvents = freshIds.some(id => id.startsWith("event:")) && eventsAllowed;
  if (!freshNews && !freshEvents) return;

  const name = profileName(follow.slug);
  const summary = [freshNews ? "New news" : "", freshEvents ? "New event" : ""].filter(Boolean).join(" · ");
  const status = byId("my-updates-status");
  if (status) status.textContent = summary + " from "+ name +". Your feed is up to date.";

  if (prefs.browserEnabled && "Notification" in window && Notification.permission === "granted") {
    const item = freshNews
      ? (follow.news || []).find(entry => freshIds.includes("news:" + (entry.id || entry.url)))
      : (follow.events || []).find(entry => freshIds.includes("event:" + entry.id));
    try {
      new Notification(name + " · RICHLIST", {
        body: (freshNews ? "New news: " : "New event: ") + (item?.title || "A new update is available."),
        icon: "/assets/favicon.svg",
        tag: "richlist-" + follow.slug + "-update"
      });
    } catch {
      // The feed status remains visible if native notifications are blocked.
    }
  }
}

function updateSummary() {
  const newsCount = state.follows.reduce((total, follow) => total + (follow.news || []).length, 0);
  const eventCount = state.follows.reduce((total, follow) => total + (follow.events || []).length, 0);
  byId("updates-follow-count").textContent = state.follows.length.toLocaleString("en-IN");
  byId("updates-news-count").textContent = newsCount.toLocaleString("en-IN");
  byId("updates-event-count").textContent = eventCount.toLocaleString("en-IN");
}

function addExternalLink(parent, href, text, className = "text-link") {
  const safe = safeHttps(href);
  if (!safe) return;
  const link = make("a", className, text);
  link.href = safe;
  link.target = "_blank";
  link.rel = "noopener noreferrer nofollow";
  parent.append(link);
}

function renderPreferences(follow, card) {
  const preferences = { newsEnabled: true, eventsEnabled: true, browserEnabled: false, pushEnabled: false, ...(follow.preferences || {}) };
  const panel = make("div", "my-updates-preferences");
  panel.append(make("h3", "", "Alert settings"));

  const status = make("p", "my-updates-preference-status");
  status.setAttribute("role", "status");

  const rows = [
    ["newsEnabled", "News alerts"],
    ["eventsEnabled", "Event alerts"],
    ["browserEnabled", "Browser notifications while RICHLIST is open"],
    ["pushEnabled", "Background push alerts (also when the site is closed)"]
  ];

  rows.forEach(([key, label]) => {
    const wrap = make("label", "my-updates-preference");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = preferences[key] === true;
    input.addEventListener("change", async () => {
      const requested = input.checked;
      input.disabled = true;
      status.textContent = "";

      if (key === "pushEnabled" && requested) {
        try {
          const { ensurePushSubscription } = await import("/assets/push-client.js?v=754ef86c953d8ba6");
          await ensurePushSubscription();
        } catch (error) {
          input.checked = false;
          preferences.pushEnabled = false;
          status.textContent = error.message || "Background push could not be enabled.";
          input.disabled = false;
          return;
        }
      }

      if (key === "browserEnabled" && requested) {
        if (!("Notification" in window)) {
          input.checked = false;
          status.textContent = "This browser does not support notifications.";
          input.disabled = false;
          return;
        }
        let permission = Notification.permission;
        if (permission === "default") permission = await Notification.requestPermission();
        if (permission !== "granted") {
          input.checked = false;
          preferences.browserEnabled = false;
          status.textContent = "Browser notification permission was not granted.";
          input.disabled = false;
          return;
        }
      }

      const next = { ...preferences, [key]: requested };
      try {
        const response = await fetch("/api/follows/preferences", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ slug: follow.slug, ...next })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Alert settings could not be saved.");
        Object.assign(preferences, result.preferences || next);
        follow.preferences = { ...preferences };
        input.checked = preferences[key] === true;
        status.textContent = "Alert settings saved.";
      } catch (error) {
        input.checked = preferences[key] === true;
        status.textContent = error.message || "Alert settings could not be saved.";
      } finally {
        input.disabled = false;
      }
    });
    wrap.append(input, make("span", "", label));
    panel.append(wrap);
  });

  panel.append(status);
  card.append(panel);
}

function renderNews(follow, host) {
  const section = make("section", "my-updates-section");
  const heading = make("h3", "my-updates-section-title", "Latest news");
  section.append(heading);
  const news = (follow.news || []).filter(item => safeHttps(item.url));
  if (!news.length) {
    const message = follow.newsStatus === "not_cached"
      ? "No news cache yet. Open this person's profile to check the latest news."
      : follow.newsStale
        ? "The saved news cache is empty or expired. Open the profile to retry the source."
        : "No matching news items are currently saved.";
    section.append(make("p", "my-updates-empty", message));
  } else {
    news.slice(0, 8).forEach(article => {
      const item = make("article", "my-update-item");
      addExternalLink(item, article.url, article.title || profileName(follow.slug), "my-update-title");
      const meta = [article.sourceName || article.domain, dateLabel(article.publishedAt || article.indexedAt)].filter(Boolean).join(" · ");
      if (meta) item.append(make("p", "my-update-meta", meta));
      section.append(item);
    });
    if (follow.newsStale) section.append(make("p", "my-updates-meta", "Showing saved news while the source refreshes."));
  }
  host.append(section);
}

function renderEvents(follow, host) {
  const section = make("section", "my-updates-section");
  section.append(make("h3", "my-updates-section-title", "Upcoming verified events"));
  const events = follow.events || [];
  if (!events.length) {
    section.append(make("p", "my-updates-empty", "No verified upcoming public events are listed yet."));
  } else {
    events.slice(0, 8).forEach(event => {
      const item = make("article", "my-update-item");
      addExternalLink(item, event.eventUrl, event.title || "Public event", "my-update-title");
      item.append(make("p", "my-update-date", dateLabel(event.startsAt, event.timeZone || "Asia/Kolkata")));
      const place = [event.venue, event.location].filter(Boolean).join(" · ");
      if (place) item.append(make("p", "my-update-meta", place));
      if (event.description) item.append(make("p", "my-update-description", event.description));
      const verification = make("p", "my-update-meta");
      verification.append(document.createTextNode("Verified source: "));
      addExternalLink(verification, event.sourceUrl, event.sourceName || "Source");
      item.append(verification);
      section.append(item);
    });
  }
  host.append(section);
}

function render() {
  const feed = byId("my-updates-feed");
  feed.replaceChildren();
  updateSummary();

  if (!state.follows.length) {
    const empty = make("section", "my-updates-empty-state");
    empty.append(
      make("div", "eyebrow", "YOUR FOLLOWING LIST IS EMPTY"),
      make("h2", "", "Start following people."),
      make("p", "", "Open a billionaire profile and choose Follow. Their latest saved news and verified upcoming events will appear here."),
    );
    const link = make("a", "button button-gold", "Explore the directory →");
    link.href = "./";
    empty.append(link);
    feed.append(empty);
    return;
  }

  state.follows.forEach(follow => {
    const name = profileName(follow.slug);
    const card = make("section", "my-follow-card");
    card.id = "update-" + follow.slug;
    const head = make("div", "my-follow-head");
    const titleGroup = make("div", "my-follow-title-group");
    titleGroup.append(make("div", "eyebrow", "FOLLOWING"), make("h2", "", name));
    const profileLink = make("a", "text-link", "Open profile ↗");
    profileLink.href = "./" + encodeURIComponent(follow.slug);
    head.append(titleGroup, profileLink);
    card.append(head);

    const followedAt = follow.followedAt ? dateLabel(new Date(follow.followedAt * 1000).toISOString()) : "";
    if (followedAt) card.append(make("p", "my-updates-meta", "Following since " + followedAt));

    renderPreferences(follow, card);

    const showNews = state.filter !== "events";
    const showEvents = state.filter !== "news";
    const grid = make("div", "my-updates-sections");
    if (showNews) renderNews(follow, grid);
    if (showEvents) renderEvents(follow, grid);
    card.append(grid);
    feed.append(card);
  });
}

function setFilter(filter) {
  state.filter = filter;
  document.querySelectorAll("[data-filter]").forEach(button => {
    const active = button.dataset.filter === filter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  render();
}

async function loadProfiles() {
  const response = await fetch("./data/billionaires.json", { cache: "no-store" });
  if (!response.ok) throw new Error("Profile names could not be loaded.");
  const records = await response.json();
  state.profileMap = new Map((Array.isArray(records) ? records : [])
    .filter(record => record && record.slug && record.status === "published")
    .map(record => [record.slug, record]));
}

async function refreshUpdates({ notify = false } = {}) {
  if (state.refreshing) return;
  state.refreshing = true;
  const refreshButton = byId("updates-refresh");
  if (refreshButton) refreshButton.disabled = true;
  try {
    const response = await fetch("/api/follows/updates", {
      credentials: "same-origin",
      cache: "no-store"
    });
    if (response.status === 401) {
      window.location.replace("./account.html?next=" + encodeURIComponent("/my-updates.html"));
      return;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Your updates could not be loaded.");
    const incoming = Array.isArray(data.follows) ? data.follows : [];
    if (notify) detectNewItems(incoming);
    else {
      for (const follow of incoming) {
        const ids = collectIds(follow);
        state.seen[follow.slug] = [...new Set([...(state.seen[follow.slug] || []), ...ids])].slice(-200);
      }
      writeSeen();
    }
    state.follows = incoming;
    render();
    byId("my-updates-status").textContent =
      "Last checked " + dateLabel(data.checkedAt) + ". New items are checked every 15 minutes while this page is open.";
  } catch (error) {
    byId("my-updates-status").textContent = error.message || "Your updates could not be loaded.";
  } finally {
    state.refreshing = false;
    if (refreshButton) refreshButton.disabled = false;
  }
}

async function start() {
  const status = byId("my-updates-status");
  try {
    await accountStorageKey();
    readSeen();
    await loadProfiles();
    const response = await fetch("/api/follows/updates", { credentials: "same-origin", cache: "no-store" });
    if (response.status === 401) {
      window.location.replace("./account.html?next=" + encodeURIComponent("/my-updates.html"));
      return;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Your updates could not be loaded.");
    state.follows = Array.isArray(data.follows) ? data.follows : [];
    detectNewItems(state.follows);
    render();
    const targetSlug = new URLSearchParams(window.location.search).get("person");
    if (targetSlug) document.getElementById("update-" + targetSlug)?.scrollIntoView({ behavior: "smooth", block: "start" });
    status.textContent = "Last checked " + dateLabel(data.checkedAt) + ". New items are checked every 15 minutes while this page is open.";
    state.polling = window.setInterval(() => {
      if (!document.hidden) refreshUpdates({ notify: true });
    }, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshUpdates({ notify: true });
    });
  } catch (error) {
    status.textContent = error.message || "Your updates could not be loaded.";
    if (status) status.classList.add("is-error");
  }
}

document.querySelectorAll("[data-filter]").forEach(button => {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
});
byId("updates-refresh")?.addEventListener("click", () => refreshUpdates({ notify: true }));

byId("disable-push-device")?.addEventListener("click", async event => {
  const button = event.currentTarget;
  const status = byId("my-updates-status");
  button.disabled = true;
  if (status) status.textContent = "Removing this browser's background push subscription…";
  try {
    const { disablePushSubscription } = await import("/assets/push-client.js?v=754ef86c953d8ba6");
    const result = await disablePushSubscription();
    if (status) status.textContent = result.removed
      ? "Background push alerts have been removed from this device. Your followed profiles and alert preferences are unchanged."
      : "No active RICHLIST push subscription was found on this device.";
  } catch (error) {
    if (status) status.textContent = error.message || "This device's push subscription could not be removed.";
  } finally {
    button.disabled = false;
  }
});
start();
