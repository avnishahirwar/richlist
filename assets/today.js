import { REGIONS, dateKeyInTimeZone, getDailyMovers, getRegionalLeader } from "./today-data.js";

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
function renderEmpty(host, isGain) {
  host.replaceChildren();
  const state = make("div", "today-empty-state");
  state.append(make("span", "today-empty-mark", "—"));
  state.append(make("p", "today-empty-title", isGain ? COPY.gainsEmpty : COPY.lossesEmpty));
  state.append(make("small", "today-empty-note", COPY.noHistory));
  host.append(state);
}
function renderMovers(host, movers, isGain) {
  host.replaceChildren();
  if (!movers.length) { renderEmpty(host, isGain); return; }
  const list = make("ol", "today-mover-items");
  movers.forEach(move => {
    const item = make("li", "today-mover-item");
    const person = make("a", "today-mover-name", HINDI ? move.name_hi : move.name);
    person.href = "./" + encodeURIComponent(move.slug);
    const line = make("div", "today-mover-change");
    line.append(make("strong", isGain ? "is-gain" : "is-loss",
      (move.change > 0 ? "+" : "") + formatNumber(move.changePercent) + "%"));
    line.append(make("span", "", (move.change > 0 ? "+" : "") +
      formatNumber(move.change) + " " + move.currency + " " + move.unit));
    item.append(person, line, make("small", "today-mover-date",
      formatDate(move.asOf) + " · " + COPY.historyFoot));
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

  const imageUrl = profile.image?.url;
  if (imageUrl && /^https:\/\//i.test(imageUrl)) {
    const image = make("img", "today-leader-photo");
    image.src = imageUrl;
    image.alt = HINDI ? (profile.name_hi || profile.name) : profile.name;
    image.loading = "lazy";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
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
function renderDashboard(profiles) {
  const todayKey = dateKeyInTimeZone(new Date(), TIME_ZONE);
  Object.keys(REGIONS).forEach(regionKey => {
    const movers = getDailyMovers(profiles, regionKey, todayKey, 5, TIME_ZONE);
    renderMovers($(regionKey + "-gains"), movers.gainers, true);
    renderMovers($(regionKey + "-losses"), movers.losers, false);
    renderLeader($("leader-" + regionKey), getRegionalLeader(profiles, regionKey), regionKey);
  });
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
async function loadDashboard() {
  const button = $("today-refresh");
  if (button) { button.disabled = true; button.textContent = HINDI ? "लोड हो रहा है…" : "Loading…"; }
  refreshTimeText();
  try {
    const response = await fetch("/data/billionaires.json", {
      cache: "no-store", headers: { accept: "application/json" }
    });
    if (!response.ok) throw new Error("Dataset request failed: " + response.status);
    const profiles = await response.json();
    if (!Array.isArray(profiles)) throw new Error("Invalid profile dataset.");
    renderDashboard(profiles);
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
  menuButton.addEventListener("click", () => {
    const expanded = menuButton.getAttribute("aria-expanded") !== "true";
    menuButton.setAttribute("aria-expanded", String(expanded));
    nav.classList.toggle("open", expanded);
  });
}
$("today-refresh")?.addEventListener("click", loadDashboard);
loadDashboard();
