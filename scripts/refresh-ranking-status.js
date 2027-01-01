import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = 100;
const IST_OFFSET_MINUTES = 330;
const AUDIT_DAY = "Monday";
const AUDIT_HOUR_IST = 8;
const AUDIT_MINUTE_IST = 47;

function readJson(root, relative) {
  return JSON.parse(fs.readFileSync(path.join(root, relative), "utf8"));
}

function readText(root, relative) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

function visibleRows(html, file) {
  const rows = (html.match(/<tr\b[^>]*class=["'][^"']*\branking-row\b[^"']*["']/gi) || []).length;
  if (!rows) throw new Error("No published ranking rows found in " + file);
  return rows;
}

function personalRankCount(people, key) {
  return people.filter(person =>
    person && person.status === "published" &&
    Number.isInteger(person[key]) && person[key] >= 1 && person[key] <= TARGET
  ).length;
}

function newestDate(values) {
  const dates = values.filter(value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))).sort();
  return dates.at(-1) || null;
}

function ageInDays(dateString, now) {
  if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return null;
  const source = Date.parse(dateString + "T00:00:00Z");
  if (!Number.isFinite(source)) return null;
  return Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - source) / 86400000);
}

function freshness(dateString, maxAgeDays, now) {
  const age = ageInDays(dateString, now);
  if (age === null) return { status: "undated", age_days: null };
  if (age < 0) return { status: "future_dated", age_days: age };
  return { status: age <= maxAgeDays ? "fresh" : "review_due", age_days: age, review_window_days: maxAgeDays };
}

function nextWeeklyRun(now) {
  const istNow = new Date(now.getTime() + IST_OFFSET_MINUTES * 60000);
  const day = istNow.getUTCDay();
  let daysUntilMonday = (8 - day) % 7;
  const currentMinutes = istNow.getUTCHours() * 60 + istNow.getUTCMinutes();
  const scheduledMinutes = AUDIT_HOUR_IST * 60 + AUDIT_MINUTE_IST;
  if (daysUntilMonday === 0 && currentMinutes >= scheduledMinutes) daysUntilMonday = 7;
  const nextLocal = Date.UTC(
    istNow.getUTCFullYear(),
    istNow.getUTCMonth(),
    istNow.getUTCDate() + daysUntilMonday,
    AUDIT_HOUR_IST,
    AUDIT_MINUTE_IST,
    0
  );
  return new Date(nextLocal - IST_OFFSET_MINUTES * 60000).toISOString();
}

function regionResult({
  key, labelEn, labelHi, htmlEn, htmlHi, pageEn, pageHi, people, rankKey,
  sourceName, sourceUrl, sourceAsOf, sourceReviewedAt, maxAgeDays, noteEn, noteHi, now
}) {
  const countEn = visibleRows(htmlEn, pageEn);
  const countHi = visibleRows(htmlHi, pageHi);
  if (countEn !== countHi) {
    throw new Error("English/Hindi visible row counts differ for " + key + ": " + countEn + " vs " + countHi);
  }
  if (countEn > TARGET) throw new Error(key + " contains more than the " + TARGET + "-entry directory target.");
  const ranked = personalRankCount(people, rankKey);
  const freshnessState = freshness(sourceAsOf, maxAgeDays, now);
  return {
    label_en: labelEn,
    label_hi: labelHi,
    page_en: "/" + pageEn.replace(/\.html$/, ""),
    page_hi: "/" + pageHi.replace(/\.html$/, ""),
    published_entries: countEn,
    target_entries: TARGET,
    remaining_to_target: Math.max(0, TARGET - countEn),
    individually_ranked_profiles: ranked,
    coverage_status: countEn >= TARGET ? "complete" : "in_progress",
    source_name: sourceName,
    source_url: sourceUrl,
    source_valuation_as_of: sourceAsOf,
    source_last_reviewed: sourceReviewedAt || null,
    freshness_status: freshnessState.status,
    source_age_days: freshnessState.age_days,
    freshness_window_days: maxAgeDays,
    note_en: noteEn,
    note_hi: noteHi
  };
}

export function createRankingStatus({ root = ROOT, now = new Date() } = {}) {
  const people = readJson(root, "data/billionaires.json");
  const india = readJson(root, "data/forbes-india-rich-list-2026.json");
  const regional = readJson(root, "data/regional-richest.json");
  const today = readJson(root, "data/today-movers.json");
  const locationProfiles = readJson(root, "data/location-profiles.json");

  if (!Array.isArray(people) || !Array.isArray(india.entries) || !Array.isArray(regional.states) || !Array.isArray(regional.districts)) {
    throw new Error("One or more ranking source datasets have an invalid structure.");
  }

  const worldDates = people
    .filter(person => person && person.status === "published")
    .map(person => person.global_realtime_snapshot?.as_of_date || person.global_net_worth_as_of_date)
    .filter(Boolean);
  const worldDate = newestDate(worldDates);
  const worldProfile = people.find(person => person?.global_realtime_snapshot?.as_of_date === worldDate);
  const mpRecord = regional.states.find(item => item.slug === "madhya-pradesh");
  const bhopalRecord = regional.districts.find(item => item.slug === "bhopal");
  if (!mpRecord?.person || !bhopalRecord?.person) {
    throw new Error("Regional source records for Madhya Pradesh and Bhopal must be reviewed before the audit can publish.");
  }

  const regions = {
    world: regionResult({
      key: "world", labelEn: "World", labelHi: "विश्व",
      htmlEn: readText(root, "global-top-100.html"), htmlHi: readText(root, "hi/global-top-100.html"),
      pageEn: "global-top-100.html", pageHi: "hi/global-top-100.html",
      people, rankKey: "rank_global_personal_2026",
      sourceName: "Forbes Real-Time dated profile snapshots",
      sourceUrl: worldProfile?.global_realtime_snapshot?.source_url || "https://www.forbes.com/real-time-billionaires/",
      sourceAsOf: worldDate,
      sourceReviewedAt: worldProfile?.global_realtime_snapshot?.accessed_date || worldDate,
      maxAgeDays: 14,
      noteEn: "The directory uses dated profile-level estimates. It is not a continuous live feed; older rows retain their own valuation dates. Family and joint fortunes are not treated as individual personal wealth.",
      noteHi: "इस directory में तारीख़ वाले व्यक्तिगत अनुमान हैं। यह लगातार चलने वाला live feed नहीं है; पुराने records की अपनी valuation dates रहती हैं। पारिवारिक संयुक्त संपत्ति को व्यक्तिगत संपत्ति नहीं माना जाता।",
      now
    }),
    india: regionResult({
      key: "india", labelEn: "India", labelHi: "भारत",
      htmlEn: readText(root, "india-top-100.html"), htmlHi: readText(root, "hi/india-top-100.html"),
      pageEn: "india-top-100.html", pageHi: "hi/india-top-100.html",
      people, rankKey: "rank_india_personal_2026",
      sourceName: india.publisher + " — 2026 annual rich list",
      sourceUrl: india.source_url,
      sourceAsOf: india.valuation_as_of_date,
      sourceReviewedAt: india.accessed_date || india.published_date,
      maxAgeDays: 365,
      noteEn: "The 100 entries follow a dated annual publisher list. They are not daily market valuations. Combined family fortunes remain labelled separately from personal estimates.",
      noteHi: "100 entries एक तारीख़ वाली वार्षिक publisher list पर आधारित हैं। ये daily market valuations नहीं हैं। संयुक्त पारिवारिक संपत्ति को व्यक्तिगत अनुमान से अलग दिखाया गया है।",
      now
    }),
    "madhya-pradesh": regionResult({
      key: "madhya-pradesh", labelEn: "Madhya Pradesh", labelHi: "मध्य प्रदेश",
      htmlEn: readText(root, "madhya-pradesh-top-100.html"), htmlHi: readText(root, "hi/madhya-pradesh-top-100.html"),
      pageEn: "madhya-pradesh-top-100.html", pageHi: "hi/madhya-pradesh-top-100.html",
      people, rankKey: "rank_madhya_pradesh_personal_2026",
      sourceName: "Hurun India 2026 regional coverage and cited local reporting",
      sourceUrl: mpRecord.person.sources?.[0]?.url || "",
      sourceAsOf: mpRecord.person.valuation_date || regional.reviewed_at,
      sourceReviewedAt: regional.reviewed_at,
      maxAgeDays: 180,
      noteEn: "Regional coverage includes source-reviewed people and business-location evidence. A company office or facility does not prove residence or a district-specific personal-wealth rank.",
      noteHi: "क्षेत्रीय सूची में स्रोत-समीक्षित लोग और व्यवसायिक स्थान का प्रमाण भी हो सकता है। कंपनी का कार्यालय या संयंत्र निवास अथवा जिले की व्यक्तिगत संपत्ति रैंक का प्रमाण नहीं है।",
      now
    }),
    bhopal: regionResult({
      key: "bhopal", labelEn: "Bhopal", labelHi: "भोपाल",
      htmlEn: readText(root, "bhopal-top-100.html"), htmlHi: readText(root, "hi/bhopal-top-100.html"),
      pageEn: "bhopal-top-100.html", pageHi: "hi/bhopal-top-100.html",
      people, rankKey: "rank_bhopal_personal_2026",
      sourceName: "Hurun India 2026 regional coverage and cited Bhopal reporting",
      sourceUrl: bhopalRecord.person.sources?.[0]?.url || "",
      sourceAsOf: bhopalRecord.person.valuation_date || regional.reviewed_at,
      sourceReviewedAt: regional.reviewed_at,
      maxAgeDays: 180,
      noteEn: "The page is a source-reviewed local directory. Business-location associations and a reported regional leader are not a complete census of Bhopal residents or a guaranteed district-wide wealth ranking.",
      noteHi: "यह स्रोत-समीक्षित स्थानीय directory है। व्यवसायिक स्थान का संबंध और रिपोर्ट में बताया गया क्षेत्रीय शीर्ष नाम, भोपाल के सभी निवासियों की पूरी गणना या जिले की संपूर्ण संपत्ति रैंकिंग नहीं है।",
      now
    })
  };

  const sourceUrls = new Set();
  for (const person of people) {
    for (const source of person?.sources || []) {
      if (typeof source?.url === "string" && /^https:\/\//i.test(source.url)) sourceUrls.add(source.url);
    }
    for (const source of person?.public_reference_sources || []) {
      if (typeof source?.url === "string" && /^https:\/\//i.test(source.url)) sourceUrls.add(source.url);
    }
  }

  return {
    schema_version: 1,
    generated_at: now.toISOString(),
    schedule: {
      frequency: "weekly",
      weekday: AUDIT_DAY,
      local_time: "08:47",
      timezone: "Asia/Kolkata",
      next_run_at: nextWeeklyRun(now),
      mechanism: "GitHub Actions scheduled workflow on the free public-repository runner"
    },
    automation: {
      type: "source_freshness_and_coverage_audit",
      source_updates_are_automatic: false,
      rankings_are_auto_promoted: false,
      paid_data_apis_used: false,
      external_scraping_used: false,
      note_en: "This free job audits the source data already maintained in the repository and publishes its status. A new person, net-worth estimate or rank is only published after a permitted public source has been checked and the change is reviewed in GitHub.",
      note_hi: "यह मुफ़्त job repository में पहले से मौजूद source data की जाँच कर उसका status प्रकाशित करता है। नया व्यक्ति, संपत्ति अनुमान या rank तभी प्रकाशित होगा जब अनुमत सार्वजनिक स्रोत जाँचा जाए और बदलाव GitHub में review हो।"
    },
    audited_records: {
      published_profiles: people.filter(person => person?.status === "published").length,
      annual_india_source_entries: india.entries.length,
      regional_states: regional.states.length,
      madhya_pradesh_districts: regional.districts.length,
      regional_location_associations: locationProfiles.profiles.length,
      unique_profile_source_urls: sourceUrls.size,
      today_snapshot_date: today.snapshot_date || null
    },
    regions
  };
}

export function writeRankingStatus(options = {}) {
  const root = options.root || ROOT;
  const output = path.join(root, "data", "ranking-update-status.json");
  const status = createRankingStatus(options);
  fs.writeFileSync(output, JSON.stringify(status, null, 2) + "\n");
  console.log("RICHLIST weekly free ranking audit updated: " +
    Object.entries(status.regions).map(([key, region]) =>
      key + " " + region.published_entries + "/" + region.target_entries +
      " (individual ranks: " + region.individually_ranked_profiles + ")"
    ).join("; "));
  return status;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeRankingStatus();
}
