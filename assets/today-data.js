const TIME_ZONE = "Asia/Kolkata";

export const REGIONS = {
  world: { rankField: "rank_global_2026", regionalField: null, label: "World" },
  india: { rankField: "rank_india_2026", regionalField: null, label: "India" },
  "madhya-pradesh": { rankField: null, regionalField: "madhya_pradesh_2026", label: "Madhya Pradesh" },
  bhopal: { rankField: null, regionalField: "bhopal_2026", label: "Bhopal" }
};

export function dateKeyInTimeZone(value, timeZone = TIME_ZONE) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return map.year + "-" + map.month + "-" + map.day;
}

export function getRegionalProfiles(profiles, regionKey) {
  const config = REGIONS[regionKey];
  if (!config || !Array.isArray(profiles)) return [];
  return profiles.filter(profile => {
    if (!profile || profile.status !== "published") return false;
    const rank = config.rankField
      ? Number(profile[config.rankField])
      : Number(profile.regional_rankings?.[config.regionalField]);
    return Number.isInteger(rank) && rank >= 1 && rank <= 100;
  });
}

export function getRegionalLeader(profiles, regionKey) {
  const config = REGIONS[regionKey];
  const candidates = getRegionalProfiles(profiles, regionKey);
  if (!config || !candidates.length) return null;
  const rankOf = profile => config.rankField
    ? Number(profile[config.rankField])
    : Number(profile.regional_rankings?.[config.regionalField]);
  return candidates.slice().sort((a, b) => {
    const rankDifference = rankOf(a) - rankOf(b);
    if (rankDifference) return rankDifference;
    return String(a.name || "").localeCompare(String(b.name || ""));
  })[0];
}

function getComparableLatestMove(profile, todayKey, timeZone) {
  if (!profile || profile.compare_eligible === false) return null;
  if (/joint|combined family/i.test(String(profile.wealth_scope || ""))) return null;
  const history = Array.isArray(profile.net_worth_history) ? profile.net_worth_history : [];
  if (history.length < 2) return null;

  const valid = history.map(point => ({
    ...point, timestamp: Date.parse(point?.as_of || ""), value: Number(point?.value)
  })).filter(point =>
    Number.isFinite(point.timestamp) && Number.isFinite(point.value) &&
    point.value >= 0 && point.currency && point.unit && point.source_name && point.source_url
  ).sort((a, b) => a.timestamp - b.timestamp);

  if (valid.length < 2) return null;
  const current = valid[valid.length - 1];
  if (dateKeyInTimeZone(current.as_of, timeZone) !== todayKey) return null;

  const previous = [...valid.slice(0, -1)].reverse().find(point =>
    point.currency === current.currency &&
    point.unit === current.unit &&
    point.source_name === current.source_name &&
    point.source_url === current.source_url &&
    current.timestamp > point.timestamp &&
    current.timestamp - point.timestamp <= 36 * 60 * 60 * 1000
  );

  if (!previous || previous.value <= 0) return null;
  const change = current.value - previous.value;
  const changePercent = (change / previous.value) * 100;
  if (!Number.isFinite(changePercent) || changePercent === 0) return null;

  return {
    slug: profile.slug, name: profile.name, name_hi: profile.name_hi || profile.name,
    currency: current.currency, unit: current.unit,
    previousValue: previous.value, currentValue: current.value,
    change, changePercent, asOf: current.as_of,
    sourceName: current.source_name, sourceUrl: current.source_url
  };
}

export function getDailyMovers(profiles, regionKey, todayKey, limit = 5, timeZone = TIME_ZONE) {
  const regionalProfiles = getRegionalProfiles(profiles, regionKey);
  const moves = regionalProfiles
    .map(profile => getComparableLatestMove(profile, todayKey, timeZone))
    .filter(Boolean);
  return {
    gainers: moves.filter(move => move.change > 0)
      .sort((a, b) => b.changePercent - a.changePercent).slice(0, limit),
    losers: moves.filter(move => move.change < 0)
      .sort((a, b) => a.changePercent - b.changePercent).slice(0, limit),
    comparedCount: moves.length,
    eligibleCount: regionalProfiles.filter(profile => profile.compare_eligible !== false).length
  };
}


/**
 * Return only the first mover from an already ordered regional gain/loss list.
 * Keep the underlying source snapshot intact; this helper limits presentation only.
 */
export function getTopMover(movers) {
  return Array.isArray(movers) && movers.length ? [movers[0]] : [];
}
