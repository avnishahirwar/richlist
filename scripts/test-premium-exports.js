import assert from "node:assert/strict";
import { onRequestGet as premiumExportsEndpoint } from "../functions/api/premium/exports.js";
import {
  profileExportRows,
  dossierExportRows,
  ownershipExportRows,
  csvFromRows,
  excelWorkbookXml,
  xlsxWorkbook,
  researchExportSheets
} from "../functions/_lib/premium_exports.js";

const profiles = profileExportRows([
  {slug:"one",name:"=IMPORTXML()",status:"published",sources:[{title:"Source",url:"https://example.com"}]},
  {name:"Draft",status:"draft"}
]);
assert.equal(profiles.length, 1);
assert.match(csvFromRows(profiles), /'=IMPORTXML/);
assert.match(csvFromRows(profiles), /https:\/\/example\.com/);
assert.ok(csvFromRows(profiles).startsWith("\uFEFF"));

const dossiers = [{
  name:"Person",
  executive_snapshot:"Summary",
  research_sections:[{title:"Stake",body:"public"}]
}];
const companies = [{
  name:"Company",
  connections:[{person_name:"Person",relationship:"Founder"}]
}];
assert.equal(dossierExportRows(dossiers).length, 1);
assert.equal(ownershipExportRows(companies).length, 1);

const sheets = researchExportSheets(dossiers, companies);
const legacyExcel = excelWorkbookXml(sheets);
assert.match(legacyExcel, /ss:Name="Dossiers"/);
assert.match(legacyExcel, /ss:Name="Companies"/);
assert.match(legacyExcel, /ss:Name="Ownership"/);

const workbook = xlsxWorkbook([
  {name:"Dossiers",rows:dossierExportRows(dossiers)},
  {name:"Companies",rows:[{Company:"Company"}]},
  {name:"Ownership/Control",rows:[{Person:"=HYPERLINK(\"https://example.com\")"}]}
]);
assert.ok(workbook instanceof Uint8Array, "XLSX is returned as binary bytes.");
assert.equal(workbook[0], 0x50, "ZIP local-header signature begins with P.");
assert.equal(workbook[1], 0x4b, "ZIP local-header signature begins with K.");

const read16 = (bytes, offset) => bytes[offset] | (bytes[offset + 1] << 8);
const read32 = (bytes, offset) => (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
const decoder = new TextDecoder();
const entries = new Map();
let offset = 0;
while (offset + 30 < workbook.length && read32(workbook, offset) === 0x04034b50) {
  const nameLength = read16(workbook, offset + 26);
  const extraLength = read16(workbook, offset + 28);
  const dataLength = read32(workbook, offset + 18);
  const nameStart = offset + 30;
  const dataStart = nameStart + nameLength + extraLength;
  const name = decoder.decode(workbook.slice(nameStart, nameStart + nameLength));
  entries.set(name, decoder.decode(workbook.slice(dataStart, dataStart + dataLength)));
  offset = dataStart + dataLength;
}
assert.ok(entries.has("[Content_Types].xml"));
assert.ok(entries.has("_rels/.rels"));
assert.ok(entries.has("xl/workbook.xml"));
assert.ok(entries.has("xl/styles.xml"));
assert.ok(entries.has("xl/worksheets/sheet1.xml"));
assert.ok(entries.has("xl/worksheets/sheet2.xml"));
assert.ok(entries.has("xl/worksheets/sheet3.xml"));
assert.match(entries.get("xl/workbook.xml"), /name="Dossiers"/);
assert.match(entries.get("xl/workbook.xml"), /name="Companies"/);
assert.match(entries.get("xl/workbook.xml"), /name="Ownership_Control"/);
assert.match(entries.get("xl/worksheets/sheet3.xml"), /&apos;=HYPERLINK/);
assert.match(entries.get("[Content_Types].xml"), /application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet\.main\+xml/);

console.log("RICHLIST Premium export tests passed, including native XLSX ZIP/Open XML package checks.");

for (const env of [
  {PREMIUM_FEATURES_LIVE:"false",PREMIUM_REPORTS_LIVE:"false"},
  {PREMIUM_FEATURES_LIVE:"true",PREMIUM_REPORTS_LIVE:"false"},
  {PREMIUM_FEATURES_LIVE:"false",PREMIUM_REPORTS_LIVE:"true"}
]) {
  const response = await premiumExportsEndpoint({
    request: new Request("https://richlist.pages.dev/api/premium/exports?dataset=profiles&format=xlsx"),
    env
  });
  assert.equal(response.status, 503, "Both Premium release gates must remain required before download.");
}
