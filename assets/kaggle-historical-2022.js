(() => {
  const table = document.getElementById("kaggle-2022-table");
  if (!table) return;

  const body = document.getElementById("kaggle-2022-body");
  const search = document.getElementById("kaggle-2022-search");
  const countryFilter = document.getElementById("kaggle-2022-country");
  const industryFilter = document.getElementById("kaggle-2022-industry");
  const count = document.getElementById("kaggle-2022-count");
  const status = document.getElementById("kaggle-2022-status");
  const hindi = document.documentElement.lang.toLowerCase().startsWith("hi");

  const countryHi = {
    "United States":"अमेरिका","France":"फ्रांस","India":"भारत","Canada":"कनाडा","Mexico":"मेक्सिको",
    "China":"चीन","Spain":"स्पेन","Hong Kong":"हांगकांग","Germany":"जर्मनी","Italy":"इटली",
    "Australia":"ऑस्ट्रेलिया","Austria":"ऑस्ट्रिया","Japan":"जापान","Indonesia":"इंडोनेशिया",
    "Switzerland":"स्विट्ज़रलैंड","Chile":"चिली","Russia":"रूस","Singapore":"सिंगापुर","Sweden":"स्वीडन"
  };
  const industryHi = {
    "Automotive":"ऑटोमोटिव","Technology":"तकनीक","Fashion & Retail":"फैशन एवं रिटेल",
    "Finance & Investments":"वित्त एवं निवेश","Diversified":"विविध कारोबार",
    "Media & Entertainment":"मीडिया एवं मनोरंजन","Food & Beverage":"खाद्य एवं पेय",
    "Telecom":"दूरसंचार","Logistics":"लॉजिस्टिक्स","Real Estate":"रियल एस्टेट",
    "Metals & Mining":"धातु एवं खनन","Manufacturing":"विनिर्माण",
    "Gambling & Casinos":"गेमिंग एवं कसीनो","Healthcare":"स्वास्थ्य सेवा",
    "Service":"सेवाएँ","Energy":"ऊर्जा"
  };
  const labels = hindi ? {
    search:"नाम, कारोबार या उद्योग खोजें",
    allCountries:"सभी देश",
    allIndustries:"सभी उद्योग",
    result:(visible,total)=>"दिखाए जा रहे "+visible+" / "+total+" रिकॉर्ड",
    loading:"ऐतिहासिक dataset लोड हो रहा है…",
    error:"Dataset अभी लोड नहीं हो सका। पेज को फिर से लोड करें।"
  } : {
    search:"Search a name, business or industry",
    allCountries:"All countries / territories",
    allIndustries:"All industries",
    result:(visible,total)=>"Showing "+visible+" of "+total+" records",
    loading:"Loading historical dataset…",
    error:"The dataset could not be loaded. Please refresh the page."
  };

  if (search) search.placeholder = labels.search;
  if (countryFilter && countryFilter.options[0]) countryFilter.options[0].textContent = labels.allCountries;
  if (industryFilter && industryFilter.options[0]) industryFilter.options[0].textContent = labels.allIndustries;
  if (status) status.textContent = labels.loading;

  const displayCountry = value => hindi ? (countryHi[value] || value) : value;
  const displayIndustry = value => hindi ? (industryHi[value] || value) : value;
  const formatWorth = value => "USD " + new Intl.NumberFormat("en-US",{maximumFractionDigits:0}).format(value);

  function addOptions(select, values, display) {
    if (!select) return;
    values.forEach(value => select.add(new Option(display(value), value)));
  }

  function render(records) {
    const query = (search?.value || "").trim().toLocaleLowerCase();
    const selectedCountry = countryFilter?.value || "";
    const selectedIndustry = industryFilter?.value || "";
    const visible = records.filter(row => {
      const haystack = [row.name,row.source_of_wealth,row.country_territory,row.industry].join(" ").toLocaleLowerCase();
      return (!query || haystack.includes(query)) &&
        (!selectedCountry || row.country_territory === selectedCountry) &&
        (!selectedIndustry || row.industry === selectedIndustry);
    });

    const fragment = document.createDocumentFragment();
    visible.forEach(row => {
      const tr = document.createElement("tr");
      [row.name,formatWorth(row.net_worth_usd),String(row.age),displayCountry(row.country_territory),row.source_of_wealth,displayIndustry(row.industry)]
        .forEach(value => {
          const td = document.createElement("td");
          td.textContent = value;
          tr.append(td);
        });
      fragment.append(tr);
    });
    body.replaceChildren(fragment);
    if (count) count.textContent = labels.result(visible.length,records.length);
  }

  fetch("/data/kaggle-100-richest-people-2022.json",{cache:"force-cache"})
    .then(response => {
      if (!response.ok) throw new Error("Dataset request failed: " + response.status);
      return response.json();
    })
    .then(data => {
      if (!Array.isArray(data.records) || data.records.length !== 101) throw new Error("Unexpected dataset row count");
      addOptions(countryFilter,[...new Set(data.records.map(row=>row.country_territory))].sort(),displayCountry);
      addOptions(industryFilter,[...new Set(data.records.map(row=>row.industry))].sort(),displayIndustry);
      const rowCount = document.getElementById("kaggle-2022-row-count");
      const countryCount = document.getElementById("kaggle-2022-country-count");
      const industryCount = document.getElementById("kaggle-2022-industry-count");
      const indiaCount = document.getElementById("kaggle-2022-india-count");
      const topWorth = document.getElementById("kaggle-2022-top-worth");
      if (rowCount) rowCount.textContent = String(data.row_count);
      if (countryCount) countryCount.textContent = String(data.country_count);
      if (industryCount) industryCount.textContent = String(data.industry_count);
      if (indiaCount) indiaCount.textContent = String(data.india_entry_count);
      if (topWorth) topWorth.textContent = formatWorth(data.records[0].net_worth_usd);
      [search,countryFilter,industryFilter].forEach(control => control?.addEventListener("input",()=>render(data.records)));
      render(data.records);
      if (status) status.textContent = "";
    })
    .catch(() => {
      if (status) status.textContent = labels.error;
      if (body) {
        const tr=document.createElement("tr"),td=document.createElement("td");
        td.colSpan=6;td.textContent=labels.error;tr.append(td);body.replaceChildren(tr);
      }
    });
})();