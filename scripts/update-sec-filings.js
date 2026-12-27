import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ISSUERS_FILE = path.join(ROOT, "data", "sec-issuers.json");
const OUTPUT_FILE = path.join(ROOT, "data", "sec-filings.json");
const SEC_FORMS = new Set([
  "8-K", "10-K", "10-Q", "10-K/A", "10-Q/A", "8-K/A",
  "DEF 14A", "DEFA14A", "DEFM14A",
  "20-F", "20-F/A", "6-K", "6-K/A",
  "S-1", "S-1/A", "S-3", "S-3/A",
  "SC 13D", "SC 13D/A", "SC 13G", "SC 13G/A"
]);

const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

export function buildSecArchiveUrl(cik, accessionNumber, primaryDocument) {
  const cleanCik = String(cik || "").replace(/^0+/, "");
  const accession = String(accessionNumber || "");
  const document = String(primaryDocument || "");
  if (!/^\d+$/.test(cleanCik)) throw new Error("Invalid SEC CIK.");
  if (!/^\d{10}-\d{2}-\d{6}$/.test(accession)) throw new Error("Invalid SEC accession number.");
  if (!/^[A-Za-z0-9._-]+$/.test(document)) throw new Error("Invalid SEC primary document.");
  return "https://www.sec.gov/Archives/edgar/data/" +
    cleanCik + "/" + accession.replace(/-/g, "") + "/" + document;
}

export function normalizeSubmissions(issuer, payload, retrievedAt = new Date().toISOString()) {
  if (!issuer || !/^\d{10}$/.test(String(issuer.cik || ""))) {
    throw new Error("Issuer must contain a 10-digit CIK.");
  }
  const recent = payload?.filings?.recent;
  if (!recent || !Array.isArray(recent.form) || !Array.isArray(recent.accessionNumber)) {
    throw new Error("SEC submissions response is missing the recent filing arrays.");
  }

  const rows = [];
  for (let index = 0; index < recent.form.length; index += 1) {
    const form = String(recent.form[index] || "").trim();
    const filingDate = String(recent.filingDate?.[index] || "");
    const accessionNumber = String(recent.accessionNumber[index] || "");
    const primaryDocument = String(recent.primaryDocument?.[index] || "");
    if (!SEC_FORMS.has(form)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(filingDate)) continue;
    if (!primaryDocument || !/^\d{10}-\d{2}-\d{6}$/.test(accessionNumber)) continue;

    rows.push({
      form,
      filed_at: filingDate,
      report_date: /^\d{4}-\d{2}-\d{2}$/.test(String(recent.reportDate?.[index] || ""))
        ? recent.reportDate[index]
        : null,
      accession_number: accessionNumber,
      primary_document: primaryDocument,
      description: String(recent.primaryDocDescription?.[index] || "").slice(0, 180),
      source_url: buildSecArchiveUrl(issuer.cik, accessionNumber, primaryDocument)
    });
  }

  rows.sort((left, right) =>
    right.filed_at.localeCompare(left.filed_at) ||
    right.accession_number.localeCompare(left.accession_number)
  );

  return {
    company_slug: issuer.company_slug,
    company_name: issuer.company_name,
    cik: issuer.cik,
    exchange: issuer.exchange,
    ticker: issuer.ticker,
    profile_slugs: issuer.profile_slugs,
    retrieved_at: retrievedAt,
    latest_filing_date: rows[0]?.filed_at || null,
    filings: rows.slice(0, 15),
    scope_note: issuer.scope_note
  };
}

async function fetchSubmissions(issuer, contactEmail) {
  const url = "https://data.sec.gov/submissions/CIK" + issuer.cik + ".json";
  const headers = {
    "Accept": "application/json",
    "User-Agent": "RICHLIST research contact " + contactEmail
  };

  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(20000)
      });
      if (!response.ok) {
        throw new Error("SEC API returned HTTP " + response.status + " for " + issuer.company_slug);
      }
      return await response.json();
    } catch (error) {
      lastError = error;
      if (attempt < 2) await pause(1000 * (2 ** attempt));
    }
  }
  throw lastError || new Error("SEC API request failed.");
}

function signature(companies) {
  return JSON.stringify(companies.map(company => ({
    company_slug: company.company_slug,
    latest_filing_date: company.latest_filing_date,
    filings: company.filings
  })));
}

function writeStepSummary(message) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;
  fs.appendFileSync(summaryPath, message + "\n", "utf8");
}

async function main() {
  const contactEmail = String(process.env.SEC_CONTACT_EMAIL || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    throw new Error(
      "SEC_CONTACT_EMAIL must be configured as a private GitHub Actions repository secret. " +
      "The SEC requires a declared User-Agent contact; no personal email is hard-coded or published."
    );
  }

  const issuers = JSON.parse(fs.readFileSync(ISSUERS_FILE, "utf8"));
  const previous = JSON.parse(fs.readFileSync(OUTPUT_FILE, "utf8"));
  if (!Array.isArray(issuers) || issuers.length === 0) {
    throw new Error("SEC issuer registry is empty.");
  }

  const retrievedAt = new Date().toISOString();
  const nextCompanies = [];
  for (let index = 0; index < issuers.length; index += 1) {
    const issuer = issuers[index];
    const payload = await fetchSubmissions(issuer, contactEmail);
    nextCompanies.push(normalizeSubmissions(issuer, payload, retrievedAt));
    if (index < issuers.length - 1) await pause(1100);
  }

  const changed = signature(previous.companies || []) !== signature(nextCompanies);
  if (!changed && previous.status === "active") {
    const message = "SEC issuer monitor checked " + issuers.length +
      " issuers at " + retrievedAt + "; no new relevant issuer filings were found. No repository commit was created.";
    console.log(message);
    writeStepSummary("### SEC issuer monitor\n\n" + message);
    return;
  }

  const output = {
    status: "active",
    source_name: "U.S. Securities and Exchange Commission EDGAR submissions API",
    source_url: "https://data.sec.gov/submissions/",
    generated_at: retrievedAt,
    refresh_schedule: "Every 30 minutes on weekdays, subject to GitHub Actions scheduling",
    companies: nextCompanies,
    scope_note: "Company issuer filing activity only for four U.S.-listed issuers. SEC filings update when disseminated; they are not live stock quotes, personal trade records, or a complete billionaire net-worth valuation. Beneficial-owner filings submitted under an individual's CIK may not appear in the issuer's submissions."
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2) + "\n", "utf8");
  const count = nextCompanies.reduce((total, company) => total + company.filings.length, 0);
  const message = "SEC issuer monitor refreshed " + issuers.length +
    " issuers; " + count + " relevant filings are available. Data generated at " + retrievedAt + ".";
  console.log(message);
  writeStepSummary("### SEC issuer monitor\n\n" + message);
}

const isDirectRun = process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  main().catch(error => {
    console.error("SEC filing refresh failed:", error.message);
    process.exitCode = 1;
  });
}
