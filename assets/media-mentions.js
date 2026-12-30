const TYPES = new Set(["news_report","profile_feature","interview","podcast","ranking","editorial_feature","other"]);
function isoDate(value) {
  if (typeof value !== "string" || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}
function httpsUrl(value) {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}
export function validateMediaMention(item) {
  const errors = [];
  if (!item || typeof item !== "object" || Array.isArray(item)) return ["Mention must be an object."];
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(String(item.mention_id || ""))) errors.push("Invalid mention_id.");
  if (!String(item.publisher || "").trim()) errors.push("Publisher is required.");
  if (!String(item.title || "").trim()) errors.push("Title is required.");
  if (!httpsUrl(item.url)) errors.push("A public HTTPS source URL is required.");
  if (!TYPES.has(item.mention_type)) errors.push("Unsupported mention_type.");
  if (!["verified","reported"].includes(item.evidence_status)) errors.push("Invalid evidence_status.");
  if (!isoDate(item.reviewed_at)) errors.push("reviewed_at must be a valid ISO date.");
  if (item.published_date != null && !isoDate(item.published_date)) errors.push("published_date must be a valid ISO date or null.");
  if (item.summary != null && String(item.summary).length > 800) errors.push("summary exceeds 800 characters.");
  return errors;
}
export function getPublicMediaMentions(profile) {
  const rows = Array.isArray(profile?.media_mentions) ? profile.media_mentions : [];
  const seen = new Set();
  return rows.filter(item => {
    if (validateMediaMention(item).length) return false;
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  }).slice().sort((a,b) => String(b.published_date || "").localeCompare(String(a.published_date || "")));
}
