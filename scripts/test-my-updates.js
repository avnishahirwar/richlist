import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const api = fs.readFileSync(path.join(root, "functions/api/follows/updates.js"), "utf8");
const ui = fs.readFileSync(path.join(root, "assets/my-updates.js"), "utf8");
const page = fs.readFileSync(path.join(root, "my-updates.html"), "utf8");
const account = fs.readFileSync(path.join(root, "account.html"), "utf8");
const profile = fs.readFileSync(path.join(root, "profile.html"), "utf8");
const profileLoader = fs.readFileSync(path.join(root, "assets/profile.js"), "utf8");
const pushUi = fs.readFileSync(path.join(root, "assets/my-updates.js"), "utf8");

assert.ok(api.includes("requirePremium"), "The aggregate feed must require Premium access.");
assert.ok(api.includes("PREMIUM_FOLLOWS_LIVE"), "The aggregate feed must have a separate Follow release gate.");
assert.ok(api.includes("WHERE f.user_id=?"), "The aggregate feed must be restricted to the signed-in user's follows.");
assert.ok(api.includes("person_news_cache"), "The aggregate feed must read the saved person-news cache.");
assert.ok(api.includes("person_events"), "The aggregate feed must read published person events.");
assert.ok(api.includes("follow_alert_preferences"), "The aggregate feed must return per-person alert preferences.");
assert.ok(api.includes("push_enabled") && api.includes("pushEnabled"), "The aggregate feed must preserve per-person background push preferences.");
assert.ok(api.includes("status='published'"), "Only published events may enter the user feed.");
assert.ok(api.includes("safeHttpsUrl"), "External news and event links must be HTTPS validated.");
assert.ok(!api.includes("api.gdeltproject.org") && !api.includes("api.newscatcher.com"), "The aggregate feed must not make paid or upstream news calls.");

assert.ok(page.includes('name="robots" content="noindex,nofollow"'), "The personalised updates page must not be indexed.");
assert.ok(/(?:\.\/|\/)assets\/my-updates\.js(?:\?[^"']*)?/.test(page), "The personalised updates page must load its controller, including when its URL is content-versioned.");
assert.ok(page.includes("./assets/my-updates.css"), "The personalised updates page must load its stylesheet.");
assert.ok(ui.includes("/api/follows/updates"), "The UI must load the authenticated aggregate feed.");
assert.ok(ui.includes("/api/follows/preferences"), "The UI must save each person's alert preferences.");
assert.ok(ui.includes("Notification.requestPermission"), "Browser alerts must require explicit permission.");
assert.ok(ui.includes("15 * 60 * 1000"), "The live feed should use a moderate polling interval.");
assert.ok(ui.includes("disablePushSubscription") && ui.includes("disable-push-device"), "The dashboard must offer a control to remove this device push subscription.");
assert.ok(page.includes("disable-push-device"), "The My Updates page must expose a device-level push removal control.");
assert.ok(ui.includes("visibilitychange"), "The feed should refresh when the user returns to the page.");
assert.ok(ui.includes("localStorage"), "Seen update IDs should persist between visits on the same browser.");
assert.ok(ui.includes("newsEnabled") && ui.includes("eventsEnabled") && ui.includes("browserEnabled"));
assert.ok(ui.includes("Notification.permission === \"granted\""), "Notifications must respect browser permission.");
assert.ok(pushUi.includes("pushEnabled") && pushUi.includes("ensurePushSubscription"), "My Updates must expose an opt-in background push preference.");

assert.ok(account.includes('href="./my-updates.html"'), "The account page must link to My Updates.");
assert.ok(profile.includes('id="my-updates-link"'), "Followed profile pages must expose a direct My Updates link.");
assert.ok(profileLoader.includes('my-updates-link'), "The My Updates link must appear only after the user follows the person.");

console.log("RICHLIST My Updates and alert feed tests passed.");
