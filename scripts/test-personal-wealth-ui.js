import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../premium.html", import.meta.url), "utf8");
const renderer = readFileSync(new URL("../assets/research-modules.js", import.meta.url), "utf8");
const terminal = readFileSync(new URL("../assets/personal-wealth-terminal.js", import.meta.url), "utf8");
const overview = readFileSync(new URL("../functions/api/premium/overview.js", import.meta.url), "utf8");

assert.match(html, /Personal Wealth Terminal/);
assert.match(html, /Find an individual/);
assert.match(html, /wealth-region-filter/);
assert.match(html, /<option value="madhya pradesh">Madhya Pradesh<\/option>/);
assert.match(html, /<option value="bhopal">Bhopal<\/option>/);
assert.match(html, /wealth-sort/);
assert.match(html, /Disclosed holdings by individual/);
assert.doesNotMatch(html, /Companies, stakes and control/);
assert.match(html, /company names, share classes, governance roles and ownership findings appear only as supporting evidence under that person/i);

assert.match(renderer, /buildPersonalWealthRecord\(/);
assert.match(renderer, /renderPersonCard\(record\)/);
assert.match(renderer, /Array\.isArray\(record\.rankings\)/,
  "The person card must show all available individual world, India, MP and Bhopal ranks.");
assert.match(renderer, /function renderOwnership\(records\)/);
assert.match(renderer, /\(records \|\| \[\]\)\.forEach\(record => \{/);
assert.match(renderer, /personIdentity\(record\.slug, record\.name/);
assert.match(renderer, /companyName \|\| "Company relationship not separately identified"/);
assert.match(renderer, /Business association, title or leadership does not by itself establish personal share ownership or control/);
assert.match(renderer, /itemType !== "billionaire"/);
assert.match(renderer, /profile\.profile_type !== "family_wealth_group"/);
assert.doesNotMatch(renderer, /research\.companies \|\| \[\]\)\.forEach\(company => \{\s*const card = el\("article", null, "research-card"/);

assert.match(terminal, /function getNetWorth\(/);
assert.match(terminal, /function getPublicAge\(/);
assert.match(terminal, /function formatDailyChange\(/);
assert.match(terminal, /source_of_wealth/);
assert.match(terminal, /income_status/);
assert.match(terminal, /ownership_findings/);
assert.match(terminal, /safeHttps\(snapshot\.source_url\)/);
assert.match(terminal, /profile\.date_of_birth_status === "verified"/);

assert.match(overview, /Individual wealth research dossiers/);
assert.match(overview, /Individual portfolios and disclosed holdings/);
assert.match(overview, /env\.PREMIUM_FEATURES_LIVE !== "true"/,
  "The existing server-side Premium release gate must remain enabled as a guard.");
assert.match(overview, /env\.PREMIUM_RESEARCH_LIVE === "true"/,
  "Research must remain gated by the existing research feature flag.");

console.log("RICHLIST person-first wealth terminal UI checks passed.");
