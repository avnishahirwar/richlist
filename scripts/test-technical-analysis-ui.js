import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const client = fs.readFileSync(path.join(root, "assets", "technical-analysis.js"), "utf8");
const core = fs.readFileSync(path.join(root, "assets", "technical-analysis-core.js"), "utf8");
const api = fs.readFileSync(path.join(root, "functions", "api", "premium", "technical-analysis.js"), "utf8");
const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");

assert.ok(client.includes('fetch("/api/premium/technical-analysis"'));
assert.ok(client.includes('method: "GET"'));
assert.ok(client.includes('credentials: "same-origin"'));
assert.ok(client.includes('cache: "no-store"'));
assert.equal((client.match(/\bfetch\s*\(/g) || []).length, 1,
  "The client may call only the member-access endpoint. Uploaded CSV contents must not be sent to any server endpoint.");
assert.ok(client.includes("await file.text()"), "CSV must be read locally in the browser.");
assert.ok(client.includes("analyzeCsv(text)"), "CSV calculations must be performed locally in the browser.");
assert.ok(!client.includes("FormData"), "The CSV must never be wrapped in an upload form.");
assert.ok(!client.includes("XMLHttpRequest"), "The CSV must never be sent using XMLHttpRequest.");
assert.ok(!client.includes("navigator.sendBeacon"), "The CSV must never be sent using sendBeacon.");
assert.ok(core.includes("export function analyzeCsv(text)"));

assert.ok(api.includes('requirePremium(request, env, "PREMIUM_TECH_ANALYSIS_CSV_LIVE")'),
  "The analysis access API must enforce an active Premium subscription and the dedicated feature gate.");
assert.ok(api.indexOf("requirePremium") < api.indexOf('mode: "user_supplied_csv"'),
  "The API must verify membership before advertising the tool as ready.");
assert.ok(api.includes('processing: "browser_only"'));
assert.ok(api.includes("data_sent_to_server: false"));

for (const [relative, formLabel, description] of [
  ["technical-analysis.html", "Upload historical prices", "CSV headers: Date, Close."],
  ["hi/technical-analysis.html", "ऐतिहासिक कीमतें अपलोड करें", "CSV headers: Date, Close."]
]) {
  const html = fs.readFileSync(path.join(root, relative), "utf8");
  assert.ok(html.includes('<section id="technical-analysis-tool" class="technical-tool" hidden>'),
    relative + " must keep the upload tool hidden before the access check succeeds.");
  assert.ok(html.includes('id="technical-analysis-form"'));
  assert.ok(html.includes('id="technical-csv-file"'));
  assert.ok(html.includes(formLabel));
  assert.ok(html.includes(description));
  assert.ok(html.includes('type="module"') && html.includes("assets/technical-analysis.js"),
    relative + " must load the shared local-analysis controller.");
  assert.ok(/name="robots" content="noindex,nofollow"/i.test(html),
    relative + " must remain noindex while the paid feature is pre-launch.");
}

assert.ok(css.includes(".technical-tool[hidden],.technical-results[hidden]{display:none!important}"),
  "Author CSS must never override the HTML hidden attribute for the Premium workspace.");

console.log("RICHLIST technical-analysis member gate and browser-only privacy tests passed.");
