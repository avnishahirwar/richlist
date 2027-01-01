import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API_ROOT = "https://api.cloudflare.com/client/v4";
const sha256 = value => createHash("sha256").update(value).digest("hex");
const slugify = value => String(value || "")
  .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "unknown";

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "data", name), "utf8"));
}
function parseEstimate(value) {
  if (typeof value === "number" && Number.isFinite(value)) return { amount: value, unit: "billion" };
  const match = String(value || "").replace(/,/g, "").match(/([\d.]+)\s*(trillion|billion|million)\b/i);
  return match ? { amount: Number(match[1]), unit: match[2].toLowerCase() } : { amount: null, unit: "" };
}
function collectSources(payload, recordType, recordKey) {
  const result = [];
  const seen = new Set();
  function add(url, parent, fieldPath) {
    if (typeof url !== "string" || !/^https:\/\//i.test(url) || seen.has(url)) return;
    seen.add(url);
    const image = /image|portrait|photo/i.test(fieldPath);
    result.push({
      source_id: sha256(url),
      url,
      title: String(parent?.title || parent?.label || (image ? "Portrait or media asset" : "Public source")).slice(0, 300),
      publisher: String(parent?.publisher || "").slice(0, 160),
      source_type: String(parent?.source_type || (image ? "media-asset" : "cited-source")).slice(0, 80),
      published_at: String(parent?.published_date || parent?.published_at || ""),
      accessed_at: String(parent?.accessed_date || parent?.reviewed_date || ""),
      license: String(parent?.license || "").slice(0, 240),
      rights_note: String(parent?.credit || parent?.rights_note || "").slice(0, 500),
      payload_json: JSON.stringify({ record_type: recordType, record_key: recordKey, field_path: fieldPath, license_url: parent?.license_url || "" })
    });
  }
  function walk(node, fieldPath) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { node.forEach((item, i) => walk(item, fieldPath + "[" + i + "]")); return; }
    if (typeof node.url === "string") add(node.url, node, fieldPath + ".url");
    for (const key of ["source_url", "methodology_url", "license_url", "evidence_url"]) {
      if (typeof node[key] === "string") add(node[key], node, fieldPath + "." + key);
    }
    for (const [key, child] of Object.entries(node)) {
      if (key === "url" || key.endsWith("_url")) continue;
      if (child && typeof child === "object") walk(child, fieldPath ? fieldPath + "." + key : key);
    }
  }
  walk(payload, "");
  return result;
}
export function readSourceDatasets() {
  return {
    generatedAt: new Date().toISOString(),
    people: readJson("billionaires.json"),
    companies: readJson("companies.json"),
    countryDirectory: readJson("countries-195.json"),
    dossiers: readJson("dossiers.json"),
    today: readJson("today-movers.json"),
    secIssuers: readJson("sec-issuers.json"),
    secFilings: readJson("sec-filings.json")
  };
}

export function buildSnapshot(data) {
  const records = [];
  const sources = [];
  const links = [];
  const ownerships = [];
  const valuations = [];
  const recordKeys = new Set();
  const sourceIds = new Set();
  const ownershipIds = new Set();
  const valuationIds = new Set();
  const sourceUrlToId = new Map();

  function addRecord(type, key, payload, meta = {}) {
    const unique = type + ":" + key;
    if (recordKeys.has(unique)) throw new Error("Duplicate record: " + unique);
    recordKeys.add(unique);
    const estimate = parseEstimate(payload?.estimated_net_worth);
    const firstPerson = payload?.record?.people?.[0] || payload?.people?.[0] || {};
    const countryEstimate = Number.isFinite(firstPerson.net_worth_usd_billion)
      ? { amount: firstPerson.net_worth_usd_billion, unit: "billion" } : null;
    const value = countryEstimate || estimate;
    const rank = payload?.rank_global_2026 ?? payload?.rank_india_2026 ?? firstPerson.global_rank ?? firstPerson.rank ?? null;
    records.push({
      record_type: type, record_key: String(key),
      name: String(payload?.name || payload?.title || meta.name || ""),
      country: String(payload?.country || meta.country || ""),
      country_code: String(payload?.code || payload?.iso3 || meta.country_code || ""),
      industry: String(payload?.industry || firstPerson.wealth_source || meta.industry || ""),
      gender: String(payload?.gender || ""),
      date_of_birth: payload?.date_of_birth || "",
      status: String(payload?.status || payload?.record?.classification || meta.status || ""),
      rank_scope: String(payload?.rank_scope || ""),
      rank_value: rank === null ? "" : Number(rank),
      valuation_value: value.amount === null ? "" : value.amount,
      valuation_unit: value.unit || "",
      currency: String(payload?.currency || (countryEstimate ? "USD" : "")),
      as_of_date: String(payload?.as_of_date || payload?.valuation_date || firstPerson.as_of_date || payload?.snapshot_date || ""),
      payload_json: JSON.stringify(payload),
      updated_at: data.generatedAt
    });
    const extracted = collectSources(payload, type, key);
    for (const source of extracted) {
      if (!sourceIds.has(source.source_id)) {
        sourceIds.add(source.source_id);
        sources.push(source);
        sourceUrlToId.set(source.url, source.source_id);
      }
      links.push({
        record_type: type, record_key: String(key), source_id: source.source_id,
        relation_label: source.source_type === "media-asset" ? "portrait-or-media" : "evidence"
      });
    }
  }

  function addValuation(subjectType, subjectKey, subjectName, amount, unit, currency, date, url, scope, payload) {
    if (amount === null || amount === undefined || amount === "" || !Number.isFinite(Number(amount)) || !unit || !date) return;
    const value = {
      subject_type: subjectType, subject_key: subjectKey, subject_name: subjectName || "",
      amount: Number(amount), unit, currency: currency || "", as_of_date: date,
      source_id: sourceUrlToId.get(url) || "", scope_note: scope || "", payload_json: JSON.stringify(payload)
    };
    const id = sha256(JSON.stringify(value)).slice(0, 40);
    if (!valuationIds.has(id)) { valuationIds.add(id); valuations.push({ valuation_id: id, ...value }); }
  }
  function addOwnership(personSlug, personName, companySlug, relationship, reportedPosition, asOf, basis, interpretation, url, payload) {
    if (!personSlug || !companySlug) return;
    const match = String(reportedPosition || "").match(/([\d.]+)\s*%/);
    const value = {
      person_slug: personSlug, person_name: personName || "", company_slug: companySlug,
      relationship: relationship || "", reported_position: reportedPosition || "",
      ownership_percent: match ? Number(match[1]) : "",
      as_of_date: asOf || "", basis: basis || "", interpretation: interpretation || "",
      source_id: sourceUrlToId.get(url) || "", payload_json: JSON.stringify(payload)
    };
    const id = sha256(JSON.stringify(value)).slice(0, 40);
    if (!ownershipIds.has(id)) { ownershipIds.add(id); ownerships.push({ relationship_id: id, ...value }); }
  }

  for (const person of data.people) {
    addRecord("person", person.slug, person);
    const estimate = parseEstimate(person.estimated_net_worth);
    const source = (person.sources || []).find(item => /wealth|billionaire|net worth|real-time/i.test(String(item.title || "")) && item.url);
    addValuation("person", person.slug, person.name, estimate.amount, estimate.unit, person.currency,
      person.as_of_date, source?.url || "", person.wealth_scope || "", { profile: person.slug });
    for (const item of (person.net_worth_history || [])) {
      addValuation("person", person.slug, person.name, item.value, item.unit, item.currency,
        item.as_of, item.source_url || "", "Historical published estimate; original scope retained.", item);
    }
  }
  for (const company of data.companies) {
    addRecord("company", company.slug, company);
    for (const link of (company.connections || [])) {
      addOwnership(link.person_slug, link.person_name, company.slug, link.relationship, link.reported_position,
        link.as_of, link.basis, link.interpretation, link.source_url, link);
    }
  }
  function addCountryPeople(entry, type, parentKey) {
    const people = entry?.record?.people || entry?.people || [];
    for (const item of people) {
      const key = parentKey + ":" + slugify(item.name);
      addRecord(type, key, item, {
        country: entry.name, country_code: entry.iso3 || entry.code,
        industry: item.wealth_source || "", status: entry.record?.classification || "source-record"
      });
      addValuation(type, key, item.name, item.net_worth_usd_billion, "billion", "USD",
        item.as_of_date || entry.record?.valuation_date || data.countryDirectory.wealth_valuation_date,
        entry.record?.source_url || "", "Country-attributed dated estimate; see source basis.", item);
    }
  }
  for (const country of data.countryDirectory.countries) {
    addRecord("country", country.iso3 || country.code, country, {
      country: country.name, country_code: country.code, status: country.record?.classification || "unverified"
    });
    addCountryPeople(country, "country_person", country.iso3 || country.code);
  }
  for (const area of data.countryDirectory.additional_areas || []) {
    addRecord("additional_area", area.iso3 || area.code, area, {
      country: area.name, country_code: area.code, status: area.record?.classification || "source-record"
    });
    addCountryPeople(area, "area_person", area.iso3 || area.code);
  }
  for (const dossier of data.dossiers) {
    addRecord("dossier", dossier.slug, dossier);
    for (const finding of (dossier.ownership_findings || [])) {
      const company = data.companies.find(item => item.slug === finding.company_slug);
      const filing = (company?.sources || []).find(item => /proxy|filing|ownership/i.test(item.title || ""));
      addOwnership(dossier.slug, dossier.name, finding.company_slug, finding.scope || "Dossier ownership finding",
        finding.ownership_percent ? String(finding.ownership_percent) + "%" : "",
        finding.as_of, finding.basis || "", finding.interpretation || finding.finding || "",
        finding.source_url || filing?.url || "", finding);
    }
    const estimate = parseEstimate(dossier.estimated_net_worth);
    const source = (dossier.sources || []).find(item => /wealth|billionaire|net worth|real-time/i.test(String(item.title || "")) && item.url);
    addValuation("dossier", dossier.slug, dossier.name, estimate.amount, estimate.unit, dossier.currency,
      dossier.valuation_date, source?.url || "", dossier.wealth_scope || "", dossier);
  }
  for (const issuer of data.secIssuers) addRecord("sec_issuer", issuer.company_slug, issuer);
  addRecord("sec_filings_snapshot", "latest", data.secFilings);
  addRecord("today_snapshot", data.today.snapshot_date || "latest", data.today);

  const content = JSON.stringify({
    people: data.people, companies: data.companies, countryDirectory: data.countryDirectory,
    dossiers: data.dossiers, today: data.today, secIssuers: data.secIssuers, secFilings: data.secFilings
  });
  const hash = sha256(content);
  const countryMetadata = { ...data.countryDirectory };
  delete countryMetadata.countries;
  delete countryMetadata.additional_areas;
  const manifest = {
    schema_version: 1,
    generated_at: data.generatedAt,
    country_directory: countryMetadata,
    counts: {
      people: data.people.length, companies: data.companies.length,
      countries: data.countryDirectory.countries.length,
      additional_areas: (data.countryDirectory.additional_areas || []).length,
      dossiers: data.dossiers.length, sec_issuers: data.secIssuers.length,
      sec_filings_companies: (data.secFilings.companies || []).length,
      records: records.length, sources: sources.length, ownerships: ownerships.length, valuations: valuations.length
    }
  };
  return { releaseId: hash.slice(0, 24), contentSha256: hash, records, sources, links, ownerships, valuations, manifest };
}

function stmt(sql, values = []) {
  return { sql, params: values.map(value => value === null || value === undefined ? "" : String(value)) };
}
async function cfQuery(config, payload) {
  const response = await fetch(API_ROOT + "/accounts/" + config.accountId + "/d1/database/" + config.databaseId + "/query", {
    method: "POST",
    headers: { authorization: "Bearer " + config.token, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(60000)
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false || (body.errors || []).length) {
    throw new Error("Cloudflare D1 request failed: " + JSON.stringify(body.errors || body).slice(0, 1000));
  }
  return body;
}
async function batches(config, statements, label) {
  for (let i = 0; i < statements.length; i += 30) {
    await cfQuery(config, { batch: statements.slice(i, i + 30) });
    console.log(label + ": " + Math.min(i + 30, statements.length) + "/" + statements.length);
  }
}

async function sync() {
  const config = {
    token: process.env.CLOUDFLARE_API_TOKEN || "",
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID || "",
    databaseId: process.env.RICHLIST_INTELLIGENCE_DATABASE_ID || ""
  };
  if (!config.token || !config.accountId || !config.databaseId) {
    throw new Error("Private Cloudflare API token, account ID and dedicated intelligence database ID are required.");
  }
  const data = readSourceDatasets();
  const snapshot = buildSnapshot(data);
  for (const migrationName of ["0005_intelligence_store.sql", "0006_editor_assets_metrics.sql", "0012_live_record_overrides.sql"]) {
    const migration = fs.readFileSync(path.join(ROOT, "migrations", migrationName), "utf8");
    await cfQuery(config, { sql: migration });
    console.log("Applied additive schema migration: " + migrationName);
  }
  const now = new Date().toISOString();
  await cfQuery(config, {
    sql: "INSERT INTO intel_releases (release_id,source_commit,content_sha256,status,imported_at,manifest_json) VALUES (?,?,?,'importing',?,?) ON CONFLICT(release_id) DO UPDATE SET source_commit=excluded.source_commit,content_sha256=excluded.content_sha256,imported_at=excluded.imported_at,manifest_json=excluded.manifest_json",
    params: [snapshot.releaseId, process.env.GITHUB_SHA || "", snapshot.contentSha256, now, JSON.stringify(snapshot.manifest)]
  });

  const recordSql = snapshot.records.map(row => stmt(
    "INSERT INTO intel_records (release_id,record_type,record_key,name,country,country_code,industry,gender,date_of_birth,status,rank_scope,rank_value,valuation_value,valuation_unit,currency,as_of_date,payload_json,updated_at) VALUES (?,?,?,?,?,?,?,?,NULLIF(?,''),?,?,NULLIF(?,''),NULLIF(?,''),?,?,?,?,?) ON CONFLICT(release_id,record_type,record_key) DO UPDATE SET name=excluded.name,country=excluded.country,country_code=excluded.country_code,industry=excluded.industry,gender=excluded.gender,date_of_birth=excluded.date_of_birth,status=excluded.status,rank_scope=excluded.rank_scope,rank_value=excluded.rank_value,valuation_value=excluded.valuation_value,valuation_unit=excluded.valuation_unit,currency=excluded.currency,as_of_date=excluded.as_of_date,payload_json=excluded.payload_json,updated_at=excluded.updated_at",
    [snapshot.releaseId,row.record_type,row.record_key,row.name,row.country,row.country_code,row.industry,row.gender,row.date_of_birth,row.status,row.rank_scope,row.rank_value,row.valuation_value,row.valuation_unit,row.currency,row.as_of_date,row.payload_json,now]
  ));
  await batches(config, recordSql, "Records");

  const sourceSql = snapshot.sources.map(row => stmt(
    "INSERT INTO intel_sources (release_id,source_id,url,title,publisher,source_type,published_at,accessed_at,license,rights_note,payload_json) VALUES (?,?,?,?,?,?,NULLIF(?,''),NULLIF(?,''),?,?,?) ON CONFLICT(release_id,source_id) DO UPDATE SET url=excluded.url,title=excluded.title,publisher=excluded.publisher,source_type=excluded.source_type,published_at=excluded.published_at,accessed_at=excluded.accessed_at,license=excluded.license,rights_note=excluded.rights_note,payload_json=excluded.payload_json",
    [snapshot.releaseId,row.source_id,row.url,row.title,row.publisher,row.source_type,row.published_at,row.accessed_at,row.license,row.rights_note,row.payload_json]
  ));
  await batches(config, sourceSql, "Sources");

  const linkSql = snapshot.links.map(row => stmt(
    "INSERT OR IGNORE INTO intel_record_sources (release_id,record_type,record_key,source_id,relation_label) VALUES (?,?,?,?,?)",
    [snapshot.releaseId,row.record_type,row.record_key,row.source_id,row.relation_label]
  ));
  await batches(config, linkSql, "Source links");

  const ownershipSql = snapshot.ownerships.map(row => stmt(
    "INSERT INTO intel_ownership_relationships (release_id,relationship_id,person_slug,person_name,company_slug,relationship,reported_position,ownership_percent,as_of_date,basis,interpretation,source_id,payload_json) VALUES (?,?,?,?,?,?,?,NULLIF(?,''),NULLIF(?,''),?,?,NULLIF(?,''),?) ON CONFLICT(release_id,relationship_id) DO UPDATE SET relationship=excluded.relationship,reported_position=excluded.reported_position,ownership_percent=excluded.ownership_percent,as_of_date=excluded.as_of_date,basis=excluded.basis,interpretation=excluded.interpretation,source_id=excluded.source_id,payload_json=excluded.payload_json",
    [snapshot.releaseId,row.relationship_id,row.person_slug,row.person_name,row.company_slug,row.relationship,row.reported_position,row.ownership_percent,row.as_of_date,row.basis,row.interpretation,row.source_id,row.payload_json]
  ));
  await batches(config, ownershipSql, "Ownership");

  const valuationSql = snapshot.valuations.map(row => stmt(
    "INSERT INTO intel_valuations (release_id,valuation_id,subject_type,subject_key,subject_name,amount,unit,currency,as_of_date,source_id,scope_note,payload_json) VALUES (?,?,?,?,?,NULLIF(?,''),?,?,NULLIF(?,''),NULLIF(?,''),?,?) ON CONFLICT(release_id,valuation_id) DO UPDATE SET amount=excluded.amount,unit=excluded.unit,currency=excluded.currency,as_of_date=excluded.as_of_date,source_id=excluded.source_id,scope_note=excluded.scope_note,payload_json=excluded.payload_json",
    [snapshot.releaseId,row.valuation_id,row.subject_type,row.subject_key,row.subject_name,row.amount,row.unit,row.currency,row.as_of_date,row.source_id,row.scope_note,row.payload_json]
  ));
  await batches(config, valuationSql, "Valuations");

  const eventId = sha256(snapshot.releaseId + ":" + now).slice(0, 40);
  await cfQuery(config, { batch: [
    stmt("UPDATE intel_releases SET status='superseded' WHERE status='active' AND release_id <> ?", [snapshot.releaseId]),
    stmt("UPDATE intel_releases SET status='active' WHERE release_id = ?", [snapshot.releaseId]),
    stmt("INSERT INTO intel_active_release (singleton_id,release_id,activated_at) VALUES (1,?,?) ON CONFLICT(singleton_id) DO UPDATE SET release_id=excluded.release_id,activated_at=excluded.activated_at", [snapshot.releaseId,now]),
    stmt("INSERT INTO intel_import_events (event_id,release_id,event_type,details_json,created_at) VALUES (?,?,'release_activated',?,?)", [eventId,snapshot.releaseId,JSON.stringify(snapshot.manifest.counts),now])
  ]});
  console.log("RICHLIST first-party release activated: " + snapshot.releaseId);
  console.log(JSON.stringify(snapshot.manifest.counts));
}

const directRun = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (directRun) sync().catch(error => { console.error("Intelligence sync failed:", error.message); process.exitCode = 1; });
