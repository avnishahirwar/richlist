const SOURCE_ROOT = "https://raw.githubusercontent.com/komed3/rtb-api/main/api";
const SOURCE_REPOSITORY = "https://github.com/komed3/rtb-api";
const FORBES_URL = "https://www.forbes.com/real-time-billionaires/";

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": status === 200
        ? "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400"
        : "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

async function readSource(path, cacheTtl) {
  const response = await fetch(SOURCE_ROOT + "/" + path, {
    headers: { accept: "application/json, text/plain;q=0.9" },
    cf: { cacheTtl, cacheEverything: true }
  });
  if (!response.ok) throw new Error("Upstream source returned " + response.status);
  return response.text();
}

function validRecord(item) {
  return item &&
    Number.isInteger(Number(item.rank)) &&
    Number(item.rank) > 0 &&
    typeof item.uri === "string" &&
    typeof item.name === "string" &&
    Number.isFinite(Number(item.networth));
}

export async function onRequestGet() {
  try {
    const date = (await readSource("latest", 3600)).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error("The upstream latest-date value is invalid.");
    }

    const [rawList, upstreamUpdatedAt] = await Promise.all([
      readSource("list/rtb/" + date, 86400),
      readSource("updated", 3600).catch(() => "")
    ]);
    const snapshot = JSON.parse(rawList);
    if (snapshot.date !== date || !Array.isArray(snapshot.list)) {
      throw new Error("The upstream ranking snapshot is incomplete.");
    }

    const allRecords = snapshot.list.filter(validRecord);
    const records = allRecords
      .filter(item => Number(item.rank) <= 100)
      .sort((a, b) => Number(a.rank) - Number(b.rank))
      .slice(0, 100);
    if (records.length !== 100 || new Set(records.map(item => Number(item.rank))).size !== 100) {
      throw new Error("The upstream snapshot does not contain 100 unique top ranks.");
    }

    const indiaRecords = allRecords
      .filter(item => String(item.citizenship || "").toLowerCase() === "in")
      .sort((a, b) => Number(a.rank) - Number(b.rank));
    const indiaTop100 = indiaRecords.slice(0, 100).map((item, index) => ({
      ...item,
      india_rank: index + 1
    }));
    if (indiaTop100.length !== 100) {
      throw new Error("The upstream snapshot does not contain 100 Indian billionaire entries.");
    }

    return jsonResponse({
      ok: true,
      provider: "komed3/rtb-api",
      source_repository: SOURCE_REPOSITORY,
      primary_publisher_url: FORBES_URL,
      license: "MIT",
      source_disclaimer: "The data mirror states that it makes no claim to accuracy or completeness. Its README says the dataset is mostly updated monthly. Treat this as the latest available source snapshot, not a second-by-second feed.",
      source_update_frequency: "Mostly monthly, according to the upstream README",
      as_of_date: date,
      source_updated_at: upstreamUpdatedAt.trim() || null,
      fetched_at: new Date().toISOString(),
      source_billionaire_count: Number(snapshot.count) || allRecords.length,
      world_top_100_count: records.length,
      india_source_record_count: indiaRecords.length,
      india_top_100_count: indiaTop100.length,
      net_worth_unit: "USD million",
      records,
      india_records: indiaTop100
    });
  } catch (error) {
    return jsonResponse({
      ok: false,
      error: "The latest free World ranking snapshot is temporarily unavailable.",
      detail: error instanceof Error ? error.message : "Unknown upstream error"
    }, 503);
  }
}
