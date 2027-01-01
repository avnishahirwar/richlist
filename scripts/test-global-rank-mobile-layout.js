import assert from "node:assert/strict";
import fs from "node:fs";

const styles=fs.readFileSync("styles.css","utf8");
assert.match(styles,/\.ranking-table-global \.rank-stack-grid[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/,
  "Global Top 50 mobile ranks must use a two-column grid.");
assert.match(styles,/@media\s*\(max-width:\s*760px\)[\s\S]*?\.ranking-table-global tbody \.ranking-row/,
  "The stacked rank cards must activate at the phone breakpoint.");
assert.match(styles,/\.ranking-table-global \.rank-entry\{[\s\S]*?min-height:58px/,
  "Rank entries must render as clearly separated touch-sized cards.");
assert.match(styles,/ranking-table-global tbody \.ranking-row>td\[data-rank-key\]\{display:none\}/,
  "The four desktop rank columns must be hidden when the mobile stack is shown.");

const keys=["world","india","madhya-pradesh","bhopal"];
for(const path of ["global-top-100.html","hi/global-top-100.html"]){
  const html=fs.readFileSync(path,"utf8");
  assert.ok(html.includes('class="ranking-table ranking-table-global"'),path+" must use the global table style.");
  assert.ok(html.includes('class="rank-stack-mobile-heading"'),path+" must include the mobile Rank heading.");
  const rows=[...html.matchAll(/<tr class="ranking-row"[\s\S]*?<\/tr>/g)].map(match=>match[0]);
  assert.equal(rows.length,37,path+" must retain the 37 eligible, individually ranked World profiles.");
  const people=JSON.parse(fs.readFileSync("data/billionaires.json","utf8"));
  const bySlug=new Map(people.map(profile=>[profile.slug,profile]));
  for(let i=0;i<rows.length;i++){
    const row=rows[i];
    const slug=row.match(/class="person-link" href="[^"]*?([^/.?#]+)(?:\\.html)?"/)?.[1];
    const person=bySlug.get(slug);
    assert.ok(person && Number.isInteger(person.rank_global_personal_2026) && person.rank_global_personal_2026>0 &&
      person.compare_eligible!==false && !/family|group|joint|combined/i.test(String(person.wealth_scope||"")) &&
      String(person.estimated_net_worth||"").trim() && String(person.as_of_date||"").trim(),
      path+" must display only a dated individual World personal-wealth record: "+slug);
    const desktop=[...row.matchAll(/<td class="rank-cell[^"]*" data-rank-key="([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(desktop,keys,path+" row "+(i+1)+" must preserve the four desktop geographic rank cells.");
    const mobileCell=row.match(/<td class="rank-cell rank-stack rank-stack-mobile"[\s\S]*?<\/td>/);
    assert.ok(mobileCell,path+" row "+(i+1)+" must have a mobile rank stack.");
    const mobile=[...mobileCell[0].matchAll(/class="rank-entry" data-rank-key="([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(mobile,keys,path+" row "+(i+1)+" must show World, India, MP and Bhopal in order.");
    const worldHasRank=/<td class="rank-cell rank-number" data-rank-key="world"/.test(row);
    assert.equal(mobileCell[0].includes('class="rank-value rank-number"'),worldHasRank,path+" row "+(i+1)+" must preserve the source world-rank availability.");
  }
}

console.log("RICHLIST Global Top 100 mobile rank checks passed: EN + HI, 37 rows each, four geographic ranks per mobile card.");

const generator = fs.readFileSync("scripts/sync-published-global-profiles.js", "utf8");
assert.ok(generator.includes("const topFiftyRows = deduped.slice(0, 50);"),
  "The source sync must cap the generated public World list at 50 rows.");
assert.ok(generator.includes("annualSourceProfilesRetainedInResearch"),
  "Annual-source profiles must remain in research data rather than append to the public Top 50.");
for (const path of ["global-top-100.html","hi/global-top-100.html"]) {
  const html = fs.readFileSync(path,"utf8");
  assert.ok(!html.includes('id="annual-global-snapshot"'),
    path + " must not append a second annual-source list beneath the public Top 50.");
}
