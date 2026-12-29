import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {
  getCurrentPersonalAssets,
  getReportedCurrentPersonalAssets,
  getArchivedPersonalAssets,
  getUnconfirmedStatusPersonalAssets,
  isReusableAssetImage,
  mergePersonalAssetsFromLocal,
  validatePersonalAsset
} from "../assets/personal-assets.js";

const verifiedActive = {
  asset_id:"jet-01",
  asset_type:"private_jet",
  manufacturer:"Example Aerospace",
  model:"Business Jet X",
  relationship:"company_owned",
  ownership_entity:"Example Holdings Ltd",
  lifecycle_status:"active",
  verification_status:"verified",
  reviewed_at:"2026-12-27",
  sources:[{title:"Official disclosure",publisher:"Example",url:"https://example.com/asset"}]
};
const sold = {...verifiedActive, asset_id:"jet-02", lifecycle_status:"sold", event_date:"2026-01-01"};
const destroyed = {...verifiedActive, asset_id:"jet-03", lifecycle_status:"destroyed", event_date:"2026-02-01"};
const reported = {...verifiedActive, asset_id:"jet-04", verification_status:"reported"};
const statusUnknown = {...verifiedActive, asset_id:"jet-unknown", lifecycle_status:"unknown", verification_status:"reported"};
const missingEvidence = {...verifiedActive, asset_id:"jet-05", sources:[]};
const verifiedCar = {
  ...verifiedActive,
  asset_id:"car-01",
  asset_type:"car",
  manufacturer:"Mercedes-Benz",
  model:"Mercedes-Maybach S-Class",
  vehicle_category:"luxury_car",
  model_year:2026
};

assert.deepEqual(validatePersonalAsset(verifiedActive), []);
assert.deepEqual(validatePersonalAsset(verifiedCar), []);
assert.deepEqual(validatePersonalAsset(statusUnknown), [],
  "An unknown lifecycle state must not require an invented event date.");
assert.deepEqual(getUnconfirmedStatusPersonalAssets([statusUnknown]).map(x=>x.asset_id), ["jet-unknown"]);
assert.deepEqual(getUnconfirmedStatusPersonalAssets([verifiedActive, sold, reported]).map(x=>x.asset_id), []);
assert.deepEqual(validatePersonalAsset({...sold,event_date:"2015"}), []);
assert.deepEqual(validatePersonalAsset({...sold,event_date:"2024-10"}), []);
assert.ok(validatePersonalAsset({...sold,event_date:"2024-13"}).some(x=>x.includes("event date")));
assert.deepEqual(getArchivedPersonalAssets([{...sold,verification_status:"reported"}]).map(x=>x.asset_id),["jet-02"]);
for (const [index, assetType] of ["private_jet","business_aircraft","helicopter","yacht","cruise_ship"].entries()) {
  const asset = {
    ...verifiedActive,
    asset_id: "fleet-" + assetType,
    asset_type: assetType,
    manufacturer: "Verified manufacturer " + index,
    model: "Verified model " + index
  };
  assert.deepEqual(validatePersonalAsset(asset), [], assetType + " should be accepted");
  assert.equal(getCurrentPersonalAssets([asset]).length, 1, assetType + " should appear in the active fleet");
}
assert.deepEqual(getCurrentPersonalAssets([sold,destroyed]).length, 0);
assert.deepEqual(getArchivedPersonalAssets([sold,destroyed]).map(x=>x.asset_id), ["jet-02","jet-03"]);
assert.deepEqual(getCurrentPersonalAssets([verifiedCar]).map(x => x.asset_type), ["car"]);
assert.ok(validatePersonalAsset({...verifiedCar, vehicle_category:"private_jet"}).some(x => x.includes("vehicle_category")));
assert.ok(validatePersonalAsset({...verifiedCar, model_year:1700}).some(x => x.includes("model_year")));
assert.ok(validatePersonalAsset({...verifiedCar, vin:"1HGCM82633A004352"}).some(x => x.includes("Sensitive vehicle/location field")));
assert.deepEqual(getCurrentPersonalAssets([verifiedActive,sold,destroyed,reported,missingEvidence]).map(x=>x.asset_id), ["jet-01"]);
assert.deepEqual(getArchivedPersonalAssets([verifiedActive,sold,destroyed,reported]).map(x=>x.asset_id), ["jet-02","jet-03"]);
assert.ok(validatePersonalAsset(missingEvidence).length > 0);
assert.equal(getCurrentPersonalAssets("not-an-array").length, 0);

const verifiedProperty = {
  asset_id:"antilia-property",
  asset_type:"property",
  property_name:"Antilia",
  property_type:"mansion",
  location_region:"Mumbai, Maharashtra, India",
  architect:"Perkins & Will",
  developer_or_builder:"Leighton Holdings",
  land_area_value:48780,
  land_area_unit:"sq_ft",
  built_up_area_value:400000,
  built_up_area_unit:"sq_ft",
  floor_count:27,
  relationship:"family_residence",
  ownership_entity:"Mukesh Ambani family",
  lifecycle_status:"active",
  verification_status:"verified",
  reviewed_at:"2026-12-27",
  sources:[{title:"Tallest house — Antilia",publisher:"Guinness World Records",url:"https://www.guinnessworldrecords.com/world-records/106348-tallest-house"}],
  image:{
    url:"https://upload.wikimedia.org/wikipedia/commons/b/b2/Antilia.JPG",
    alt:"Antilia residential tower in Mumbai.",
    credit:"Krupasindhu Muduli / Wikimedia Commons",
    license:"CC BY-SA 3.0",
    license_url:"https://creativecommons.org/licenses/by-sa/3.0/",
    source_url:"https://commons.wikimedia.org/wiki/File:Antilia.JPG"
  }
};
const reportedProperty = {
  ...verifiedProperty,
  asset_id:"indian-creek-reported",
  property_name:"Indian Creek luxury residence",
  location_region:"Miami-Dade County, Florida, USA",
  relationship:"family_residence",
  verification_status:"reported",
  image:undefined
};
const transferredProperty = {
  ...verifiedProperty,
  asset_id:"transferred-property",
  lifecycle_status:"transferred",
  event_date:"2026-01-01"
};
assert.deepEqual(validatePersonalAsset(verifiedProperty),[]);
assert.deepEqual(getCurrentPersonalAssets([verifiedProperty,reportedProperty,transferredProperty]).map(x=>x.asset_id),["antilia-property"]);
assert.deepEqual(getReportedCurrentPersonalAssets([verifiedProperty,reportedProperty]).map(x=>x.asset_id),["indian-creek-reported"]);
assert.deepEqual(getArchivedPersonalAssets([verifiedProperty,transferredProperty]).map(x=>x.asset_id),["transferred-property"]);
assert.ok(validatePersonalAsset({...verifiedProperty,address:"private street address"}).some(x=>x.includes("Sensitive location/security field")));
assert.ok(validatePersonalAsset({...verifiedProperty,location_region:""}).some(x=>x.includes("public city/region")));
assert.ok(validatePersonalAsset({...verifiedProperty,property_type:"unknown"}).some(x=>x.includes("property_type")));
assert.ok(validatePersonalAsset({...verifiedProperty,image:{url:"https://example.com/image.jpg"}}).some(x=>x.includes("Image")));

const apiProfile = {slug:"mark-zuckerberg",name:"Mark Zuckerberg",rank_global_2026:3};
const localProfile = {slug:"mark-zuckerberg",personal_assets:[verifiedActive]};
const untouchedLocalProfile = {slug:"elon-musk",personal_assets:[]};
const merged = mergePersonalAssetsFromLocal(
  [apiProfile,{slug:"elon-musk",name:"Elon Musk"}],
  [localProfile,untouchedLocalProfile]
);
assert.equal(merged[0].name,"Mark Zuckerberg");
assert.equal(merged[0].personal_assets[0].asset_id,"jet-01");
assert.deepEqual(merged[1].personal_assets,[]);
assert.equal(mergePersonalAssetsFromLocal(null,[localProfile])[0].slug,"mark-zuckerberg");
assert.deepEqual(mergePersonalAssetsFromLocal([apiProfile],null),[apiProfile]);

const reusable = {
  url:"https://images.example.com/asset.webp",
  alt:"Business aircraft",
  credit:"Photographer / source",
  license:"CC BY 4.0",
  license_url:"https://creativecommons.org/licenses/by/4.0/",
  source_url:"https://commons.wikimedia.org/wiki/File:Example"
};
assert.equal(isReusableAssetImage(reusable), true);
assert.equal(isReusableAssetImage({...reusable,license_url:"http://example.com/license"}), false);
assert.ok(validatePersonalAsset({...verifiedActive,image:{url:"https://example.com/image.webp"}}).some(x=>x.includes("Image")));

const publishedPeople = JSON.parse(readFileSync(new URL("../data/billionaires.json", import.meta.url), "utf8"));
const mukesh = publishedPeople.find(person => person.slug === "mukesh-ambani");
assert.ok(mukesh, "Mukesh Ambani profile must exist.");
const reportedCars = (mukesh.personal_assets || []).filter(asset =>
  asset.asset_type === "car" && asset.verification_status === "reported"
);
assert.ok(reportedCars.length >= 5, "Mukesh Ambani's reported car collection must retain the five sourced records.");
for (const car of reportedCars) {
  assert.deepEqual(validatePersonalAsset(car), [], car.asset_id + " must pass personal-asset validation.");
  assert.ok(car.sources.length >= 2, car.asset_id + " must have two or more supporting sources.");
  assert.ok(car.ownership_basis && /reported|report/i.test(car.ownership_basis),
    car.asset_id + " must disclose its reported ownership basis.");
}
assert.ok(reportedCars.some(car => car.asset_id === "mukesh-ambani-rolls-royce-cullinan-reliance" && car.relationship === "company_owned"),
  "The Cullinan bought and registered by Reliance must remain classified as a company-owned record.");
assert.ok(reportedCars.some(car => car.asset_id === "mukesh-ambani-rolls-royce-phantom-viii-reported" && car.relationship === "company_owned"),
  "The Phantom guest-transport cars must not be presented as Mukesh Ambani's personal property.");

const expectedReportedCarCounts = {
  "gautam-adani": 3,
  "cyrus-poonawalla": 3,
  "kumar-mangalam-birla": 2,
  "lakshmi-mittal": 2
};
for (const [slug, minimum] of Object.entries(expectedReportedCarCounts)) {
  const person = publishedPeople.find(item => item.slug === slug);
  assert.ok(person, slug + " profile must exist.");
  const cars = (person.personal_assets || []).filter(asset => asset.asset_type === "car" && asset.verification_status === "reported");
  assert.ok(cars.length >= minimum, slug + " must retain its source-backed reported car records.");
  for (const car of cars) {
    assert.deepEqual(validatePersonalAsset(car), [], car.asset_id + " must pass validation.");
    assert.ok(car.sources.length >= 2, car.asset_id + " must have at least two source links.");
    assert.ok(car.ownership_basis && /reported|report/i.test(car.ownership_basis));
  }
}

const elon = publishedPeople.find(person => person.slug === "elon-musk");
assert.ok(elon, "Elon Musk profile must exist.");
const elonCars = (elon.personal_assets || []).filter(asset =>
  asset.asset_type === "car" && asset.verification_status === "reported"
);
for (const assetId of [
  "elon-musk-ford-model-t-reported",
  "elon-musk-jaguar-e-type-series-1-reported"
]) {
  const car = elonCars.find(asset => asset.asset_id === assetId);
  assert.ok(car, assetId + " must remain in the Elon Musk vehicle collection.");
  assert.deepEqual(validatePersonalAsset(car), [], assetId + " must pass personal-asset validation.");
  assert.equal(car.relationship, "personal_ownership");
  assert.equal(car.lifecycle_status, "active");
  assert.ok(car.sources.length >= 2, assetId + " must have two or more sources.");
  assert.ok(/self-reported|Musk's public post/i.test(car.ownership_basis),
    assetId + " must disclose that the relationship is self-reported.");
}


const mark = publishedPeople.find(person => person.slug === "mark-zuckerberg");
assert.ok(mark, "Mark Zuckerberg profile must exist.");
const markCars = (mark.personal_assets || []).filter(asset =>
  asset.asset_type === "car" && asset.verification_status === "reported"
);
for (const assetId of [
  "mark-zuckerberg-cadillac-ct5-v-blackwing-reported",
  "mark-zuckerberg-porsche-911-gt3-touring-reported"
]) {
  const car = markCars.find(asset => asset.asset_id === assetId);
  assert.ok(car, assetId + " must remain in the Mark Zuckerberg vehicle collection.");
  assert.deepEqual(validatePersonalAsset(car), [], assetId + " must pass personal-asset validation.");
  assert.equal(car.relationship, "personal_ownership");
  assert.equal(car.lifecycle_status, "active");
  assert.ok(car.sources.length >= 2, assetId + " must have two or more sources.");
  assert.ok(/self-reported|Zuckerberg said|Zuckerberg described/i.test(car.ownership_basis),
    assetId + " must disclose that the relationship is self-reported.");
}
assert.ok(!markCars.some(car => car.asset_id.includes("cayenne")),
  "The Cayenne built for Priscilla Chan must not be presented as Mark Zuckerberg's personal car.");


const shiv = publishedPeople.find(person => person.slug === "shiv-nadar");
assert.ok(shiv, "Shiv Nadar profile must exist.");
const shivCars = (shiv.personal_assets || []).filter(asset =>
  asset.asset_type === "car" && asset.verification_status === "reported"
);
for (const assetId of [
  "shiv-nadar-rolls-royce-phantom-reported",
  "shiv-nadar-bentley-mulsanne-reported"
]) {
  const car = shivCars.find(asset => asset.asset_id === assetId);
  assert.ok(car, assetId + " must remain in the Shiv Nadar vehicle collection.");
  assert.deepEqual(validatePersonalAsset(car), [], assetId + " must pass personal-asset validation.");
  assert.equal(car.relationship, "personal_ownership");
  assert.equal(car.lifecycle_status, "active");
  assert.ok(car.sources.length >= 2, assetId + " must have two or more sources.");
  assert.ok(/reported association/i.test(car.ownership_basis),
    assetId + " must disclose the reported ownership basis.");
}

const azim = publishedPeople.find(person => person.slug === "azim-premji");
assert.ok(azim, "Azim Premji profile must exist.");
const azimCars = (azim.personal_assets || []).filter(asset => asset.asset_type === "car");
for (const assetId of [
  "azim-premji-ford-escort-reported",
  "azim-premji-toyota-corolla-reported",
  "azim-premji-mercedes-benz-e-class-reported"
]) {
  const car = azimCars.find(asset => asset.asset_id === assetId);
  assert.ok(car, assetId + " must remain in Azim Premji's vehicle record.");
  assert.deepEqual(validatePersonalAsset(car), [], assetId + " must pass personal-asset validation.");
  assert.equal(car.relationship, "personal_ownership");
  assert.equal(car.lifecycle_status, "unknown");
  assert.equal(car.verification_status, "reported");
  assert.equal(car.event_date, undefined, "Do not infer a sale or transfer date for an asset with unknown status.");
  assert.ok(car.sources.length >= 2, assetId + " must have at least two sources.");
  assert.ok(/current ownership|present possession|current possession|present-day ownership/i.test(car.ownership_basis),
    assetId + " must distinguish historical reporting from present ownership.");
}
assert.equal(getUnconfirmedStatusPersonalAssets(azimCars).length, 3,
  "All Azim Premji historic cars with unknown current status must appear in the status-unconfirmed group.");


const profileRenderer = readFileSync(new URL("../assets/profile.js", import.meta.url), "utf8");
assert.match(profileRenderer, /async function renderProfile\(profile\)/,
  "Profile rendering must be async so optional detail sections can complete before readiness.");
assert.match(profileRenderer, /await Promise\.all\(\[\s*renderVehicleCollection\(profile\),\s*renderPersonalAssets\(profile\)\s*\]\)/,
  "Vehicle and other personal-asset sections must be awaited before the profile is marked ready.");
assert.match(profileRenderer, /\.then\(async records => \{/,
  "The profile-loading continuation must await asynchronous renderProfile.");
assert.match(profileRenderer, /await renderProfile\(profile\);\s*status\.textContent = "";/,
  "The loading status must clear only after all asynchronous profile sections have rendered.");

console.log("RICHLIST personal asset lifecycle and evidence checks passed.");
