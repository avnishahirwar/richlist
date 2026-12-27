import assert from "node:assert/strict";
import {
  getCurrentPersonalAssets,
  getArchivedPersonalAssets,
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
const missingEvidence = {...verifiedActive, asset_id:"jet-05", sources:[]};

assert.deepEqual(validatePersonalAsset(verifiedActive), []);
assert.deepEqual(getCurrentPersonalAssets([verifiedActive,sold,destroyed,reported,missingEvidence]).map(x=>x.asset_id), ["jet-01"]);
assert.deepEqual(getArchivedPersonalAssets([verifiedActive,sold,destroyed,reported]).map(x=>x.asset_id), ["jet-02","jet-03"]);
assert.ok(validatePersonalAsset(missingEvidence).length > 0);
assert.equal(getCurrentPersonalAssets("not-an-array").length, 0);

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

console.log("RICHLIST personal asset lifecycle and evidence checks passed.");
