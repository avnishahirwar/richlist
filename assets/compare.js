(() => {
  "use strict";
  const locale = document.body.dataset.locale === "hi" ? "hi" : "en";
  const root = locale === "hi" ? "../" : "./";
  const $ = id => document.getElementById(id);
  const form = $("personal-comparison-form");
  const amountInput = $("personal-net-worth");
  const currencyInput = $("personal-currency");
  const scopeInput = $("comparison-scope");
  const genderInput = $("comparison-gender");
  const searchInput = $("comparison-search");
  const profilesInput = $("comparison-profiles");
  const output = $("comparison-output");
  const status = $("comparison-status");
  const downloadButton = $("download-report-html");
  const printButton = $("print-report-pdf");
  let profiles = [];
  let latestReport = null;

  const copy = locale === "hi" ? {
    loading:"प्रोफ़ाइल डेटा लोड हो रहा है…",
    loadError:"प्रोफ़ाइल डेटा लोड नहीं हो सका।",
    enterWorth:"अपनी अनुमानित कुल संपत्ति 0 से अधिक दर्ज करें।",
    selectOne:"कम से कम एक और अधिकतम चार प्रोफ़ाइल चुनें।",
    noMatch:"इस सूची और मुद्रा में तुलना योग्य प्रकाशित प्रोफ़ाइल नहीं मिली।",
    report:"आपका RICHLIST तुलना रिपोर्ट कार्ड",
    ownWorth:"आपकी बताई गई कुल संपत्ति",
    estimate:"प्रकाशित संपत्ति अनुमान",
    difference:"संपत्ति का अंतर",
    ratio:"तुलना अनुपात",
    date:"अनुमान की तारीख",
    scope:"अनुमान का दायरा",
    rank:"सूची में रैंक",
    created:"रिपोर्ट बनाई गई",
    joint:"संयुक्त पारिवारिक अनुमान — व्यक्तिगत हिस्सा प्रकाशित नहीं",
    notDisclosed:"प्रकाशित नहीं",
    private:"आपकी संपत्ति की राशि केवल इस ब्राउज़र में गणना के लिए उपयोग की जाती है। यह सर्वर पर नहीं भेजी जाती और सेव नहीं होती।",
    disclaimer:"यह तुलना केवल शैक्षिक और सूचनात्मक है। संपत्ति अनुमान अलग-अलग तारीखों और स्रोतों पर आधारित हैं। यह निवेश, कर, कानूनी या वित्तीय सलाह नहीं है।",
    download:"HTML रिपोर्ट डाउनलोड करें",
    print:"PDF के रूप में प्रिंट / सेव करें",
    search:"नाम, कंपनी या उद्योग खोजें",
    selected:"तुलना के लिए प्रोफ़ाइल चुनें",
    generated:"रिपोर्ट कार्ड तैयार है।",
    currency:"मुद्रा",
    notComparable:"इस प्रोफ़ाइल का प्रकाशित अनुमान व्यक्तिगत रूप से आवंटित नहीं है; इसलिए इसे व्यक्तिगत तुलना में शामिल नहीं किया गया।"
  } : {
    loading:"Loading published profiles…",
    loadError:"Published profile data could not be loaded.",
    enterWorth:"Enter an estimated net worth greater than zero.",
    selectOne:"Select at least one and no more than four profiles.",
    noMatch:"No comparable published profiles were found for this list and currency.",
    report:"Your RICHLIST comparison report card",
    ownWorth:"Your reported net worth",
    estimate:"Published wealth estimate",
    difference:"Wealth difference",
    ratio:"Comparison ratio",
    date:"Estimate date",
    scope:"Estimate scope",
    rank:"List rank",
    created:"Report generated",
    joint:"Joint family estimate — individual allocation not published",
    notDisclosed:"Not published",
    private:"Your net-worth amount is processed only in this browser. It is not sent to a server or saved.",
    disclaimer:"This comparison is educational and informational only. Wealth estimates may use different dates and sources. It is not investment, tax, legal or financial advice.",
    download:"Download HTML report",
    print:"Print / Save as PDF",
    search:"Search a name, company or industry",
    selected:"Select profiles to compare",
    generated:"Your report card is ready.",
    currency:"Currency",
    notComparable:"This profile's published estimate is not individually allocated and is excluded from personal comparison."
  };

  function numberValue(value) {
    const parsed = Number(String(value == null ? "" : value).replace(/,/g, "").trim());
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }

  function wealthValue(profile) {
    let value = Number.isFinite(profile.wealth_estimate_value) ? profile.wealth_estimate_value : null;
    let unit = String(profile.wealth_estimate_unit || "").toLowerCase();
    if (value === null) {
      const match = String(profile.estimated_net_worth || "").match(/([\d,.]+)\s*(crore|trillion|billion|million)/i);
      if (!match) return null;
      value = numberValue(match[1]);
      unit = match[2].toLowerCase();
    }
    if (value === null) return null;

    if (profile.currency === "USD") {
      if (unit === "trillion") value *= 1000;
      else if (unit === "million") value /= 1000;
      else if (unit !== "billion") return null;
      return { value: value, unit: "billion", currency: "USD" };
    }
    if (profile.currency === "INR") {
      if (unit === "billion") value *= 100;
      else if (unit === "million") value /= 10;
      else if (unit !== "crore") return null;
      return { value: value, unit: "crore", currency: "INR" };
    }
    return null;
  }

  function rankInfo(profile, scope) {
    const region = profile.regional_rankings || {};
    if (scope === "global") {
      return Number(profile.rank_global_2026) > 0
        ? { label: "Global", value: profile.rank_global_2026 }
        : null;
    }
    if (scope === "india") {
      return Number(profile.rank_india_2026) > 0
        ? { label: "India", value: profile.rank_india_2026 }
        : null;
    }
    if (scope === "mp") {
      return Number(region.madhya_pradesh_2026) > 0
        ? { label: "Madhya Pradesh", value: region.madhya_pradesh_2026 }
        : null;
    }
    if (scope === "bhopal") {
      return Number(region.bhopal_2026) > 0
        ? { label: "Bhopal", value: region.bhopal_2026 }
        : null;
    }
    return rankInfo(profile, "global") || rankInfo(profile, "india") ||
      rankInfo(profile, "mp") || rankInfo(profile, "bhopal");
  }

  function comparableProfiles() {
    const selectedScope = scopeInput.value;
    const selectedGender = genderInput.value;
    const query = String(searchInput.value || "").trim().toLowerCase();
    const currency = currencyInput.value;

    return profiles.filter(profile => {
      if (profile.compare_eligible === false) return false;
      const wealth = wealthValue(profile);
      if (!wealth || wealth.currency !== currency) return false;
      if (!rankInfo(profile, selectedScope)) return false;
      if (selectedGender && (profile.gender || "Not publicly disclosed") !== selectedGender) return false;
      const searchable = [
        profile.name, profile.name_hi, profile.organization, profile.industry,
        profile.city, profile.state, ...(profile.companies || [])
      ].filter(Boolean).join(" ").toLowerCase();
      return !query || searchable.includes(query);
    }).sort((a, b) =>
      Number(rankInfo(a, selectedScope).value) - Number(rankInfo(b, selectedScope).value)
    );
  }

  function renderOptions() {
    const previouslySelected = new Set(
      Array.from(profilesInput.selectedOptions).map(option => option.value)
    );
    profilesInput.replaceChildren();
    const matches = comparableProfiles();

    matches.forEach(profile => {
      const option = document.createElement("option");
      const rank = rankInfo(profile, scopeInput.value);
      const wealth = wealthValue(profile);
      const name = locale === "hi" ? (profile.name_hi || profile.name) : profile.name;
      option.value = profile.slug;
      option.textContent = name + " · #" + rank.value + " · " +
        (wealth.currency === "INR" ? (locale === "hi" ? "₹ करोड़" : "₹ crore") : "$ billion");
      option.selected = previouslySelected.has(profile.slug);
      profilesInput.append(option);
    });

    if (!matches.length) {
      const option = document.createElement("option");
      option.disabled = true;
      option.textContent = copy.noMatch;
      profilesInput.append(option);
    }
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, character => ({
      "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
    })[character]);
  }

  function safeHttpsUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url.href : null;
    } catch {
      return null;
    }
  }

  function formatAmount(value, currency) {
    const prefix = currency === "INR" ? "₹" : "$";
    const unit = currency === "INR"
      ? (locale === "hi" ? "करोड़" : "crore")
      : (locale === "hi" ? "अरब" : "billion");
    return prefix + Number(value).toLocaleString(locale === "hi" ? "hi-IN" : "en-IN", {
      maximumFractionDigits: 2
    }) + " " + unit;
  }

  function createReportHtml(report) {
    const cards = report.comparisons.map(item => {
      const photo=item.image&&safeHttpsUrl(item.image.url)
        ? '<img class="person-photo" src="' + escapeHtml(item.image.thumbnailUrl||item.image.url) + '" alt="' + escapeHtml(item.image.alt||item.name) + '" loading="lazy" decoding="async">' +
          '<p class="meta">' + escapeHtml([item.image.credit,item.image.license,item.image.transformationNote].filter(Boolean).join(" · ")) + '</p>'
        : '';
      return '<section class="card">' + photo + '<h2>' + escapeHtml(item.name) + '</h2>' +
        '<p><b>' + escapeHtml(copy.estimate) + ':</b> ' + escapeHtml(item.formatted) + '</p>' +
        '<p><b>' + escapeHtml(copy.difference) + ':</b> ' + escapeHtml(item.gapText) + '</p>' +
        '<p><b>' + escapeHtml(copy.ratio) + ':</b> ' + escapeHtml(item.ratioText) + '</p>' +
        '<p><b>' + escapeHtml(copy.rank) + ':</b> #' + escapeHtml(item.rank) + ' · ' + escapeHtml(item.rankScope) + '</p>' +
        '<p><b>' + escapeHtml(copy.date) + ':</b> ' + escapeHtml(item.date) + '</p>' +
        '<p><b>' + escapeHtml(locale === "hi" ? "उद्योग" : "Industry") + ':</b> ' + escapeHtml(item.industry) + '</p>' +
        '<p>' + escapeHtml(item.wealthScope) + '</p>' +
        '<p><b>' + escapeHtml(locale === "hi" ? "स्रोत" : "Sources") + ':</b> ' +
        item.sources.map(source => '<a href="' + escapeHtml(source.url) + '" rel="noopener noreferrer">' + escapeHtml(source.title) + '</a>').join(" · ") +
        '</p></section>';
    }).join("");

    return '<!doctype html><html lang="' + locale + '"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + escapeHtml(copy.report) + '</title>' +
      '<style>body{font:16px/1.6 Arial,sans-serif;max-width:860px;margin:32px auto;padding:0 20px;color:#17202b}' +
      'h1,h2{font-family:Georgia,serif;font-weight:500}.meta{color:#65717e;font-size:12px}' +
      '.card{border:1px solid #d7dee7;border-radius:10px;padding:18px;margin:16px 0;break-inside:avoid}' +
      '.person-photo{display:block;width:96px;height:96px;object-fit:cover;border-radius:8px;margin-bottom:8px}' +
      '.hero{border-bottom:1px solid #d7dee7;padding-bottom:16px}footer{border-top:1px solid #d7dee7;padding-top:14px;color:#65717e;font-size:12px}</style>' +
      '</head><body><section class="hero"><div class="meta">RICHLIST · ' + escapeHtml(copy.created) +
      ': ' + escapeHtml(report.created) + '</div><h1>' + escapeHtml(copy.report) + '</h1><h2>' +
      escapeHtml(copy.ownWorth) + ': ' + escapeHtml(report.ownFormatted) + '</h2><p>' +
      escapeHtml(copy.private) + '</p></section>' + cards + '<footer>' +
      escapeHtml(copy.disclaimer) + '</footer></body></html>';
  }

  function buildReport(event) {
    event.preventDefault();
    const personal = numberValue(amountInput.value);
    if (personal === null || personal <= 0) {
      status.textContent = copy.enterWorth;
      return;
    }

    const selectedSlugs = Array.from(profilesInput.selectedOptions).map(option => option.value);
    if (selectedSlugs.length < 1 || selectedSlugs.length > 4) {
      status.textContent = copy.selectOne;
      return;
    }

    const selectedScope = scopeInput.value;
    const currency = currencyInput.value;
    const selected = selectedSlugs.map(slug => profiles.find(profile => profile.slug === slug));
    if (selected.some(profile => !profile)) {
      status.textContent = copy.loadError;
      return;
    }

    const comparisons = selected.map(profile => {
      const wealth = wealthValue(profile);
      const rank = rankInfo(profile, selectedScope);
      const gap = wealth.value - personal;
      const ratio = wealth.value / personal;
      const name = locale === "hi" ? (profile.name_hi || profile.name) : profile.name;
      const sign = gap >= 0 ? "+" : "−";
      const gapText = sign + formatAmount(Math.abs(gap), currency);
      return {
        name: name,
        image: profile.image && safeHttpsUrl(profile.image.url) ? {
          url: safeHttpsUrl(profile.image.url),
          thumbnailUrl: safeHttpsUrl(profile.image.thumbnail_url),
          alt: profile.image.alt || name,
          credit: profile.image.credit || "",
          license: profile.image.license || "",
          licenseUrl: safeHttpsUrl(profile.image.license_url),
          sourceUrl: safeHttpsUrl(profile.image.source_url),
          transformationNote: profile.image.transformation_note || ""
        } : null,
        formatted: formatAmount(wealth.value, currency),
        gapText: gapText,
        ratioText: ratio.toLocaleString(undefined, { maximumFractionDigits: 2 }) + "×",
        rank: rank.value,
        rankScope: rank.label,
        date: profile.as_of_date || copy.notDisclosed,
        wealthScope: profile.wealth_scope || copy.notDisclosed,
        industry: profile.industry || copy.notDisclosed,
        sources: (Array.isArray(profile.sources) ? profile.sources : [])
          .map(source => ({ title: source.title || source.publisher || "Source", url: safeHttpsUrl(source.url) }))
          .filter(source => source.url)
          .slice(0, 4)
      };
    });

    latestReport = {
      created: new Date().toLocaleString(locale === "hi" ? "hi-IN" : "en-IN"),
      ownFormatted: formatAmount(personal, currency),
      comparisons: comparisons
    };

    output.replaceChildren();
    const heading = document.createElement("div");
    heading.className = "eyebrow";
    heading.textContent = copy.report;
    output.append(heading);

    const summary = document.createElement("p");
    summary.textContent = copy.ownWorth + ": " + latestReport.ownFormatted;
    output.append(summary);

    const cards = document.createElement("div");
    cards.className = "compare-result-grid";
    comparisons.forEach(item => {
      const card = document.createElement("article");
      card.className = "compare-result-card";
      const identity=document.createElement("div");
      identity.className="compare-result-person";
      if(item.image&&safeHttpsUrl(item.image.url)){
        const portrait=document.createElement("img");
        portrait.className="compare-result-person-photo";
        portrait.src=item.image.thumbnailUrl||item.image.url;
        portrait.alt=item.image.alt||item.name+" portrait";
        portrait.loading="lazy";
        portrait.decoding="async";
        portrait.referrerPolicy="no-referrer";
        portrait.title=[item.image.credit,item.image.license,item.image.transformationNote].filter(Boolean).join(" · ");
        if(item.image.licenseUrl)portrait.dataset.licenseUrl=item.image.licenseUrl;
        if(item.image.sourceUrl)portrait.dataset.sourceUrl=item.image.sourceUrl;
        identity.append(portrait);
      }else{
        const fallback=document.createElement("span");
        fallback.className="compare-result-person-photo compare-result-person-placeholder";
        fallback.textContent=String(item.name||"R").split(/\s+/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase();
        fallback.setAttribute("role","img");
        fallback.setAttribute("aria-label",item.name+" — portrait not yet available from a verified reusable source");
        identity.append(fallback);
      }
      const name = document.createElement("h3");
      name.textContent = item.name;
      identity.append(name);
      const worth = document.createElement("strong");
      worth.textContent = item.formatted;
      const detail = document.createElement("small");
      detail.textContent = copy.rank + ": #" + item.rank + " · " +
        item.rankScope + " · " + copy.date + ": " + item.date;
      const gap = document.createElement("p");
      gap.textContent = copy.difference + ": " + item.gapText;
      const ratio = document.createElement("p");
      ratio.textContent = copy.ratio + ": " + item.ratioText;
      const industry = document.createElement("p");
      industry.textContent = (locale === "hi" ? "उद्योग: " : "Industry: ") + item.industry;
      const scope = document.createElement("p");
      scope.className = "report-disclaimer";
      scope.textContent = item.wealthScope;
      const sourceList = document.createElement("p");
      sourceList.className = "report-disclaimer";
      sourceList.append(document.createTextNode(locale === "hi" ? "स्रोत: " : "Sources: "));
      item.sources.forEach((source, index) => {
        if (index) sourceList.append(document.createTextNode(" · "));
        const link = document.createElement("a");
        link.href = source.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer nofollow";
        link.textContent = source.title;
        sourceList.append(link);
      });
      card.append(identity, worth, detail, gap, ratio, industry, scope, sourceList);
      cards.append(card);
    });
    output.append(cards);

    const notice = document.createElement("p");
    notice.className = "report-disclaimer";
    notice.textContent = copy.private + " " + copy.disclaimer;
    output.append(notice);
    output.classList.remove("hidden");
    status.textContent = copy.generated;
    downloadButton.disabled = false;
    printButton.disabled = false;
  }

  function downloadReport() {
    if (!latestReport) return;
    const blob = new Blob([createReportHtml(latestReport)], {
      type: "text/html;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "richlist-personal-report-card.html";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  async function init() {
    status.textContent = copy.loading;
    try {
      const response = await fetch(root + "data/billionaires.json", { cache: "no-store" });
      if (!response.ok) throw new Error(copy.loadError);
      const data = await response.json();
      profiles = Array.isArray(data) ? data.filter(profile =>
        profile && profile.status === "published"
      ) : [];

      const initialSlug = new URLSearchParams(window.location.search).get("profile");
      if (initialSlug) {
        const initialProfile = profiles.find(profile => profile.slug === initialSlug);
        if (initialProfile) {
          const initialWealth = wealthValue(initialProfile);
          if (initialWealth) currencyInput.value = initialWealth.currency;
          if (rankInfo(initialProfile, "global")) scopeInput.value = "global";
          else if (rankInfo(initialProfile, "india")) scopeInput.value = "india";
          else if (rankInfo(initialProfile, "mp")) scopeInput.value = "mp";
          else if (rankInfo(initialProfile, "bhopal")) scopeInput.value = "bhopal";
        }
      }
      renderOptions();
      if (initialSlug) {
        const option = Array.from(profilesInput.options).find(item => item.value === initialSlug);
        if (option) option.selected = true;
      }
      profilesInput.disabled = false;
      status.textContent = "";
    } catch {
      status.textContent = copy.loadError;
    }
  }

  [currencyInput, scopeInput, genderInput, searchInput].forEach(control => {
    control.addEventListener(control.tagName === "INPUT" ? "input" : "change", renderOptions);
  });
  form.addEventListener("submit", buildReport);
  downloadButton.addEventListener("click", downloadReport);
  printButton.addEventListener("click", () => {
    if (latestReport) window.print();
  });
  init();
})();
