import assert from "node:assert/strict";
import {
  mergeMissingProfileFieldsFromLocal
} from "../assets/profile-enrichment.js";

const licensedPortrait = {
  url: "https://richlist.pages.dev/assets/library/people/sample/portrait.webp",
  alt: "Sample executive portrait",
  credit: "Photographer / Wikimedia Commons",
  license: "Creative Commons Attribution 4.0 International",
  license_url: "https://creativecommons.org/licenses/by/4.0/",
  source_url: "https://commons.wikimedia.org/wiki/File:Sample.jpg"
};
const verifiedDob = {
  date_of_birth: "1971-06-28",
  date_of_birth_status: "verified",
  date_of_birth_source: {
    title: "Official biography",
    url: "https://example.com/biography"
  },
  date_of_birth_note: null
};
const reportedAge = {
  reported_age: 69,
  reported_age_as_of: "2026-12-26",
  reported_age_source: {
    title: "Dated public profile",
    url: "https://example.com/profile"
  }
};

const api = [
  { slug: "person-one", name: "Person One", profile_type: "person", image: null },
  { slug: "person-two", name: "Person Two", profile_type: "person", date_of_birth: "1960-01-01", date_of_birth_status: "not_verified" },
  { slug: "family-one", name: "Family One", profile_type: "family_wealth_group" },
  { slug: "person-three", name: "Person Three", profile_type: "person", image: licensedPortrait, date_of_birth: "1970-02-03", date_of_birth_status: "verified", date_of_birth_source: { url: "https://example.com/official-date" } }
];
const local = [
  { slug: "person-one", profile_type: "person", image: licensedPortrait, ...verifiedDob },
  { slug: "person-two", profile_type: "person", ...verifiedDob, ...reportedAge },
  { slug: "family-one", profile_type: "family_wealth_group", image: licensedPortrait, ...verifiedDob, ...reportedAge },
  { slug: "person-three", profile_type: "person", image: { ...licensedPortrait, url: "http://example.com/photo.webp" }, ...reportedAge }
];

const merged = mergeMissingProfileFieldsFromLocal(api, local);
assert.equal(merged[0].image.url, licensedPortrait.url);
assert.equal(merged[0].date_of_birth, "1971-06-28");
assert.equal(merged[1].date_of_birth, "1971-06-28", "A verified local DOB should replace an unverified API date.");
assert.equal(merged[1].reported_age, 69);
assert.equal(merged[2].date_of_birth, undefined, "Family profiles must not inherit one member's DOB.");
assert.equal(merged[2].reported_age, undefined, "Family profiles must not inherit one member's age.");
assert.equal(merged[3].image.url, licensedPortrait.url, "A complete API portrait should remain authoritative.");
assert.equal(merged[3].date_of_birth, "1970-02-03", "A complete verified API DOB should remain authoritative.");
assert.equal(api[0].image, null, "The source API array must not be mutated.");
assert.equal(mergeMissingProfileFieldsFromLocal(api, null), api);
assert.equal(mergeMissingProfileFieldsFromLocal(null, local), local);

const {
  getPublicBirthPresentation
} = await import("../assets/profile-enrichment.js");
const unverifiedDob = {
  profile_type: "person",
  date_of_birth: "1970-01-01",
  date_of_birth_status: "not_verified",
  date_of_birth_source: { url: "https://example.com/weak-source" }
};
const safeUnverified = getPublicBirthPresentation(unverifiedDob);
assert.equal(safeUnverified.dateOfBirth, null, "An unverified raw DOB must not be displayed.");
assert.equal(safeUnverified.ageProfile.date_of_birth, null);
assert.equal(safeUnverified.ageProfile.reported_age, null);

const reportedOnly = {
  profile_type: "person",
  date_of_birth: "1970-01-01",
  date_of_birth_status: "not_verified",
  ...reportedAge
};
const safeReported = getPublicBirthPresentation(reportedOnly);
assert.equal(safeReported.dateOfBirth, null, "A reported age must not be converted into an invented DOB.");
assert.equal(safeReported.ageProfile.date_of_birth, null);
assert.equal(safeReported.ageProfile.date_of_birth_status, "age_reported_only");
assert.equal(safeReported.ageProfile.reported_age, 69);

const familyBirth = getPublicBirthPresentation({
  profile_type: "family_wealth_group",
  ...verifiedDob,
  ...reportedAge
});
assert.equal(familyBirth.dateOfBirth, null, "Family/group profiles never display a member's DOB.");
assert.equal(familyBirth.ageProfile, null, "Family/group profiles never display one member's age.");

console.log("RICHLIST profile enrichment tests passed.");
