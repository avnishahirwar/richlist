# RICHLIST — Verified Person Profile Claims

## Purpose

Allow the individual represented by a published RICHLIST person profile to request ownership verification, receive a visible **Verified Person** badge after manual review, and submit source-backed profile corrections. This is inspired by the claim-and-suggest model of public knowledge panels; it is not affiliated with Google and does not imply Google's verification.

## Claim workflow

1. The person signs in to a RICHLIST account. Account sign-in proves control of that account only; it does not prove the person's identity.
2. The claimant attests that they are the individual named on the profile. This release does not support agents, family members, PR firms or other representatives.
3. RICHLIST issues a random one-time challenge code valid for 14 days.
4. The claimant publishes the exact code on a public official website or official social-media account that they control and submits the HTTPS URL.
5. An authorised RICHLIST admin opens that URL, checks that the exact code is publicly visible on the official channel, and records the review decision and note.
6. Only an approved claim creates the public **Verified Person** indicator. The claimant's email, account ID, evidence URL and challenge code are never exposed in the public profile API.

A profile may have only one approved claim. Competing requests remain separate until an admin verifies one of them. A reviewer can reject a request or revoke an existing verification.

## Profile corrections

A verified claimant may suggest changes to public name, biography, public role, organisation, country, publicly disclosed birth date, gender, education, achievements, official social profiles, company relationships and source of wealth. Each suggestion requires a public HTTPS evidence URL and an explanation.

Suggestions enter a separate editorial queue. Accepting one means **accepted for editorial review only**. It does not change the active profile, the published intelligence release, the static HTML page or the sitemap. An editor must verify the evidence, prepare an editorial draft, follow the normal GitHub review process and complete the first-party data sync.

RICHLIST retains independent editorial authority over wealth estimates, rankings, valuation dates, methodology, inclusion criteria and publication. This claim interface does not provide a direct net-worth override.

Do not submit private home addresses, personal phone numbers, private email addresses, identity-document images or numbers, bank/financial account information, information about minors or other private details. The first version does not upload or collect passports, Aadhaar cards or other identity documents.

## Data and safeguards

- Claim records, proof URLs, challenge codes, review decisions and correction suggestions are stored in the dedicated `RICHDB` (the existing `richlist-memberships` D1 database).
- Apply `migrations/0010_profile_claims.sql` **only to RICHDB**. Do not apply it to the intelligence/editorial database.
- Claim endpoints require an authenticated session, same-origin write requests, rate limits and valid published person slugs.
- Evidence URLs must be HTTPS. The server does not fetch claimant-provided URLs; a human reviewer opens and assesses them.
- Public status responses expose only whether the profile has an approved claim. Claimant email and challenge details are available only to the claimant and authorised admin workspace.
- The admin queue and review endpoint require the existing private `RICHLIST_ADMIN_EMAILS` allowlist.
- Audit metadata is written to the existing editorial audit table where available. The review API reports whether that audit write succeeded.
- Existing published profile content and unrelated account/payment/follow data are not overwritten by this feature.

## Audit history

Claim starts, public proof submissions, expired challenge codes, correction submissions and every reviewer decision are recorded in the append-only `profile_claim_audit` table in RICHDB. Writes tied to a state transition are grouped in the same RICHDB batch as the claim/suggestion update; audit references become nullable if the related user account is later deleted, preserving the event record without retaining that account's email. The existing admin audit endpoint also reads these events when migration 0010 is present. An additional best-effort copy is written to the existing INTELDB editorial audit log for continuity.

## Launch gates — keep disabled until complete

The Cloudflare Pages environment flag `PROFILE_CLAIMS_ENABLED` must remain unset/off until all items below are explicitly checked:

1. The new migration has been applied successfully to RICHDB.
2. A supported public sign-in method is enabled and tested, with a reliable account recovery/security process. The production account/signup flow was previously recorded as disabled; do not assume it is ready.
3. Operator identity, public support/grievance contacts, privacy disclosure, claim-data retention and account data-request/deletion procedures have been reviewed and published.
4. The new API, admin queue, proof review, rate limits and profile rendering have passed CI and production smoke tests.
5. An authorised admin can access the review queue and preserve their existing GitHub Admin access.

Only then may an authorised operator set `PROFILE_CLAIMS_ENABLED=true`. This feature has no paid service requirement and must not trigger a billing or plan upgrade.

## Status

This document describes the feature implementation branch. Creating a branch or pull request does not apply the migration, enable public claims, merge code or deploy it to production. Report those milestones separately and verify the live site before describing the feature as launched.