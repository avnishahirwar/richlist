import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
const api = read("functions/api/rankings/world.js");
const client = read("assets/world-source-rankings.js");
const rankingDirectory = read("assets/ranking-directory.js");
const worldPage = read("global-top-100.html");
const indiaPage = read("india-top-100.html");
const indiaSnapshot = JSON.parse(read("data/forbes-india-rich-list-2026.json"));

assert.match(api, /raw\.githubusercontent\.com\/komed3\/rtb-api\/main\/api/);
assert.match(api, /list\/rtb\/"\s*\+\s*date/);
assert.match(api, /Number\(item\.rank\)\s*<=\s*100/);
assert.match(api, /records\.length\s*!==\s*100/);
assert.match(api, /indiaTop100\.length\s*!==\s*100/);
assert.match(api, /india_top_100_count: indiaTop100\.length/);
assert.match(api, /india_records: indiaTop100/,
  "The free endpoint must return a separate Indian Top 100 ordered by India source rank.");
assert.match(client, /renderIndiaSourceRows/,
  "The India page must render the latest source-ranked Top 100 instead of retaining stale annual values.");
assert.match(client, /India Source Rank/,
  "The India source list must label its India and World source ranks separately.");

assert.match(api, /indiaRecords|indiaRecords/);
assert.match(api, /"MIT"/);
assert.match(api, /mostly updated monthly/i);
assert.match(api, /no claim to accuracy or completeness/i);
assert.doesNotMatch(api, /process\.env|API_KEY|apiToken/i,
  "The free source integration must not require a paid provider secret.");

assert.match(client, /fetch\("\/api\/rankings\/world"/);
assert.match(client, /fetch\(root \+ "data\/billionaires\.json"/);
assert.match(client, /snapshot\.records\.length !== 100/);
assert.match(client, /updateWorldItemListSchema/,
  "World structured data must reflect all 100 source entries after the list is refreshed.");
assert.match(client, /row\.dataset\.dailyChange = ""/,
  "The World source snapshot must not inherit old daily-mover values from the row template.");
assert.match(client, /profile_type === "family_wealth_group"/,
  "Combined family estimates must not be attached to an individual profile.");
assert.match(client, /www\.forbes\.com\/profile\//,
  "Entries without a reviewed first-party profile must link to their publisher profile.");
assert.match(client, /data-world-source-note/);
assert.match(client, /scope === \(isIndiaPage \? "india" : "world"\)/,
  "The World page must default-sort by World Source Rank and the India page by India Source Rank.");
assert.match(rankingDirectory, /richlist:ranking-rows-updated/,
  "Directory filters must refresh after the World Top 100 replaces its initial rows.");
assert.match(rankingDirectory, /!row\.dataset\.sourceRank/,
  "Profile refreshes must preserve rows supplied by the latest World source snapshot.");
assert.match(rankingDirectory, /pageScope === "world" && rows\.some\(row => row\.dataset\.sourceRank\)/,
  "Older profile refreshes must not replace filters on the newer World source rows.");

assert.match(worldPage, /world-source-rankings\.js/);
assert.match(worldPage, /World Personal Rank/);
assert.match(client, /World Source Rank/,
  "The live World page must relabel the header after its source snapshot loads.");
assert.doesNotMatch(worldPage, /<th scope="col"><th scope="col">India Personal Rank/,
  "World ranking table headers must remain structurally valid.");
assert.match(worldPage, /id="world-source-status"/);
assert.equal((worldPage.match(/class="ranking-row"/g) || []).length, 54,
  "The original 54 source-reviewed rows remain as a fallback when the free API is unavailable.");

assert.match(indiaPage, /world-source-rankings\.js/);
assert.match(indiaPage, /data-rank-key="world">World Personal Rank/);
assert.match(client, /heading\.textContent = "World Source Rank"/,
  "India's World column must become a source-rank label after the free snapshot loads.");
assert.match(indiaPage, /data-world-source-note/);
assert.equal(indiaSnapshot.entries.length, 100);
assert.equal(indiaSnapshot.valuation_as_of_date, "2026-09-11");
assert.match(indiaPage, /Source-listed entries/);
assert.match(indiaPage, /Historical source reference:/);
assert.match(client, /India Source Rank/,
  "The current India list must display its India source rank separately from World source rank.");
assert.equal((indiaPage.match(/class="ranking-row"/g) || []).length, 100,
  "India must continue to show all 100 Forbes India annual entries.");

console.log("RICHLIST free World source checks passed: 100-row endpoint validation, family-wealth separation, publisher linking, fallback rows and India source-date separation.");
