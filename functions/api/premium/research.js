import { json } from "../../_lib/auth.js";
import { requirePremium } from "../../_lib/premium_access.js";

export async function onRequestGet({ request, env }) {
  const access = await requirePremium(request, env, "PREMIUM_RESEARCH_LIVE");
  if (access.response) return access.response;

  try {
    const base = new URL(request.url);
    const [dossierResponse, companyResponse] = await Promise.all([
      fetch(new URL("/data/dossiers.json", base), { headers: { accept: "application/json" } }),
      fetch(new URL("/data/companies.json", base), { headers: { accept: "application/json" } })
    ]);
    if (!dossierResponse.ok || !companyResponse.ok) {
      return json({ error: "Research content is temporarily unavailable." }, 503);
    }
    const [dossiers, companies] = await Promise.all([dossierResponse.json(), companyResponse.json()]);
    return json({
      ok: true,
      asOf: "2026-12-27",
      dossiers,
      companies,
      reportsEnabled: env.PREMIUM_REPORTS_LIVE === "true"
    });
  } catch {
    return json({ error: "Research content could not be loaded." }, 503);
  }
}
