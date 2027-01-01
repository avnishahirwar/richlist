import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRankingStatus } from "./refresh-ranking-status.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const status = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "ranking-update-status.json"), "utf8"));
const regenerated = createRankingStatus({ root: ROOT, now: new Date(status.generated_at) });

assert.deepEqual(status, regenerated, "Published status must be reproducible from the current repository source files.");
assert.equal(status.schedule.frequency, "weekly");
assert.equal(status.schedule.weekday, "Monday");
assert.equal(status.schedule.local_time, "08:47");
assert.equal(status.schedule.timezone, "Asia/Kolkata");
assert.equal(status.automation.type, "source_freshness_and_coverage_audit");
assert.equal(status.automation.rankings_are_auto_promoted, false);
assert.equal(status.automation.source_updates_are_automatic, false);
assert.equal(status.automation.paid_data_apis_used, false);

const expected = {
  world: { entries: 54, personal: 41 },
  india: { entries: 100, personal: 60 },
  "madhya-pradesh": { entries: 12, personal: 8 },
  bhopal: { entries: 6, personal: 3 }
};
for (const [key, value] of Object.entries(expected)) {
  const region = status.regions[key];
  assert.ok(region, "Missing region: " + key);
  assert.equal(region.published_entries, value.entries, key + " published row count must match both language pages.");
  assert.equal(region.individually_ranked_profiles, value.personal, key + " personal wealth rank count must match reviewed profile records.");
  assert.equal(region.target_entries, 100);
  assert.equal(region.remaining_to_target, 100 - value.entries);
  assert.equal(region.coverage_status, value.entries === 100 ? "complete" : "in_progress");
  assert.ok(region.source_url.startsWith("https://"), key + " must retain an evidence URL.");
  assert.ok(region.source_valuation_as_of, key + " must retain an explicit valuation/source date.");
  assert.ok(region.freshness_status === "fresh" || region.freshness_status === "review_due",
    key + " must report freshness from its dated source.");
  assert.ok(region.page_en.startsWith("/") && region.page_hi.startsWith("/hi/"));
}
assert.ok(status.regions.bhopal.note_en.includes("not a complete census"));
assert.ok(status.regions["madhya-pradesh"].note_en.includes("does not prove residence"));
assert.ok(status.regions.india.note_en.includes("annual publisher list"));
assert.ok(status.regions.world.note_en.includes("not a continuous live feed"));
assert.equal(status.audited_records.annual_india_source_entries, 100);
assert.equal(status.audited_records.regional_states, 28);
assert.equal(status.audited_records.madhya_pradesh_districts, 55);

const rankingUi = fs.readFileSync(path.join(ROOT, "assets", "ranking-snapshot-chart.js"), "utf8");
assert.ok(rankingUi.includes("/data/ranking-update-status.json"), "Ranking pages must read the weekly audit status.");
assert.ok(rankingUi.includes("ranking-update-status-panel"), "Ranking pages must render the source audit status.");
assert.ok(rankingUi.includes("source_as_of_date"), "The UI must display the source valuation date.");
assert.ok(rankingUi.includes("individually_ranked_profiles"), "The UI must distinguish entries from individual wealth ranks.");

console.log("RICHLIST weekly free ranking audit: EN/HI row counts, source dates, personal-rank coverage and non-fabrication rules passed.");
