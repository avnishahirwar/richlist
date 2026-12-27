const HINDI=document.documentElement.lang.toLowerCase().startsWith("hi");
const COPY=HINDI?{
 loading:"195 देशों का डेटा लोड हो रहा है…",results:"देश दिख रहे हैं",country:"देश",listed:"अरबपति दर्ज",unverified:"स्रोत में रिकॉर्ड नहीं",notVerified:"2026 की इस स्रोत-सूची में अरबपति रिकॉर्ड नहीं मिला। इसका अर्थ यह नहीं कि इस देश में कोई अमीर व्यक्ति नहीं है; व्यापक अमीर व्यक्ति सूची का स्वतंत्र सत्यापन बाकी है।",age:"आयु",ageAsOf:"1 मार्च 2026 के अनुसार",wealth:"अनुमानित संपत्ति",rank:"वैश्विक रैंक",industry:"संपत्ति का स्रोत",date:"मूल्यांकन तारीख़",source:"स्रोत रिकॉर्ड ↗",family:"परिवार की संपत्ति शामिल हो सकती है; इसे केवल एक व्यक्ति की अलग संपत्ति न समझें।",noResults:"आपके फ़िल्टर से कोई देश नहीं मिला।",people:"सूची में व्यक्ति",extras:"अतिरिक्त क्षेत्र",covered:"दर्ज देश",pending:"सत्यापन बाकी",snapshot:"स्रोत सूची 11 मार्च 2026 को प्रकाशित; संपत्ति 1 मार्च 2026 के मूल्यांकन पर आधारित।"
}:{
 loading:"Loading the 195-country directory…",results:"countries shown",country:"Country",listed:"Billionaire entry",unverified:"Not verified in source",notVerified:"No billionaire entry was identified for this country in this 2026 source snapshot. This does not mean the country has no wealthy people; a broader richest-person ranking has not yet been independently verified.",age:"Age",ageAsOf:"as at 1 March 2026",wealth:"Estimated net worth",rank:"Global rank",industry:"Source of wealth",date:"Valuation date",source:"Source record ↗",family:"This estimate may include family wealth; do not treat it as a standalone personal balance sheet.",noResults:"No countries match these filters.",people:"People in source",extras:"Additional areas",covered:"countries with an entry",pending:"awaiting verification",snapshot:"Source list published 11 March 2026; wealth values are dated 1 March 2026."
};
const $=id=>document.getElementById(id);
const money=new Intl.NumberFormat(HINDI?"hi-IN":"en-US",{maximumFractionDigits:1});
let dataset=null;
let localizedNames=null;
function displayCountry(country){
  return HINDI && localizedNames ? (localizedNames.of(country.code)||country.name) : country.name;
}
function make(tag,cls,text){
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  if(text!==undefined&&text!==null)n.textContent=String(text);
  return n;
}
function formatMoney(value){
  return "$"+money.format(value)+"B";
}
function ageMatch(record,filter){
  if(filter==="all")return true;
  const ages=(record?.people||[]).map(p=>p.age_as_of_2026_03_01).filter(Number.isFinite);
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
function addSourceLink(parent,url){
  if(!url||!/^https:\/\//i.test(url))return;
  const a=make("a","country-source-link",COPY.source);
  a.href=url;a.target="_blank";a.rel="noopener noreferrer";
  parent.append(a);
}
function renderCard(country,extra=false){
  const record=country.record;
  const card=make("article","country-card"+(record?" has-country-record":" no-country-record"));
  const head=make("div","country-card-head");
  head.append(make("span","country-code",country.code||"—"));
  const label=displayCountry(country);
  head.append(make("h3","country-name",label));
  head.append(make("span","country-status "+(record?"is-listed":"is-unverified"),record?COPY.listed:COPY.unverified));
  card.append(head);
  if(record){
    const people=make("div","country-people");
    (record.people||[]).forEach(person=>{
      const personRow=make("div","country-person");
      personRow.append(make("strong","country-person-name",person.name));
      if(Number.isFinite(person.age_as_of_2026_03_01)){
        personRow.append(make("span","country-person-age",COPY.age+": "+person.age_as_of_2026_03_01+" ("+COPY.ageAsOf+")"));
      }
      personRow.append(make("strong","country-person-wealth",formatMoney(person.net_worth_usd_billion)));
      if(record.people.length>1)personRow.append(make("small","country-tie-note",HINDI?"स्रोत में बराबर रैंक":"Equal source-list rank"));
      people.append(personRow);
    });
    card.append(people);
    const details=make("div","country-card-details");
    details.append(make("span","country-meta-item",COPY.rank+": #"+record.people[0].global_rank));
    details.append(make("span","country-meta-item",COPY.industry+": "+record.people[0].wealth_source));
    details.append(make("span","country-meta-item",COPY.date+": "+(HINDI?"1 मार्च 2026":"1 Mar 2026")));
    card.append(details);
    if(record.joint_estimate || record.people.some(p=>/family/i.test(p.name))){
      card.append(make("p","country-family-note",COPY.family));
    }
    addSourceLink(card,record.source_url);
  }else{
    card.append(make("p","country-unverified-note",COPY.notVerified));
  }
  if(extra)card.append(make("small","country-extra-label",HINDI?"195 देशों की गिनती में शामिल नहीं":"Not included in the 195-country count"));
  return card;
}
function render(){
  const query=$("country-search").value.trim().toLocaleLowerCase();
  const coverage=$("country-coverage").value;
  const age=$("country-age").value;
  const sort=$("country-sort").value;
  let rows=dataset.countries.filter(country=>{
    if(coverage==="listed"&&!country.record)return false;
    if(coverage==="unverified"&&country.record)return false;
    if(!ageMatch(country.record,age))return false;
    if(query){
      const person=(country.record?.people||[]).map(p=>p.name+" "+p.wealth_source).join(" ");
      const haystack=[country.name,displayCountry(country),country.code,country.iso3,person].join(" ").toLocaleLowerCase();
      if(!haystack.includes(query))return false;
    }
    return true;
  });
  if(sort==="wealth"){
    rows.sort((a,b)=>{
      const av=a.record?Math.max(...a.record.people.map(p=>p.net_worth_usd_billion)):-1;
      const bv=b.record?Math.max(...b.record.people.map(p=>p.net_worth_usd_billion)):-1;
      return bv-av||a.name.localeCompare(b.name);
    });
  }else rows.sort((a,b)=>a.name.localeCompare(b.name));
  const grid=$("country-grid");
  grid.replaceChildren();
  if(!rows.length)grid.append(make("p","country-no-results",COPY.noResults));
  else rows.forEach(country=>grid.append(renderCard(country)));
  $("country-results-count").textContent=rows.length+" "+COPY.results;
}
async function init(){
  try{
    const response=await fetch("/data/countries-195.json",{cache:"no-store",headers:{accept:"application/json"}});
    if(!response.ok)throw new Error("Country dataset HTTP "+response.status);
    dataset=await response.json();
    if(!Array.isArray(dataset.countries)||dataset.countries.length!==195)throw new Error("Country dataset must contain 195 countries");
    localizedNames=HINDI?new Intl.DisplayNames(["hi"],{type:"region"}):null;
    const covered=dataset.countries.filter(x=>x.record).length;
    $("country-total").textContent=dataset.countries.length;
    $("country-covered").textContent=covered;
    $("country-unverified").textContent=dataset.countries.length-covered;
    $("country-extra").textContent=dataset.additional_areas.length;
    $("country-method-note").textContent=COPY.snapshot+" "+(HINDI
      ?"इस स्रोत में 195 में से "+covered+" देशों के रिकॉर्ड हैं; "+(dataset.countries.length-covered)+" देश अभी सत्यापन के लिए बाकी हैं।"
      :"This source has entries for "+covered+" of 195 countries; "+(dataset.countries.length-covered)+" remain to be verified.");
    const extraGrid=$("country-extra-grid");
    extraGrid.replaceChildren();
    dataset.additional_areas.forEach(area=>extraGrid.append(renderCard(area,true)));
    ["country-search","country-coverage","country-age","country-sort"].forEach(id=>{
      $(id).addEventListener(id==="country-search"?"input":"change",render);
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
  menuButton.addEventListener("click",()=>{
    const expanded=menuButton.getAttribute("aria-expanded")!=="true";
    menuButton.setAttribute("aria-expanded",String(expanded));
    nav.classList.toggle("open",expanded);
  });
}
init();
