# RICHLIST — Free Authentication Setup

This guide covers RICHLIST's local email/password mode and optional Supabase social OAuth. Never put OAuth client secrets, SMTP passwords, Supabase secret/service-role keys, session tokens or Razorpay credentials in GitHub.

## Local RICHLIST email/password mode

A first-party account flow is implemented in Cloudflare Pages Functions and the dedicated RICHLIST D1 database. It uses PBKDF2-HMAC-SHA-256 (600,000 iterations with a random 16-byte salt per account), stores no plaintext password, creates HttpOnly/Secure/SameSite sessions, and rate-limits signup/sign-in attempts using one-way hashed email/IP keys.

It is deliberately **not active in production yet**. After the Privacy Policy, operating entity, public support contact and grievance contact are completed and reviewed, set this Cloudflare Pages production variable:
`LOCAL_EMAIL_AUTH_ENABLED=true`

In this mode, the email address is only a login ID. No verification email or password-reset email is sent. Password recovery is unavailable until a verified mail sender and recovery workflow are set up. The account page discloses these limits.

## RICHLIST first-party Google sign-in

Google sign-in for RICHLIST uses Google Identity Services and the first-party Cloudflare Pages endpoint `/api/auth/google`. It does **not** require enabling Google's provider in the shared Supabase Auth project, changing the Supabase Site URL, or adding a Supabase callback URL.

1. In the [Google Auth Platform Clients console](https://console.cloud.google.com/auth/clients), create an OAuth client ID and choose **Web application**.
2. Under **Authorized JavaScript origins**, add:
   - `https://richlist.pages.dev`
   - Add the final custom production origin only after that domain is configured.
3. Copy the OAuth **Client ID** (the value ending in `.apps.googleusercontent.com`). A client secret is not required for this Google Identity Services ID-token flow.
4. In Cloudflare Dashboard, open Pages project `richlist` → Settings → Variables and Secrets → Production. Add the plain-text variable:
   `GOOGLE_CLIENT_ID` = your Google Web application client ID.
5. Save/redeploy the Pages project. The account and membership pages will show the Google button when `/api/config` reports a configured public client ID.

The client ID is a public application identifier, not a secret. The browser obtains a Google-signed ID token; `/api/auth/google` verifies its signature against Google's published certificates, checks the exact audience, issuer, expiry and verified email, then creates a RICHLIST-only HttpOnly session in the `RICHDB` database. Sign-in attempts are rate-limited using a one-way hash of the edge client IP. Do not paste credentials or secrets into chat, Notion or GitHub.

## Shared Supabase project — do not change global defaults for RICHLIST

- Project ref: `gtuycqunlihegsbvvsol`
- Dashboard: https://supabase.com/dashboard/project/gtuycqunlihegsbvvsol
- Authentication providers: https://supabase.com/dashboard/project/gtuycqunlihegsbvvsol/auth/providers
- URL configuration: https://supabase.com/dashboard/project/gtuycqunlihegsbvvsol/auth/url-configuration

This Supabase project is shared with existing calculator/payment-related data and is not dedicated to RICHLIST. Do not change its project-wide Site URL, enabled provider set, SMTP settings, or broad redirect defaults just for RICHLIST. Google sign-in above deliberately avoids that shared Auth configuration.

Other optional social providers still use Supabase Auth. Before enabling one, confirm the exact allowed redirect URL `https://richlist.pages.dev/account.html` is present in the redirect allowlist. Do not change the shared Site URL or provider configuration without reviewing the impact on every site that uses this project.

## Free public email signup and magic links

If you later choose Supabase email/password or magic-link sign-in instead of the local D1 mode, Supabase's default SMTP is testing-only: it sends only to pre-authorised team email addresses and has a low hourly limit. It is not suitable for public registration.

A no-monthly-fee SMTP option to evaluate is Brevo Free, currently advertised at 300 sends/day. Verify your sender domain and complete the provider's account approval before using it. Free-plan limits and branding may apply.

After custom SMTP is configured in Supabase Authentication settings, test:
1. New email/password signup and confirmation
2. Password sign-in
3. Magic-link sign-in
4. Password-reset emails
5. Email address change confirmation

Only after all tests succeed, add this Cloudflare Pages plain-text variable:
`PUBLIC_EMAIL_AUTH_ENABLED=true`

Do not enable the flag before SMTP is working. It unlocks public email signup and magic-link options.

## Provider setup remains owner-controlled

For Google, create a Web OAuth client and set only the public GOOGLE_CLIENT_ID variable in the Cloudflare Pages project as described above; no Google client secret is needed for this direct ID-token flow. For other Supabase-backed providers, create OAuth applications and enter their client ID/secret values only in Supabase Auth provider settings. RICHLIST code does not need provider secrets in GitHub, Cloudflare or Notion.

Keep at least one working sign-in provider enabled before public launch. Test logout, sign-in on another device, and same-email account linking.
