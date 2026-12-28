# RICHLIST

Global wealth intelligence platform covering public profiles, wealth origins, companies, industries and research across the world, India, Madhya Pradesh and Bhopal. The reviewed dataset currently contains 63 published profiles.

## Hosting and architecture
- Source of truth: this GitHub repository, `avnishahirwar/richlist`.
- Production host: Cloudflare Pages at https://richlist.pages.dev.
- Server-side API and membership/follow database: Cloudflare Pages Functions and a separate Cloudflare D1 database, binding `RICHDB`.
- Premium: one plan only, ₹999 INR/month through Razorpay Subscriptions. Checkout remains disabled. No payment is currently collected; do not activate payment or incur new service costs without explicit approval and complete legal/business disclosures.

## Authentication
RICHLIST includes a first-party email/password implementation in its own D1 database. It uses PBKDF2-HMAC-SHA-256 with 600,000 iterations and a random per-user salt; passwords are not stored in plaintext. Session tokens are hashed in storage and delivered in HttpOnly/Secure/SameSite cookies. Authentication attempts are rate-limited using one-way hashed keys.

**The production switch `LOCAL_EMAIL_AUTH_ENABLED` is currently OFF.** Do not enable it until the Privacy Policy, legal operating entity, public support contact, grievance contact and account deletion/request process are complete and reviewed. When enabled, the email address is only a login ID: no verification email or password-reset email is sent, and password recovery is unavailable in this mode. The account UI discloses those limitations.

Social OAuth providers are read from the connected Supabase Auth settings and only genuinely enabled providers become active buttons. Each provider needs its own developer application and credentials. The connected Supabase project is shared with other existing websites, so its global Auth settings have not been changed. The organisation's Free plan already has two active projects; creating another dedicated Supabase project would exceed the current two-active-project free limit unless an existing project is paused or the account plan changes.

Supabase email OTP/magic links require a verified custom SMTP sender. SMS sign-in is not enabled because third-party SMS can be chargeable. See [AUTH_SETUP.md](./AUTH_SETUP.md).

## Premium research tools
Premium dossier, company-ownership, downloadable-report and private-watchlist code and data are merged to `main` and deployed to Cloudflare Pages. They remain gated behind server-side entitlement and release flags; they are not enabled for customers. The current datasets contain 17 individual dossiers covering 17 of 63 published profiles and 18 company records. The D1 database has the required membership, session, follow, password and watchlist tables; the watchlist schema is present in production. Current user, subscription, follow and watchlist counts are all zero. Do not enable Premium flags until account security, business disclosures, lawful data permissions and legal review are complete.

## One paid membership
- Single plan only: ₹999 INR/month.
- Razorpay recurring subscription, cancellation requested at the end of the paid cycle.
- Access requires a server-verified Razorpay webhook and active, unexpired subscription.
- Checkout remains OFF. The displayed ₹999/month is a planned customer price only; no subscription is currently available. Legal/business disclosures and payment configuration have not been completed.

## Regional rankings and free comparison
- Separate World, India, Madhya Pradesh and Bhopal directory pages are source-linked and include a gender filter.
- Each reviewed person has an individual profile in English and Hindi. All four English and four Hindi regional tables show source-based age, an age-range filter and age sorting. Age is shown only where the public date of birth or a dated age disclosure is supported by evidence; conflicting dates are withheld. As of 28 December 2026, 24 of 63 published profiles have either a reliable date of birth or a dated age disclosure; the remaining 39 are undisclosed.
- Free comparison creates a downloadable HTML report card locally in the visitor's browser, with a print-to-PDF option. The comparison ignores a joint family estimate when individual ownership is not disclosed; the same family wealth must never be double-counted.
- The list target is 100 per directory. Current published coverage is World 34/100, India 24/100, Madhya Pradesh 12/100 and Bhopal 6/100. Show actual reviewed coverage clearly and do not invent profiles, valuations or rank positions to fill gaps.
- The active production intelligence release was verified on 28 December 2026 with 63 published people, 18 companies, 195 countries, 17 dossiers, 224 sources, 455 source links, 27 ownership relationships and 158 valuation records. The previous release is retained as superseded history.
- The GitHub Actions automatic intelligence-sync workflow also requires repository Actions configuration: secret `CLOUDFLARE_API_TOKEN` and variables `CLOUDFLARE_ACCOUNT_ID` and `RICHLIST_INTELLIGENCE_DATABASE_ID`. The current active release was synchronized and verified directly; future automatic syncs will fail until these are configured.
- Premium technical analysis remains unavailable until entitlement, lawful market-data licensing and release checks pass. The SEC issuer filing feed currently has no imported filings and is awaiting the configured contact identifier; it is not a live share-price or personal-wealth feed.

## Follow / share
- Signed-in free users can follow/unfollow public profiles.
- Follower counts are public; each account's own followed list is private.
- Sharing uses the device share sheet or a copy-link fallback.

## Profile editorial standard
Profiles include role, organisation, gender, DOB where reliably sourced, country, public family details, religion only when explicitly confirmed, education/institution, public business address, achievements, social URLs, dated estimates and sources. Do not infer personal traits, publish private home addresses or details of minors. Do not label a social account platform-verified without a checked badge, evidence URL and review date.

Portraits require a suitable licence or documented permission. Record credit, licence and source in the data file.

## Verified person profile claims

- Individual person profiles expose a “Claim this profile” action. Family/joint-wealth group records are not claimable in this first version.
- A claimant must sign in, choose self or authorised-representative status, and publish a one-time 14-day verification code on an official public URL they control. RICHLIST stores only the code hash; an authorised reviewer manually checks the exact URL and code before approval.
- One active verified manager is permitted per person profile. The public badge distinguishes “Verified Person” from “Verified Representative” and confirms identity/authority only, not wealth, rank or ownership.
- A verified manager can propose sourced changes to public name, professional role, organisation, biography, education, achievements and official links. Submissions are private proposals. An admin forwards an approved proposal into the existing INTELDB editorial draft workflow; repository review and a successful intelligence sync are still required before public content changes.
- Net-worth estimates, rankings, wealth sources, company ownership, shareholdings, private contact details and sensitive personal fields cannot be edited through the claim interface. Portrait/image changes must continue through the existing asset-rights process.
- Apply `migrations/0010_profile_claims.sql` to the existing `RICHDB` database before enabling the workflow. The feature remains OFF unless the Cloudflare Pages variable `PROFILE_CLAIMS_ENABLED=true` is explicitly set after rollout checks. It also requires a working first-party sign-in provider and the `RICHLIST_ADMIN_EMAILS` allowlist. Neither login configuration nor the migration is changed automatically by this code branch. Do not collect identity-document uploads or add paid verification services.
- The append-only `profile_claim_audit` table records claim submissions, verification/rejection/revocation decisions, edit proposals and editorial forwarding/rejection. These events are visible in the private admin audit feed; claimant codes are stored only as hashes and are never written to the audit log.

## SEO and source handling
The current 2026 directories show 34 source-reviewed Global Top 100 entries, 24 India Top 100 entries, 12 Madhya Pradesh regional entries and 6 Bhopal entries. These are current coverage counts, not a claim that all 100 places in each directory have been researched. National, state and city rankings remain separate. The global wealth snapshot is dated 27 December 2026 at 05:20 EST; Indian estimates carry their own 11 September 2026 valuation date; Madhya Pradesh regional estimates carry 24 September 2026. Figures with different valuation dates must not be compared as a real-time synchronized dataset. All net-worth numbers are third-party estimates, not verified personal financial statements.
Homepage cards and individual public profiles are pre-rendered in HTML for crawling. Each profile has a clean URL, canonical, social-preview metadata, Person JSON-LD and source citations. Only source-reviewed profiles belong in the sitemap. Wealth-list sources are factual research references only; do not reproduce third-party compiled rankings, articles, photos, layouts or promotional placements.

## AdSense strategy
Keep original public profiles, company explainers, methodology and wealth stories free to read. Add AdSense only after approval, publisher ID/ad-unit setup, consent requirements and enough original useful content. Do not show ads on account, checkout or Premium pages. Approval and revenue are not guaranteed.

## Secrets and free-tier guardrails
- Keep OAuth and Razorpay secrets in provider dashboards or Cloudflare Pages secrets only.
- Never commit secrets, private session tokens or customer payment credentials.
- Keep Cloudflare Pages/Workers/D1 within the applicable free limits; do not enable paid upgrades without explicit approval.
- Keep local email registration and paid checkout disabled until the legal launch gates are complete.

## Validation
Run `npm run check` to validate JavaScript, password-crypto helpers, local references, JSON, image attribution and sitemap membership.


## Today Dashboard — sourced daily snapshots

- The public dashboard reads `data/today-movers.json` alongside the profile directory. The file is a dated public snapshot, not a live brokerage feed.
- The World panel uses a published daily net-worth movers snapshot. The India, Madhya Pradesh and Bhopal panels use a different, explicitly labelled measure: estimated daily mark-to-market change in directly disclosed listed equity positions, calculated from disclosed share quantity multiplied by the change in the exchange close.
- Current Indian listed-position estimates use Dilip Buildcon's 24 December 2026 close (₹352.55; previous close ₹354.15) and director share quantities disclosed as at 31 March 2026. The holding quantity is assumed unchanged between disclosure and the price date. The estimated losses are approximately ₹8.82 crore for Dilip Suryavanshi and ₹5.69 crore for Devendra Jain. These figures are not total net worth, liquid cash, or a complete measure of personal wealth.
- The 2026 exchange holiday schedule lists 25 December as a market holiday; 26–27 December are the weekend. Therefore 24 December was the latest Indian trading session for this snapshot.
- Each panel carries its own valuation date and generic source links. Do not mix the World daily net-worth metric with the Indian listed-position metric. Do not infer gains or losses for anyone whose holdings and comparable price series are not disclosed.
- The snapshot is manually updated from lawful public sources. No paid market-data API or scheduled scraper is used. Any recurring update needs a genuinely free permitted source and explicit approval before scheduling.


## 195-country wealth directory data standard

The country directory at `/countries.html` and `/hi/countries.html` combines distinct evidence classes and keeps them visibly separate:

- The 2026 annual billionaire benchmark contributes 77 country records. Its USD estimates are dated 1 March 2026.
- Fourteen additional national rich-list records are dated 2025–2026 and use their own publisher methods and currencies. They are not relabelled as 2026 billionaire benchmark entries.
- The national-list countries currently included are Botswana, Burkina Faso, Cameroon, Ethiopia, Gabon, Kenya, Lithuania, Madagascar, Malawi, Namibia, Serbia, Slovenia, Sri Lanka and Uganda.
- 104 of the 195 baseline countries remain without enough country-specific evidence in the sources currently used. An empty entry is not evidence that a country has no wealthy people.
- Age is shown only where a source states it. Gender is shown only where the cited source explicitly describes the person or a joint listing; it is never inferred from a name.
- Net-worth amounts in USD are sortable against USD estimates only. EUR and other currency estimates are displayed in their source currency, not mixed into a cross-currency ranking without a dated exchange-rate methodology.
- Joint/family wealth and listed-shareholding values are labelled separately and must not be described as an individual's complete net worth.

All country-page source links use generic labels. Researchers must record the source URL, publication date, valuation date, wealth metric, country basis and any known limitations before adding a country entry.


## Background push alerts

RICHLIST uses the browser's standard Web Push API and the existing Cloudflare D1 database. Users explicitly enable **Background push alerts** per followed person; notification permission is requested by the browser. A root-scope `sw.js` receives push signals and resolves the signed-in user's private My Updates feed before displaying the person and item title.

The scheduler source is `workers/richlist-push-alerts.js`, with its free-first Cron and D1 binding configuration in `wrangler-richlist-push-alerts.jsonc`. It uses the existing `RICHDB` database and the existing first-party person-news endpoint; it does not add a paid news API or paid push provider. The private VAPID key must exist only as the Cloudflare Worker secret `VAPID_PRIVATE_JWK`. The public key and subject are non-secret configuration values.

Background push delivery is best-effort within the current Cloudflare Workers Free limits and the browser push provider's own availability. The current scheduler checks one followed profile per minute to respect the existing GDELT request spacing. This means a large following list is processed round-robin rather than every followed profile being refreshed instantly. A valid RICHLIST sign-in, HTTPS, browser notification permission and a supported browser are required. Push is opt-in and defaults OFF for every person.
