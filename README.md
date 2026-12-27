# RICHLIST

Global billionaire intelligence platform covering public profiles, wealth origins, companies, industries and research across India and the world.

## Hosting and architecture
- Source of truth: this GitHub repository, `avnishahirwar/richlist`.
- Production hostname: `https://richlist.pages.dev` on Cloudflare Pages.
- Membership and follow database: Cloudflare D1, binding `RICHDB`.
- Server-side API: Cloudflare Pages Functions under `functions/api/`.
- Authentication: Supabase Auth (email/password, passwordless email when custom SMTP is configured, and free-baseline social OAuth providers enabled by the owner).
- Payments: Razorpay Subscriptions. Card/UPI mandate credentials are not stored by RICHLIST.

GitHub Pages deployment is disabled. This is a free-tier-friendly web application with server-side functions and paid membership, so Cloudflare Pages is the production host.

## Authentication
Supabase project ref: `gtuycqunlihegsbvvsol`.

Set Supabase URL Configuration:
- Site URL: `https://richlist.pages.dev`
- Additional Redirect URL: `https://richlist.pages.dev/account.html`

For each social provider's developer console, set this OAuth callback:
`https://gtuycqunlihegsbvvsol.supabase.co/auth/v1/callback`

The UI reads the actual enabled provider list from Supabase. Free-baseline provider options include Google, GitHub, Discord, Facebook, Microsoft (Azure), LinkedIn (OIDC), GitLab, Bitbucket, Slack (OIDC), Spotify, Notion, Zoom, Twitch, Figma, Kakao, Keycloak and WorkOS. The owner must register each OAuth application, configure its redirect URI and enter that provider's client ID and secret only in Supabase Authentication settings. The inactive options remain visibly disabled until Supabase confirms that they are enabled.

Apple sign-in is intentionally excluded from the no-cost baseline because Apple Developer Program membership currently costs US$99/year. X sign-in is optional and should be enabled only after checking the X Developer Console's current access rules and any API usage charges.

Public email signup and magic links require a custom SMTP sender. Supabase's default SMTP is for testing and only delivers to pre-authorised project team addresses. A possible no-monthly-fee SMTP option is Brevo Free, currently advertised at 300 sends/day; verify your sending domain and sender account first. Once SMTP is fully configured and end-to-end tested, set Cloudflare Pages variable `PUBLIC_EMAIL_AUTH_ENABLED=true`. Keep it unset before then. SMS authentication is not enabled because third-party SMS can have per-message costs.

For the step-by-step process, see [AUTH_SETUP.md](./AUTH_SETUP.md).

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

Portrait images require a suitable licence or documented permission. Record credit, licence and source in the data file. Do not use unlicensed editorial photography.

## SEO and profile routes
The homepage directory links to stable individual profile URLs such as `/gautam-adani.html`, `/mukesh-ambani.html` and `/savitri-jindal.html`. These routes include person-specific title, description, canonical URL, Open Graph/Twitter image metadata, and JSON-LD Person structured data. Only source-reviewed published profiles are included in the XML sitemap.

## Research source handling
Public wealth rankings are research leads, not a licence to copy a publisher's compiled list or articles. RICHLIST independently verifies public business facts and estimates, records valuation dates and wealth scope, and avoids replicating third-party list design or proprietary editorial copy. A historical October 2025 wealth-list source was used as a limited cross-check; no source's full compilation, photos, layout or promotional material is reproduced. A family-linked wealth estimate is never described as the personal liquid wealth of one family member. Source references are factual attribution, not sponsorship, endorsement or promotion.

## AdSense strategy
- Keep original, useful public profiles, company explainers, methodology and wealth stories accessible without membership.
- Add AdSense only to public editorial pages after approval, publisher ID/ad-unit configuration, consent requirements and content quality are complete.
- Do not show ads on sign-in, checkout, account or subscriber workspace pages.
- Do not publish large volumes of thin or copied profile pages. Approval and revenue are not guaranteed.

## Secrets and free-tier guardrails
- Store OAuth and payment secrets in their provider dashboards or Cloudflare Pages secrets only.
- Never place secrets, customer payment credentials or private session tokens in GitHub code or Notion.
- Keep Cloudflare Pages/Workers/D1 within the current free limits. Do not enable paid upgrades without explicit approval. Razorpay transaction fees may apply.

## Validation
Run `npm run check` to validate JavaScript syntax, local asset links, JSON, photo attribution and sitemap.
