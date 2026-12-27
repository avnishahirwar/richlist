# RICHLIST

Global billionaire intelligence platform covering public profiles, wealth origins, companies, industries and research across India and the world. The public directory currently contains eight source-reviewed profiles: five global and three India-focused.

## Hosting and architecture
- Source of truth: this GitHub repository, `avnishahirwar/richlist`.
- Production host: Cloudflare Pages at https://richlist.pages.dev.
- Server-side API and membership/follow database: Cloudflare Pages Functions and a separate Cloudflare D1 database, binding `RICHDB`.
- Premium: one plan only, ₹999 INR/month through Razorpay Subscriptions. Checkout remains disabled until provider credentials, a plan, finished Premium content and legal disclosures are ready.

## Premium research modules
- Extended dossiers and company ownership intelligence are stored as date-stamped, source-linked datasets in `data/dossiers.json` and `data/companies.json`.
- Dossiers separate net-worth estimates, company roles, beneficial ownership, voting power, trust-held positions and annual income. Missing data is explicitly marked rather than inferred.
- A source-linked Billionaire Comparison Lab remains behind server-side active-membership checks.
- Premium research report files are generated client-side from the authenticated research endpoint; the HTML report contains source links and a research-scope disclaimer. A member can print the HTML report to PDF in their browser.
- Personal watchlists are account-private and stored in the RICHLIST D1 database. The additive migration is `migrations/0004_personal_watchlists.sql`.
- Each module has its own release flag. All Premium release flags remain OFF until research validation, database migration, legal disclosures, verified registration and Razorpay test-mode checks are complete.

## Authentication
RICHLIST includes a first-party email/password implementation in its own D1 database. It uses PBKDF2-HMAC-SHA-256 with 600,000 iterations and a random per-user salt; passwords are not stored in plaintext. Session tokens are hashed in storage and delivered in HttpOnly/Secure/SameSite cookies. Authentication attempts are rate-limited using one-way hashed keys.

**The production switch `LOCAL_EMAIL_AUTH_ENABLED` is currently OFF.** The current local email/password flow does not send email verification or password-reset email. Do not enable public registration until a verified email sender, email verification, password recovery, operator identity, public support/grievance contacts and account deletion/request process are completed and reviewed. Social sign-in providers remain inactive until their provider application and callback configuration are tested. The connected Supabase Auth project is shared with other websites; do not change its global settings without confirming it is dedicated to RICHLIST.

## Razorpay and Premium billing
- One plan only: ₹999 INR/month.
- Existing server-side subscription logic requires a Razorpay monthly INR plan amount of ₹999, a verified webhook and a server-verified active subscription.
- Checkout remains OFF until Razorpay test mode, plan, keys, webhook, cancellation/refund policies, legal identity and support/grievance details are verified.
- Never place credentials in source control, Notion or chat. Set them only as Cloudflare Pages secrets.
- Razorpay payment processing is not cost-free; check the current merchant dashboard and fee schedule before activating it. No paid upgrade is authorised by this repository change.

## AdSense
Public research, company explainers, methodology and original wealth stories remain open to everyone. Add AdSense only after original content depth and site-wide policy review are sufficient, the proprietor has an AdSense publisher account, the site passes Google's review, and the publisher ID/ad-unit settings are supplied by the account owner. Do not show ads on account, sign-in, checkout or Premium workspace routes. No publisher ID, ad script, ad unit or approval is currently configured. Approval and earnings are not guaranteed.

## Editorial and ownership methodology
- Record a date and source for every ownership assertion.
- Distinguish beneficial ownership from registered shareholding, voting power, family trusts, promoter-group holdings and board/employment roles.
- Do not convert a trust-held stake into a named individual's direct personal equity.
- Do not infer private-company stakes, annual income or liquid wealth from a net-worth estimate.
- For group companies, do not generalise one issuer's shareholding pattern to the entire business group.
- Use public filings, company annual reports, official leadership pages and reputable records. Refresh when a later filing supersedes the cited disclosure.
- Portraits require a suitable licence or documented permission.

## Data protection and safety
- Store credentials only in Cloudflare secrets, never public files or Notion.
- Watchlists are private to the account owner. Ownership is checked server-side on every operation.
- Apply reasonable deletion, data access, correction and support procedures before account activation.
- The Digital Personal Data Protection Act and its Rules have phased commencement; legal review is required before registration, data collection and paid features are switched on.
- Keep Cloudflare Pages/Workers/D1 within the applicable free limits; do not enable paid upgrades without explicit approval.

## Validation
Run `npm run check` to validate JavaScript, password-crypto helpers, Premium comparison and watchlist validation, local references, JSON, image attribution and sitemap membership.
