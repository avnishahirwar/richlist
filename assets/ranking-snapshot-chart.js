function positiveNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function parseBillions(value) {
  if (typeof value === "number") return value > 0 ? value : null;
  if (typeof value !== "string") return null;
  const match = value.replace(/,/g, "").match(/([0-9]+(?:\.[0-9]+)?)\s*billion/i);
  return match ? positiveNumber(match[1]) : null;
}

function getValue(profile, region) {
  if (region === "world") {
    const live = profile.global_realtime_snapshot;
    const amount = positiveNumber(live?.net_worth_usd_billion) ??
      parseBillions(profile.global_estimated_net_worth || profile.estimated_net_worth);
    const currency = live?.currency || profile.global_net_worth_currency || profile.currency || "USD";
    if (!amount || currency !== "USD") return null;
    return { amount, unit: "billion", currency,
      label: "USD " + amount.toLocaleString("en-US", { maximumFractionDigits: 2 }) + "B",
      asOf: live?.as_of_date || profile.global_net_worth_as_of_date || profile.as_of_date || null,
      asOfTime: live?.as_of_time ? live.as_of_time + (live.as_of_time_ist ? " / " + live.as_of_time_ist : "") : null,
      sourceName: live?.source_name || "Profile estimate",
      dailyChangeUsdMillion: live?.daily_change_usd_million !== null && live?.daily_change_usd_million !== undefined &&
        Number.isFinite(Number(live.daily_change_usd_million)) ? Number(live.daily_change_usd_million) : null,
      dailyChangePercent: live?.daily_change_percent !== null && live?.daily_change_percent !== undefined &&
        Number.isFinite(Number(live.daily_change_percent)) ? Number(live.daily_change_percent) : null };
  }
  if (region === "india") {
    const amount = parseBillions(profile.estimated_net_worth);
    const currency = profile.currency || "USD";
    if (!amount || currency !== "USD") return null;
    return { amount, unit: "billion", currency,
      label: "USD " + amount.toLocaleString("en-US", { maximumFractionDigits: 2 }) + "B",
      asOf: profile.as_of_date || null };
  }
  const amount = positiveNumber(profile.wealth_estimate_value);
  const unit = String(profile.wealth_estimate_unit || "").toLowerCase();
  const currency = profile.currency || "INR";
  if (!amount || unit !== "crore" || currency !== "INR") return null;
  return { amount, unit: "crore", currency,
    label: "₹" + amount.toLocaleString("en-IN", { maximumFractionDigits: 0 }) + " crore",
    asOf: profile.as_of_date || null };
}

function getRegionalRank(profile, region) {
  if (region === "world") return Number(profile.rank_global_personal_2026) || null;
  if (region === "india") return Number(profile.rank_india_personal_2026) || null;
  return region === "madhya-pradesh"
    ? Number(profile.rank_madhya_pradesh_personal_2026) || null
    : Number(profile.rank_bhopal_personal_2026) || null;
}

export function getComparableSnapshotRows(profiles, region, limit = 10) {
  if (!Array.isArray(profiles) || !["world", "india", "madhya-pradesh", "bhopal"].includes(region)) return [];
  const grouped = new Map();
  const rows = [];
  for (const profile of profiles) {
    if (!profile || profile.status !== "published") continue;
    const familyScope = /family-linked estimate|joint family estimate|combined family estimate|not attributable to a single individual/i.test(profile.wealth_scope || "");
    if (profile.profile_type === "family_wealth_group" || profile.compare_eligible === false || familyScope) continue;
    const rank = getRegionalRank(profile, region);
    if (!rank || rank > 100) continue;
    const value = getValue(profile, region);
    if (!value) continue;

    rows.push({
      slug: profile.slug, name: profile.name, rank, ...value,
      scopeNote: profile.wealth_scope || "",
      familyGroup: profile.profile_type === "family_wealth_group"
    });
  }
  return rows
    .sort((a, b) => a.amount === b.amount ? a.rank - b.rank : b.amount - a.amount)
    .slice(0, Math.max(1, Math.min(100, limit)));
}

function formatDate(value, hindi) {
  if (!value) return hindi ? "मूल्यांकन तारीख सार्वजनिक नहीं" : "Valuation date not disclosed";
  const parsed = new Date(value + "T12:00:00Z");
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(hindi ? "hi-IN" : "en-IN", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata"
  }).format(parsed);
}

function copyFor(region, hindi, count) {
  const labels = {
    world: hindi ? "विश्व व्यक्तिगत संपत्ति स्नैपशॉट" : "World personal-wealth snapshot",
    india: hindi ? "भारत व्यक्तिगत संपत्ति स्नैपशॉट" : "India personal-wealth snapshot",
    "madhya-pradesh": hindi ? "मध्य प्रदेश संपत्ति स्नैपशॉट" : "Madhya Pradesh wealth snapshot",
    bhopal: hindi ? "भोपाल संपत्ति स्नैपशॉट" : "Bhopal wealth snapshot"
  };
  return {
    eyebrow: hindi ? "स्रोत-आधारित संपत्ति चार्ट" : "SOURCE-DATED WEALTH CHART",
    title: labels[region],
    subtitle: region === "world"
      ? (hindi
        ? "Forbes Real-Time के व्यक्ति-स्तरीय संपत्ति अनुमान की दिनांकित snapshot है; यह streaming quote नहीं। प्रकाशित दैनिक बदलाव व्यक्ति की अनुमानित संपत्ति का है, कंपनी के शेयर का return नहीं।"
        : "Dated Forbes Real-Time snapshots of each person's estimated wealth; this is not a streaming quote. Published daily movement is the person's estimated wealth change, not the company's share-price return.")
      : (hindi ? "प्रकाशित अनुमान की तुलना — यह शेयर का भाव या लाइव ट्रेडिंग स्क्रीन नहीं है।" :
        "Comparison of published estimates — this is not a stock quote or a live trading screen."),
    count: hindi ? count + " तुलनीय सार्वजनिक अनुमान" : count + " comparable public estimates",
    history: hindi ? "ऐतिहासिक लाइन चार्ट अभी उपलब्ध नहीं: इस समय प्रकाशित profiles में कई तारीखों वाले तुलनीय net-worth snapshots नहीं हैं। वास्तविक history उपलब्ध होने पर ही trend line दिखाई जाएगी।" :
      "Historical line chart unavailable: published profiles do not yet contain comparable net-worth snapshots across multiple dates. A trend line will appear only after source-backed history is available.",
    disclaimer: hindi ? "यह व्यक्ति की अनुमानित व्यक्तिगत संपत्ति है; कंपनी का share price, market cap या revenue नहीं। संयुक्त पारिवारिक अनुमान इस रैंकिंग से बाहर हैं।" :
      "Each row shows the person's dated estimated net worth, not a company share price, market capitalisation or revenue. Joint/family estimates are excluded from individual rankings.",
    empty: hindi ? "इस सूची में अभी पर्याप्त तुलनीय सार्वजनिक अनुमान उपलब्ध नहीं हैं।" :
      "There are not yet enough comparable public estimates for this directory."
  };
}

function renderSnapshotChart(panel, profiles, region, hindi) {
  const host = panel.querySelector("[data-snapshot-rows]");
  const status = panel.querySelector("[data-snapshot-status]");
  const rows = getComparableSnapshotRows(profiles, region, 10);
  const copy = copyFor(region, hindi, rows.length);
  panel.querySelector("[data-snapshot-eyebrow]").textContent = copy.eyebrow;
  panel.querySelector("[data-snapshot-title]").textContent = copy.title;
  panel.querySelector("[data-snapshot-subtitle]").textContent = copy.subtitle;
  panel.querySelector("[data-snapshot-history]").textContent = copy.history;
  panel.querySelector("[data-snapshot-disclaimer]").textContent = copy.disclaimer;
  status.textContent = copy.count;
  host.replaceChildren();

  if (!rows.length) {
    const empty = document.createElement("li");
    empty.className = "ranking-snapshot-empty";
    empty.textContent = copy.empty;
    host.append(empty);
    return;
  }

  const max = Math.max(...rows.map(row => row.amount));
  rows.forEach(row => {
    const item = document.createElement("li");
    item.className = "ranking-snapshot-row";
    item.setAttribute("role", "listitem");
    const header = document.createElement("div");
    header.className = "ranking-snapshot-row-head";
    const link = document.createElement("a");
    link.href = "./" + encodeURIComponent(row.slug);
    link.className = "ranking-snapshot-person";
    const rank = document.createElement("span");
    rank.className = "ranking-snapshot-rank";
    rank.textContent = "#" + String(row.rank).padStart(2, "0");
    const name = document.createElement("span");
    const profile = profiles.find(record => record.slug === row.slug);
    name.textContent = row.familyGroup && hindi
      ? "बंसल परिवार — संयुक्त अनुमान"
      : (hindi ? (profile?.name_hi || row.name) : row.name);
    link.append(rank, name);
    const amount = document.createElement("strong");
    amount.className = "ranking-snapshot-value";
    amount.textContent = row.label;
    header.append(link, amount);
    if (row.dailyChangeUsdMillion !== null && row.dailyChangeUsdMillion !== undefined) {
      const change = document.createElement("span");
      const positive = row.dailyChangeUsdMillion >= 0;
      const absolute = Math.abs(row.dailyChangeUsdMillion);
      const magnitude = absolute >= 1000
        ? "$" + (absolute / 1000).toFixed(2) + "B"
        : "$" + absolute.toFixed(1) + "M";
      const percent = row.dailyChangePercent === null || row.dailyChangePercent === undefined
        ? "" : " (" + (positive ? "+" : "") + row.dailyChangePercent.toFixed(2) + "%)";
      change.className = "ranking-snapshot-change " + (positive ? "is-positive" : "is-negative");
      change.textContent = (positive ? "+" : "−") + magnitude + percent;
      change.title = "Estimated movement in this person's net worth versus the previous trading-day close; not a company share-price return.";
      header.append(change);
    }

    const track = document.createElement("div");
    track.className = "ranking-snapshot-track";
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", row.name + ": " + row.label);
    const bar = document.createElement("span");
    bar.className = "ranking-snapshot-bar";
    bar.style.width = Math.max(2, (row.amount / max) * 100) + "%";
    track.append(bar);

    const meta = document.createElement("div");
    meta.className = "ranking-snapshot-meta";
    const date = document.createElement("span");
    date.textContent = (hindi ? "मूल्यांकन: " : "As of: ") + formatDate(row.asOf, hindi) +
      (row.asOfTime ? " · " + row.asOfTime : "");
    const scope = document.createElement("span");
    if (row.familyGroup) scope.textContent = hindi ? "संयुक्त पारिवारिक अनुमान" : "Combined family estimate";
    meta.append(date, scope);
    item.append(header, track, meta);
    host.append(item);
  });
}

function renderRankingUpdateStatus(panel, status, regionKey, hindi) {
  const region = status?.regions?.[regionKey];
  if (!region || panel.parentNode.querySelector(".ranking-update-status-panel")) return;
  const box = document.createElement("section");
  box.className = "ranking-update-status-panel";
  box.setAttribute("role", "status");
  box.style.border = "1px solid var(--line)";
  box.style.borderRadius = "12px";
  box.style.background = "var(--panel)";
  box.style.padding = "12px 14px";
  box.style.margin = "12px 0 18px";
  box.style.display = "grid";
  box.style.gap = "6px";

  const title = document.createElement("strong");
  title.textContent = hindi ? "मुफ़्त साप्ताहिक स्रोत-जाँच" : "Free weekly source audit";
  title.style.fontSize = "13px";
  const coverage = document.createElement("span");
  coverage.textContent = hindi
    ? region.published_entries + "/" + region.target_entries + " प्रकाशित entries · " +
      region.individually_ranked_profiles + " व्यक्तिगत संपत्ति ranks"
    : region.published_entries + "/" + region.target_entries + " published entries · " +
      region.individually_ranked_profiles + " individually ranked profiles";
  coverage.style.fontSize = "12px";
  const valuation = document.createElement("span");
  const sourceDate = region.source_valuation_as_of || (hindi ? "तारीख़ उपलब्ध नहीं" : "date not available");
  const auditDate = status.generated_at ? new Date(status.generated_at) : null;
  const auditLabel = auditDate && !Number.isNaN(auditDate.getTime())
    ? auditDate.toLocaleDateString(hindi ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })
    : (hindi ? "तारीख़ उपलब्ध नहीं" : "date unavailable");
  valuation.textContent = hindi
    ? "स्रोत valuation: " + sourceDate + " · ऑडिट: " + auditLabel
    : "Source valuation: " + sourceDate + " · Audited: " + auditLabel;
  valuation.style.fontSize = "11px";
  valuation.style.color = "var(--muted)";
  const note = document.createElement("p");
  note.textContent = hindi ? region.note_hi : region.note_en;
  note.style.fontSize = "11px";
  note.style.lineHeight = "1.5";
  note.style.color = "var(--muted)";
  note.style.margin = "0";
  box.append(title, coverage, valuation, note);
  panel.parentNode.insertBefore(box, panel);
}

if (typeof document !== "undefined") {
const panel = document.querySelector("[data-ranking-snapshot-region]");
if (panel) {
  const region = panel.dataset.rankingSnapshotRegion;
  const hindi = document.documentElement.lang.toLowerCase().startsWith("hi");
  fetch("/data/ranking-update-status.json", { cache: "no-store" })
    .then(response => {
      if (!response.ok) throw new Error("Ranking audit status unavailable");
      return response.json();
    })
    .then(status => renderRankingUpdateStatus(panel, status, region, hindi))
    .catch(() => {});
  fetch("/data/billionaires.json", { cache: "no-store" })
    .then(response => {
      if (!response.ok) throw new Error("Public profile dataset unavailable");
      return response.json();
    })
    .then(profiles => renderSnapshotChart(panel, profiles, region, hindi))
    .catch(() => {
      const status = panel.querySelector("[data-snapshot-status]");
      const host = panel.querySelector("[data-snapshot-rows]");
      if (status) status.textContent = hindi ? "डेटा उपलब्ध नहीं" : "Data unavailable";
      if (host) host.textContent = hindi ? "स्रोत डेटा लोड नहीं हुआ।" : "Source data could not be loaded.";
    });
}
}
