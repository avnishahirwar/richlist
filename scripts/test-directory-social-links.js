import assert from "node:assert/strict";import fs from "node:fs";import path from "node:path";
const read=f=>fs.readFileSync(path.join(process.cwd(),f),"utf8"),people=JSON.parse(read("data/billionaires.json")),helper=read("assets/directory-social-links.js");
assert.ok(Array.isArray(people)&&people.length>0);assert.ok(helper.includes('ref.status==="verified"'));assert.ok(helper.includes('ref.status==="reported"'));assert.ok(helper.includes("noopener noreferrer nofollow"));
for(const [f,t] of [["app.js","RICHLIST_SOCIAL_LINKS"],["assets/ranking-directory.js","RICHLIST_SOCIAL_LINKS"],["assets/countries.js","RICHLIST_SOCIAL_LINKS"],["index.html","directory-social-links.js"],["countries.html","directory-social-links.js"],["global-top-100.html","directory-social-links.js"],["india-top-100.html","directory-social-links.js"],["madhya-pradesh-top-100.html","directory-social-links.js"],["bhopal-top-100.html","directory-social-links.js"],["hi/global-top-100.html","directory-social-links.js"],["hi/india-top-100.html","directory-social-links.js"]])assert.ok(read(f).includes(t),f+" must integrate directory social icons");
assert.ok(read("assets/countries.js").includes("portraitsByName=new Map(localSourceProfiles.filter"),"Country directory must fall back to licensed local portraits when the API snapshot is stale.");
assert.ok(read("assets/countries.js").includes("String(profile.name||\"\").trim().toLocaleLowerCase()===String(person?.name||\"\").trim().toLocaleLowerCase()"),"Country portraits must not be assigned from a family or namesake alias.");
const hosts={facebook:["facebook.com"],instagram:["instagram.com"],linkedin:["linkedin.com"],x:["x.com","twitter.com"],twitter:["x.com","twitter.com"],youtube:["youtube.com","youtu.be"]};let count=0,v=0,r=0;
for(const person of people){const refs=person.social_reference_sources||[];for(const item of person.social_profiles||[]){count++;const p=String(item.platform||"").toLowerCase();assert.ok(hosts[p],person.slug+" unsupported platform");const u=new URL(item.url);assert.equal(u.protocol,"https:");assert.ok(hosts[p].some(h=>u.hostname===h||u.hostname.endsWith("."+h)));const ref=refs.find(x=>x.platform===p&&x.url===item.url);assert.ok(ref,person.slug+" missing person-specific reference");assert.match(ref.evidence_url||"",/^https:\/\//);if(ref.status==="verified"){v++;assert.equal(item.official,true);assert.equal(item.platform_verified,true);assert.ok(item.verification_checked_at)}else if(ref.status==="reported"){r++;assert.notEqual(item.official,true)}else assert.fail(person.slug+" has non-publishable social status")}}
assert.ok(count>0&&v>0);
const bySlug=new Map(people.map(person=>[person.slug,person]));
const reportedSocials={
  "gautam-adani":["x","linkedin"],
  "anil-agarwal":["x"],
  "uday-kotak":["x"],
  "kiran-mazumdar-shaw":["x","linkedin"],
  "dinesh-patidar":["linkedin"],
  "dilip-suryavanshi":["linkedin"],
  "falguni-nayar":["linkedin"],
  "pradeep-karambelkar":["linkedin"]
};
for(const [slug,platforms] of Object.entries(reportedSocials)){
 const person=bySlug.get(slug);
 assert.ok(person,slug+" public profile must exist");
 for(const platform of platforms){
  const item=(person.social_profiles||[]).find(x=>x.platform===platform);
  assert.ok(item,slug+" must include the researched "+platform+" profile");
  assert.equal(item.official,false,slug+" "+platform+" must remain reported until first-party identity/badge verification");
  const reference=(person.social_reference_sources||[]).find(x=>x.platform===platform&&x.url===item.url);
  assert.ok(reference&&reference.status==="reported"&&reference.evidence_url,
    slug+" "+platform+" must have person-specific identity evidence and a reported status");
  assert.notEqual(item.platform_verified,true,slug+" "+platform+" must not claim a checked platform badge");
 }
}
const officialWebsiteProfiles=["gautam-adani","dinesh-patidar","dilip-suryavanshi","kiran-mazumdar-shaw","falguni-nayar","sanjeev-agrawal","sudhir-kumar-agarwal","pradeep-karambelkar"];
for(const slug of officialWebsiteProfiles){
 const person=bySlug.get(slug);
 assert.ok(person,slug+" official biography profile must exist");
 assert.ok((person.public_reference_sources||[]).some(x=>x.platform==="official_website"&&x.status==="verified"&&x.evidence_url),
  slug+" must retain a verified first-party/official biography reference");
}

const newlyResearchedProfiles = {
  "gautam-adani": {
    linkedin: "https://in.linkedin.com/in/adanigautam",
    x: "https://x.com/gautam_adani"
  },
  "kiran-mazumdar-shaw": {
    linkedin: "https://in.linkedin.com/in/kmazumdarshaw",
    x: "https://x.com/kiranshaw"
  },
  "dinesh-patidar": {
    linkedin: "https://in.linkedin.com/in/dinesh-patidar-shaktipumps"
  },
  "falguni-nayar": {
    linkedin: "https://in.linkedin.com/in/falguni-nayar-845065a0"
  },
  "vinod-kumar-agarwal": {
    linkedin: "https://in.linkedin.com/in/vinod-agarwal-4b58b61b1"
  },
  "dilip-suryavanshi": {
    linkedin: "https://in.linkedin.com/in/dilip-suryavanshi-66b1612a4"
  },
  "anand-mahindra": {
    x: "https://x.com/anandmahindra"
  },
  "uday-kotak": {
    x: "https://x.com/udaykotak"
  }
};
for (const [slug, links] of Object.entries(newlyResearchedProfiles)) {
  const person = people.find(item => item.slug === slug);
  assert.ok(person, "Researched social profile must exist: " + slug);
  const en = read(slug + ".html");
  const hi = read("hi/" + slug + ".html");
  for (const [platform, url] of Object.entries(links)) {
    const item = (person.social_profiles || []).find(link => link.platform === platform && link.url === url);
    const ref = (person.social_reference_sources || []).find(source =>
      source.platform === platform && source.url === url
    );
    assert.ok(item && item.official === false, slug + " " + platform + " must remain a reported link.");
    assert.ok(ref && ref.status === "reported" && ref.reviewed_at === "2026-12-30" &&
      ref.evidence_url === url, slug + " " + platform + " needs dated person-specific evidence.");
    for (const [html, language] of [[en, "English"], [hi, "Hindi"]]) {
      assert.ok(html.includes('class="social-profile-link" href="' + url + '"'),
        language + " profile must render " + platform + " link for " + slug + ".");
      assert.ok(html.includes("social-link-status is-reported"),
        language + " profile must label unverified social links as reported.");
    }
  }
}
console.log("Directory social-link checks passed: "+count+" links ("+v+" verified, "+r+" reported) across "+people.length+" profiles.");