# RICHLIST

Global wealth intelligence platform covering public profiles, wealth origins, companies, industries and research across the world, India, Madhya Pradesh and Bhopal. The reviewed dataset currently contains 27 published profiles.

## Hosting and architecture
- Source of truth: this GitHub repository, `avnishahirwar/richlist`.
- Production host: Cloudflare Pages at https://richlist.pages.dev.
- Server-side API and membership/follow database: Cloudflare Pages Functions and a separate Cloudflare D1 database, binding `RICHDB`.
- Premium: one plan only, ₹999 INR/month through Razorpay Subscriptions. Checkout remains disabled until provider credentials, a plan, real Premium content and legal disclosures are ready.

## Authentication
RICHLIST includes a first-party email/password implementation in its own D1 database. It uses PBKDF2-HMAC-SHA-256 with 600,000 iterations and a random per-user salt; passwords are not stored in plaintext. Session tokens are hashed in storage and delivered in HttpOnly/Secure/SameSite cookies. Authentication attempts are rate-limited using one-way hashed keys.

**The production switch `LOCAL_EMAIL_AUTH_ENABLED` is currently OFF.** Do not enable it until the Privacy Policy, legal operating entity, public support contact, grievance contact and account deletion/request process are complete and reviewed. When enabled, the email address is only a login ID: no verification email or password-reset email is sent, and password recovery is unavailable in this mode. The account UI discloses those limitations.

Social OAuth providers are read from the connected Supabase Auth settings and only genuinely enabled providers become active buttons. Each provider needs its own developer application and credentials. The connected Supabase project is shared with other existing websites, so its global Auth settings have not been changed. The organisation's Free plan already has two active projects; creating another dedicated Supabase project would exceed the current two-active-project free limit unless an existing project is paused or the account plan changes.

Supabase email OTP/magic links require a verified custom SMTP sender. SMS sign-in is not enabled because third-party SMS can be chargeable. See [AUTH_SETUP.md](./AUTH_SETUP.md).

## Premium research tools
The source-linked Billionaire Comparison Lab (2–4 profiles), extended research dossiers, company ownership intelligence, downloadable research reports and private personal watchlists have been implemented in a feature branch behind separate server-side Premium entitlement and release-flag checks. They are not yet released to customers. Apply and verify the additive D1 watchlist migration, pass CI, deploy and test each module before enabling its flag.

## One paid membership
- Single plan only: ₹999 INR/month.
- Razorpay recurring subscription, cancellation requested at the end of the paid cycle.
- Access requires a server-verified Razorpay webhook and active, unexpired subscription.
- Checkout remains OFF until Razorpay plan/API/webhook credentials, real Premium modules and legal/business disclosures are complete.

## Regional rankings and free comparison
- Separate World, India, Madhya Pradesh and Bhopal directory pages are source-linked and include a gender filter.
- Each reviewed person has an individual profile in English and Hindi. All four English and four Hindi regional tables show source-based age, an age-range filter and age sorting. Age is shown only where the public date of birth or a dated age disclosure is supported by evidence; conflicting dates are withheld. As of 27 December 2026, 16 of 27 published profiles have either a reliable date of birth or a dated age disclosure; the other 11 are undisclosed.
- Free comparison creates a downloadable HTML report card locally in the visitor's browser, with a print-to-PDF option. The comparison ignores a joint family estimate when individual ownership is not disclosed; the same family wealth must never be double-counted.
- The list target is 100 per directory. Show actual reviewed coverage clearly and do not invent profiles or rank positions to fill gaps.
- Premium technical analysis remains unavailable until entitlement, lawful market-data licensing and release checks pass.

## Follow / share
- Signed-in free users can follow/unfollow public profiles.
- Follower counts are public; each account's own followed list is private.
- Sharing uses the device share sheet or a copy-link fallback.

## Profile editorial standard
Profiles include role, organisation, gender, DOB where reliably sourced, country, public family details, religion only when explicitly confirmed, education/institution, public business address, achievements, social URLs, dated estimates and sources. Do not infer personal traits, publish private home addresses or details of minors. Do not label a social account platform-verified without a checked badge, evidence URL and review date.

Portraits require a suitable licence or documented permission. Record credit, licence and source in the data file.

## SEO and source handling
The current 2026 directories show five source-reviewed Global Top 100 entries, twelve India Top 100 entries, ten Madhya Pradesh regional entries and five Bhopal entries. These are current coverage counts, not a claim that all 100 places in each directory have been researched. National, state and city rankings remain separate. The global wealth snapshot is dated 27 December 2026 at 05:20 EST; Indian estimates carry their own 11 September 2026 valuation date; Madhya Pradesh regional estimates carry 24 September 2026. Figures with different valuation dates must not be compared as a real-time synchronized dataset. All net-worth numbers are third-party estimates, not verified personal financial statements.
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
