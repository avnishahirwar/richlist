(() => {
  const host = document.getElementById("forbes-annual-2026-grid");
  if (!host) return;
  const status = document.getElementById("forbes-annual-2026-status");
  const summary = document.getElementById("forbes-annual-2026-summary");
  const hindi = document.documentElement.lang.toLowerCase().startsWith("hi");
  const root = hindi ? "../" : "./";
  const copy = hindi ? {
    loading:"2026 की वार्षिक सूची लोड हो रही है…",
    unavailable:"फोटो के लिए सत्यापित पुनः-उपयोग लाइसेंस उपलब्ध नहीं",
    photo:"फोटो",
    credit:"फोटो क्रेडिट",
    licence:"लाइसेंस",
    netWorth:"अनुमानित संपत्ति",
    age:"आयु (1 मार्च 2026)",
    country:"देश",
    wealth:"संपत्ति का स्रोत",
    profile:"प्रोफ़ाइल देखें",
    summary:(count,total,date)=>date+" के मूल्यांकन पर Forbes की वार्षिक सूची में "+count.toLocaleString("en-IN")+" अरबपति और कुल अनुमानित संपत्ति USD "+total.toFixed(1)+" ट्रिलियन दर्ज है।"
  } : {
    loading:"Loading the 2026 annual ranking…",
    unavailable:"No photograph with a verified reusable licence was found",
    photo:"Photo",
    credit:"Photo credit",
    licence:"Licence",
    netWorth:"Estimated net worth",
    age:"Age (1 March 2026)",
    country:"Country",
    wealth:"Primary source of wealth",
    profile:"View profile",
    summary:(count,total,date)=>"The Forbes annual snapshot valued "+count.toLocaleString("en-US")+" billionaires at a combined USD "+total.toFixed(1)+" trillion, using values as of "+date+"."
  };

  function element(tag,className,text) {
    const node=document.createElement(tag);
    if(className) node.className=className;
    if(text!==undefined) node.textContent=text;
    return node;
  }
  function externalLink(href,text) {
    const a=element("a","forbes-annual-credit-link",text);
    a.href=href;
    a.target="_blank";
    a.rel="noopener noreferrer";
    return a;
  }
  function renderCard(record) {
    const card=element("article","forbes-annual-card");
    card.dataset.rank=String(record.rank);
    const photoLink=element("a","forbes-annual-photo-link");
    photoLink.href=hindi ? "../hi/"+record.slug+".html" : "./"+record.slug;
    photoLink.setAttribute("aria-label",copy.profile+": "+(hindi?record.name_hi:record.name));
    const media=element("div","forbes-annual-media");
    const rank=element("span","forbes-annual-rank","#"+String(record.rank).padStart(2,"0"));
    if(record.photo_url) {
      const img=element("img","forbes-annual-photo");
      img.src=record.photo_url;
      img.alt=record.photo_alt || ((hindi?record.name_hi:record.name)+" — portrait");
      img.loading="lazy";
      img.decoding="async";
      img.referrerPolicy="no-referrer";
      media.append(img);
    } else {
      const placeholder=element("div","forbes-annual-photo-placeholder");
      placeholder.setAttribute("role","img");
      placeholder.setAttribute("aria-label",copy.unavailable+": "+(hindi?record.name_hi:record.name));
      placeholder.append(element("strong","forbes-annual-initials","AO"));
      placeholder.append(element("span","forbes-annual-no-photo",copy.unavailable));
      media.append(placeholder);
    }
    media.append(rank);
    photoLink.append(media);
    card.append(photoLink);

    const details=element("div","forbes-annual-details");
    const name=element("h3","forbes-annual-name");
    const nameLink=element("a","",hindi?record.name_hi:record.name);
    nameLink.href=photoLink.href;
    name.append(nameLink);
    details.append(name);
    details.append(element("strong","forbes-annual-worth","$"+record.net_worth_usd_billion.toLocaleString("en-US")+"B"));
    const meta=element("dl","forbes-annual-meta");
    const pairs=[
      [copy.age,String(record.age)],
      [copy.country,hindi?record.nationality_hi:record.nationality],
      [copy.wealth,hindi?record.wealth_source_hi:record.wealth_source]
    ];
    pairs.forEach(([label,value])=>{
      const wrap=element("div","forbes-annual-meta-item");
      wrap.append(element("dt","",label),element("dd","",value));
      meta.append(wrap);
    });
    details.append(meta);
    card.append(details);

    const credit=element("div","forbes-annual-photo-credit");
    if(record.photo_source_url && record.photo_credit) {
      credit.append(externalLink(record.photo_source_url,copy.credit+": "+record.photo_credit));
      if(record.photo_license && record.photo_license_url) {
        credit.append(element("span","forbes-annual-credit-separator"," · "));
        credit.append(externalLink(record.photo_license_url,record.photo_license));
      }
    } else {
      credit.append(element("span","forbes-annual-credit-missing",copy.unavailable));
    }
    card.append(credit);
    return card;
  }

  if(status) status.textContent=copy.loading;
  fetch(root+"data/forbes-world-billionaires-2026-top-10.json",{cache:"force-cache"})
    .then(response=>{
      if(!response.ok) throw new Error("Annual ranking data unavailable");
      return response.json();
    })
    .then(data=>{
      if(!Array.isArray(data.records)||data.records.length!==10) throw new Error("Unexpected annual ranking row count");
      if(summary) summary.textContent=copy.summary(
        data.billionaires_count,
        data.combined_net_worth_usd_trillion,
        hindi?"1 मार्च 2026":"1 March 2026"
      );
      const fragment=document.createDocumentFragment();
      data.records.forEach(record=>fragment.append(renderCard(record)));
      host.replaceChildren(fragment);
      if(status) status.textContent="";
    })
    .catch(()=>{
      if(status) status.textContent=hindi?"वार्षिक सूची अभी लोड नहीं हो सकी। पेज फिर से लोड करें।":"The annual ranking could not be loaded. Please refresh the page.";
    });
})();