const val=x=>Array.isArray(x)?x.join("; "):x&&typeof x==="object"?JSON.stringify(x):x==null?"":String(x);
const safe=x=>{const s=val(x);return /^[\s]*[=+\-@\t\r]/.test(s)?"'"+s:s;};
const sourceList=x=>(x||[]).map(s=>(s.title||s.publisher||"Source")+" — "+(s.url||"")).join(" | ");
export function profileExportRows(items){return (Array.isArray(items)?items:[]).filter(p=>p&&p.status==="published").map(p=>({"Profile name":p.name,"Profile URL":p.slug?"https://richlist.pages.dev/"+p.slug:"",Country:p.country,Gender:p.gender,"Date of birth":p.date_of_birth,Position:p.position,Organisation:p.organization,Industry:p.industry,"Global rank":p.rank_global_2026,"India rank":p.rank_india_2026,"Madhya Pradesh rank":p.regional_rankings?.madhya_pradesh_2026,"Bhopal rank":p.regional_rankings?.bhopal_2026,"Estimated net worth":p.estimated_net_worth,Currency:p.currency,"Valuation date":p.as_of_date,"Wealth scope":p.wealth_scope,"Source of wealth":p.source_of_wealth,"Income status":p.income_status,"Reviewed date":p.reviewed_at,Sources:sourceList(p.sources)}));}
export function dossierExportRows(items){return (items||[]).map(d=>({Person:d.name,Region:d.region,"Profile slug":d.slug,Headline:d.headline,"Estimated net worth":d.estimated_net_worth,Currency:d.currency,"Valuation date":d.valuation_date,"Reviewed date":d.reviewed_at,"Executive snapshot":d.executive_snapshot,"Wealth creation":d.wealth_creation,"Ownership findings":(d.ownership_findings||[]).map(x=>[x.company_slug,x.finding,x.as_of,x.scope,x.interpretation].filter(Boolean).join(" · ")).join("\n\n"),"Research sections":(d.research_sections||[]).map(s=>s.title+": "+s.body).join("\n\n"),Limitations:(d.limitations||[]).join(" | "),Sources:sourceList(d.sources)}));}
export function companyExportRows(items){return (items||[]).map(c=>({Company:c.name,Country:c.country,Industry:c.industry,"Listing status":c.listing,"Business model":c.business_model,"Ownership records":(c.connections||[]).length,Sources:sourceList(c.sources)}));}
export function ownershipExportRows(items){return (items||[]).flatMap(c=>(c.connections||[]).map(x=>({Company:c.name,Industry:c.industry,Person:x.person_name,"Person profile":x.person_slug,Relationship:x.relationship,"Reported position":x.reported_position,Basis:x.basis,"As of":x.as_of,"Interpretation and limits":x.interpretation,"Underlying source":x.source_url})));}
export function csvFromRows(rows){const data=Array.isArray(rows)?rows:[],cols=data.length?Object.keys(data[0]):[],cell=x=>'"'+safe(x).replace(/"/g,'""')+'"';return "\uFEFF"+[cols.map(cell).join(","),...data.map(r=>cols.map(k=>cell(r[k])).join(","))].join("\r\n");}
function xml(x){return Array.from(String(x??"")).filter(ch=>{const n=ch.charCodeAt(0);return n===9||n===10||n===13||n>=32;}).map(ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[ch]||ch)).join("");}
export function excelWorkbookXml(sheets){const content=(sheets||[]).map(s=>{const rows=s.rows||[],cols=rows.length?Object.keys(rows[0]):[],all=[Object.fromEntries(cols.map(k=>[k,k])),...rows],cells=all.map(r=>"<Row>"+cols.map(k=>'<Cell><Data ss:Type="String">'+xml(safe(r[k]))+"</Data></Cell>").join("")+"</Row>").join(""),name=String(s.name||"Data").replace(/[^A-Za-z0-9_]/g,"_").slice(0,31)||"Data";return '<Worksheet ss:Name="'+xml(name)+'"><Table>'+cells+"</Table></Worksheet>";}).join("");return '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet" xmlns:html="http://www.w3.org/TR/REC-html40">'+content+"</Workbook>";}
export function researchExportSheets(dossiers,companies){return [{name:"Dossiers",rows:dossierExportRows(dossiers)},{name:"Companies",rows:companyExportRows(companies)},{name:"Ownership",rows:ownershipExportRows(companies)}];}

// Build a standards-compliant Open XML .xlsx package using ZIP "store" entries.
// This keeps the Cloudflare Pages Function dependency-free and avoids any paid service.
const encoder = new TextEncoder();
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc & 1) ? ((crc >>> 1) ^ 0xedb88320) : (crc >>> 1);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function put16(bytes, offset, value) {
  bytes[offset] = value & 255;
  bytes[offset + 1] = (value >>> 8) & 255;
}
function put32(bytes, offset, value) {
  bytes[offset] = value & 255;
  bytes[offset + 1] = (value >>> 8) & 255;
  bytes[offset + 2] = (value >>> 16) & 255;
  bytes[offset + 3] = (value >>> 24) & 255;
}
function joinBytes(parts) {
  const size = parts.reduce((total, part) => total + part.length, 0);
  const out = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}
function zipStore(entries) {
  const localParts = [], centralParts = [];
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const dosDate = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  let localOffset = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const data = encoder.encode(entry.content);
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length + data.length);
    put32(local, 0, 0x04034b50);
    put16(local, 4, 20);
    put16(local, 6, 0x0800);
    put16(local, 8, 0);
    put16(local, 10, dosTime);
    put16(local, 12, dosDate);
    put32(local, 14, crc);
    put32(local, 18, data.length);
    put32(local, 22, data.length);
    put16(local, 26, name.length);
    put16(local, 28, 0);
    local.set(name, 30);
    local.set(data, 30 + name.length);
    localParts.push(local);

    const central = new Uint8Array(46 + name.length);
    put32(central, 0, 0x02014b50);
    put16(central, 4, 20);
    put16(central, 6, 20);
    put16(central, 8, 0x0800);
    put16(central, 10, 0);
    put16(central, 12, dosTime);
    put16(central, 14, dosDate);
    put32(central, 16, crc);
    put32(central, 20, data.length);
    put32(central, 24, data.length);
    put16(central, 28, name.length);
    put16(central, 30, 0);
    put16(central, 32, 0);
    put16(central, 34, 0);
    put16(central, 36, 0);
    put32(central, 38, 0);
    put32(central, 42, localOffset);
    central.set(name, 46);
    centralParts.push(central);
    localOffset += local.length;
  }
  const centralDirectory = joinBytes(centralParts);
  const end = new Uint8Array(22);
  put32(end, 0, 0x06054b50);
  put16(end, 4, 0);
  put16(end, 6, 0);
  put16(end, 8, entries.length);
  put16(end, 10, entries.length);
  put32(end, 12, centralDirectory.length);
  put32(end, 16, localOffset);
  put16(end, 20, 0);
  return joinBytes([...localParts, centralDirectory, end]);
}
function columnName(number) {
  let n = number, name = "";
  while (n > 0) { const remainder = (n - 1) % 26; name = String.fromCharCode(65 + remainder) + name; n = Math.floor((n - 1) / 26); }
  return name || "A";
}
function safeSheetName(value, index, used) {
  const invalid = ":/\\\\?*[]";
  const base = Array.from(String(value || "Data")).map(ch => invalid.includes(ch) ? "_" : ch).join("").slice(0, 31) || "Data";
  let name = base, suffix = 2;
  while (used.has(name.toLowerCase())) {
    const tail = "_" + suffix++;
    name = base.slice(0, 31 - tail.length) + tail;
  }
  used.add(name.toLowerCase());
  return name;
}
function worksheetXml(sheet) {
  const inputRows = Array.isArray(sheet.rows) ? sheet.rows : [];
  const columns = inputRows.length ? Object.keys(inputRows[0]) : ["No data"];
  const rows = inputRows.length ? inputRows : [{"No data":"No rows available"}];
  const header = Object.fromEntries(columns.map(key => [key, key]));
  const values = [header, ...rows];
  const rowXml = values.map((row, rowIndex) => {
    const rowNumber = rowIndex + 1;
    const cells = columns.map((key, columnIndex) => {
      const reference = columnName(columnIndex + 1) + rowNumber;
      return '<c r="' + reference + '" t="inlineStr"><is><t xml:space="preserve">' + xml(safe(row[key])) + '</t></is></c>';
    }).join("");
    return '<row r="' + rowNumber + '">' + cells + '</row>';
  }).join("");
  const lastColumn = columnName(columns.length);
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<dimension ref="A1:' + lastColumn + values.length + '"/>' +
    '<sheetViews><sheetView workbookViewId="0"/></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="15"/><sheetData>' + rowXml + '</sheetData>' +
    '<autoFilter ref="A1:' + lastColumn + values.length + '"/>' +
    '<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>' +
    '</worksheet>';
}
export function xlsxWorkbook(sheets) {
  const list = Array.isArray(sheets) && sheets.length ? sheets : [{name:"Data",rows:[]}];
  const usedNames = new Set();
  const named = list.map((sheet, index) => ({...sheet, safeName:safeSheetName(sheet.name, index, usedNames)}));
  const overrides = named.map((_, index) => '<Override PartName="/xl/worksheets/sheet' + (index + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("");
  const sheetEntries = named.map((sheet, index) =>
    '<sheet name="' + xml(sheet.safeName) + '" sheetId="' + (index + 1) + '" r:id="rId' + (index + 1) + '"/>'
  ).join("");
  const sheetRelationships = named.map((_, index) =>
    '<Relationship Id="rId' + (index + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (index + 1) + '.xml"/>'
  ).join("");
  const styleId = named.length + 1;
  const relationships = sheetRelationships +
    '<Relationship Id="rId' + styleId + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';
  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + overrides + '</Types>';
  const rootRelationships =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>';
  const workbook =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets>' + sheetEntries + '</sheets></workbook>';
  const workbookRelationships =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + relationships + '</Relationships>';
  const styles =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="1"><xf xfId="0"/></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';
  const entries = [
    {name:"[Content_Types].xml",content:contentTypes},
    {name:"_rels/.rels",content:rootRelationships},
    {name:"xl/workbook.xml",content:workbook},
    {name:"xl/_rels/workbook.xml.rels",content:workbookRelationships},
    {name:"xl/styles.xml",content:styles},
    ...named.map((sheet, index) => ({name:"xl/worksheets/sheet" + (index + 1) + ".xml",content:worksheetXml(sheet)}))
  ];
  return zipStore(entries);
}
