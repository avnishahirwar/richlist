import assert from "node:assert/strict";
import fs from "node:fs";
const root=new URL("../",import.meta.url);
const read=path=>fs.readFileSync(new URL(path,root),"utf8");
const data=JSON.parse(read("data/countries-195.json"));
const published=data.countries.filter(country=>country.record);
const pending=data.countries.filter(country=>!country.record);
assert.equal(data.countries.length,195,"Directory must include exactly 195 countries.");
assert.equal(new Set(data.countries.map(country=>country.code)).size,195,"Country codes must be unique.");
assert.equal(published.length,87,"87 country records must be source-backed.");
assert.equal(data.countries.filter(country=>country.record?.classification==="richest_billionaire_in_2026_source").length,77,"77 records must remain in the dated billionaire benchmark.");
assert.equal(data.countries.filter(country=>country.record?.classification==="national_rich_list_report").length,10,"10 records must remain separately classified as national rich lists.");
assert.equal(pending.length,108,"Countries without a source match must remain explicitly unverified.");
assert.equal(data.national_rich_list_count,10);
assert.equal(data.country_sourced_record_count,87);
assert.equal(data.unverified_count,108);
assert.equal(data.additional_areas.length,3,"Territories/economies must be separated from the 195-country count.");
assert.ok(data.additional_areas.every(area=>area.name&&area.code&&area.record?.people?.length));
assert.ok(read("assets/countries.js").includes('if(filter==="undisclosed")return !!record&&!ages.length;'));
assert.ok(read("assets/countries.js").includes('const sourceType=$("country-source-type")?.value||"all";'));
assert.ok(read("assets/countries.js").includes('const gender=$("country-gender")?.value||"all";'));
assert.ok(read("assets/countries.js").includes('return values.length?Math.max(...values):-1;'));
assert.equal(data.wealth_valuation_date,"2026-03-01");
assert.equal(data.source_published_on,"2026-03-11");
assert.ok(published.some(country=>country.name==="United States"&&country.record.people[0].name==="Elon Musk"));
assert.ok(published.some(country=>country.name==="India"&&country.record.people[0].name==="Mukesh Ambani"));
assert.ok(published.some(country=>country.name==="Pakistan"&&country.record.people[0].name==="Sualeh Asif"));
assert.ok(published.some(country=>country.name==="Bulgaria"&&country.record.people.length===2));
assert.ok(published.some(country=>country.name==="Switzerland"&&country.record.people.length===2));
assert.ok(pending.every(country=>country.record===null));
for (const name of ["Botswana","Cameroon","Ethiopia","Lithuania","Malawi","Namibia","Serbia","Slovenia","Sri Lanka","Uganda"]){
 const country=data.countries.find(item=>item.name===name);
 assert.ok(country?.record?.source_url, name+" must have a public source URL.");
 assert.equal(country.record.classification,"national_rich_list_report");
 assert.ok(country.record.source_date,name+" must have a source date.");
}
assert.equal(data.countries.find(c=>c.name==="Malawi").record.people[0].reported_metric_type,"listed_shareholding_value");
assert.equal(data.countries.find(c=>c.name==="Slovenia").record.gender_as_reported,"joint");
assert.equal(data.countries.find(c=>c.name==="Sri Lanka").record.people[0].net_worth_display,"Approx. $1.6B");
assert.ok(data.coverage_note.toLowerCase().includes("not a claim that no wealthy individual lives there"));
for(const path of ["countries.html","hi/countries.html"]){
 const html=read(path);
 assert.ok(html.includes("assets/countries.js"));
 assert.ok(html.includes("id=\"country-grid\""));
 assert.ok(html.includes("id=\"country-age\""));
 assert.ok(html.includes("id=\"country-source-type\""));
 assert.ok(html.includes("id=\"country-gender\""));
 assert.equal(html.split('class="country-card ').length-1,198,path+" must server-render all 195 countries and three separate areas.");
 assert.ok(html.includes('data-coverage="listed"'));
 assert.ok(html.includes('data-coverage="unverified"'));
 assert.equal(html.split('class="country-card has-country-record is-national-record"').length-1,10,path+" must server-render 10 national rich-list cards.");
 assert.ok(html.includes('numberOfItems\":195'));
}
assert.ok(read("sitemap.xml").includes("https://richlist.pages.dev/countries.html"));
assert.ok(read("sitemap.xml").includes("https://richlist.pages.dev/hi/countries.html"));
console.log("195-country wealth directory data, source coverage, age filters, territory separation, and bilingual page checks passed.");

assert.equal(data.countries.find(c=>c.name==="Namibia").record.people[0].age_as_of_source_date,89);
assert.ok(read("assets/countries.js").includes("age_as_of_source_date"));