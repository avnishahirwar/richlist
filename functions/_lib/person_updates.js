const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validPersonSlug(value) {
  return typeof value === "string" && value.length >= 2 &&
    value.length <= 100 && SLUG_RE.test(value);
}

export function safeHttpsUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname ? url.href : null;
  } catch {
    return null;
  }
}

function cleanText(value, maxLength, fallback = "") {
  if (typeof value !== "string") return fallback;
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim().slice(0, maxLength);
}

function validIsoDateTime(value) {
  if (typeof value !== "string" || !/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return false;
  return Number.isFinite(Date.parse(value));
}

export function validatePersonEvent(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "A valid event object is required." };
  }

  const personSlug = cleanText(body.personSlug, 100);
  const title = cleanText(body.title, 180);
  const description = cleanText(body.description, 2000);
  const startsAt = cleanText(body.startsAt, 40);
  const endsAt = cleanText(body.endsAt, 40);
  const timeZone = cleanText(body.timeZone || "UTC", 80, "UTC");
  const venue = cleanText(body.venue, 160);
  const location = cleanText(body.location, 160);
  const eventUrl = safeHttpsUrl(body.eventUrl);
  const sourceName = cleanText(body.sourceName, 120);
  const sourceUrl = safeHttpsUrl(body.sourceUrl);
  const status = body.status || "draft";

  if (!validPersonSlug(personSlug)) return { error: "A valid person slug is required." };
  if (title.length < 4) return { error: "Event title must contain at least four characters." };
  if (!validIsoDateTime(startsAt)) return { error: "Event start must be an ISO date-time with a timezone." };
  if (endsAt && (!validIsoDateTime(endsAt) || Date.parse(endsAt) <= Date.parse(startsAt))) {
    return { error: "Event end must be later than its start and include a timezone." };
  }
  if (!eventUrl) return { error: "The official event URL must use HTTPS." };
  if (!sourceName || !sourceUrl) return { error: "A named verification source and HTTPS source URL are required." };
  if (eventUrl && sourceUrl === eventUrl) return { error: "The verification source URL must be separate from the official event URL." };
  if (!["draft", "published", "cancelled"].includes(status)) return { error: "Invalid event status." };

  try {
    new Intl.DateTimeFormat("en", { timeZone }).format(new Date(startsAt));
  } catch {
    return { error: "A valid IANA time zone is required." };
  }

  return {
    event: {
      personSlug, title, description, startsAt,
      endsAt: endsAt || null,
      timeZone, venue, location, eventUrl, sourceName, sourceUrl, status
    }
  };
}

export function normalizeGdeltArticles(payload, limit = 15) {
  const source = Array.isArray(payload?.articles) ? payload.articles : [];
  const seen = new Set();
  const articles = [];

  for (const item of source) {
    const url = safeHttpsUrl(item?.url);
    const title = cleanText(item?.title, 300);
    if (!url || title.length < 8 || seen.has(url)) continue;
    seen.add(url);

    let indexedAt = null;
    const rawDate = cleanText(item?.seendate, 24);
    if (/^\d{8}T\d{6}Z$/.test(rawDate)) {
      indexedAt = rawDate.slice(0, 4) + "-" + rawDate.slice(4, 6) + "-" +
        rawDate.slice(6, 8) + "T" + rawDate.slice(9, 11) + ":" +
        rawDate.slice(11, 13) + ":" + rawDate.slice(13, 15) + "Z";
    }

    let domain = cleanText(item?.domain, 120);
    if (!domain) {
      try { domain = new URL(url).hostname.replace(/^www\./, ""); } catch { domain = ""; }
    }

    articles.push({
      id: url,
      title,
      url,
      indexedAt,
      domain,
      language: cleanText(item?.language, 20),
      sourceCountry: cleanText(item?.sourcecountry, 60)
    });
    if (articles.length >= Math.max(1, Math.min(50, limit))) break;
  }

  return articles;
}


export function normalizeNewsCatcherArticles(payload, limit = 15) {
  const source = Array.isArray(payload?.results) ? payload.results : [];
  const seen = new Set();
  const articles = [];

  for (const item of source) {
    const url = safeHttpsUrl(item?.url);
    const title = cleanText(item?.title, 300);
    if (!url || title.length < 8 || seen.has(url)) continue;
    seen.add(url);

    const rawPublishedAt = cleanText(item?.published_at, 64);
    const publishedAt = rawPublishedAt && Number.isFinite(Date.parse(rawPublishedAt))
      ? new Date(rawPublishedAt).toISOString()
      : null;
    let domain = cleanText(item?.source?.domain, 120);
    if (!domain) {
      try { domain = new URL(url).hostname.replace(/^www\\./, ""); } catch { domain = ""; }
    }

    articles.push({
      id: cleanText(item?.id, 180) || url,
      title,
      url,
      publishedAt,
      sourceName: cleanText(item?.source?.name, 120) || domain,
      domain,
      language: cleanText(item?.language, 20)
    });
    if (articles.length >= Math.max(1, Math.min(50, limit))) break;
  }

  return articles;
}
