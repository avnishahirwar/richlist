import assert from "node:assert/strict";
import { validateMediaMention, getPublicMediaMentions } from "../assets/media-mentions.js";
const good = {
  mention_id:"person-feature-01",
  publisher:"Example News",
  title:"A public profile feature",
  url:"https://example.com/profile",
  published_date:"2026-12-01",
  mention_type:"profile_feature",
  evidence_status:"reported",
  reviewed_at:"2026-12-30"
};
assert.deepEqual(validateMediaMention(good),[]);
assert.ok(validateMediaMention({...good,url:"http://example.com/profile"}).some(x=>x.includes("HTTPS")));
assert.ok(validateMediaMention({...good,published_date:"2026-02-31"}).some(x=>x.includes("published_date")));
assert.ok(validateMediaMention({...good,mention_type:"social_post"}).some(x=>x.includes("mention_type")));
assert.deepEqual(getPublicMediaMentions({media_mentions:[good,{...good,mention_id:"second-copy"},{...good,mention_id:"invalid",url:"javascript:alert(1)"}]}).map(x=>x.mention_id),["person-feature-01"]);
assert.deepEqual(getPublicMediaMentions({media_mentions:[{...good,mention_id:"old",url:"https://example.com/old",published_date:"2025-01-01"},{...good,mention_id:"new",url:"https://example.com/new",published_date:"2026-01-01"}]}).map(x=>x.mention_id),["new","old"]);
console.log("RICHLIST media mention validation tests passed.");
