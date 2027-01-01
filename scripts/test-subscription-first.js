import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSiteHeader } from "../functions/_lib/site-shell.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");
const menuEn = buildSiteHeader("/");
const menuHi = buildSiteHeader("/hi/");

assert.equal(menuEn.split('href="/membership.html"').length - 1, 1,
  "English navigation must have one Premium Account entry.");
assert.ok(menuEn.includes("Premium Account"));
assert.ok(menuEn.includes('href="/"' ));
assert.ok(!menuEn.includes('href="/today.html"'));
assert.ok(!menuEn.includes('href="/compare.html"'));
assert.ok(!menuEn.includes('href="/account.html"'));
assert.equal(menuHi, menuEn,
  "Legacy /hi URLs must receive the same English-only shared navigation.");
assert.ok(!menuEn.includes("हिन्दी") && !menuEn.includes("खाता"));
assert.ok(!menuEn.includes("data-site-language-select"));

const shell = read("functions/_lib/site-shell.js");
assert.ok(shell.includes('["/membership.html", "Premium Account"]'));
assert.ok(shell.includes('["/", "Home"]'));
assert.ok(shell.includes('["/membership.html", "Premium & Account"]'),
  "The shared footer must use the English Premium & Account label.");

const membership = read("membership.html");
assert.ok(membership.includes("₹28"));
assert.ok(membership.includes('id="subscriber-name"'));
assert.ok(membership.includes('id="subscriber-email"'));
assert.ok(membership.includes('id="subscription-consent"'));
assert.ok(membership.includes('id="subscribe-button"'));
assert.ok(membership.includes("/assets/subscription.js"));
assert.ok(membership.includes("Follow rich people and keep your personal following list."));
assert.ok(membership.includes("Download each person's profile information as a PDF."));
assert.ok(membership.includes("Secure checkout is not active yet. No payment will be taken."));
assert.ok(!membership.includes("₹999"));
assert.ok(!membership.includes("Create a free RICHLIST account"));

const config = read("functions/api/config.js");
assert.match(config, /signupEnabled:\s*false/);
assert.match(config, /pricePaise:\s*2800/);
assert.ok(config.includes("PREMIUM_FOLLOWS_LIVE"), "Premium Follow must have a separate release gate.");
assert.ok(!config.includes("pricePaise: 99900"));

const createSubscription = read("functions/api/billing/create-subscription.js");
assert.ok(!createSubscription.includes("getSessionUser"));
assert.ok(createSubscription.includes("APPROVED_AMOUNT_PAISE = 2800"));
assert.ok(createSubscription.includes('plan.period !== "monthly"'));
assert.ok(createSubscription.includes('currency !== "INR"'));
assert.ok(createSubscription.includes("tax_inclusive"));
assert.ok(createSubscription.includes("tax_rate"));
assert.ok(createSubscription.includes("tax_id"));
assert.ok(createSubscription.includes("tax_group_id"));
assert.ok(createSubscription.includes("hasSeparateTax"),
  "Separate taxes must not make the final monthly debit exceed ₹28.");
assert.ok(createSubscription.includes("pending_subscriptions"));
assert.ok(createSubscription.includes("fullName"));
assert.ok(createSubscription.includes("email"));

const webhook = read("functions/api/billing/webhook.js");
assert.ok(webhook.includes('eventType === "subscription.charged"'));
assert.ok(webhook.includes('payment.status === "captured"'));
assert.ok(webhook.includes("Number(payment.amount) === APPROVED_AMOUNT_PAISE"));
assert.ok(webhook.includes('String(payment.currency || "").toUpperCase() === "INR"'));
assert.ok(webhook.includes("pending_subscriptions"));
assert.ok(webhook.includes("INSERT OR IGNORE INTO users"));
assert.ok(webhook.includes("statementsToCreateUser"), "New users should be staged as a D1 batch statement.");
assert.ok(webhook.includes("if (statementsToCreateUser) statements.push(statementsToCreateUser)"),
  "Account creation must be atomic with the paid subscription entitlement.");
assert.ok(webhook.includes("payment_verified_at = ?"));
assert.ok(webhook.includes("env.RICHDB.batch(statements)"));
assert.ok(webhook.includes("subscription.authenticated"));
assert.ok(!webhook.includes("INSERT INTO users") || webhook.includes("INSERT OR IGNORE INTO users"));

const status = read("functions/api/billing/status.js");
assert.ok(status.includes("paymentVerified"));
assert.ok(status.includes("accountReady"));
assert.ok(status.includes("pending_subscriptions"));

const migration = read("migrations/0011_subscription_first_accounts.sql");
assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS pending_subscriptions"));
assert.ok(migration.includes("payment_verified_at"));
assert.ok(migration.includes("email TEXT NOT NULL"));

const otpRequest = read("functions/api/auth/email-otp/request.js");
const otpVerify = read("functions/api/auth/email-otp/verify.js");
const google = read("functions/api/auth/google.js");
const supabase = read("functions/api/auth/supabase.js");
assert.ok(otpRequest.includes("SELECT id FROM users"));
assert.ok(otpRequest.includes("}, 402)"));
assert.ok(otpVerify.includes("No paid RICHLIST Account exists"));
assert.ok(!otpVerify.includes("INSERT INTO users"));
assert.ok(!google.includes("INSERT INTO users"));
assert.ok(google.includes("}, 402)"));
assert.ok(!supabase.includes("INSERT INTO users"));
assert.ok(supabase.includes("}, 402)"));

const profileTemplate = read("profile.html");
assert.ok(profileTemplate.includes("₹28"));
assert.ok(!profileTemplate.includes("₹999"));

const account = read("account.html");
assert.ok(account.includes("₹28"));
assert.ok(account.includes("created only after the first ₹28 monthly subscription payment"));
assert.ok(!account.includes("₹999"));

for (const file of ["README.md", "terms.html", "assets/membership.js"]) {
  const source = read(file);
  assert.ok(!source.includes("₹999"), file + " must not advertise the superseded ₹999 price.");
}

console.log("RICHLIST subscription-first ₹28/month account provisioning checks passed.");
