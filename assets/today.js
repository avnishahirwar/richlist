import { REGIONS, dateKeyInTimeZone, getDailyMovers, getRegionalLeader, getTopMover } from "/assets/today-data.js?v=46001bbeb192c188";

const TIME_ZONE = "Asia/Kolkata";
const HINDI = document.documentElement.lang.toLowerCase().startsWith("hi");
const COPY = HINDI ? {
  refreshed: "अंतिम जाँच",
  gainsEmpty: "आज कोई सत्यापित गेनर उपलब्ध नहीं है।",
  lossesEmpty: "आज कोई सत्यापित लूज़र उपलब्ध नहीं है।",
  noHistory: "समान स्रोत के दो दैनिक संपत्ति रिकॉर्ड अभी उपलब्ध नहीं हैं।",
  historyFoot: "पिछले तुलनीय snapshot के मुकाबले बदलाव",
  asOf: "अनुमान की तारीख",
  sourceUnavailable: "स्रोत लिंक उपलब्ध नहीं",
  error: "डैशबोर्ड डेटा लोड नहीं हो पाया। दोबारा रिफ्रेश करें।",
  status: "हर gain/loss के लिए एक ही स्रोत से दो तारीख वाले, समान मुद्रा और इकाई के अनुमान जरूरी हैं।",
  noCurrent: "आज का सत्यापित दैनिक बदलाव अभी उपलब्ध नहीं है।",
  top: "रैंक #1",
  refresh: "डैशबोर्ड रिफ्रेश करें ↻",
  profile: "प्रोफ़ाइल देखें ↗",
  unavailable: "सत्यापित प्रोफ़ाइल उपलब्ध नहीं"
} : {
  refreshed: "Last checked",
  gainsEmpty: "No verified gainers available today.",
  lossesEmpty: "No verified losers available today.",
  noHistory: "Two comparable daily wealth snapshots from the same source are not available yet.",
  historyFoot: "Change versus the previous comparable snapshot",
  asOf: "Estimate date",
  sourceUnavailable: "Source link unavailable",
  error: "Dashboard data could not be loaded. Please refresh.",
  status: "Each gain or loss requires two dated estimates from the same source, in the same currency and unit.",
  noCurrent: "No verified daily wealth movement is available yet.",
  top: "Rank #1",
  refresh: "Refresh dashboard ↻",
  profile: "View profile ↗",
  unavailable: "No verified profile available"
};

const $ = id => document.getElementById(id);
function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}
function formatDate(value) {
  if (!value) return "—";
  const raw = String(value);
  const date = new Date(raw.length === 10 ? raw + "T12:00:00Z" : raw);
  if (Number.isNaN(date.getTime())) return raw;
  return new Intl.DateTimeFormat(HINDI ? "hi-IN" : "en-IN", {
    timeZone: TIME_ZONE, day: "2-digit", month: "short", year: "numeric"
  }).format(date);
}
function formatNumber(value) {
  return new Intl.NumberFormat(HINDI ? "hi-IN" : "en-IN", {
    maximumFractionDigits: 2
  }).format(value);
}
function formatWealth(profile) {
  const value = profile.estimated_net_worth || "Not publicly disclosed";
  return profile.currency ? profile.currency + " " + value : value;
}
function renderEmpty(host, isGain, emptyNote = "", emptyNoteHi = "") {
  host.replaceChildren();
  const state = make("div", "today-empty-state");
  state.append(make("span", "today-empty-mark", "—"));
  state.append(make("p", "today-empty-title", isGain ? COPY.gainsEmpty : COPY.lossesEmpty));
  state.append(make("small", "today-empty-note", (HINDI ? emptyNoteHi : emptyNote) || COPY.noHistory));
  host.append(state);
}
function renderMovers(host, movers, isGain, regionSnapshot = {}, profilesBySlug = new Map()) {
  host.replaceChildren();
  if (!Array.isArray(movers) || !movers.length) {
    renderEmpty(host, isGain, isGain ? regionSnapshot.empty_note_gains : regionSnapshot.empty_note_losses, isGain ? regionSnapshot.empty_note_gains_hi : regionSnapshot.empty_note_losses_hi);
    return;
  }

  const list = make("ol", "today-mover-items");
  getTopMover(movers).forEach(move => {
    const item = make("li", "today-mover-item");
    const displayName = HINDI ? (move.name_hi || move.name) : move.name;
    const person = move.slug
      ? make("a", "today-mover-name", displayName)
      : make("strong", "today-mover-name", displayName);
    if (move.slug) person.href = "./" + encodeURIComponent(move.slug);
    const matchedProfile=move.slug?profilesBySlug.get(move.slug):null;
    const image=matchedProfile?.image;
    if(image&&/^https:\/\//i.test(image.url||"")){
      const portrait=make("img","today-mover-photo");
      portrait.src=image.thumbnail_url||image.url;
      portrait.alt=image.alt||displayName+" portrait";
      portrait.loading="lazy";
      portrait.decoding="async";
      portrait.referrerPolicy="no-referrer";
      portrait.title=[image.credit,image.license,image.transformation_note].filter(Boolean).join(" · ");
      if(image.license_url)portrait.dataset.licenseUrl=image.license_url;
      if(image.source_url)portrait.dataset.sourceUrl=image.source_url;
      person.prepend(portrait);
    }else{
      const initials=String(displayName||"R").split(/\s+/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase();
      const fallback=make("span","today-mover-photo today-mover-photo-placeholder",initials);
      fallback.setAttribute("role","img");
      fallback.setAttribute("aria-label",displayName+" — portrait not yet available from a verified reusable source");
      person.prepend(fallback);
    }

    const line = make("div", "today-mover-change");
    const pct = Number(move.change_percent ?? move.changePercent);
    if (Number.isFinite(pct)) {
      line.append(make("strong", isGain ? "is-gain" : "is-loss",
        (pct > 0 ? "+" : "") + formatNumber(pct) + "%"));
    }
    const amount = move.display_value ||
      ((move.change > 0 ? "+" : "") + formatNumber(move.change) + " " + move.currency + " " + move.unit);
    if (amount && amount !== "undefined undefined") line.append(make("span", "", amount));

    item.append(person, line);
    const asOf = move.as_of_date || move.asOf || regionSnapshot.as_of_date;
    const time = regionSnapshot.as_of_time ? " · " + regionSnapshot.as_of_time : "";
    const measure = HINDI ? (move.measure_label_hi || regionSnapshot.metric_label_hi || move.measure_label || regionSnapshot.metric_label || COPY.historyFoot) : (move.measure_label || regionSnapshot.metric_label || COPY.historyFoot);
    item.append(make("small", "today-mover-date", formatDate(asOf) + time + " · " + measure));
    const note = HINDI ? (move.note_hi || move.note) : move.note;
    if (note) item.append(make("small", "today-mover-note", note));

    const links = Array.isArray(move.source_links) && move.source_links.length
      ? move.source_links
      : (Array.isArray(regionSnapshot.source_links) ? regionSnapshot.source_links : []);
    links.forEach(source => {
      if (!source || !/^https:\/\//i.test(source.url || "")) return;
      const link = make("a", "today-mover-source", (HINDI ? (source.label_hi || source.label) : source.label) || (HINDI ? "स्रोत विवरण ↗" : "Source details ↗"));
      link.href = source.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      item.append(link);
    });
    list.append(item);
  });
  host.append(list);
}
function getSource(profile) {
  const sources = Array.isArray(profile.sources) ? profile.sources : [];
  return sources.find(source => source && typeof source.url === "string" &&
    source.url.startsWith("https://")) || null;
}
function renderLeader(host, profile, regionKey) {
  host.replaceChildren();
  if (!profile) { host.append(make("p", "today-leader-empty", COPY.unavailable)); return; }

  const imageUrl = profile.image?.thumbnail_url || profile.image?.url;
  if (imageUrl && /^https:\/\//i.test(imageUrl)) {
    const image = make("img", "today-leader-photo");
    image.src = imageUrl;
    image.alt = HINDI ? (profile.name_hi || profile.name) : profile.name;
    image.loading = "lazy";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
    image.title=[profile.image.credit,profile.image.license,profile.image.transformation_note].filter(Boolean).join(" · ");
    if(profile.image.license_url)image.dataset.licenseUrl=profile.image.license_url;
    if(profile.image.source_url)image.dataset.sourceUrl=profile.image.source_url;
    host.append(image);
  } else {
    const initials = String(profile.name || "R").split(/\s+/).slice(0, 2)
      .map(part => part[0] || "").join("");
    host.append(make("div", "today-leader-initials", initials));
  }

  const identity = make("div", "today-leader-identity");
  const name = make("a", "today-leader-name", HINDI ? (profile.name_hi || profile.name) : profile.name);
  name.href = "./" + encodeURIComponent(profile.slug);
  identity.append(name);
  const role = [profile.position, profile.organization].filter(Boolean).join(" · ");
  if (role) identity.append(make("p", "today-leader-role", role));
  identity.append(make("strong", "today-leader-wealth", formatWealth(profile)));
  if (profile.wealth_scope) identity.append(make("small", "today-leader-scope", profile.wealth_scope));

  const config = REGIONS[regionKey];
  const rank = config.rankField ? profile[config.rankField] :
    profile.regional_rankings?.[config.regionalField];
  identity.append(make("small", "today-leader-rank", COPY.top + " · #" + rank));
  identity.append(make("small", "today-leader-date",
    COPY.asOf + ": " + formatDate(profile.as_of_date) +
    (profile.as_of_time ? " · " + profile.as_of_time : "")));

  const sources = (Array.isArray(profile.sources) ? profile.sources : [])
    .filter(source => source && typeof source.url === "string" && source.url.startsWith("https://"))
    .slice(0, 3);
  if (sources.length) {
    sources.forEach((source, index) => {
      const link = make("a", "today-leader-source", (HINDI ? "सार्वजनिक स्रोत " : "Public source ") + (index + 1) + " ↗");
      link.href = source.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      identity.append(link);
    });
  } else {
    identity.append(make("small", "today-leader-date", COPY.sourceUnavailable));
  }
  const view = make("a", "today-leader-view", COPY.profile);
  view.href = "./" + encodeURIComponent(profile.slug);
  identity.append(view);
  host.append(identity);
}
function refreshTimeText() {
  const now = new Date();
  $("today-date").textContent = new Intl.DateTimeFormat(HINDI ? "hi-IN" : "en-IN", {
    timeZone: TIME_ZONE, weekday: "long", day: "2-digit", month: "long", year: "numeric"
  }).format(now);
  $("today-refreshed").textContent = COPY.refreshed + ": " +
    new Intl.DateTimeFormat(HINDI ? "hi-IN" : "en-IN", {
      timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", timeZoneName: "short"
    }).format(now);
}
function renderDashboard(profiles, snapshot) {
  const profilesBySlug=new Map(profiles.filter(profile=>profile?.slug).map(profile=>[profile.slug,profile]));
  const todayKey = dateKeyInTimeZone(new Date(), TIME_ZONE);
  Object.keys(REGIONS).forEach(regionKey => {
    const regionSnapshot = snapshot?.regions?.[regionKey];
    if (regionSnapshot) {
      renderMovers($(regionKey + "-gains"), regionSnapshot.gainers, true, regionSnapshot, profilesBySlug);
      renderMovers($(regionKey + "-losses"), regionSnapshot.losers, false, regionSnapshot, profilesBySlug);
    } else {
      const movers = getDailyMovers(profiles, regionKey, todayKey, 5, TIME_ZONE);
      renderMovers($(regionKey + "-gains"), movers.gainers, true, {}, profilesBySlug);
      renderMovers($(regionKey + "-losses"), movers.losers, false, {}, profilesBySlug);
    }
    renderLeader($("leader-" + regionKey), getRegionalLeader(profiles, regionKey), regionKey);
  });

  if (snapshot?.overview) {
    $("today-method-note").textContent = HINDI ? (snapshot.overview_hi || snapshot.overview) : snapshot.overview;
  } else {
    const currentSnapshots = profiles.filter(profile =>
      profile.status === "published" &&
      Array.isArray(profile.net_worth_history) &&
      profile.net_worth_history.some(point =>
        dateKeyInTimeZone(point.as_of, TIME_ZONE) === todayKey)
    ).length;
    $("today-method-note").textContent = COPY.status + " " +
      (currentSnapshots ? currentSnapshots + (HINDI
        ? " प्रोफ़ाइलों में आज की तारीख वाला इतिहास मिला है।"
        : " profiles have at least one history point dated today.")
        : COPY.noCurrent);
  }
}
async function loadDashboard() {
  const button = $("today-refresh");
  if (button) { button.disabled = true; button.textContent = HINDI ? "लोड हो रहा है…" : "Loading…"; }
  refreshTimeText();
  try {
    async function loadDataset(apiUrl, fallbackUrl) {
      try {
        const response = await fetch(apiUrl, { cache: "no-store", headers: { accept: "application/json" } });
        if (!response.ok) throw new Error("First-party data API unavailable");
        const payload = await response.json();
        return payload.data ?? payload;
      } catch {
        const response = await fetch(fallbackUrl, { cache: "no-store", headers: { accept: "application/json" } });
        if (!response.ok) throw new Error("Static data fallback unavailable");
        return response.json();
      }
    }
    const [profiles, snapshot] = await Promise.all([
      loadDataset("/api/intelligence/people?limit=500", "/data/billionaires.json"),
      loadDataset("/api/intelligence/today", "/data/today-movers.json")
    ]);
    if (!Array.isArray(profiles) || !snapshot?.regions) throw new Error("Invalid dashboard data.");
    renderDashboard(profiles, snapshot);
  } catch {
    $("today-method-note").textContent = COPY.error;
    Object.keys(REGIONS).forEach(regionKey => {
      renderEmpty($(regionKey + "-gains"), true);
      renderEmpty($(regionKey + "-losses"), false);
      renderLeader($("leader-" + regionKey), null, regionKey);
    });
  } finally {
    if (button) { button.disabled = false; button.textContent = COPY.refresh; }
    refreshTimeText();
  }
}
const menuButton = document.querySelector(".menu-toggle");
const nav = $("today-nav");
if (menuButton && nav) {
  const setMenuOpen = open => {
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    menuButton.textContent = open ? "×" : "☰";
    nav.classList.toggle("open", open);
  };
  menuButton.addEventListener("click", () => {
    setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") setMenuOpen(false);
  });
  document.addEventListener("click", event => {
    if (menuButton.getAttribute("aria-expanded") === "true" &&
        !menuButton.contains(event.target) && !nav.contains(event.target)) setMenuOpen(false);
  });
  window.addEventListener("scroll", () => setMenuOpen(false), { passive: true });
}
$("today-refresh")?.addEventListener("click", loadDashboard);
loadDashboard();
