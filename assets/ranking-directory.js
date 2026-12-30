(()=> {
  const search=document.getElementById("ranking-search");
  const gender=document.getElementById("ranking-gender");
  const ageFilter=document.getElementById("ranking-age");
  const countryFilter=document.getElementById("ranking-country");
  const industryFilter=document.getElementById("ranking-industry");
  const sort=document.getElementById("ranking-sort");
  const rows=[...document.querySelectorAll(".ranking-row")];
  const body=document.getElementById("ranking-table-body");
  const count=document.getElementById("ranking-result-count");
  const rankScopeFilter=document.getElementById("ranking-rank-filter");
  const rankScopeButtons=[...document.querySelectorAll("[data-rank-scope]")];
  const emptyState=document.getElementById("ranking-empty-state");
  let selectedRankScope=rankScopeFilter?"all":"";
  const hindi=document.documentElement.lang.toLowerCase().startsWith("hi");
  const root=hindi?"../":"./";
  const undisclosed=hindi?"सार्वजनिक रूप से उपलब्ध नहीं":"Not publicly disclosed";
  const genderLabels={Male:"पुरुष",Female:"महिला","Not publicly disclosed":undisclosed};
  const countryLabels={"India":"भारत","United States":"अमेरिका","China":"चीन","France":"फ्रांस","Mexico":"मेक्सिको","Italy":"इटली","Japan":"जापान","Germany":"जर्मनी","Canada":"कनाडा","Nigeria":"नाइजीरिया","Hong Kong":"हांगकांग","Spain":"स्पेन","United Kingdom":"यूनाइटेड किंगडम","Not publicly disclosed":"सार्वजनिक रूप से उपलब्ध नहीं"};
  const stateLabels={"Madhya Pradesh":"मध्य प्रदेश","Maharashtra":"महाराष्ट्र","Delhi":"दिल्ली","Gujarat":"गुजरात","Telangana":"तेलंगाना"};
  const cityLabels={"Bhopal":"भोपाल","Indore":"इंदौर","Mumbai":"मुंबई","Ahmedabad":"अहमदाबाद","Delhi":"दिल्ली","Pune":"पुणे","Hyderabad":"हैदराबाद","New Delhi":"नई दिल्ली","London":"लंदन"};
  function getBand(value) {
    if(value===null||value===undefined||String(value).trim()==="")return "undisclosed";
    const age=Number(value);
    if(!Number.isInteger(age)||age<0||age>=125)return "undisclosed";
    if(age<30)return "under-30";
    if(age<40)return "30-39";
    if(age<50)return "40-49";
    if(age<60)return "50-59";
    if(age<70)return "60-69";
    return "70-plus";
  }
  function getRankValue(row,scope) {
    const entry=row.querySelector('.rank-entry[data-rank-key="' + scope + '"], .rank-cell[data-rank-key="' + scope + '"]');
    const value=Number(entry?.dataset.rankValue);
    return Number.isInteger(value)&&value>0?value:null;
  }
  function getSortRank(row) {
    const scope=selectedRankScope&&selectedRankScope!=="all"?selectedRankScope:(rankScopeFilter?.dataset.defaultScope||"");
    if(scope)return getRankValue(row,scope)??99999;
    return Number(row.querySelector(".rank-number")?.textContent.replace(/[^0-9]/g,""))||99999;
  }
  function compareRows(a,b) {
    const mode=sort.value;
    const rankA=getSortRank(a);
    const rankB=getSortRank(b);
    if(mode==="daily-gain"||mode==="daily-loss"||mode==="daily-move") {
      const key=mode==="daily-move"?"dailyPercent":"dailyChange";
      const rawA=Number(a.dataset[key]),rawB=Number(b.dataset[key]);
      const hasA=a.dataset[key]!==""&&Number.isFinite(rawA);
      const hasB=b.dataset[key]!==""&&Number.isFinite(rawB);
      if(hasA!==hasB)return hasA?-1:1;
      if(hasA) {
        if(mode==="daily-gain"&&rawA!==rawB)return rawB-rawA;
        if(mode==="daily-loss"&&rawA!==rawB)return rawA-rawB;
        if(mode==="daily-move"&&Math.abs(rawA)!==Math.abs(rawB))return Math.abs(rawB)-Math.abs(rawA);
      }
      return rankA-rankB;
    }
    if(mode==="age-asc"||mode==="age-desc") {
      const hasA=a.dataset.age!==""&&Number.isFinite(Number(a.dataset.age));
      const hasB=b.dataset.age!==""&&Number.isFinite(Number(b.dataset.age));
      const aa=hasA?Number(a.dataset.age):null;
      const bb=hasB?Number(b.dataset.age):null;
      if(hasA!==hasB)return hasA?-1:1;
      if(hasA&&aa!==bb)return mode==="age-asc"?aa-bb:bb-aa;
    } else if(mode==="name") {
      return (a.dataset.name||"").localeCompare(b.dataset.name||"",hindi?"hi":"en");
    }
    return rankA-rankB;
  }
  function filter() {
    const q=(search.value||"").trim().toLowerCase(),g=gender.value,a=ageFilter.value;
    const country=countryFilter?.value||"",industry=industryFilter?.value||"";
    let visible=0;
    rows.forEach(row=>{
      const band=getBand(row.dataset.age);
      row.dataset.ageBand=band;
      const rankOk=!rankScopeFilter||selectedRankScope==="all"||getRankValue(row,selectedRankScope)!==null;
      const ok=rankOk&&(!q||(row.dataset.name||"").includes(q))&&
        (!g||row.dataset.gender===g)&&(!a||band===a)&&
        (!country||row.dataset.countryKey===country)&&
        (!industry||row.dataset.industryKey===industry);
      row.hidden=!ok;
      if(ok)visible++;
    });
    rows.sort(compareRows).forEach(row=>body.append(row));
    if(emptyState){emptyState.hidden=visible>0;body.append(emptyState);}
    count.textContent=visible+(hindi?" प्रोफ़ाइल":" profiles");
  }
  function populateFilter(select, options) {
    if(!select)return;
    const selected=select.value;
    while(select.options.length>1)select.remove(1);
    options.forEach(item=>{
      const option=document.createElement("option");
      option.value=item.value;
      option.textContent=item.label;
      select.append(option);
    });
    if(options.some(item=>item.value===selected))select.value=selected;
  }
  function populateWorldFilters(records, latestMovementDate) {
    const byCountry=new Map(),byIndustry=new Map();
    rows.forEach(row=>{
      const link=row.querySelector(".person-link");
      const slug=decodeURIComponent((link?.getAttribute("href")||"").split("/").pop().replace(/\.html?$/i,""));
      const profile=records.find(item=>item.slug===slug);
      if(!profile)return;
      row.dataset.countryKey=profile.country||"";
      row.dataset.industryKey=profile.industry||"";
      const snapshot=profile.global_realtime_snapshot||{};
      const change=Number(snapshot.daily_change_usd_million);
      const percent=Number(snapshot.daily_change_percent);
      const directionConsistent=Number.isFinite(change)&&Number.isFinite(percent)&&change!==0&&percent!==0&&Math.sign(change)===Math.sign(percent);
      const validSnapshot=snapshot.currency==="USD"&&snapshot.as_of_date===latestMovementDate&&/^\d{4}-\d{2}-\d{2}$/.test(snapshot.as_of_date||"")&&/^https:\/\//i.test(snapshot.source_url||"");
      row.dataset.dailyChange=directionConsistent&&validSnapshot?String(change):"";
      row.dataset.dailyPercent=directionConsistent&&validSnapshot?String(percent):"";
      if(profile.country)byCountry.set(profile.country,countryLabels[profile.country]||profile.country);
      if(profile.industry)byIndustry.set(profile.industry,hindi?(profile.industry_hi||profile.industry):profile.industry);
    });
    populateFilter(countryFilter,[...byCountry].sort((a,b)=>a[1].localeCompare(b[1],hindi?"hi":"en")).map(([value,label])=>({value,label})));
    populateFilter(industryFilter,[...byIndustry].sort((a,b)=>a[1].localeCompare(b[1],hindi?"hi":"en")).map(([value,label])=>({value,label})));
  }
  async function updateAges() {
    try {
      const [profileResponse, forbesResponse] = await Promise.all([
        fetch(root+"data/billionaires.json",{cache:"force-cache"}),
        fetch(root+"data/forbes-india-rich-list-2026.json",{cache:"force-cache"}).catch(()=>null)
      ]);
      if(!profileResponse.ok)throw new Error("Profile data unavailable");
      const records=await profileResponse.json();
      const bySlug=new Map(records.map(profile=>[profile.slug,profile]));
      const latestMovementDate = records.reduce((latest, profile) => {
        const snapshot = profile?.global_realtime_snapshot || {};
        const change = Number(snapshot.daily_change_usd_million);
        const percent = Number(snapshot.daily_change_percent);
        const eligible = snapshot.currency === "USD" &&
          /^\d{4}-\d{2}-\d{2}$/.test(snapshot.as_of_date || "") &&
          /^https:\/\//i.test(snapshot.source_url || "") &&
          Number.isFinite(change) && Number.isFinite(percent) &&
          change !== 0 && percent !== 0 && Math.sign(change) === Math.sign(percent);
        return eligible && (!latest || snapshot.as_of_date > latest) ? snapshot.as_of_date : latest;
      }, null);
      populateWorldFilters(records, latestMovementDate);
      let forbesBySlug=new Map();
      if(forbesResponse && forbesResponse.ok) {
        const snapshot=await forbesResponse.json();
        forbesBySlug=new Map((snapshot.entries||[]).map(entry=>[entry.profile_slug,entry]));
      }
      rows.forEach(row=>{
        const link=row.querySelector(".person-link");
        const href=link?.getAttribute("href")||"";
      const slug=decodeURIComponent((link?.getAttribute("href")||"").split("/").pop().replace(/\.html?$/i,""));
        const profile=bySlug.get(slug);
        const cell=row.querySelector(".ranking-age");
        if(!profile||!cell)return;

        if(hindi) {
          const genderCell=row.querySelector(".ranking-gender")||row.querySelector("td:nth-child(7)");
          if(genderCell) genderCell.textContent=genderLabels[profile.gender]||undisclosed;
          const position=row.querySelector(".person-sub");
          if(position && profile.position_hi) position.textContent=profile.position_hi;
          const industry=row.querySelector(".ranking-industry")||row.querySelector("td:nth-child(10)");
          if(industry && profile.industry_hi) industry.textContent=profile.industry_hi;
          const location=row.querySelector(".ranking-location")||row.querySelector("td:nth-child(9)");
          if(location) {
            const city=cityLabels[profile.city]||profile.city;
            const state=stateLabels[profile.state]||profile.state;
            const country=countryLabels[profile.country]||profile.country;
            const parts=profile.city ? [city,state||country] : [state||country];
            const localized=parts.filter(Boolean).join(", ");
            if(localized) location.textContent=localized;
          }
        }

        if(link && !link.querySelector(".ranking-person-portrait")) {
          const image=profile.image;
          let portrait;
          if(image && /^https:\/\//i.test(image.url||"")) {
            portrait=document.createElement("img");
            portrait.className="ranking-person-portrait";
            portrait.src=image.thumbnail_url||image.url;
            portrait.alt=image.alt || profile.name + " portrait";
            portrait.loading="lazy";
            portrait.decoding="async";
            portrait.referrerPolicy="no-referrer";
            portrait.title=[image.credit,image.license,image.transformation_note].filter(Boolean).join(" · ");
            if(image.license_url) portrait.dataset.licenseUrl=image.license_url;
            if(image.source_url) portrait.dataset.sourceUrl=image.source_url;
          } else {
            portrait=document.createElement("span");
            portrait.className="ranking-person-portrait ranking-person-placeholder";
            portrait.textContent=String(profile.name||"R").split(/\\s+/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase();
            portrait.setAttribute("role","img");
            portrait.setAttribute("aria-label",(profile.name||"Person")+" — portrait not yet available from a verified reusable source");
          }
          link.classList.add("person-link-with-portrait");
          link.prepend(portrait);
        }
        const socialCell=link?.parentElement;
        if(socialCell && window.RICHLIST_SOCIAL_LINKS && !socialCell.querySelector(".directory-social-links")) {
          const socialLinks=window.RICHLIST_SOCIAL_LINKS.create(profile,hindi?"hi":"en");
          if(socialLinks)link.insertAdjacentElement("afterend",socialLinks);
        }

        const forbesEntry=forbesBySlug.get(slug);
        if(forbesEntry) {
          const reportedAge=forbesEntry.age_filter_value;
          if(Number.isInteger(reportedAge) && reportedAge>=0 && reportedAge<125) {
            row.dataset.age=String(reportedAge);
            cell.textContent=reportedAge+(hindi?" वर्ष":" years");
            cell.title=hindi?"Forbes India की 2026 सूची में रिपोर्टेड आयु":"Age reported by Forbes India in its 2026 list";
          } else {
            row.dataset.age="";
            cell.textContent=String(forbesEntry.age_as_published||"").includes(",")
              ? (hindi?"एक से अधिक सदस्य":"Multiple members")
              : undisclosed;
            cell.title=String(forbesEntry.age_as_published||"").includes(",")
              ? (hindi?"कई सूचीबद्ध सदस्यों की आयु; एकल आयु लागू नहीं":"Multiple listed members; no single age applies")
              : (hindi?"आयु प्रकाशित नहीं":"Age not reported in the Forbes 2026 list");
          }
          return;
        }
        const value=window.RICHLIST_AGE?.getAge(profile);
        if(Number.isInteger(value)) {
          row.dataset.age=String(value);
          cell.textContent=value+(hindi?" वर्ष":" years");
          cell.title=profile.date_of_birth
            ? (hindi?"जन्मतिथि से गणना":"Calculated from public date of birth")
            : (hindi?"रिपोर्टेड आयु: ":"Reported age as of ")+(profile.reported_age_as_of||"");
        } else {
          row.dataset.age="";
          cell.textContent=profile.date_of_birth_status==="conflicting"
            ? (hindi?"सार्वजनिक तिथियों में मतभेद":"Conflicting public dates")
            : undisclosed;
        }
      });
    } catch {}
    filter();
  }
  search.addEventListener("input",filter);
  if(rankScopeButtons.length){
    rankScopeButtons.forEach(button=>button.addEventListener("click",()=>{
      selectedRankScope=button.dataset.rankScope||"all";
      rankScopeButtons.forEach(item=>item.setAttribute("aria-pressed",String(item===button)));
      if(sort)sort.value="rank";
      filter();
    }));
  }
  [gender,ageFilter,countryFilter,industryFilter,sort].filter(Boolean).forEach(control=>control.addEventListener("change",filter));
  const toggle=document.querySelector(".menu-toggle"),nav=document.getElementById("ranking-nav");
  if(toggle&&nav){
    const setMenuOpen = open => {
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    toggle.textContent = open ? "×" : "☰";
    nav.classList.toggle("open", open);
    };
    toggle.addEventListener("click", () => {
    setMenuOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    document.addEventListener("keydown", event => {
    if (event.key === "Escape") setMenuOpen(false);
    });
    document.addEventListener("click", event => {
    if (toggle.getAttribute("aria-expanded") === "true" &&
    !toggle.contains(event.target) && !nav.contains(event.target)) setMenuOpen(false);
    });
    window.addEventListener("scroll", () => setMenuOpen(false), { passive: true });
  }
  updateAges();
})();
