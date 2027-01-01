import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ORIGIN = "https://richlist.pages.dev";

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== ".git" && entry.name !== "node_modules") files.push(...walk(full));
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) files.push(full);
  }
  return files;
}

function decode(value) {
  return String(value || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

function attr(tag, name) {
  const match = tag.match(new RegExp("\\b" + name + "\\s*=\\s*(['\"])([\\s\\S]*?)\\1", "i"));
  return match ? decode(match[2]) : null;
}

function findMeta(html, selector, key) {
  const tags = [...html.matchAll(/<meta\b[^>]*>/gi)];
  const found = tags.find(match => (attr(match[0], selector) || "").toLowerCase() === key.toLowerCase());
  return found ? attr(found[0], "content") : "";
}

function fileForFirstPartyUrl(url) {
  const parsed = new URL(url);
  assert.equal(parsed.origin, ORIGIN, "Image must use the first-party RICHLIST host: " + url);
  return path.join(ROOT, decodeURIComponent(parsed.pathname).replace(/^\/+/, ""));
}

function cleanCanonical(relative) {
  if (relative === "index.html") return ORIGIN + "/";
  if (relative === "hi/index.html") return ORIGIN + "/hi/";
  return ORIGIN + "/" + relative.replace(/\\/g, "/").replace(/\.html$/i, "");
}

const htmlFiles = walk(ROOT);
const htmlPaths = htmlFiles.map(file => path.relative(ROOT, file).replace(/\\/g, "/"));
const pathSet = new Set(htmlPaths);
const metadata = JSON.parse(fs.readFileSync(path.join(ROOT, "data/seo-page-metadata.json"), "utf8"));
const entries = Object.entries(metadata.pages);

assert.equal(entries.length, htmlFiles.length, "Every HTML file must have an SEO manifest record.");
assert.ok(htmlFiles.length >= 80, "SEO validation requires the main public page families to be present.");

const titles = new Set();
const descriptions = new Set();
const canonicalSet = new Set();
let indexableCount = 0;
let expectedImageCount = 0;

for (const relative of htmlPaths) {
  const htmlPath = path.join(ROOT, relative);
  const html = fs.readFileSync(htmlPath, "utf8");
  const record = metadata.pages[relative];

  assert.ok(record, relative + " must have a metadata manifest record.");
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = decode((titleMatch || [])[1] || "").trim();
  const description = findMeta(html, "name", "description") || "";
  const keywords = findMeta(html, "name", "keywords") || "";
  const robots = findMeta(html, "name", "robots") || "";
  const canonicalTag = [...html.matchAll(/<link\b[^>]*>/gi)].map(x => x[0])
    .find(tag => (attr(tag, "rel") || "").toLowerCase() === "canonical");
  const canonical = canonicalTag ? attr(canonicalTag, "href") : null;

  assert.ok(title.length >= 10, relative + " must have a descriptive page title.");
  titles.add(title);
  assert.ok(description.length >= 70 && description.length <= 160,
    relative + " must have a unique, useful meta description of 70–160 characters.");
  descriptions.add(description);
  assert.ok(record.focus_keyword, relative + " must have a primary target keyword.");
  assert.ok(Array.isArray(record.secondary_keywords) && record.secondary_keywords.length >= 2,
    relative + " must have at least two secondary keywords.");
  assert.ok(keywords.split(",").filter(x => x.trim()).length >= 4,
    relative + " must include its page-specific keyword metadata.");
  assert.equal(record.title, title, relative + " title must match the SEO manifest.");
  assert.equal(record.description, description, relative + " description must match the SEO manifest.");
  assert.equal(record.meta_keywords[0], record.focus_keyword,
    relative + " primary keyword must be first in the keyword map.");

  const ogTitle = findMeta(html, "property", "og:title");
  const ogDescription = findMeta(html, "property", "og:description");
  const ogUrl = findMeta(html, "property", "og:url");
  const ogImage = findMeta(html, "property", "og:image");
  const ogImageAlt = findMeta(html, "property", "og:image:alt");
  const twitterCard = findMeta(html, "name", "twitter:card");
  const twitterTitle = findMeta(html, "name", "twitter:title");
  const twitterDescription = findMeta(html, "name", "twitter:description");
  const twitterImage = findMeta(html, "name", "twitter:image");
  const twitterImageAlt = findMeta(html, "name", "twitter:image:alt");

  assert.equal(ogTitle, title, relative + " Open Graph title must match the HTML title.");
  assert.equal(ogDescription, description, relative + " Open Graph description must match the HTML description.");
  assert.ok(ogUrl && ogUrl.startsWith(ORIGIN + "/"), relative + " must have a first-party Open Graph URL.");
  assert.ok(ogImage && ogImage.startsWith(ORIGIN + "/"), relative + " must have a first-party social image.");
  assert.ok(ogImageAlt && ogImageAlt.length >= 12, relative + " Open Graph image must have useful alt text.");
  assert.equal(twitterCard, "summary_large_image", relative + " must define a large Twitter/X preview.");
  assert.equal(twitterTitle, title, relative + " Twitter title must match the HTML title.");
  assert.equal(twitterDescription, description, relative + " Twitter description must match the HTML description.");
  assert.equal(twitterImage, ogImage, relative + " Twitter image must match Open Graph image.");
  assert.equal(twitterImageAlt, ogImageAlt, relative + " Twitter image alt must be consistent.");

  const socialFile = fileForFirstPartyUrl(ogImage);
  assert.ok(fs.existsSync(socialFile), relative + " social image asset must exist.");
  assert.equal(record.open_graph_image, ogImage, relative + " social image must match manifest.");

  const schemaBlocks = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  assert.ok(schemaBlocks.length > 0, relative + " must contain structured data.");
  const schemaTypes = [];
  for (const block of schemaBlocks) {
    const data = JSON.parse(block[1]);
    if (Array.isArray(data)) {
      for (const item of data) if (item["@type"]) schemaTypes.push(item["@type"]);
    } else if (data["@graph"]) {
      for (const item of data["@graph"]) if (item["@type"]) schemaTypes.push(item["@type"]);
    } else if (data["@type"]) {
      schemaTypes.push(data["@type"]);
    }
  }
  assert.ok(schemaTypes.length > 0, relative + " must expose at least one typed JSON-LD entity.");

  const robotsNoindex = /noindex/i.test(robots);
  assert.equal(robotsNoindex, String(record.robots).includes("noindex"),
    relative + " robots manifest must match HTML robots directive.");

  if (!robotsNoindex) {
    indexableCount++;
    const expected = cleanCanonical(relative);
    assert.equal(canonical, expected, relative + " canonical must point to the final clean route, not a redirecting .html URL.");
    assert.equal(record.canonical, canonical, relative + " canonical must match the manifest.");
    assert.ok(!canonicalSet.has(canonical), "Canonical URLs must be unique: " + canonical);
    canonicalSet.add(canonical);
    assert.equal(ogUrl, canonical, relative + " Open Graph URL must match canonical URL.");

    const english = relative.startsWith("hi/") ? relative.slice(3) : relative;
    const hindi = relative.startsWith("hi/") ? relative : "hi/" + relative;
    if (pathSet.has(english) && pathSet.has(hindi)) {
      const links = [...html.matchAll(/<link\b[^>]*>/gi)].map(x => x[0]);
      const getAlternate = code => {
        const match = links.find(tag => (attr(tag, "rel") || "").toLowerCase() === "alternate" &&
          (attr(tag, "hreflang") || "").toLowerCase() === code.toLowerCase());
        return match ? attr(match, "href") : null;
      };
      assert.equal(getAlternate("en-IN"), cleanCanonical(english), relative + " must declare the English target.");
      assert.equal(getAlternate("hi-IN"), cleanCanonical(hindi), relative + " must declare the Hindi target.");
      assert.equal(getAlternate("x-default"), cleanCanonical(english), relative + " must declare the x-default English URL.");
    }
  }

  // Runtime-filled placeholders (for example profile-photo before sign-in) have no src yet and are not sitemap images.
  const imgTags = [...html.matchAll(/<img\b[^>]*>/gi)].map(x => x[0]).filter(tag => attr(tag, "src"));
  assert.equal(imgTags.length, record.page_images.length,
    relative + " image SEO inventory must match the HTML image tags.");
  for (const tag of imgTags) {
    const src = attr(tag, "src") || "";
    const alt = attr(tag, "alt");
    const titleAttr = attr(tag, "title");
    assert.ok(src, relative + " image must have a source.");
    assert.ok(alt !== null, relative + " image must have an alt attribute.");
    if (alt.trim()) assert.ok(titleAttr && titleAttr.trim().length >= 3,
      relative + " meaningful image must have a descriptive title.");
    let target;
    if (/^https?:\/\//i.test(src)) target = fileForFirstPartyUrl(src);
    else if (src.startsWith("/")) {
      const parsedSrc = new URL(src, ORIGIN);
      assert.equal(parsedSrc.origin, ORIGIN, relative + " local image must stay on the first-party host.");
      target = path.join(ROOT, decodeURIComponent(parsedSrc.pathname).replace(/^\/+/, ""));
    } else {
      target = path.resolve(path.dirname(htmlPath), decodeURIComponent(src.split(/[?#]/, 1)[0]));
    }
    assert.ok(fs.existsSync(target), relative + " image file must exist: " + src);
  }

  expectedImageCount += robotsNoindex ? 0 : imgTags.length;
}

assert.equal(titles.size, htmlFiles.length, "Page titles must be unique.");
assert.equal(descriptions.size, htmlFiles.length, "Page descriptions must be unique.");

const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
const sitemapUrls = [...sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map(x => x[1]);
const sitemapImages = [...sitemap.matchAll(/<image:loc>([\s\S]*?)<\/image:loc>/g)].map(x => x[1]);
assert.equal(sitemapUrls.length, indexableCount, "Sitemap must contain every indexable page exactly once.");
assert.equal(new Set(sitemapUrls).size, sitemapUrls.length, "Sitemap URLs must be unique.");
assert.equal(sitemapImages.length, expectedImageCount,
  "Image sitemap must include all on-page images from indexable pages.");
for (const url of sitemapUrls) assert.ok(canonicalSet.has(url), "Sitemap URL must match a clean canonical: " + url);
for (const relative of ["index.html", "hi/index.html", "methodology.html"]) {
  const html = fs.readFileSync(path.join(ROOT, relative), "utf8");
  const schemaBlocks = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  const webpage = schemaBlocks
    .map(match => { try { return JSON.parse(match[1]); } catch { return null; } })
    .find(schema => {
      const types = Array.isArray(schema?.["@type"]) ? schema["@type"] : [schema?.["@type"]];
      return schema && schema.url === metadata.pages[relative]?.canonical &&
        types.some(type => ["WebPage", "AboutPage", "ContactPage", "CollectionPage"].includes(type));
    });
  assert.ok(webpage, relative + " must expose its WebPage schema.");
  assert.match(String(webpage.dateModified || ""), /^\d{4}-\d{2}-\d{2}$/,
    relative + " must carry an explicit, verified content-modified date.");
  const canonical = metadata.pages[relative].canonical;
  const loc = "<loc>" + canonical + "</loc>";
  const index = sitemap.indexOf(loc);
  assert.ok(index >= 0, relative + " must be present in the sitemap.");
  const start = sitemap.lastIndexOf("<url>", index);
  const end = sitemap.indexOf("</url>", index);
  assert.ok(sitemap.slice(start, end).includes("<lastmod>" + webpage.dateModified + "</lastmod>"),
    relative + " sitemap lastmod must match its verified WebPage dateModified.");
}
const aboutCanonical = metadata.pages["about.html"]?.canonical;
const aboutIndex = sitemap.indexOf("<loc>" + aboutCanonical + "</loc>");
const aboutStart = sitemap.lastIndexOf("<url>", aboutIndex);
const aboutEnd = sitemap.indexOf("</url>", aboutIndex);
assert.doesNotMatch(sitemap.slice(aboutStart, aboutEnd), /<lastmod>/,
  "Pages without an editorial review date must not receive a synthetic lastmod.");
for (const url of sitemapImages) assert.ok(fs.existsSync(fileForFirstPartyUrl(url)),
  "Image sitemap asset must exist: " + url);

const robotsTxt = fs.readFileSync(path.join(ROOT, "robots.txt"), "utf8");
assert.ok(robotsTxt.includes(ORIGIN + "/sitemap.xml"), "robots.txt must point at the primary sitemap.");
const favicon = fs.readFileSync(path.join(ROOT, "assets/favicon.svg"), "utf8");
assert.ok(/<title\b[^>]*>RICHLIST logo<\/title>/i.test(favicon), "Favicon must include an accessible title.");
assert.ok(/<desc\b/i.test(favicon), "Favicon must include an accessible description.");

const social = metadata.social_card;
assert.ok(social && social.title && social.caption && social.alt && social.keywords?.length >= 3,
  "Shared social-card image must have title, caption, alt and keyword metadata.");
assert.equal(social.width, 1200, "Social-card width must be 1200px.");
assert.equal(social.height, 630, "Social-card height must be 630px.");
assert.ok(social.byte_size > 0 && social.byte_size < 500000, "Social-card image must be smaller than 500 KB.");
const png = fs.readFileSync(path.join(ROOT, social.path));
assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "Social card must be a valid PNG.");
assert.equal(png.readUInt32BE(16), 1200);
assert.equal(png.readUInt32BE(20), 630);

const people = JSON.parse(fs.readFileSync(path.join(ROOT, "data/billionaires.json"), "utf8"));
const defaultSocialImage = metadata.social_card.url;
for (const person of people.filter(item => item.image && item.image.url && !item.image.local_path)) {
  for (const relative of [person.slug + ".html", "hi/" + person.slug + ".html"]) {
    const page = metadata.pages[relative];
    assert.ok(page, relative + " must retain its metadata entry.");
    assert.equal(page.open_graph_image, defaultSocialImage,
      relative + " must use the first-party social card when its portrait is not stored locally.");
  }
}
const portraits = people.filter(person => person.image && person.image.local_path);
assert.ok(portraits.length >= 14, "At least the 14 rights-reviewed first-party portraits must remain present.");
for (const person of portraits) {
  const image = person.image;
  assert.ok(image.title && image.caption && Array.isArray(image.keywords) && image.keywords.length >= 3,
    person.name + " portrait needs a title, caption and keywords.");
  assert.ok(image.alt && image.credit && image.license && image.license_url && image.source_url,
    person.name + " portrait must retain alt, creator credit, licence and source attribution.");
  assert.ok(fs.existsSync(path.join(ROOT, image.local_path)),
    person.name + " first-party image file must exist.");
  assert.match(image.sha256,/^[a-f0-9]{64}$/i,
    person.name + " portrait must have a verified content hash.");
  assert.equal(image.url, ORIGIN + "/" + image.local_path + "?v=" + image.sha256.slice(0,12),
    person.name + " image URL must be first-party and content-versioned.");
}

for (const slug of ["sudhir-agarwal", "nitin-agrawal"]) {
  const person = people.find(item => item.slug === slug);
  assert.ok(person, slug + " must remain in the published profile data.");
  assert.equal(person.estimated_net_worth, null, slug + " must not carry an unsupported personal net-worth estimate.");
  for (const relative of [slug + ".html", "hi/" + slug + ".html"]) {
    const html = fs.readFileSync(path.join(ROOT, relative), "utf8");
    const titleStart = html.indexOf("<title>");
    const titleEnd = html.indexOf("</title>", titleStart);
    const pageTitle = decode(titleStart >= 0 && titleEnd >= 0 ? html.slice(titleStart + 7, titleEnd) : "");
    assert.doesNotMatch(pageTitle, /net worth|की संपत्ति/i, relative + " must not imply a verified personal net-worth estimate.");
    const pageMetadata = metadata.pages[relative];
    assert.ok(pageMetadata, relative + " must have SEO metadata.");
    assert.doesNotMatch(pageMetadata.focus_keyword, /net worth|संपत्ति/i, relative + " must use a profile keyword rather than a net-worth keyword.");
  }
}


const jointAndFamilyProfiles = [
  "sudhir-samir-mehta",
  "vikram-lal-family",
  "kapil-rahul-bhatia",
  "inder-jaisinghani-family",
  "radhakishan-damani-family",
  "bajaj-family",
  "murali-divi-family",
  "madhukar-parekh-family",
  "jamshyd-godrej-smita-godrej-crishna",
  "shapoor-mistry-family",
  "german-larrea-mota-velasco-family",
  "andreas-von-bechtolsheim-family",
  "thomas-frist-jr-family",
  "he-xiangjian-family"
];
for (const slug of jointAndFamilyProfiles) {
  const person = people.find(item => item.slug === slug);
  assert.ok(person && person.status === "published", slug + " must remain published.");
  assert.equal(person.profile_type, "family_wealth_group");
  assert.equal(person.compare_eligible, false, slug + " must not be treated as an individual wealth comparison subject.");
  assert.ok(person.estimated_net_worth && person.as_of_date, slug + " needs a dated combined estimate.");
  for (const relative of [slug + ".html", "hi/" + slug + ".html"]) {
    const html = fs.readFileSync(path.join(ROOT, relative), "utf8");
    assert.match(html, /<body[^>]*data-prerendered="true"/,
      relative + " must expose a pre-rendered profile without depending on client-side data fetches.");
    assert.doesNotMatch(html, /Loading source-reviewed profile|<div id="profile-content" class="hidden">/,
      relative + " must not ship an empty/loading profile shell.");
    assert.ok(html.includes((person.currency || "USD") + " " + person.estimated_net_worth),
      relative + " must expose the sourced wealth estimate in static HTML.");
    assert.doesNotMatch(html, /USD [0-9.]+ billion billion/,
      relative + " must not duplicate the wealth unit.");
    assert.ok(html.includes(person.as_of_date),
      relative + " must expose the valuation date in static HTML.");
    assert.ok(decode(html).includes(person.wealth_scope),
      relative + " must expose the joint/family wealth limitation in static HTML.");
    assert.ok(html.includes("profile-sources") && person.sources.every(source => html.includes(source.url)),
      relative + " must expose every reviewed source link in static HTML.");
    assert.ok(html.includes("profile-compare-cta") && /individual comparison unavailable|व्यक्तिगत तुलना उपलब्ध नहीं/i.test(html),
      relative + " must disclose that combined wealth is not eligible for an individual comparison.");
    const groupSchema = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
      .map(match => JSON.parse(match[1]))
      .find(schema => schema["@type"] === "Thing" && schema.url === "https://richlist.pages.dev/" + relative.replace(/\.html$/, ""));
    assert.ok(groupSchema, relative + " must use neutral Thing structured data for a joint/family wealth group.");
    assert.doesNotMatch(JSON.stringify(groupSchema), /"@type":"Person"|"@type":"Organization"/,
      relative + " must not misclassify a combined fortune as one person or a legal entity.");
  }
}

const technicalSeoExpectations = {
  "technical-analysis.html": [
    "historical price CSV technical analysis",
    "SMA EMA RSI MACD indicators",
    "RICHLIST Premium CSV analysis",
    "Bollinger Bands ATR"
  ],
  "hi/technical-analysis.html": [
    "CSV टेक्निकल एनालिसिस",
    "ऐतिहासिक कीमत CSV संकेतक",
    "SMA EMA RSI MACD विश्लेषण",
    "RICHLIST Premium"
  ]
};
for (const [relative, expectedKeywords] of Object.entries(technicalSeoExpectations)) {
  const html = fs.readFileSync(path.join(ROOT, relative), "utf8");
  const record = metadata.pages[relative];
  const keywords = findMeta(html, "name", "keywords").split(",").map(value => value.trim());
  assert.deepEqual(record.meta_keywords, expectedKeywords,
    relative + " SEO keyword plan must match the local CSV technical-analysis feature.");
  assert.deepEqual(keywords, expectedKeywords,
    relative + " HTML keywords must be generated from the technical-analysis keyword plan.");
  assert.equal(record.focus_keyword, expectedKeywords[0],
    relative + " must use its feature-specific primary keyword.");
  assert.match(findMeta(html, "name", "description"), /CSV|csv/i,
    relative + " page description must describe the CSV workflow.");
  assert.match(findMeta(html, "name", "robots"), /noindex/i,
    relative + " must remain noindex before Premium launch.");
}

console.log("RICHLIST page and image SEO checks passed.");
console.log("HTML pages: " + htmlFiles.length + "; indexable: " + indexableCount + "; noindex: " + (htmlFiles.length - indexableCount));
console.log("Unique titles and descriptions, clean canonicals, reciprocal hreflang, OG/Twitter, schema, sitemap and image metadata verified.");
console.log("First-party portrait records: " + portraits.length + "; image-sitemap entries: " + expectedImageCount + ".");


const rankingPageExpectations = [
  ["global-top-100.html", "Top 50 Richest People in the World", 50],
  ["hi/global-top-100.html", "दुनिया के 50 सबसे अमीर लोग", 50],
  ["india-top-100.html", "Top 50 Richest People in India", 50],
  ["hi/india-top-100.html", "भारत के 50 सबसे अमीर लोग", 50],
  ["madhya-pradesh-top-100.html", "Madhya Pradesh Wealth Profiles", 12],
  ["hi/madhya-pradesh-top-100.html", "मध्य प्रदेश की धन-संपत्ति प्रोफ़ाइलें", 12],
  ["bhopal-top-100.html", "Bhopal Wealth Profiles", 6],
  ["hi/bhopal-top-100.html", "भोपाल की धन-संपत्ति प्रोफ़ाइलें", 6]
];
for (const [relative, expectedHeading, expectedCount] of rankingPageExpectations) {
  const html = fs.readFileSync(path.join(ROOT, relative), "utf8");
  const heading = decode((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "");
  assert.equal(heading, expectedHeading, relative + " must present its actual ranking scope and target.");
  const rowCount = (html.match(/class="ranking-row"/g) || []).length;
  assert.equal(rowCount, expectedCount, relative + " must only show its verified profile count within the 50-entry limit.");
  const itemList = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .map(match => { try { return JSON.parse(match[1]); } catch { return null; } })
    .find(schema => schema && schema["@type"] === "ItemList");
  assert.ok(itemList, relative + " must have an ItemList schema.");
  assert.equal(itemList.numberOfItems, expectedCount, relative + " ItemList count must match the visible rows.");
  assert.equal(itemList.itemListElement.length, expectedCount, relative + " ItemList elements must match the visible rows.");
  const stats = [...html.matchAll(/<div class="ranking-stat"><strong>(.*?)<\/strong><small>(.*?)<\/small><\/div>/g)].map(x => x[1]);
  assert.deepEqual(stats, [String(expectedCount), "50", expectedCount + "/50"],
    relative + " summary stats must match the visible count and target.");
}
