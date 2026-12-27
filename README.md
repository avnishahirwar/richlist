# RICHLIST

Global billionaire intelligence platform covering public profiles, wealth origins, companies, industries and research across India and the world.

## Hosting and architecture
- Source of truth: this GitHub repository, `avnishahirwar/richlist`.
- Production hostname: `https://richlist.pages.dev` on Cloudflare Pages.
- Membership and follow database: Cloudflare D1, binding `RICHDB`.
- Server-side API: Cloudflare Pages Functions under `functions/api/`.
- Authentication: Supabase Auth (email/password, passwordless email when custom SMTP is configured, and social OAuth providers enabled by the owner).
- Payments: Razorpay Subscriptions. Card/UPI mandate credentials are not stored by RICHLIST.

GitHub Pages deployment is disabled. This is a free-tier-friendly web application with server-side functions and paid membership, so Cloudflare Pages is the production host.

## Authentication
Available providers are read from the Supabase project's enabled provider configuration. The UI shows only enabled providers as active buttons; the remaining supported options are marked as requiring setup. OAuth providers need their own developer application credentials and redirect configuration. Public email signup and magic links require a custom SMTP sender. Set the Cloudflare Pages variable `PUBLIC_EMAIL_AUTH_ENABLED=true` only after SMTP has been configured and tested. SMS authentication is not enabled because third-party SMS delivery may be chargeable.

## One paid membership
- Single plan only: ₹999 INR per month.
- Razorpay recurring subscription, cancellation requested at the end of the paid cycle.
- Access requires a server-verified Razorpay webhook and active, unexpired subscription.
- No other paid plan, annual plan or discount is added without the owner's explicit decision.
- Checkout remains disabled until at least one Supabase OAuth provider is configured, the Razorpay plan and secrets are configured, legal disclosures are complete, and real Premium modules are built and tested.

## Follow / share
- Users can follow and unfollow a public billionaire profile using a free RICHLIST account.
- Follower counts are public; the personal list of followed profiles is private to the signed-in user.
- Profile sharing uses the device share sheet where available, with a copy-link fallback.

## Profile editorial standard
Profiles include role, organisation, gender, date of birth, country, public business address, source of wealth, family details, education, achievements, public social links and sources. Gender, religion, DOB and family details must be supported by a reliable public source or self-disclosure. If no reliable information is available, show "Not publicly disclosed" rather than infer. Do not publish private home addresses, personal phone numbers or details of minors. Social profile verification requires evidence and a recent review date.

Only use portrait images with documented permission or a suitable licence. Record credit, licence and source in the data file. Do not use unlicensed editorial photography.

## Research source handling
Public wealth rankings are research leads, not a licence to copy a publisher's compiled list or articles. RICHLIST independently verifies public business facts and estimates, records valuation dates and wealth scope, and avoids replicating third-party list design or proprietary editorial copy. A historical October 2025 wealth-list source was used as a limited cross-check; no source's full compilation, photos, layout or promotional material is reproduced. A family-linked wealth estimate is never described as the personal liquid wealth of one family member. Source references are factual attribution, not sponsorship, endorsement or promotion.

## AdSense strategy
- Keep original, useful public profiles, company explainers, methodology and wealth stories accessible without membership.
- Add AdSense only to public editorial pages after approval, publisher ID/ad-unit configuration, consent requirements and content quality are complete.
- Do not show ads on sign-in, checkout, account or subscriber workspace pages.
- Do not publish large volumes of thin or copied profile pages. Approval and revenue are not guaranteed.

## Secrets and free-tier guardrails
- Store OAuth and payment secrets in Cloudflare Pages environment secrets only.
- Never place secrets, customer payment credentials or private session tokens in GitHub code or Notion.
- Keep Cloudflare Pages/Workers/D1 within the current free limits. Do not enable paid upgrades without explicit approval. Razorpay transaction fees may apply.

## Validation
Run `npm run check` to validate JavaScript syntax, local asset links, JSON and sitemap.
