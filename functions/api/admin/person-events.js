import { adminGuard, adminResponse, getActiveRelease, readJsonLimited } from "../../_lib/admin.js";
import { validatePersonEvent, validPersonSlug } from "../../_lib/person_updates.js";

function validEventId(value) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function onRequestGet({ request, env }) {
  const access = await adminGuard(request, env);
  if (access.response) return access.response;
  const params = new URL(request.url).searchParams;
  const slug = params.get("slug") || "";
  if (slug && !validPersonSlug(slug)) return adminResponse({ error: "Invalid person slug." }, 400);
  try {
    const result = await env.RICHDB.prepare(
      "SELECT event_id,person_slug,title,description,starts_at,ends_at,time_zone,venue,location,event_url,source_name,source_url,status,verified_at,created_by,created_at,updated_at " +
      "FROM person_events " + (slug ? "WHERE person_slug=? " : "") +
      "ORDER BY starts_at DESC LIMIT 200"
    ).bind(...(slug ? [slug] : [])).all();
    return adminResponse({ events: result.results || [] });
  } catch {
    return adminResponse({ error: "Person-event storage is not ready. Apply migrations/0007_person_updates_and_alerts.sql to RICHDB." }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  const access = await adminGuard(request, env, { write: true });
  if (access.response) return access.response;
  const parsed = await readJsonLimited(request, 16000);
  if (parsed.error) return adminResponse({ error: parsed.error }, parsed.status);

  const validation = validatePersonEvent(parsed.body);
  if (validation.error) return adminResponse({ error: validation.error }, 400);
  const event = validation.event;
  const changeReason = String(parsed.body.changeReason || "").trim().slice(0, 500);
  if (changeReason.length < 8) {
    return adminResponse({ error: "Add an editorial reason and verification note of at least 8 characters." }, 400);
  }
  const suppliedId = parsed.body.eventId;
  if (suppliedId && !validEventId(suppliedId)) return adminResponse({ error: "Invalid event ID." }, 400);
  const eventId = suppliedId || crypto.randomUUID();

  try {
    const release = await getActiveRelease(access.db);
    if (!release) return adminResponse({ error: "No active research release is available." }, 503);
    const person = await access.db.prepare(
      "SELECT 1 AS found FROM intel_records WHERE release_id=? AND record_type='person' AND record_key=? LIMIT 1"
    ).bind(release.release_id, event.personSlug).first();
    if (!person) return adminResponse({ error: "The selected person profile is not in the active published release." }, 404);

    const existing = await env.RICHDB.prepare(
      "SELECT * FROM person_events WHERE event_id=? LIMIT 1"
    ).bind(eventId).first();
    if (existing && existing.person_slug !== event.personSlug) {
      return adminResponse({ error: "An event ID cannot be reassigned to another person." }, 409);
    }

    const now = Math.floor(Date.now() / 1000);
    const startsAt = new Date(event.startsAt).toISOString();
    const endsAt = event.endsAt ? new Date(event.endsAt).toISOString() : null;
    const verifiedAt = event.status === "published" ? new Date().toISOString() : null;

    const after = {
      eventId, personSlug: event.personSlug, title: event.title, description: event.description,
      startsAt, endsAt, timeZone: event.timeZone, venue: event.venue, location: event.location,
      eventUrl: event.eventUrl, sourceName: event.sourceName, sourceUrl: event.sourceUrl,
      status: event.status, verifiedAt
    };
    await env.RICHDB.prepare(
      "INSERT INTO person_events (event_id,person_slug,title,description,starts_at,ends_at,time_zone,venue,location,event_url,source_name,source_url,status,verified_at,created_by,created_at,updated_at) " +
      "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(event_id) DO UPDATE SET " +
      "title=excluded.title,description=excluded.description,starts_at=excluded.starts_at,ends_at=excluded.ends_at," +
      "time_zone=excluded.time_zone,venue=excluded.venue,location=excluded.location,event_url=excluded.event_url," +
      "source_name=excluded.source_name,source_url=excluded.source_url,status=excluded.status," +
      "verified_at=excluded.verified_at,updated_at=excluded.updated_at"
    ).bind(
      eventId,event.personSlug,event.title,event.description,startsAt,endsAt,event.timeZone,
      event.venue,event.location,event.eventUrl,event.sourceName,event.sourceUrl,event.status,
      verifiedAt,access.user.email,existing?.created_at || now,now
    ).run();

    let auditLogged = false;
    try {
      await access.db.prepare(
        "INSERT INTO intel_admin_audit (audit_id,actor_email,action,entity_type,entity_key,before_json,after_json,reason,created_at) VALUES (?,?,?,?,?,?,?,?,?)"
      ).bind(
        crypto.randomUUID(), access.user.email, existing ? "person_event_updated" : "person_event_created",
        "person_event", eventId, existing ? JSON.stringify(existing) : null, JSON.stringify(after),
        changeReason, new Date().toISOString()
      ).run();
      auditLogged = true;
    } catch {
      // Event persistence lives in RICHDB; audit metadata is in INTELDB. Report partial success.
    }

    return adminResponse({
      ok: true,
      eventId,
      status: event.status,
      verifiedAt,
      auditLogged,
      note: event.status === "published"
        ? "Published. The verified event will appear on the person's public profile while it is upcoming."
        : "Saved. Draft and cancelled events remain hidden from public profiles."
    }, existing ? 200 : 201);
  } catch {
    return adminResponse({ error: "Person event could not be saved. Confirm migration 0007 is applied to RICHDB." }, 503);
  }
}
