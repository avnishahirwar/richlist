import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readSourceDatasets } from "./sync-intelligence.js";
import { normaliseIdentity } from "../functions/_lib/editor-validation.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VERIFY_SOURCES = process.argv.includes("--verify-sources");
const STRICT = process.argv.includes("--strict");
const issues = [];
const sourceUrls = new Set();

function issue(severity, code, message, details = {}) {
  issues.push({ severity, code, message, ...details });
}

function checkUnique(items, label, keyOf, code) {
  const seen = new Map();
  for (const item of items || []) {
    const raw = keyOf(item);
    const key = normaliseIdentity(raw);
    if (!key) continue;
    if (seen.has(key)) {
      issue("error", code, "Duplicate " + label + " detected.", {
        value: String(raw),
        first: seen.get(key),
        duplicate: item.slug || item.iso3 || item.code || item.name || ""
      });
    } else {
      seen.set(key, item.slug || item.iso3 || item.code || item.name || String(raw));
    }
  }
}

function collectUrls(node, field = "") {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    node.forEach((item, index) => collectUrls(item, field + "[" + index + "]"));
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    const nextField = field ? field + "." + key : key;
    if (typeof value === "string" && /^https?:\/\//i.test(value)) {
      let parsed;
      try { parsed = new URL(value); }
      catch {
        issue("error", "invalid_source_url", "Malformed evidence URL.", { field: nextField, url: value });
        continue;
      }
      if (parsed.protocol !== "https:") {
        issue("warning", "non_https_source", "Evidence URL should use HTTPS.", { field: nextField, url: value });
      }
      sourceUrls.add(value);
    } else if (value && typeof value === "object") {
      collectUrls(value, nextField);
    }
  }
}

export function auditDatasets(data) {
  issues.length = 0;
  sourceUrls.clear();

  const people = Array.isArray(data.people) ? data.people : [];
  const companies = Array.isArray(data.companies) ? data.companies : [];
  const dossiers = Array.isArray(data.dossiers) ? data.dossiers : [];
  const countries = Array.isArray(data.countryDirectory?.countries) ? data.countryDirectory.countries : [];
  const areas = Array.isArray(data.countryDirectory?.additional_areas) ? data.countryDirectory.additional_areas : [];

  checkUnique(people, "person slug", item => item.slug, "duplicate_person_slug");
  checkUnique(people.filter(item => item.status === "published"), "published person name", item => item.name, "duplicate_person_name");
  checkUnique(companies, "company slug", item => item.slug, "duplicate_company_slug");
  checkUnique(companies, "company name", item => item.name, "duplicate_company_name");
  checkUnique(countries, "country ISO code", item => item.iso3 || item.code, "duplicate_country_code");
  checkUnique(areas, "additional geography code", item => item.iso3 || item.code, "duplicate_area_code");
  checkUnique(dossiers, "dossier slug", item => item.slug, "duplicate_dossier_slug");

  for (const person of people) {
    if (!person.slug || !person.name) issue("error", "person_identity_missing", "Person record needs a stable slug and name.", { slug: person.slug || "" });
    if (person.status === "published" && (!Array.isArray(person.sources) || !person.sources.length)) {
      issue("error", "published_person_without_sources", "Published person record needs at least one source.", { slug: person.slug });
    }
    const requiredReferencePlatforms = ["wikipedia","facebook","instagram","google_knowledge_panel","official_website"];
    const optionalReferencePlatforms = ["linkedin","x"]; 
    const supportedReferencePlatforms = new Set([...requiredReferencePlatforms, ...optionalReferencePlatforms]);
    const references = Array.isArray(person.public_reference_sources) ? person.public_reference_sources : [];
    const referenceCounts = new Map();
    for (const reference of references) {
      const platform = String(reference?.platform || "");
      referenceCounts.set(platform, (referenceCounts.get(platform) || 0) + 1);
      if (!supportedReferencePlatforms.has(platform)) issue("error", "invalid_public_reference_platform", "Unsupported public reference platform.", { slug: person.slug, platform });
      if (optionalReferencePlatforms.includes(platform) && referenceCounts.get(platform) > 1) {
        issue("error", "duplicate_optional_public_reference", "A public social platform may have at most one identity-matched reference per person.", { slug: person.slug, platform, count: referenceCounts.get(platform) });
      }
      if (!["verified","reported","not_found","not_verified","research_pending"].includes(reference?.status)) issue("error", "invalid_public_reference_status", "Public reference needs a valid research status.", { slug: person.slug, platform });
      if (reference?.status === "research_pending" && (reference.url || reference.reviewed_at)) issue("error", "pending_reference_claims_data", "Research-pending reference must not have an invented URL or review date.", { slug: person.slug, platform });
      if (["verified","reported","not_found","not_verified"].includes(reference?.status) && !reference?.reviewed_at) issue("error", "reference_review_date_missing", "Completed source checks need a review date.", { slug: person.slug, platform });
      for (const key of ["url","evidence_url"]) {
        if (!reference?.[key]) continue;
        try { if (new URL(reference[key]).protocol !== "https:") throw new Error("non-https"); }
        catch { issue("error", "invalid_public_reference_url", "Public reference links must be valid HTTPS URLs.", { slug: person.slug, platform, field: key }); }
      }
    }
    for (const platform of requiredReferencePlatforms) {
      if (referenceCounts.get(platform) !== 1) issue("error", "public_reference_coverage_missing", "Published profile must have exactly one record for each of the five public reference categories.", { slug: person.slug, platform, count: referenceCounts.get(platform) || 0 });
    }
    const socialReferencePlatforms = ["linkedin","facebook","instagram","x","twitter","youtube"];
    const socialReferenceStatuses = ["verified","reported","not_found","not_verified","research_pending"];
    const socialReferences = Array.isArray(person.social_reference_sources) ? person.social_reference_sources : [];
    const socialReferenceKeys = new Set();
    for (const reference of socialReferences) {
      const platform = String(reference?.platform || "");
      const url = String(reference?.url || "");
      const key = platform + "|" + url;
      if (!socialReferencePlatforms.includes(platform)) {
        issue("error", "invalid_social_reference_platform", "Unsupported per-account social platform.", { slug: person.slug, platform });
      }
      if (!socialReferenceStatuses.includes(reference?.status)) {
        issue("error", "invalid_social_reference_status", "Social account needs a valid research status.", { slug: person.slug, platform });
      }
      if (url && socialReferenceKeys.has(key)) {
        issue("error", "duplicate_social_reference", "Duplicate social-account source record detected.", { slug: person.slug, platform, url });
      }
      if (url) socialReferenceKeys.add(key);
      if (reference?.status === "research_pending" && (reference.url || reference.reviewed_at)) {
        issue("error", "pending_social_reference_claims_data", "Research-pending social reference must not claim a URL or review date.", { slug: person.slug, platform });
      }
      if (["verified","reported","not_found","not_verified"].includes(reference?.status) && !reference?.reviewed_at) {
        issue("error", "social_reference_review_date_missing", "Completed social-account research needs a review date.", { slug: person.slug, platform });
      }
      if (["verified","reported"].includes(reference?.status) && (!reference.url || !reference.evidence_url)) {
        issue("error", "social_reference_evidence_missing", "Clickable social-account records need both an account URL and identity evidence.", { slug: person.slug, platform });
      }
      for (const field of ["url","evidence_url"]) {
        if (!reference?.[field]) continue;
        try { if (new URL(reference[field]).protocol !== "https:") throw new Error("non-https"); }
        catch { issue("error", "invalid_social_reference_url", "Social-account and evidence links must be valid HTTPS URLs.", { slug: person.slug, platform, field }); }
      }
    }

    const socialProfiles = Array.isArray(person.social_profiles) ? person.social_profiles : [];
    for (const item of socialProfiles) {
      const platform = String(item?.platform || "");
      const url = String(item?.url || "");
      const reference = socialReferences.find(entry => entry?.platform === platform && entry?.url === url);
      if (!reference || !["verified","reported"].includes(reference.status)) {
        issue("error", "social_profile_without_publishable_reference", "Every rendered social account must have a matching verified or reported per-account source record.", { slug: person.slug, platform, url });
        continue;
      }
      if (reference.status === "reported" && (item.official === true || item.platform_verified === true)) {
        issue("error", "reported_social_profile_overclaims_verification", "Reported social accounts must not be marked official or platform-verified.", { slug: person.slug, platform, url });
      }
      if (reference.status === "verified" &&
          (item.official !== true || item.platform_verified !== true || !item.verification_checked_at)) {
        issue("error", "verified_social_profile_missing_badge_evidence", "Verified social accounts need an official flag, platform verification and a dated badge check.", { slug: person.slug, platform, url });
      }
    }
    const socialReferencePlatforms = ["linkedin","facebook","instagram","x","twitter","youtube"];
    const socialReferenceStatuses = ["verified","reported","not_found","not_verified","research_pending"];
    const socialReferences = Array.isArray(person.social_reference_sources) ? person.social_reference_sources : [];
    const socialReferenceKeys = new Set();
    for (const reference of socialReferences) {
      const platform = String(reference?.platform || "");
      const url = String(reference?.url || "");
      const key = platform + "|" + url;
      if (!socialReferencePlatforms.includes(platform)) {
        issue("error", "invalid_social_reference_platform", "Unsupported per-account social platform.", { slug: person.slug, platform });
      }
      if (!socialReferenceStatuses.includes(reference?.status)) {
        issue("error", "invalid_social_reference_status", "Social account needs a valid research status.", { slug: person.slug, platform });
      }
      if (url && socialReferenceKeys.has(key)) {
        issue("error", "duplicate_social_reference", "Duplicate social-account source record detected.", { slug: person.slug, platform, url });
      }
      if (url) socialReferenceKeys.add(key);
      if (reference?.status === "research_pending" && (reference.url || reference.reviewed_at)) {
        issue("error", "pending_social_reference_claims_data", "Research-pending social reference must not claim a URL or review date.", { slug: person.slug, platform });
      }
      if (["verified","reported","not_found","not_verified"].includes(reference?.status) && !reference?.reviewed_at) {
        issue("error", "social_reference_review_date_missing", "Completed social-account research needs a review date.", { slug: person.slug, platform });
      }
      if (["verified","reported"].includes(reference?.status) && (!reference.url || !reference.evidence_url)) {
        issue("error", "social_reference_evidence_missing", "Clickable social-account records need both an account URL and identity evidence.", { slug: person.slug, platform });
      }
      for (const field of ["url","evidence_url"]) {
        if (!reference?.[field]) continue;
        try { if (new URL(reference[field]).protocol !== "https:") throw new Error("non-https"); }
        catch { issue("error", "invalid_social_reference_url", "Social-account and evidence links must be valid HTTPS URLs.", { slug: person.slug, platform, field }); }
      }
    }

    const socialProfiles = Array.isArray(person.social_profiles) ? person.social_profiles : [];
    for (const item of socialProfiles) {
      const platform = String(item?.platform || "");
      const url = String(item?.url || "");
      const reference = socialReferences.find(entry => entry?.platform === platform && entry?.url === url);
      if (!reference || !["verified","reported"].includes(reference.status)) {
        issue("error", "social_profile_without_publishable_reference", "Every rendered social account must have a matching verified or reported per-account source record.", { slug: person.slug, platform, url });
        continue;
      }
      if (reference.status === "reported" && (item.official === true || item.platform_verified === true)) {
        issue("error", "reported_social_profile_overclaims_verification", "Reported social accounts must not be marked official or platform-verified.", { slug: person.slug, platform, url });
      }
      if (reference.status === "verified" &&
          (item.official !== true || item.platform_verified !== true || !item.verification_checked_at)) {
        issue("error", "verified_social_profile_missing_badge_evidence", "Verified social accounts need an official flag, platform verification and a dated badge check.", { slug: person.slug, platform, url });
      }
    }
    const eventKeys = new Set();
    for (const event of person.historical_events || []) {
      const eventKey = String(event?.date || "") + "|" + normaliseIdentity(event?.title || "");
      if (!event?.date || !event?.title || !event?.description) {
        issue("error", "historical_event_incomplete", "Historical events need a date, title and factual description.", { slug: person.slug });
      }
      if (eventKeys.has(eventKey)) {
        issue("error", "duplicate_historical_event", "Duplicate dated historical event detected.", { slug: person.slug, title: event?.title || "" });
      }
      eventKeys.add(eventKey);
      const hasHttpsSource = (event?.sources || []).some(source => {
        try { return new URL(source?.url).protocol === "https:"; } catch { return false; }
      });
      if (!hasHttpsSource) {
        issue("error", "historical_event_without_source", "Every historical event needs at least one HTTPS evidence source.", { slug: person.slug, title: event?.title || "" });
      }
      if (["allegation","under_investigation","settled","dismissed","official_finding","conviction"].includes(event?.evidence_status) && !String(event?.status_note || "").trim()) {
        issue("error", "historical_event_status_unqualified", "Legal or regulatory event statuses need an explanatory status_note.", { slug: person.slug, title: event?.title || "" });
      }
    }
    if (person.image) {
      const image = person.image;
      const required = ["url", "credit", "license", "license_url", "source_url"];
      const missing = required.filter(key => !image[key]);
      if (missing.length) issue("warning", "image_rights_incomplete", "Image attribution or rights metadata is incomplete.", { slug: person.slug, missing });
    }
  }

  for (const company of companies) {
    if (!company.slug || !company.name) issue("error", "company_identity_missing", "Company record needs a stable slug and name.", { slug: company.slug || "" });
    const localConnections = new Set();
    for (const connection of company.connections || []) {
      const key = [connection.person_slug, company.slug, connection.as_of || "", connection.relationship || "", connection.reported_position || "", connection.basis || ""].join("|");
      if (localConnections.has(key)) {
        issue("error", "duplicate_ownership_connection", "Duplicate person-company relationship exists within one company record.", {
          company: company.slug, person: connection.person_slug, asOf: connection.as_of || ""
        });
      }
      localConnections.add(key);
      if (connection.ownership_percent !== undefined &&
          (!Number.isFinite(Number(connection.ownership_percent)) || Number(connection.ownership_percent) < 0 || Number(connection.ownership_percent) > 100)) {
        issue("error", "invalid_ownership_percentage", "Ownership percentage must be between 0 and 100.", { company: company.slug, person: connection.person_slug });
      }
    }
  }

  for (const country of countries) {
    if (!country.name || !/^[A-Z]{3}$/.test(String(country.iso3 || country.code || "").toUpperCase())) {
      issue("error", "invalid_country_identity", "Country needs a name and a three-letter ISO-style key.", { country: country.name || "" });
    }
  }

  collectUrls({
    people,
    companies,
    countryDirectory: data.countryDirectory,
    dossiers,
    today: data.today,
    secIssuers: data.secIssuers,
    secFilings: data.secFilings
  });

  return {
    generatedAt: new Date().toISOString(),
    sourceVerification: "not_run",
    counts: {
      people: people.length,
      companies: companies.length,
      countries: countries.length,
      additionalAreas: areas.length,
      dossiers: dossiers.length,
      distinctHttpsSourceUrls: sourceUrls.size
    },
    issues: [...issues]
  };
}

async function verifyOne(url) {
  try {
    let response = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(10000),
      headers: { "user-agent": "RICHLIST source-link availability check" }
    });
    if ([405, 501].includes(response.status)) {
      response = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(10000),
        headers: { range: "bytes=0-0", "user-agent": "RICHLIST source-link availability check" }
      });
      if (response.body) await response.body.cancel().catch(() => {});
    }
    return {
      url,
      status: response.status,
      ok: response.status >= 200 && response.status < 400,
      finalHost: new URL(response.url || url).hostname
    };
  } catch (error) {
    return { url, status: 0, ok: false, error: String(error?.message || error).slice(0, 180) };
  }
}

async function verifyAll(urls, concurrency = 5) {
  const queue = [...urls];
  const results = [];
  async function worker() {
    while (queue.length) {
      const url = queue.shift();
      if (!url) return;
      results.push(await verifyOne(url));
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length || 1) }, () => worker()));
  return results.sort((a, b) => a.url.localeCompare(b.url));
}

async function main() {
  const data = readSourceDatasets();
  const report = auditDatasets(data);
  if (VERIFY_SOURCES) {
    const results = await verifyAll([...sourceUrls]);
    report.sourceVerification = "completed";
    report.sourceChecks = results;
    const inaccessible = results.filter(item => !item.ok);
    for (const item of inaccessible) {
      report.issues.push({
        severity: "warning",
        code: "source_unreachable",
        message: "The source URL did not return a normal successful response. This is an availability signal, not a factual-verification verdict.",
        url: item.url,
        status: item.status,
        error: item.error || ""
      });
    }
  }

  const reportPath = path.join(ROOT, ".artifacts", "richlist-quality-report.json");
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  console.log(JSON.stringify(report, null, 2));

  const errors = report.issues.filter(item => item.severity === "error");
  if (STRICT && errors.length) {
    console.error("RICHLIST data-quality audit failed with " + errors.length + " blocking issue(s).");
    process.exitCode = 1;
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isDirectRun) {
  main().catch(error => {
    console.error("RICHLIST quality audit failed:", error.message);
    process.exitCode = 1;
  });
}
