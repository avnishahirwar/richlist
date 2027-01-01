# RICHLIST editorial administration, asset rights and operational controls

Status: the editorial Admin UI and APIs, including the four-scope 50-profile coverage panel, are implemented in the RICHLIST production codebase. Interactive Admin access is still gated: no approved sign-in provider/session or private RICHLIST_ADMIN_EMAILS allowlist is currently configured. Do not describe the editor as interactively ready until those owner-controlled access prerequisites are completed and tested.

## Admin access and safe account handling

- The admin UI is `/admin.html`. All data endpoints use the existing RICHLIST session cookie and the existing `RICHDB` user/session tables.
- Access is granted only to email addresses in the private Cloudflare Pages variable `RICHLIST_ADMIN_EMAILS` (comma-separated, lower-case email addresses). Do not put this list in public source files or client JavaScript.
- Admin endpoints require a valid existing RICHLIST D1 session. At the 27 Dec 2026 rollout check, the connected Supabase project had no enabled Auth providers, email signup was disabled, and local email/password signup remained OFF. Consequently, an interactive admin session cannot yet be created through the currently enabled public login options. Do not claim the admin console is ready for interactive use until one approved sign-in provider is configured and a verified owner account/session exists. No user rows, password credentials, sessions, follows, subscriptions or watchlists are rewritten by this feature.
- The production account database was read-only checked before implementation: it contained zero user rows, zero password credential rows, zero active sessions, zero follows, zero subscriptions and zero watchlists at that check. There was therefore no existing account cohort to migrate in this snapshot. This is a dated baseline, not a permanent assumption.
- Local email/password auth must stay OFF until email verification, secure password recovery, account deletion, legal entity, support and grievance processes are implemented and reviewed. Do not enable it just to access the editor.
- Do not change shared Supabase Auth settings or Razorpay configuration. Checkout and Premium gates remain unchanged.

## Four-scope ranking target and evidence policy

- The editorial target is up to 50 source-reviewed profiles in each scope: Bhopal, Madhya Pradesh, India and World. The Admin Ranking coverage panel reports strict eligible counts, field-rank counts, excluded family/group entries, unranked candidate leads and remaining coverage.
- Strict ranking eligibility requires a positive integer rank for the exact scope, a dated net-worth estimate, at least one HTTPS source, an attributable individual wealth basis and no family/group/joint/combined wealth flag. These rules deliberately exclude source ranks that belong to a family wealth entity, a group estimate or an undated/unattributed amount.
- Snapshot checked on 1 January 2027 from the active first-party release: strict eligible counts were Bhopal 3/50, Madhya Pradesh 5/50, India 58/50 and World 37/50. Rank fields existed for 6 Bhopal, 12 Madhya Pradesh, 60 India and 41 World records before the stricter personal-wealth exclusions. These are a dated QA snapshot and must be recomputed from the active release before future reporting.
- Public ranking pages show only strictly eligible individual wealth records: at this snapshot, India 50 of a 50-entry target, World 37 of 50, Madhya Pradesh 5 of 50, and Bhopal 3 of 50. The regional pages retain a 50-entry capacity; the UI must not create placeholder people or invent local ranks merely to fill the remaining slots. Family/group source-list entries may appear as clearly labelled source entities on their dedicated page/benchmark but do not count as individually ranked personal fortunes in the Admin coverage.
- A 2026 Hurun India regional source report published 23 September 2026 identifies 11 MP wealth entities across Indore and Bhopal, comprising 12 named people because the Anil/Sunil Bansal entry is a joint family entity. The source-list positions are national list positions, not Bhopal/MP regional personal ranks. The Admin coverage panel retains this source benchmark separately from RICHLIST ranks, with publisher links and notes. Sources: [Dainik Jagran, 23 September 2026](https://www.jagran.com/madhya-pradesh/indore-vinod-agarwal-tops-mp-richest-in-hurun-list-2026-wealth-up-700-cr-40383093.html) and [NewsTak, 25 September 2026](https://www.newstak.in/madhya-pradesh/story/hurun-india-rich-list-2026-vinod-agarwal-richest-man-in-madhya-pradesh-indore-bhopal-bussinessmen-news-mpytgc-3287721-2026-09-25). Do not copy its family/group valuations into personal wealth fields.
- For web discovery, Google Search and open sources are candidate-discovery mechanisms only. Verify the identity and current geographic business/residence basis, dated personal wealth estimate, source scope and corroboration before assigning a RICHLIST personal rank. Company turnover, market capitalization, list-source national position, inheritance headlines or family wealth must not be presented as one person's personal net worth.
- India and World page capacities are a presentation cap, not a claim that all 50 eligible personal records are independently established. On 1 January 2027, the strict Admin counts were 58 India and 37 World; the public pages show at most 50 rows. The Admin count remains the authoritative gap tracker for strict personal-rank eligibility. India has 58 currently eligible individual records in the active dataset, of which the top 50 personal ranks are displayed.

## Record editing workflow

- Editors can browse the active first-party release for people, companies, countries and ownership relationships.
- Changes are stored in `intel_editor_drafts`; revisions are append-only in `intel_editor_revisions`. The published `intel_records` and ownership tables are not mutated by the editor.
- A draft must include a stable record key, a JSON object and a reason for change.
- Marking a draft `ready_for_export` creates a reviewed change package. It does not publish it.
- Export the bundle from the admin UI, apply it to the canonical JSON files under `data/` through a GitHub pull request, run all quality checks, merge the PR, then run the approved first-party data sync workflow.
- This protects the canonical GitHub datasets from silent divergence. The repository remains the canonical editorial source; the published D1 release is the read-optimised delivery copy.
- Old drafts, revisions and audit events are retained. No delete endpoint is provided.

## First-party public asset storage and rights

- R2 was not enabled on the Cloudflare account during the audit. It was deliberately not activated because doing so could introduce a storage/billing path.
- Public binary files use the repository-backed `assets/library/` directory. The admin form registers the exact path, SHA-256, MIME type, size, record association, source, creator, licence, attribution and permission evidence.
- Binary file changes must be committed through a reviewed GitHub change. The admin API stores rights metadata; it does not upload file bytes.
- Only verified/public-domain assets marked for redistribution may be registered. Restricted, unknown-rights, unlicensed, confidential or private files must not be committed to this public folder.
- Commercial-use permission is recorded separately. A licence allowing redistribution does not automatically imply commercial use.
- Before referencing a portrait in a public profile, verify the asset file is in the repository, its checksum matches, and its rights record is complete. Preserve attribution and licence URL.
- Public files in a public Git repository cannot be made private by a metadata flag. Do not use this library for private user documents or sensitive research.

## Data quality and source verification

- The deterministic quality audit checks duplicate people/company/country/dossier identities, duplicate within-company ownership rows, ownership percentages, required identities, URL syntax and image licence metadata.
- Pull requests that change source datasets run the deterministic audit and editor validation tests.
- A manual GitHub Actions run with source verification enabled checks source URL HTTP availability using bounded concurrency and timeouts.
- URL availability is not fact verification. A 403, 404 or timeout is a review signal; it does not prove that the underlying fact is false. Researchers must still review source authority, publication date, valuation date, scope, rights and corroboration.
- The automation never scrapes page content, copies articles, infers wealth, or invents missing values.

## API performance and usage telemetry

- A Pages middleware measures every `/api/*` response duration and records minute-bucketed aggregates by API route group, method and status code in `intel_api_metrics`.
- Metrics contain counts, total/max response time, method and status only. No IP addresses, email addresses, query strings or user agents are stored.
- Telemetry is dormant by default until the schema is applied and the owner opts in. When enabled, writes are best-effort and must not fail the underlying API request.
- Auth, admin, billing, follows, Premium and config API responses are marked `no-store`. First-party public intelligence reads retain their explicit short public cache policy.
- The admin monitoring panel shows request counts, average duration, maximum duration and route/status breakdowns for 24 hours, 72 hours or 7 days.
- Metrics are operational signals, not an SLA. Review D1 usage/limits and API status patterns before increasing collection detail or request volume.

## Schema and rollout

- Migration `0006_editor_assets_metrics.sql` is additive and creates draft, revision, asset, admin audit and aggregate API metrics tables.
- The migration is applied by the first-party intelligence sync workflow after it is updated to include migration 0006. Do not apply an alternate schema manually.
- Deployment order: merge after CI passes; run the first-party intelligence sync to apply migrations and refresh the active release; explicitly configure and verify one approved sign-in provider (currently none are enabled); establish the owner account/session through that provider; configure `RICHLIST_ADMIN_EMAILS` as a private Cloudflare Pages variable; test read-only admin access; then set `API_METRICS_ENABLED=true` only when the telemetry table is ready and D1 free-tier usage has been reviewed.
- No production database migration, admin allowlist configuration, authentication toggle, R2 activation, paid service or billing change is part of the feature-branch work.


## 1 January 2027 — Ranking coverage dashboard

- The private Admin UI includes a read-only Ranking Coverage panel with a 50-entry target for Bhopal, Madhya Pradesh, India and World.
- Counts are calculated from the active published first-party release and positive integer personal/geographic rank fields only. An unranked candidate, an award recipient, a business leader or a company turnover figure never counts toward a target.
- The panel lists current unranked research leads with their public location, HTTPS source count and whether a dated wealth estimate is present. These are research leads, not claims that the person is rich or eligible for a wealth ranking.
- Family/group-linked entries are separately counted and labelled. A shared family estimate is not presented as separate personal wealth.
- Profiles move through private editorial draft, source review, GitHub PR/CI and first-party data sync. The Admin panel does not publish directly.
- Interactive admin use remains gated on a verified owner sign-in session and the private RICHLIST_ADMIN_EMAILS allowlist. This UI change does not enable a sign-in provider, email OTP, password auth or any production access setting.
