import fs from "node:fs";
import path from "node:path";
import { versionHtmlFiles } from "./lib/static-asset-versioning.js";
import { syncPublishedProfilePagesAndWorldDirectory } from "./sync-published-global-profiles.js";

const ROOT = process.cwd();
const DATA_PATH = path.join(ROOT, "data", "billionaires.json");
const START_MARKER = "<!-- RICHLIST SOCIAL ICONS START -->";
const END_MARKER = "<!-- RICHLIST SOCIAL ICONS END -->";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
})[character]);

function safeHttps(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function sourceItem({ url, title, details = "" }) {
  const href = safeHttps(url);
  if (!href) return "";
  return '<li class="source-item"><a class="source-link" href="' + escapeHtml(href) +
    '" target="_blank" rel="noopener noreferrer nofollow">' + escapeHtml(title || "Public source") +
    "</a>" + (details ? '<div class="profile-meta">' + escapeHtml(details) + "</div>" : "") + "</li>";
}

function platformLabel(platform, hindi) {
  const labels = hindi
    ? { wikipedia: "Wikipedia", facebook: "Facebook", instagram: "Instagram",
        google_knowledge_panel: "Google Knowledge Panel", official_website: "आधिकारिक वेबसाइट",
        linkedin: "LinkedIn", x: "X", twitter: "X", youtube: "YouTube", website: "वेबसाइट" }
    : { wikipedia: "Wikipedia", facebook: "Facebook", instagram: "Instagram",
        google_knowledge_panel: "Google Knowledge Panel", official_website: "Official website",
        linkedin: "LinkedIn", x: "X", twitter: "X", youtube: "YouTube", website: "Website" };
  return labels[platform] || (hindi ? "सार्वजनिक स्रोत" : "Public source");
}

function iconSvg(platform) {
  const icons = {
    facebook: '<path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.4 1.6-1.4h1.7V3.2c-.3 0-1.2-.2-2.5-.2-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.8V21z" fill="currentColor"/>',
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.1" fill="currentColor"/>',
    linkedin: '<path d="M4.9 3.3c-1 0-1.8.8-1.8 1.8s.8 1.8 1.8 1.8 1.8-.8 1.8-1.8-.8-1.8-1.8-1.8zM3.5 8.5h2.9v12H3.5zM9 8.5h2.8v1.6h.1c.4-.8 1.4-1.9 3.5-1.9 3.7 0 4.4 2.4 4.4 5.5v6.8h-2.9v-6c0-1.4 0-3.2-2-3.2s-2.2 1.5-2.2 3.1v6.1H9z" fill="currentColor"/>',
    x: '<path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-7.6L5.3 22H2.1l7.3-8.4L1.5 2H8l4.4 6.9zM17.8 19.7h1.7L7 4.2H5.2z" fill="currentColor"/>',
    twitter: '<path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-7.6L5.3 22H2.1l7.3-8.4L1.5 2H8l4.4 6.9zM17.8 19.7h1.7L7 4.2H5.2z" fill="currentColor"/>',
    youtube: '<rect x="2" y="4.5" width="20" height="15" rx="4" fill="currentColor"/><path d="M10 8.3v7.4l6-3.7z" fill="#090d15"/>',
    website: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 12h17M12 3c2.2 2.4 3.2 5.4 3.2 9s-1 6.6-3.2 9c-2.2-2.4-3.2-5.4-3.2-9s1-6.6 3.2-9z" fill="none" stroke="currentColor" stroke-width="1.5"/>'
  };
  return '<svg class="social-icon-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    (icons[platform] || icons.website) + "</svg>";
}

function setAttribute(tag, name, value) {
  const escaped = escapeHtml(value);
  const pattern = new RegExp("\\b" + name + "=(?:" + String.fromCharCode(34) + "[^" + String.fromCharCode(34) + "]*" + String.fromCharCode(34) + "|'[^']*')", "i");
  if (pattern.test(tag)) return tag.replace(pattern, name + '="' + escaped + '"');
  return tag.replace(/\s*\/?\s*>$/, " " + name + '="' + escaped + '">');
}

function getPortraitSource(profile) {
  const image = profile?.image;
  if (!image?.url || !image.credit || !image.license ||
      !safeHttps(image.license_url) || !safeHttps(image.source_url)) return null;

  const expectedPath = "assets/library/people/" + profile.slug + "/portrait.webp";
  const checksum = String(image.sha256 || "").toLowerCase();
  const version = /^[a-f0-9]{64}$/.test(checksum) ? checksum.slice(0, 12) : "";
  const versionSuffix = version ? "?v=" + version : "";
  const local = image.storage === "first_party_static_asset" &&
    image.local_path === expectedPath &&
    !!version &&
    image.url === "https://richlist.pages.dev/" + expectedPath + versionSuffix;
  if (local) {
    const expectedThumbnailPath = "assets/library/people/" + profile.slug + "/portrait-128.webp";
    const thumbnailHash = String(image.thumbnail_sha256 || "").toLowerCase();
    const thumbnailVersion = /^[a-f0-9]{64}$/.test(thumbnailHash) ? thumbnailHash.slice(0, 12) : "";
    const thumbnailUrl = "https://richlist.pages.dev/" + expectedThumbnailPath +
      (thumbnailVersion ? "?v=" + thumbnailVersion : "");
    const thumbnailValid = image.thumbnail_path === expectedThumbnailPath &&
      image.thumbnail_for_sha256 === checksum &&
      !!thumbnailVersion &&
      image.thumbnail_url === thumbnailUrl;
    const expectedCardPath = "assets/library/people/" + profile.slug + "/portrait-320.webp";
    const cardHash = String(image.card_sha256 || "").toLowerCase();
    const cardVersion = /^[a-f0-9]{64}$/.test(cardHash) ? cardHash.slice(0, 12) : "";
    const cardUrl = "https://richlist.pages.dev/" + expectedCardPath +
      (cardVersion ? "?v=" + cardVersion : "");
    const cardValid = image.card_path === expectedCardPath &&
      image.card_for_sha256 === checksum &&
      !!cardVersion &&
      image.card_url === cardUrl;
    return {
      src: "/" + expectedPath + versionSuffix,
      thumbnailSrc: thumbnailValid ? "/" + expectedThumbnailPath + "?v=" + thumbnailVersion : "/" + expectedPath + versionSuffix,
      cardSrc: cardValid ? "/" + expectedCardPath + "?v=" + cardVersion : "/" + expectedPath + versionSuffix,
      mimeType: "image/webp",
      local: true
    };
  }

  let remoteUrl;
  let originalUrl;
  let sourceUrl;
  try {
    remoteUrl = new URL(image.url);
    originalUrl = new URL(image.original_url || image.url);
    sourceUrl = new URL(image.source_url);
  } catch {
    return null;
  }
  const allowedLicense = /^(creative commons attribution(?:-sharealike)? (?:2\.0|3\.0|4\.0)(?: generic| unported| international)?|public domain|government open data license - india(?: \(godl-india\))?)$/i;
  if (image.storage !== "wikimedia_commons_remote" ||
      remoteUrl.protocol !== "https:" || remoteUrl.hostname !== "upload.wikimedia.org" ||
      originalUrl.protocol !== "https:" || originalUrl.hostname !== "upload.wikimedia.org" ||
      sourceUrl.protocol !== "https:" || sourceUrl.hostname !== "commons.wikimedia.org" ||
      !sourceUrl.pathname.includes("/wiki/File:") ||
      !allowedLicense.test(image.license)) return null;

  return { src: remoteUrl.href, mimeType: image.mime_type || "image/jpeg", local: false };
}

function insertProfilePortrait(html, profile, hindi) {
  const image = profile?.image;
  const portrait = getPortraitSource(profile);
  if (!portrait) return { html, added: false };

  const photoPattern = /<img\b[^>]*\bid=["']profile-photo["'][^>]*>/i;
  let photoMatch = html.match(photoPattern);
  if (!photoMatch) {
    const placeholderPattern = /<div\b[^>]*\bid=["']profile-photo-placeholder["'][^>]*>/i;
    if (!placeholderPattern.test(html)) return { html, added: false };
    const newPhoto = '<img id="profile-photo" class="profile-photo" src="' +
      escapeHtml(portrait.src) + '" alt="' + escapeHtml(image.alt || profile.name + " portrait") +
      '" referrerpolicy="no-referrer">';
    html = html.replace(placeholderPattern, newPhoto + "$&");
    photoMatch = html.match(photoPattern);
  }
  if (!photoMatch) return { html, added: false };
  let photo = photoMatch[0];
  photo = setAttribute(photo, "src", portrait.src);
  photo = setAttribute(photo, "alt", image.alt || profile.name + " portrait");
  photo = setAttribute(photo, "referrerpolicy", "no-referrer");
  const classMatch = photo.match(/\bclass=(["'])([^"']*)\1/i);
  if (classMatch) {
    const classes = classMatch[2].split(/\s+/).filter(Boolean).filter(name => name !== "hidden");
    if (!classes.includes("profile-photo")) classes.push("profile-photo");
    photo = photo.replace(classMatch[0], 'class="' + classes.join(" ") + '"');
  } else {
    photo = setAttribute(photo, "class", "profile-photo");
  }
  html = html.replace(photoPattern, photo);

  const updateMetaImage = (attribute, key) => {
    const tags = [...html.matchAll(/<meta\b[^>]*>/gi)].map(match => match[0]);
    const existing = tags.find(tag => {
      const lower = tag.toLowerCase();
      return lower.includes(attribute.toLowerCase() + '="' + key.toLowerCase() + '"') ||
        lower.includes(attribute.toLowerCase() + "='" + key.toLowerCase() + "'");
    });
    if (existing) {
      html = html.replace(existing, setAttribute(existing, "content", image.url));
    } else {
      const meta = '<meta ' + attribute + '="' + key + '" content="' + escapeHtml(image.url) + '">';
      html = html.replace(/<\/head>/i, meta + "</head>");
    }
  };
  updateMetaImage("property", "og:image");
  updateMetaImage("name", "twitter:image");
  html = html.replace(/<meta\b(?=[^>]*property=["']og:image:type["'])[^>]*>/i,
    tag => setAttribute(tag, "content", portrait.mimeType));

  const updateJsonLdImage = (pattern, fallback) => {
    if (!pattern.test(html)) {
      const script = '<script type="application/ld+json" id="richlist-person-jsonld">' +
        JSON.stringify(fallback) + "</script>";
      html = html.replace(/<\/head>/i, script + "</head>");
      return;
    }
    html = html.replace(pattern, (whole, json) => {
      try {
        const data = JSON.parse(json);
        data.image = image.url;
        if (data.primaryImageOfPage) data.primaryImageOfPage = { "@type": "ImageObject", "url": image.url };
        return whole.slice(0, whole.indexOf(">") + 1) + JSON.stringify(data) + "</script>";
      } catch {
        return whole;
      }
    });
  };
  const profileUrl = "https://richlist.pages.dev/" + profile.slug;
  const groupProfile = profile.profile_type === "family_wealth_group";
  const personSchema = {
    "@context": "https://schema.org",
    "@type": groupProfile ? "Thing" : "Person",
    "@id": profileUrl + "#subject",
    "name": profile.name,
    "url": profileUrl,
    "image": image.url
  };
  const personPattern = /<script\b(?=[^>]*id=["']richlist-person-jsonld["'])[^>]*>([\s\S]*?)<\/script>/i;
  updateJsonLdImage(personPattern, personSchema);

  const webpagePattern = /<script\b(?=[^>]*data-seo-webpage=["']true["'])[^>]*>([\s\S]*?)<\/script>/i;
  if (webpagePattern.test(html)) {
    html = html.replace(webpagePattern, (whole, json) => {
      try {
        const schema = JSON.parse(json);
        schema.primaryImageOfPage = { "@type": "ImageObject", "url": image.url };
        return whole.slice(0, whole.indexOf(">") + 1) + JSON.stringify(schema) + "</script>";
      } catch {
        return whole;
      }
    });
  }

  const placeholderPattern = /<div\b[^>]*\bid=["']profile-photo-placeholder["'][^>]*>/i;
  if (placeholderPattern.test(html)) {
    html = html.replace(placeholderPattern, tag => {
      const found = tag.match(/\bclass=(["'])([^"']*)\1/i);
      const classes = found ? found[2].split(/\s+/).filter(Boolean) : [];
      if (!classes.includes("hidden")) classes.push("hidden");
      return found ? tag.replace(found[0], 'class="' + classes.join(" ") + '"') :
        tag.replace(/>$/, ' class="hidden">');
    });
  }

  const attributionPattern = /(<p\b[^>]*\bid=["']photo-attribution["'][^>]*>)([\s\S]*?)(<\/p>)/i;
  if (attributionPattern.test(html)) {
    const attribution = '<span class="photo-credit">' + escapeHtml(image.credit) + "</span> · " +
      '<a class="text-link" href="' + escapeHtml(image.license_url) +
      '" target="_blank" rel="noopener noreferrer nofollow">' + escapeHtml(image.license) + "</a> · " +
      '<a class="text-link" href="' + escapeHtml(image.source_url) +
      '" target="_blank" rel="noopener noreferrer nofollow">Image source</a>' +
      (image.transformation_note ? " · " + escapeHtml(hindi && portrait.local
        ? "640 × 640 पिक्सेल तक समान अनुपात में आकार बदलकर WebP में बदला गया। फोटो में कोई संपादन या चेहरे में बदलाव नहीं किया गया।"
        : image.transformation_note) : "");
    html = html.replace(attributionPattern, "$1" + attribution + "$3");
  }
  return { html, added: true };
}

function profileSlugFromHref(href) {
  const value = String(href || "").replace(/&amp;/g, "&").trim();
  if (!value || value.startsWith("#") || /^(?:mailto:|tel:|javascript:)/i.test(value)) return null;
  let pathname;
  try {
    const url = new URL(value, "https://richlist.pages.dev/");
    if (url.hostname !== "richlist.pages.dev") return null;
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return null;
  }
  const segment = pathname.replace(/\/+$/, "").split("/").pop() || "";
  const slug = segment.replace(/\.html$/i, "");
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : null;
}

function insertInlinePersonPortraits(html, profilesBySlug) {
  let added = 0;
  let placeholdersAdded = 0;
  const updated = html.replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, anchor => {
    const opening = anchor.match(/^<a\b[^>]*>/i)?.[0];
    if (!opening) return anchor;
    const classValue = opening.match(/\bclass=(["'])([^"']*)\1/i)?.[2] || "";
    // These components already render a licensed portrait or a labelled initials fallback.
    if (/(?:^|\s)(?:person-link|person-link-with-portrait|market-person-link|profile-card|directory-card|social-profile-link|directory-social-link|country-person-link|today-mover-link|research-person-link)(?:\s|$)/i.test(classValue)) return anchor;
    const href = opening.match(/\bhref=(["'])(.*?)\1/i)?.[2];
    const slug = profileSlugFromHref(href);
    const profile = slug ? profilesBySlug.get(slug) : null;
    if (!profile) return anchor;

    const portrait = getPortraitSource(profile);
    const existingPhoto = anchor.match(/<img\b[^>]*class=["'][^"']*\brich-person-inline-photo\b[^"']*["'][^>]*>/i);
    const existingPlaceholder = anchor.match(/<span\b[^>]*class=["'][^"']*\brich-person-inline-placeholder\b[^"']*["'][^>]*>[\s\S]*?<\/span>/i);
    const hasOtherImage = /<img\b/i.test(anchor) && !existingPhoto;
    if (hasOtherImage) return anchor;

    if (portrait) {
      const title = [profile.image.credit, profile.image.license, profile.image.transformation_note].filter(Boolean).join(" · ");
      const image = '<img class="rich-person-inline-photo" src="' + escapeHtml(portrait.thumbnailSrc || portrait.src) +
        '" alt="' + escapeHtml(profile.image.alt || profile.name + " portrait") +
        '" loading="lazy" decoding="async" referrerpolicy="no-referrer"' +
        (title ? ' title="' + escapeHtml(title) + '"' : "") + '>';
      let next = existingPhoto
        ? anchor.replace(existingPhoto[0], image)
        : anchor.replace(opening, opening + image);
      if (existingPlaceholder) next = next.replace(existingPlaceholder[0], "");
      if (!existingPhoto) added++;
      return next;
    }

    const initials = String(profile.name || "R").split(/\s+/).slice(0, 2)
      .map(part => part[0] || "").join("").toUpperCase();
    const placeholder = '<span class="rich-person-inline-placeholder" role="img" aria-label="' +
      escapeHtml(profile.name + " — portrait not yet available from a verified reusable source") +
      '">' + escapeHtml(initials) + "</span>";
    if (existingPlaceholder) return anchor.replace(existingPlaceholder[0], placeholder);
    const next = existingPhoto
      ? anchor.replace(existingPhoto[0], placeholder)
      : anchor.replace(opening, opening + placeholder);
    placeholdersAdded++;
    return next;
  });
  return { html: updated, added, placeholdersAdded };
}

function updateDirectoryCardPortraits(html, profilesBySlug) {
  let updatedCount = 0;
  const updated = html.replace(/<img\b[^>]*>/gi, tag => {
    const classValue = tag.match(/\bclass=(["'])([^"']*)\1/i)?.[2] || "";
    if (!/(?:^|\s)directory-photo(?:\s|$)/.test(classValue)) return tag;
    const src = tag.match(/\bsrc=(["'])(.*?)\1/i)?.[2] || "";
    const match = src.match(/(?:^|\/)assets\/library\/people\/([a-z0-9-]+)\/portrait\.webp(?:\?|$)/i);
    if (!match) return tag;
    const profile = profilesBySlug.get(match[1]);
    const portrait = profile && getPortraitSource(profile);
    if (!portrait?.cardSrc) return tag;
    const next = setAttribute(tag, "src", portrait.cardSrc);
    if (next !== tag) updatedCount++;
    return next;
  });
  return { html: updated, updated: updatedCount };
}

function listPublicHtmlFiles(directory, output = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || ["node_modules", "assets", "functions", "data"].includes(entry.name)) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) listPublicHtmlFiles(absolute, output);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) output.push(absolute);
  }
  return output;
}

function removeRetiredHindiLinks(html) {
  let removed = 0;
  const updated = html.replace(/<a\b[^>]*>[\s\S]*?<\/a\s*>/gi, anchor => {
    const match = anchor.match(/\bhref\s*=\s*(["'])(.*?)\1/i);
    if (!match) return anchor;
    const href = match[2].trim();
    let pathname = href.split(/[?#]/, 1)[0];
    if (/^https?:\/\//i.test(href)) {
      try {
        const url = new URL(href);
        if (url.origin !== "https://richlist.pages.dev") return anchor;
        pathname = url.pathname;
      } catch {
        return anchor;
      }
    }
    const segments = pathname.replace(/\\/g, "/")
      .split("/")
      .filter(segment => segment && segment !== "." && segment !== "..");
    if (!segments.length || segments[0].toLowerCase() !== "hi") return anchor;
    removed++;
    return "";
  });
  return { html: updated, removed };
}

function syncInlinePersonPortraits(profiles) {
  // Include every published person so unpictured profiles receive an explicit initials fallback.
  const profilesBySlug = new Map(profiles
    .filter(profile => profile && profile.status === "published" && profile.slug)
    .map(profile => [profile.slug, profile]));
  let filesChanged = 0;
  let added = 0;
  let placeholdersAdded = 0;
  let legacyHindiLinksRemoved = 0;
  const files = listPublicHtmlFiles(ROOT);
  let directoryCardsUpdated = 0;
  for (const file of files) {
    const before = fs.readFileSync(file, "utf8");
    const languageResult = removeRetiredHindiLinks(before);
    const cardResult = updateDirectoryCardPortraits(languageResult.html, profilesBySlug);
    const result = insertInlinePersonPortraits(cardResult.html, profilesBySlug);
    legacyHindiLinksRemoved += languageResult.removed;
    directoryCardsUpdated += cardResult.updated;
    if (result.html !== before) {
      fs.writeFileSync(file, result.html);
      filesChanged++;
      added += result.added;
      placeholdersAdded += result.placeholdersAdded;
    }
  }
  return { filesChecked: files.length, filesChanged, portraitsAdded: added, placeholdersAdded, directoryCardsUpdated, legacyHindiLinksRemoved };
}

function buildSocialMarkup(profile, hindi) {
  const items = Array.isArray(profile.social_profiles) ? profile.social_profiles : [];
  if (!items.length) return "";
  const records = Array.isArray(profile.public_reference_sources) ? profile.public_reference_sources : [];
  const names = { facebook: "Facebook", instagram: "Instagram", linkedin: "LinkedIn",
    x: "X", twitter: "X", youtube: "YouTube", website: hindi ? "वेबसाइट" : "Website" };
  const allowedHosts = {
    facebook: ["facebook.com"], instagram: ["instagram.com"], linkedin: ["linkedin.com"],
    x: ["x.com", "twitter.com"], twitter: ["x.com", "twitter.com"],
    youtube: ["youtube.com", "youtu.be"], website: []
  };
  const links = [];
  for (const item of items) {
    const href = safeHttps(item?.url);
    const platform = String(item?.platform || "").toLowerCase();
    if (!href || !allowedHosts[platform]) continue;
    const host = new URL(href).hostname.toLowerCase().replace(/^www\./, "");
    const accepted = allowedHosts[platform];
    if (accepted.length && !accepted.some(domain => host === domain || host.endsWith("." + domain))) continue;
    const reference = records.find(row => row?.platform === platform);
    if (!reference || reference.url !== href) continue;
    const evidence = safeHttps(item.evidence_url || reference.evidence_url);
    const verified = item.platform_verified === true && !!evidence && !!item.verification_checked_at;
    const official = item.official === true && reference.status === "verified";
    const status = verified
      ? (hindi ? "प्लेटफ़ॉर्म सत्यापित" : "Platform verified")
      : official
        ? (hindi ? "आधिकारिक लिंक" : "Official link")
        : (hindi ? "रिपोर्टेड · पुष्टि शेष" : "Reported · confirmation pending");
    const name = names[platform] || "Website";
    links.push('<a class="social-profile-link" href="' + escapeHtml(href) +
      '" target="_blank" rel="noopener noreferrer nofollow" data-platform="' + escapeHtml(platform) +
      '" title="' + escapeHtml(name + " — " + status) + '" aria-label="' +
      escapeHtml(name + " profile: " + status) + '">' + iconSvg(platform) +
      '<span class="social-link-caption">' + escapeHtml(name) + "</span>" +
      (verified ? '<span class="social-link-status is-verified">✓</span>' :
        official ? '<span class="social-link-status is-official">Official</span>' :
          '<span class="social-link-status is-reported">' + (hindi ? "पुष्टि शेष" : "Reported") + "</span>") +
      "</a>");
  }
  if (!links.length) return "";
  return START_MARKER +
    '<div class="profile-social-icons"><span class="social-icon-heading">' +
    (hindi ? "सोशल मीडिया प्रोफ़ाइल" : "SOCIAL PROFILES") +
    '</span><div class="social-profile-list">' + links.join("") +
    "</div></div>" + END_MARKER;
}

function syncProfileSources(html, profile, hindi) {
  const sectionPattern = /(<section\b[^>]*\bid=["']profile-sources["'][^>]*>[\s\S]*?<ol\b[^>]*class=["']source-list["'][^>]*>)([\s\S]*?)(<\/ol>)/i;
  const existingSection = html.match(sectionPattern);
  const placeholderPattern = /<div\b[^>]*\bid=["']profile-sources["'][^>]*>[\s\S]*?<\/div>/i;
  const placeholder = !existingSection ? html.match(placeholderPattern) : null;
  if (!existingSection && !placeholder) return { html, added: 0 };

  const currentHtml = existingSection
    ? existingSection[2].replace(/<div\b[^>]*\bid=["']profile-sources["'][^>]*>\s*<\/div>/gi, "")
    : placeholder[0];
  const existing = new Set([...currentHtml.matchAll(/\bhref=["']([^"']+)["']/gi)].map(item =>
    item[1].replace(/&amp;/g, "&")
  ));
  const additions = [];
  const add = entry => {
    const url = safeHttps(entry.url);
    if (!url || existing.has(url)) return;
    const item = sourceItem(entry);
    if (item) {
      additions.push(item);
      existing.add(url);
    }
  };

  for (const source of Array.isArray(profile.sources) ? profile.sources : []) {
    add({
      url: source?.url,
      title: source?.title || source?.publisher || (hindi ? "सार्वजनिक स्रोत" : "Public source"),
      details: [source?.publisher, source?.published_date,
        source?.accessed_date ? (hindi ? "जाँच " : "checked ") + source.accessed_date : ""]
        .filter(Boolean).join(" · ")
    });
  }

  for (const reference of Array.isArray(profile.public_reference_sources) ? profile.public_reference_sources : []) {
    if (!reference?.url) continue;
    const status = reference.status || "research_pending";
    const statusText = {
      verified: hindi ? "सत्यापित" : "Verified",
      reported: hindi ? "रिपोर्टेड — पुष्टि शेष" : "Reported — confirmation pending",
      not_verified: hindi ? "पहचान की पुष्टि शेष" : "Identity match pending",
      not_found: hindi ? "सार्वजनिक लिंक नहीं मिला" : "No public link found",
      research_pending: hindi ? "शोध बाकी" : "Research pending"
    }[status] || (hindi ? "शोध बाकी" : "Research pending");
    add({ url: reference.url, title: platformLabel(reference.platform, hindi) + " — " + statusText,
      details: reference.reviewed_at ? (hindi ? "जाँच तारीख: " : "Reviewed: ") + reference.reviewed_at : "" });
    if (reference.evidence_url) add({
      url: reference.evidence_url,
      title: platformLabel(reference.platform, hindi) + (hindi ? " — पहचान साक्ष्य" : " — identity evidence"),
      details: reference.reviewed_at || ""
    });
  }

  if (!additions.length) {
    if (existingSection && currentHtml !== existingSection[2]) {
      const cleanedSection = existingSection[1] + currentHtml + existingSection[3];
      return { html: html.replace(sectionPattern, cleanedSection), added: 0 };
    }
    return { html, added: 0 };
  }
  if (existingSection) {
    const updatedList = existingSection[1] + currentHtml + additions.join("") + existingSection[3];
    return { html: html.replace(sectionPattern, updatedList), added: additions.length };
  }

  const heading = hindi ? "स्रोत एवं सत्यापन" : "Sources & verification";
  const intro = hindi
    ? "प्रोफ़ाइल के जीवनी, कारोबार और सार्वजनिक संदर्भ के लिए उपयोग किए गए स्रोत।"
    : "Sources used for this profile's biography, business and public-reference research.";
  const section = '<section id="profile-sources" class="profile-detail-section"><h2 class="detail-heading">' +
    heading + '</h2><p class="profile-meta">' + intro +
    '</p><ol class="source-list">' + currentHtml + additions.join("") + '</ol></section>';
  return { html: html.replace(placeholder[0], section), added: additions.length };
}


function replaceElementTextById(html, tagName, id, value) {
  const openingTags = new RegExp("<" + tagName + "\\b[^>]*>", "gi");
  let match;
  while ((match = openingTags.exec(html))) {
    if (match[0].includes('id="' + id + '"') || match[0].includes("id='" + id + "'")) {
      const contentStart = match.index + match[0].length;
      const closingStart = html.indexOf("</" + tagName + ">", contentStart);
      if (closingStart < 0) return html;
      return html.slice(0, contentStart) + escapeHtml(value) + html.slice(closingStart);
    }
  }
  return html;
}

function replaceContainerContentById(html, id, innerHtml) {
  const openingTags = /<(section|div)\b[^>]*>/gi;
  let match;
  while ((match = openingTags.exec(html))) {
    const idMatch = match[0].match(/\bid=(["'])(.*?)\1/i);
    if (!idMatch || idMatch[2] !== id) continue;
    const tagName = match[1].toLowerCase();
    const contentStart = match.index + match[0].length;
    const tokens = new RegExp("<\\/?"+tagName+"\\b[^>]*>", "gi");
    tokens.lastIndex = contentStart;
    let depth = 1, token;
    while ((token = tokens.exec(html))) {
      if (/^<\//.test(token[0])) depth--;
      else if (!/\/\s*>$/.test(token[0])) depth++;
      if (depth === 0) {
        return html.slice(0, contentStart) + innerHtml + html.slice(token.index);
      }
    }
    return html;
  }
  return html;
}

function profileEvidenceLink(url, title, hindi) {
  const href = safeHttps(url);
  if (!href) return "";
  return '<a class="text-link" href="' + escapeHtml(href) +
    '" target="_blank" rel="noopener noreferrer nofollow">' +
    escapeHtml(title || (hindi ? "स्रोत ↗" : "Evidence ↗")) + '</a>';
}

function syncProfileFacts(html, profile, hindi) {
  const group = profile?.profile_type === "family_wealth_group";
  const fields = [];
  const add = (label, value) => {
    if (value !== null && value !== undefined && String(value).trim()) {
      fields.push('<div class="detail-row"><div class="detail-label">' + escapeHtml(label) +
        '</div><div class="detail-value">' + escapeHtml(value) + '</div></div>');
    }
  };
  add(hindi ? "पद / भूमिका" : "Position", (hindi ? profile?.position_hi : profile?.position) || profile?.position);
  add(hindi ? "संगठन" : "Organization", (hindi ? profile?.organization_hi : profile?.organization) || profile?.organization);
  if (profile?.gender && profile.gender !== "Not publicly disclosed") {
    add(hindi ? "लिंग" : "Gender", profile.gender);
  }
  add(hindi ? "देश" : "Country", profile?.country);
  add(hindi ? "उद्योग" : "Industry", (hindi ? profile?.industry_hi : profile?.industry) || profile?.industry);
  if (Array.isArray(profile?.companies) && profile.companies.length) {
    add(hindi ? "कंपनियाँ" : "Companies", profile.companies.join(", "));
  }
  add(hindi ? "संपत्ति का स्रोत" : "Source of wealth", profile?.source_of_wealth);
  if (!group && profile?.date_of_birth_status === "verified" &&
      /^\\d{4}-\\d{2}-\\d{2}$/.test(String(profile.date_of_birth || "")) &&
      safeHttps(profile.date_of_birth_source?.url)) {
    add(hindi ? "जन्मतिथि" : "Date of birth", profile.date_of_birth);
  } else if (!group && Number.isInteger(Number(profile?.reported_age)) &&
      Number(profile.reported_age) >= 0 && Number(profile.reported_age) < 125 &&
      /^\\d{4}-\\d{2}-\\d{2}$/.test(String(profile?.reported_age_as_of || "")) &&
      safeHttps(profile?.reported_age_source?.url)) {
    add(hindi ? "रिपोर्टेड आयु" : "Reported age",
      Number(profile.reported_age) + (hindi ? " वर्ष (तारीख " : " years (as of ") +
      profile.reported_age_as_of + ")");
  }
  return replaceContainerContentById(html, "profile-facts", fields.join(""));
}

function syncProfileEducation(html, profile, hindi) {
  const education = Array.isArray(profile?.education)
    ? profile.education.filter(item => item && (item.qualification || item.degree || item.institution))
    : [];
  const heading = hindi ? "शिक्षा एवं संस्थान" : "Education & institutions";
  const rows = education.map(item => {
    const title = item.qualification || item.degree || (hindi ? "शिक्षा" : "Education");
    return '<article class="detail-list-item"><strong>' + escapeHtml(title) + '</strong>' +
      (item.institution ? '<p class="profile-meta">' + escapeHtml(item.institution) + '</p>' : '') +
      (item.year ? '<p class="profile-meta">' + escapeHtml(item.year) + '</p>' : '') +
      (safeHttps(item.source_url) ? profileEvidenceLink(item.source_url, hindi ? "स्रोत ↗" : "Evidence ↗", hindi) : '') +
      '</article>';
  }).join("");
  const body = '<h2 class="detail-heading">' + heading + '</h2>' +
    (rows ? '<div class="detail-list">' + rows + '</div>' :
      '<p class="profile-meta">' + (hindi
        ? "समीक्षित सार्वजनिक स्रोतों में शिक्षा का विवरण उपलब्ध नहीं है।"
        : "Education details are not publicly confirmed in the sources reviewed.") + '</p>');
  return replaceContainerContentById(html, "profile-education", body);
}

function syncProfileTimeline(html, profile, hindi) {
  const explicit = Array.isArray(profile?.historical_events) ? profile.historical_events.slice() : [];
  const events = explicit.slice();
  const seen = new Set(explicit.map(item =>
    String(item?.title || "").trim().toLowerCase() + "|" + String(item?.date || item?.event_date || "")
  ));
  (Array.isArray(profile?.achievements) ? profile.achievements : []).forEach(item => {
    if (!item || !item.title) return;
    const event = {
      date: item.date || "",
      title: item.title,
      description: item.description || "",
      category: "career",
      sources: item.source_url ? [{ url: item.source_url, title: hindi ? "साक्ष्य" : "Achievement evidence" }] : []
    };
    const key = String(event.title).trim().toLowerCase() + "|" + String(event.date);
    if (!seen.has(key)) { events.push(event); seen.add(key); }
  });
  const sortKey = item => String(item?.date || item?.event_date || "").match(/\d{4}(?:-\d{2})?(?:-\d{2})?/)?.[0] || "9999";
  events.sort((a,b)=>sortKey(a).localeCompare(sortKey(b)));
  const heading = hindi ? "ऐतिहासिक घटनाएँ एवं करियर टाइमलाइन" : "Historical Events & Career Timeline";
  const rows = events.map(event => {
    const sources = Array.isArray(event.sources) ? event.sources.slice() : [];
    if (event.source_url) sources.push({ url: event.source_url, title: event.source_title || (hindi ? "स्रोत" : "Source") });
    const unique = new Map();
    sources.forEach(source => {
      const href = safeHttps(source?.url);
      if (href && !unique.has(href)) unique.set(href, source?.title || source?.publisher || (hindi ? "स्रोत ↗" : "Source ↗"));
    });
    const links = [...unique.entries()].map(([url,title]) =>
      '<li>' + profileEvidenceLink(url,title,hindi) + '</li>').join("");
    const date = event.date || event.event_date || "";
    return '<article class="detail-list-item historical-event-item">' +
      '<strong>' + escapeHtml(event.title || (hindi ? "ऐतिहासिक घटना" : "Historical event")) + '</strong>' +
      (date ? '<span class="profile-meta"> · ' + escapeHtml(date) + '</span>' : '') +
      (event.category ? '<p class="profile-meta">' + escapeHtml((hindi ? "श्रेणी: " : "Category: ") + String(event.category).replace(/_/g," ")) + '</p>' : '') +
      (event.evidence_status ? '<p class="profile-meta">' + escapeHtml((hindi ? "साक्ष्य स्थिति: " : "Evidence status: ") + String(event.evidence_status).replace(/_/g," ")) + '</p>' : '') +
      (event.status_note ? '<p class="profile-meta">' + escapeHtml(event.status_note) + '</p>' : '') +
      (event.description ? '<p class="profile-meta">' + escapeHtml(event.description) + '</p>' : '') +
      (links ? '<ul class="personal-asset-sources">' + links + '</ul>' : '') +
      '</article>';
  }).join("");
  const body = '<h2 class="detail-heading">' + heading + '</h2>' +
    (rows ? '<div class="detail-list historical-event-list">' + rows + '</div>' :
      '<p class="profile-meta">' + (hindi
        ? "सार्वजनिक स्रोतों से पुष्ट ऐतिहासिक घटनाओं की टाइमलाइन पर शोध जारी है।"
        : "The source-reviewed historical timeline is being researched; no dated events are published yet.") + '</p>');
  return replaceContainerContentById(html, "profile-achievements", body);
}

function hideStaticProfileLoadingStatus(html) {
  const pattern = /<div\b(?=[^>]*\bid=["']profile-status["'])[^>]*>[\s\S]*?<\/div>/i;
  return html.replace(pattern, section => {
    const openingEnd = section.indexOf(">");
    if (openingEnd < 0) return section;
    let opening = section.slice(0, openingEnd + 1);
    const classMatch = opening.match(/\\bclass=(["'])(.*?)\\1/i);
    if (classMatch) {
      const classes = new Set(classMatch[2].split(/\\s+/).filter(Boolean));
      classes.add("hidden");
      opening = opening.replace(classMatch[0], 'class="' + [...classes].join(" ") + '"');
    } else {
      opening = opening.replace(/>$/, ' class="hidden">');
    }
    return opening + "</div>";
  });
}

function syncProfileStaticFields(html, profile, hindi) {
  const display = (hindi ? profile?.name_hi : profile?.name) || profile?.name || "";
  const position = (hindi ? profile?.position_hi : profile?.position) || profile?.position || "";
  const organization = (hindi ? profile?.organization_hi : profile?.organization) || profile?.organization || "";
  const summary = (hindi ? profile?.summary_hi : profile?.summary) || profile?.summary || "";
  const currency = profile?.currency || "USD";
  const realtime = profile?.global_realtime_snapshot;
  const hasRealtime = realtime && Number.isFinite(Number(realtime.net_worth_usd_billion));
  const amount = hasRealtime
    ? "USD " + Number(realtime.net_worth_usd_billion).toLocaleString("en-US",{maximumFractionDigits:2}) + " billion"
    : profile?.estimated_net_worth
      ? currency + " " + profile.estimated_net_worth
      : "Not published";
  const date = hasRealtime
    ? (hindi ? "Forbes Real-Time अनुमान: " : "Forbes Real-Time snapshot: ") +
      realtime.as_of_date + (realtime.as_of_time ? " · " + realtime.as_of_time : "") +
      (realtime.as_of_time_ist ? " (" + realtime.as_of_time_ist + ")" : "")
    : profile?.as_of_date
      ? (hindi ? "अनुमान की तारीख: " : "Estimate as of ") + profile.as_of_date +
        (profile.as_of_time ? " · " + profile.as_of_time : "")
      : (hindi ? "मूल्यांकन तारीख प्रकाशित नहीं" : "No valuation date published");
  const scope = profile?.wealth_scope || (hindi
    ? "तृतीय-पक्ष अनुमान; सत्यापित निजी वित्तीय विवरण या नकद राशि नहीं।"
    : "Third-party estimate; not an audited personal financial statement or liquid cash.");
  const reviewed = profile?.reviewed_at
    ? (hindi ? "समीक्षित " : "Reviewed ") + profile.reviewed_at
    : (hindi ? "समीक्षा की तारीख लंबित" : "Review date pending");

  html = replaceElementTextById(html,"h1","profile-name",display);
  html = replaceElementTextById(html,"p","profile-position",position);
  html = replaceElementTextById(html,"p","profile-organization",organization);
  html = replaceElementTextById(html,"p","profile-summary",summary);
  html = replaceElementTextById(html,"h3","profile-networth",amount);
  html = replaceElementTextById(html,"p","profile-worth-date",date);
  html = replaceElementTextById(html,"p","profile-wealth-scope",scope);
  html = replaceElementTextById(html,"h3","profile-source-wealth",profile?.source_of_wealth || (hindi ? "सार्वजनिक स्रोतों में उपलब्ध नहीं" : "Not publicly disclosed"));
  html = replaceElementTextById(html,"p","profile-income-status",profile?.income_status || (hindi ? "व्यक्तिगत वार्षिक आय प्रकाशित नहीं" : "Personal annual income not publicly disclosed"));
  html = replaceElementTextById(html,"h3","profile-reviewed",reviewed);

  const rank = profile?.rank_scope === "Global" ? profile?.rank_global_2026 : profile?.rank_india_2026;
  const scopeLabel = profile?.rank_scope === "Global" ? (hindi ? "वैश्विक रैंक" : "GLOBAL RANK") : (hindi ? "भारत रैंक" : "INDIA RANK");
  const publishedSourceRanks = profile?.source_rankings || {};
  const indiaSourceRank = publishedSourceRanks.india;
  const worldSourceRank = publishedSourceRanks.world;
  const rankEyebrow = profile?.directory_classification === "public_business_leader"
    ? (hindi ? "सार्वजनिक कारोबारी प्रोफ़ाइल · रैंक नहीं" : "PUBLIC BUSINESS PROFILE · UNRANKED")
    : Number(indiaSourceRank?.rank) > 0 && Number(worldSourceRank?.rank) > 0
      ? (hindi
        ? "भारत स्रोत रैंक #" + Number(indiaSourceRank.rank) + "* · विश्व स्रोत रैंक #" + Number(worldSourceRank.rank)
        : "INDIA SOURCE RANK #" + Number(indiaSourceRank.rank) + "* · WORLD SOURCE RANK #" + Number(worldSourceRank.rank))
      : Number.isInteger(Number(rank)) && Number(rank) > 0
        ? scopeLabel + " #" + Number(rank) + (profile.as_of_date ? " · " + (hindi ? "मूल्यांकन " : "VALUATION AS OF ") + profile.as_of_date : "")
        : (hindi ? "सार्वजनिक संपत्ति प्रोफ़ाइल" : "PUBLIC WEALTH PROFILE");
  const heroPattern = /(<section\b(?=[^>]*\bclass=["'][^"']*\bprofile-hero\b[^"']*["'])[^>]*>[\s\S]*?<div\b(?=[^>]*\bclass=["'][^"']*\beyebrow\b[^"']*["'])[^>]*>)[\s\S]*?(<\/div>)/i;
  html = html.replace(heroPattern,"$1"+escapeHtml(rankEyebrow)+"$2");
  return html;
}

function syncProfileNetWorth(html, profile, hindi) {
  const snapshot = profile?.global_realtime_snapshot;
  if (!snapshot || snapshot.currency !== "USD" ||
      !Number.isFinite(Number(snapshot.net_worth_usd_billion)) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(String(snapshot.as_of_date || ""))) {
    return { html, updated: false };
  }
  const amount = Number(snapshot.net_worth_usd_billion).toLocaleString("en-US", { maximumFractionDigits: 2 });
  const date = snapshot.as_of_date;
  const time = snapshot.as_of_time || "";
  const ist = snapshot.as_of_time_ist ? " (" + snapshot.as_of_time_ist + ")" : "";
  const dateLabel = (hindi ? "Forbes Real-Time अनुमान: " : "Forbes Real-Time snapshot: ") +
    date + (time ? " · " + time : "") + ist;
  const defaultScope = hindi
    ? "Forbes का तृतीय-पक्ष अनुमान; ऑडिटेड व्यक्तिगत बैलेंस शीट या नकद राशि नहीं।"
    : "Forbes third-party estimate; not an audited personal balance sheet or liquid cash.";
  const scope = profile.wealth_scope || defaultScope;
  let next = replaceElementTextById(html, "h3", "profile-networth", "USD " + amount + " billion");
  next = replaceElementTextById(next, "p", "profile-worth-date", dateLabel);
  next = replaceElementTextById(next, "p", "profile-wealth-scope", scope);
  return { html: next, updated: next !== html };
}

function syncProfileIndependentEstimates(html, profile, hindi) {
  const estimates = (Array.isArray(profile?.third_party_wealth_estimates)
    ? profile.third_party_wealth_estimates : []).filter(item =>
      item && item.publisher && item.list_name &&
      Number.isFinite(Number(item.estimate_usd_billion)) &&
      Number(item.estimate_usd_billion) >= 0 &&
      /^\d{4}-\d{2}-\d{2}$/.test(String(item.valuation_date || "")) &&
      safeHttps(item.source_url)
    );
  const sectionPattern = /<section\b[^>]*\bid=["']profile-independent-estimates["'][^>]*>[\s\S]*?<\/section>/i;
  if (!estimates.length) return { html, added: false };
  const heading = hindi ? "अन्य प्रकाशकों के संपत्ति अनुमान" : "Other publisher estimates";
  const intro = hindi
    ? "हर प्रकाशक की पद्धति और मूल्यांकन तारीख अलग हो सकती है। इन आंकड़ों को एक ही वर्तमान मूल्य न मानें।"
    : "Publisher estimates use different methods and valuation dates. Treat these as separate observations, not one interchangeable current value.";
  const tableHead = hindi
    ? ["प्रकाशक / सूची", "अनुमान", "मूल्यांकन तारीख", "दायरा", "मूल स्रोत"]
    : ["Publisher / list", "Estimate", "Valuation date", "Scope", "Source"];
  const rows = estimates.map(item => {
    const href = safeHttps(item.source_url);
    const amount = Number(item.estimate_usd_billion).toLocaleString("en-US", { maximumFractionDigits: 2 });
    const published = item.published_date
      ? (hindi ? "प्रकाशित: " : "Published: ") + item.published_date
      : "";
    return "<tr><td><strong>" + escapeHtml(item.publisher) + "</strong><div class=\"profile-meta\">" +
      escapeHtml(item.list_name) + (published ? " · " + escapeHtml(published) : "") + "</div></td><td>USD " +
      escapeHtml(amount) + " billion</td><td>" + escapeHtml(item.valuation_date) + "</td><td>" +
      escapeHtml(item.wealth_scope || (hindi ? "प्रकाशक का अनुमान" : "Publisher estimate")) + "</td><td><a class=\"source-link\" href=\"" +
      escapeHtml(href) + "\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">" +
      (hindi ? "स्रोत ↗" : "Original source ↗") + "</a></td></tr>";
  }).join("");
  const note = estimates.map(item => item.note).filter(Boolean);
  const section = '<section id="profile-independent-estimates" class="profile-detail-section">' +
    '<h2 class="detail-heading">' + escapeHtml(heading) + '</h2>' +
    '<p class="profile-meta">' + escapeHtml(intro) + '</p>' +
    '<div class="wealth-estimate-table-wrap"><table class="wealth-estimate-table"><thead><tr>' +
    tableHead.map(label => "<th scope=\"col\">" + escapeHtml(label) + "</th>").join("") +
    '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
    (note.length ? '<p class="wealth-chart-footnote">' + escapeHtml(note.join(" ")) + '</p>' : "") +
    '</section>';
  if (sectionPattern.test(html)) return { html: html.replace(sectionPattern, section), added: true };
  const overviewPattern = /<section\b(?=[^>]*\bclass=["'][^"']*\bprofile-overview\b[^"']*["'])[^>]*>[\s\S]*?<\/section>/i;
  const overview = html.match(overviewPattern);
  if (!overview) return { html, added: false };
  return { html: html.replace(overview[0], overview[0] + section), added: true };
}

function syncPremiumProfileTeaser(html, hindi) {
  const pattern = /<section\b(?=[^>]*\bclass=["'][^"']*\bprofile-premium-teaser\b[^"']*["'])[^>]*>[\s\S]*?<\/section>/i;
  const heading = hindi ? "Follow करें और PDF डाउनलोड करें।" : "Follow &amp; download.";
  const description = hindi
    ? "Premium सदस्यता लेकर इस व्यक्ति को Follow करें और प्रोफ़ाइल PDF में डाउनलोड करें।"
    : "Subscribe to follow this person and download their profile information as a PDF.";
  const button = hindi ? "Premium लें ↗" : "Get Premium ↗";
  const freeNote = hindi ? "सार्वजनिक प्रोफ़ाइल मुफ़्त रहेंगी।" : "Public profiles stay free.";
  const markup = '<section class="membership-teaser profile-premium-teaser">' +
    '<div><div class="eyebrow">RICHLIST PREMIUM</div><h2>' + heading + '</h2><p>' + description + '</p></div>' +
    '<div class="teaser-price"><strong>₹28</strong><span>/ month</span>' +
    '<a class="button button-gold" href="' + (hindi ? "../membership.html" : "./membership.html") + '">' + button + '</a><small>' + freeNote + '</small></div></section>';

  if (pattern.test(html)) return html.replace(pattern, markup);

  // Some older bilingual profile pages were published without a Premium teaser.
  // Add the same canonical offer immediately before their editorial disclaimer.
  const disclaimerPattern = /<p\b(?=[^>]*\bclass=["'][^"']*\bprofile-disclaimer\b[^"']*["'])[^>]*>/i;
  if (disclaimerPattern.test(html)) return html.replace(disclaimerPattern, markup + "$&");

  const footerIndex = html.indexOf('<footer class="site-footer"');
  if (footerIndex >= 0) return html.slice(0, footerIndex) + markup + html.slice(footerIndex);
  return html.replace("</main>", markup + "</main>");
}

function insertComparisonLink(html, profile, hindi) {
  const actionRowPattern = /(<div\b[^>]*class=["'][^"']*\bprofile-action-row\b[^"']*["'][^>]*>)([\s\S]*?)(<\/div>)/i;
  const row = html.match(actionRowPattern);
  if (!row) return { html, added: false };

  if (profile.compare_eligible === false) {
    const existingPattern = /<a\b(?=[^>]*data-profile-comparison-link)[^>]*>[\s\S]*?<\/a>/i;
    const nextInner = row[2].replace(existingPattern, "");
    if (nextInner === row[2]) return { html, added: false };
    return { html: html.replace(actionRowPattern, row[1] + nextInner + row[3]), added: false };
  }

  const href = "./compare.html?profile=" + encodeURIComponent(profile.slug);
  const label = hindi ? "अपनी संपत्ति की तुलना करें" : "Compare your net worth";
  const ariaLabel = hindi
    ? "इस प्रोफ़ाइल के साथ अपनी संपत्ति की तुलना करें: " + profile.name
    : "Compare your net worth with " + profile.name;
  const markup = '<a class="button button-outline profile-compare-link" data-profile-comparison-link href="' +
    escapeHtml(href) + '" aria-label="' + escapeHtml(ariaLabel) + '">' +
    escapeHtml(label) + ' ↗</a>';

  const existingPattern = /<a\b(?=[^>]*data-profile-comparison-link)[^>]*>[\s\S]*?<\/a>/i;
  const nextInner = existingPattern.test(row[2])
    ? row[2].replace(existingPattern, markup)
    : row[2] + markup;
  if (nextInner === row[2]) return { html, added: false };
  return { html: html.replace(actionRowPattern, row[1] + nextInner + row[3]), added: true };
}

function insertSocialIcons(html, profile, hindi) {
  const markup = buildSocialMarkup(profile, hindi);
  if (!markup) return { html, added: false };
  const oldStart = html.indexOf(START_MARKER);
  const oldEnd = oldStart >= 0 ? html.indexOf(END_MARKER, oldStart) : -1;
  if (oldStart >= 0 && oldEnd >= 0) {
    html = html.slice(0, oldStart) + html.slice(oldEnd + END_MARKER.length);
  }
  const pattern = /(<p\b[^>]*\bid=["']photo-attribution["'][^>]*>[\s\S]*?<\/p>)/i;
  if (!pattern.test(html)) return { html, added: false };
  return { html: html.replace(pattern, "$1" + markup), added: true };
}

function main() {
  const people = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
  if (!Array.isArray(people)) throw new Error("data/billionaires.json must contain an array.");
  const publicationSync = syncPublishedProfilePagesAndWorldDirectory(people);
  console.log("RICHLIST published profile shell sync: " + publicationSync.createdProfilePages + " English profile pages created.");
  if (publicationSync.indiaWorldRanks) {
    console.log("RICHLIST India publisher ranks: " + publicationSync.indiaWorldRanks.rankedIndiaRows +
      " of " + publicationSync.indiaWorldRanks.matchedRows + " rows; World cross-ranks: " +
      publicationSync.indiaWorldRanks.rankedWorldRows + ".");
  }
  for (const page of publicationSync.worldPages) {
    console.log("RICHLIST world ranking sync: " + page.file + " — " + page.newRows + " real-time rows, " + page.finalRows + " real-time total, " + page.annualRows + " separate annual profiles.");
  }
  let checked = 0, filesChanged = 0, sourceLinksAdded = 0, socialBlocksAdded = 0, comparisonLinksAdded = 0;
  for (const profile of people.filter(person => person && person.status === "published")) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(profile.slug || "")) {
      throw new Error("Invalid published profile slug: " + String(profile.slug));
    }
    for (const hindi of [false]) {
      const relative = (hindi ? "hi/" : "") + profile.slug + ".html";
      const file = path.join(ROOT, relative);
      if (!fs.existsSync(file)) throw new Error("Missing published profile page: " + relative);
      const before = fs.readFileSync(file, "utf8");
      const portraitResult = insertProfilePortrait(before, profile, hindi);
      const staticFields = hideStaticProfileLoadingStatus(syncProfileStaticFields(portraitResult.html, profile, hindi));
      const factsResult = syncProfileFacts(staticFields, profile, hindi);
      const educationResult = syncProfileEducation(factsResult, profile, hindi);
      const timelineResult = syncProfileTimeline(educationResult, profile, hindi);
      const sourceResult = syncProfileSources(timelineResult, profile, hindi);
      // Remove only an empty legacy placeholder if a generated profile already has a source section.
      const cleanedSourceHtml = sourceResult.html.replace(/<div\b(?=[^>]*\bid=["']profile-sources["'])[^>]*>\s*<\/div>/gi, "");
      const wealthResult = syncProfileNetWorth(cleanedSourceHtml, profile, hindi);
      const independentResult = syncProfileIndependentEstimates(wealthResult.html, profile, hindi);
      const socialResult = insertSocialIcons(independentResult.html, profile, hindi);
      const premiumResult = syncPremiumProfileTeaser(socialResult.html, hindi);
      const comparisonResult = insertComparisonLink(premiumResult, profile, hindi);
      sourceLinksAdded += sourceResult.added;
      if (socialResult.added) socialBlocksAdded++;
      if (comparisonResult.added) comparisonLinksAdded++;
      checked++;
      if (comparisonResult.html !== before) {
        fs.writeFileSync(file, comparisonResult.html);
        filesChanged++;
      }
    }
  }
  const inline = syncInlinePersonPortraits(people);
  const cacheVersioning = versionHtmlFiles(listPublicHtmlFiles(ROOT), ROOT);
  console.log("RICHLIST static profile sync: " + checked + " English profile pages checked; " +
    filesChanged + " updated; education, timelines and profile facts refreshed; " + sourceLinksAdded + " source links added; " +
    socialBlocksAdded + " social icon blocks rendered; " + comparisonLinksAdded +
    " profile comparison links added/updated.");
  console.log("RICHLIST all-page inline portraits: " + inline.filesChecked +
    " HTML pages scanned; " + inline.portraitsAdded + " person-name links decorated across " +
    inline.filesChanged + " pages; " + inline.legacyHindiLinksRemoved + " retired Hindi language links removed.");
  console.log("RICHLIST 320px homepage/directory portrait cards updated: " + inline.directoryCardsUpdated + ".");
  console.log("RICHLIST CSS/JS content-hash URLs: " + cacheVersioning.assetReferencesVersioned +
    " HTML references versioned across " + cacheVersioning.filesChanged + " updated HTML pages.");
  console.log("RICHLIST JavaScript module content-hash URLs: " + cacheVersioning.moduleReferencesVersioned +
    " imports versioned across " + cacheVersioning.moduleFilesChanged + " updated JavaScript files.");
}

main();
