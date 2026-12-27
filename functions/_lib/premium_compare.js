const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function buildComparison(records, slugs) {
  if (!Array.isArray(records)) {
    throw new Error("Published profile data is unavailable.");
  }
  if (!Array.isArray(slugs) || slugs.length < 2 || slugs.length > 4) {
    throw new Error("Select between 2 and 4 billionaire profiles.");
  }

  const normalized = slugs.map(value => typeof value === "string" ? value.trim() : "");
  if (normalized.some(value => !SLUG_RE.test(value))) {
    throw new Error("One or more selected profile identifiers are invalid.");
  }
  if (new Set(normalized).size !== normalized.length) {
    throw new Error("Choose each billionaire only once.");
  }

  const published = new Map(
    records
      .filter(profile => profile && profile.status === "published" && typeof profile.slug === "string")
      .map(profile => [profile.slug, profile])
  );

  const selected = normalized.map(slug => {
    const profile = published.get(slug);
    if (!profile) {
      throw new Error("A selected profile is not currently published.");
    }

    const globalRank = Number.isInteger(profile.rank_global_2026) ? profile.rank_global_2026 : null;
    const indiaRank = Number.isInteger(profile.rank_india_2026) ? profile.rank_india_2026 : null;
    const rankScope = profile.rank_scope === "Global" && globalRank
      ? { label: "Global", value: globalRank }
      : indiaRank
        ? { label: "India", value: indiaRank }
        : null;

    return {
      slug: profile.slug,
      name: String(profile.name || ""),
      image: profile.image && typeof profile.image.url === "string" && /^https:\/\//i.test(profile.image.url)
        ? {
            url: profile.image.url,
            alt: String(profile.image.alt || profile.name || "Portrait"),
            credit: String(profile.image.credit || ""),
            license: String(profile.image.license || ""),
            licenseUrl: typeof profile.image.license_url === "string" && /^https:\/\//i.test(profile.image.license_url) ? profile.image.license_url : "",
            sourceUrl: typeof profile.image.source_url === "string" && /^https:\/\//i.test(profile.image.source_url) ? profile.image.source_url : "",
            transformationNote: String(profile.image.transformation_note || "")
          }
        : null,
      position: String(profile.position || ""),
      organization: String(profile.organization || ""),
      gender: String(profile.gender || "Not publicly disclosed"),
      country: String(profile.country || "Not publicly disclosed"),
      industry: String(profile.industry || "Not publicly disclosed"),
      companies: Array.isArray(profile.companies)
        ? profile.companies.slice(0, 12).map(String)
        : [],
      sourceOfWealth: String(profile.source_of_wealth || "Not publicly disclosed"),
      estimatedNetWorth: String(profile.estimated_net_worth || "Not published"),
      currency: String(profile.currency || "USD"),
      valuationDate: String(profile.as_of_date || ""),
      valuationTime: String(profile.as_of_time || ""),
      wealthScope: String(profile.wealth_scope || "Estimate scope not confirmed"),
      rankScope,
      sources: Array.isArray(profile.sources)
        ? profile.sources.slice(0, 8).map(source => ({
            title: String(source.title || source.publisher || "Source"),
            publisher: String(source.publisher || ""),
            url: typeof source.url === "string" && source.url.startsWith("https://")
              ? source.url
              : "",
            publishedDate: String(source.published_date || ""),
            accessedDate: String(source.accessed_date || "")
          })).filter(source => source.url)
        : []
    };
  });

  return {
    count: selected.length,
    comparisonNote: "Wealth estimates are third-party estimates with individual valuation dates. Global and India rank scopes are not directly comparable. Net worth is not annual income or liquid cash.",
    profiles: selected
  };
}
