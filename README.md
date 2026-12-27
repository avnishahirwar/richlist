# RICHLIST

Global billionaire intelligence platform covering people, wealth origins, companies, industries and research across India and the world.

## Current hosting architecture

- Source of truth: this GitHub repository, `avnishahirwar/richlist`.
- Live hosting target: Cloudflare Pages project `richlist` at `https://richlist.pages.dev`.
- Membership database: Cloudflare D1 database `richlist-memberships`, binding name `RICHDB`.
- Server-side endpoints: Cloudflare Pages Functions under `functions/api/`.
- Payments: Razorpay Subscriptions. No card or UPI credentials are stored by RICHLIST.
- Login: Google Identity Services; Google ID tokens are verified on the server.

GitHub Pages deployment is intentionally disabled because RICHLIST is planned as a paid membership service. Keep GitHub as source control; use Cloudflare Pages for production hosting.

## One subscription plan

- Product: RICHLIST Premium.
- Price: ₹999 INR per month.
- Billing: Razorpay recurring subscription, cancellation at the end of the paid cycle.
- No other paid plan is to be added without a new product decision.
- Access is granted only after the server verifies the Razorpay webhook and an active, unexpired subscription record.
- Client-side checkout callbacks do not grant access.

## Pre-launch checklist — payment deliberately disabled

The site is not permitted to accept payments until all of these are completed:

1. Add Cloudflare Pages environment variables/secrets:
   - `GOOGLE_CLIENT_ID` (public OAuth client ID)
   - `RAZORPAY_KEY_ID` (public checkout key ID)
   - `RAZORPAY_KEY_SECRET` (secret)
   - `RAZORPAY_PLAN_ID` (the verified monthly INR 999 plan)
   - `RAZORPAY_WEBHOOK_SECRET` (secret)
   - `MEMBERSHIP_LAUNCH_ENABLED=true` only at launch
   - `PREMIUM_FEATURES_LIVE=true` only after real Premium modules exist and have been tested
2. Create the Razorpay Plan as monthly, interval 1, INR 99900 paise. Verify the plan in test mode first.
3. Configure Razorpay webhook URL: `https://richlist.pages.dev/api/billing/webhook`.
4. Subscribe to subscription activation, charge, halt, cancellation, pause, resume and completion events.
5. Configure Google OAuth with authorized JavaScript origin `https://richlist.pages.dev`.
6. Replace every bracketed placeholder in Privacy, Terms and Refund/Cancellation pages; confirm operator identity, support and grievance contacts, statutory details and applicable consumer disclosures with qualified counsel.
7. Complete and test the actual Premium research modules. Never charge while the user receives only "building" placeholders.
8. Test authorisation, renewal, payment failure, webhook replay/out-of-order delivery, cancellation, expiry, logout and cross-account access using Razorpay Test Mode.

**Never paste Razorpay secrets, OAuth client secrets, passwords or API tokens into GitHub code or Notion.** Add them in Cloudflare Pages > Settings > Variables and Secrets. Keep launch flags off until the checklist is complete.

## AdSense strategy

- Keep original public profiles, rankings methodology, company explainers and wealth stories crawlable without a subscription.
- Place AdSense only on public editorial pages with substantial original publisher content, after AdSense approval and publisher ID/consent requirements are complete.
- Do not place ads on the sign-in, checkout, account or Premium workspace pages.
- The current directory data is empty by design. No billionaire or net-worth claims should be published without source review.
- AdSense approval or income is not guaranteed.

## Free-tier guardrails

Use Cloudflare Workers/Pages and D1 within their current free quotas. Monitor daily requests, D1 reads/writes and stored data. Do not enable paid upgrades or paid services without the owner explicitly changing the zero-monthly-cost constraint. Razorpay transaction fees may still apply.

## Main directories

- `functions/_lib/` — security/session/payment helpers
- `functions/api/` — server-side API endpoints
- `migrations/` — D1 schema
- `data/` — source-reviewed public research records
- `assets/` — front-end assets
