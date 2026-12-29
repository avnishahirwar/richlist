import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import {
  versionHtmlAssetUrls,
  versionHtmlFiles
} from "./lib/static-asset-versioning.js";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "richlist-static-assets-"));
try {
  fs.mkdirSync(path.join(root, "assets"), { recursive: true });
  fs.writeFileSync(path.join(root, "styles.css"), "body { color: #111; }");
  fs.writeFileSync(path.join(root, "app.js"), "console.log('richlist');");
  fs.writeFileSync(path.join(root, "assets", "directory-tools.js"), "export const version = 1;");
  fs.writeFileSync(path.join(root, "assets", "profile-ranking-data.js"), "export const rows = [];");
  fs.writeFileSync(path.join(root, "assets", "today-data.js"), "export const today = [];");
  fs.writeFileSync(path.join(root, "assets", "today.js"), 'import { today } from "./today-data.js";\\nexport { today };');
  fs.writeFileSync(path.join(root, "app.js"), 'import("/assets/profile-ranking-data.js");');
  fs.writeFileSync(path.join(root, "index.html"), [
    '<link rel="preload" href="./styles.css" as="style">',
    '<noscript><link rel="stylesheet" href="./styles.css"></noscript>',
    '<script src="/assets/directory-tools.js?mode=compact"></script>',
    '<script src="./app.js" defer></script>',
    '<script src="https://cdn.example.com/vendor.js"></script>',
    '<img src="/assets/logo.svg" alt="logo">'
  ].join("\n"));

  const digest = file => createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 16);
  const cssHash = digest(path.join(root, "styles.css"));
  const jsPath = path.join(root, "assets", "directory-tools.js");
  const jsHash = digest(jsPath);
  const appHash = digest(path.join(root, "app.js"));

  const files = [path.join(root, "index.html")];
  const first = versionHtmlFiles(files, root);
  assert.equal(first.filesChecked, 1);
  assert.equal(first.filesChanged, 1);
  assert.equal(first.assetReferencesVersioned, 4);

  let html = fs.readFileSync(files[0], "utf8");
  assert.ok(html.includes('./styles.css?v=' + cssHash) || html.includes('/styles.css?v=' + cssHash));
  assert.ok(html.includes('/assets/directory-tools.js?mode=compact&amp;v=' + jsHash));
  const appHash = digest(path.join(root, "app.js"));
  assert.ok(html.includes('/app.js?v=' + appHash));
  assert.ok(html.includes('https://cdn.example.com/vendor.js'));
  assert.ok(html.includes('/assets/logo.svg'));
  assert.equal((html.match(/styles\.css\?v=/g) || []).length, 2);

  const second = versionHtmlFiles(files, root);
  assert.equal(second.filesChanged, 0, "The build-time rewrite must be idempotent.");
  assert.equal(second.assetReferencesVersioned, 0);

  fs.writeFileSync(jsPath, "export const version = 2;");
  const updatedJsHash = digest(jsPath);
  const third = versionHtmlFiles(files, root);
  assert.equal(third.filesChanged, 1, "Changing an asset must change the HTML cache-busting URL.");
  html = fs.readFileSync(files[0], "utf8");
  assert.ok(html.includes('mode=compact&amp;v=' + updatedJsHash));
  assert.ok(!html.includes('mode=compact&amp;v=' + jsHash));

  const appSource = fs.readFileSync(path.join(root, "app.js"), "utf8");
  const rankingHash = digest(path.join(root, "assets", "profile-ranking-data.js"));
  assert.ok(appSource.includes('/assets/profile-ranking-data.js?v=' + rankingHash),
    "Dynamic JavaScript imports must receive content-versioned URLs.");
  const todaySource = fs.readFileSync(path.join(root, "assets", "today.js"), "utf8");
  const todayDataHash = digest(path.join(root, "assets", "today-data.js"));
  assert.ok(todaySource.includes('./today-data.js?v=' + todayDataHash),
    "Static JavaScript module imports must receive content-versioned URLs.");

  const rewritten = versionHtmlAssetUrls(
    '<script src="../assets/directory-tools.js"></script>',
    "https://richlist.pages.dev/hi/profile.html",
    pathname => pathname === "/assets/directory-tools.js" ? "0123456789abcdef" : null
  );
  assert.ok(rewritten.html.includes('/assets/directory-tools.js?v=0123456789abcdef'),
    "Nested HTML pages must resolve shared root assets correctly.");
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}

console.log("RICHLIST build-time static asset fingerprint checks passed.");
