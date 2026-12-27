const COOKIE = "__Host-richlist_session";
const SESSION_DAYS = 30;
const textEncoder = new TextEncoder();
let googleKeysCache = null;
let googleKeysExpiresAt = 0;

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...extraHeaders
    }
  });
}

export function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  return origin === new URL(request.url).origin;
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function base64UrlToBytes(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

function decodeJwtPart(value) {
  return JSON.parse(new TextDecoder().decode(base64UrlToBytes(value)));
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", textEncoder.encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function googleJwks() {
  if (googleKeysCache && Date.now() < googleKeysExpiresAt) return googleKeysCache;
  const response = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
    headers: { accept: "application/json" },
    cf: { cacheTtl: 3600, cacheEverything: true }
  });
  if (!response.ok) throw new Error("Google sign-in verification is temporarily unavailable.");
  const document = await response.json();
  googleKeysCache = document.keys || [];
  googleKeysExpiresAt = Date.now() + 60 * 60 * 1000;
  return googleKeysCache;
}

export async function verifyGoogleCredential(token, clientId) {
  if (typeof token !== "string" || token.length > 12000 || !clientId) {
    throw new Error("Google sign-in is not configured.");
  }
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid Google credential.");
  const header = decodeJwtPart(parts[0]);
  const claims = decodeJwtPart(parts[1]);
  if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported Google credential.");
  const now = Math.floor(Date.now() / 1000);
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(clientId)) throw new Error("Google credential audience mismatch.");
  if (!["accounts.google.com", "https://accounts.google.com"].includes(claims.iss)) throw new Error("Google credential issuer mismatch.");
  if (!claims.sub || !claims.email || claims.email_verified !== true) throw new Error("Google must verify the email address before sign-in.");
  if (!claims.exp || Number(claims.exp) <= now || Number(claims.iat || 0) > now + 300) throw new Error("Google credential has expired or is not yet valid.");
  if (claims.azp && claims.azp !== clientId) throw new Error("Google credential presenter mismatch.");

  const jwk = (await googleJwks()).find(key => key.kid === header.kid);
  if (!jwk) {
    googleKeysExpiresAt = 0;
    const refreshed = (await googleJwks()).find(key => key.kid === header.kid);
    if (!refreshed) throw new Error("Google signing key was not found.");
  }
  const selectedKey = jwk || (await googleJwks()).find(key => key.kid === header.kid);
  const publicKey = await crypto.subtle.importKey(
    "jwk",
    selectedKey,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    publicKey,
    base64UrlToBytes(parts[2]),
    textEncoder.encode(parts[0] + "." + parts[1])
  );
  if (!valid) throw new Error("Google credential signature is invalid.");

  return {
    googleSub: String(claims.sub),
    email: String(claims.email).trim().toLowerCase(),
    fullName: String(claims.name || "").slice(0, 160),
    avatarUrl: typeof claims.picture === "string" ? claims.picture.slice(0, 1000) : ""
  };
}

export async function createSession(db, userId) {
  const raw = new Uint8Array(32);
  crypto.getRandomValues(raw);
  const token = bytesToBase64Url(raw);
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + SESSION_DAYS * 24 * 60 * 60;
  await db.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
  ).bind(tokenHash, userId, expiresAt, now).run();
  return {
    token,
    cookie: COOKIE + "=" + token + "; Path=/; Max-Age=" + (SESSION_DAYS * 24 * 60 * 60) + "; HttpOnly; Secure; SameSite=Lax"
  };
}

export async function getSessionUser(request, env) {
  const cookieHeader = request.headers.get("Cookie") || "";
  const match = cookieHeader.split(";").map(part => part.trim()).find(part => part.startsWith(COOKIE + "="));
  if (!match || !env.RICHDB) return null;
  const token = match.slice((COOKIE + "=").length);
  if (!token || token.length > 256) return null;
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await env.RICHDB.prepare(
    "SELECT u.id, u.email, u.full_name, u.avatar_url, u.auth_provider FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? LIMIT 1"
  ).bind(tokenHash, now).first();
  return row || null;
}

export function clearSessionCookie() {
  return COOKIE + "=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax";
}

export async function getMembership(db, userId) {
  return await db.prepare(
    "SELECT razorpay_subscription_id, plan_id, status, current_start, current_end, charge_at, cancel_at_cycle_end, updated_at FROM subscriptions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1"
  ).bind(userId).first();
}

export function hasPremiumAccess(subscription) {
  if (!subscription) return false;
  const now = Math.floor(Date.now() / 1000);
  const allowedStatus = subscription.status === "active" || subscription.status === "cancelled";
  return allowedStatus && Number(subscription.current_end || 0) > now;
}

export async function razorpayRequest(env, path, method = "GET", body = null) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) throw new Error("Razorpay API credentials are not configured.");
  const auth = btoa(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET);
  const response = await fetch("https://api.razorpay.com/v1" + path, {
    method,
    headers: {
      authorization: "Basic " + auth,
      accept: "application/json",
      ...(body ? { "content-type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = result.error && result.error.description ? result.error.description : "Razorpay request failed.";
    throw new Error(message);
  }
  return result;
}

export async function verifyRazorpayWebhook(rawBody, receivedSignature, secret) {
  if (!secret || !receivedSignature) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const digest = await crypto.subtle.sign("HMAC", key, textEncoder.encode(rawBody));
  const expected = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  if (expected.length !== receivedSignature.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index++) {
    difference |= expected.charCodeAt(index) ^ receivedSignature.charCodeAt(index);
  }
  return difference === 0;
}
