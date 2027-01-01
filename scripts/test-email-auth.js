import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const { isSmtpConfigured, isOtpRecipientAllowed, hmacSha256Hex, constantTimeEqual } = await import("../functions/_lib/email.js");

const base = {
  SMTP_HOST: "smtp.zoho.in",
  SMTP_PORT: "465",
  SMTP_USERNAME: "avnishahirwar@zohomail.in",
  SMTP_FROM: "avnishahirwar@zohomail.in",
  SMTP_PASSWORD: "test-only-placeholder-secret"
};

const gmail = {
  SMTP_HOST: "smtp.gmail.com",
  SMTP_PORT: "465",
  SMTP_USERNAME: "avnishahirwar415@gmail.com",
  SMTP_FROM: "avnishahirwar415@gmail.com",
  SMTP_PASSWORD: "test-only-gmail-app-password"
};

assert.equal(isSmtpConfigured(base), true);
assert.equal(isSmtpConfigured(gmail), true);
assert.equal(isSmtpConfigured({ ...gmail, SMTP_PORT: "587" }), false);
assert.equal(isSmtpConfigured({ ...gmail, SMTP_HOST: "smtp.googlemail.com" }), false);
assert.equal(isSmtpConfigured({ ...base, SMTP_PASSWORD: "" }), false);
assert.equal(isSmtpConfigured({ ...base, SMTP_PORT: "587" }), false);
assert.equal(isSmtpConfigured({ ...base, SMTP_HOST: "smtp.zoho.in:465" }), false);
assert.equal(isSmtpConfigured({ ...base, SMTP_HOST: "attacker.example" }), false);
assert.equal(isSmtpConfigured({ ...base, SMTP_HOST: "smtp.zoho.eu" }), true);
assert.equal(isSmtpConfigured({ ...base, SMTP_USERNAME: "not-an-email" }), false);
assert.equal(isSmtpConfigured({ ...base, SMTP_FROM: "wrong" }), false);
assert.equal(isOtpRecipientAllowed({ EMAIL_OTP_ALLOWED_EMAIL: "avnishahirwar415@gmail.com" }, "avnishahirwar415@gmail.com"), true);
assert.equal(isOtpRecipientAllowed({ EMAIL_OTP_ALLOWED_EMAIL: "avnishahirwar415@gmail.com" }, "other@example.com"), false);
assert.equal(isOtpRecipientAllowed({ EMAIL_OTP_ALLOWED_EMAIL: "avnishahirwar415@gmail.com" }, " AVNISHAHIRWAR415@GMAIL.COM "), true);
assert.equal(isOtpRecipientAllowed({}, "anyone@example.com"), true);

const digest = await hmacSha256Hex(base.SMTP_PASSWORD, "otp-token@example.com:12345678");
assert.match(digest, /^[a-f0-9]{64}$/);
assert.equal(await hmacSha256Hex(base.SMTP_PASSWORD, "otp-token@example.com:12345678"), digest);
assert.notEqual(await hmacSha256Hex(base.SMTP_PASSWORD, "otp-token@example.com:87654321"), digest);
assert.equal(constantTimeEqual(digest, digest), true);
assert.equal(constantTimeEqual(digest, "0".repeat(64)), false);
assert.equal(constantTimeEqual(digest, digest.slice(1)), false);
await assert.rejects(() => hmacSha256Hex("short", "x"), /not configured/i);

console.log("RICHLIST first-party email-auth helper checks passed.");
