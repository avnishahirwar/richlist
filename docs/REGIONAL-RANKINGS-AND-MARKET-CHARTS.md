# RICHLIST regional rankings and market charts

**Research status date:** 1 January 2027  
**Repository:** `avnishahirwar/richlist`  
**Production site:** https://richlist.pages.dev

## 50-person target — individual wealth-rank coverage

The Admin Ranking Coverage panel uses a target of 50 source-reviewed personal/geographic wealth ranks in each scope. The counts below come from the positive integer ranking fields in the canonical `data/billionaires.json` dataset; they are not the same as the number of published directory profiles.

| Ranking | Eligible personal ranks | Raw positive rank fields | Target | Remaining |
| --- | ---: | ---: | ---: | ---: |
| World | 39 | 41 | 50 | 11 |
| India | 58 | 60 | 50 | 0 — target met |
| Madhya Pradesh | 5 | 12 | 50 | 45 |
| Bhopal | 3 | 6 | 50 | 47 |

A rank field alone does not qualify. To count toward the 50-person target, a published profile must also have a dated net-worth estimate and at least one HTTPS source, and the figure must not be family/group-linked or marked as not individually comparable. An explicit `compare_eligible` value is authoritative: `true` preserves an individually attributable estimate even when its description mentions a family-owned company; `false` excludes joint/family/group wealth. Where the field is absent, the conservative text-based scope check applies. Positive rank fields that fail these checks remain visible as excluded research leads in Admin Coverage. India has more than 50 eligible personal ranks; the other three scopes still need independently supported entries.

## Production data-sync boundary

The GitHub source dataset currently contains 214 published person profiles. The latest confirmed production D1 release recorded in the 1 January 2027 execution report still contains 167 people. Admin Coverage reads the active D1 release, not the raw GitHub JSON, so its live counts may lag behind the source dataset until a new immutable D1 release is imported and read back. The automatic import still requires the private repository configuration (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and `RICHLIST_INTELLIGENCE_DATABASE_ID`). Configure those only in the repository's private Actions settings; never commit or paste credentials into source code, Notion or chat.

## Published directory profiles — separate coverage measure

The existing Top 100 directory pages have these published profile counts:

| Directory | Published profiles |
| --- | ---: |
| World | 54 |
| India | 100 |
| Madhya Pradesh | 12 |
| Bhopal | 6 |

Directory profiles can include unranked business leaders and family-linked records. They must not be counted as individually ranked fortunes. The same person can appear in more than one geographic scope. Existing public page layout, navigation, filters, ranking columns and English/Hindi page format remain unchanged.

## Historical Madhya Pradesh research queue

The Admin Coverage panel includes five additional Indore discovery leads from an NDTV MPCG article published on 2 October 2025, which reports on the Hurun India Rich List 2024: Shyamsunder Mundhra (Ujaas Energy), Sunil Patidar (Shakti Pumps), Vinod Kumar Jain (Shantinath Detergent), Vinod Kumar Agarwal (GR Infraprojects) and Gaurav Anand (Anand Jewellers).

These are historical research leads only. The article is not treated as a current 2027 ranking or as RICHLIST's own valuation source. No publisher rank or wealth amount is copied into RICHLIST's candidate records. Each lead still requires identity confirmation, primary-source business/residence evidence and a defensible, individually attributable wealth assessment before any public profile or rank is considered. The GR Infraprojects name is explicitly flagged as a possible collision with the existing RICHLIST Vinod Kumar Agarwal profile associated with Agarwal Coal; do not merge them without identity resolution.

Source: [NDTV MPCG — Top 13 Richest Businessmen in Madhya Pradesh 2025 (article dated 2 October 2025)](https://mpcg.ndtv.in/madhya-pradesh-news/top-13-richest-businessmen-in-madhya-pradesh-2025-hurun-india-list-9384274).

## RICHLIST-owned data policy

- Do not embed, mirror or link to another publisher's rich-person ranking as a RICHLIST ranking.
- Maintain each person's identity, business/residence basis, age evidence, disclosed ownership, personal-asset facts and any RICHLIST estimate in the first-party dataset.
- Use official company reports, regulatory filings, government and court records, exchange disclosures, institutional biographies and other primary evidence to verify material facts. Secondary reporting can identify leads, but source availability is not fact verification.
- Publish a personal net-worth estimate only when RICHLIST can calculate a defensible, dated amount from attributable assets, liabilities or disclosed ownership. Do not substitute a company's market capitalisation, revenue, share price, an external rich-list number or a joint-family fortune for one person's net worth.
- Where attributable personal wealth cannot be measured, show **Not independently published** and leave the person unranked. An unranked candidate, business leader or family-linked estimate does not count toward the personal-rank target.
- Preserve publication date, valuation date, currency/unit, personal-versus-family scope, evidence links and review date separately.

## Person-level charts only

- The eight English/Hindi regional pages retain RICHLIST's person-level wealth snapshot bars and age filters.
- The four listed-company share-price charts (Tesla, Reliance Industries, Dilip Buildcon and DB Corp) were removed from all eight regional pages on 30 December 2026.
- Do not embed company share-price, market-capitalisation or company-performance charts as substitutes for the wealth of a rich person.
- A person's historical net-worth chart is allowed only after at least two comparable, source-backed RICHLIST valuations exist for that same person, currency, valuation scope and methodology. Do not invent daily series or copy a third-party history chart.

## Remaining work

- Continue primary-source research for the 11 missing World, 45 missing Madhya Pradesh and 47 missing Bhopal personal ranks. India already meets the target of 50.
- Verify candidates one by one. Confirm that the record is the correct person, that the regional basis is appropriate, and that any personal wealth figure is individually attributable and dated. Do not fill remaining slots with guesses or copy stale third-party values.
- Keep the public Top 100 pages and their current format unchanged while their verified source-backed coverage grows.
- Add a net-worth time series only when at least two comparable, source-backed RICHLIST valuations exist. Do not generate a synthetic daily series from a stale annual estimate.
- Never enable paid reports, subscription checkout or payment flags as part of this ranking work.
