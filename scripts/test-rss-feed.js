import assert from "node:assert/strict";
import {buildRssFeed,profilesForFeed,normaliseFeedList} from "../functions/_lib/rss_feed.js";
const rows=[{slug:"world-one",name:"A & B <Group>",status:"published",rank_global_2026:1,as_of_date:"2026-12-20"},{slug:"india-one",name:"India One",status:"published",rank_india_2026:1},{slug:"draft",name:"Draft",status:"draft",rank_global_2026:2}];
assert.equal(normaliseFeedList("world"),"world");assert.equal(normaliseFeedList("other"),"all");assert.equal(profilesForFeed(rows,"india").length,1);assert.equal(profilesForFeed(rows,"all").length,2);
const xml=buildRssFeed(rows,"world");assert.match(xml,/<rss version="2\.0"/);assert.match(xml,/A &amp; B &lt;Group&gt;/);assert.match(xml,/https:\/\/richlist\.pages\.dev\/world-one/);console.log("RICHLIST RSS tests passed.");
