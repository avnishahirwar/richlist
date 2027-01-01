# RICHLIST — English-only launch

**Language policy:** RICHLIST is published in English only. Hindi routes and translations are retired; legacy `/hi/...` URLs permanently redirect to their English canonical pages. Public directory tables, profile data, ranks, and source evidence remain unchanged.

Global wealth intelligence platform covering public profiles, wealth origins, companies, industries and research across the world, India, Madhya Pradesh and Bhopal. The source-backed dataset currently contains 167 published profile records. Published directory coverage is World 54/100, India 100/100, Madhya Pradesh 12/100 and Bhopal 6/100; these are overlapping directories, not 167 separate ranked individuals.

## Hosting and architecture
- Source of truth: this GitHub repository, `avnishahirwar/richlist`.
- Production host: Cloudflare Pages at https://richlist.pages.dev.
- Server-side API and membership/follow database: Cloudflare Pages Functions and a separate Cloudflare D1 database, binding `RICHDB`.
- Premium: one plan only, ₹28 INR/month through Razorpay Subscriptions. Checkout remains disabled. No payment is currently collected; do not activate payment or incur new service costs without explicit approval and complete legal/business disclosures.

## Authentication
RICHLIST includes a first-party email/password implementation in its own D1 database. It uses PBKDF2-HMAC-SHA-256 with 600,000 iterations and a random per-user salt; passwords are not stored in plaintext. Session tokens are hashed in storage and delivered in HttpOnly/Secure/SameSite cookies. Authentication attempts are rate-limited using one-way hashed keys.

**Production email authentication remains OFF.** A new RICHLIST user row is created only by a valid signed Razorpay `subscription.charged` webhook that includes a captured ₹28 INR payment on the configured monthly plan. Email OTP is for verifying/signing in to an existing paid account; Google and Supabase sign-in may link an existing paid account but cannot create one. The first-party D1 flow includes single-use 8-digit email OTP verification, optional password setup after a verified OTP, password sign-in and one-time password-recovery links. Passwords use PBKDF2-HMAC-SHA-256 (600,000 iterations with a random per-user salt); session tokens are stored as hashes and delivered in HttpOnly/Secure/SameSite cookies. OTP tokens are HMAC-protected and expire after 10 minutes; password-reset tokens are stored as SHA-256 hashes, expire after 30 minutes and revoke existing sessions after a successful reset.

Email delivery uses a RICHLIST-only SMTP sender configured through encrypted Cloudflare Pages secrets. It does not use or modify the shared Supabase SMTP configuration. The launch switches `EMAIL_OTP_ENABLED`, `LOCAL_EMAIL_AUTH_ENABLED` and `PASSWORD_RESET_ENABLED` remain OFF until a real mailbox delivery test, account-security checks and legal launch review have passed. The email-auth D1 migrations and `migrations/0011_subscription_first_accounts.sql` must be applied to the dedicated `RICHDB` database before the flow can be used. Migration 0011's pending-checkout table has been added to the production `richlist-memberships` D1 database; it stores pre-payment contact details separately from account rows.

Social OAuth providers are read from the connected Supabase Auth settings and only genuinely enabled providers become active buttons. Each provider needs its own developer application and credentials. The connected Supabase project is shared with other existing websites, so its global Auth settings have not been changed.

Google sign-in uses the first-party Google Identity Services flow and still requires an owner-controlled, verified custom domain and OAuth Web Client ID before production use. SMS sign-in is not enabled because third-party SMS can be chargeable. See [AUTH_SETUP.md](./AUTH_SETUP.md).

## Premium research tools
Premium dossier, company-ownership, downloadable-report and private-watchlist code and data are merged to `main` and deployed to Cloudflare Pages. They remain gated behind server-side entitlement and release flags; they are not enabled for customers. The current datasets contain 17 individual dossiers covering 17 of 167 published profiles and 18 company records. The production D1 database has the required membership, session, follow, password and watchlist tables. Live checks on 30 December 2026 found zero registered users, subscriptions, watchlists and watchlist items. Do not enable Premium flags until account security, business disclosures, lawful data permissions and legal review are complete.

## One paid membership
- Single plan only: ₹28 INR/month.
- Razorpay recurring subscription, cancellation requested at the end of the paid cycle.
- New account rows are created only after the signed `subscription.charged` webhook verifies a captured payment of exactly 2800 paise (₹28) in INR for the configured monthly plan. Authentication endpoints cannot create unpaid accounts.
- Access requires a server-verified Razorpay webhook and active, unexpired subscription.
- Checkout remains OFF. The displayed ₹28/month is a planned customer price only; no subscription is currently available. Account records are created only after a signed Razorpay webhook confirms a captured ₹28 subscription charge. Legal/business disclosures and payment configuration have not been completed.
- Owner setup and the mandatory Preview isolation / test checklist are documented in [PAYMENT_LAUNCH.md](./PAYMENT_LAUNCH.md).

## Regional rankings and free comparison
- Separate World, India, Madhya Pradesh and Bhopal directory pages are source-linked and include a gender filter.
- Each reviewed person has an individual profile in English and Hindi. All four English and four Hindi regional tables show source-based age, an age-range filter and age sorting. Age is shown only where the public date of birth or a dated age disclosure is supported by evidence; conflicting dates are withheld. As of 30 December 2026, 127 of 167 published profiles have either a verified date of birth or a dated reported-age disclosure; the remaining 40 are undisclosed.
- Free comparison creates a downloadable HTML report card locally in the visitor's browser, with a print-to-PDF option. The comparison ignores a joint family estimate when individual ownership is not disclosed; the same family wealth must never be double-counted.
- The list target is 100 per directory. Current published coverage is World 54/100, India 100/100, Madhya Pradesh 12/100 and Bhopal 6/100. Individually attributable personal-wealth ranks are narrower: World 41, India 60, Madhya Pradesh 8 and Bhopal 3. Show these two coverage measures separately; never invent profiles, valuations or rank positions to fill gaps.
- The active production intelligence release was synchronized from GitHub `main` commit `538272d181e213c18ead6fa18a469a656c0b4abc` and activated at 14:31 IST on 30 December 2026. Its manifest records 167 people, 18 companies, 195 countries, 3 additional areas, 17 dossiers, 505 records, 825 sources, 1,247 source links, 27 ownership relationships and 254 valuation records. It includes the four licensed India portraits, Kiran Mazumdar-Shaw's 2026 KGI honorary doctorate, Joy Alukkas's dated ₹100 crore Group philanthropy announcement, reported public YouTube/LinkedIn references, and Mangal Prabhat Lodha's official-website-linked YouTube channel. The previous immutable release remains available as superseded history.
- GitHub Actions validates the intelligence datasets and safely skips production import when the private sync configuration is absent. Automatic sync still requires the repository secret `CLOUDFLARE_API_TOKEN` and variables `CLOUDFLARE_ACCOUNT_ID` and `RICHLIST_INTELLIGENCE_DATABASE_ID`. The current production D1 release has been manually synchronized and verified against `main`; configure those repository settings for future push-triggered imports. Never commit credentials to the repository.
- Premium technical analysis remains unavailable until entitlement, lawful market-data licensing and release checks pass. The SEC issuer filing feed currently has no imported filings and is awaiting the configured contact identifier; it is not a live share-price or personal-wealth feed.

## Follow / share
- Signed-in free users can follow/unfollow public profiles.
- Follower counts are public; each account's own followed list is private.
- Sharing uses the device share sheet or a copy-link fallback.

## Profile editorial standard
Profiles include role, organisation, gender, DOB where reliably sourced, country, public family details, religion only when explicitly confirmed, education/institution, public business address, achievements, social URLs, dated estimates and sources. Do not infer personal traits, publish private home addresses or details of minors. Do not label a social account platform-verified without a checked badge, evidence URL and review date.

Portraits require a suitable licence or documented permission. Record credit, licence and source in the data file.

## Personal asset lifecycle

- Record publicly documented private jets, business aircraft, helicopters, yachts, cruise ships and other vessels in the person's `personal_assets` array. Include the manufacturer, model, public name where available, the ownership/use relationship, the responsible owner or company, acquisition date where disclosed, and source evidence.
- Asset images require a reusable licence or documented permission, attribution, source URL and licence URL. A representative model photograph must be labelled as representative, not presented as the exact person's airframe or vessel.
- Only evidence-validated `active` records appear in the current fleet. `reported` active records are displayed separately. When a reviewed record changes to `sold`, `transferred`, `destroyed`, `written_off` or `scrapped`, the current-fleet selector drops it and the profile keeps it in the former-assets history with its event date, details and sources.
- A new purchase is a new asset record with its own stable `asset_id`; do not overwrite the previously owned aircraft or vessel. Do not infer ownership from travel use, chartering, company affiliation or a representative photograph.
- Lifecycle changes are reflected automatically from the source-reviewed data state. They are not a guaranteed real-time aircraft/vessel tracking or event-monitoring feed; every change needs reliable public evidence and editorial review.

## Personal asset research coverage — 28 December 2026

- Added source-reviewed aircraft and vessel records for Jeff Bezos, Sergey Brin, Larry Page, Lakshmi Mittal, Ken Griffin, Eric Schmidt and Larry Ellison.
- The new records include three aircraft models plus a support vessel and a former jet for Bezos; two distinct Dragonfly yachts for Sergey Brin; Larry Page's former Senses yacht; Lakshmi Mittal's current ALAIYA and former AMEVI/AALTO (now BATELLO); Ken Griffin's DEFY; Eric Schmidt's WHISPER (listed for sale in August 2026, but no completed sale confirmed in the sources reviewed); and Larry Ellison's reported MUSASHI association.
- Ownership, beneficial ownership, trust/company registration and use-only relationships remain distinct. Claims lacking public proof of legal title are labelled `reported`, not `verified`.
- Historical events preserve the source precision: year-only sale dates remain `YYYY`, month precision remains `YYYY-MM`, and full dates are used only when reported. Reported former assets now appear in the historical section too.
- ABEONA has a specific vessel photograph from Wikimedia Commons under CC BY-SA 4.0 with attribution. The G650ER and PC-24 cards use licensed representative model photographs; their captions explicitly state that the images are not Bezos's individual aircraft. No other image was added where reuse rights could not be confirmed.
- Aircraft registration identifiers, live vessel/aircraft locations and security-sensitive movement information are not published.
- Sources include YachtBuyer, Lürssen, Feadship, Port Nikau Marine, Forbes, Business Insider, Fox Business, SuperYacht Times, Wikimedia Commons and specialist vessel databases. Each record stores its supporting links and review date.

## SEO and source handling
The current 2026 directories show 54 source-reviewed Global Top 100 entries, 100 India Top 100 entries, 12 Madhya Pradesh regional entries and 6 Bhopal entries. Individual personal-wealth ranks remain narrower at 41, 60, 8 and 3 respectively. National, state and city rankings remain separate. Wealth estimates retain their own publisher valuation dates; the site is not a synchronized live quote feed. All net-worth numbers are third-party estimates, not verified personal financial statements.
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


## One-person-per-region rich lists — 30 December 2026

- The English-only `/locations` pages list India's 28 states only (union territories are excluded). Each state card displays at most one person, with a status that distinguishes a source-reported leader, origin-only connection, candidate, or not-yet-verified state.
- The bilingual `/madhya-pradesh-districts` pages list all 55 MP districts. Each district card displays at most one person; no separate person profile page is linked from these regional cards.
- Current MP district entries: Indore — Vinod Kumar Agarwal (Hurun 2026 MP #1); Bhopal — Dilip Suryavanshi (reported top listed businessman in Bhopal); Dhar — Dinesh Patidar is shown only as a business-location candidate tied to a Pithampur/Shakti Pumps facility, not as a verified district-wide #1. The other 52 districts remain not independently verified.
- State page counts: 10 source-reported state leaders, 3 origin-only references, 2 candidates, and 13 states still pending. A person whose birthplace or company location is linked to a state is not automatically a richest resident.
- Machine-readable records and source links: `data/regional-richest.json`. Source dates and geography basis are shown beside the single person entry. Missing evidence is displayed explicitly instead of filling a slot with a guess.
- The separate `data/location-profiles.json` and existing city/district business-profile pages remain available as research records; they are not bulk-listed from the one-person-per-region directories.
- Official geography coverage remains based on the National Portal of India and Madhya Pradesh district sources. No wealth inference is made from company turnover, valuation, campus size, or facility location alone.

## Regional wealth snapshot charts — 29 December 2026

The World, India, Madhya Pradesh and Bhopal ranking pages now include a source-dated market-style comparison chart. Values are displayed only where the profile dataset has a positive, comparable published estimate for that list. Joint Bansal family wealth is displayed once; unpublished personal valuations remain blank and are not charted as zero.

These charts are **not live market quotes or an intraday personal-net-worth feed**. The current dataset does not contain multi-date comparable net-worth history, so no synthetic line chart or interpolated historical series is shown. A true live feed requires permitted source access, public-display rights, a documented update cadence and auditable timestamped snapshots. No paid data service or new running cost was introduced.

Current published directory coverage remains World 54/100, India 100/100, Madhya Pradesh 12/100 and Bhopal 6/100. Individual personal-wealth ranks remain World 41, India 60, Madhya Pradesh 8 and Bhopal 3. These are evidence-backed profiles, not filler slots. Local MP/Bhopal research must be expanded from individually source-verified candidates before those directories can responsibly claim 100 individually ranked people.


## Forbes Real-Time wealth snapshot — 29 December 2026

- Added a separately preserved `global_realtime_snapshot` object to the 20 mapped profiles in Forbes Real-Time's top 20, last updated at 06:30 EST (17:00 IST) on 29 December 2026.
- The snapshot stores source, rank, USD billion estimate, date/time and daily movement against the previous trading-day close. It does not overwrite the India annual estimate or older global estimate history.
- The World ranking comparison chart prefers these timestamped values for the covered top 20. The other displayed profile rows retain their own individual estimate dates; they must not be described as simultaneously refreshed.
- This is a source-attributed third-party snapshot, not a licensed streaming API or RICHLIST's own intraday feed. Further live updates require permitted source access and auditable scheduled snapshots.


## Free feeds, embeds and Premium bulk exports

- Public RSS 2.0 feeds: /feed.xml?list=world, india, madhya-pradesh, bhopal or all.
- Free responsive iframe builder: /embed.html.
- Public English and Hindi ranking pages offer Share/Copy, print-friendly output, RSS and embed shortcuts.
- Premium bulk export endpoint: /api/premium/exports supports CSV, Excel-compatible SpreadsheetML .xls and JSON for profiles, dossiers, ownership and the full multi-sheet research package. Each request uses the active-membership entitlement check and PREMIUM_REPORTS_LIVE.
- Print-ready complete report opens the browser print dialog for PDF saving; it is not a server-generated binary PDF.
- Important limitation: data/billionaires.json remains a public static asset used by directory filtering. Premium gates the export API, but does not make that existing public source file private. See docs/FEEDS-EMBEDS-AND-PREMIUM-EXPORTS.md.


## Madhya Pradesh district business-location research records — 30 December 2026

- `data/location-profiles.json` retains 16 public business-location associations across Bhopal, Indore, Dhar and Dewas. These historical/source records are not bulk-listed in the consolidated one-person-per-district directory.
- The records are based on company registered/corporate offices or operating/manufacturing facilities. They are not proof of personal residence, beneficial ownership of a facility or district-level net worth.
- A profile may appear in more than one district where separate location evidence exists; the associations overlap and are not additive.
- The consolidated directory currently selects only Bhopal and Indore as source-reported local rich-list leaders, and shows Dinesh Patidar as a Dhar business-location candidate only. The remaining 52 districts are not independently verified for a single richest person.
- Existing individual district-business pages remain available as separate research references, but the consolidated district directory does not link to multiple individual profiles.
- No portrait licence or image attribution policy was broadened as part of this update.


## Dewas district research lead — 30 December 2026

- Added a bilingual Dewas business-profile directory for Suresh Singh Bhadoria, Founder Chairman of Amaltas Educational Welfare Society / Amaltas Group.
- The institutional association is supported by Amaltas University's founder-chairman page, its public campus information placing the institution at Village Bangar, Dewas–Ujjain Highway, and the UGC's university-address disclosure.
- The record is explicitly unranked. No independently attributable personal net-worth estimate was identified; company/institution scale is not treated as personal wealth.
- No portrait was imported because a reusable portrait licence or documented permission was not established.
- Dewas is a fourth district with source-reviewed business-profile references; 51 districts remain research pending.
