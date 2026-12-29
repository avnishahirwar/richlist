import assert from "node:assert/strict";
import "../assets/age.js";
const age = globalThis.RICHLIST_AGE;
assert.ok(age, "RICHLIST age helpers must be available");
const today = new Date(2026, 11, 27);
assert.equal(age.calculateAge("1980-12-27", today), 46);
assert.equal(age.calculateAge("1980-12-28", today), 45);
assert.equal(age.calculateAge("2000-02-29", new Date(2025, 1, 28)), 24);
assert.equal(age.calculateAge("2000-02-29", new Date(2025, 2, 1)), 25);
assert.equal(age.calculateAge("2027-01-01", today), null);
assert.equal(age.calculateAge("1950-02-30", today), null);
assert.equal(age.calculateAge("not-a-date", today), null);
assert.equal(age.calculateAge(null, today), null);
assert.equal(age.getAge({ date_of_birth: "1962-06-24" }, today), 64);
assert.equal(age.getAge({ date_of_birth_status: "conflicting" }, today), null);
assert.equal(age.getAge({ date_of_birth_status: "age_reported_only", reported_age: 69, reported_age_as_of: "2026-12-26" }, today), 69);
assert.equal(age.ageBand(29), "under-30");
assert.equal(age.ageBand(30), "30-39");
assert.equal(age.ageBand(39), "30-39");
assert.equal(age.ageBand(40), "40-49");
assert.equal(age.ageBand(50), "50-59");
assert.equal(age.ageBand(60), "60-69");
assert.equal(age.ageBand(69), "60-69");
assert.equal(age.ageBand(70), "70-plus");
assert.equal(age.ageBand(null), "undisclosed");
assert.equal(age.formatAge({ date_of_birth: "1962-06-24" }, today), "64 years");
assert.equal(age.formatAge({ date_of_birth_status: "conflicting" }, today), "Not disclosed — conflicting public dates");

const profiles = JSON.parse(await import("node:fs").then(({ readFileSync }) =>
  readFileSync(new URL("../data/billionaires.json", import.meta.url), "utf8")
));
const vinod = profiles.find(profile => profile.slug === "vinod-kumar-agarwal");
assert.ok(vinod, "Vinod Kumar Agarwal profile must exist.");
assert.equal(vinod.reported_age, 57);
assert.equal(vinod.reported_age_as_of, "2021-10-28");
assert.equal(vinod.date_of_birth_status, "age_reported_only");
assert.equal(age.getAge(vinod, today), 57, "Historical age must not be converted to a present-day estimate.");
assert.equal(age.formatAge(vinod, today), "57 years (reported as of 2021-10-28)");
assert.equal(vinod.reported_age_source?.url, "https://hurun.net/en-us/info/detail?num=PVVW1DYHITVN");

console.log("RICHLIST age calculation and age-range tests passed.");
