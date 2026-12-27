(function (root) {
  "use strict";
  function parseDateOnly(value) {
    if (typeof value !== "string") return null;
    const match = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(value);
    if (!match) return null;
    const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCFullYear() !== year || check.getUTCMonth() + 1 !== month || check.getUTCDate() !== day) return null;
    return { year, month, day };
  }
  function calculateAge(dateOfBirth, now) {
    const birth = parseDateOnly(dateOfBirth);
    const current = now instanceof Date ? now : new Date();
    if (!birth || Number.isNaN(current.getTime())) return null;
    let age = current.getFullYear() - birth.year;
    const month = current.getMonth() + 1, day = current.getDate();
    if (month < birth.month || (month === birth.month && day < birth.day)) age -= 1;
    return age >= 0 && age < 125 ? age : null;
  }
  function getAge(profile, now) {
    if (!profile || typeof profile !== "object") return null;
    if (profile.date_of_birth) return calculateAge(profile.date_of_birth, now);
    const reported = Number(profile.reported_age);
    if (profile.date_of_birth_status === "age_reported_only" && Number.isInteger(reported) && reported >= 0 && reported < 125 && parseDateOnly(profile.reported_age_as_of)) return reported;
    return null;
  }
  function ageBand(age) {
    if (!Number.isInteger(age) || age < 0 || age >= 125) return "undisclosed";
    if (age < 30) return "under-30";
    if (age < 40) return "30-39";
    if (age < 50) return "40-49";
    if (age < 60) return "50-59";
    if (age < 70) return "60-69";
    return "70-plus";
  }
  function formatAge(profile, now) {
    const age = getAge(profile, now);
    if (age === null) return profile && profile.date_of_birth_status === "conflicting" ? "Not disclosed — conflicting public dates" : "Not publicly disclosed";
    if (profile.date_of_birth) return age + " years";
    return age + " years (reported as of " + profile.reported_age_as_of + ")";
  }
  root.RICHLIST_AGE = Object.freeze({ calculateAge, getAge, ageBand, formatAge });
})(globalThis);
