const ISSUERS = [
  { company_slug: "tesla", company_name: "Tesla, Inc.", cik: "0001318605", exchange: "NASDAQ", ticker: "TSLA", profile_slugs: ["elon-musk"] },
  { company_slug: "amazon", company_name: "Amazon.com, Inc.", cik: "0001018724", exchange: "NASDAQ", ticker: "AMZN", profile_slugs: ["jeff-bezos"] },
  { company_slug: "meta", company_name: "Meta Platforms, Inc.", cik: "0001326801", exchange: "NASDAQ", ticker: "META", profile_slugs: ["mark-zuckerberg"] },
  { company_slug: "alphabet", company_name: "Alphabet Inc.", cik: "0001652044", exchange: "NASDAQ", ticker: "GOOGL / GOOG", profile_slugs: ["larry-page", "sergey-brin"] }
];

const SOURCE_URL = "https://data.sec.gov/submissions/";
const STORAGE_KEY = "latest";
const RELEVANT_FORMS = new Set([
  "8-K", "8-K/A", "10-K", "10-K/A", "10-Q", "10-Q/A",
  "DEF 14A", "DEFA14A", "DEFM14A", "20-F", "20-F/A",
  "6-K", "6-K/A", "S-1", "S-1/A", "S-3", "S-3/A",
  "SC 13D", "SC 13D/A", "SC 13G", "SC 13G/A"
]);

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://richlist.pages.dev",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Vary": "Origin"
};

function jsonResponse(value, status = 200, origin = "") {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=30",
    "x-content-type-options": "nosniff"
  });
  if (origin === "https://richlist.pages.dev") {
    Object.entries(corsHeaders).forEach(([key, item]) => headers.set(key, item));
  }
  return new Response(JSON.stringify(value), { status, headers });
}

function buildArchiveUrl(cik, accessionNumber, primaryDocument) {
  const cleanCik = String(cik).replace(/^0+/, "");
  if (!/^\d+$/.test(cleanCik)) throw new Error("Invalid SEC CIK.");
  if (!/^\d{10}-\d{2}-\d{6}$/.test(accessionNumber || "")) throw new Error("Invalid accession number.");
  if (!/^[A-Za-z0-9._-]+$/.test(primaryDocument || "")) throw new Error("Invalid primary document.");
  return "https://www.sec.gov/Archives/edgar/data/" +
    cleanCik + "/" + accessionNumber.replace(/-/g, "") + "/" + primaryDocument;
}

function normalizeIssuer(issuer, payload, retrievedAt) {
  const recent = payload?.filings?.recent;
  if (!recent || !Array.isArray(recent.form) || !Array.isArray(recent.accessionNumber)) {
    throw new Error("SEC submissions response is missing recent filing data for " + issuer.company_slug);
  }
  const filings = [];
  for (let index = 0; index < recent.form.length; index += 1) {
    const form = String(recent.form[index] || "").trim();
    const filedAt = String(recent.filingDate?.[index] || "");
    const accession = String(recent.accessionNumber[index] || "");
    const document = String(recent.primaryDocument?.[index] || "");
    if (!RELEVANT_FORMS.has(form)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(filedAt)) continue;
    if (!document || !/^\d{10}-\d{2}-\d{6}$/.test(accession)) continue;

    filings.push({
      form,
      filed_at: filedAt,
      report_date: /^\d{4}-\d{2}-\d{2}$/.test(String(recent.reportDate?.[index] || ""))
        ? recent.reportDate[index]
        : null,
      accession_number: accession,
      primary_document: document,
      description: String(recent.primaryDocDescription?.[index] || "").slice(0, 180),
      source_url: buildArchiveUrl(issuer.cik, accession, document)
    });
  }

  filings.sort((left, right) =>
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
    latest_filing_date: filings[0]?.filed_at || null,
    filings: filings.slice(0, 15),
    scope_note: "Issuer filings only; not a live stock quote, personal trade record or complete personal net-worth valuation."
  };
}

async function pause(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

async function refreshFromSec(env) {
  if (!env.SEC_CONTACT_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.SEC_CONTACT_EMAIL)) {
    const paused = {
      status: "awaiting_contact_secret",
      source_name: "U.S. Securities and Exchange Commission EDGAR submissions API",
      source_url: SOURCE_URL,
      generated_at: new Date().toISOString(),
      refresh_schedule: "Every 30 minutes on weekdays, subject to Cloudflare Cron scheduling",
      companies: [],
      message: "SEC requests are paused until a private SEC_CONTACT_EMAIL Worker secret is configured.",
      scope_note: "Issuer disclosure monitor only; not live stock or net-worth data."
    };
    return paused;
  }

  const retrievedAt = new Date().toISOString();
  const companies = [];
  for (let index = 0; index < ISSUERS.length; index += 1) {
    const issuer = ISSUERS[index];
    const url = SOURCE_URL + "CIK" + issuer.cik + ".json";
    let payload;
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await fetch(url, {
          headers: {
            "Accept": "application/json",
            "User-Agent": "RICHLIST research contact " + env.SEC_CONTACT_EMAIL
          },
          signal: AbortSignal.timeout(15000)
        });
        if (!response.ok) throw new Error("SEC returned HTTP " + response.status + " for " + issuer.company_slug);
        payload = await response.json();
        break;
      } catch (error) {
        lastError = error;
        if (attempt < 2) await pause(1000 * (2 ** attempt));
      }
    }
    if (!payload) throw lastError || new Error("SEC API request failed.");
    companies.push(normalizeIssuer(issuer, payload, retrievedAt));
    if (index < ISSUERS.length - 1) await pause(1100);
  }

  const output = {
    status: "active",
    source_name: "U.S. Securities and Exchange Commission EDGAR submissions API",
    source_url: SOURCE_URL,
    generated_at: retrievedAt,
    refresh_schedule: "Every 30 minutes on weekdays, subject to Cloudflare Cron scheduling",
    companies,
    scope_note: "Issuer disclosure activity only for Tesla, Amazon, Meta and Alphabet. The feed is not a live stock quote, an insider-trade tape, or a complete billionaire net-worth valuation. Certain beneficial-owner filings under individual CIKs are not in issuer submissions."
  };

  await env.SEC_FILINGS_KV.put(STORAGE_KEY, JSON.stringify(output));
  return output;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: origin === "https://richlist.pages.dev" ? corsHeaders : {}
      });
    }
    if (request.method !== "GET" || url.pathname !== "/v1/sec-filings") {
      return jsonResponse({ error: "Not found" }, 404, origin);
    }

    if (!env.SEC_CONTACT_EMAIL) {
      return jsonResponse({
        status: "awaiting_contact_secret",
        source_name: "U.S. Securities and Exchange Commission EDGAR submissions API",
        source_url: SOURCE_URL,
        generated_at: null,
        companies: [],
        scope_note: "Issuer filing monitor only; not live stock or net-worth data."
      }, 200, origin);
    }

    const data = await env.SEC_FILINGS_KV.get(STORAGE_KEY, { type: "json" });
    if (!data) {
      return jsonResponse({
        status: "awaiting_contact_secret",
        source_name: "U.S. Securities and Exchange Commission EDGAR submissions API",
        source_url: SOURCE_URL,
        generated_at: null,
        companies: [],
        scope_note: "Issuer filing monitor only; not live stock or net-worth data."
      }, 200, origin);
    }
    return jsonResponse(data, 200, origin);
  },

  async scheduled(_controller, env, context) {
    if (!env.SEC_CONTACT_EMAIL) {
      console.log("SEC issuer refresh paused: private SEC_CONTACT_EMAIL secret is not configured.");
      return;
    }
    context.waitUntil(
      refreshFromSec(env).catch(error => {
        console.error("SEC issuer refresh failed:", error.message);
      })
    );
  }
};

export { buildArchiveUrl, normalizeIssuer };
