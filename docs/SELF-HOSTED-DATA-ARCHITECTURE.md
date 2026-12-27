# RICHLIST first-party data architecture

Status: implementation branch feature/first-party-intelligence-store
Cost model: Cloudflare and GitHub free tiers only; no paid APIs, subscriptions or billing changes.

## Objective

RICHLIST serves reviewed research records from project-controlled storage. External publishers and official records remain evidence providers and citation destinations, not APIs required to render an already-imported record.

The canonical editorial datasets remain version-controlled in this repository. A dedicated Cloudflare D1 database named richlist-intelligence becomes the first-party query store. Pages Functions expose same-origin, read-only endpoints under /api/intelligence/. Existing static JSON and pre-rendered HTML remain available as crawlable fallback and disaster-recovery copies.

## Data path

1. Researchers verify facts against official company disclosures, regulators, public registries, filings and reputable journalism.
2. Editors update the JSON datasets under data/ with source URLs, dates, source scope and appropriate caveats.
3. scripts/test-intelligence-data.js validates country scope, record uniqueness, evidence links and normalised relationships.
4. scripts/sync-intelligence.js imports a content-hashed release into D1.
5. The importer writes a new release before changing the active-release pointer. The previous active release is retained.
6. Public pages can read the new dataset from the same RichList hostname. No browser call to a ranking publisher, regulator or data vendor is needed to display imported records.

## Stored entities

- 27 current person profiles and all original profile fields.
- Company records and disclosed business-model/source metadata.
- 195-country baseline; three additional geographies remain separately counted.
- Country-person and additional-area-person records, kept distinct from the billionaire profile list.
- Research dossiers, their original findings, caveats and sources.
- Evidence registry: source URL, publisher, title, type, published/accessed date, license and attribution.
- Person-company ownership relationships with filing date, reported position, basis and interpretation.
- Dated valuations and historical snapshots with amount, unit, currency, source and valuation scope.
- Stored Today Dashboard and SEC issuer/filing snapshots.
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
- Cloudflare Pages must bind the new database as INTELDB in production and preview environments, without changing existing RICHDB or Supabase configuration.
- Historical releases remain stored. No cleanup or destructive data migration is part of this change.
- Do not add credentials, API tokens or customer data to repository files, public JSON or Notion.

## Release boundary

This branch creates the additive schema, importer, tests and same-origin API. The website is not yet database-backed until a dedicated D1 database is provisioned, INTELDB is bound, a complete release has been imported and the production health endpoint is verified. Existing static pages continue to be the live fallback. This change does not activate accounts, payments, paid market feeds or automated scraping.
