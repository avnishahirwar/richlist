import fs from "node:fs";
import path from "node:path";

// One-time repository-wide metadata generation; runtime site code remains unchanged.
const ROOT = process.cwd();
const ORIGIN = "https://richlist.pages.dev";
const DEFAULT_IMAGE = ORIGIN + "/assets/seo/richlist-social-card.png";

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

function decode(value) {
  return String(value || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

function escapeHtml(value) {
  return String(value || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function stripHtml(value) {
  return decode(String(value || "").replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")).trim();
}

function cleanSnippet(value, max = 160) {
  const valueText = stripHtml(value).replace(/\s+/g, " ").trim();
  if (valueText.length <= max) return valueText;
  const clipped = valueText.slice(0, max - 1);
  const boundary = clipped.lastIndexOf(" ");
  return (boundary > max * 0.62 ? clipped.slice(0, boundary) : clipped).trim() + "…";
}

function getAttr(tag, name) {
  const re = new RegExp("\\b" + name + "\\s*=\\s*(['\"])([\\s\\S]*?)\\1", "i");
  const match = tag.match(re);
  return match ? decode(match[2]) : null;
}

function removeRetiredHindiLinks(html, relative) {
  const pageUrl = new URL(ORIGIN + "/" + relative.replace(/^\/+/, ""));
  return html.replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, anchor => {
    const openingTag = anchor.match(/^<a\b[^>]*>/i)?.[0] || "";
    const href = getAttr(openingTag, "href");
    if (!href) return anchor;
    try {
      const target = new URL(href, pageUrl);
      const retiredHindiRoute = target.pathname === "/hi" || target.pathname.startsWith("/hi/");
      return target.origin === ORIGIN && retiredHindiRoute ? "" : anchor;
    } catch {
      return anchor;
    }
  });
}

function setAttr(tag, name, value) {
  const escaped = escapeHtml(value);
  const re = new RegExp("(\\b" + name + "\\s*=\\s*)(['\"])([\\s\\S]*?)\\2", "i");
  if (re.test(tag)) return tag.replace(re, "$1\"" + escaped + "\"");
  return tag.replace(/\/?>$/, end => " " + name + "=\"" + escaped + "\"" + end);
}

function upsertMeta(html, attribute, key, value) {
  let kept = false;
  const re = /<meta\b[^>]*>/gi;
  const updated = html.replace(re, tag => {
    const found = getAttr(tag, attribute);
    if (!found || found.toLowerCase() !== key.toLowerCase()) return tag;
    if (kept) return "";
    kept = true;
    return setAttr(tag, "content", value);
  });
  if (kept) return updated;
  return insertHead(html, '<meta ' + attribute + '="' + escapeHtml(key) + '" content="' + escapeHtml(value) + '">');
}

function upsertLink(html, matchAttrs, setAttrs) {
  let kept = false;
  const re = /<link\b[^>]*>/gi;
  const updated = html.replace(re, tag => {
    const matches = Object.entries(matchAttrs).every(([name, value]) => {
      const found = getAttr(tag, name);
      return found && found.toLowerCase() === value.toLowerCase();
    });
    if (!matches) return tag;
    if (kept) return "";
    kept = true;
    let next = tag;
    for (const [name, value] of Object.entries(setAttrs)) next = setAttr(next, name, value);
    return next;
  });
  if (kept) return updated;
  const props = Object.entries({ ...matchAttrs, ...setAttrs })
    .map(([key, value]) => key + '="' + escapeHtml(value) + '"').join(" ");
  return insertHead(html, "<link " + props + ">");
}

function insertHead(html, tag) {
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, tag + "</head>");
  return tag + html;
}

function extractMeta(html, name) {
  const tags = [...html.matchAll(/<meta\b[^>]*>/gi)];
  const tag = tags.find(match => {
    const found = getAttr(match[0], "name");
    return found && found.toLowerCase() === name.toLowerCase();
  });
  return tag ? getAttr(tag[0], "content") : "";
}

function extractProperty(html, property) {
  const tags = [...html.matchAll(/<meta\b[^>]*>/gi)];
  const tag = tags.find(match => {
    const found = getAttr(match[0], "property");
    return found && found.toLowerCase() === property.toLowerCase();
  });
  return tag ? getAttr(tag[0], "content") : "";
}

function extractTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? stripHtml(match[1]) : "";
}

function extractH1(html) {
  const match = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  return match ? stripHtml(match[1]) : "";
}

function personForPath(relative) {
  const slug = relative.replace(/^hi\//, "").replace(/\.html$/i, "");
  return peopleBySlug.get(slug) || null;
}

const specialKeywords = {
  "index.html": ["billionaire intelligence platform", "world billionaires", "Indian billionaires", "business ownership research"],
  "hi/index.html": ["दुनिया के सबसे अमीर लोग", "भारत के अरबपति", "धनाढ्य कारोबारियों की सूची", "संपत्ति और कारोबार"],
  "global-top-100.html": ["top 100 richest people in the world", "world billionaires list", "global wealth rankings", "richest people net worth"],
  "hi/global-top-100.html": ["दुनिया के 100 सबसे अमीर लोग", "विश्व के अरबपति", "दुनिया की संपत्ति रैंकिंग", "सबसे अमीर कारोबारी"],
  "india-top-100.html": ["top 100 richest people in India", "Indian billionaires list", "India wealth rankings", "richest Indian business people"],
  "hi/india-top-100.html": ["भारत के 100 सबसे अमीर लोग", "भारतीय अरबपति सूची", "भारत की संपत्ति रैंकिंग", "भारतीय कारोबारी"],
  "madhya-pradesh-top-100.html": ["richest people in Madhya Pradesh", "Madhya Pradesh business leaders", "MP wealth rankings", "Madhya Pradesh billionaires"],
  "hi/madhya-pradesh-top-100.html": ["मध्य प्रदेश के सबसे अमीर लोग", "मध्य प्रदेश के उद्योगपति", "MP कारोबारी सूची", "मध्य प्रदेश धन-संपत्ति"],
  "bhopal-top-100.html": ["richest people in Bhopal", "Bhopal business leaders", "Bhopal wealth rankings", "Bhopal industrialists"],
  "hi/bhopal-top-100.html": ["भोपाल के सबसे अमीर लोग", "भोपाल के उद्योगपति", "भोपाल कारोबारी सूची", "भोपाल धन-संपत्ति"],
  "today.html": ["daily billionaire wealth changes", "billionaire wealth gains and losses", "source-linked daily wealth estimates", "daily wealth dashboard"],
  "hi/today.html": ["दैनिक धन-संपत्ति बदलाव", "धन-संपत्ति के दैनिक लाभ और नुकसान", "स्रोत-आधारित दैनिक संपत्ति अनुमान", "आज का धन-संपत्ति डैशबोर्ड"],
  "compare.html": ["net worth comparison", "personal wealth comparison report", "compare net worth with billionaires", "wealth comparison tool"],
  "hi/compare.html": ["संपत्ति तुलना रिपोर्ट", "नेट वर्थ तुलना", "अरबपतियों से संपत्ति की तुलना", "व्यक्तिगत संपत्ति रिपोर्ट"],
  "about.html": ["about RICHLIST", "billionaire research platform", "wealth intelligence methodology", "business ownership research"],
  "methodology.html": ["billionaire wealth methodology", "net worth estimate sources", "wealth valuation methodology", "RICHLIST research standards"],
  "editorial-policy.html": ["RICHLIST editorial policy", "wealth research sources", "profile corrections policy", "billionaire data verification"],
  "contact.html": ["contact RICHLIST", "billionaire profile corrections", "source submissions", "editorial enquiries"],
  "privacy.html": ["RICHLIST privacy policy", "account data privacy", "personal information practices", "website privacy"],
  "terms.html": ["RICHLIST terms of use", "public research terms", "website use policy", "Premium service terms"],
  "refund-cancellation.html": ["RICHLIST refund policy", "Premium cancellation policy", "subscription refund information", "membership cancellation"],
  "technical-analysis.html": ["historical price CSV technical analysis", "SMA EMA RSI MACD indicators", "RICHLIST Premium CSV analysis", "Bollinger Bands ATR"],
  "hi/technical-analysis.html": ["CSV टेक्निकल एनालिसिस", "ऐतिहासिक कीमत CSV संकेतक", "SMA EMA RSI MACD विश्लेषण", "RICHLIST Premium"]
};

const pageDescriptions = {
  "404.html": "The requested RICHLIST page could not be found. Return to the homepage or browse the world, India and regional wealth directories.",
  "index.html": "Explore global and Indian billionaires, dated wealth estimates, business profiles and ownership links in RICHLIST's source-led intelligence directory.",
  "hi/index.html": "दुनिया और भारत के धनाढ्य लोगों की स्रोत-आधारित प्रोफ़ाइल, तारीख सहित संपत्ति अनुमान, कारोबार और कंपनी संबंध RICHLIST पर देखें।",
  "about.html": "Learn how RICHLIST researches public billionaire profiles, dated wealth estimates, business histories, company ownership and source-backed claims.",
  "contact.html": "Contact RICHLIST about public profile corrections, source submissions, image attribution, editorial questions and website-related enquiries.",
  "methodology.html": "Read how RICHLIST distinguishes net-worth estimates, source of wealth and disclosed income, and how it dates, checks and cites public data.",
  "editorial-policy.html": "Review RICHLIST's editorial standards for source selection, fact checking, image rights, corrections, estimates and publication decisions.",
  "privacy.html": "Read how RICHLIST handles website visits, account information, sign-in data, privacy requests and personal information.",
  "terms.html": "Review the terms that govern use of RICHLIST public research, profile content, comparison tools and any future Premium features.",
  "refund-cancellation.html": "Read RICHLIST's published rules for Premium cancellations, refunds, billing questions and subscription-related requests.",
  "today.html": "Track source-linked, dated billionaire wealth gains and losses across the World, India, Madhya Pradesh and Bhopal on RICHLIST.",
  "hi/today.html": "RICHLIST पर दुनिया, भारत, मध्य प्रदेश और भोपाल में स्रोत-आधारित दैनिक धन-संपत्ति लाभ और नुकसान देखें।",
  "membership.html": "Review RICHLIST membership information, account access and the current availability of free and planned Premium research features.",
  "premium.html": "Explore the RICHLIST Premium research workspace and see which advanced billionaire, company and ownership intelligence features are currently available.",
  "account.html": "Manage your RICHLIST account and view account-related sign-in and profile settings.",
  "admin.html": "RICHLIST's private editorial administration workspace for authorised content review and publishing tasks.",
  "profile.html": "View the RICHLIST public profile page for a selected account, where account access and public information are available.",
  "technical-analysis.html": "A Premium-only workspace for analysing member-uploaded historical price CSV files with SMA, EMA, RSI, MACD, Bollinger Bands and ATR, calculated locally in the browser. No live quotes or trading signals.",
  "hi/technical-analysis.html": "Premium सदस्यों के लिए historical price CSV का browser में स्थानीय विश्लेषण—SMA, EMA, RSI, MACD, Bollinger Bands और ATR। कोई live भाव या trading signal नहीं दिया जाता।"
};

function focusKeywords(relative, title, h1, person, isHindi) {
  if (specialKeywords[relative]) return specialKeywords[relative];
  if (person) {
    const name = isHindi && person.name_hi ? person.name_hi : person.name;
    const organization = person.organization || (person.companies || []).slice(0, 2).join(" ");
    const hasPersonalEstimate = Boolean(person.estimated_net_worth) && person.compare_eligible !== false;
    if (isHindi) {
      return hasPersonalEstimate
        ? [name + " की संपत्ति", name + " का कारोबार", name + " की प्रोफ़ाइल", organization || "भारतीय धनाढ्य कारोबारी"]
        : [name + " की प्रोफ़ाइल", name + " का कारोबार", organization || "भारतीय कारोबारी प्रोफ़ाइल", "उम्र और सार्वजनिक जानकारी"];
    }
    return hasPersonalEstimate
      ? [name + " net worth", name + " business profile", organization || "billionaire business profile", "dated wealth estimate"]
      : [name + " profile", name + " business profile", organization || "business leadership profile", "age and public information"];
  }
  const base = (h1 || title).replace(/[|—–•:]+/g, " ").replace(/\s+/g, " ").trim();
  if (isHindi) return [base, base + " सूची", "धन-संपत्ति जानकारी", "RICHLIST हिन्दी"];
  return [base || "RICHLIST wealth intelligence", (base || title) + " RICHLIST", "billionaire intelligence", "business research"];
}

function isGenericDescription(text) {
  const t = String(text || "").toLowerCase().trim();
  return !t || t === "today" || t === "profile" ||
    /public profile, business, wealth source and available estimate/.test(t) ||
    /public profile of .*wealth, business, and source of wealth/.test(t) || t.length < 82;
}

function extractBodyDescription(html) {
  const main = (html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) || [])[1] || html;
  const paragraphs = [...main.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map(match => stripHtml(match[1]))
    .filter(text => text.length > 45 && !/followers|advertisement|ad placement|share profile|follow/i.test(text));
  if (paragraphs.length) return paragraphs.slice(0, 2).join(" ");
  return stripHtml((main.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || "");
}

function canonicalFor(relative, current, noindex, person) {
  if (noindex) {
    if (!current) return "";
    try {
      const canonicalUrl = new URL(current);
      canonicalUrl.pathname = canonicalUrl.pathname.replace(/\.html$/i, "");
      return canonicalUrl.href;
    } catch {
      return current;
    }
  }
  if (person) return ORIGIN + (relative.startsWith("hi/") ? "/hi/" : "/") + person.slug;
  if (relative === "index.html") return ORIGIN + "/";
  if (relative === "hi/index.html") return ORIGIN + "/hi/";
  const cleanRoute = relative.replace(/\\/g, "/").replace(/\.html$/i, "");
  return ORIGIN + "/" + cleanRoute;
}

let imageRecordsByPath = new Map();

function firstPartySocialImage(person) {
  const image = person && person.image ? person.image : null;
  let localPath = image && image.local_path ? String(image.local_path) : "";

  if (!localPath && image && image.url) {
    try {
      const parsed = new URL(image.url);
      if (parsed.origin === ORIGIN) localPath = parsed.pathname;
    } catch {}
  }

  localPath = decode(localPath.split("?")[0]).replace(/^\/+/, "");
  if (localPath) {
    const absolutePath = path.resolve(ROOT, localPath);
    const insideRoot = absolutePath.startsWith(ROOT + path.sep);
    if (insideRoot && fs.existsSync(absolutePath) && fs.statSync(absolutePath).isFile()) {
      return {
        url: ORIGIN + "/" + localPath.split(path.sep).join("/") +
          (image && /^[a-f0-9]{64}$/i.test(String(image.sha256 || "")) ? "?v=" + String(image.sha256).slice(0, 12) : ""),
        alt: (image && (image.alt || image.title)) || (person.name + " portrait"),
        mimeType: path.extname(localPath).toLowerCase() === ".png" ? "image/png"
          : path.extname(localPath).toLowerCase() === ".jpg" || path.extname(localPath).toLowerCase() === ".jpeg" ? "image/jpeg"
          : path.extname(localPath).toLowerCase() === ".webp" ? "image/webp" : "image/jpeg"
      };
    }
  }

  return {
    url: DEFAULT_IMAGE,
    alt: "RICHLIST — Global Billionaire Intelligence",
    mimeType: "image/png"
  };
}

function updateImageTags(html) {
  return html.replace(/<img\b[^>]*>/gi, tag => {
    let updated = tag;
    const src = getAttr(tag, "src") || "";
    let localPath = src;
    try {
      if (/^https?:\/\//i.test(src)) localPath = new URL(src).pathname;
    } catch {}
    localPath = decode(localPath.split("?")[0]).replace(/^\/+/, "");
    const record = imageRecordsByPath.get(localPath);
    const alt = getAttr(tag, "alt");
    if (record && (alt === null || !alt.trim())) {
      updated = setAttr(updated, "alt", record.alt || record.title);
    }
    const nextAlt = getAttr(updated, "alt");
    const titleValue = record ? record.title : nextAlt;
    if (titleValue && titleValue.trim()) updated = setAttr(updated, "title", titleValue.trim());
    return updated;
  });
}

function escapeXml(value) {
  return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function addWebPageSchema(html, title, description, canonical, language, image, relative) {
  const type = relative === "about.html" ? "AboutPage" :
    relative === "contact.html" ? "ContactPage" :
    (relative.includes("top-100") ? "CollectionPage" : "WebPage");
  const schemaPattern = /<script\b(?=[^>]*type=["']application\/ld\+json["'])[^>]*>([\s\S]*?)<\/script>/gi;
  let updated = false;
  const reconciled = html.replace(schemaPattern, (whole, json) => {
    try {
      const data = JSON.parse(json);
      const types = Array.isArray(data["@type"]) ? data["@type"] : [data["@type"]];
      if (!types.some(value => ["WebPage", "AboutPage", "ContactPage", "CollectionPage"].includes(value))) return whole;
      data["@context"] = "https://schema.org";
      data["@type"] = type;
      data.name = title;
      data.description = description;
      data.url = canonical;
      data.inLanguage = language;
      data.isPartOf = data.isPartOf || { "@type": "WebSite", "name": "RICHLIST", "url": ORIGIN };
      data.publisher = data.publisher || { "@type": "Organization", "name": "RICHLIST", "url": ORIGIN };
      data.primaryImageOfPage = { "@type": "ImageObject", "url": image };
      let opening = whole.slice(0, whole.indexOf(">") + 1);
      if (!/\bdata-seo-webpage=["']true["']/i.test(opening)) {
        opening = opening.replace(/<script\b/i, '<script data-seo-webpage="true"');
      }
      updated = true;
      return opening + JSON.stringify(data) + "</script>";
    } catch {
      return whole;
    }
  });
  if (updated) return reconciled;
  const data = {
    "@context": "https://schema.org",
    "@type": type,
    "name": title,
    "description": description,
    "url": canonical,
    "inLanguage": language,
    "isPartOf": { "@type": "WebSite", "name": "RICHLIST", "url": ORIGIN },
    "publisher": { "@type": "Organization", "name": "RICHLIST", "url": ORIGIN },
    "primaryImageOfPage": { "@type": "ImageObject", "url": image }
  };
  return insertHead(html, '<script type="application/ld+json" data-seo-webpage="true">' + JSON.stringify(data) + "</script>");
}

function pairPaths(relative, files) {
  const english = relative.startsWith("hi/") ? relative.slice(3) : relative;
  const hindi = relative.startsWith("hi/") ? relative : "hi/" + relative;
  if (!files.has(english) || !files.has(hindi)) return null;
  return { english, hindi };
}

const peoplePath = path.join(ROOT, "data/billionaires.json");
const people = JSON.parse(fs.readFileSync(peoplePath, "utf8"));
const peopleBySlug = new Map(people.map(person => [person.slug, person]));
imageRecordsByPath = new Map();
for (const person of people) {
  if (!person.image || !person.image.local_path) continue;
  person.image.title = person.image.title || person.image.alt || (person.name + " portrait");
  person.image.caption = person.image.caption || person.image.alt || person.image.title;
  person.image.keywords = [
    person.name,
    person.name + " portrait",
    person.name + " RICHLIST profile",
    person.industry ? person.industry + " portrait" : "billionaire portrait"
  ].filter(Boolean);
  imageRecordsByPath.set(person.image.local_path.replace(/^\/+/, ""), {
    title: person.image.title,
    alt: person.image.alt || person.image.title,
    caption: person.image.caption,
    keywords: person.image.keywords
  });
}
fs.writeFileSync(peoplePath, JSON.stringify(people, null, 2) + "\n");
const htmlFiles = walk(ROOT).filter(file => file.toLowerCase().endsWith(".html"));
const relativeFiles = htmlFiles.map(file => path.relative(ROOT, file).replace(/\\/g, "/"));
const fileSet = new Set(relativeFiles);
const processed = new Map();
const manifest = {};
const sitemapRows = [];
let repairedDescriptions = 0;
let repairedCanonicals = 0;

for (const file of htmlFiles) {
  const relative = path.relative(ROOT, file).replace(/\\/g, "/");
  const isHindi = relative.startsWith("hi/");
  const language = isHindi ? "hi-IN" : "en-IN";
  const person = (() => {
    const slug = relative.replace(/^hi\//, "").replace(/\.html$/i, "");
    return peopleBySlug.get(slug) || null;
  })();
  let html = fs.readFileSync(file, "utf8");
  const title = extractTitle(html) || extractH1(html) || "RICHLIST — Billionaire Intelligence";
  const h1 = extractH1(html);
  const noindex = relative === "404.html" || /<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html);
  const oldDescription = extractMeta(html, "description");
  let description = oldDescription;

  if (person && (isGenericDescription(oldDescription) || (isHindi && oldDescription.length < 115))) {
    description = (isHindi && person.summary_hi) ? person.summary_hi : person.summary;
  }
  if (!description || description.trim().length < 70 || description.trim().toLowerCase() === "today") {
    description = pageDescriptions[relative] || extractBodyDescription(html) ||
      title + " — public wealth intelligence, business context and source-linked research from RICHLIST.";
  }
  description = cleanSnippet(description, 160);
  if (description !== oldDescription) repairedDescriptions++;

  let finalTitle = title;
  if (person) {
    const displayName = isHindi ? (person.name_hi || person.name) : person.name;
    const hasPersonalEstimate = Boolean(person.estimated_net_worth) && person.compare_eligible !== false;
    const hasAge = Boolean(person.date_of_birth || person.reported_age);
    if (isHindi) {
      finalTitle = hasPersonalEstimate
        ? displayName + " की संपत्ति, कारोबार और प्रोफ़ाइल | RICHLIST हिन्दी"
        : displayName + (hasAge ? " की प्रोफ़ाइल, उम्र और कारोबार | RICHLIST हिन्दी" : " की प्रोफ़ाइल और कारोबार | RICHLIST हिन्दी");
    } else {
      finalTitle = hasPersonalEstimate
        ? displayName + " Net Worth, Business & Profile | RICHLIST"
        : displayName + (hasAge ? " Profile, Age & Business | RICHLIST" : " Profile & Business | RICHLIST");
    }
  }
  if (finalTitle !== title) html = html.replace(/<title[^>]*>[\s\S]*?<\/title>/i, "<title>" + escapeHtml(finalTitle) + "</title>");

  const existingCanonicalTag = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/i);
  const existingCanonical = existingCanonicalTag ? getAttr(existingCanonicalTag[0], "href") : "";
  const canonical = canonicalFor(relative, existingCanonical, noindex, person);
  if (canonical && canonical !== existingCanonical) repairedCanonicals++;

  const keywords = focusKeywords(relative, finalTitle, h1, person, isHindi).filter(Boolean).slice(0, 5);
  const focusKeyword = keywords[0];
  const socialImage = firstPartySocialImage(person);
  const image = socialImage.url;
  const imageAlt = socialImage.alt;
  const urlValue = canonical || canonicalFor(relative, "", false, person);
  const descriptionValue = description || pageDescriptions[relative] || "Source-led billionaire wealth and business research from RICHLIST.";

  html = updateImageTags(html);
  html = upsertMeta(html, "name", "description", descriptionValue);
  html = upsertMeta(html, "name", "keywords", keywords.join(", "));
  html = upsertMeta(html, "name", "robots", noindex ? (extractMeta(html, "robots") || "noindex,follow") : (extractMeta(html, "robots") || "index,follow"));
  html = upsertMeta(html, "property", "og:title", finalTitle);
  html = upsertMeta(html, "property", "og:description", descriptionValue);
  html = upsertMeta(html, "property", "og:type", extractProperty(html, "og:type") || (person ? "profile" : "website"));
  html = upsertMeta(html, "property", "og:site_name", "RICHLIST");
  html = upsertMeta(html, "property", "og:locale", isHindi ? "hi_IN" : "en_IN");
  html = upsertMeta(html, "property", "og:url", urlValue);
  html = upsertMeta(html, "property", "og:image", image);
  html = upsertMeta(html, "property", "og:image:alt", imageAlt);
  html = upsertMeta(html, "property", "og:image:type", socialImage.mimeType);
  html = upsertMeta(html, "name", "twitter:card", "summary_large_image");
  html = upsertMeta(html, "name", "twitter:title", finalTitle);
  html = upsertMeta(html, "name", "twitter:description", descriptionValue);
  html = upsertMeta(html, "name", "twitter:image", image);
  html = upsertMeta(html, "name", "twitter:image:alt", imageAlt);
  html = upsertMeta(html, "name", "author", "RICHLIST Editorial");
  if (canonical) html = upsertLink(html, { rel: "canonical" }, { href: canonical });
  html = upsertLink(html, { rel: "icon" }, { href: ORIGIN + "/assets/favicon.svg" });
  html = addWebPageSchema(html, finalTitle, descriptionValue, urlValue, isHindi ? "hi" : "en", image, relative);

  // Profile review dates are editorial freshness metadata; keep them separate
  // from the valuation date. Only add dateModified when the profile record
  // contains a real, validated YYYY-MM-DD review date.
  const profileReviewedAt = person && /^\d{4}-\d{2}-\d{2}$/.test(String(person.reviewed_at || ""))
    ? person.reviewed_at : null;
  let pageModifiedAt = null;
  const existingWebPageSchema = [...html.matchAll(/<script\b(?=[^>]*data-seo-webpage=["']true["'])[^>]*>([\s\S]*?)<\/script>/gi)][0];
  if (existingWebPageSchema) {
    try {
      const existingSchema = JSON.parse(existingWebPageSchema[1]);
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(existingSchema.dateModified || ""))) {
        pageModifiedAt = existingSchema.dateModified;
      }
    } catch {}
  }
  const reviewedAt = profileReviewedAt || pageModifiedAt;
  if (reviewedAt) {
    const webpagePattern = /<script\b(?=[^>]*data-seo-webpage=["']true["'])[^>]*>([\s\S]*?)<\/script>/i;
    if (webpagePattern.test(html)) {
      html = html.replace(webpagePattern, (whole, json) => {
        try {
          const schema = JSON.parse(json);
          schema.dateModified = reviewedAt;
          return whole.slice(0, whole.indexOf(">") + 1) + JSON.stringify(schema) + "</script>";
        } catch {
          return whole;
        }
      });
    }
  }

  // RICHLIST is English-only. Remove legacy Hindi alternate URLs from every canonical page.
  html = html.replace(/<link\b(?=[^>]*\bhreflang=.hi-IN)[^>]*>\s*/gi, "");
  html = html.replace(/<link\b(?=[^>]*\bhreflang=.x-default)[^>]*>\s*/gi, "");
  // Remove visible legacy language-switch links as well as hreflang metadata.
  // This keeps deleted /hi routes out of static HTML and prevents broken internal links.
  html = html.replace(/<a\\b[^>]*\\bhref=(["'])([^"']+)\\1[^>]*>[\\s\\S]*?<\\/a>/gi,
    (anchor, quote, href) => {
      try {
        const target = new URL(href, ORIGIN);
        return target.origin === ORIGIN && /^\\/hi(?:\\/|$)/i.test(target.pathname) ? "" : anchor;
      } catch {
        return anchor;
      }
    });


  // Strip links to retired Hindi routes so English pages never point to deleted pages.
  html = html.replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, tag => {
    const href = getAttr(tag, "href") || "";
    const relativeHref = href.replace(/^https?:\/\/[^/]+/i, "");
    return /^(?:\/|\.\/|\.\.\/)?hi(?:\/|$)/i.test(relativeHref) ? "" : tag;
  });

  html = removeRetiredHindiLinks(html, relative);
  fs.writeFileSync(file, html);

  const imageList = [...html.matchAll(/<img\b[^>]*>/gi)].map(match => {
    const tag = match[0];
    const src = getAttr(tag, "src") || "";
    let localPath = src;
    try { if (/^https?:\/\//i.test(src)) localPath = new URL(src).pathname; } catch {}
    localPath = decode(localPath.split("?")[0]).replace(/^\/+/, "");
    const record = imageRecordsByPath.get(localPath);
    return {
      src,
      alt: getAttr(tag, "alt") || "",
      title: getAttr(tag, "title") || getAttr(tag, "alt") || "",
      keywords: record ? record.keywords : []
    };
  }).filter(item => item.src);

  manifest[relative] = {
    language: "en",
    title: finalTitle,
    description: descriptionValue,
    canonical: canonical || null,
    robots: noindex ? (extractMeta(html, "robots") || "noindex,follow") : "index,follow",
    focus_keyword: focusKeyword,
    secondary_keywords: keywords.slice(1),
    meta_keywords: keywords,
    open_graph_image: image,
    image_alt: imageAlt,
    page_images: imageList
  };

  if (!noindex && canonical && relative !== "404.html") {
    const xml = ["  <url>", "    <loc>" + escapeXml(canonical) + "</loc>"];
    // A sitemap lastmod must reflect a meaningful content review, not simply
    // the date this repository-wide metadata generator happened to run.
    if (reviewedAt) xml.push("    <lastmod>" + escapeXml(reviewedAt) + "</lastmod>");
    for (const item of imageList) {
      const imageUrl = item.src.startsWith("http") ? item.src : ORIGIN + (item.src.startsWith("/") ? item.src : "/" + item.src);
      xml.push("    <image:image>");
      xml.push("      <image:loc>" + escapeXml(imageUrl) + "</image:loc>");
      if (item.title) xml.push("      <image:title>" + escapeXml(item.title) + "</image:title>");
      if (item.alt) xml.push("      <image:caption>" + escapeXml(item.alt) + "</image:caption>");
      xml.push("    </image:image>");
    }
    xml.push("  </url>");
    sitemapRows.push(xml.join("\n"));
  }
}

const faviconPath = path.join(ROOT, "assets/favicon.svg");
if (fs.existsSync(faviconPath)) {
  let favicon = fs.readFileSync(faviconPath, "utf8");
  if (!/<title\b/i.test(favicon)) {
    favicon = favicon.replace(/<svg\b([^>]*)>/i,
      '<svg role="img" aria-labelledby="richlist-favicon-title richlist-favicon-desc"$1><title id="richlist-favicon-title">RICHLIST logo</title><desc id="richlist-favicon-desc">Gold R monogram on a dark background.</desc>');
    fs.writeFileSync(faviconPath, favicon);
  }
}

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  sitemapRows.join("\n"),
  "</urlset>",
  ""
].join("\n");
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), sitemap);
const socialCardPath = path.join(ROOT, "assets/seo/richlist-social-card.png");
const socialCard = {
  path: "assets/seo/richlist-social-card.png",
  url: DEFAULT_IMAGE,
  title: "RICHLIST — Global Billionaire Intelligence",
  alt: "RICHLIST — Global Billionaire Intelligence. Know the wealth. Discover the business. Understand the empire.",
  caption: "RICHLIST is a source-led billionaire intelligence platform covering public wealth estimates, business histories and ownership research.",
  keywords: ["RICHLIST", "global billionaire intelligence", "billionaire wealth research", "Indian billionaires", "business ownership intelligence"],
  mime_type: "image/png",
  width: 1200,
  height: 630,
  byte_size: fs.existsSync(socialCardPath) ? fs.statSync(socialCardPath).size : null
};
fs.writeFileSync(path.join(ROOT, "data/seo-page-metadata.json"), JSON.stringify({
  generated_at: new Date().toISOString(),
  source: "RICHLIST HTML and first-party billionaire profile records",
  note: "Target keyword planning and legacy meta keywords are descriptive metadata, not a Google ranking guarantee. Google Search does not use the meta keywords tag for indexing or ranking.",
  social_card: socialCard,
  pages: manifest
}, null, 2) + "\n");

console.log("RICHLIST SEO metadata refreshed.");
console.log("HTML pages: " + htmlFiles.length);
console.log("Description updates: " + repairedDescriptions);
console.log("Canonical URLs added: " + repairedCanonicals);
console.log("Indexable sitemap URLs: " + sitemapRows.length);
console.log("Page keyword records: " + Object.keys(manifest).length);
