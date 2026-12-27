import { json, sameOrigin, getSessionUser, clearSessionCookie, sha256Hex } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const user = await getSessionUser(request, env);
  if (user) {
    const cookieHeader = request.headers.get("Cookie") || "";
    const cookie = cookieHeader.split(";").map(part => part.trim()).find(part => part.startsWith("__Host-richlist_session="));
    if (cookie) {
      const token = cookie.slice("__Host-richlist_session=".length);
      await env.RICHDB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
    }
  }
  return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });
}
