import { json } from "../../_lib/auth.js";

// Public application-server key. The private VAPID key is stored only as a
// Cloudflare Worker secret and is never returned to the browser.
const VAPID_PUBLIC_KEY = "BNn_3wP9iq5b8mFi8F_nTE7XJQlyPWSTQIKQ-nRIK5V50BZDgYFYkEClWGNcQfBUNHeBOQKqrO-5ESZpKGuc4Ps";

export async function onRequestGet() {
  return json({
    available: true,
    publicKey: VAPID_PUBLIC_KEY,
    delivery: "background-web-push"
  }, 200, { "cache-control": "public, max-age=3600" });
}
