const HINDI=document.documentElement.lang.toLowerCase().startsWith("hi");
const COPY=HINDI?{
 loading:"195 देशों का डेटा लोड हो रहा है…",ageAtSource:"स्रोत तारीख़ पर",results:"देश दिख रहे हैं",benchmark:"2026 अरबपति सूची",national:"देश की अमीर सूची",unverified:"अभी सत्यापन बाकी",
 listed:"स्रोत रिकॉर्ड",age:"आयु",ageAsOf:"1 मार्च 2026 के अनुसार",wealth:"अनुमानित संपत्ति",rank:"वैश्विक रैंक",industry:"संपत्ति का स्रोत",date:"स्रोत तारीख़",source:"स्रोत खोलें ↗",
 family:"इस अनुमान में परिवार की संपत्ति शामिल हो सकती है; इसे एक व्यक्ति की अलग संपत्ति न समझें।",
 notVerified:"हमारे उपयोग किए गए स्रोतों में अभी इस देश के सबसे अमीर व्यक्ति की पर्याप्त पुष्टि नहीं मिली। इसका अर्थ यह नहीं कि देश में कोई अमीर व्यक्ति नहीं है।",
 noResults:"आपके फ़िल्टर से कोई देश नहीं मिला।",people:"सूची में व्यक्ति",gender:"स्रोत में बताया गया जेंडर",male:"पुरुष",female:"महिला",joint:"संयुक्त सूची",unknown:"स्रोत में स्पष्ट नहीं",
 sourceBasis:"स्रोत का आधार",valuation:"मूल्यांकन",reportedMetric:"अलग वित्तीय माप",notDisclosed:"तुलनीय निजी संपत्ति अनुमान उपलब्ध नहीं",listedHolding:"सूचीबद्ध शेयरों की कीमत; कुल निजी नेट-वर्थ नहीं",
 snapshot:"इस पेज में 77 देश 2026 की अरबपति सूची से और 10 देश 2025–26 की अलग राष्ट्रीय अमीर सूचियों से दर्ज हैं। शेष 108 देशों के लिए विश्वसनीय देश-विशिष्ट पुष्टि अभी बाकी है।",
 benchmarkFilter:"2026 अरबपति सूची",nationalFilter:"राष्ट्रीय अमीर सूची",allSources:"सभी स्रोत",allGenders:"सभी जेंडर",allCoverage:"सभी देश",hasRecord:"स्रोत रिकॉर्ड उपलब्ध",pending:"सत्यापन बाकी",
 allAges:"सभी आयु",undisclosedAge:"आयु उपलब्ध नहीं",sortCountry:"देश A–Z",sortWealth:"सबसे अधिक USD नेट-वर्थ अनुमान (USD रिकॉर्ड)"
}:{
 loading:"Loading the 195-country directory…",ageAtSource:"at source date",results:"countries shown",benchmark:"2026 billionaire benchmark",national:"National rich list",unverified:"Awaiting verification",
 listed:"Sourced entry",age:"Age",ageAsOf:"as at 1 March 2026",wealth:"Estimated net worth",rank:"Global rank",industry:"Source of wealth",date:"Source date",source:"Open source ↗",
 family:"This estimate may include family wealth; do not treat it as a standalone personal balance sheet.",
 notVerified:"The sources currently used do not yet provide sufficient evidence to identify this country's richest person. This does not mean the country has no wealthy people.",
 noResults:"No countries match these filters.",people:"People in source",gender:"Gender as explicitly described in source",male:"Male",female:"Female",joint:"Joint listing",unknown:"Not stated in source",
 sourceBasis:"Source basis",valuation:"Valuation",reportedMetric:"Separate financial metric",notDisclosed:"No comparable personal net-worth estimate reported",listedHolding:"Listed shareholding value; not total personal net worth",
 snapshot:"This directory contains 77 country entries from the 2026 billionaire benchmark and 10 more from separate 2025–26 national rich lists. The remaining 108 countries still need reliable country-specific verification.",
 benchmarkFilter:"2026 billionaire benchmark",nationalFilter:"National rich list",allSources:"All source types",allGenders:"All genders",allCoverage:"All countries",hasRecord:"Countries with a sourced entry",pending:"Awaiting verification",
 allAges:"All ages",undisclosedAge:"Age not available",sortCountry:"Country A–Z",sortWealth:"Highest reported USD net-worth estimate (USD records)"
};
const $=id=>document.getElementById(id);
const money=new Intl.NumberFormat(HINDI?"hi-IN":"en-US",{maximumFractionDigits:2});
let dataset=null;
let localizedNames=null;
let portraitsByName=new Map();
let socialProfilesByName=new Map();
function personNameKey(value){
 return String(value||"").toLocaleLowerCase().replace(/&\s*family$/i,"").replace(/[^a-z0-9]+/g,"");
}
function findPortrait(person){
 const key=personNameKey(person?.name);
 if(!key)return null;
 const profile=portraitsByName.get(key)||null;
 if(!profile)return null;
 return String(profile.name||"").trim().toLocaleLowerCase()===String(person?.name||"").trim().toLocaleLowerCase()?profile:null;
}
function renderPersonPortrait(person){
 const profile=findPortrait(person);
 const image=profile?.image;
 if(image&&/^https:\/\//i.test(image.url||"")){
  const img=make("img","country-person-photo");
  img.src=image.thumbnail_url||image.url;
  img.alt=image.alt||profile.name+" portrait";
  img.loading="lazy";
  img.decoding="async";
  img.referrerPolicy="no-referrer";
  img.title=[image.credit,image.license,image.transformation_note].filter(Boolean).join(" · ");
  if(image.license_url)img.dataset.licenseUrl=image.license_url;
  if(image.source_url)img.dataset.sourceUrl=image.source_url;
  return img;
 }
 const initials=String(person?.name||"R").split(/\s+/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase();
 const fallback=make("span","country-person-photo country-person-photo-placeholder",initials);
 fallback.setAttribute("role","img");
 fallback.setAttribute("aria-label",String(person?.name||"Person")+" — portrait not yet available from a verified reusable source");
 return fallback;
}
async function loadPersonPortraits(){
 try{
  let profiles=null;
  try{
   const response=await fetch("/api/intelligence/people?limit=500",{cache:"force-cache",headers:{accept:"application/json"}});
   if(response.ok){const payload=await response.json();profiles=payload.data;}
  }catch{}
  if(!Array.isArray(profiles)){
   const response=await fetch("/data/billionaires.json",{cache:"force-cache",headers:{accept:"application/json"}});
   if(response.ok)profiles=await response.json();
  }
  if(Array.isArray(profiles)){
   let localSourceProfiles=profiles;
   try{
    const localResponse=await fetch("/data/billionaires.json",{cache:"force-cache",headers:{accept:"application/json"}});
    if(localResponse.ok){
     const localRecords=await localResponse.json();
     if(Array.isArray(localRecords))localSourceProfiles=localRecords;
    }
   }catch{}
   portraitsByName=new Map(localSourceProfiles.filter(profile=>profile?.image?.url).map(profile=>[personNameKey(profile.name),profile]));
   socialProfilesByName=new Map(localSourceProfiles.filter(profile=>profile?.name).map(profile=>[personNameKey(profile.name),profile]));
  }
 }catch{}
}
function displayCountry(country){
 return HINDI&&localizedNames?(localizedNames.of(country.code)||country.name):country.name;
}
function make(tag,cls,text){
 const n=document.createElement(tag);
 if(cls)n.className=cls;
 if(text!==undefined&&text!==null)n.textContent=String(text);
 return n;
}
function formatMoney(value){return "$"+money.format(value)+"B";}
function sourceKind(record){
 return record?.classification==="richest_billionaire_in_2026_source"?"benchmark":"national";
}
function genderKind(record){
 const v=record?.gender_as_reported;
 if(v==="male"||v==="female"||v==="joint")return v;
 if(record?.joint_estimate)return "joint";
 return "unknown";
}
function genderText(record){
 const values={male:COPY.male,female:COPY.female,joint:COPY.joint,unknown:COPY.unknown};
 return values[genderKind(record)];
}
function ageMatch(record,filter){
 if(filter==="all")return true;
 const ages=(record?.people||[]).map(p=>Number.isFinite(p.age_as_of_2026_03_01)?p.age_as_of_2026_03_01:p.age_as_of_source_date).filter(Number.isFinite);
 if(filter==="undisclosed")return !!record&&!ages.length;
 if(!ages.length)return false;
 return ages.some(age=>{
  if(filter==="under-30")return age<30;
  if(filter==="30-39")return age>=30&&age<=39;
  if(filter==="40-49")return age>=40&&age<=49;
  if(filter==="50-59")return age>=50&&age<=59;
  if(filter==="60-69")return age>=60&&age<=69;
  if(filter==="70-plus")return age>=70;
  return false;
 });
}
function addSourceLink(parent,url,label){
 if(!url||!/^https:\/\//i.test(url))return;
 const a=make("a","country-source-link",label||COPY.source);
 a.href=url;a.target="_blank";a.rel="noopener noreferrer";parent.append(a);
}
function personWealth(person){
 if(person.net_worth_display)return {value:person.net_worth_display,note:""};
 if(Number.isFinite(person.net_worth_usd_billion))return {value:formatMoney(person.net_worth_usd_billion),note:""};
 if(Number.isFinite(person.reported_metric_amount)){
  const amount=person.reported_metric_currency==="USD"?"$"+money.format(person.reported_metric_amount)+"B":
   person.reported_metric_currency==="EUR"?"€"+money.format(person.reported_metric_amount/1000000000)+"B":
   money.format(person.reported_metric_amount)+" "+person.reported_metric_currency;
  return {value:amount,note:person.reported_metric_label||COPY.reportedMetric};
 }
 return {value:COPY.notDisclosed,note:""};
}
function renderCard(country,extra=false){
 const record=country.record;
 const kind=sourceKind(record);
 const card=make("article","country-card"+(record?" has-country-record":" no-country-record"));
 card.dataset.countryCode=country.code||"";
 card.dataset.coverage=record?"listed":"unverified";
 const head=make("div","country-card-head");
 head.append(make("span","country-code",country.code||"—"));
 head.append(make("h3","country-name",displayCountry(country)));
 const status=record?(kind==="benchmark"?COPY.benchmark:COPY.national):COPY.unverified;
 head.append(make("span","country-status "+(record?(kind==="benchmark"?"is-listed":"is-national"):"is-unverified"),status));
 card.append(head);
 if(record){
  const people=make("div","country-people");
  (record.people||[]).forEach(person=>{
   const personRow=make("div","country-person");
   const identity=make("div","country-person-identity");
   identity.append(renderPersonPortrait(person));
   identity.append(make("strong","country-person-name",person.name));
   const socialProfile=socialProfilesByName.get(personNameKey(person.name));
   if(socialProfile && String(socialProfile.name||"").trim().toLocaleLowerCase()===String(person.name||"").trim().toLocaleLowerCase()){
    const socialLinks=window.RICHLIST_SOCIAL_LINKS?.create(socialProfile,HINDI?"hi":"en");
    if(socialLinks)identity.append(socialLinks);
   }
   personRow.append(identity);
   if(Number.isFinite(person.age_as_of_2026_03_01))
    personRow.append(make("span","country-person-age",COPY.age+": "+person.age_as_of_2026_03_01+" ("+COPY.ageAsOf+")"));
   else if(Number.isFinite(person.age_as_of_source_date))
    personRow.append(make("span","country-person-age",COPY.age+": "+person.age_as_of_source_date+" ("+COPY.ageAtSource+": "+(person.age_source_date||record.source_date)+")"));
   else if(kind==="national")
    personRow.append(make("span","country-person-age",COPY.age+": "+COPY.unknown));
   const wealth=personWealth(person);
   personRow.append(make("strong","country-person-wealth",wealth.value));
   if(wealth.note)personRow.append(make("small","country-tie-note",wealth.note));
   if(person.reported_metric_type==="listed_shareholding_value")
    personRow.append(make("small","country-tie-note",COPY.listedHolding));
   people.append(personRow);
  });
  card.append(people);
  const details=make("div","country-card-details");
  const first=record.people?.[0]||{};
  if(Number.isFinite(first.global_rank))details.append(make("span","country-meta-item",COPY.rank+": #"+first.global_rank));
  if(first.wealth_source)details.append(make("span","country-meta-item",COPY.industry+": "+first.wealth_source));
  details.append(make("span","country-meta-item",COPY.gender+": "+genderText(record)));
  if(record.source_date)details.append(make("span","country-meta-item",COPY.date+": "+record.source_date));
  if(record.valuation_date)details.append(make("span","country-meta-item",COPY.valuation+": "+record.valuation_date));
  if(details.childNodes.length)card.append(details);
  if(record.source_basis)card.append(make("p","country-source-basis",record.source_basis));
  if(record.wealth_note)card.append(make("p","country-family-note",record.wealth_note));
  if(record.joint_estimate||record.people.some(p=>/family/i.test(p.name)))
   card.append(make("p","country-family-note",COPY.family));
  if(record.gender_basis)card.append(make("p","country-family-note",record.gender_basis));
  addSourceLink(card,record.source_url);
  (record.corroborating_sources||[]).forEach((url,i)=>addSourceLink(card,url,HINDI?"सहायक स्रोत "+(i+1)+" ↗":"Corroborating source "+(i+1)+" ↗"));
 }else{
  card.append(make("p","country-unverified-note",COPY.notVerified));
 }
 if(extra)card.append(make("small","country-extra-label",HINDI?"195 देशों की गिनती में शामिल नहीं":"Not included in the 195-country count"));
 return card;
}
function usdSortValue(country){
 const values=(country.record?.people||[]).map(p=>p.net_worth_usd_billion).filter(Number.isFinite);
 return values.length?Math.max(...values):-1;
}
function render(){
 const query=$("country-search").value.trim().toLocaleLowerCase();
 const coverage=$("country-coverage").value;
 const age=$("country-age").value;
 const sort=$("country-sort").value;
 const sourceType=$("country-source-type")?.value||"all";
 const gender=$("country-gender")?.value||"all";
 let rows=dataset.countries.filter(country=>{
  const record=country.record;
  if(coverage==="listed"&&!record)return false;
  if(coverage==="unverified"&&record)return false;
  if(sourceType==="benchmark"&&sourceKind(record)!=="benchmark")return false;
  if(sourceType==="national"&&sourceKind(record)!=="national")return false;
  if(gender!=="all"&&genderKind(record)!==gender)return false;
  if(!ageMatch(record,age))return false;
  if(query){
   const person=(record?.people||[]).map(p=>p.name+" "+(p.wealth_source||"")).join(" ");
   const source=[record?.source_title||"",record?.source_basis||"",record?.wealth_note||""].join(" ");
   const haystack=[country.name,displayCountry(country),country.code,country.iso3,person,source].join(" ").toLocaleLowerCase();
   if(!haystack.includes(query))return false;
  }
  return true;
 });
 if(sort==="wealth")rows.sort((a,b)=>usdSortValue(b)-usdSortValue(a)||a.name.localeCompare(b.name));
 else rows.sort((a,b)=>a.name.localeCompare(b.name));
 const grid=$("country-grid");grid.replaceChildren();
 if(!rows.length)grid.append(make("p","country-no-results",COPY.noResults));
 else rows.forEach(country=>grid.append(renderCard(country)));
 $("country-results-count").textContent=rows.length+" "+COPY.results;
}
async function init(){
 try{
  try {
   const apiResponse=await fetch("/api/intelligence/countries?limit=500",{cache:"no-store",headers:{accept:"application/json"}});
   if(apiResponse.ok) dataset=await apiResponse.json();
  } catch {}
  if(!dataset||!Array.isArray(dataset.countries)||dataset.countries.length!==195){
   const response=await fetch("/data/countries-195.json",{cache:"no-store",headers:{accept:"application/json"}});
   if(!response.ok)throw new Error("Country dataset HTTP "+response.status);
   dataset=await response.json();
  }
  if(!Array.isArray(dataset.countries)||dataset.countries.length!==195)throw new Error("Country dataset must contain 195 countries");
  localizedNames=HINDI?new Intl.DisplayNames(["hi"],{type:"region"}):null;
  await loadPersonPortraits();
  const covered=dataset.countries.filter(x=>x.record).length;
  const national=dataset.countries.filter(x=>x.record?.classification==="national_rich_list_report").length;
  const benchmark=dataset.countries.filter(x=>x.record?.classification==="richest_billionaire_in_2026_source").length;
  $("country-total").textContent=dataset.countries.length;
  $("country-covered").textContent=covered;
  $("country-unverified").textContent=dataset.countries.length-covered;
  $("country-extra").textContent=dataset.additional_areas.length;
  $("country-method-note").textContent=COPY.snapshot+" "+(HINDI
   ?"अरबपति सूची: "+benchmark+"; राष्ट्रीय अमीर सूचियाँ: "+national+"; कुल स्रोत रिकॉर्ड: "+covered+"; सत्यापन बाकी: "+(dataset.countries.length-covered)+"."
   :"Billionaire benchmark: "+benchmark+"; national rich lists: "+national+"; total sourced entries: "+covered+"; awaiting verification: "+(dataset.countries.length-covered)+".");
  const extraGrid=$("country-extra-grid");extraGrid.replaceChildren();
  dataset.additional_areas.forEach(area=>extraGrid.append(renderCard(area,true)));
  ["country-search","country-coverage","country-age","country-sort","country-source-type","country-gender"].forEach(id=>{
   const el=$(id);if(el)el.addEventListener(id==="country-search"?"input":"change",render);
  });
  render();
 }catch(error){
  $("country-grid").replaceChildren(make("p","country-no-results",HINDI?"देशों का डेटा लोड नहीं हो पाया। कृपया पेज रिफ्रेश करें।":"Country data could not be loaded. Please refresh the page."));
  $("country-results-count").textContent="—";
 }
}
const menuButton=document.querySelector(".menu-toggle");
const nav=$("country-nav");
if(menuButton&&nav){
 const setMenuOpen=open=>{
  menuButton.setAttribute("aria-expanded",String(open));
  menuButton.setAttribute("aria-label",open?"Close navigation":"Open navigation");
  menuButton.textContent=open?"×":"☰";
  nav.classList.toggle("open",open);
 };
 menuButton.addEventListener("click",()=>setMenuOpen(menuButton.getAttribute("aria-expanded")!=="true"));
 document.addEventListener("keydown",event=>{if(event.key==="Escape")setMenuOpen(false);});
 document.addEventListener("click",event=>{
  if(menuButton.getAttribute("aria-expanded")==="true"&&!menuButton.contains(event.target)&&!nav.contains(event.target))setMenuOpen(false);
 });
 window.addEventListener("scroll",()=>setMenuOpen(false),{passive:true});
}
init();
