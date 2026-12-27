import assert from "node:assert/strict";
import { buildSecArchiveUrl, normalizeSubmissions } from "./update-sec-filings.js";

const issuer = {
  company_slug: "tesla",
  company_name: "Tesla, Inc.",
  cik: "0001318605",
  exchange: "NASDAQ",
  ticker: "TSLA",
  profile_slugs: ["elon-musk"],
  scope_note: "Issuer filings only."
};

const fixture = {
  filings: {
    recent: {
      form: ["8-K", "10-Q", "4", "S-1"],
      filingDate: ["2026-12-26", "2026-12-20", "2026-12-25", "2026-12-24"],
      reportDate: ["2026-12-25", "2026-09-30", "", ""],
      accessionNumber: [
        "0001318605-26-123456",
        "0001318605-26-123455",
        "0001318605-26-123454",
        "0001318605-26-123453"
      ],
      primaryDocument: ["tsla-20261226.htm", "tsla-20260930.htm", "xslF345X05/form4.xml", "tsla-s1.htm"],
      primaryDocDescription: ["Current report", "Quarterly report", "Officer transaction", "Registration statement"]
    }
  }
};

const normalized = normalizeSubmissions(issuer, fixture, "2026-12-27T00:00:00.000Z");
assert.equal(normalized.company_slug, "tesla");
assert.equal(normalized.filings.length, 3, "Only configured issuer disclosure forms are retained.");
assert.equal(normalized.filings[0].form, "8-K");
assert.equal(normalized.latest_filing_date, "2026-12-26");
assert.equal(
  normalized.filings[0].source_url,
  "https://www.sec.gov/Archives/edgar/data/1318605/000131860526123456/tsla-20261226.htm"
);
assert.equal(
  buildSecArchiveUrl("0001018724", "0001018724-26-000001", "amzn-20261201.htm"),
  "https://www.sec.gov/Archives/edgar/data/1018724/000101872426000001/amzn-20261201.htm"
);
assert.throws(
  () => buildSecArchiveUrl("bad", "0001018724-26-000001", "amzn.htm"),
  /Invalid SEC CIK/
);
assert.throws(
  () => buildSecArchiveUrl("0001018724", "bad", "amzn.htm"),
  /Invalid SEC accession/
);
console.log("SEC filing tests passed.");
