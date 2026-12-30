import assert from "node:assert/strict";import fs from "node:fs";import path from "node:path";
const read=f=>fs.readFileSync(path.join(process.cwd(),f),"utf8"),people=JSON.parse(read("data/billionaires.json")),helper=read("assets/directory-social-links.js");
assert.ok(Array.isArray(people)&&people.length>0);assert.ok(helper.includes('ref.status==="verified"'));assert.ok(helper.includes('ref.status==="reported"'));assert.ok(helper.includes("noopener noreferrer nofollow"));
for(const [f,t] of [["app.js","RICHLIST_SOCIAL_LINKS"],["assets/ranking-directory.js","RICHLIST_SOCIAL_LINKS"],["assets/countries.js","RICHLIST_SOCIAL_LINKS"],["index.html","directory-social-links.js"],["countries.html","directory-social-links.js"],["global-top-100.html","directory-social-links.js"],["india-top-100.html","directory-social-links.js"],["madhya-pradesh-top-100.html","directory-social-links.js"],["bhopal-top-100.html","directory-social-links.js"],["hi/global-top-100.html","directory-social-links.js"],["hi/india-top-100.html","directory-social-links.js"]])assert.ok(read(f).includes(t),f+" must integrate directory social icons");
assert.ok(read("assets/countries.js").includes("portraitsByName=new Map(localSourceProfiles.filter"),"Country directory must fall back to licensed local portraits when the API snapshot is stale.");
assert.ok(read("assets/countries.js").includes("String(profile.name||\"\").trim().toLocaleLowerCase()===String(person?.name||\"\").trim().toLocaleLowerCase()"),"Country portraits must not be assigned from a family or namesake alias.");
const hosts={facebook:["facebook.com"],instagram:["instagram.com"],linkedin:["linkedin.com"],x:["x.com","twitter.com"],twitter:["x.com","twitter.com"],youtube:["youtube.com","youtu.be"]};let count=0,v=0,r=0;
for(const person of people){const refs=person.public_reference_sources||[];for(const item of person.social_profiles||[]){count++;const p=String(item.platform||"").toLowerCase();assert.ok(hosts[p],person.slug+" unsupported platform");const u=new URL(item.url);assert.equal(u.protocol,"https:");assert.ok(hosts[p].some(h=>u.hostname===h||u.hostname.endsWith("."+h)));const ref=refs.find(x=>x.platform===p&&x.url===item.url);assert.ok(ref,person.slug+" missing person-specific reference");assert.match(ref.evidence_url||"",/^https:\/\//);if(ref.status==="verified"){v++;assert.equal(item.official,true);assert.equal(item.platform_verified,true);assert.ok(item.verification_checked_at)}else if(ref.status==="reported"){r++;assert.notEqual(item.official,true)}else assert.fail(person.slug+" has non-publishable social status")}}
assert.ok(count>0&&v>0);
const reportedPublicProfiles = [
  ["gautam-adani", "linkedin", "https://in.linkedin.com/in/adanigautam"],
  ["gautam-adani", "x", "https://x.com/gautam_adani"],
  ["kiran-mazumdar-shaw", "linkedin", "https://in.linkedin.com/in/kmazumdarshaw"],
  ["kiran-mazumdar-shaw", "x", "https://x.com/kiranshaw"],
  ["dilip-suryavanshi", "linkedin", "https://in.linkedin.com/in/dilip-suryavanshi-66b1612a4"],
  ["vinod-kumar-agarwal", "linkedin", "https://in.linkedin.com/in/vinod-agarwal-4b58b61b1"],
  ["sanjeev-agrawal", "linkedin", "https://in.linkedin.com/in/sanjeevagrawalsage"]
];
for (const [slug, platform, url] of reportedPublicProfiles) {
  const person = people.find(item => item.slug === slug);
  assert.ok(person, "Expected public-profile person must exist: " + slug);
  const social = (person.social_profiles || []).find(item => item.platform === platform && item.url === url);
  assert.ok(social, slug + " must include the researched " + platform + " profile.");
  assert.equal(social.official, false, "A public search match is not automatically an official or platform-verified badge.");
  assert.notEqual(social.platform_verified, true, "Do not infer a platform verification badge.");
  const reference = (person.public_reference_sources || []).find(item => item.platform === platform && item.url === url);
  assert.ok(reference && reference.status === "reported" && reference.evidence_url === url,
    slug + " must clearly label the social link as reported with identity evidence.");
}
for (const [slug, institution] of [
  ["venu-srinivasan", "Purdue University, USA"],
  ["anand-mahindra", "Harvard Business School"],
  ["sanjeev-agrawal", "Maulana Azad National Institute of Technology (MANIT), Bhopal"]
]) {
  const person = people.find(item => item.slug === slug);
  assert.ok(person.education?.some(item => item.institution === institution),
    slug + " must retain its sourced education record.");
}


const reportedXProfiles = [
  ["uday-kotak", "https://x.com/udaykotak", "https://blog.x.com/en/company/the-2014-yearontwitter-in-india"],
  ["anand-mahindra", "https://x.com/anandmahindra", "https://blog.x.com/en/events/brands-on-2018"]
];
for (const [slug, url, evidence] of reportedXProfiles) {
  const person = people.find(item => item.slug === slug);
  const social = (person?.social_profiles || []).find(item => item.platform === "x" && item.url === url);
  const reference = (person?.public_reference_sources || []).find(item => item.platform === "x" && item.url === url);
  assert.ok(social && reference, slug + " must retain the X account reference.");
  assert.equal(social.official, false);
  assert.notEqual(social.platform_verified, true);
  assert.equal(reference.status, "reported");
  assert.equal(reference.evidence_url, evidence);
}
for (const [slug, title] of [
  ["satyanarayan-nuwal", "Entered the explosives supply trade"],
  ["sudhir-kumar-agarwal", "Founded Sagar Group"],
  ["sanjeev-agrawal", "Spearheaded SAGE University Bhopal's establishment"],
  ["govind-goyal", "Started BVPPL's local FMCG business with Bhaskar Salt"],
  ["dilip-suryavanshi", "Served as President of the Madhya Pradesh Builders Association"],
  ["devendra-jain", "Joined Dilip Builders as an engineering graduate"],
  ["anurag-mundhra", "Joined Ujaas Energy"]
]) {
  const person = people.find(item => item.slug === slug);
  assert.ok(person?.achievements?.some(item => item.title === title),
    slug + " must include the newly researched achievement.");
}
assert.ok(people.find(item => item.slug === "satyanarayan-nuwal")?.education?.some(item => item.qualification === "Matriculation completed in 1967"),
  "Satyanarayan Nuwal's matriculation should be sourced to the Government of India citation.");


const newlyResearchedSocial = [
  ["satyanarayan-nuwal", "linkedin", "https://in.linkedin.com/in/satyanarayan-nuwal-56b553426", "reported"],
  ["joy-alukkas", "linkedin", "https://in.linkedin.com/in/drjoyalukkas", "reported"],
  ["bill-gates", "x", "https://x.com/BillGates", "verified"],
  ["bill-gates", "linkedin", "https://www.linkedin.com/in/williamhgates", "verified"],
  ["bill-gates", "youtube", "https://www.youtube.com/@BillGates", "verified"]
];
for (const [slug, platform, url, status] of newlyResearchedSocial) {
  const person=people.find(item=>item.slug===slug);
  const social=(person?.social_profiles||[]).find(item=>item.platform===platform&&item.url===url);
  const ref=(person?.public_reference_sources||[]).find(item=>item.platform===platform&&item.url===url);
  assert.ok(social&&ref,slug+" must retain the researched "+platform+" identity.");
  assert.equal(ref.status,status);
  if(status==="verified"){
    assert.equal(social.official,true);
    assert.equal(social.platform_verified,true);
    assert.equal(social.verification_checked_at,"2026-12-30");
  }else{
    assert.equal(social.official,false);
    assert.notEqual(social.platform_verified,true);
  }
}
assert.ok(people.find(item=>item.slug==="anand-mahindra")?.image?.source_url==="https://commons.wikimedia.org/wiki/File:Anand_Mahindra.jpg",
  "Anand Mahindra's Commons portrait must retain its exact source and licence metadata.");
assert.ok(people.find(item=>item.slug==="uday-kotak")?.achievements?.some(item=>item.title==="Conferred the Padma Bhushan"),
  "Uday Kotak's Padma Bhushan achievement must be present.");
assert.ok(people.find(item=>item.slug==="venu-srinivasan")?.achievements?.some(item=>item.title==="Received the CII President's Award for Lifetime Achievement"),
  "Venu Srinivasan's CII 2026 award must be source-backed.");
assert.ok(people.find(item=>item.slug==="satyanarayan-nuwal")?.achievements?.some(item=>item.title==="Conferred the Padma Shri"),
  "Satyanarayan Nuwal's Padma Shri citation must be present.");

console.log("Directory social-link checks passed: "+count+" links ("+v+" verified, "+r+" reported) across "+people.length+" profiles.");