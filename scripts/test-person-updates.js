import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  validPersonSlug,
  safeHttpsUrl,
  validatePersonEvent,
  normalizeGdeltArticles,
  normalizeNewsCatcherArticles
} from "../functions/_lib/person_updates.js";

assert.equal(validPersonSlug("elon-musk"), true);
assert.equal(validPersonSlug("../elon"), false);
assert.equal(validPersonSlug("Elon Musk"), false);
assert.equal(safeHttpsUrl("https://example.com/event"), "https://example.com/event");
assert.equal(safeHttpsUrl("javascript:alert(1)"), null);
assert.equal(safeHttpsUrl("http://example.com"), null);

const validEvent = validatePersonEvent({
  personSlug: "elon-musk",
  title: "Annual investor conference",
  description: "A public investor event.",
  startsAt: "2027-02-10T10:00:00+05:30",
  endsAt: "2027-02-10T12:00:00+05:30",
  timeZone: "Asia/Kolkata",
  venue: "Convention Centre",
  location: "Mumbai, India",
  eventUrl: "https://example.com/event",
  sourceName: "Official event page",
  sourceUrl: "https://example.com/announcement",
  status: "published"
});
assert.equal(validEvent.error, undefined);
assert.equal(validEvent.event.personSlug, "elon-musk");
assert.equal(validEvent.event.status, "published");
assert.equal(validatePersonEvent({ ...validEvent.event, eventUrl: "javascript:alert(1)" }).error !== undefined, true);
assert.equal(validatePersonEvent({ ...validEvent.event, startsAt: "tomorrow" }).error !== undefined, true);
assert.equal(validatePersonEvent({ ...validEvent.event, endsAt: "2027-02-10T09:00:00+05:30" }).error !== undefined, true);
assert.equal(validatePersonEvent({ ...validEvent.event, sourceUrl: "http://example.com/source" }).error !== undefined, true);

const normalized = normalizeGdeltArticles({
  articles: [
    {
      title: "A sufficiently long public news headline about Elon Musk",
      url: "https://news.example/story-1",
      seendate: "20261228T041500Z",
      domain: "news.example",
      language: "English",
      sourcecountry: "India"
    },
    {
      title: "Duplicate URL should not be returned in the feed",
      url: "https://news.example/story-1",
      seendate: "20261228T041600Z"
    },
    {
      title: "Unsafe URL should be rejected",
      url: "javascript:alert(1)"
    }
  ]
});
assert.equal(normalized.length, 1);
assert.equal(normalized[0].indexedAt, "2026-12-28T04:15:00Z");
assert.equal(normalized[0].domain, "news.example");

const normalizedNewsCatcher = normalizeNewsCatcherArticles({
  results: [
    {
      id: "story-123",
      title: "A public business news headline about Elon Musk and Tesla",
      url: "https://publisher.example/elon-story",
      published_at: "2026-12-28T04:15:00+00:00",
      source: { name: "Publisher Example", domain: "publisher.example" },
      language: "en"
    },
    {
      id: "unsafe",
      title: "Unsafe destination must not enter the public feed",
      url: "http://publisher.example/unsafe",
      published_at: "2026-12-28T04:16:00+00:00",
      source: { name: "Publisher Example", domain: "publisher.example" }
    }
  ]
});
assert.equal(normalizedNewsCatcher.length, 1);
assert.equal(normalizedNewsCatcher[0].id, "story-123");
assert.equal(normalizedNewsCatcher[0].publishedAt, "2026-12-28T04:15:00.000Z");
assert.equal(normalizedNewsCatcher[0].sourceName, "Publisher Example");
assert.equal(normalizedNewsCatcher[0].domain, "publisher.example");

const root = process.cwd();
const profileLoader = fs.readFileSync(path.join(root, "assets/profile.js"), "utf8");
const ui = fs.readFileSync(path.join(root, "assets/person-updates.js"), "utf8");
const migration = fs.readFileSync(path.join(root, "migrations/0007_person_updates_and_alerts.sql"), "utf8");
const preferencesApi = fs.readFileSync(path.join(root, "functions/api/follows/preferences.js"), "utf8");
const updatesApi = fs.readFileSync(path.join(root, "functions/api/person-updates/[slug].js"), "utf8");
const pushClient = fs.readFileSync(path.join(root, "assets/push-client.js"), "utf8");
const newsCacheMigration = fs.readFileSync(path.join(root, "migrations/0008_person_news_cache.sql"), "utf8");
assert.ok(/import\("\/assets\/person-updates\.js(?:\?[^"]*)?"\)/.test(profileLoader));
assert.ok(ui.includes("Media Mentions & Public Coverage") && ui.includes("Upcoming Public Events"));
assert.ok(ui.includes("मीडिया उल्लेख एवं सार्वजनिक कवरेज"));
assert.ok(ui.includes("Older coverage may exist."));
assert.ok(ui.includes("Notification.requestPermission"));
assert.ok(ui.includes("15 * 60 * 1000"), "Followed profile alerts should use a moderate polling interval.");
assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS person_events"));
assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS follow_alert_preferences"));
assert.ok(preferencesApi.includes("sameOrigin(request)"));
assert.ok(preferencesApi.includes("push_enabled") && preferencesApi.includes("pushEnabled"));
assert.ok(ui.includes("pushEnabled") && ui.includes("ensurePushSubscription"));
assert.ok(pushClient.includes("pushManager.subscribe"));
assert.ok(newsCacheMigration.includes("CREATE TABLE IF NOT EXISTS person_news_cache"));
assert.ok(newsCacheMigration.includes("CREATE TABLE IF NOT EXISTS person_news_api_state"));
assert.ok(updatesApi.includes("UPDATE person_news_api_state"));
assert.ok(updatesApi.includes("UPSTREAM_RATE_LIMIT_BACKOFF_MS"));
assert.ok(updatesApi.includes("GDELT_CACHE_TTL_MS"));
assert.ok(updatesApi.includes("NEWSCATCHER_CACHE_TTL_MS"));
assert.ok(ui.includes("newsStale"));
assert.ok(ui.includes("article.publishedAt"));
assert.ok(ui.includes("newsProviderLink"));
assert.ok(updatesApi.includes("env.NEWSCATCHER_API_KEY"));
assert.ok(updatesApi.includes("https://api.newscatcherapi.com/news-api/search"));
assert.ok(updatesApi.includes('effort: "low"'));
assert.ok(updatesApi.includes("NEWSCATCHER_CACHE_TTL_MS = 24 * 60 * 60 * 1000"));
assert.ok(updatesApi.includes("claimProviderRequest"));
assert.equal(typeof normalizeNewsCatcherArticles, "function");

console.log("RICHLIST person updates and follow alert tests passed.");
