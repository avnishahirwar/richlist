# RICHLIST — Paid Account Authentication Setup

This guide covers RICHLIST's local email/password mode and optional Supabase social OAuth. Never put OAuth client secrets, SMTP passwords, Supabase secret/service-role keys, session tokens or Razorpay credentials in GitHub.

## Local RICHLIST email/password mode

A first-party member sign-in flow is implemented in Cloudflare Pages Functions and the dedicated RICHLIST D1 database. New RICHLIST user rows are provisioned exclusively by the signed Razorpay webhook after the first captured ₹28 INR subscription charge; the email and social sign-in endpoints cannot create a new account. It uses PBKDF2-HMAC-SHA-256 (600,000 iterations with a random 16-byte salt per account), stores no plaintext password, creates HttpOnly/Secure/SameSite sessions, and rate-limits signup/sign-in attempts using one-way hashed email/IP keys.

It is deliberately **not active in production yet**. The first-party email flow is designed to use the site's own D1 database and a private SMTP sender; it does not depend on the shared Supabase SMTP configuration.

- Email OTP uses an 8-digit code, expires after 10 minutes, is single-use, and is rate-limited.
- Email OTP verifies an email address on an account that already exists after paid-subscription provisioning; OTP verification never creates a user row. A password (12–128 characters) can be added after OTP verification only when local password authentication is separately enabled.
- Email/password sign-in verifies the PBKDF2-HMAC-SHA-256 credential. Forgot Password uses a random single-use recovery token that expires after 30 minutes; a successful reset revokes existing sessions.
- OTP and recovery credentials are not logged or stored in plaintext. OTPs are stored as HMACs derived with a server-side secret; password-reset tokens are stored as SHA-256 hashes.

### Private Gmail SMTP configuration (selected mailbox)

RICHLIST can send OTP and password-reset emails using the Gmail mailbox you selected: **avnishahirwar415@gmail.com**. This uses Google's SMTP submission service; it does not make the Gmail address a RICHLIST account automatically, and it does not enable Google one-click sign-in.

1. Sign in to the selected Google Account and turn on **2-Step Verification**.
2. Open Google's [App Passwords page](https://myaccount.google.com/apppasswords). Create a new app password named **RICHLIST Cloudflare**. Google only offers app passwords when account and security-policy requirements are met; some account types or Advanced Protection settings may not show this option. Do not use your normal Google password.
3. In Cloudflare Dashboard → Workers & Pages → **richlist** → Settings → Variables and Secrets → **Production**, add:
   - **SMTP_HOST** — **smtp.gmail.com**
   - **SMTP_PORT** — **465**
   - **SMTP_USERNAME** — **avnishahirwar415@gmail.com**
   - **SMTP_FROM** — **avnishahirwar415@gmail.com**
   - **SMTP_PASSWORD** — choose **Secret** / encrypted secret and enter the new Google App Password. Never add this value as a plain-text variable.
4. For a short, owner-directed OTP delivery test, set the optional `EMAIL_OTP_ALLOWED_EMAIL` environment variable to the one mailbox being tested. When this variable is present, OTP requests and verification are restricted to that exact address. Set `EMAIL_OTP_ENABLED=true` only for the test window, then set it back to `false` (or remove it) and remove `EMAIL_OTP_ALLOWED_EMAIL` afterwards. Keep `LOCAL_EMAIL_AUTH_ENABLED` and `PASSWORD_RESET_ENABLED` OFF until separate end-to-end and legal launch reviews are complete.
5. Save the settings. A test delivery request or OTP verification never creates an account; the member row must already have been created after the verified ₹28 subscription charge.

Google documents **smtp.gmail.com** with port **465** for implicit SSL/TLS. This RICHLIST sender uses implicit TLS from connection start, and therefore intentionally accepts port 465 only. The authenticated username and From address are set to the same Gmail mailbox. Google's App Passwords are a compatibility credential for apps that cannot use Sign in with Google; protect it as a secret and revoke it when no longer needed. See [Google's SMTP settings](https://developers.google.com/workspace/gmail/imap/imap-smtp) and [Google's App Password instructions](https://support.google.com/mail/answer/185833).

The previous setup attempt used a Zoho App Password that must be treated as exposed. Revoke that old Zoho credential in Zoho Mail; do not reuse it. The code still accepts supported Zoho SMTP hosts for future use, but the selected setup in this guide is Gmail.

### First-party email tests before enabling

Test a real OTP delivery for a payment-provisioned account, wrong and expired OTP rejection, OTP single-use, password setup, password sign-in, password recovery for a known and unknown email (same public response), expired/used recovery-link rejection, logout and sign-in on a second browser/device. Separately verify that the signed captured-₹28 subscription webhook is the only route that can insert a new RICHLIST user. Do not turn on the flags just because the SMTP fields are present; confirm delivery and the legal launch review first.

## RICHLIST first-party Google sign-in

Google sign-in for RICHLIST uses Google Identity Services and the first-party Cloudflare Pages endpoint `/api/auth/google`. It deliberately avoids enabling Google's provider in the shared Supabase Auth project, changing the Supabase Site URL, or adding a Supabase callback URL.

### Production domain prerequisite

Use a **custom HTTPS domain that you own and can verify**, not the shared `richlist.pages.dev` hostname, for a production Google app. Google requires domains associated with the OAuth app's homepage, privacy policy, terms, authorised JavaScript origins and redirect URIs to be domains the app owner is authorised to use and can verify. Verify the top private domain in Google Search Console with an Owner or Editor account associated with the Google Cloud project.

1. In Cloudflare Pages project `richlist`, connect your chosen custom domain under **Settings → Custom domains** and complete its DNS/SSL setup.
2. In the [Google Auth Platform Branding page](https://console.cloud.google.com/auth/branding), set the app name to **RICHLIST**, add a support email, and set the homepage, Privacy Policy and Terms URLs to pages on that verified custom domain. Add the top private domain in **Authorized domains** and complete domain ownership verification in Search Console.
3. In [Google Auth Platform Clients](https://console.cloud.google.com/auth/clients), create an OAuth client and choose **Web application**.
4. Under **Authorized JavaScript origins**, add the exact production origin, including scheme and host only, for example `https://your-owned-domain.example`. Do not add a URL path. A redirect URI is not required by this GIS JavaScript callback flow.
5. Configure the OAuth audience for the intended users. While testing, restrict access to named test users; before public production use, complete Google's required branding verification.
6. Copy the OAuth **Client ID** (the value ending in `.apps.googleusercontent.com`). A client secret is not required or used for this Google Identity Services ID-token flow.
7. In Cloudflare Dashboard, open Pages project `richlist` → Settings → Variables and Secrets → Production. Add the plain-text variable:
   `GOOGLE_CLIENT_ID` = your Google Web application client ID.
8. Save/redeploy the Pages project. The account and membership pages show the Google button only when `/api/config` returns a configured public client ID.

The client ID is a public application identifier, not a secret. The browser obtains a Google-signed ID token; `/api/auth/google` verifies its signature against Google's published certificates, checks the exact audience, issuer, expiry and verified email, then links to an already payment-provisioned RICHLIST user and creates a RICHLIST-only HttpOnly session in the `RICHDB` database. It does not create a new account. Sign-in attempts are rate-limited using a one-way hash of the edge client IP. Do not paste credentials or secrets into chat, Notion or GitHub.

## Shared Supabase project — do not change global defaults for RICHLIST

- Project ref: `gtuycqunlihegsbvvsol`
- Dashboard: https://supabase.com/dashboard/project/gtuycqunlihegsbvvsol
- Authentication providers: https://supabase.com/dashboard/project/gtuycqunlihegsbvvsol/auth/providers
- URL configuration: https://supabase.com/dashboard/project/gtuycqunlihegsbvvsol/auth/url-configuration

This Supabase project is shared with existing calculator/payment-related data and is not dedicated to RICHLIST. Do not change its project-wide Site URL, enabled provider set, SMTP settings, or broad redirect defaults just for RICHLIST. Google sign-in above deliberately avoids that shared Auth configuration.

Other optional social providers still use Supabase Auth. Before enabling one, confirm the exact allowed redirect URL `https://richlist.pages.dev/account.html` is present in the redirect allowlist. Do not change the shared Site URL or provider configuration without reviewing the impact on every site that uses this project.

## Paid-member email OTP and sign-in

If you later choose Supabase email/password or magic-link sign-in instead of the local D1 mode, Supabase's default SMTP is testing-only: it sends only to pre-authorised team email addresses and has a low hourly limit. It is not suitable for public registration.

RICHLIST's new first-party D1 email OTP and password recovery flow does not use Supabase email delivery. Keep `PUBLIC_EMAIL_AUTH_ENABLED` unset for this implementation. Do not add SMTP settings to the shared Supabase project just for RICHLIST. If another site needs that project's email settings, review the cross-site impact separately before any change.

## Provider setup remains owner-controlled

For Google, create a Web OAuth client and set only the public GOOGLE_CLIENT_ID variable in the Cloudflare Pages project as described above; no Google client secret is needed for this direct ID-token flow. For other Supabase-backed providers, create OAuth applications and enter their client ID/secret values only in Supabase Auth provider settings. RICHLIST code does not need provider secrets in GitHub, Cloudflare or Notion.

Keep at least one working sign-in provider enabled before paid launch. Test that an unpaid email cannot create a RICHLIST user, and test logout, sign-in on another device, and same-email account linking for an existing paid member.
