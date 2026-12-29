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
      dailyChangeUsdMillion: live?.daily_change_usd_million !== null && live?.daily_change_usd_million !== undefined && Number.isFinite(Number(live.daily_change_usd_million))
        ? Number(live.daily_change_usd_million) : null,
      dailyChangePercent: live?.daily_change_percent !== null && live?.daily_change_percent !== undefined && Number.isFinite(Number(live.daily_change_percent))
        ? Number(live.daily_change_percent) : null };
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
  if (region === "world") return Number(profile.global_realtime_snapshot?.rank || profile.rank_global_2026) || null;
  if (region === "india") return Number(profile.rank_india_2026) || null;
  const field = region === "madhya-pradesh" ? "madhya_pradesh_2026" : "bhopal_2026";
  return Number(profile.regional_rankings?.[field]) || null;
}

export function getComparableSnapshotRows(profiles, region, limit = 10) {
  if (!Array.isArray(profiles) || !["world", "india", "madhya-pradesh", "bhopal"].includes(region)) return [];
  const grouped = new Map();
  const rows = [];
  for (const profile of profiles) {
    if (!profile || profile.status !== "published") continue;
    const rank = getRegionalRank(profile, region);
    if (!rank || rank > 100) continue;
    const value = getValue(profile, region);
    if (!value) continue;

    if ((region === "madhya-pradesh" || region === "bhopal") &&
        profile.compare_eligible === false &&
        /joint family estimate/i.test(profile.wealth_scope || "")) {
      const key = [region, value.currency, value.unit, value.amount, profile.wealth_scope].join("|");
      if (!grouped.has(key)) {
        const names = (profile.wealth_scope.match(/for (.+?) together/i) || [])[1] || "Family";
        const entry = {
          slug: profile.slug, name: names + " — joint family estimate", rank, ...value,
          scopeNote: "Combined family estimate; shown once, not allocated to individuals.",
          familyGroup: true
        };
        grouped.set(key, entry);
        rows.push(entry);
      } else {
        grouped.get(key).rank = Math.min(grouped.get(key).rank, rank);
      }
      continue;
    }
    if ((region === "madhya-pradesh" || region === "bhopal") && profile.compare_eligible === false) continue;
    rows.push({
      slug: profile.slug, name: profile.name, rank, ...value,
      scopeNote: profile.wealth_scope || "",
      familyGroup: /family|joint/i.test(profile.wealth_scope || "") || /family/i.test(profile.name || "")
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

function copyFor(region, hindi, count, profiles = []) {
  const labels = {
    world: hindi ? "विश्व संपत्ति स्नैपशॉट" : "World wealth snapshot",
    india: hindi ? "भारत संपत्ति स्नैपशॉट" : "India wealth snapshot",
    "madhya-pradesh": hindi ? "मध्य प्रदेश संपत्ति स्नैपशॉट" : "Madhya Pradesh wealth snapshot",
    bhopal: hindi ? "भोपाल संपत्ति स्नैपशॉट" : "Bhopal wealth snapshot"
  };
  const currentSnapshot = region === "world"
    ? profiles.find(profile => profile?.global_realtime_snapshot)?.global_realtime_snapshot
    : null;
  const snapshotDate = currentSnapshot?.as_of_date ? formatDate(currentSnapshot.as_of_date, hindi) : "";
  const snapshotTime = currentSnapshot?.as_of_time || "";
  const istTime = currentSnapshot?.as_of_time_ist || "";
  const worldSubtitle = hindi
    ? "Forbes Real-Time शीर्ष-20 व्यक्तिगत संपत्ति: " + snapshotDate + (snapshotTime ? ", " + snapshotTime : "") +
      (istTime ? " / " + istTime : "") + "। दैनिक बदलाव व्यक्ति की अनुमानित कुल संपत्ति का है, कंपनी के शेयर भाव का नहीं।"
    : "Forbes Real-Time top-20 personal net worth: " + snapshotDate + (snapshotTime ? ", " + snapshotTime : "") +
      (istTime ? " / " + istTime : "") + ". Daily change is the person's estimated wealth movement, not the company's share price.";
  return {
    eyebrow: hindi ? "स्रोत-आधारित संपत्ति चार्ट" : "SOURCE-DATED WEALTH CHART",
    title: labels[region],
    subtitle: region === "world"
      ? worldSubtitle
      : (hindi ? "प्रकाशित अनुमान की तुलना — यह शेयर का भाव या लाइव ट्रेडिंग स्क्रीन नहीं है।" :
        "Comparison of published estimates — this is not a stock quote or a live trading screen."),
    count: hindi ? count + " तुलनीय सार्वजनिक अनुमान" : count + " comparable public estimates",
    history: hindi ? "ऐतिहासिक लाइन चार्ट अभी उपलब्ध नहीं: इस समय प्रकाशित profiles में कई तारीखों वाले तुलनीय net-worth snapshots नहीं हैं। वास्तविक history उपलब्ध होने पर ही trend line दिखाई जाएगी।" :
      "Historical line chart unavailable: published profiles do not yet contain comparable net-worth snapshots across multiple dates. A trend line will appear only after source-backed history is available.",
    disclaimer: hindi ? "हर बार की तारीख और संयुक्त पारिवारिक अनुमान का scope अलग से दिखाया गया है।" :
      "Each row shows its valuation date and identifies combined family estimates where relevant.",
    empty: hindi ? "इस सूची में अभी पर्याप्त तुलनीय सार्वजनिक अनुमान उपलब्ध नहीं हैं।" :
      "There are not yet enough comparable public estimates for this directory."
  };
}

function renderSnapshotChart(panel, profiles, region, hindi) {
  const host = panel.querySelector("[data-snapshot-rows]");
  const status = panel.querySelector("[data-snapshot-status]");
  const rows = getComparableSnapshotRows(profiles, region, 10);
  const copy = copyFor(region, hindi, rows.length, profiles);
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
      change.title = "Estimated change in this person's net worth versus the previous trading-day close; not a company share-price move.";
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

if (typeof document !== "undefined") {
const panel = document.querySelector("[data-ranking-snapshot-region]");
if (panel) {
  const region = panel.dataset.rankingSnapshotRegion;
  const hindi = document.documentElement.lang.toLowerCase().startsWith("hi");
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
