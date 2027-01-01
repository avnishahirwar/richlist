const SCOPES = [
  { key: "bhopal", label: "Bhopal", rankPath: ["regional_rankings", "bhopal_2026"] },
  { key: "madhya-pradesh", label: "Madhya Pradesh", rankPath: ["regional_rankings", "madhya_pradesh_2026"] },
  { key: "india", label: "India", rankPath: ["rank_india_personal_2026"] },
  { key: "world", label: "World", rankPath: ["rank_global_personal_2026"] }
];

function readPath(value, path) {
  return path.reduce((current, key) => current && typeof current === "object" ? current[key] : undefined, value);
}

function positiveRank(value) {
  return Number.isInteger(value) && value > 0 ? value : null;
}

function isFamilyLinked(person) {
  const scope = String(person.wealth_scope || "").toLowerCase();
  return /family|group|joint|combined/.test(scope) || person.compare_eligible === false;
}

function sourceCount(person) {
  const sources = Array.isArray(person.sources) ? person.sources : [];
  return sources.filter(source => {
    try { return new URL(source?.url || "").protocol === "https:"; }
    catch { return false; }
  }).length;
}

function hasWealthEstimate(person) {
  return Boolean(String(person.estimated_net_worth || "").trim() &&
    String(person.as_of_date || "").trim() && sourceCount(person) > 0);
}

function locationText(person) {
  return [person.city, person.state, person.country].filter(Boolean).join(", ");
}

function isCandidateForScope(person, scope) {
  if (scope === "bhopal") {
    return String(person.city || "").toLowerCase() === "bhopal" &&
      String(person.state || "").toLowerCase() === "madhya pradesh";
  }
  if (scope === "madhya-pradesh") {
    return String(person.state || "").toLowerCase() === "madhya pradesh";
  }
  if (scope === "india") return String(person.country || "").toLowerCase() === "india";
  if (scope === "world") {
    return String(person.country || "").toLowerCase() !== "india" &&
      (String(person.rank_scope || "").toLowerCase() === "global" ||
       Boolean(person.global_realtime_snapshot) || Boolean(person.rank_global_2026));
  }
  return false;
}

function parsePayload(row) {
  if (row && row.payload && typeof row.payload === "object") return row.payload;
  if (row && row.payload_json && typeof row.payload_json === "string") {
    try { return JSON.parse(row.payload_json); } catch { return null; }
  }
  return row && typeof row === "object" ? row : null;
}

export function buildRankingCoverage(rows, target = 50) {
  const limit = Math.max(1, Math.min(50, Number.isInteger(target) ? target : 50));
  const people = (Array.isArray(rows) ? rows : [])
    .map(parsePayload)
    .filter(person => person && person.status === "published" && person.name && person.slug);

  const scopes = SCOPES.map(scope => {
    const allRanked = people
      .map(person => ({ person, rank: positiveRank(readPath(person, scope.rankPath)) }))
      .filter(item => item.rank !== null)
      .sort((a, b) => a.rank - b.rank || a.person.name.localeCompare(b.person.name));

    // A jointly reported family/group fortune is not an individual person's net-worth rank.
    const ranked = allRanked.filter(item => item.person.compare_eligible !== false);
    const nonPersonalRanked = allRanked.filter(item => item.person.compare_eligible === false);
    const allRankedSlugs = new Set(allRanked.map(item => item.person.slug));
    const candidates = people
      .filter(person => !allRankedSlugs.has(person.slug) && isCandidateForScope(person, scope.key))
      .map(person => ({
        slug: person.slug,
        name: person.name,
        location: locationText(person),
        sourceCount: sourceCount(person),
        hasWealthEstimate: hasWealthEstimate(person),
        familyLinked: isFamilyLinked(person),
        asOfDate: person.as_of_date || null,
        wealthScope: person.wealth_scope || "Not independently established"
      }))
      .sort((a, b) => Number(b.hasWealthEstimate) - Number(a.hasWealthEstimate) ||
        b.sourceCount - a.sourceCount || a.name.localeCompare(b.name))
      .slice(0, 30);

    return {
      key: scope.key,
      label: scope.label,
      target: limit,
      rankedCount: ranked.length,
      remaining: Math.max(0, limit - ranked.length),
      atOrAboveTarget: ranked.length >= limit,
      familyLinkedEntries: nonPersonalRanked.filter(item => isFamilyLinked(item.person)).length,
      nonPersonalRankedEntries: nonPersonalRanked.length,
      excludedRanked: nonPersonalRanked.slice(0, limit).map(item => ({
        slug: item.person.slug,
        name: item.person.name,
        rank: item.rank,
        location: locationText(item.person),
        wealthScope: item.person.wealth_scope || "Not individually attributable"
      })),
      ranked: ranked.slice(0, limit).map(item => ({
        slug: item.person.slug,
        name: item.person.name,
        rank: item.rank,
        location: locationText(item.person),
        familyLinked: isFamilyLinked(item.person),
        hasWealthEstimate: hasWealthEstimate(item.person),
        asOfDate: item.person.as_of_date || null
      })),
      candidates
    };
  });

  return {
    target: limit,
    publishedPeopleReviewed: people.length,
    scopes,
    policy: "Only published profiles with a positive integer scope-specific rank and compare_eligible not set to false count toward the 50-person target. Joint family/group fortunes explicitly marked ineligible are shown separately and are never counted as an individual."
  };
}
