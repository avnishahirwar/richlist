const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateWatchlistName(value) {
  if (typeof value !== "string" || /[\u0000-\u001f\u007f]/.test(value)) return null;
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 60) return null;
  return name;
}

export function validateWatchlistItem(value) {
  if (!value || typeof value !== "object") return null;
  const itemType = value.itemType;
  const slug = typeof value.slug === "string" ? value.slug.trim() : "";
  const note = typeof value.note === "string" ? value.note.trim().slice(0, 200) : "";
  if (!["billionaire", "company"].includes(itemType) || !SLUG_RE.test(slug)) return null;
  return { itemType, slug, note };
}

export function isValidWatchlistId(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
