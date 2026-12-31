import assert from "node:assert/strict";
import fs from "node:fs";

const dataset = JSON.parse(fs.readFileSync("data/kaggle-100-richest-people-2022.json", "utf8"));
const rows = dataset.records;

assert.equal(rows.length, 101, "Keep all 101 records in the available Kaggle mirror.");
assert.equal(dataset.row_count, 101);
assert.equal(new Set(rows.map(row => row.name)).size, 101, "Names must be unique.");
assert.equal(new Set(rows.map(row => row.country_territory)).size, 19);
assert.equal(new Set(rows.map(row => row.industry)).size, 16);
assert.equal(rows.filter(row => row.country_territory === "India").length, 7);
assert.equal(rows[0].name, "Elon Musk");
assert.equal(rows[0].net_worth_usd, 219000000000);
assert.equal(Math.min(...rows.map(row => row.net_worth_usd)), 17000000000);

for (let index = 0; index < rows.length; index += 1) {
  const row = rows[index];
  assert.equal(row.order, index + 1, "Keep the source-file order stable.");
  assert.ok(row.name && row.country_territory && row.source_of_wealth && row.industry);
  assert.ok(Number.isInteger(row.age) && row.age >= 0 && row.age < 125);
  assert.ok(Number.isFinite(row.net_worth_usd) && row.net_worth_usd > 0);
}
assert.doesNotMatch(JSON.stringify(dataset), /rank_global_2026|estimated_net_worth|as_of_date/i,
  "Historical dataset must not overwrite or masquerade as current profile estimates.");

for (const path of ["global-top-100.html", "hi/global-top-100.html"]) {
  const html = fs.readFileSync(path, "utf8");
  assert.equal((html.match(/id="kaggle-2022-history"/g) || []).length, 1, path + " has one archive section.");
  assert.ok(html.includes('href="#kaggle-2022-history"'), path + " links to the archive from the page introduction.");
  assert.ok(html.includes("/assets/kaggle-historical-2022.css"), path + " loads archive styling.");
  assert.ok(html.includes("/assets/kaggle-historical-2022.js"), path + " loads the archive table.");
  assert.ok(html.includes("kaggle.com/datasets/tarundalal/100-richest-people-in-world"), path + " credits the original Kaggle dataset.");
  assert.ok(html.includes("id=\"kaggle-2022-table\""), path + " has the historical table.");
}

console.log("RICHLIST Kaggle historical dataset checks passed: 101 records, 19 countries/territories, 16 industries, 7 India entries, EN/HI archive UI.");
