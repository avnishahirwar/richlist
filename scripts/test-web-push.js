import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = file => fs.readFileSync(path.join(root, file), "utf8");

const migration = read("migrations/0009_web_push_alerts.sql");
const keyApi = read("functions/api/push/key.js");
const subscribeApi = read("functions/api/push/subscribe.js");
const pushClient = read("assets/push-client.js");
const serviceWorker = read("sw.js");
const worker = read("workers/richlist-push-alerts.js");
const workerConfig = JSON.parse(read("wrangler-richlist-push-alerts.jsonc"));
const preferencesApi = read("functions/api/follows/preferences.js");
const publicKeyApi = read("functions/api/push/key.js");
const updatesUi = read("assets/my-updates.js");
const profileUi = read("assets/person-updates.js");

assert.ok(migration.includes("ALTER TABLE follow_alert_preferences"), "Push settings must extend the existing per-person preference table.");
assert.ok(migration.includes("push_enabled INTEGER NOT NULL DEFAULT 0"), "Existing accounts must remain opted out until the user enables push.");
assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS push_subscriptions"), "Device subscriptions must be stored per account.");
assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS push_alert_log"), "Delivered items must be deduplicated.");
assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS push_scheduler_state"), "News polling must rotate through followed profiles.");

assert.ok(preferencesApi.includes("push_enabled") && preferencesApi.includes("pushEnabled"), "Preference reads and writes must include the push toggle.");
assert.ok(read("functions/api/follows/updates.js").includes("push_enabled") && read("functions/api/follows/updates.js").includes("pushEnabled"), "The aggregate My Updates feed must return the push toggle after refresh.");
assert.ok(subscribeApi.includes("sameOrigin(request)") && subscribeApi.includes("getSessionUser"), "Push subscription writes must be same-origin and authenticated.");
assert.ok(subscribeApi.includes("https:") && subscribeApi.includes("ALLOWED_PUSH_HOSTS"), "Push endpoints must be HTTPS and restricted to known browser push services.");
assert.ok(!keyApi.includes("PRIVATE") && !keyApi.includes('"d"'), "The public-key endpoint must never expose the VAPID private key.");
assert.ok(keyApi.includes("VAPID_PUBLIC_KEY"), "The browser must receive the VAPID public key.");
const apiPublicKey = publicKeyApi.match(/const VAPID_PUBLIC_KEY = "([^"]+)"/)?.[1];
assert.ok(apiPublicKey, "The public key endpoint must contain a VAPID public key.");
assert.equal(workerConfig.vars.VAPID_PUBLIC_KEY, apiPublicKey, "The Pages public key and Worker public-key binding must match.");

assert.ok(pushClient.includes("navigator.serviceWorker.register(\"/sw.js\""), "Push setup must register the root-scope service worker.");
assert.ok(pushClient.includes("pushManager.subscribe"), "Push setup must create a browser subscription.");
assert.ok(pushClient.includes("Notification.requestPermission"), "Push must require explicit notification permission.");
assert.ok(pushClient.includes("savePushBaseline"), "Existing feed items must be baselined to avoid old-item alerts.");
assert.ok(pushClient.includes("disablePushSubscription") && pushClient.includes('method: "DELETE"'), "Users must be able to remove their current device subscription.");
assert.ok(pushClient.includes("subscription.unsubscribe()"), "The local browser subscription must be removed too.");

assert.ok(serviceWorker.includes('addEventListener("push"'), "The service worker must receive background push events.");
assert.ok(serviceWorker.includes("/api/follows/updates"), "The service worker must resolve the private update feed before showing a notice.");
assert.ok(serviceWorker.includes("showNotification"), "The service worker must show a native notification.");
assert.ok(serviceWorker.includes("notificationclick"), "Notification taps must navigate to My Updates.");

assert.ok(worker.includes("async scheduled("), "The Worker must process scheduled background delivery.");
assert.ok(worker.includes("VAPID_PRIVATE_JWK"), "The private VAPID key must be read from a Worker secret.");
assert.ok(worker.includes("crypto.subtle.importKey") && worker.includes("ECDSA"), "VAPID authorization must use P-256 ECDSA.");
assert.ok(worker.includes("Authorization: authorization"), "Push service requests must use VAPID authorization.");
assert.ok(worker.includes('method: "POST"') && worker.includes('body: ""'), "Push service requests use a bodyless Web Push wake-up; user details are fetched only by the signed-in service worker.");
assert.ok(worker.includes("push_alert_log"), "The scheduler must deduplicate delivered updates.");
assert.ok(worker.includes("person_news_cache"), "The scheduler must compare against the saved cache so historical headlines are not resent as new.");
assert.ok(worker.includes("GDELT_REFRESH_URL") && worker.includes("/api/person-updates/"), "The scheduler must refresh through the existing first-party profile news API.");
assert.ok(!worker.includes("api.gdeltproject.org") && !worker.includes("api.newscatcher.com"), "The scheduler must not call a separate news provider directly.");
assert.equal(workerConfig.name, "richlist-push-alerts");
assert.deepEqual(workerConfig.triggers.crons, ["* * * * *"]);
assert.equal(workerConfig.d1_databases[0].binding, "RICHDB");
assert.ok(!JSON.stringify(workerConfig).includes("VAPID_PRIVATE_JWK"), "The private VAPID key must not be stored in GitHub.");

assert.ok(updatesUi.includes("pushEnabled") && updatesUi.includes("ensurePushSubscription"), "My Updates must expose per-person background push controls.");
assert.ok(profileUi.includes("pushEnabled") && profileUi.includes("ensurePushSubscription"), "Individual person profiles must expose the same background push controls.");

console.log("RICHLIST background Web Push alert tests passed.");
