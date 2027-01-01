const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value) {
  if (typeof value !== "string" || !DATE_ONLY.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function safeHttps(value) {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

export function getWorldMoverPortraitUrl(image) {
  if (!image || !safeHttps(image.url)) return null;
  return safeHttps(image.thumbnail_url) ? image.thumbnail_url : image.url;
}

function makeWorldMoverPortraitPlaceholder(displayName) {
  const fallback = document.createElement("span");
  fallback.className = "wealth-mover-photo wealth-mover-photo-placeholder";
  fallback.textContent = String(displayName || "R").split(/\s+/).slice(0,2)
    .map(part => part[0] || "").join("").toUpperCase();
  fallback.setAttribute("role", "img");
  fallback.setAttribute("aria-label", displayName + " — portrait not yet available from a verified reusable source");
  return fallback;
}

function isFamilyEstimate(profile) {
  return profile?.profile_type === "family_wealth_group" ||
    /family-linked estimate|joint family estimate|combined family estimate|not attributable to a single individual/i.test(String(profile?.wealth_scope || ""));
}

export function buildWorldMovers(profiles, limit = 5) {
  if (!Array.isArray(profiles)) return { asOfDate: null, availableCount: 0, gainers: [], decliners: [] };
  const validSnapshots = profiles.filter(profile => {
    const snapshot = profile?.global_realtime_snapshot;
    return profile?.status === "published" &&
      !isFamilyEstimate(profile) &&
      snapshot?.currency === "USD" &&
      validDate(snapshot?.as_of_date) &&
      safeHttps(snapshot?.source_url) &&
      Number.isFinite(Number(snapshot?.daily_change_usd_million)) &&
      Number.isFinite(Number(snapshot?.daily_change_percent));
  });
  const asOfDate = validSnapshots.reduce((latest, profile) =>
    !latest || profile.global_realtime_snapshot.as_of_date > latest
      ? profile.global_realtime_snapshot.as_of_date : latest, null);
  const rows = validSnapshots
    .filter(profile => profile.global_realtime_snapshot.as_of_date === asOfDate)
    .map(profile => {
      const snapshot = profile.global_realtime_snapshot;
      return {
        slug: profile.slug,
        name: profile.name,
        nameHi: profile.name_hi || profile.name,
        country: profile.country || "Not publicly disclosed",
        countryHi: profile.country_hi || "",
        industry: profile.industry || "Not publicly disclosed",
        industryHi: profile.industry_hi || "",
        changeUsdMillion: Number(snapshot.daily_change_usd_million),
        changePercent: Number(snapshot.daily_change_percent),
        image: (() => {
          const image = profile.image;
          const approvedStorage = ["first_party_static_asset", "wikimedia_commons_remote", "pib_free_reproduction"];
          return image &&
            approvedStorage.includes(image.storage) &&
            safeHttps(image.url) &&
            image.alt && image.credit && image.license &&
            safeHttps(image.license_url) && safeHttps(image.source_url)
            ? image
            : null;
        })(),
        asOfDate
      };
    })
    // Exclude zero movements and records where the dollar and percentage directions conflict.
    .filter(row => row.changeUsdMillion !== 0 &&
      row.changePercent !== 0 &&
      Math.sign(row.changeUsdMillion) === Math.sign(row.changePercent));
  const safeLimit = Math.max(1, Math.min(20, Math.floor(Number(limit) || 5)));
  const gainers = rows.filter(row => row.changeUsdMillion > 0)
    .sort((a, b) => b.changeUsdMillion - a.changeUsdMillion)
    .slice(0, safeLimit);
  const decliners = rows.filter(row => row.changeUsdMillion < 0)
    .sort((a, b) => a.changeUsdMillion - b.changeUsdMillion)
    .slice(0, safeLimit);
  return { asOfDate, availableCount: rows.length, gainers, decliners };
}

function formatUsdMillions(value) {
  const amount = Math.abs(value);
  const sign = value > 0 ? "+" : "−";
  const formatted = amount >= 1000
    ? "$" + (amount / 1000).toFixed(2).replace(/\.00$/, "") + "B"
    : "$" + amount.toFixed(1) + "M";
  return sign + formatted;
}

function formatPercent(value) {
  return (value > 0 ? "+" : "−") + Math.abs(value).toFixed(2) + "%";
}

function formatDate(value, hindi) {
  if (!validDate(value)) return "";
  return new Intl.DateTimeFormat(hindi ? "hi-IN" : "en-IN", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC"
  }).format(new Date(value + "T12:00:00.000Z"));
}

function renderMoverList(host, rows, hindi, emptyText) {
  if (!host) return;
  host.replaceChildren();
  if (!rows.length) {
    const empty = document.createElement("li");
    empty.className = "wealth-mover-empty";
    empty.textContent = emptyText;
    host.append(empty);
    return;
  }
  rows.forEach((row, index) => {
    const item = document.createElement("li");
    item.className = "wealth-mover-item";
    const link = document.createElement("a");
    link.className = "wealth-mover-person";
    link.href = "./" + encodeURIComponent(row.slug);
    const rank = document.createElement("span");
    rank.className = "wealth-mover-rank";
    rank.textContent = "#" + (index + 1);
    const displayName = hindi ? row.nameHi : row.name;
    const portraitUrl = getWorldMoverPortraitUrl(row.image);
    let portrait;
    if (portraitUrl) {
      portrait = document.createElement("img");
      portrait.className = "wealth-mover-photo";
      let currentPortraitUrl = portraitUrl;
      portrait.src = currentPortraitUrl;
      portrait.alt = row.image.alt || displayName + " portrait";
      portrait.loading = "lazy";
      portrait.decoding = "async";
      portrait.referrerPolicy = "no-referrer";
      portrait.title = [row.image.credit,row.image.license,row.image.transformation_note].filter(Boolean).join(" · ");
      if (row.image.license_url) portrait.dataset.licenseUrl = row.image.license_url;
      if (row.image.source_url) portrait.dataset.sourceUrl = row.image.source_url;
      portrait.addEventListener("error", () => {
        if (currentPortraitUrl !== row.image.url && safeHttps(row.image.url)) {
          currentPortraitUrl = row.image.url;
          portrait.src = currentPortraitUrl;
          return;
        }
        portrait.replaceWith(makeWorldMoverPortraitPlaceholder(displayName));
      });
    } else {
      portrait = makeWorldMoverPortraitPlaceholder(displayName);
    }
    const identity = document.createElement("span");
    identity.className = "wealth-mover-identity";
    const name = document.createElement("strong");
    name.textContent = displayName;
    const detail = document.createElement("small");
    const hindiCountries = { "India": "भारत", "United States": "अमेरिका", "China": "चीन", "France": "फ्रांस", "Mexico": "मेक्सिको", "Italy": "इटली", "Japan": "जापान", "Germany": "जर्मनी", "Canada": "कनाडा", "Nigeria": "नाइजीरिया", "Hong Kong": "हांगकांग", "Spain": "स्पेन", "United Kingdom": "यूनाइटेड किंगडम" };
    detail.textContent = [hindi ? (row.countryHi || hindiCountries[row.country] || row.country) : row.country, hindi ? (row.industryHi || row.industry) : row.industry].filter(Boolean).join(" · ");
    identity.append(name, detail);
    link.append(rank, portrait, identity);
    const change = document.createElement("span");
    change.className = "wealth-mover-change";
    const amount = document.createElement("strong");
    amount.textContent = formatUsdMillions(row.changeUsdMillion);
    const percent = document.createElement("small");
    percent.textContent = formatPercent(row.changePercent);
    change.append(amount, percent);
    item.append(link, change);
    host.append(item);
  });
}

async function renderWorldWealthMovers() {
  const panel = document.querySelector("[data-world-wealth-movers]");
  if (!panel) return;
  const hindi = document.documentElement.lang.toLowerCase().startsWith("hi");
  const status = panel.querySelector("[data-movers-status]");
  const gainersHost = panel.querySelector("[data-mover-gainers]");
  const declinersHost = panel.querySelector("[data-mover-decliners]");
  const note = panel.querySelector("[data-movers-note]");
  try {
    const [apiResult, staticResult] = await Promise.all([
      fetch("/api/intelligence/people?limit=500", { cache: "no-store" }).then(async response => {
        if (!response.ok) throw new Error("Live profile API unavailable");
        const payload = await response.json();
        if (!Array.isArray(payload.data)) throw new Error("Invalid live profile response");
        return payload;
      }).catch(() => null),
      fetch("/data/billionaires.json", { cache: "no-cache" }).then(async response => {
        if (!response.ok) throw new Error("Published profile dataset unavailable");
        return response.json();
      }).catch(() => null)
    ]);
    let profiles;
    if (apiResult) {
      const deleted = new Set(apiResult.deleted_record_keys || []);
      const combined = new Map((Array.isArray(staticResult) ? staticResult : [])
        .filter(profile => profile && profile.slug && !deleted.has(profile.slug))
        .map(profile => [profile.slug,profile]));
      for (const profile of apiResult.data) {
        if (profile && profile.slug && !deleted.has(profile.slug)) {
          combined.set(profile.slug,{ ...(combined.get(profile.slug) || {}), ...profile });
        }
      }
      profiles = [...combined.values()];
    } else if (Array.isArray(staticResult)) {
      profiles = staticResult;
    } else {
      throw new Error("Published profile dataset unavailable");
    }
    const data = buildWorldMovers(profiles, 5);
    const asOf = data.asOfDate ? formatDate(data.asOfDate, hindi) : "";
    status.textContent = data.availableCount
      ? (hindi ? data.availableCount + " तुलनीय रिकॉर्ड · " + asOf : data.availableCount + " comparable records · " + asOf)
      : (hindi ? "स्रोत-आधारित दैनिक बदलाव उपलब्ध नहीं" : "No source-backed daily movement available");
    renderMoverList(gainersHost, data.gainers, hindi,
      hindi ? "इस तारीख पर सत्यापित बढ़त का रिकॉर्ड उपलब्ध नहीं है।" : "No verified gain is available for this snapshot date.");
    renderMoverList(declinersHost, data.decliners, hindi,
      hindi ? "इस तारीख पर सत्यापित गिरावट का रिकॉर्ड उपलब्ध नहीं है।" : "No verified decline is available for this snapshot date.");
    if (note) note.textContent = hindi
      ? "यह व्यक्ति की अनुमानित संपत्ति का दिनांकित बदलाव है, नकद लाभ/हानि या कंपनी के शेयर का रिटर्न नहीं। असंगत दिशा वाले रिकॉर्ड शामिल नहीं हैं।"
      : "This is a dated movement in estimated personal wealth, not cash profit/loss or a company share return. Records with inconsistent movement direction are excluded.";
  } catch {
    status.textContent = hindi ? "दैनिक डेटा अभी उपलब्ध नहीं" : "Daily data is currently unavailable";
    renderMoverList(gainersHost, [], hindi, hindi ? "डेटा लोड नहीं हो सका।" : "Data could not be loaded.");
    renderMoverList(declinersHost, [], hindi, hindi ? "डेटा लोड नहीं हो सका।" : "Data could not be loaded.");
  }
}

if (typeof document !== "undefined") {
  renderWorldWealthMovers();
}
