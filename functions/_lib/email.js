const encoder = new TextEncoder();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isOtpRecipientAllowed(env, email) {
  const allowlistedEmail = String(env?.EMAIL_OTP_ALLOWED_EMAIL || "").trim().toLowerCase();
  if (!allowlistedEmail) return true;
  return String(email || "").trim().toLowerCase() === allowlistedEmail;
}

export function isSmtpConfigured(env) {
  const host = String(env?.SMTP_HOST || "").trim();
  const username = String(env?.SMTP_USERNAME || "").trim();
  const password = String(env?.SMTP_PASSWORD || "");
  const from = String(env?.SMTP_FROM || username).trim();
  const port = Number(env?.SMTP_PORT || 465);
  const allowedSmtpHost = /^(?:smtp\.gmail\.com|smtp(?:pro)?\.zoho\.(?:com|in|eu|jp|sa|com\.au|com\.cn))$/i.test(host);
  return allowedSmtpHost &&
    EMAIL_RE.test(username) &&
    EMAIL_RE.test(from) &&
    Boolean(password) &&
    port === 465;
}

export async function hmacSha256Hex(secret, value) {
  if (typeof secret !== "string" || secret.length < 12) throw new Error("Email authentication secret is not configured.");
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export function constantTimeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function base64(value) {
  const bytes = encoder.encode(value);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
  }
  return btoa(binary);
}

async function readReply(reader, state) {
  let timeoutId;
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error("SMTP server response timed out.")), 15000);
  });
  const read = (async () => {
    const lines = [];
    let code = "";
    while (true) {
      const boundary = state.buffer.indexOf("\r\n");
      if (boundary < 0) {
        if (state.buffer.length > 8192) throw new Error("SMTP server response is too large.");
        const chunk = await reader.read();
        if (chunk.done) throw new Error("SMTP connection closed unexpectedly.");
        state.buffer += new TextDecoder().decode(chunk.value, { stream: true });
        continue;
      }
      const line = state.buffer.slice(0, boundary);
      state.buffer = state.buffer.slice(boundary + 2);
      if (line.length > 1000 || lines.length >= 20) throw new Error("SMTP server response is too large.");
      lines.push(line);
      const match = line.match(/^(\d{3})([ -])/);
      if (!match) throw new Error("SMTP server returned an invalid response.");
      if (!code) code = match[1];
      if (match[1] !== code) throw new Error("SMTP server returned an inconsistent response.");
      if (match[2] === " ") return { code: Number(code), lines };
    }
  })();
  try {
    return await Promise.race([read, timeout]);
  } finally {
    clearTimeout(timeoutId);
  }
}

function assertReply(reply, allowed) {
  if (!allowed.includes(reply.code)) throw new Error("SMTP transaction was rejected.");
}

async function command(writer, reader, state, value, allowed) {
  await writer.write(encoder.encode(value + "\r\n"));
  const reply = await readReply(reader, state);
  assertReply(reply, allowed);
  return reply;
}

export async function sendSmtpEmail(env, { to, subject, text }) {
  if (!isSmtpConfigured(env)) throw new Error("SMTP delivery is not configured.");
  const recipient = String(to || "").trim().toLowerCase();
  const from = String(env.SMTP_FROM || env.SMTP_USERNAME).trim().toLowerCase();
  const username = String(env.SMTP_USERNAME).trim();
  const host = String(env.SMTP_HOST).trim();
  const port = Number(env.SMTP_PORT || 465);
  const password = String(env.SMTP_PASSWORD);
  const safeSubject = String(subject || "");
  const safeText = String(text || "");
  if (!EMAIL_RE.test(recipient) || /[\r\n]/.test(safeSubject) || !safeSubject || !safeText || safeText.length > 12000) {
    throw new Error("Email message is invalid.");
  }

  // Approved Gmail and Zoho submission endpoints use implicit TLS on port 465. Credentials never enter a URL or log.
  const { connect } = await import("cloudflare:sockets");
  const socket = connect({ hostname: host, port }, { secureTransport: "on" });
  let reader;
  let writer;
  const state = { buffer: "" };
  try {
    await socket.opened;
    reader = socket.readable.getReader();
    writer = socket.writable.getWriter();
    assertReply(await readReply(reader, state), [220]);
    await command(writer, reader, state, "EHLO richlist.pages.dev", [250]);
    await command(writer, reader, state, "AUTH LOGIN", [334]);
    await command(writer, reader, state, base64(username), [334]);
    await command(writer, reader, state, base64(password), [235]);
    await command(writer, reader, state, "MAIL FROM:<" + from + ">", [250]);
    await command(writer, reader, state, "RCPT TO:<" + recipient + ">", [250, 251]);
    await command(writer, reader, state, "DATA", [354]);

    const subjectHeader = "=?UTF-8?B?" + base64(safeSubject) + "?=";
    const messageId = "<" + crypto.randomUUID() + "@richlist.pages.dev>";
    const body = safeText.replace(/\r\n/g, "\n").replace(/\r/g, "\n")
      .split("\n").map(line => line.startsWith(".") ? "." + line : line).join("\r\n");
    const message = [
      "From: RICHLIST <" + from + ">",
      "To: <" + recipient + ">",
      "Subject: " + subjectHeader,
      "Date: " + new Date().toUTCString(),
      "Message-ID: " + messageId,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      body,
      "."
    ].join("\r\n");
    await writer.write(encoder.encode(message + "\r\n"));
    assertReply(await readReply(reader, state), [250]);
    await command(writer, reader, state, "QUIT", [221]);
    return { ok: true };
  } finally {
    try { reader?.releaseLock(); } catch {}
    try { writer?.releaseLock(); } catch {}
    try { await socket.close(); } catch {}
  }
}
