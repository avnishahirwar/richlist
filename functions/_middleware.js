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

export function applyStaticAssetCachePolicy(response, pathname, method) {
  const requestMethod = String(method || "GET").toUpperCase();
  if (requestMethod !== "GET" && requestMethod !== "HEAD") return response;
  if (response.status !== 200) return response;
  if (response.headers.has("set-cookie")) return response;
  const existingCacheControl = String(response.headers.get("cache-control") || "").toLowerCase();
  if (/(?:^|,)\\s*(?:private|no-store)\\b/.test(existingCacheControl)) return response;

  const assetPath = String(pathname || "/").split("?")[0];
  const contentType = String(response.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("text/html")) return response;

  let cacheControl = null;
  if (assetPath.startsWith("/assets/library/people/")) {
    // Keep this in sync with the one-year portrait rule in the Cloudflare Pages _headers file.
    cacheControl = "public, max-age=31536000, immutable";
  } else if (assetPath.startsWith("/assets/") || assetPath === "/styles.css") {
    // Static assets without content-hashed filenames use a shorter revalidation window.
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

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (!url.pathname.startsWith("/api/")) {
    const method = context.request.method.toUpperCase();
    const response = await context.next();
    if (method !== "GET" ||
        !String(response.headers.get("content-type") || "").toLowerCase().includes("text/html")) {
      return applyStaticAssetCachePolicy(response, url.pathname, method);
    }

    return new HTMLRewriter()
      .on("head", {
        element(element) {
          element.append('<script type="module" src="/assets/currency-display.js?v=1"></script>', { html: true });
        }
      })
      .transform(response);
  }

  const started = Date.now();
  const method = context.request.method.toUpperCase();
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
