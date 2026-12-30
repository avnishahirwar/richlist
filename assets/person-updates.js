const byId = id => document.getElementById(id);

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

function dateLabel(value, locale, timeZone = "UTC") {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

function copyText(locale, key) {
  const labels = {
    en: {
      eyebrow: "MEDIA MENTIONS & PUBLIC COVERAGE",
      title: "Media Mentions & Public Coverage",
      subtitle: "Recent public media coverage and verified upcoming events, linked to the original publishers and event sources.",
      news: "Media Mentions",
      events: "Upcoming Public Events",
      loading: "Loading verified updates…",
      newsEmpty: "No matching articles were found in the monitored public news index during the last 7 days. Older coverage may exist.",
      newsUnavailable: "The media-mentions feed is temporarily unavailable or rate-limited. This does not mean that no public coverage exists.",
      newsStale: "Showing the last saved news results while the news source refreshes.",
      published: "Published",
      newsUpdated: "News data cached",
      newsDailyNote: "NewsCatcher results may refresh once per day under the free-plan request budget.",
      eventsEmpty: "No verified upcoming public events are listed yet. RICHLIST shows an event only when a reliable public source confirms it.",
      eventsUnavailable: "The events service is not configured yet.",
      alerts: "Alert preferences",
      newsAlerts: "News alerts",
      eventAlerts: "Event alerts",
      browserAlerts: "Browser notifications while the page is open",
      pushAlerts: "Background push alerts (even when RICHLIST is closed)",
      browserNote: "Enable Background push alerts to receive a device notification when a new news item or verified event is detected.",
      followPrompt: "Follow this person to save your alert preferences and receive updates while you are browsing RICHLIST.",
      signInPrompt: "Sign in to an existing RICHLIST account, then Follow this person to configure alerts.",
      saved: "Alert preferences saved.",
      saveFailed: "Could not save alert preferences. Please try again.",
      permissionDenied: "Browser notification permission was not granted.",
      permissionUnsupported: "This browser does not support notifications.",
      refreshed: "Updates checked",
      indexed: "GDELT indexed",
      settingsUnavailable: "Alert settings are temporarily unavailable. Please try again later.",
      newNews: "New media mention",
      newEvent: "New event announcement",
      source: "Source",
      eventDetails: "Event details",
      verification: "Verification source",
      venue: "Venue",
      lastChecked: "Last checked",
      newsPowered: "News index",
      feedError: "Public media coverage could not be loaded right now."
    },
    hi: {
      eyebrow: "मीडिया उल्लेख एवं सार्वजनिक कवरेज",
      title: "मीडिया उल्लेख एवं सार्वजनिक कवरेज",
      subtitle: "इस प्रोफ़ाइल से जुड़ी हाल की सार्वजनिक मीडिया कवरेज और विश्वसनीय स्रोतों से सत्यापित कार्यक्रम।",
      news: "मीडिया उल्लेख",
      events: "आगामी सार्वजनिक कार्यक्रम",
      loading: "सत्यापित अपडेट लोड हो रहे हैं…",
      newsEmpty: "निगरानी किए गए सार्वजनिक न्यूज़ इंडेक्स में पिछले 7 दिनों का कोई मिलान नहीं मिला। पुरानी मीडिया कवरेज मौजूद हो सकती है।",
      newsUnavailable: "मीडिया उल्लेख फ़ीड अभी उपलब्ध नहीं है या अनुरोध सीमा पर है। इसका अर्थ यह नहीं है कि सार्वजनिक कवरेज मौजूद नहीं है।",
      newsStale: "समाचार स्रोत अपडेट होने तक पिछली सेव की गई खबरें दिखाई जा रही हैं।",
      published: "प्रकाशित",
      newsUpdated: "समाचार डेटा सेव",
      newsDailyNote: "Free plan की सीमा में रहने के लिए NewsCatcher परिणाम दिन में एक बार तक अपडेट हो सकते हैं।",
      eventsEmpty: "अभी कोई सत्यापित आगामी सार्वजनिक कार्यक्रम दर्ज नहीं है। RICHLIST केवल विश्वसनीय सार्वजनिक स्रोत से पुष्टि होने पर कार्यक्रम दिखाता है।",
      eventsUnavailable: "कार्यक्रम सेवा अभी कॉन्फ़िगर नहीं हुई है।",
      alerts: "अलर्ट सेटिंग्स",
      newsAlerts: "समाचार अलर्ट",
      eventAlerts: "कार्यक्रम अलर्ट",
      browserAlerts: "पेज खुला रहने पर ब्राउज़र नोटिफिकेशन",
      pushAlerts: "Background push alerts (पेज बंद होने पर भी)",
      browserNote: "नई खबर या सत्यापित कार्यक्रम मिलने पर फोन पर नोटिफिकेशन पाने के लिए Background push alerts चालू करें।",
      followPrompt: "अलर्ट सेटिंग्स सेव करने और RICHLIST ब्राउज़ करते समय अपडेट पाने के लिए इस व्यक्ति को Follow करें।",
      signInPrompt: "अलर्ट सेट करने के लिए अपने मौजूदा RICHLIST अकाउंट में साइन इन करके इस व्यक्ति को Follow करें।",
      saved: "अलर्ट सेटिंग्स सेव हो गईं।",
      saveFailed: "अलर्ट सेटिंग्स सेव नहीं हो सकीं। दोबारा कोशिश करें।",
      permissionDenied: "ब्राउज़र नोटिफिकेशन की अनुमति नहीं मिली।",
      permissionUnsupported: "यह ब्राउज़र नोटिफिकेशन सपोर्ट नहीं करता।",
      refreshed: "अपडेट जाँचे गए",
      indexed: "GDELT में दर्ज",
      settingsUnavailable: "अलर्ट सेटिंग्स अभी उपलब्ध नहीं हैं। कृपया बाद में कोशिश करें।",
      newNews: "नई खबर",
      newEvent: "नए कार्यक्रम की घोषणा",
      source: "स्रोत",
      eventDetails: "कार्यक्रम विवरण",
      verification: "पुष्टि स्रोत",
      venue: "स्थान",
      lastChecked: "अंतिम जाँच",
      newsPowered: "समाचार स्रोत",
      feedError: "अभी अपडेट लोड नहीं हो सके।"
    }
  };
  return labels[locale === "hi" ? "hi" : "en"][key] || key;
}

export function mountPersonUpdates({ slug, name, locale = "en" }) {
  const hero = document.querySelector(".profile-hero");
  if (!hero || !slug || !name || byId("person-updates-panel")) return;

  const panel = make("section", "person-updates-panel");
  panel.id = "person-updates-panel";
  panel.setAttribute("aria-labelledby", "person-updates-title");

  const heading = make("div", "person-updates-heading");
  const feedTitle = make("h2", "detail-heading", copyText(locale, "title"));
  feedTitle.id = "person-updates-title";
  heading.append(
    make("div", "eyebrow", copyText(locale, "eyebrow")),
    feedTitle,
    make("p", "profile-meta", copyText(locale, "subtitle"))
  );

  const alertBanner = make("div", "person-updates-alert hidden");
  alertBanner.id = "person-updates-alert";
  alertBanner.setAttribute("role", "status");
  alertBanner.setAttribute("aria-live", "polite");

  const tabs = make("div", "person-updates-tabs");
  const newsTab = make("button", "person-updates-tab active", copyText(locale, "news"));
  const eventsTab = make("button", "person-updates-tab", copyText(locale, "events"));
  newsTab.type = eventsTab.type = "button";
  newsTab.setAttribute("aria-pressed", "true");
  eventsTab.setAttribute("aria-pressed", "false");
  tabs.append(newsTab, eventsTab);

  const checked = make("p", "person-updates-meta", copyText(locale, "loading"));
  checked.id = "person-updates-checked";
  const newsList = make("div", "person-updates-list");
  newsList.id = "person-updates-news";
  const eventsList = make("div", "person-updates-list hidden");
  eventsList.id = "person-updates-events";

  const newsPanel = make("div", "person-updates-content");
  newsPanel.append(newsList);
  const eventsPanel = make("div", "person-updates-content hidden");
  eventsPanel.append(eventsList);

  const feedCredit = make("p", "person-updates-credit");
  const newsProviderLink = make("a", "text-link", "GDELT DOC 2.0");
  newsProviderLink.href = "https://www.gdeltproject.org/";
  newsProviderLink.target = "_blank";
  newsProviderLink.rel = "noopener noreferrer nofollow";
  feedCredit.append(document.createTextNode(copyText(locale, "newsPowered") + ": "), newsProviderLink);
  feedCredit.append(document.createTextNode(locale === "hi"
    ? " · शीर्षक और प्रकाशन विवरण मूल प्रकाशक के हैं; पूरी खबर मूल लिंक पर पढ़ें।"
    : " · Headlines and publication details belong to their publishers; read the full story at the original link."));

  const settings = make("div", "person-alert-settings");
  settings.id = "person-alert-settings";
  settings.append(
    make("h3", "person-alert-title", copyText(locale, "alerts")),
    make("p", "person-updates-meta", copyText(locale, "browserNote"))
  );
  const settingsStatus = make("p", "person-updates-meta");
  settingsStatus.id = "person-alert-settings-status";
  settingsStatus.setAttribute("role", "status");
  const preferences = {
    newsEnabled: true,
    eventsEnabled: true,
    browserEnabled: false,
    pushEnabled: false
  };

  function addPreference(key, label, disabled = true) {
    const row = make("label", "person-alert-option");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = preferences[key];
    input.disabled = disabled;
    input.addEventListener("change", async () => {
      if (key === "pushEnabled" && input.checked) {
        try {
          const { ensurePushSubscription } = await import("/assets/push-client.js?v=754ef86c953d8ba6");
          await ensurePushSubscription();
        } catch (error) {
          input.checked = false;
          preferences.pushEnabled = false;
          settingsStatus.textContent = error.message || copyText(locale, "settingsUnavailable");
          return;
        }
      }
      if (key === "browserEnabled" && input.checked) {
        if (!("Notification" in window)) {
          input.checked = false;
          settingsStatus.textContent = copyText(locale, "permissionUnsupported");
          return;
        }
        let permission = Notification.permission;
        if (permission === "default") permission = await Notification.requestPermission();
        if (permission !== "granted") {
          input.checked = false;
          preferences.browserEnabled = false;
          settingsStatus.textContent = copyText(locale, "permissionDenied");
          return;
        }
      }
      preferences[key] = input.checked;
      await persistOnChange();
    });
    const text = make("span", "", label);
    row.append(input, text);
    settings.append(row);
    return input;
  }

  panel.append(heading, alertBanner, tabs, checked, newsPanel, eventsPanel, feedCredit, settings, settingsStatus);
  hero.after(panel);

  let newsInput;
  let eventsInput;
  let browserInput;
  let pushInput;
  let isFollowing = false;
  let accessMessage = null;
  let lastNewsIds = null;
  let lastEventIds = null;
  let pollHandle = null;
  let currentData = null;
  let refreshing = false;

  function showAlert(message) {
    alertBanner.textContent = message;
    alertBanner.classList.remove("hidden");
  }

  function setAccessMessage(message) {
    if (!accessMessage) {
      accessMessage = make("p", "person-updates-meta");
      settings.append(accessMessage);
    }
    accessMessage.textContent = message;
  }

  function clearAccessMessage() {
    if (accessMessage) accessMessage.remove();
    accessMessage = null;
  }

  function setControlsEnabled(enabled) {
    newsInput.disabled = !enabled;
    eventsInput.disabled = !enabled;
    browserInput.disabled = !enabled;
    pushInput.disabled = !enabled;
  }

  function stopPolling() {
    if (pollHandle !== null) window.clearInterval(pollHandle);
    pollHandle = null;
    document.removeEventListener("visibilitychange", onVisibilityChange);
  }

  function renderNews(data) {
    newsList.replaceChildren();
    const providerName = data.newsSource?.name || "News index";
    const providerUrl = safeHttps(data.newsSource?.url);
    newsProviderLink.textContent = providerName;
    newsProviderLink.href = providerUrl || "https://www.gdeltproject.org/";
    const dailyNote = data.newsSource?.name === "NewsCatcher"
      ? copyText(locale, "newsDailyNote")
      : "";
    feedCredit.lastChild.textContent = (locale === "hi"
      ? " · शीर्षक और प्रकाशन विवरण मूल प्रकाशक के हैं; पूरी खबर मूल लिंक पर पढ़ें।"
      : " · Headlines and publication details belong to their publishers; read the full story at the original link.") +
      (dailyNote ? " " + dailyNote : "");
    if (data.newsStatus !== "available") {
      newsList.append(make("p", "person-updates-empty", copyText(locale, "newsUnavailable")));
      return;
    }
    if (data.newsStale) {
      newsList.append(make("p", "person-updates-meta", copyText(locale, "newsStale")));
    }
    if (!data.news?.length) {
      newsList.append(make("p", "person-updates-empty", copyText(locale, "newsEmpty")));
      return;
    }
    data.news.forEach(article => {
      const url = safeHttps(article.url);
      if (!url) return;
      const item = make("article", "person-update-card");
      const title = make("a", "person-update-title", article.title || name);
      title.href = url;
      title.target = "_blank";
      title.rel = "noopener noreferrer nofollow";
      item.append(title);
      const meta = [
        article.sourceName || article.domain,
        article.publishedAt
          ? copyText(locale, "published") + " " + dateLabel(article.publishedAt, locale)
          : article.indexedAt
            ? copyText(locale, "indexed") + " " + dateLabel(article.indexedAt, locale)
            : ""
      ].filter(Boolean).join(" · ");
      if (meta) item.append(make("p", "person-updates-meta", meta));
      newsList.append(item);
    });
    if (!newsList.childNodes.length) newsList.append(make("p", "person-updates-empty", copyText(locale, "newsEmpty")));
  }

  function renderEvents(data) {
    eventsList.replaceChildren();
    if (data.eventsStatus !== "available") {
      eventsList.append(make("p", "person-updates-empty", copyText(locale, "eventsUnavailable")));
      return;
    }
    if (!data.events?.length) {
      eventsList.append(make("p", "person-updates-empty", copyText(locale, "eventsEmpty")));
      return;
    }
    data.events.forEach(event => {
      const eventUrl = safeHttps(event.eventUrl);
      const sourceUrl = safeHttps(event.sourceUrl);
      if (!eventUrl || !sourceUrl) return;
      const item = make("article", "person-update-card person-event-card");
      const title = make("a", "person-update-title", event.title || copyText(locale, "events"));
      title.href = eventUrl;
      title.target = "_blank";
      title.rel = "noopener noreferrer nofollow";
      item.append(title);
      item.append(make("p", "person-update-date", dateLabel(event.startsAt, locale, event.timeZone || "UTC")));
      const place = [event.venue, event.location].filter(Boolean).join(" · ");
      if (place) item.append(make("p", "person-updates-meta", copyText(locale, "venue") + ": " + place));
      if (event.description) item.append(make("p", "person-event-description", event.description));
      const source = make("a", "text-link", copyText(locale, "verification") + ": " + (event.sourceName || copyText(locale, "source")));
      source.href = sourceUrl;
      source.target = "_blank";
      source.rel = "noopener noreferrer nofollow";
      item.append(source);
      eventsList.append(item);
    });
    if (!eventsList.childNodes.length) eventsList.append(make("p", "person-updates-empty", copyText(locale, "eventsEmpty")));
  }

  function updateTab(selected) {
    const showNews = selected === "news";
    newsTab.classList.toggle("active", showNews);
    eventsTab.classList.toggle("active", !showNews);
    newsTab.setAttribute("aria-pressed", String(showNews));
    eventsTab.setAttribute("aria-pressed", String(!showNews));
    newsPanel.classList.toggle("hidden", !showNews);
    eventsPanel.classList.toggle("hidden", showNews);
    feedCredit.classList.toggle("hidden", !showNews);
  }
  newsTab.addEventListener("click", () => updateTab("news"));
  eventsTab.addEventListener("click", () => updateTab("events"));

  async function savePreferences() {
    settingsStatus.textContent = "";
    const response = await fetch("/api/follows/preferences", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug, ...preferences })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || copyText(locale, "saveFailed"));
    settingsStatus.textContent = copyText(locale, "saved");
  }

  async function persistOnChange() {
    try {
      await savePreferences();
    } catch {
      settingsStatus.textContent = copyText(locale, "saveFailed");
    }
  }

  function startPolling() {
    if (pollHandle || !isFollowing) return;
    pollHandle = window.setInterval(() => {
      if (!document.hidden) refreshUpdates({ notify: true });
    }, 15 * 60 * 1000);
    document.addEventListener("visibilitychange", onVisibilityChange);
  }

  function onVisibilityChange() {
    if (!document.hidden && isFollowing) refreshUpdates({ notify: true });
  }

  function notifyNewItems(newNews, newEvents) {
    const firstNews = newNews[0];
    const firstEvent = newEvents[0];
    const messages = [];
    if (firstNews) messages.push(copyText(locale, "newNews") + ": " + firstNews.title);
    if (firstEvent) messages.push(copyText(locale, "newEvent") + ": " + firstEvent.title);
    if (!messages.length) return;
    showAlert(messages.join(" · "));
    if (preferences.browserEnabled && "Notification" in window && Notification.permission === "granted") {
      const item = firstNews || firstEvent;
      try {
        new Notification(name + " · RICHLIST", {
          body: item.title,
          icon: "/assets/favicon.svg",
          tag: slug + "-person-update"
        });
      } catch {
        // The in-page alert remains available if the browser blocks notifications.
      }
    }
  }

  async function refreshUpdates({ notify = false } = {}) {
    if (refreshing) return;
    refreshing = true;
    try {
      const url = "/api/person-updates/" + encodeURIComponent(slug) + "?name=" + encodeURIComponent(name);
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error("Update feed request failed.");
      const data = await response.json();
      const newsIds = (data.news || []).map(item => item.id || item.url).filter(Boolean);
      const eventIds = (data.events || []).map(item => item.id).filter(Boolean);

      if (lastNewsIds === null || lastEventIds === null) {
        lastNewsIds = new Set(newsIds);
        lastEventIds = new Set(eventIds);
      } else if (notify) {
        const freshNews = data.news.filter(item => !lastNewsIds.has(item.id || item.url));
        const freshEvents = data.events.filter(item => !lastEventIds.has(item.id));
        const allowedNews = preferences.newsEnabled ? freshNews : [];
        const allowedEvents = preferences.eventsEnabled ? freshEvents : [];
        notifyNewItems(allowedNews, allowedEvents);
        newsIds.forEach(id => lastNewsIds.add(id));
        eventIds.forEach(id => lastEventIds.add(id));
      }

      currentData = data;
      renderNews(data);
      renderEvents(data);
      checked.textContent = copyText(locale, "lastChecked") + ": " + dateLabel(data.checkedAt, locale, "Asia/Kolkata") +
        (data.newsCachedAt ? " · " + copyText(locale, "newsUpdated") + ": " + dateLabel(data.newsCachedAt, locale, "Asia/Kolkata") : "");
    } catch {
      if (!currentData) {
        newsList.replaceChildren(make("p", "person-updates-empty", copyText(locale, "feedError")));
        eventsList.replaceChildren(make("p", "person-updates-empty", copyText(locale, "feedError")));
      }
    } finally {
      refreshing = false;
    }
  }

  async function setupFollowingPreferences() {
    setControlsEnabled(false);
    try {
      const followsResponse = await fetch("/api/follows", { credentials: "same-origin", cache: "no-store" });
      if (followsResponse.status === 401) {
        isFollowing = false;
        stopPolling();
        setAccessMessage(copyText(locale, "signInPrompt"));
        return;
      }
      if (!followsResponse.ok) throw new Error("Follow status could not be read.");
      const followData = await followsResponse.json();
      isFollowing = (followData.follows || []).some(item => item.slug === slug);
      if (!isFollowing) {
        stopPolling();
        setAccessMessage(copyText(locale, "followPrompt"));
        return;
      }

      const response = await fetch("/api/follows/preferences?slug=" + encodeURIComponent(slug), {
        credentials: "same-origin",
        cache: "no-store"
      });
      if (!response.ok) throw new Error("Alert preferences are unavailable.");
      const data = await response.json();
      Object.assign(preferences, data.preferences || {});

      newsInput.checked = preferences.newsEnabled;
      eventsInput.checked = preferences.eventsEnabled;
      browserInput.checked = preferences.browserEnabled;
      pushInput.checked = preferences.pushEnabled;
      if (preferences.browserEnabled && (!("Notification" in window) || Notification.permission !== "granted")) {
        preferences.browserEnabled = false;
        browserInput.checked = false;
      }
      setControlsEnabled(true);
      clearAccessMessage();
      startPolling();
    } catch {
      setControlsEnabled(false);
      setAccessMessage(copyText(locale, "settingsUnavailable"));
    }
  }

  newsInput = addPreference("newsEnabled", copyText(locale, "newsAlerts"));
  eventsInput = addPreference("eventsEnabled", copyText(locale, "eventAlerts"));
  browserInput = addPreference("browserEnabled", copyText(locale, "browserAlerts"));
  pushInput = addPreference("pushEnabled", copyText(locale, "pushAlerts"));
  window.addEventListener("richlist:follow-change", event => {
    if (event.detail?.slug === slug) setupFollowingPreferences();
  });
  refreshUpdates();
  setupFollowingPreferences();
}
