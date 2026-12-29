import assert from "node:assert/strict";
import {profileExportRows,dossierExportRows,ownershipExportRows,csvFromRows,excelWorkbookXml,researchExportSheets} from "../functions/_lib/premium_exports.js";
const p=profileExportRows([{slug:"one",name:"=IMPORTXML()",status:"published",sources:[{title:"Source",url:"https://example.com"}]},{name:"Draft",status:"draft"}]);
assert.equal(p.length,1);assert.match(csvFromRows(p),/'=IMPORTXML/);assert.match(csvFromRows(p),/https:\/\/example\.com/);
assert.ok(csvFromRows(p).startsWith("\uFEFF"));
const d=[{name:"Person",executive_snapshot:"Summary",research_sections:[{title:"Stake",body:"public"}]}],c=[{name:"Company",connections:[{person_name:"Person",relationship:"Founder"}]}];
assert.equal(dossierExportRows(d).length,1);assert.equal(ownershipExportRows(c).length,1);
const x=excelWorkbookXml(researchExportSheets(d,c));assert.match(x,/ss:Name="Dossiers"/);assert.match(x,/ss:Name="Companies"/);assert.match(x,/ss:Name="Ownership"/);console.log("RICHLIST Premium export tests passed.");
