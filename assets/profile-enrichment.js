function isHttps(value) {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

function isDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isReusablePortrait(image) {
  return Boolean(
    image &&
    isHttps(image.url) &&
    isHttps(image.source_url) &&
    isHttps(image.license_url) &&
    typeof image.credit === "string" && image.credit.trim() &&
    typeof image.license === "string" && image.license.trim() &&
    typeof image.alt === "string" && image.alt.trim()
  );
}

function hasVerifiedDob(profile) {
  return Boolean(
    profile &&
    profile.date_of_birth_status === "verified" &&
    isDateOnly(profile.date_of_birth) &&
    isHttps(profile.date_of_birth_source?.url)
  );
}

function mergeUniqueRows(apiRows, localRows, fields) {
  const output = Array.isArray(apiRows) ? apiRows.filter(item => item && typeof item === "object").slice() : [];
  const makeKey = item => fields.map(field => String(item?.[field] ?? "").trim().toLowerCase());
  const seen = new Set(output.map(item => makeKey(item).join("|")));
  for (const item of Array.isArray(localRows) ? localRows : []) {
    if (!item || typeof item !== "object") continue;
    const values = makeKey(item);
    if (values.every(value => !value)) continue;
    const key = values.join("|");
    if (!seen.has(key)) {
      output.push(item);
      seen.add(key);
    }
  }
  return output;
}

function hasSourcedReportedAge(profile) {
  const age = Number(profile?.reported_age);
  return Boolean(
    Number.isInteger(age) &&
    age >= 0 &&
    age < 125 &&
    isDateOnly(profile?.reported_age_as_of) &&
    isHttps(profile?.reported_age_source?.url)
  );
}

/**
 * D1 releases are intentionally immutable between reviewed imports. The
 * current static Pages dataset can contain newer, editorially reviewed
 * portraits and DOB/age evidence. Fill only missing or unverified API fields;
 * never overwrite a complete API value with weaker static data.
 */
export function mergeMissingProfileFieldsFromLocal(apiRecords, localRecords) {
  if (!Array.isArray(apiRecords)) return Array.isArray(localRecords) ? localRecords : [];
  if (!Array.isArray(localRecords)) return apiRecords;

  const localBySlug = new Map(
    localRecords
      .filter(item => item && typeof item.slug === "string")
      .map(item => [item.slug, item])
  );

  return apiRecords.map(record => {
    if (!record || typeof record.slug !== "string") return record;
    const local = localBySlug.get(record.slug);
    if (!local) return record;

    const patch = {};
    if (!isReusablePortrait(record.image) && isReusablePortrait(local.image)) {
      patch.image = local.image;
    }

    const isFamilyGroup =
      record.profile_type === "family_wealth_group" ||
      local.profile_type === "family_wealth_group";

    if (!isFamilyGroup && hasVerifiedDob(local) && !hasVerifiedDob(record)) {
      patch.date_of_birth = local.date_of_birth;
      patch.date_of_birth_status = local.date_of_birth_status;
      patch.date_of_birth_source = local.date_of_birth_source;
      patch.date_of_birth_note = local.date_of_birth_note || null;
    }

    if (!isFamilyGroup && hasSourcedReportedAge(local) &&
        !hasSourcedReportedAge(record)) {
      patch.reported_age = local.reported_age;
      patch.reported_age_as_of = local.reported_age_as_of;
      patch.reported_age_source = local.reported_age_source;
    }

    for (const [field, keyFields] of [
      ["education", ["qualification", "institution", "year", "source_url"]],
      ["family_members", ["name", "relationship", "source_url"]],
      ["achievements", ["title", "date", "source_url"]]
    ]) {
      if (Array.isArray(local[field]) && local[field].length) {
        const merged = mergeUniqueRows(record[field], local[field], keyFields);
        if (merged.length) patch[field] = merged;
      }
    }

    return Object.keys(patch).length ? { ...record, ...patch } : record;
  });
}


/**
 * Public biodata display policy: never expose a raw date from an immutable
 * API record unless the DOB has a source-reviewed verification flag and
 * source URL. A reported age is allowed only with its own dated evidence.
 * Family/group records never inherit any one member's DOB or age.
 */
export function getPublicBirthPresentation(profile) {
  if (!profile || typeof profile !== "object" ||
      profile.profile_type === "family_wealth_group") {
    return { dateOfBirth: null, ageProfile: null };
  }

  const verifiedDob = hasVerifiedDob(profile);
  const sourcedAge = hasSourcedReportedAge(profile);
  const ageProfile = {
    ...profile,
    date_of_birth: verifiedDob ? profile.date_of_birth : null,
    date_of_birth_status: verifiedDob
      ? "verified"
      : sourcedAge
        ? "age_reported_only"
        : profile.date_of_birth_status === "conflicting"
          ? "conflicting"
          : "not_verified",
    reported_age: sourcedAge ? profile.reported_age : null,
    reported_age_as_of: sourcedAge ? profile.reported_age_as_of : null,
    reported_age_source: sourcedAge ? profile.reported_age_source : null
  };

  return {
    dateOfBirth: verifiedDob ? profile.date_of_birth : null,
    ageProfile
  };
}
