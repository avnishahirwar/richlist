# RICHLIST — ₹28/month Razorpay launch runbook

This runbook describes the owner-controlled steps required before RICHLIST can collect a subscription payment or provision a member account. It contains no credentials. Never put Razorpay keys, webhook secrets, SMTP passwords or other secrets in GitHub, Notion or chat.

## Current production state (checked 1 January 2027)

- The single intended plan is **₹28 INR per month** (2,800 paise), monthly interval 1.
- The production site code and signed-webhook account-provisioning flow are deployed.
- The production D1 migration `0011_subscription_first_accounts.sql` has been applied and its schema was read back.
- Production account and membership flags are OFF. The four Razorpay values are not configured in Cloudflare Pages Production.
- `EMAIL_OTP_ENABLED=false`; `LOCAL_EMAIL_AUTH_ENABLED` and `PASSWORD_RESET_ENABLED` are not enabled. SMTP variable names and an encrypted SMTP password are present, but a successful mailbox delivery test has not been confirmed.
- **Do not run Razorpay Test Mode against Cloudflare Preview yet.** The current Preview `RICHDB` binding points to the same `richlist-memberships` D1 database as Production. A preview webhook could therefore create test account/subscription records in the live database.

## 1. Create the Razorpay plan in Test Mode

In Razorpay Dashboard, switch to Test Mode, open Subscriptions / Plans, and create one plan with these exact attributes:

| Field | Value |
|---|---|
| Amount | ₹28 |
| Currency | INR |
| Billing period | Monthly |
| Interval | 1 |
| Upfront amount / add-on | None |
| Separate plan tax | None; if tax-inclusive, ₹28 must remain the final total |
| Future start date / trial | None |

Copy the resulting Test Mode Plan ID. RICHLIST checks the provider's actual plan before starting checkout and rejects any plan that is not monthly, INR and exactly 2,800 paise. It also rejects separately added plan taxes or fees; a tax-inclusive plan is accepted only when the final amount is still ₹28.

The current server creates subscriptions with `total_count: 360`. That is a finite 360-billing-cycle term; do not describe it as literally unlimited. Confirm the duration is acceptable in the merchant Dashboard before public launch.

## 2. Configure an isolated Preview environment before testing

First create a dedicated non-production D1 database for Preview, provision the required RICHLIST tables/migrations there, and change only the Cloudflare Pages **Preview** `RICHDB` binding to that database. Do not change the Production `RICHDB` binding.

Until that isolation is verified by reading the Preview binding back and confirming its database UUID differs from Production, do not set Preview payment flags or use Test Mode checkout on the site.

After Preview isolation is verified, configure the following in Cloudflare Pages → project `richlist` → Settings → Variables and Secrets → Preview:

- Secret: `RAZORPAY_KEY_ID` (Test Mode key)
- Secret: `RAZORPAY_KEY_SECRET` (Test Mode key secret)
- Secret: `RAZORPAY_PLAN_ID` (Test Mode ₹28 plan ID)
- Secret: `RAZORPAY_WEBHOOK_SECRET` (a new webhook signing secret)
- Plain-text: `MEMBERSHIP_LAUNCH_ENABLED=true`
- Plain-text: `PREMIUM_FEATURES_LIVE=true`
- Plain-text: `PREMIUM_FOLLOWS_LIVE=true`
- Plain-text: `PREMIUM_REPORTS_LIVE=true`

Do not configure these test credentials in Production.

## 3. Register the Preview webhook

In Razorpay Test Mode → Account & Settings → Webhooks, register the exact Preview deployment URL followed by:

`/api/billing/webhook`

Subscribe to these events:

- `subscription.authenticated`
- `subscription.activated`
- `subscription.charged`
- `subscription.pending`
- `subscription.halted`
- `subscription.cancelled`
- `subscription.paused`
- `subscription.resumed`
- `subscription.completed`

Use the same webhook secret in Razorpay and the Preview `RAZORPAY_WEBHOOK_SECRET` variable. Razorpay signs the raw request body with HMAC-SHA256 in the `X-Razorpay-Signature` header. Do not substitute a browser redirect/callback for server-side webhook verification.

## 4. Required Preview acceptance tests

Before considering Production enablement, verify all of the following against the isolated Preview D1 database:

1. Opening checkout, creating a pending checkout row, closing checkout, or completing only an authorisation does not create a row in `users` and does not grant Premium access.
2. A signed `subscription.charged` event with a captured payment of exactly 2,800 paise, currency INR and the configured ₹28 monthly plan creates exactly one RICHLIST user and one subscription entitlement.
3. An incorrect amount, currency, plan ID, bad webhook signature or unknown subscription reference does not create an account.
4. Duplicate and out-of-order webhook delivery does not create duplicate users or extend access incorrectly.
5. `subscription.pending`, `subscription.halted`, cancellation and end-of-cycle cancellation are reflected correctly.
6. Email OTP is delivered to a controlled mailbox for a payment-provisioned Preview user. An unpaid email cannot request or verify a sign-in code to create an account.
7. Password sign-in and password recovery work only after the relevant settings are deliberately enabled and separately tested.

The code provisions a new user only when the signed `subscription.charged` event reports a captured ₹28 INR payment for the exact configured plan. Razorpay documents `subscription.authenticated` separately: its first transaction may be an authorisation amount, an upfront amount, the plan amount or a combination. RICHLIST deliberately waits for the full captured plan charge.

## 5. Configure Production only after Preview and legal review pass

Create the matching **Live Mode** ₹28 INR/month plan. Register the Production webhook at:

`https://richlist.pages.dev/api/billing/webhook`

Use the Production Live Mode values as Cloudflare Pages **Production** encrypted Secrets:

- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_PLAN_ID`
- `RAZORPAY_WEBHOOK_SECRET`

First-party member email authentication also needs a successful real SMTP delivery test. Keep these flags off until that succeeds:

- `EMAIL_OTP_ENABLED`
- `LOCAL_EMAIL_AUTH_ENABLED`
- `PASSWORD_RESET_ENABLED`

Then, only after the Preview acceptance tests, owner approval, merchant setup and Indian legal/business review are complete, deliberately enable Production:

- `MEMBERSHIP_LAUNCH_ENABLED=true`
- `PREMIUM_FEATURES_LIVE=true`
- `PREMIUM_FOLLOWS_LIVE=true`
- `PREMIUM_REPORTS_LIVE=true`
- `EMAIL_OTP_ENABLED=true`
- `LOCAL_EMAIL_AUTH_ENABLED=true`

Enable `PASSWORD_RESET_ENABLED=true` only after the password-recovery flow passes its own tests. Redeploy and verify the production flags, the exact ₹28 plan and the signed webhook delivery before announcing checkout.

## 6. Rollback

To stop new checkout immediately, set `MEMBERSHIP_LAUNCH_ENABLED=false` in Pages Production and redeploy. Do not delete D1 tables, user records, payment events or subscription records as a rollback. Existing paid-period entitlements and cancellation requests must remain auditable.

## Provider references

- [Razorpay subscription workflow](https://razorpay.com/docs/my/payments/subscriptions/workflow)
- [Razorpay subscription webhook events and sample payloads](https://razorpay.com/docs/webhooks/subscriptions)
- [Razorpay webhook signature validation](https://razorpay.com/docs/webhooks)
- [Razorpay Test Subscriptions](https://razorpay.com/docs/my/payments/subscriptions/test)
