import { sha256Hex } from "./auth.js";

const textEncoder = new TextEncoder();
const PASSWORD_ITERATIONS = 600000;
const PASSWORD_CONTEXT = "RICHLIST password verification v1";

function hexToBytes(value) {
  if (typeof value !== "string" || !/^(?:[a-f0-9]{2})+$/i.test(value)) throw new Error("Invalid password record.");
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index++) bytes[index] = parseInt(value.slice(index * 2, index * 2 + 2), 16);
  return bytes;
}

function bytesToHex(value) {
  return [...new Uint8Array(value)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function derivePasswordKey(password, salt, iterations) {
  const material = await crypto.subtle.importKey("raw", textEncoder.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    material,
    { name: "HMAC", hash: "SHA-256", length: 256 },
    false,
    ["sign", "verify"]
  );
}

export async function createPasswordCredential(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await derivePasswordKey(password, salt, PASSWORD_ITERATIONS);
  const digest = await crypto.subtle.sign("HMAC", key, textEncoder.encode(PASSWORD_CONTEXT));
  return {
    passwordSalt: bytesToHex(salt),
    passwordHash: bytesToHex(digest),
    passwordIterations: PASSWORD_ITERATIONS
  };
}

export async function verifyPasswordCredential(password, record) {
  const iterations = Number(record?.password_iterations ?? record?.passwordIterations);
  if (typeof password !== "string" || !Number.isInteger(iterations) || iterations < 300000 || iterations > 750000) return false;
  try {
    const salt = hexToBytes(record.password_salt ?? record.passwordSalt);
    const expected = hexToBytes(record.password_hash ?? record.passwordHash);
    if (salt.length !== 16 || expected.length !== 32) return false;
    const key = await derivePasswordKey(password, salt, iterations);
    return await crypto.subtle.verify("HMAC", key, expected, textEncoder.encode(PASSWORD_CONTEXT));
  } catch {
    return false;
  }
}

export async function consumeAuthRateLimit(db, namespace, value, maximum, windowSeconds, now) {
  const keyHash = await sha256Hex(namespace + ":" + value);
  const windowStart = Math.floor(now / windowSeconds) * windowSeconds;
  await db.prepare(
    "INSERT INTO auth_rate_limits (key_hash, action, window_start, attempts) VALUES (?, ?, ?, 1) " +
    "ON CONFLICT(key_hash, action, window_start) DO UPDATE SET attempts = attempts + 1"
  ).bind(keyHash, namespace, windowStart).run();
  const row = await db.prepare(
    "SELECT attempts FROM auth_rate_limits WHERE key_hash = ? AND action = ? AND window_start = ? LIMIT 1"
  ).bind(keyHash, namespace, windowStart).first();
  return Number(row?.attempts || 0) <= maximum;
}
