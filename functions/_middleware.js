import { buildSiteShell } from "./_lib/site-shell.js";

function routeGroup(pathname) {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length < 2 || parts[0] !== "api") return "/api/other";
  const root = parts[1];
  if (root === "intelligence") return "/api/intelligence/" + String(parts[2] || "index");
  if (root === "admin") return "/api/admin/" + String(parts[2] || "index");
  if (root === "auth") return "/api/auth/" + String(parts[2] || "index");
  if (root === "billing") return "/api/billing/" + String(parts[2] || "index");
  if (root === "follows") return parts[2] === "count" ? "/api/follows/count" : "/api/follows";
  if (root === "premium") return "/api/premium/" + String(parts[2] || "index");
  return "/api/" + root;
}

// Bump this token whenever a public static JS/CSS asset changes. HTML responses
// automatically receive URLs carrying this value, so only immutable URLs get a one-year TTL.
export const STATIC_ASSET_CACHE_VERSION = "20270101-3";

export function versionStaticAssetUrl(assetUrl, baseUrl) {
  const value = String(assetUrl || "").trim();
  if (!value) return value;

  try {
    const parsed = new URL(value, baseUrl);
    const base = new URL(baseUrl);
    if (parsed.origin !== base.origin) return value;

    const isStylesheet = parsed.pathname === "/styles.css";
    const isAssetStylesheet = parsed.pathname.startsWith("/assets/") && /\.css$/i.test(parsed.pathname);
    const isAssetScript = parsed.pathname.startsWith("/assets/") && /\.(?:m?js)$/i.test(parsed.pathname);
    if (!isStylesheet && !isAssetStylesheet && !isAssetScript) return value;

    parsed.searchParams.set("v", STATIC_ASSET_CACHE_VERSION);
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return value;
  }
}

export function applyStaticAssetCachePolicy(response, pathname, method, search = "") {
  const requestMethod = String(method || "GET").toUpperCase();
  if (requestMethod !== "GET" && requestMethod !== "HEAD") return response;
  if (response.status !== 200) return response;
  if (response.headers.has("set-cookie")) return response;
  const existingCacheControl = String(response.headers.get("cache-control") || "").toLowerCase();
  if (/(?:^|,)\s*(?:private|no-store)\b/.test(existingCacheControl)) return response;

  const assetPath = String(pathname || "/").split("?")[0];
  const contentType = String(response.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("text/html")) return response;

  const query = new URLSearchParams(String(search || "").replace(/^\?/, ""));
  const hasCurrentAssetVersion = query.get("v") === STATIC_ASSET_CACHE_VERSION;

  let cacheControl = null;
  if (assetPath.startsWith("/assets/library/people/")) {
    // Portrait URLs are independently content-versioned by their SHA-256 query value.
    cacheControl = "public, max-age=31536000, immutable";
  } else if ((assetPath.startsWith("/assets/") || assetPath === "/styles.css") && hasCurrentAssetVersion) {
    cacheControl = "public, max-age=31536000, immutable";
  } else if (assetPath.startsWith("/assets/") || assetPath === "/styles.css") {
    // Unversioned asset URLs retain a short revalidation window.
    cacheControl = "public, max-age=86400, stale-while-revalidate=604800";
  }

  if (!cacheControl) return response;

  const headers = new Headers(response.headers);
  headers.set("cache-control", cacheControl);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

function applyCachePolicy(response, pathname, method) {
  const headers = new Headers(response.headers);
  const isPrivate = /^\/api\/(admin|auth|billing|follows|premium|config)(\/|$)/.test(pathname);
  if (isPrivate || method !== "GET") {
    headers.set("cache-control", "no-store");
  } else if (!headers.has("cache-control")) {
    headers.set("cache-control", pathname.startsWith("/api/intelligence/")
      ? "public, max-age=30, s-maxage=60, stale-while-revalidate=300"
      : "no-store");
  }
  return headers;
}

async function recordMetric(env, minuteStart, route, method, status, duration) {
  // Keep telemetry dormant until migration 0006 has been applied and the owner opts in.
  if (env.API_METRICS_ENABLED !== "true" || !env.INTELDB) return;
  await env.INTELDB.prepare(
    "INSERT INTO intel_api_metrics (minute_start,route_key,method,status_code,request_count,total_duration_ms,max_duration_ms) " +
    "VALUES (?,?,?, ?,1,?,?) " +
    "ON CONFLICT(minute_start,route_key,method,status_code) DO UPDATE SET " +
    "request_count=request_count+1,total_duration_ms=total_duration_ms+excluded.total_duration_ms," +
    "max_duration_ms=MAX(max_duration_ms,excluded.max_duration_ms)"
  ).bind(minuteStart,route,method,status,duration,duration).run();
}

async function removedProfileResponse(pathname, env) {
  if (!env.INTELDB) return null;
  const match = String(pathname || "").match(/^\/(?:hi\/)?([a-z0-9]+(?:-[a-z0-9]+)*)(?:\.html)?\/?$/i);
  if (!match) return null;
  const slug = match[1].toLowerCase();
  try {
    const record = await env.INTELDB.prepare(
      "SELECT status FROM intel_live_record_overrides WHERE record_type='person' AND record_key=? LIMIT 1"
    ).bind(slug).first();
    if (record?.status !== "deleted") return null;
    return new Response(
      "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"robots\" content=\"noindex,nofollow\"><title>Profile unavailable — RICHLIST</title><body><main><h1>Profile unavailable</h1><p>This profile is no longer published on RICHLIST.</p><a href=\"/\">Return to RICHLIST</a></main></body></html>",
      { status:410, headers:{ "content-type":"text/html; charset=utf-8", "cache-control":"no-store", "x-robots-tag":"noindex, nofollow" } }
    );
  } catch {
    // If the additive migration is unavailable, keep the existing static route intact.
    return null;
  }
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const method = context.request.method.toUpperCase();
  if (!url.pathname.startsWith("/api/")) {
    if ((url.pathname === "/hi" || url.pathname.startsWith("/hi/")) &&
        (method === "GET" || method === "HEAD")) {
      let targetPath = url.pathname === "/hi" ? "/" : url.pathname.slice(3);
      if (targetPath === "/index" || targetPath === "/index.html") targetPath = "/";
      if (targetPath.endsWith(".html")) targetPath = targetPath.slice(0, -5);
      if (!targetPath.startsWith("/")) targetPath = "/" + targetPath;
      if (!targetPath) targetPath = "/";
      const target = new URL(url.href);
      target.pathname = targetPath || "/";
      return new Response(null, {
        status: 301,
        headers: {
          location: target.toString(),
          "cache-control": "public, max-age=86400",
          "x-robots-tag": "noindex"
        }
      });
    }
    const removedProfile = await removedProfileResponse(url.pathname,context.env);
    if (removedProfile) return removedProfile;
    const response = await context.next();
    if (method !== "GET" ||
        !String(response.headers.get("content-type") || "").toLowerCase().includes("text/html")) {
      return applyStaticAssetCachePolicy(response, url.pathname, method, url.search);
    }

    const shell = buildSiteShell();
    return new HTMLRewriter()
      .on("script[src]", {
        element(element) {
          const original = element.getAttribute("src");
          if (!original) return;
          const versioned = versionStaticAssetUrl(original, url.href);
          if (versioned !== original) element.setAttribute("src", versioned);
        }
      })
      .on("a[href]", {
        element(element) {
          const href = String(element.getAttribute("href") || "");
          if (!href) return;
          try {
            const target = new URL(href, url.href);
            const isSiteOrigin = target.origin === url.origin ||
              target.origin === "https://richlist.pages.dev";
            if (isSiteOrigin &&
                (target.pathname === "/hi" || target.pathname.startsWith("/hi/"))) {
              element.remove();
            }
          } catch {
            // Preserve malformed or non-resolvable evidence links rather than deleting them.
          }
        }
      })
      .on("link[href]", {
        element(element) {
          const hreflang = String(element.getAttribute("hreflang") || "").toLowerCase();
          if (hreflang === "hi-in" || hreflang === "x-default") {
            element.remove();
            return;
          }
          const original = element.getAttribute("href");
          if (!original) return;
          const versioned = versionStaticAssetUrl(original, url.href);
          if (versioned !== original) element.setAttribute("href", versioned);
        }
      })
      .on("header.site-header", {
        element(element) {
          element.remove();
        }
      })
      .on("footer.site-footer", {
        element(element) {
          element.remove();
        }
      })
      .on("head", {
        element(element) {
          const currencyScript = versionStaticAssetUrl("/assets/currency-display.js", url.href);
          const shellStyles = versionStaticAssetUrl("/assets/site-shell.css", url.href);
          const shellScript = versionStaticAssetUrl("/assets/site-shell.js", url.href);
          element.append(
            '<link rel="stylesheet" href="' + shellStyles + '">' +
            '<script type="module" src="' + currencyScript + '"></script>' +
            '<script type="module" src="' + shellScript + '"></script>',
            { html: true }
          );
        }
      })
      .on("body", {
        element(element) {
          element.prepend(shell.header, { html: true });
          element.append(shell.footer, { html: true });
        }
      })
      .transform(response);
  }

  const started = Date.now();
  const route = routeGroup(url.pathname);
  let response;
  try {
    response = await context.next();
  } catch (error) {
    const duration = Math.max(0, Date.now() - started);
    const promise = recordMetric(context.env, Math.floor(Date.now() / 60000) * 60, route, method, 500, duration).catch(() => {});
    if (typeof context.waitUntil === "function") context.waitUntil(promise);
    throw error;
  }

  const duration = Math.max(0, Date.now() - started);
  const headers = applyCachePolicy(response, url.pathname, method);
  headers.set("x-richlist-duration-ms", String(duration));
  const monitored = new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });

  const promise = recordMetric(
    context.env,
    Math.floor(Date.now() / 60000) * 60,
    route,
    method,
    response.status,
    duration
  ).catch(() => {});
  if (typeof context.waitUntil === "function") context.waitUntil(promise);

  return monitored;
}
