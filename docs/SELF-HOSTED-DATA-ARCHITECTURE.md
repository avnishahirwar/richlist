# RICHLIST first-party data architecture

Status: merged to main and production deployed on 27 December 2026. The live production API and active D1 release have been HTTP-verified.
Cost model: project-controlled data and code on Cloudflare/GitHub free tiers; Cloudflare D1 remains a managed database service, not a self-operated physical server. No paid APIs, subscriptions or billing changes.

## Objective

RICHLIST serves reviewed research records from project-controlled storage. External publishers and official records remain evidence providers and citation destinations, not APIs required to render an already-imported record.

The canonical editorial datasets remain version-controlled in this repository. A dedicated Cloudflare D1 database named richlist-intelligence is the first-party query store. Pages Functions expose same-origin, read-only endpoints under /api/intelligence/. Existing static JSON and pre-rendered HTML remain available as crawlable fallback and disaster-recovery copies.

## Data path

1. Researchers verify facts against official company disclosures, regulators, public registries, filings and reputable journalism.
2. Editors update the JSON datasets under data/ with source URLs, dates, source scope and appropriate caveats.
3. scripts/test-intelligence-data.js validates country scope, record uniqueness, evidence links and normalised relationships.
4. scripts/sync-intelligence.js imports a content-hashed release into D1.
5. The importer writes a new release before changing the active-release pointer. The previous active release is retained.
6. Public pages can read the new dataset from the same RichList hostname. No browser call to a ranking publisher, regulator or data vendor is needed to display imported records.

## Stored entities

- 27 published billionaire profiles and all original profile fields, preserved in D1.
- Company records and disclosed business-model/source metadata.
- 195-country baseline; three additional geographies remain separately counted.
- Country-person and additional-area-person records, kept distinct from the billionaire profile list.
- Research dossiers, their original findings, caveats and sources.
- Evidence registry: source URL, publisher, title, type, published/accessed date, license and attribution.
- Person-company ownership relationships with filing date, reported position, basis and interpretation.
- Dated valuations and historical snapshots with amount, unit, currency, source and valuation scope.
- Stored Today Dashboard and SEC issuer/filing snapshots. The initial import currently has four issuer records and zero populated company filing records.
- Release manifests and import-event audit history.

Original editorial payload JSON is retained on each record. Additional indexed fields support search and filters without discarding unknown or future fields.

## First-party API

- GET /api/intelligence/health — database and active-release status.
- GET /api/intelligence/people and /people/:slug — people profiles.
- GET /api/intelligence/companies and /companies/:slug — company records.
- GET /api/intelligence/countries — 195-country directory and separately counted additional areas.
- GET /api/intelligence/areas — additional geographies.
- GET /api/intelligence/dossiers and /dossiers/:slug — research dossiers.
- GET /api/intelligence/sources — cited source registry.
- GET /api/intelligence/ownerships — documented company/person relationships.
- GET /api/intelligence/valuations — dated estimate history.
- GET /api/intelligence/today — stored Today Dashboard snapshot.
- GET /api/intelligence/sec-issuers and /sec-filings — stored issuer and filing snapshots.

The API is read-only. Dataset routes are allow-listed, query values are parameterised and responses come from the RichList hostname.

## Source independence, accuracy and rights

An evidence URL is provenance, not a rendering dependency. RICHLIST stores the evidence metadata and reviewed record values so the profile or directory continues to work if the original publisher is temporarily unavailable.

This does not authorise copying proprietary ranking databases, paywalled articles, market-data feeds or protected photographs. Store original analysis and factual fields with attribution, dates, scope, licence information and correction history. A new filing or source correction should be incorporated as a reviewed release rather than silently rewriting historical evidence.

Portrait URLs are retained with licence and credit metadata. Copy an image into first-party static assets only after its specific licence or permission allows redistribution. No automated image scraping or mirroring is introduced.

## Free-tier operation and security

- No paid service, paid data provider, paid Cloudflare plan or billing switch is enabled by this code.
- Dedicated D1 storage isolates research data from the existing richlist-memberships database.
- Import is manual via GitHub Actions. It requires private GitHub configuration: CLOUDFLARE_API_TOKEN secret, and CLOUDFLARE_ACCOUNT_ID plus RICHLIST_INTELLIGENCE_DATABASE_ID variables.
- Cloudflare Pages has the new database bound as INTELDB in production and preview environments. Existing RICHDB and Supabase configuration is preserved.
- Historical releases remain stored. No cleanup or destructive data migration is part of this change.
- Do not add credentials, API tokens or customer data to repository files, public JSON or Notion.

## Verified production release

- Dedicated D1 database: `richlist-intelligence`.
- Pages binding: `INTELDB` is present in production and preview. Existing membership/authentication D1 binding `RICHDB` remains separate and unchanged.
- Active release: `bootstrap-20261227-7bdf4f35816d`, imported from the reviewed repository snapshot on 27 December 2026.
- Verified stored totals: 363 records, 128 unique evidence/source URLs, 25 ownership relationships and 124 dated valuations. Breakdown: 27 people, 16 companies, 195 countries, 3 additional areas, 96 country-person entries, 3 additional-area-person entries, 17 dossiers, 4 SEC issuers, one Today snapshot and one SEC filings snapshot.
- GitHub PR [#25](https://github.com/avnishahirwar/richlist/pull/25) merged to `main` as `663dbec18f24ca748455f33214286d3e7012356c`. The `Validate RICHLIST` workflow passed.
- Cloudflare Pages production deployment [fff20e81.richlist.pages.dev](https://fff20e81.richlist.pages.dev) completed successfully. The primary hostname is [https://richlist.pages.dev/](https://richlist.pages.dev/).
- Live HTTP requests verified the active health endpoint and people, company, country, dossier, sources, ownership, valuation, Today and issuer API endpoints. The public homepage also returned successfully.
- A full visual/manual browser walkthrough of every page interaction has not been completed. The SEC filings snapshot currently has zero company filing records, so it is not a live filing feed.

## Operating boundaries

This first-party architecture removes external publishers as runtime dependencies for already imported data. External sources remain linked for evidence, attribution, fact-checking and corrections; they are not the site's database. This does not mean that proprietary ranking databases, paywalled articles, protected photographs or unlicensed feeds may be copied.

Portrait URLs remain external unless the relevant licence or written permission allows redistribution. First-party image storage can be added only after rights are checked and credits are preserved.

The import workflow is manual. Future workflow-driven refreshes require private GitHub configuration: secret `CLOUDFLARE_API_TOKEN` and variables `CLOUDFLARE_ACCOUNT_ID` and `RICHLIST_INTELLIGENCE_DATABASE_ID`. The first production bootstrap was executed directly through the authorised Cloudflare connection and verified in D1.

Existing static JSON, pre-rendered HTML, membership, authentication, subscriptions, payment settings and billing configuration remain unchanged. The static JSON is the recovery fallback if the database or Pages Function reaches a service limit. No automatic scraping, paid feed, payment activation, destructive migration or scheduled refresh is enabled.
