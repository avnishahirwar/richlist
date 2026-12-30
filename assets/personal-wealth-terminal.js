const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value) {
  if (typeof value !== "string" || !DATE_ONLY.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function safeHttps(value) {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

function calculateAge(dateOfBirth, now = new Date()) {
  if (!validDate(dateOfBirth)) return null;
  const birth = new Date(dateOfBirth + "T00:00:00.000Z");
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const monthDelta = now.getUTCMonth() - birth.getUTCMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getUTCDate() < birth.getUTCDate())) age -= 1;
  return age >= 0 && age < 125 ? age : null;
}

function getPublicAge(profile, now = new Date()) {
  if (!profile || typeof profile !== "object" || profile.profile_type === "family_wealth_group") {
    return { value: null, label: "Not applicable to a family/group profile", basis: null };
  }

  if (
    profile.date_of_birth_status === "verified" &&
    validDate(profile.date_of_birth) &&
    safeHttps(profile.date_of_birth_source?.url)
  ) {
    const age = calculateAge(profile.date_of_birth, now);
    if (age !== null) {
      return {
        value: age,
        label: age + " years",
        basis: "Verified date of birth",
        dateOfBirth: profile.date_of_birth
      };
    }
  }

  const reported = Number(profile.reported_age);
  if (
    profile.date_of_birth_status === "age_reported_only" &&
    Number.isInteger(reported) &&
    reported >= 0 &&
    reported < 125 &&
    validDate(profile.reported_age_as_of) &&
    safeHttps(profile.reported_age_source?.url)
  ) {
    return {
      value: reported,
      label: reported + " years · reported as of " + profile.reported_age_as_of,
      basis: "Dated reported age",
      dateOfBirth: null
    };
  }

  return {
    value: null,
    label: profile.date_of_birth_status === "conflicting"
      ? "Not disclosed · public dates conflict"
      : "Not publicly disclosed",
    basis: null,
    dateOfBirth: null
  };
}

function formatDailyChange(snapshot) {
  if (
    !snapshot ||
    !safeHttps(snapshot.source_url) ||
    !validDate(snapshot.as_of_date) ||
    snapshot.daily_change_percent === null || snapshot.daily_change_percent === undefined ||
    snapshot.daily_change_usd_million === null || snapshot.daily_change_usd_million === undefined ||
    !Number.isFinite(Number(snapshot.daily_change_percent)) ||
    !Number.isFinite(Number(snapshot.daily_change_usd_million))
  ) return null;

  const percent = Number(snapshot.daily_change_percent);
  const changeMillion = Number(snapshot.daily_change_usd_million);
  const absMillion = Math.abs(changeMillion);
  const absolute = absMillion >= 1000
    ? "$" + (absMillion / 1000).toFixed(2) + "B"
    : "$" + absMillion.toFixed(1) + "M";
  const sign = changeMillion > 0 ? "+" : changeMillion < 0 ? "−" : "";
  const percentSign = percent > 0 ? "+" : percent < 0 ? "−" : "";
  return {
    percent,
    amountUsd: sign + absolute,
    percentLabel: percentSign + Math.abs(percent).toFixed(2) + "%",
    direction: percent > 0 ? "up" : percent < 0 ? "down" : "flat",
    asOf: snapshot.as_of_date,
    sourceName: snapshot.source_name || "Published wealth snapshot",
    sourceUrl: snapshot.source_url,
    basis: snapshot.comparison_basis || "Published daily estimate movement."
  };
}

function isFamilyWealthEstimate(profile) {
  const scope = String(profile?.wealth_scope || "");
  return profile?.profile_type === "family_wealth_group" ||
    /family-linked estimate|joint family estimate|combined family estimate|not attributable to a single individual/i.test(scope);
}

function getNetWorth(profile, dossier) {
  const familyEstimate = isFamilyWealthEstimate(profile);
  const snapshot = familyEstimate ? null : profile?.global_realtime_snapshot;
  if (
    snapshot &&
    Number.isFinite(Number(snapshot.net_worth_usd_billion)) &&
    Number(snapshot.net_worth_usd_billion) > 0 &&
    snapshot.currency === "USD" &&
    validDate(snapshot.as_of_date) &&
    safeHttps(snapshot.source_url)
  ) {
    return {
      display: "USD " + Number(snapshot.net_worth_usd_billion).toLocaleString("en-US", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 1
      }) + "B",
      amount: Number(snapshot.net_worth_usd_billion),
      currency: "USD",
      asOf: snapshot.as_of_date,
      time: snapshot.as_of_time_ist || snapshot.as_of_time || null,
      sourceName: snapshot.source_name || "Published wealth snapshot",
      sourceUrl: snapshot.source_url,
      basis: "Dated third-party estimate. Not audited personal assets or liquid cash.",
      dailyChange: formatDailyChange(snapshot),
      kind: "daily_snapshot"
    };
  }

  if (familyEstimate) {
    return {
      display: "Family/group wealth — not attributable to one individual",
      amount: null,
      currency: null,
      asOf: validDate(profile?.as_of_date) ? profile.as_of_date : null,
      time: null,
      sourceName: null,
      sourceUrl: null,
      basis: profile?.wealth_scope || "Combined family/group estimate. Not an individual personal net-worth figure.",
      dailyChange: null,
      kind: "family_estimate"
    };
  }

  const raw = profile?.estimated_net_worth || dossier?.estimated_net_worth || null;
  const currency = profile?.currency || dossier?.currency || "USD";
  const asOf = profile?.as_of_date || dossier?.valuation_date || null;
  const source = (Array.isArray(profile?.sources) ? profile.sources : [])
    .find(item => safeHttps(item?.url)) ||
    (Array.isArray(dossier?.sources) ? dossier.sources : []).find(item => safeHttps(item?.url));
  if (!raw) {
    return {
      display: "Not publicly disclosed",
      amount: null,
      currency: null,
      asOf,
      time: null,
      sourceName: null,
      sourceUrl: null,
      basis: dossier?.wealth_scope || "No source-backed estimate is included.",
      dailyChange: null,
      kind: "undisclosed"
    };
  }
  return {
    display: currency + " " + String(raw),
    amount: null,
    currency,
    asOf: validDate(asOf) ? asOf : null,
    time: null,
    sourceName: source?.publisher || "Source-linked profile estimate",
    sourceUrl: source?.url || null,
    basis: profile?.wealth_scope || dossier?.wealth_scope ||
      "Dated third-party estimate. Not an audited personal financial statement or liquid-cash figure.",
    dailyChange: null,
    kind: "dated_estimate"
  };
}

function buildPersonalWealthRecord(dossier, profile, companies = [], now = new Date()) {
  if (!dossier || typeof dossier.slug !== "string" || !profile || profile.slug !== dossier.slug) return null;

  const companyBySlug = new Map(
    (Array.isArray(companies) ? companies : [])
      .filter(item => item && typeof item.slug === "string")
      .map(item => [item.slug, item])
  );
  const rankCandidates = [
    { scope: "Global", value: profile.rank_global_personal_2026, label: "Global Personal #" },
    { scope: "India", value: profile.rank_india_personal_2026, label: "India Personal #" },
    { scope: "Madhya Pradesh", value: profile.rank_madhya_pradesh_personal_2026, label: "MP Personal #" },
    { scope: "Bhopal", value: profile.rank_bhopal_personal_2026, label: "Bhopal Personal #" }
  ];
  const rank = !isFamilyWealthEstimate(profile)
    ? (rankCandidates.find(item => Number.isInteger(item.value) && item.value > 0)
      ? (() => {
          const item = rankCandidates.find(candidate => Number.isInteger(candidate.value) && candidate.value > 0);
          return { scope: item.scope, value: item.value, label: item.label + item.value };
        })()
      : { scope: null, value: null, label: "Not ranked in the published individual-wealth lists" })
    : { scope: null, value: null, label: "Family/group estimate — not individually ranked" };

  const holdings = (Array.isArray(dossier.ownership_findings) ? dossier.ownership_findings : [])
    .map(item => {
      const company = item.company_slug ? companyBySlug.get(item.company_slug) : null;
      const directSource = safeHttps(item.source_url) ? item.source_url : null;
      const companyConnection = company?.connections?.find(connection =>
        connection.person_slug === dossier.slug && safeHttps(connection.source_url)
      );
      return {
        companyName: company?.name || null,
        ticker: company?.listing || null,
        industry: company?.industry || null,
        scope: item.scope || "Publicly documented relationship",
        finding: item.finding || "",
        asOf: validDate(item.as_of) ? item.as_of : null,
        interpretation: item.interpretation || "",
        sourceUrl: directSource || companyConnection?.source_url || null,
        kind: /share|holding|ownership|equity/i.test(item.scope || "") &&
          !/role|position|relationship/i.test(item.scope || "")
          ? "disclosed_holding"
          : "public_relationship"
      };
    });

  const snapshot = profile.global_realtime_snapshot;
  const netWorth = getNetWorth(profile, dossier);
  const age = getPublicAge(profile, now);
  const location = [profile.city, profile.state, profile.country].filter(Boolean).join(", ") ||
    profile.country || dossier.region || "Location not disclosed";
  const associatedBusinesses = [...new Set(
    (Array.isArray(profile.companies) ? profile.companies : [])
      .filter(name => typeof name === "string" && name.trim())
  )];

  return {
    slug: dossier.slug,
    name: profile.name || dossier.name,
    profileUrl: "/" + encodeURIComponent(dossier.slug),
    image: profile.image && safeHttps(profile.image.url) ? profile.image : null,
    region: dossier.region || (profile.country === "India" ? "India" : "Global"),
    country: profile.country || "Not publicly disclosed",
    location,
    gender: profile.gender || "Not publicly disclosed",
    age,
    position: profile.position || "Not publicly disclosed",
    organization: profile.organization || "Not publicly disclosed",
    industry: profile.industry || dossier.industry || "Not publicly disclosed",
    sourceOfWealth: profile.source_of_wealth || dossier.wealth_creation || "Not publicly disclosed",
    incomeStatus: profile.income_status || "Not publicly disclosed",
    rank,
    netWorth,
    wealthScope: profile.wealth_scope || dossier.wealth_scope || netWorth.basis,
    headline: dossier.headline || "",
    executiveSnapshot: dossier.executive_snapshot || "",
    wealthCreation: dossier.wealth_creation || "",
    researchSections: Array.isArray(dossier.research_sections) ? dossier.research_sections : [],
    limitations: Array.isArray(dossier.limitations) ? dossier.limitations : [],
    holdings,
    associatedBusinesses,
    sources: Array.isArray(dossier.sources) ? dossier.sources.filter(item => safeHttps(item?.url)) : [],
    reviewedAt: dossier.reviewed_at || profile.reviewed_at || null,
    profileType: profile.profile_type || "person"
  };
}

function filterPersonalWealthRecords(records, options = {}) {
  const query = String(options.query || "").trim().toLowerCase();
  const region = String(options.region || "all").toLowerCase();
  const sort = String(options.sort || "rank").toLowerCase();
  let result = (Array.isArray(records) ? records : []).filter(record => {
    const recordRegion = String(record.region || "").toLowerCase();
    const regionMatches = region === "all" || recordRegion === region;
    const searchable = [
      record.name, record.country, record.location, record.gender,
      record.position, record.organization, record.industry, record.sourceOfWealth
    ].join(" ").toLowerCase();
    return regionMatches && (!query || searchable.includes(query));
  });

  if (sort === "name") {
    result.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sort === "daily-move") {
    result.sort((a, b) =>
      (b.netWorth.dailyChange?.percent ?? -Infinity) -
      (a.netWorth.dailyChange?.percent ?? -Infinity)
    );
  } else {
    const regionOrder = { global: 0, india: 1, "madhya pradesh": 2, bhopal: 3 };
    result.sort((a, b) =>
      (regionOrder[String(a.region).toLowerCase()] ?? 9) -
      (regionOrder[String(b.region).toLowerCase()] ?? 9) ||
      (a.rank.value ?? Number.MAX_SAFE_INTEGER) - (b.rank.value ?? Number.MAX_SAFE_INTEGER) ||
      a.name.localeCompare(b.name)
    );
  }
  return result;
}

export {
  buildPersonalWealthRecord,
  filterPersonalWealthRecords,
  formatDailyChange,
  getPublicAge,
  getNetWorth
};
