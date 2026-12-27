import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = file => fs.readFileSync(path.join(root,file),"utf8");
const profiles = JSON.parse(read("data/billionaires.json"));
const schema = JSON.parse(read("data/profile-schema.json"));
const definition = schema.properties?.personal_assets;

assert.ok(Array.isArray(profiles),"Billionaire data must remain an array.");
assert.ok(definition,"The profile schema must expose optional personal_assets.");
assert.deepEqual(definition.items.required,[
  "asset_id","asset_type","manufacturer","model","ownership_type","status","status_as_of","sources"
]);
assert.deepEqual(definition.items.properties.asset_type.enum,[
  "private_jet","aircraft","helicopter","yacht","cruise_vessel"
]);
assert.deepEqual(definition.items.properties.status.enum,["active","sold","destroyed","retired"]);
assert.equal(definition.items.additionalProperties,false,"Unknown asset fields must be rejected.");
assert.equal(definition.items.properties.image.additionalProperties,false,"Image rights metadata must be explicit.");

const allowedTypes = new Set(definition.items.properties.asset_type.enum);
const allowedStatuses = new Set(definition.items.properties.status.enum);
const allowedOwnership = new Set(definition.items.properties.ownership_type.enum);
const prohibitedFields = new Set([
  "registration","registration_number","tail_number","imo","mmsi",
  "live_location","current_location","route","flight_route","schedule","tracking_url"
]);

let checked = 0;
for (const profile of profiles) {
  if (!Array.isArray(profile.personal_assets)) continue;
  const ids = new Set();
  for (const asset of profile.personal_assets) {
    checked++;
    assert.ok(asset && typeof asset.asset_id==="string",profile.slug+" asset needs an id.");
    assert.ok(!ids.has(asset.asset_id),profile.slug+" has duplicate asset id "+asset.asset_id);
    ids.add(asset.asset_id);
    assert.ok(allowedTypes.has(asset.asset_type),profile.slug+" has unsupported asset type.");
    assert.ok(allowedStatuses.has(asset.status),profile.slug+" has unsupported asset status.");
    assert.ok(allowedOwnership.has(asset.ownership_type),profile.slug+" has unsupported ownership class.");
    assert.ok(asset.manufacturer && asset.model,profile.slug+" asset needs manufacturer and model.");
    assert.match(asset.status_as_of,/^\d{4}-\d{2}-\d{2}$/,profile.slug+" asset needs a status date.");
    assert.ok(Array.isArray(asset.sources) && asset.sources.length>0,profile.slug+" asset needs evidence.");
    const claims = asset.sources.flatMap(source => {
      assert.ok(source.title && source.publisher,profile.slug+" source needs title and publisher.");
      assert.match(source.url,/^https:\/\//i,profile.slug+" asset source must use HTTPS.");
      assert.ok(Array.isArray(source.claims_supported) && source.claims_supported.length>0);
      return source.claims_supported;
    });
    assert.ok(claims.some(value=>["identity","manufacturer_model"].includes(value)),
      profile.slug+" needs evidence for asset identity/model.");
    assert.ok(claims.includes("status"),profile.slug+" needs evidence for the current/former status.");
    if (asset.ownership_type==="reported_use_only") {
      assert.ok(claims.includes("operation"),profile.slug+" reported-use records need operation evidence.");
    } else if (asset.ownership_type!=="unknown") {
      assert.ok(claims.includes("ownership"),profile.slug+" ownership claims need ownership evidence.");
    }
    if(asset.status==="sold" || asset.status==="destroyed" || asset.status==="retired"){
      assert.ok(asset.status_as_of,profile.slug+" former asset must retain its status date.");
    }
    if(asset.image){
      for(const key of ["url","alt","credit","license","license_url","source_url"]) assert.ok(asset.image[key],profile.slug+" asset image missing "+key);
      for(const key of ["url","license_url","source_url"]) assert.match(asset.image[key],/^https:\/\//i);
    }
    for(const key of Object.keys(asset)) {
      assert.ok(!prohibitedFields.has(key),profile.slug+" must not expose sensitive tracking field "+key);
    }
  }
}

const renderer = read("assets/profile.js");
for(const token of [
  "function renderPersonalAssets(profile)",
  "item.status === \"active\"",
  "[\"sold\",\"destroyed\",\"retired\"]",
  "personal_assets",
  "claims_supported.includes(\"status\")",
  "safeHttps(image.url)",
  "ownership_type"
]){
  assert.ok(renderer.includes(token),"Profile renderer must implement "+token);
}
assert.ok(renderer.includes("staticRecords"),"Profile loader must pick up curated fleet data from the static editorial dataset.");

const css=read("styles.css");
for(const token of [".personal-assets-section",".personal-assets-grid",".personal-asset-card",".personal-asset-image",".personal-asset-status"]){
  assert.ok(css.includes(token),"Stylesheet must include "+token);
}

console.log("RICHLIST personal aircraft and vessel checks passed.");
console.log("Validated "+checked+" curated asset record(s); active assets are separated from sold, destroyed and retired history.");
