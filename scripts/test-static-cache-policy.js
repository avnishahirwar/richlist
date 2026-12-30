import assert from "node:assert/strict";
import {
  applyStaticAssetCachePolicy,
  STATIC_ASSET_CACHE_VERSION,
  versionStaticAssetUrl
} from "../functions/_middleware.js";

const portraitResponse = new Response("portrait", {
  headers: { "content-type": "image/webp", etag: '"portrait-v1"' }
});
const cachedPortrait = applyStaticAssetCachePolicy(
  portraitResponse,
  "/assets/library/people/julia-koch-family/portrait.webp",
  "GET"
);
assert.equal(
  cachedPortrait.headers.get("cache-control"),
  "public, max-age=31536000, immutable",
  "First-party portrait assets should receive a one-year immutable cache lifetime."
);
assert.equal(
  cachedPortrait.headers.get("etag"),
  '"portrait-v1"',
  "The original ETag should be preserved when cache headers are added."
);

for (const variant of ["portrait-128.webp", "portrait-320.webp"]) {
  const cachedVariant = applyStaticAssetCachePolicy(
    new Response("portrait derivative", { headers: { "content-type": "image/webp" } }),
    "/assets/library/people/julia-koch-family/" + variant,
    "GET"
  );
  assert.equal(
    cachedVariant.headers.get("cache-control"),
    "public, max-age=31536000, immutable",
    variant + " must receive the same one-year immutable cache lifetime as the original portrait."
  );
}

const jsResponse = new Response("script", {
  headers: { "content-type": "text/javascript" }
});
const cachedJs = applyStaticAssetCachePolicy(jsResponse, "/assets/directory-tools.js", "GET");
assert.equal(
  cachedJs.headers.get("cache-control"),
  "public, max-age=86400, stale-while-revalidate=604800",
  "Regular static assets should use a one-day browser cache with stale-while-revalidate."
);

const cssResponse = new Response("css", { headers: { "content-type": "text/css" } });
assert.equal(
  applyStaticAssetCachePolicy(cssResponse, "/styles.css", "GET").headers.get("cache-control"),
  "public, max-age=86400, stale-while-revalidate=604800",
  "Unversioned stylesheet URLs should keep the short revalidation policy."
);

const immutableCacheControl = "public, max-age=31536000, immutable";
const versionedJs = applyStaticAssetCachePolicy(
  new Response("script", { headers: { "content-type": "text/javascript" } }),
  "/assets/directory-tools.js",
  "GET",
  "?v=" + STATIC_ASSET_CACHE_VERSION
);
assert.equal(
  versionedJs.headers.get("cache-control"),
  immutableCacheControl,
  "Versioned JavaScript assets should receive a one-year immutable cache lifetime."
);

const versionedShellCss = applyStaticAssetCachePolicy(
  new Response("css", { headers: { "content-type": "text/css" } }),
  "/assets/site-shell.css",
  "GET",
  "?v=" + STATIC_ASSET_CACHE_VERSION
);
assert.equal(
  versionedShellCss.headers.get("cache-control"),
  immutableCacheControl,
  "Versioned shared-shell styles should receive a one-year immutable cache lifetime."
);
const versionedCss = applyStaticAssetCachePolicy(
  new Response("css", { headers: { "content-type": "text/css" } }),
  "/styles.css",
  "GET",
  "?v=" + STATIC_ASSET_CACHE_VERSION
);
assert.equal(
  versionedCss.headers.get("cache-control"),
  immutableCacheControl,
  "Versioned stylesheets should receive a one-year immutable cache lifetime."
);

assert.equal(
  versionStaticAssetUrl("./styles.css", "https://richlist.pages.dev/"),
  "/styles.css?v=" + STATIC_ASSET_CACHE_VERSION,
  "Relative stylesheet URLs should receive the current asset version."
);
assert.equal(
  versionStaticAssetUrl("/assets/directory-tools.js?mode=compact", "https://richlist.pages.dev/"),
  "/assets/directory-tools.js?mode=compact&v=" + STATIC_ASSET_CACHE_VERSION,
  "Static script URLs should retain existing parameters and receive the current version."
);

assert.equal(
  versionStaticAssetUrl("/assets/site-shell.css", "https://richlist.pages.dev/"),
  "/assets/site-shell.css?v=" + STATIC_ASSET_CACHE_VERSION,
  "Shared-shell styles should receive the current static asset version."
);
assert.equal(
  versionStaticAssetUrl("https://cdn.example.com/app.js", "https://richlist.pages.dev/"),
  "https://cdn.example.com/app.js",
  "External scripts should not be rewritten."
);
assert.equal(
  versionStaticAssetUrl("./about.html", "https://richlist.pages.dev/"),
  "./about.html",
  "Non-static document links should not be rewritten."
);

const headResponse = new Response(null, { headers: { "content-type": "image/webp" } });
assert.equal(
  applyStaticAssetCachePolicy(headResponse, "/assets/library/people/julia-koch-family/portrait.webp", "HEAD")
    .headers.get("cache-control"),
  "public, max-age=31536000, immutable",
  "HEAD requests should receive the same static asset cache policy."
);

const unchangedCases = [
  [new Response("html", { headers: { "content-type": "text/html" } }), "/index.html", "GET"],
  [new Response("json", { headers: { "content-type": "application/json" } }), "/data/billionaires.json", "GET"],
  [new Response("api", { headers: { "content-type": "application/json" } }), "/api/intelligence/people", "GET"],
  [new Response("post", { headers: { "content-type": "image/webp" } }), "/assets/photo.webp", "POST"],
  [new Response("missing", { status: 404, headers: { "content-type": "image/webp" } }), "/assets/photo.webp", "GET"],
  [new Response(null, { status: 304 }), "/assets/photo.webp", "GET"],
  [new Response("private", { headers: { "content-type": "image/webp", "cache-control": "private, no-store" } }), "/assets/photo.webp", "GET"],
  [new Response("cookie", { headers: { "content-type": "image/webp", "set-cookie": "session=secret; HttpOnly" } }), "/assets/photo.webp", "GET"]
];
for (const [response, pathname, method] of unchangedCases) {
  assert.equal(
    applyStaticAssetCachePolicy(response, pathname, method),
    response,
    pathname + " should remain outside the static asset cache override."
  );
}

console.log("RICHLIST Pages Functions static cache policy checks passed.");
