import { json } from "../../_lib/auth.js";
import { requirePremium } from "../../_lib/premium_access.js";
import { renderProfilePdfHtml } from "../../_lib/profile_pdf.js";

async function loadJson(origin, path) {
  const response = await fetch(new URL(path, origin), {
    headers: { accept: "application/json" }
  });
  if (!response.ok) throw new Error("Profile research data is unavailable.");
  return response.json();
}

export async function onRequestGet({ request, env }) {
  const access = await requirePremium(request, env, "PREMIUM_REPORTS_LIVE");
  if (access.response) return access.response;

  const url = new URL(request.url);
  const slug = url.searchParams.get("slug") || "";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return json({ error: "A valid published profile is required." }, 400);
  }

  try {
    const [profiles, dossiers] = await Promise.all([
      loadJson(url.origin, "/data/billionaires.json"),
      loadJson(url.origin, "/data/dossiers.json")
    ]);
    const profile = Array.isArray(profiles)
      ? profiles.find(item => item && item.slug === slug && item.status === "published")
      : null;
    if (!profile) return json({ error: "This published profile could not be found." }, 404);
    const dossier = Array.isArray(dossiers)
      ? dossiers.find(item => item && item.slug === slug)
      : null;

    const html = renderProfilePdfHtml(profile, dossier || null);
    return new Response(html, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "content-disposition": 'inline; filename="richlist-' + slug + '.html"',
        "cache-control": "private, no-store, max-age=0",
        "pragma": "no-cache",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
      }
    });
  } catch (error) {
    return json({ error: error.message || "The profile PDF could not be prepared." }, 503);
  }
}
