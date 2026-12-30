export function numberValue(value) {
  const parsed = Number(String(value == null ? "" : value).replace(/,/g, "").trim());
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function positiveRank(value) {
  const rank = Number(value);
  return Number.isInteger(rank) && rank > 0 ? rank : null;
}

export function rankInfo(profile, scope) {
  const region = profile?.regional_rankings || {};
  if (scope === "global") {
    const value = positiveRank(profile?.rank_global_2026);
    return value ? { label: "Global", value } : null;
  }
  if (scope === "india") {
    const value = positiveRank(profile?.rank_india_2026);
    return value ? { label: "India", value } : null;
  }
  if (scope === "mp") {
    const value = positiveRank(region.madhya_pradesh_2026);
    return value ? { label: "Madhya Pradesh", value } : null;
  }
  if (scope === "bhopal") {
    const value = positiveRank(region.bhopal_2026);
    return value ? { label: "Bhopal", value } : null;
  }
  return rankInfo(profile, "global") || rankInfo(profile, "india") ||
    rankInfo(profile, "mp") || rankInfo(profile, "bhopal");
}

export function wealthValue(profile) {
  if (!profile || typeof profile !== "object") return null;
  let value = Number.isFinite(profile.wealth_estimate_value) ? profile.wealth_estimate_value : null;
  let unit = String(profile.wealth_estimate_unit || "").toLowerCase();
  if (value === null) {
    const match = String(profile.estimated_net_worth || "").match(/([\d,.]+)\s*(crore|trillion|billion|million)\b/i);
    if (!match) return null;
    value = numberValue(match[1]);
    unit = match[2].toLowerCase();
  }
  if (value === null || value <= 0) return null;

  if (profile.currency === "USD") {
    if (unit === "trillion") value *= 1000;
    else if (unit === "million") value /= 1000;
    else if (unit !== "billion") return null;
    return { value, unit: "billion", currency: "USD" };
  }
  if (profile.currency === "INR") {
    if (unit === "billion") value *= 100;
    else if (unit === "million") value /= 10;
    else if (unit !== "crore") return null;
    return { value, unit: "crore", currency: "INR" };
  }
  return null;
}

export function isIndividuallyComparable(profile) {
  if (!profile || profile.compare_eligible === false || profile.profile_type === "family_wealth_group") {
    return false;
  }
  const scope = String(profile.wealth_scope || "").toLowerCase();
  if (/(joint family|combined family|family[- ]linked|not attributable|not individually allocated|individual allocation not published|not independently attributable|not independently published|not an individual|shared with family)/i.test(scope)) {
    return false;
  }
  return wealthValue(profile) !== null;
}

export function filterProfiles(profiles, options = {}) {
  const scope = options.scope || "all";
  const gender = options.gender || "";
  const query = String(options.query || "").trim().toLocaleLowerCase();
  const list = (Array.isArray(profiles) ? profiles : []).filter(profile => {
    if (!profile || profile.status !== "published" || !profile.slug) return false;
    if (scope !== "all" && !rankInfo(profile, scope)) return false;
    if (gender && (profile.gender || "Not publicly disclosed") !== gender) return false;
    if (query) {
      const searchable = [
        profile.name, profile.name_hi, profile.organization, profile.industry,
        profile.city, profile.state, profile.country, ...(profile.companies || [])
      ].filter(Boolean).join(" ").toLocaleLowerCase();
      if (!searchable.includes(query)) return false;
    }
    return true;
  });

  if (scope === "all") {
    return list.sort((a, b) =>
      String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base" })
    );
  }
  return list.sort((a, b) =>
    rankInfo(a, scope).value - rankInfo(b, scope).value ||
    String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base" })
  );
}

export function comparisonMetrics(profile, personalAmount, personalCurrency, scope = "all") {
  const worth = isIndividuallyComparable(profile) ? wealthValue(profile) : null;
  const sameCurrency = Boolean(worth && worth.currency === personalCurrency);
  const rank = rankInfo(profile, scope);
  return {
    worth,
    rank,
    sameCurrency,
    difference: sameCurrency ? worth.value - personalAmount : null,
    ratio: sameCurrency && personalAmount > 0 ? worth.value / personalAmount : null
  };
}

/**
 * Published estimates that are not the current individually attributable
 * comparison value. Family-linked profile amounts and annual third-party
 * snapshots stay separate so they cannot be mistaken for live personal wealth.
 */
export function publishedReferenceEstimates(profile) {
  if (!profile || typeof profile !== "object") return [];
  const references = [];
  const currentValue = wealthValue(profile);
  if (currentValue && !isIndividuallyComparable(profile)) {
    const sources = Array.isArray(profile.sources) ? profile.sources : [];
    const source = sources.find(item =>
      /wealth|rich.?list|hurun|forbes|net.?worth/i.test(
        [item.title, item.publisher].filter(Boolean).join(" ")
      )
    ) || sources[0] || {};
    references.push({
      publisher: source.publisher || source.title || "Published profile source",
      listName: source.title || "Published profile estimate",
      value: currentValue.value,
      currency: currentValue.currency,
      valuationDate: profile.as_of_date || null,
      publishedDate: source.published_date || null,
      scope: profile.wealth_scope || "Attribution not independently established",
      individual: false,
      note: "This profile value is intentionally excluded from individual net-worth arithmetic.",
      sourceUrl: source.url || null,
      referenceType: "profile"
    });
  }

  const annualEstimates = Array.isArray(profile.third_party_wealth_estimates)
    ? profile.third_party_wealth_estimates
    : [];
  annualEstimates.forEach(estimate => {
    if (!estimate || typeof estimate !== "object") return;
    let value = null;
    let currency = null;
    if (Number.isFinite(estimate.estimate_usd_billion) && estimate.estimate_usd_billion > 0) {
      value = estimate.estimate_usd_billion;
      currency = "USD";
    } else if (Number.isFinite(estimate.estimate_inr_crore) && estimate.estimate_inr_crore > 0) {
      value = estimate.estimate_inr_crore;
      currency = "INR";
    }
    if (value === null || currency === null) return;
    const scope = String(estimate.wealth_scope || "");
    const individual = /^individual estimate$/i.test(scope.trim());
    references.push({
      publisher: estimate.publisher || "Third-party publisher",
      listName: estimate.list_name || "Annual published estimate",
      value,
      currency,
      valuationDate: estimate.valuation_date || null,
      publishedDate: estimate.published_date || null,
      scope: scope || "Attribution not specified",
      individual,
      note: estimate.note || "",
      sourceUrl: estimate.source_url || null,
      relatedSources: [
        estimate.release_source_url
          ? {title:"Official list release",url:estimate.release_source_url}
          : null,
        estimate.methodology_source_url
          ? {title:"Estimate methodology",url:estimate.methodology_source_url}
          : null
      ].filter(Boolean),
      referenceType: "third_party"
    });
  });

  const seen = new Set();
  return references.filter(reference => {
    const key = [
      reference.publisher, reference.listName, reference.value,
      reference.currency, reference.valuationDate, reference.publishedDate
    ].join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => {
    const dateA = Date.parse(a.publishedDate || a.valuationDate || "") || 0;
    const dateB = Date.parse(b.publishedDate || b.valuationDate || "") || 0;
    return dateB - dateA || a.publisher.localeCompare(b.publisher);
  });
}
