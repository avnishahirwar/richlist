import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = file => fs.readFileSync(path.join(root, file), "utf8");

const config = read("functions/api/config.js");
const googleRoute = read("functions/api/auth/google.js");
const authLib = read("functions/_lib/auth.js");
const membership = read("assets/membership.js");
const subscription = read("assets/subscription.js");
const setup = read("AUTH_SETUP.md");

assert.ok(config.includes('googleClientId: env.GOOGLE_CLIENT_ID || ""'), "Only the public Google OAuth client ID may be exposed to the browser.");
assert.ok(membership.includes("google.accounts.id.initialize"), "The account UI must initialise Google Identity Services.");
assert.ok(membership.includes("google.accounts.id.renderButton"), "The account UI must render the Google button.");
assert.ok(membership.includes('api("/api/auth/google"'), "Google credentials must be sent to the first-party verifier.");
assert.ok(membership.includes("config.googleClientId"), "The public client ID must come from the runtime config.");
assert.ok(membership.includes("https://accounts.google.com/gsi/client"), "Google Identity Services must load only when configured.");
assert.ok(!membership.includes('["google", "Google", "G"]'), "Google must not be rendered twice through Supabase OAuth.");
assert.ok(googleRoute.includes("consumeAuthRateLimit"), "Google login attempts must be rate limited.");
assert.ok(googleRoute.includes("google_signin_ip"), "Google rate limiting must use the one-way hashed IP key.");
assert.ok(googleRoute.includes("Content-Length"), "Google credential request bodies must have a size bound.");
assert.ok(googleRoute.includes("auth_provider = ? WHERE google_sub"), "Google login must label the account provider.");
assert.ok(authLib.includes("claims.email_verified !== true"), "Google email must be provider-verified.");
assert.ok(authLib.includes("audiences.includes(clientId)"), "Google token audience must match the configured client ID.");
assert.ok(authLib.includes('["accounts.google.com", "https://accounts.google.com"]'), "Google token issuer must be checked.");

const accountHtml = read("account.html");
assert.ok(accountHtml.includes('id="google-signin-button"'), "Paid-account sign-in must provide a Google sign-in mount point.");
assert.ok(accountHtml.includes('id="auth-provider-buttons"'), "Paid-account sign-in must preserve the other social provider mount point.");

const membershipCheckoutHtml = read("membership.html");
assert.ok(!membershipCheckoutHtml.includes('id="google-signin-button"'),
  "Guest checkout must not offer account creation or sign-in before payment.");
assert.ok(!membershipCheckoutHtml.includes('id="auth-provider-buttons"'),
  "Social sign-in belongs on the paid-account page, after payment.");
assert.ok(membershipCheckoutHtml.includes('id="subscriber-name"'));
assert.ok(membershipCheckoutHtml.includes('id="subscriber-email"'));
assert.ok(membershipCheckoutHtml.includes('id="subscription-consent"'));
assert.ok(membershipCheckoutHtml.includes('id="subscribe-button"'));
assert.ok(membershipCheckoutHtml.includes('href="./account.html"'), "Existing paid members must retain a sign-in path.");

assert.ok(setup.includes("GOOGLE_CLIENT_ID"), "The owner setup instructions must explain the Cloudflare variable.");
assert.ok(setup.includes("do not change global defaults"), "The shared Supabase project must remain isolated.");
assert.ok(setup.includes("custom HTTPS domain that you own"), "Production Google OAuth must use a verified domain owned by the site operator.");
assert.ok(setup.includes("Google Search Console"), "The setup must require ownership verification for OAuth app domains.");
assert.ok(setup.includes("no Google client secret is required") || setup.includes("A client secret is not required"), "The direct Google ID-token flow must not ask for a client secret.");

console.log("RICHLIST first-party Google sign-in checks passed.");


const accountPanelHtml = read("account.html");
const accountPanel = accountPanelHtml.match(/<section class="personal-billing-profile"[\s\S]*?<\/section>/)?.[0] || "";
assert.ok(accountPanel, "The signed-in account page must retain the personal billing profile panel.");
for (const field of ["data-personal-name", "data-personal-email", "data-personal-type",
  "data-personal-membership", "data-personal-plan", "data-personal-payment"]) {
  assert.ok(accountPanel.includes(field), "Account personal billing panel must include " + field + ".");
}
assert.match(accountPanel, /INDIVIDUAL ACCOUNT HOLDER/);
assert.doesNotMatch(accountPanel, /company|organisation|organization|ticker|share class/i,
  "Personal account details must not use company information as account identity.");
assert.ok(!membershipCheckoutHtml.includes("personal-billing-profile"),
  "Guest checkout should remain simple and ask only for subscription name and email.");

assert.match(membership, /renderPersonalBillingProfiles\(\)/,
  "Membership UI must populate the personal billing panel from the signed-in account.");
assert.match(membership, /data-personal-name/);
assert.match(membership, /currentUser\.name/);
assert.match(membership, /currentUser\.email/);
assert.match(membership, /data-personal-membership/);
assert.match(membership, /data-personal-payment/);
assert.match(subscription, /prefill: \{ name: fullName, email \}/,
  "Guest Razorpay checkout must prefill the name and email supplied before account creation.");
assert.match(subscription, /subscription_id: created\.subscriptionId/,
  "Guest Razorpay checkout must use the server-created subscription reference.");
assert.match(subscription, /status\.paymentVerified && status\.accountReady/,
  "The checkout UI must wait for verified payment and server-provisioned account status.");
const membershipPage = membershipPageCopy();
const benefitStart = membershipPage.indexOf('<ul class="plan-benefits">');
const benefitEnd = membershipPage.indexOf("</ul>", benefitStart);
const benefitList = benefitStart >= 0 && benefitEnd > benefitStart
  ? membershipPage.slice(benefitStart, benefitEnd)
  : "";
assert.ok(benefitList, "Premium plan must show its two paid benefits.");
assert.ok(benefitList.includes("Follow rich people") && benefitList.includes("personal following list"),
  "The first paid benefit must be Follow.");
assert.ok(benefitList.includes("profile information as a PDF"),
  "The second paid benefit must be a profile PDF.");
assert.equal((benefitList.match(/<li>/g) || []).length, 2,
  "The Premium offer must contain exactly two benefits.");
assert.ok(!/214 UNIQUE PROFILES|ADVANCED RESEARCH|technical analysis|ownership research|dossiers|watchlists/i.test(membershipPage),
  "The simplified Premium page must not contain unrelated feature details.");

function membershipPageCopy() {
  return read("membership.html");
}
