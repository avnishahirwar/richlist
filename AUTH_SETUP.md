# RICHLIST — Free Authentication Setup

This guide configures the existing Supabase Auth integration. Never put OAuth client secrets, SMTP passwords, Supabase secret/service-role keys, session tokens or Razorpay credentials in GitHub.

## Supabase project

- Project ref: `gtuycqunlihegsbvvsol`
- Dashboard: https://supabase.com/dashboard/project/gtuycqunlihegsbvvsol
- Authentication providers: https://supabase.com/dashboard/project/gtuycqunlihegsbvvsol/auth/providers
- URL configuration: https://supabase.com/dashboard/project/gtuycqunlihegsbvvsol/auth/url-configuration

Set:
- Site URL: `https://richlist.pages.dev`
- Additional Redirect URL: `https://richlist.pages.dev/account.html`

For each OAuth provider's developer console, use this Supabase callback URI:
`https://gtuycqunlihegsbvvsol.supabase.co/auth/v1/callback`

The website sends users back to `/account.html`. Supabase returns the authenticated PKCE session to the browser. The site exchanges the access token with its server, which verifies it with Supabase before creating a RICHLIST HttpOnly session.

## Free-baseline social providers

Supported buttons are shown only after the Supabase settings API confirms that the corresponding provider is enabled. Enable only providers for which you have created and verified an application:
- Google
- GitHub
- Discord
- Facebook
- Microsoft (Azure)
- LinkedIn (OIDC)
- GitLab
- Bitbucket
- Slack (OIDC)
- Spotify
- Notion
- Zoom
- Twitch
- Figma
- Kakao
- Keycloak
- Snapchat
- WorkOS

Supabase configuration must include each provider's client ID and client secret. Other provider cards remain disabled and say setup is required until Supabase reports the provider enabled.

Apple sign-in is excluded from the no-cost baseline: Apple Developer Program membership currently costs US$99/year. X sign-in is optional; check X Developer Console requirements, usage charges and terms before enabling it.

## Free public email signup and magic links

Supabase's default SMTP is testing-only: it sends only to pre-authorised team email addresses and has a low hourly limit. It is not suitable for public registration.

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

Create OAuth applications and obtain client ID/secret values in each provider's own console. Enter them only in Supabase Auth provider settings. RICHLIST code does not need provider secrets in GitHub or Cloudflare.

Keep at least one working sign-in provider enabled before public launch. Test logout, sign-in on another device, and same-email account linking.
