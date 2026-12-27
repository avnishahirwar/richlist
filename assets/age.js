(function (root) {
  "use strict";

  function isDigits(value) {
    return typeof value === "string" && value.length > 0 &&
      Array.from(value).every(char => char >= "0" && char <= "9");
  }

  function parseDateOnly(value) {
    if (
      typeof value !== "string" ||
      value.length !== 10 ||
      value[4] !== "-" ||
      value[7] !== "-"
    ) return null;

    const yearText = value.slice(0, 4);
    const monthText = value.slice(5, 7);
    const dayText = value.slice(8, 10);
    if (!isDigits(yearText) || !isDigits(monthText) || !isDigits(dayText)) return null;

    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() + 1 !== month ||
      check.getUTCDate() !== day
    ) return null;
    return { year, month, day };
  }

  function calculateAge(dateOfBirth, now) {
    const birth = parseDateOnly(dateOfBirth);
    const current = now instanceof Date ? now : new Date();
    if (!birth || Number.isNaN(current.getTime())) return null;

    let age = current.getFullYear() - birth.year;
    const month = current.getMonth() + 1;
    const day = current.getDate();
    if (month < birth.month || (month === birth.month && day < birth.day)) age -= 1;
    return age >= 0 && age < 125 ? age : null;
  }

  function getAge(profile, now) {
    if (!profile || typeof profile !== "object") return null;
    if (profile.date_of_birth) return calculateAge(profile.date_of_birth, now);

    const reported = Number(profile.reported_age);
    if (
      profile.date_of_birth_status === "age_reported_only" &&
      Number.isInteger(reported) &&
      reported >= 0 &&
      reported < 125 &&
      parseDateOnly(profile.reported_age_as_of)
    ) return reported;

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
    if (age === null) {
      return profile && profile.date_of_birth_status === "conflicting"
        ? "Not disclosed — conflicting public dates"
        : "Not publicly disclosed";
    }
    if (profile.date_of_birth) return age + " years";
    return age + " years (reported as of " + profile.reported_age_as_of + ")";
  }

  root.RICHLIST_AGE = Object.freeze({ calculateAge, getAge, ageBand, formatAge });
})(globalThis);
