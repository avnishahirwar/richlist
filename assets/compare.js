import { numberValue, filterProfiles, rankInfo, wealthValue, isIndividuallyComparable, comparisonMetrics, publishedReferenceEstimates } from "/assets/compare-core.js?v=dc49241a9b89171e";
import {
  userNetWorthToBase,
  monthlyFlowToBase,
  baseToMonthlyFlow,
  financialTimeline,
  advancedProjection,
  durationBreakdown,
  incomeRateBreakdown
} from "/assets/compare-finance.js?v=c4168c21ee297dd2";

(() => {
  "use strict";
  const locale = document.body.dataset.locale === "hi" ? "hi" : "en";
  const root = locale === "hi" ? "../" : "./";
  const $ = id => document.getElementById(id);
  const form = $("personal-comparison-form");
  const amountInput = $("personal-net-worth");
  const unitInput = $("personal-net-worth-unit");
  const currencyInput = $("personal-currency");
  const salaryInput = $("monthly-salary");
  const savingsInput = $("monthly-savings");
  const annualReturnInput = $("annual-return-rate");
  const annualInflationInput = $("annual-inflation-rate");
  const salaryCurrencyLabel = $("monthly-salary-currency");
  const savingsCurrencyLabel = $("monthly-savings-currency");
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
    noMatch:"चुने गए फ़िल्टर से मेल खाती कोई प्रकाशित प्रोफ़ाइल नहीं मिली।",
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
    private:"आपकी संपत्ति, मासिक सैलरी और बचत की राशि केवल इसी ब्राउज़र में गणना के लिए उपयोग होती है। इन्हें सर्वर पर नहीं भेजा जाता और सेव नहीं किया जाता।",
    disclaimer:"यह तुलना केवल शैक्षिक और सूचनात्मक है। संपत्ति अनुमान अलग-अलग तारीखों और स्रोतों पर आधारित हैं। यह निवेश, कर, कानूनी या वित्तीय सलाह नहीं है।",
    download:"HTML रिपोर्ट डाउनलोड करें",
    print:"PDF के रूप में प्रिंट / सेव करें",
    search:"नाम, कंपनी या उद्योग खोजें",
    selected:"तुलना के लिए प्रोफ़ाइल चुनें",
    generated:"रिपोर्ट कार्ड तैयार है।",
    currency:"मुद्रा",
    notComparable:"इस प्रोफ़ाइल का प्रकाशित अनुमान व्यक्तिगत रूप से आवंटित नहीं है; इसलिए इसे व्यक्तिगत तुलना में शामिल नहीं किया गया।",
    notIndividual:"व्यक्तिगत तुलना योग्य नहीं",
    notPublished:"व्यक्तिगत अनुमान स्वतंत्र रूप से प्रकाशित नहीं",
    referenceEstimateTitle:"अलग से प्रकाशित संदर्भ अनुमान",
    referenceEstimate:"प्रकाशित संदर्भ अनुमान",
    referenceDetails:"स्रोत और तारीख",
    referenceProgress:"व्यक्तिगत संदर्भ अनुमान का पूरा हुआ हिस्सा",
    referenceGap:"संदर्भ अनुमान तक बाकी राशि",
    referenceSalaryTime:"संदर्भ राशि जितनी सैलरी कमाने का समय",
    referenceSavingsTime:"संदर्भ राशि बचत से जमा करने का समय",
    annualReferenceShort:"सालाना संदर्भ",
    familyReferenceShort:"परिवार/संयुक्त संदर्भ",
    noReference:"कोई सत्यापित संदर्भ अनुमान नहीं मिला",
    referenceNotIndividual:"राशि प्रकाशित है, पर व्यक्तिगत हिस्सा स्पष्ट नहीं; प्रतिशत और समय नहीं निकाला गया।",
    referenceCurrencyMismatch:"संदर्भ अनुमान दूसरी मुद्रा में है; सीधी गणना नहीं की गई।",
    referenceDateNotStated:"तारीख प्रकाशित नहीं",
    valuationDate:"मूल्यांकन तारीख",
    publishedDate:"प्रकाशन तारीख",
    unranked:"रैंक उपलब्ध नहीं",
    differentCurrency:"मुद्रा अलग है — सीधी तुलना नहीं की गई",
    notAvailable:"उपलब्ध नहीं",
    profileResults:"तुलना किए गए प्रोफ़ाइल",
    companies:"कंपनियाँ",
    notEntered:"दर्ज नहीं किया",
    particular:"विवरण",
    inputs:"आपकी जानकारी",
    count:(shown,total)=>shown+" / "+total+" प्रकाशित प्रोफ़ाइल दिखाई जा रही हैं। सभी सूची में बिना रैंक वाले प्रोफ़ाइल भी शामिल हैं।",
    charts:"तुलना चार्ट",
    wealthChart:"व्यक्तिगत संपत्ति अनुमान",
    wealthChartNote:"बार मूल प्रकाशित मुद्रा के अनुसार अलग समूहों में हैं। संयुक्त पारिवारिक या गैर-व्यक्तिगत अनुमान शामिल नहीं हैं।",
    ratioChart:"आपकी बताई गई संपत्ति के मुकाबले",
    ratioChartNote:"केवल समान मुद्रा और स्वतंत्र रूप से आवंटित व्यक्तिगत अनुमान शामिल हैं। अनुपात = प्रोफ़ाइल संपत्ति ÷ आपकी राशि।",
    noChartData:"चुने गए प्रोफ़ाइल में किसी का व्यक्तिगत अनुमान स्वतंत्र रूप से प्रकाशित नहीं है; इसलिए wealth graph नहीं बनाया गया।",
    noProjectionData:"चुने गए प्रोफ़ाइल में समान मुद्रा का व्यक्तिगत अनुमान उपलब्ध नहीं है; इसलिए compound projection नहीं बनाया गया।",
    you:"आप",
    salary:"मासिक सैलरी",
    savings:"मासिक बचत",
    savingsRate:"सैलरी में से बचत",
    monthly:"प्रति माह",
    progress:"लक्ष्य का पूरा हुआ हिस्सा",
    remainingGap:"लक्ष्य तक बाकी राशि",
    grossTime:"पूरी संपत्ति के बराबर सैलरी कमाने का समय",
    grossGapTime:"बाकी अंतर सैलरी से कमाने का समय",
    savingsTime:"मौजूदा बचत से लक्ष्य तक समय",
    savingTarget:"लक्ष्य तक पहुँचने के लिए मासिक बचत",
    seconds:"सेकंड",
    minutes:"मिनट",
    hours:"घंटे",
    days:"दिन",
    weeks:"वीक",
    months:"माह",
    years:"वर्ष",
    perSecond:"प्रति सेकंड",
    perMinute:"प्रति मिनट",
    perHour:"प्रति घंटे",
    perDay:"प्रति दिन",
    perWeek:"प्रति सप्ताह",
    perMonth:"प्रति माह",
    perYear:"प्रति वर्ष",
    incomeRateTitle:"समय के अनुसार आपकी अनुमानित सकल कमाई",
    period:"समय अवधि",
    grossIncome:"अनुमानित सकल कमाई",
    personalSalaryTime:"आपकी मौजूदा संपत्ति जितनी सैलरी कमाने का समय",
    personalSavingsTime:"उतनी राशि बचत से जमा करने का समय",
    table:"वित्तीय तुलना तालिका",
    profile:"प्रोफ़ाइल",
    targetWorth:"प्रकाशित संपत्ति",
    yourWorth:"आपकी संपत्ति",
    gap:"बाकी अंतर",
    percentReached:"लक्ष्य का %",
    earnFull:"कुल सैलरी समय",
    earnGap:"बाकी अंतर की सैलरी",
    saveEta:"बचत से बराबरी",
    saveOneYear:"1 वर्ष में मासिक बचत",
    saveFiveYears:"5 वर्ष में मासिक बचत",
    saveTenYears:"10 वर्ष में मासिक बचत",
    pieTitle:"संपत्ति लक्ष्य का Pie Chart",
    currentShare:"आपकी मौजूदा संपत्ति",
    gapShare:"लक्ष्य तक बाकी",
    assumptions:"समय केवल सीधी salary/savings जमा करने का गणित है। इसमें tax, खर्च, महँगाई, ब्याज, निवेश रिटर्न या संपत्ति के मूल्य में बदलाव शामिल नहीं हैं। Gross salary को बचत नहीं माना गया है। कमाई की प्रति-समय-दर 365.2425 दिन प्रति वर्ष और 12 औसत कैलेंडर महीनों पर आधारित सकल सैलरी का सीधा विभाजन है।",
    annualReturn:"मान्य सालाना रिटर्न",
    annualInflation:"मान्य सालाना महँगाई दर",
    advancedProjection:"Compound Growth और महँगाई के आधार पर प्रोजेक्शन",
    projectionChart:"10 वर्ष बाद अनुमानित संपत्ति बनाम महँगाई से बढ़ा लक्ष्य",
    projectionChartNote:"हरा बार आपकी मान्यताओं के आधार पर अनुमानित संपत्ति है; सुनहरा बार लक्ष्य का महँगाई-समायोजित भविष्य मूल्य है।",
    ourProjection:"आपकी अनुमानित संपत्ति",
    targetAfterInflation:"महँगाई के बाद लक्ष्य",
    projectedNetWorth:"अनुमानित संपत्ति",
    inflationAdjustedTarget:"महँगाई के बाद लक्ष्य",
    projectedTimeToTarget:"मान्यताओं के अनुसार बराबरी का समय",
    compoundSaveOneYear:"Compound गणना से 1 वर्ष की मासिक बचत",
    compoundSaveFiveYears:"Compound गणना से 5 वर्ष की मासिक बचत",
    compoundSaveTenYears:"Compound गणना से 10 वर्ष की मासिक बचत",
    notReached:"100 वर्ष में लक्ष्य तक नहीं पहुँचा",
    projectionAssumptions:"Compound प्रोजेक्शन में पूरी मौजूदा संपत्ति पर समान सालाना रिटर्न, मासिक बचत महीने के अंत में निवेश और लक्ष्य पर समान सालाना महँगाई मानी गई है। टैक्स, शुल्क, निकासी, आय/बचत में बढ़ोतरी और रिटर्न के उतार-चढ़ाव शामिल नहीं हैं। ये केवल मान्यताओं पर आधारित उदाहरण हैं, गारंटी या निवेश सलाह नहीं।",
    rateValidation:"रिटर्न -99.9% से 100% और महँगाई 0% से 50% के बीच दर्ज करें।",
    currencyReset:"मुद्रा बदली गई है। कृपया उसी नई मुद्रा में मासिक सैलरी और बचत दोबारा दर्ज करें।",
    unitLakh:"लाख",
    unitCrore:"करोड़",
    unitMillion:"मिलियन",
    unitBillion:"बिलियन"
  } : {
    loading:"Loading published profiles…",
    loadError:"Published profile data could not be loaded.",
    enterWorth:"Enter an estimated net worth greater than zero.",
    selectOne:"Select at least one and no more than four profiles.",
    noMatch:"No published profiles match the selected filters.",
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
    private:"Your net worth, monthly salary and savings are processed only in this browser. They are not sent to a server or saved.",
    disclaimer:"This comparison is educational and informational only. Wealth estimates may use different dates and sources. It is not investment, tax, legal or financial advice.",
    download:"Download HTML report",
    print:"Print / Save as PDF",
    search:"Search a name, company or industry",
    selected:"Select profiles to compare",
    generated:"Your report card is ready.",
    currency:"Currency",
    notComparable:"This profile's published estimate is not individually allocated and is excluded from personal comparison.",
    notIndividual:"Not individually comparable",
    notPublished:"Personal estimate not independently published",
    referenceEstimateTitle:"Separately published reference estimates",
    referenceEstimate:"Published reference estimate",
    referenceDetails:"Source and dates",
    referenceProgress:"Progress against individual reference estimate",
    referenceGap:"Remaining gap to reference estimate",
    referenceSalaryTime:"Salary time to earn the reference amount",
    referenceSavingsTime:"Savings time to accumulate the reference amount",
    annualReferenceShort:"Annual reference",
    familyReferenceShort:"Family/group reference",
    noReference:"No verified reference estimate found",
    referenceNotIndividual:"An amount is published, but the individual allocation is not established; personal percentage and time are not calculated.",
    referenceCurrencyMismatch:"The reference estimate is in another currency; no direct arithmetic is shown.",
    referenceDateNotStated:"Date not stated",
    valuationDate:"Valuation date",
    publishedDate:"Published date",
    unranked:"No published rank",
    differentCurrency:"Different currency — no direct arithmetic comparison",
    notAvailable:"Not available",
    profileResults:"Compared profiles",
    companies:"Companies",
    notEntered:"Not entered",
    particular:"Particulars",
    inputs:"Your details",
    count:(shown,total)=>shown+" of "+total+" published profiles shown. All lists also includes unranked profiles.",
    charts:"Comparison charts",
    wealthChart:"Individually attributable wealth estimates",
    wealthChartNote:"Bars are grouped by their original published currency. Joint-family and non-personal estimates are not plotted.",
    ratioChart:"Compared with your reported net worth",
    ratioChartNote:"Only individually attributable estimates in the same currency are included. Ratio = profile estimate ÷ your amount.",
    noChartData:"None of the selected profiles has an independently published individual estimate, so no wealth graph is drawn.",
    noProjectionData:"No same-currency, individually comparable projection is available for the selected profiles.",
    you:"You",
    salary:"Monthly salary",
    savings:"Monthly savings",
    savingsRate:"Savings as % of salary",
    monthly:"per month",
    progress:"Target achieved",
    remainingGap:"Amount remaining to target",
    grossTime:"Gross salary time for the full target",
    grossGapTime:"Gross salary time for the remaining gap",
    savingsTime:"Time to match using current savings",
    savingTarget:"Monthly savings needed to reach the target",
    seconds:"seconds",
    minutes:"minutes",
    hours:"hours",
    days:"days",
    weeks:"weeks",
    months:"months",
    years:"years",
    perSecond:"Per second",
    perMinute:"Per minute",
    perHour:"Per hour",
    perDay:"Per day",
    perWeek:"Per week",
    perMonth:"Per month",
    perYear:"Per year",
    incomeRateTitle:"Estimated gross earnings by time unit",
    period:"Time period",
    grossIncome:"Estimated gross earnings",
    personalSalaryTime:"Time to earn your current net worth from salary",
    personalSavingsTime:"Time to accumulate the same amount through savings",
    table:"Financial comparison table",
    profile:"Profile",
    targetWorth:"Published net worth",
    yourWorth:"Your net worth",
    gap:"Remaining gap",
    percentReached:"Target reached %",
    earnFull:"Total salary time",
    earnGap:"Salary time for gap",
    saveEta:"Savings time to match",
    saveOneYear:"Monthly savings in 1 year",
    saveFiveYears:"Monthly savings in 5 years",
    saveTenYears:"Monthly savings in 10 years",
    pieTitle:"Net-worth target pie chart",
    currentShare:"Your current net worth",
    gapShare:"Remaining to target",
    assumptions:"Timelines are straight-line salary/savings arithmetic only. They exclude tax, living costs, inflation, interest, investment returns and changes in wealth estimates. Gross salary is not treated as savings. Earnings per time unit divide gross monthly salary evenly across 12 average calendar months and 365.2425 days per year.",
    annualReturn:"Assumed annual return",
    annualInflation:"Assumed annual inflation",
    advancedProjection:"Compound-growth and inflation-adjusted projection",
    projectionChart:"10-year projected wealth vs inflation-adjusted target",
    projectionChartNote:"Green bars show projected wealth using your assumptions; gold bars show each published target increased by assumed inflation.",
    ourProjection:"Your projected wealth",
    targetAfterInflation:"Target after inflation",
    projectedNetWorth:"Projected net worth",
    inflationAdjustedTarget:"Target after inflation",
    projectedTimeToTarget:"Time to match under assumptions",
    compoundSaveOneYear:"Monthly savings needed in 1 year (compound)",
    compoundSaveFiveYears:"Monthly savings needed in 5 years (compound)",
    compoundSaveTenYears:"Monthly savings needed in 10 years (compound)",
    notReached:"Target not reached within 100 years",
    projectionAssumptions:"Compound projections assume the entire current net worth earns the same annual return, monthly savings are invested at each month-end, and the target grows at the assumed annual inflation rate. Taxes, fees, withdrawals, rising income/savings and return volatility are excluded. These are assumption-based illustrations, not guarantees or investment advice.",
    rateValidation:"Enter annual return from -99.9% to 100% and inflation from 0% to 50%.",
    currencyReset:"Currency changed. Please re-enter monthly salary and savings in the newly selected currency.",
    unitLakh:"lakh",
    unitCrore:"crore",
    unitMillion:"million",
    unitBillion:"billion"
  };

  function referenceDateLabel(reference) {
    const format = value => {
      if (!value) return null;
      const date = new Date(String(value).slice(0,10) + "T00:00:00Z");
      return Number.isNaN(date.getTime())
        ? String(value)
        : date.toLocaleDateString(locale === "hi" ? "hi-IN" : "en-IN");
    };
    const labels = [];
    if (reference.valuationDate) labels.push(copy.valuationDate + ": " + format(reference.valuationDate));
    if (reference.publishedDate) labels.push(copy.publishedDate + ": " + format(reference.publishedDate));
    return labels.length ? labels.join(" · ") : copy.referenceDateNotStated;
  }

  function formatReferenceDetails(reference) {
    return [reference.publisher,reference.listName,referenceDateLabel(reference)]
      .filter(Boolean).join(" · ");
  }

  function referenceStatus(reference) {
    return reference.individual ? copy.annualReferenceShort : copy.familyReferenceShort;
  }

  function renderOptions() {
    const previouslySelected = new Set(
      Array.from(profilesInput.selectedOptions).map(option => option.value)
    );
    profilesInput.replaceChildren();
    const matches = filterProfiles(profiles, {
      scope: scopeInput.value,
      gender: genderInput.value,
      query: searchInput.value
    });

    matches.forEach(profile => {
      const option = document.createElement("option");
      const rank = rankInfo(profile, scopeInput.value);
      const worth = isIndividuallyComparable(profile) ? wealthValue(profile) : null;
      const name = locale === "hi" ? (profile.name_hi || profile.name) : profile.name;
      const rankLabel = rank ? rank.label + " #" + rank.value : copy.unranked;
      const references = publishedReferenceEstimates(profile);
      const wealthLabel = worth
        ? formatAmount(worth.value, worth.currency)
        : (references.length
          ? formatAmount(references[0].value,references[0].currency) + " · " + referenceStatus(references[0])
          : (profile.compare_eligible === false || profile.profile_type === "family_wealth_group" ? copy.notIndividual : copy.notPublished));
      option.value = profile.slug;
      option.textContent = name + " · " + rankLabel + " · " + wealthLabel;
      option.selected = previouslySelected.has(profile.slug);
      profilesInput.append(option);
    });

    if (!matches.length) {
      const option = document.createElement("option");
      option.disabled = true;
      option.textContent = copy.noMatch;
      profilesInput.append(option);
    }
    const count = $("comparison-profiles-count");
    if (count) count.textContent = copy.count(matches.length, profiles.length);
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

  function localeNumber(value, digits = 2) {
    return Number(value).toLocaleString(locale === "hi" ? "hi-IN" : "en-IN", {
      maximumFractionDigits: digits
    });
  }

  function formatNetWorth(value, currency) {
    if (!Number.isFinite(value)) return copy.notAvailable;
    if (currency === "INR") {
      return "₹ " + localeNumber(value * 100) + " " + copy.unitLakh +
        " (₹ " + localeNumber(value) + " " + copy.unitCrore + ")";
    }
    return "$ " + localeNumber(value * 1000) + " " + copy.unitMillion +
      " ($ " + localeNumber(value) + " " + copy.unitBillion + ")";
  }

  function formatMonthlyFlow(value, currency) {
    if (!Number.isFinite(value) || value < 0) return copy.notAvailable;
    return new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN", {
      style:"currency",
      currency,
      maximumFractionDigits:2
    }).format(value) + " / " + copy.monthly;
  }

  function formatDuration(months) {
    if (months === null || !Number.isFinite(months)) return copy.notAvailable;
    const duration = durationBreakdown(months);
    if (!duration) return copy.notAvailable;
    return [
      [duration.seconds,copy.seconds,0],
      [duration.minutes,copy.minutes,0],
      [duration.hours,copy.hours,1],
      [duration.days,copy.days,1],
      [duration.weeks,copy.weeks,1],
      [duration.months,copy.months,1],
      [duration.years,copy.years,2]
    ].map(([value,label,digits])=>localeNumber(value,digits)+" "+label).join(" · ");
  }

  function formatCurrencyAmount(value,currency) {
    return new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN", {
      style:"currency",
      currency,
      maximumFractionDigits:6
    }).format(value);
  }

  function configureCurrencyUnits() {
    const currency = currencyInput.value;
    const options = currency === "INR"
      ? [["lakh",copy.unitLakh],["crore",copy.unitCrore]]
      : [["million",copy.unitMillion],["billion",copy.unitBillion]];
    const current = unitInput.value;
    unitInput.replaceChildren();
    options.forEach(([value,label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = currency === "INR" ? "₹ " + label : "$ " + label;
      unitInput.append(option);
    });
    unitInput.value = options.some(option => option[0] === current)
      ? current
      : options[0][0];
    const prefix = currency === "INR" ? "₹" : "$";
    const suffix = locale === "hi" ? " / माह" : " / month";
    salaryCurrencyLabel.textContent = "(" + prefix + suffix + ")";
    savingsCurrencyLabel.textContent = "(" + prefix + suffix + ")";
  }

  function createReportHtml(report) {
    const cards = report.comparisons.map(item => {
      const photo = item.image
        ? '<img class="compare-result-person-photo" src="' + escapeHtml(item.image.cardUrl||item.image.thumbnailUrl||item.image.url) + '" alt="' + escapeHtml(item.image.alt || item.name) + '" loading="lazy" decoding="async">'
        : '<span class="compare-result-person-photo compare-result-person-placeholder" aria-hidden="true">' +
          escapeHtml(String(item.name || "R").split(/ +/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase()) + '</span>';
      const rankText = item.rank === null ? copy.unranked : "#" + item.rank;
      const companyText = item.companies && item.companies.length
        ? item.companies.join(", ")
        : item.industry;
      const references = item.references.length
        ? '<div class="compare-result-reference"><strong>' + escapeHtml(copy.referenceEstimateTitle) + '</strong>' +
          item.references.map(reference => '<p><b>' + escapeHtml(reference.amountText) +
            '</b> · ' + escapeHtml(referenceStatus(reference)) + ' · ' +
            escapeHtml(reference.detailsText) + '<br><small>' +
            escapeHtml(reference.scope) + (reference.note ? ' · ' + escapeHtml(reference.note) : '') +
            '</small>' + (reference.sourceUrl ? ' · <a href="' + escapeHtml(reference.sourceUrl) +
              '" rel="noopener noreferrer">' + escapeHtml(reference.publisher) + '</a>' : '') +
            (reference.relatedSources || []).map(source => ' · <a href="' + escapeHtml(source.url) +
              '" rel="noopener noreferrer">' + escapeHtml(source.title) + '</a>').join("") + '</p>').join("") +
          '</div>'
        : '<p class="compare-result-reference">' + escapeHtml(copy.noReference) + '</p>';
      const referenceFinance = item.referenceFinance
        ? '<div class="compare-result-reference-finance"><p><span>' + escapeHtml(copy.referenceProgress) + '</span><strong>' +
          escapeHtml(localeNumber(item.referenceFinance.progressPercent,1)) + '%</strong></p><p><span>' +
          escapeHtml(copy.referenceGap) + '</span><strong>' +
          escapeHtml(formatNetWorth(item.referenceFinance.gap,item.referenceCurrency)) + '</strong></p><p><span>' +
          escapeHtml(copy.referenceSalaryTime) + '</span><strong>' +
          escapeHtml(formatDuration(item.referenceFinance.grossMonthsFromZero)) + '</strong></p><p><span>' +
          escapeHtml(copy.referenceSavingsTime) + '</span><strong>' +
          escapeHtml(formatDuration(item.referenceFinance.savingsMonthsForGap)) + '</strong></p></div>'
        : '<p class="compare-result-unavailable">' + escapeHtml(item.referenceUnavailable) + '</p>';
      const finance = item.finance
        ? '<div class="compare-result-finance">' +
          '<p><span>' + escapeHtml(copy.progress) + '</span><strong>' + escapeHtml(localeNumber(item.finance.progressPercent,1)) + '%</strong></p>' +
          '<p><span>' + escapeHtml(copy.grossTime) + '</span><strong>' + escapeHtml(formatDuration(item.finance.grossMonthsFromZero)) + '</strong></p>' +
          '<p><span>' + escapeHtml(copy.grossGapTime) + '</span><strong>' + escapeHtml(formatDuration(item.finance.grossMonthsForGap)) + '</strong></p>' +
          '<p><span>' + escapeHtml(copy.savingsTime) + '</span><strong>' + escapeHtml(formatDuration(item.finance.savingsMonthsForGap)) + '</strong></p>' +
          '<p><span>' + escapeHtml(copy.savingsRate) + '</span><strong>' + escapeHtml(item.finance.savingsRatePercent===null?copy.notAvailable:localeNumber(item.finance.savingsRatePercent,1)+"%") + '</strong></p>' +
          '<p><span>' + escapeHtml(copy.projectedTimeToTarget) + '</span><strong>' + escapeHtml(item.finance.projection.monthsToTarget===null?copy.notReached:formatDuration(item.finance.projection.monthsToTarget)) + '</strong></p>' +
          '</div>'
        : '<p class="compare-result-unavailable">' + escapeHtml(item.financeUnavailable || copy.notAvailable) + '</p>';
      const sources = item.sources.map(source =>
        '<a href="' + escapeHtml(source.url) + '" rel="noopener noreferrer">' + escapeHtml(source.title) + '</a>'
      ).join(" · ");
      return '<article class="compare-result-card"><div class="compare-result-person">' + photo +
        '<div class="compare-result-identity"><div class="compare-result-name-line"><span class="compare-result-rank">' +
        escapeHtml(rankText) + '</span><h3>' + escapeHtml(item.name) + '</h3></div><p class="compare-result-company">' +
        escapeHtml(companyText || copy.notDisclosed) + '</p><strong class="compare-result-worth">' +
        escapeHtml(item.formatted) + '</strong><small>' + escapeHtml(item.rankScope) + ' · ' +
        escapeHtml(copy.date) + ': ' + escapeHtml(item.date) + '</small></div></div>' +
        '<div class="compare-result-metrics"><p><span>' + escapeHtml(copy.difference) + '</span><strong>' +
        escapeHtml(item.gapText) + '</strong></p><p><span>' + escapeHtml(copy.ratio) + '</span><strong>' +
        escapeHtml(item.ratioText) + '</strong></p></div>' + finance + references + referenceFinance +
        '<p class="compare-result-scope">' + escapeHtml(item.wealthScope) + '</p>' +
        (sources ? '<p class="compare-result-sources">' + sources + '</p>' : '') + '</article>';
    }).join("");

    return '<!doctype html><html lang="' + locale + '"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + escapeHtml(copy.report) + '</title>' +
      '<style>body{font:16px/1.6 Arial,sans-serif;max-width:1180px;margin:32px auto;padding:0 20px;color:#17202b}' +
      'h1,h2,h3{font-family:Georgia,serif;font-weight:500}.meta{color:#65717e;font-size:12px}' +
      '.hero{border-bottom:1px solid #d7dee7;padding-bottom:16px}.compare-charts{display:grid;gap:12px;margin:24px 0}' +
      '.compare-chart-panel h3{margin:0 0 6px}.compare-chart-panel p{color:#65717e;font-size:13px}' +
      '.compare-chart-svg{display:block;width:100%;height:auto;min-width:560px}.compare-chart-label{fill:#263343;font-size:13px}' +
      '.compare-chart-value{fill:#263343;font-size:12px;font-weight:700}.compare-chart-axis{stroke:#aeb8c4;stroke-width:1}' +
      '.compare-chart-bar{fill:#b58b42}.compare-chart-bar.is-you{fill:#5b9273}.chart-scroll{overflow-x:auto}' +
      '.compare-result-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:16px 0 24px}' +
      '.compare-result-card{min-width:0;border:1px solid #d7dee7;border-radius:9px;padding:14px;background:#fff;break-inside:avoid}' +
      '.compare-result-person{display:grid;grid-template-columns:72px minmax(0,1fr);gap:13px;align-items:center}' +
      '.compare-result-person-photo{display:block;width:72px;height:72px;object-fit:cover;border-radius:5px;background:#e9edf2}' +
      '.compare-result-identity{min-width:0}.compare-result-name-line{display:flex;align-items:baseline;gap:8px}' +
      '.compare-result-rank{font:20px Georgia,serif;color:#9b7a3b;flex:0 0 auto}.compare-result-name-line h3{margin:0;font:700 20px/1.2 Georgia,serif;overflow-wrap:anywhere}' +
      '.compare-result-company{margin:4px 0;color:#65717e;font-size:12px;line-height:1.35}.compare-result-worth{display:block;color:#17202b;font:bold 17px Georgia,serif;margin-top:3px}' +
      '.compare-result-identity small{display:block;color:#65717e;font-size:10px;margin-top:4px}.compare-result-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid #e3e7ec}' +
      '.compare-result-metrics p,.compare-result-finance p{margin:0;min-width:0}.compare-result-metrics span,.compare-result-finance span{display:block;color:#65717e;font-size:10px}.compare-result-metrics strong,.compare-result-finance strong{display:block;overflow-wrap:anywhere;font-size:12px}' +
      '.compare-result-finance,.compare-result-reference-finance{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}.compare-result-reference{margin-top:10px;padding-top:8px;border-top:1px solid #e3e7ec;font-size:11px}.compare-result-reference p{margin:6px 0;color:#536171;line-height:1.45}.compare-result-reference small{font-size:10px}.compare-result-unavailable,.compare-result-scope,.compare-result-sources{font-size:10px;color:#65717e;line-height:1.5}.compare-result-scope{margin:10px 0 0}.compare-result-sources a,.compare-result-reference a{color:#6d572f}' +
      '.finance-table-wrap{overflow-x:auto;margin:20px 0}.finance-table{width:100%;min-width:760px;border-collapse:collapse;font-size:11px}' +
      '.finance-input-table{min-width:440px;max-width:680px}.finance-table th,.finance-table td{border:1px solid #d7dee7;padding:8px;text-align:left;vertical-align:top;white-space:nowrap}' +
      '.finance-table thead th{background:#edf0f4}.finance-table tbody th{background:#f7f8fa;font-weight:700;white-space:normal;min-width:210px}' +
      '.compare-pie-panel{display:flex;align-items:center;gap:16px;border:1px solid #d7dee7;border-radius:10px;padding:16px;margin:14px 0;break-inside:avoid}' +
      '.compare-pie-svg{width:180px;height:180px}.compare-pie-current{fill:#b58b42}.compare-pie-gap{fill:#8092a5}.compare-pie-center{fill:#17202b;font-size:13px;text-anchor:middle}' +
      '.compare-pie-legend{display:grid;gap:8px;font-size:12px}.compare-pie-dot{display:inline-block;width:10px;height:10px;border-radius:50%}.compare-pie-dot.current{background:#b58b42}.compare-pie-dot.gap{background:#8092a5}' +
      '.compare-money-stat{display:inline-block;border:1px solid #d7dee7;border-radius:8px;padding:12px;margin:5px;min-width:180px}.compare-money-stat strong{display:block}' +
      '@media(max-width:700px){.compare-result-grid{grid-template-columns:1fr}.compare-result-card{padding:12px}.compare-result-person{grid-template-columns:60px minmax(0,1fr)}.compare-result-person-photo{width:60px;height:60px}.compare-result-name-line h3{font-size:18px}}' +
      'footer{border-top:1px solid #d7dee7;padding-top:14px;color:#65717e;font-size:12px}</style>' +
      '</head><body><section class="hero"><div class="meta">RICHLIST · ' + escapeHtml(copy.created) +
      ': ' + escapeHtml(report.created) + '</div><h1>' + escapeHtml(copy.report) + '</h1><h2>' +
      escapeHtml(copy.ownWorth) + ': ' + escapeHtml(report.ownFormatted) + '</h2><p>' +
      escapeHtml(copy.private) + '</p></section><h2>' + escapeHtml(copy.inputs) + '</h2>' +
      (report.inputTableHtml || "") + '<h2>' + escapeHtml(copy.incomeRateTitle) + '</h2>' +
      (report.earningsRateTableHtml || "") + '<h2>' + escapeHtml(copy.profileResults) + '</h2>' +
      '<div class="compare-result-grid">' + cards + '</div><h2>' + escapeHtml(copy.charts) + '</h2>' +
      '<h2>' + escapeHtml(copy.advancedProjection) + '</h2>' + (report.chartsHtml || "") + '<h2>' + escapeHtml(copy.table) + '</h2>' +
      (report.financeTableHtml || "") + '<p>' + escapeHtml(copy.assumptions) + '</p><p>' + escapeHtml(copy.projectionAssumptions) + '</p><footer>' +
      escapeHtml(copy.disclaimer) + '</footer></body></html>';
  }

  function createSvgBarChart(rows, description) {
    const namespace = "http://www.w3.org/2000/svg";
    const width = 800;
    const rowHeight = 42;
    const top = 24;
    const height = top + rows.length * rowHeight + 18;
    const labelX = 12;
    const barX = 210;
    const maxBarWidth = 390;
    const maximum = Math.max(1e-12, ...rows.map(row => row.value));
    const svg = document.createElementNS(namespace, "svg");
    svg.setAttribute("class", "compare-chart-svg");
    svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", description);
    const title = document.createElementNS(namespace, "title");
    title.textContent = description;
    svg.append(title);
    const axis = document.createElementNS(namespace, "line");
    axis.setAttribute("x1", String(barX));
    axis.setAttribute("x2", String(barX));
    axis.setAttribute("y1", String(top - 8));
    axis.setAttribute("y2", String(height - 8));
    axis.setAttribute("class", "compare-chart-axis");
    svg.append(axis);

    rows.forEach((row, index) => {
      const y = top + index * rowHeight;
      const label = document.createElementNS(namespace, "text");
      label.setAttribute("x", String(labelX));
      label.setAttribute("y", String(y + 15));
      label.setAttribute("class", "compare-chart-label");
      const name = String(row.label || "");
      label.textContent = name.length > 27 ? name.slice(0, 24) + "…" : name;
      svg.append(label);

      const bar = document.createElementNS(namespace, "rect");
      const barWidth = Math.max(2, maxBarWidth * row.value / maximum);
      bar.setAttribute("x", String(barX));
      bar.setAttribute("y", String(y + 2));
      bar.setAttribute("width", String(barWidth));
      bar.setAttribute("height", "18");
      bar.setAttribute("rx", "5");
      bar.setAttribute("class", "compare-chart-bar" + (row.kind === "you" ? " is-you" : ""));
      svg.append(bar);

      const value = document.createElementNS(namespace, "text");
      value.setAttribute("x", String(Math.min(width - 145, barX + barWidth + 9)));
      value.setAttribute("y", String(y + 16));
      value.setAttribute("class", "compare-chart-value");
      value.textContent = row.formatted;
      svg.append(value);
    });
    return svg;
  }

  function createChartPanel(titleText, descriptionText, rows, accessibleDescription) {
    const panel = document.createElement("section");
    panel.className = "compare-chart-panel";
    const title = document.createElement("h3");
    title.textContent = titleText;
    const description = document.createElement("p");
    description.textContent = descriptionText;
    const scroll = document.createElement("div");
    scroll.className = "chart-scroll";
    scroll.append(createSvgBarChart(rows, accessibleDescription));
    panel.append(title, description, scroll);
    return panel;
  }

  function createPieSlicePath(cx, cy, radius, percent) {
    if (percent <= 0) return "";
    if (percent >= 99.999) {
      return "M " + (cx-radius) + " " + cy +
        " a " + radius + " " + radius + " 0 1 0 " + (2*radius) + " 0" +
        " a " + radius + " " + radius + " 0 1 0 " + (-2*radius) + " 0 Z";
    }
    const startAngle = -Math.PI / 2;
    const endAngle = startAngle + (Math.max(0,Math.min(100,percent)) / 100) * Math.PI * 2;
    const x1 = cx + radius * Math.cos(startAngle);
    const y1 = cy + radius * Math.sin(startAngle);
    const x2 = cx + radius * Math.cos(endAngle);
    const y2 = cy + radius * Math.sin(endAngle);
    const largeArc = percent > 50 ? 1 : 0;
    return "M " + cx + " " + cy + " L " + x1 + " " + y1 +
      " A " + radius + " " + radius + " 0 " + largeArc + " 1 " + x2 + " " + y2 + " Z";
  }

  function createPieChart(item, personal, currency) {
    if (!item.finance) return null;
    const target = item.value;
    const currentSlice = Math.min(100, Math.max(0,item.finance.progressPercent));
    const remaining = Math.max(0,target-personal);
    const total = Math.max(target,personal);
    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace,"svg");
    svg.setAttribute("class","compare-pie-svg");
    svg.setAttribute("viewBox","0 0 180 180");
    svg.setAttribute("role","img");
    svg.setAttribute("aria-label",copy.pieTitle+" · "+item.name+" · "+localeNumber(item.finance.progressPercent,1)+"%");
    const gapPath = document.createElementNS(namespace,"path");
    gapPath.setAttribute("d",createPieSlicePath(90,90,70,100-currentSlice));
    gapPath.setAttribute("class","compare-pie-gap");
    svg.append(gapPath);
    const currentPath = document.createElementNS(namespace,"path");
    currentPath.setAttribute("d",createPieSlicePath(90,90,70,currentSlice));
    currentPath.setAttribute("class","compare-pie-current");
    svg.append(currentPath);
    const center = document.createElementNS(namespace,"text");
    center.setAttribute("x","90");
    center.setAttribute("y","95");
    center.setAttribute("class","compare-pie-center");
    center.textContent=localeNumber(item.finance.progressPercent,1)+"%";
    svg.append(center);

    const panel = document.createElement("section");
    panel.className="compare-pie-panel";
    const title = document.createElement("h3");
    title.textContent=copy.pieTitle+" · "+item.name;
    const legend=document.createElement("div");
    legend.className="compare-pie-legend";
    const currentLegend=document.createElement("span");
    currentLegend.innerHTML='<i class="compare-pie-dot current"></i> '+escapeHtml(copy.currentShare)+": "+escapeHtml(formatNetWorth(personal,currency));
    const gapLegend=document.createElement("span");
    gapLegend.innerHTML='<i class="compare-pie-dot gap"></i> '+escapeHtml(copy.gapShare)+": "+escapeHtml(formatNetWorth(remaining,currency));
    const targetLegend=document.createElement("span");
    targetLegend.textContent=copy.targetWorth+": "+formatNetWorth(target,currency);
    const note=document.createElement("p");
    note.className="report-disclaimer";
    note.textContent=item.finance.progressPercent>=100
      ? (locale==="hi"?"आपकी मौजूदा संपत्ति इस प्रकाशित अनुमान के बराबर या उससे अधिक है।":"Your current net worth meets or exceeds this published estimate.")
      : copy.progress+": "+localeNumber(item.finance.progressPercent,1)+"%";
    legend.append(currentLegend,gapLegend,targetLegend,note);
    panel.append(svg,legend);
    return panel;
  }

  function createInputTable(ownWorth, currency, salaryAmount, savingsAmount, savingsRateFormatted, annualReturnPercent, annualInflationPercent) {
    const wrapper=document.createElement("div");
    wrapper.className="finance-table-wrap";
    const table=document.createElement("table");
    table.className="finance-table finance-input-table";
    const thead=document.createElement("thead");
    const header=document.createElement("tr");
    [copy.particular,copy.you].forEach(label=>{
      const th=document.createElement("th");
      th.scope="col";
      th.textContent=label;
      header.append(th);
    });
    thead.append(header);
    const tbody=document.createElement("tbody");
    const rows=[
      [copy.yourWorth,formatNetWorth(ownWorth,currency)],
      [copy.salary,salaryAmount===null?copy.notEntered:formatMonthlyFlow(salaryAmount,currency)],
      [copy.savings,savingsAmount===null?copy.notEntered:formatMonthlyFlow(savingsAmount,currency)],
      [copy.savingsRate,savingsRateFormatted],
      [copy.annualReturn,localeNumber(annualReturnPercent,1)+"%"],
      [copy.annualInflation,localeNumber(annualInflationPercent,1)+"%"]
    ];
    rows.forEach(([label,value])=>{
      const row=document.createElement("tr");
      const heading=document.createElement("th");
      heading.scope="row";
      heading.textContent=label;
      const cell=document.createElement("td");
      cell.textContent=String(value);
      row.append(heading,cell);
      tbody.append(row);
    });
    table.append(thead,tbody);
    wrapper.append(table);
    return wrapper;
  }

  function createIncomeRateTable(salaryAmount,currency) {
    const wrapper=document.createElement("div");
    wrapper.className="finance-table-wrap";
    const table=document.createElement("table");
    table.className="finance-table finance-input-table income-rate-table";
    table.setAttribute("aria-label",copy.incomeRateTitle);
    const thead=document.createElement("thead");
    const header=document.createElement("tr");
    [copy.period,copy.grossIncome].forEach(label=>{
      const th=document.createElement("th");
      th.scope="col";
      th.textContent=label;
      header.append(th);
    });
    thead.append(header);
    const tbody=document.createElement("tbody");
    const rates=salaryAmount===null?null:incomeRateBreakdown(salaryAmount);
    const rows=[
      [copy.perSecond,rates?formatCurrencyAmount(rates.perSecond,currency):copy.notEntered],
      [copy.perMinute,rates?formatCurrencyAmount(rates.perMinute,currency):copy.notEntered],
      [copy.perHour,rates?formatCurrencyAmount(rates.perHour,currency):copy.notEntered],
      [copy.perDay,rates?formatCurrencyAmount(rates.perDay,currency):copy.notEntered],
      [copy.perWeek,rates?formatCurrencyAmount(rates.perWeek,currency):copy.notEntered],
      [copy.perMonth,rates?formatCurrencyAmount(rates.perMonth,currency):copy.notEntered],
      [copy.perYear,rates?formatCurrencyAmount(rates.perYear,currency):copy.notEntered]
    ];
    rows.forEach(([label,value])=>{
      const row=document.createElement("tr");
      const heading=document.createElement("th");
      heading.scope="row";
      heading.textContent=label;
      const cell=document.createElement("td");
      cell.textContent=value;
      row.append(heading,cell);
      tbody.append(row);
    });
    table.append(thead,tbody);
    wrapper.append(table);
    return wrapper;
  }

  function createFinanceTable(comparisons, ownWorth, currency, salaryAmount, savingsAmount, annualReturnPercent, annualInflationPercent, savingsRateFormatted, personalSalaryTime, personalSavingsTime) {
    const wrapper=document.createElement("div");
    wrapper.className="finance-table-wrap";
    const table=document.createElement("table");
    table.className="finance-table";
    table.setAttribute("aria-label",copy.table);
    const headers=[copy.particular,...comparisons.map(item=>item.name)];
    const thead=document.createElement("thead");
    const headRow=document.createElement("tr");
    headers.forEach(label=>{
      const th=document.createElement("th");
      th.scope="col";
      th.textContent=label;
      headRow.append(th);
    });
    thead.append(headRow);
    const tbody=document.createElement("tbody");
    const salaryValue=salaryAmount===null?copy.notEntered:formatMonthlyFlow(salaryAmount,currency);
    const savingsValue=savingsAmount===null?copy.notEntered:formatMonthlyFlow(savingsAmount,currency);
    const rows=[
      {label:copy.targetWorth,values:comparisons.map(item=>item.finance?item.formatted:(item.references.length?copy.referenceNotIndividual:item.formatted))},
      {label:copy.referenceEstimate,values:comparisons.map(item=>item.references.length?item.references.map(reference=>formatAmount(reference.value,reference.currency)+" · "+referenceStatus(reference)).join(" / "):copy.noReference)},
      {label:copy.referenceDetails,values:comparisons.map(item=>item.references.length?item.references.map(formatReferenceDetails).join(" / "):copy.noReference)},
      {label:copy.referenceProgress,values:comparisons.map(item=>item.referenceFinance?localeNumber(item.referenceFinance.progressPercent,1)+"%":item.referenceUnavailable)},
      {label:copy.referenceGap,values:comparisons.map(item=>item.referenceFinance?formatNetWorth(item.referenceFinance.gap,item.referenceCurrency):item.referenceUnavailable)},
      {label:copy.referenceSalaryTime,values:comparisons.map(item=>item.referenceFinance?formatDuration(item.referenceFinance.grossMonthsFromZero):item.referenceUnavailable)},
      {label:copy.referenceSavingsTime,values:comparisons.map(item=>item.referenceFinance?formatDuration(item.referenceFinance.savingsMonthsForGap):item.referenceUnavailable)},
      {label:copy.yourWorth,values:comparisons.map(()=>formatNetWorth(ownWorth,currency))},
      {label:copy.gap,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.gap,currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.percentReached,values:comparisons.map(item=>item.finance?localeNumber(item.finance.progressPercent,1)+"%":(item.financeUnavailable||copy.notAvailable))},
      {label:copy.salary,values:comparisons.map(()=>salaryValue)},
      {label:copy.savings,values:comparisons.map(()=>savingsValue)},
      {label:copy.savingsRate,values:comparisons.map(()=>savingsRateFormatted)},
      {label:copy.personalSalaryTime,values:comparisons.map(()=>personalSalaryTime)},
      {label:copy.personalSavingsTime,values:comparisons.map(()=>personalSavingsTime)},
      {label:copy.annualReturn,values:comparisons.map(()=>localeNumber(annualReturnPercent,1)+"%")},
      {label:copy.annualInflation,values:comparisons.map(()=>localeNumber(annualInflationPercent,1)+"%")},
      {label:copy.earnFull,values:comparisons.map(item=>item.finance?(item.finance.grossMonthsFromZero!==null?formatDuration(item.finance.grossMonthsFromZero):copy.notAvailable):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.earnGap,values:comparisons.map(item=>item.finance?(item.finance.grossMonthsForGap!==null?formatDuration(item.finance.grossMonthsForGap):copy.notAvailable):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.saveEta,values:comparisons.map(item=>item.finance?(item.finance.savingsMonthsForGap!==null?formatDuration(item.finance.savingsMonthsForGap):copy.notAvailable):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.saveOneYear,values:comparisons.map(item=>item.finance?formatMonthlyFlow(baseToMonthlyFlow(item.finance.requiredMonthlySavings.oneYear,currency),currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.saveFiveYears,values:comparisons.map(item=>item.finance?formatMonthlyFlow(baseToMonthlyFlow(item.finance.requiredMonthlySavings.fiveYears,currency),currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.saveTenYears,values:comparisons.map(item=>item.finance?formatMonthlyFlow(baseToMonthlyFlow(item.finance.requiredMonthlySavings.tenYears,currency),currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.projectedNetWorth+" · 1 "+copy.years,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.projection.oneYear.projectedWealth,currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.inflationAdjustedTarget+" · 1 "+copy.years,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.projection.oneYear.inflationAdjustedTarget,currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.compoundSaveOneYear,values:comparisons.map(item=>item.finance?formatMonthlyFlow(baseToMonthlyFlow(item.finance.projection.oneYear.requiredMonthlySavings,currency),currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.projectedNetWorth+" · 5 "+copy.years,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.projection.fiveYears.projectedWealth,currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.inflationAdjustedTarget+" · 5 "+copy.years,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.projection.fiveYears.inflationAdjustedTarget,currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.compoundSaveFiveYears,values:comparisons.map(item=>item.finance?formatMonthlyFlow(baseToMonthlyFlow(item.finance.projection.fiveYears.requiredMonthlySavings,currency),currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.projectedNetWorth+" · 10 "+copy.years,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.projection.tenYears.projectedWealth,currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.inflationAdjustedTarget+" · 10 "+copy.years,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.projection.tenYears.inflationAdjustedTarget,currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.compoundSaveTenYears,values:comparisons.map(item=>item.finance?formatMonthlyFlow(baseToMonthlyFlow(item.finance.projection.tenYears.requiredMonthlySavings,currency),currency):(item.financeUnavailable||copy.notAvailable))},
      {label:copy.projectedTimeToTarget,values:comparisons.map(item=>item.finance?(item.finance.projection.monthsToTarget===null?copy.notReached:formatDuration(item.finance.projection.monthsToTarget)):copy.notAvailable)}
    ];
    rows.forEach(entry=>{
      const row=document.createElement("tr");
      const heading=document.createElement("th");
      heading.scope="row";
      heading.textContent=entry.label;
      row.append(heading);
      entry.values.forEach(value=>{
        const cell=document.createElement("td");
        cell.textContent=String(value);
        row.append(cell);
      });
      tbody.append(row);
    });
    table.append(thead,tbody);
    wrapper.append(table);
    const note=document.createElement("p");
    note.className="finance-table-note";
    note.textContent=copy.assumptions + " " + copy.projectionAssumptions;
    const container=document.createElement("div");
    container.append(wrapper,note);
    return container;
  }

  function createProjectionChart(comparisons) {
    const eligible = comparisons.filter(item => item.finance && item.finance.projection && item.valueCurrency);
    if (!eligible.length) {
      const note = document.createElement("p");
      note.className = "report-disclaimer";
      note.textContent = copy.noProjectionData;
      return note;
    }
    const rows = [];
    eligible.forEach(item => {
      const projection = item.finance.projection.tenYears;
      rows.push({
        label: item.name + " · " + copy.ourProjection,
        value: projection.projectedWealth,
        formatted: formatNetWorth(projection.projectedWealth, item.valueCurrency),
        kind: "you"
      });
      rows.push({
        label: item.name + " · " + copy.targetAfterInflation,
        value: projection.inflationAdjustedTarget,
        formatted: formatNetWorth(projection.inflationAdjustedTarget, item.valueCurrency),
        kind: "profile"
      });
    });
    return createChartPanel(
      copy.projectionChart,
      copy.projectionChartNote,
      rows.sort((a,b)=>b.value-a.value),
      copy.projectionChart
    );
  }

  function buildReportCharts(comparisons, personal, currency) {
    const wrapper = document.createElement("div");
    wrapper.className = "compare-charts";
    comparisons.forEach(item => {
      const pie = createPieChart(item, personal, currency);
      if (pie) wrapper.append(pie);
    });
    const chartable = comparisons.filter(item => item.value !== null && item.value > 0 && item.valueCurrency);
    if (!chartable.length) {
      const note = document.createElement("p");
      note.className = "report-disclaimer";
      note.textContent = copy.noChartData;
      wrapper.append(note);
      return wrapper;
    }

    const groups = new Map();
    chartable.forEach(item => {
      if (!groups.has(item.valueCurrency)) groups.set(item.valueCurrency, []);
      groups.get(item.valueCurrency).push(item);
    });
    if (!groups.has(currency)) groups.set(currency, []);
    [...groups.keys()].sort().forEach(groupCurrency => {
      const rows = groups.get(groupCurrency).map(item => ({
        label: item.name,
        value: item.value,
        formatted: formatAmount(item.value, groupCurrency),
        kind: "profile"
      }));
      if (groupCurrency === currency) {
        rows.push({ label: copy.you, value: personal, formatted: formatNetWorth(personal, currency), kind: "you" });
      }
      rows.sort((a,b)=>b.value-a.value);
      const currencyName = groupCurrency === "INR" ? "INR · ₹ crore" : "USD · $ billion";
      wrapper.append(createChartPanel(
        copy.wealthChart + " · " + currencyName,
        copy.wealthChartNote,
        rows,
        copy.wealthChart + " · " + currencyName
      ));
    });

    const sameCurrency = comparisons.filter(item => item.sameCurrency && item.ratio !== null);
    if (sameCurrency.length) {
      const rows = sameCurrency.map(item => ({
        label: item.name,
        value: item.ratio,
        formatted: item.ratio.toLocaleString(locale === "hi" ? "hi-IN" : "en-IN", { maximumFractionDigits: 2 }) + "×",
        kind: "profile"
      })).sort((a,b)=>b.value-a.value);
      wrapper.append(createChartPanel(copy.ratioChart, copy.ratioChartNote, rows, copy.ratioChart));
    } else {
      const note = document.createElement("p");
      note.className = "report-disclaimer";
      note.textContent = locale === "hi"
        ? "चुने गए प्रोफ़ाइल में आपकी मुद्रा में कोई तुलनीय व्यक्तिगत अनुमान उपलब्ध नहीं है; इसलिए अनुपात चार्ट नहीं बनाया गया।"
        : "No selected profile has a comparable individual estimate in your chosen currency, so a direct ratio chart is not shown.";
      wrapper.append(note);
    }
    wrapper.append(createProjectionChart(comparisons));
    return wrapper;
  }

  function buildReport(event) {
    event.preventDefault();
    const personalAmount = numberValue(amountInput.value);
    const salaryRaw = salaryInput.value.trim();
    const savingsRaw = savingsInput.value.trim();
    const annualReturnRaw = annualReturnInput.value.trim();
    const annualInflationRaw = annualInflationInput.value.trim();
    const salaryAmount = salaryRaw === "" ? null : numberValue(salaryRaw);
    const savingsAmount = savingsRaw === "" ? null : numberValue(savingsRaw);
    const annualReturnPercent = annualReturnRaw === "" ? 0 : Number(annualReturnRaw);
    const annualInflationPercent = annualInflationRaw === "" ? 0 : Number(annualInflationRaw);
    const currency = currencyInput.value;
    const personal = userNetWorthToBase(personalAmount,currency,unitInput.value);
    const monthlySalary = salaryAmount === null ? null : monthlyFlowToBase(salaryAmount,currency);
    const monthlySavings = savingsAmount === null ? null : monthlyFlowToBase(savingsAmount,currency);
    if (personal === null || personal <= 0) {
      status.textContent = copy.enterWorth;
      return;
    }
    if (
      (salaryRaw !== "" && (salaryAmount === null || monthlySalary === null)) ||
      (savingsRaw !== "" && (savingsAmount === null || monthlySavings === null))
    ) {
      status.textContent = locale==="hi"
        ? "मासिक सैलरी और बचत में शून्य या उससे अधिक राशि दर्ज करें, या खाली छोड़ें।"
        : "Enter non-negative monthly salary and savings amounts, or leave either field blank.";
      return;
    }
    if (
      !Number.isFinite(annualReturnPercent) || annualReturnPercent <= -100 || annualReturnPercent > 100 ||
      !Number.isFinite(annualInflationPercent) || annualInflationPercent < 0 || annualInflationPercent > 50
    ) {
      status.textContent = copy.rateValidation;
      return;
    }

    const selectedSlugs = Array.from(profilesInput.selectedOptions).map(option => option.value);
    if (selectedSlugs.length < 1 || selectedSlugs.length > 4) {
      status.textContent = copy.selectOne;
      return;
    }

    const selectedScope = scopeInput.value;
    const selected = selectedSlugs.map(slug => profiles.find(profile => profile.slug === slug));
    if (selected.some(profile => !profile)) {
      status.textContent = copy.loadError;
      return;
    }

    const comparisons = selected.map(profile => {
      const metrics = comparisonMetrics(profile, personal, currency, selectedScope);
      const worth = metrics.worth;
      const rank = metrics.rank;
      const name = locale === "hi" ? (profile.name_hi || profile.name) : profile.name;
      const references = publishedReferenceEstimates(profile).map(reference => ({
        ...reference,
        sourceUrl: safeHttpsUrl(reference.sourceUrl),
        amountText: formatAmount(reference.value,reference.currency),
        dateText: referenceDateLabel(reference),
        detailsText: formatReferenceDetails(reference)
      }));
      const primaryReference = references[0] || null;
      const formatted = worth
        ? formatNetWorth(worth.value,worth.currency)
        : (primaryReference ? primaryReference.amountText :
          (profile.compare_eligible === false || profile.profile_type === "family_wealth_group" ? copy.notIndividual : copy.notPublished));
      const timeline = worth && worth.currency === currency
        ? financialTimeline({
            target:worth.value,
            current:personal,
            monthlySalary,
            monthlySavings
          })
        : null;
      const projection = worth && worth.currency === currency
        ? advancedProjection({
            target:worth.value,
            current:personal,
            monthlySavings,
            annualReturnPercent,
            annualInflationPercent
          })
        : null;
      const finance = timeline && projection ? { ...timeline, projection } : null;
      const gapText = metrics.difference === null
        ? (worth ? copy.differentCurrency : copy.notAvailable)
        : (metrics.difference >= 0 ? "+" : "−") + formatNetWorth(Math.abs(metrics.difference),currency);
      const ratioText = metrics.ratio === null
        ? (worth ? copy.differentCurrency : copy.notAvailable)
        : metrics.ratio.toLocaleString(locale === "hi" ? "hi-IN" : "en-IN", { maximumFractionDigits: 2 }) + "×";
      const savingsRateText = finance && finance.savingsRatePercent !== null
        ? localeNumber(finance.savingsRatePercent,1)+"%"
        : copy.notAvailable;
      const financeUnavailable = worth
        ? copy.differentCurrency
        : (profile.compare_eligible === false || profile.profile_type === "family_wealth_group" ? copy.notIndividual : copy.notPublished);
      const individualReference = references.find(reference => reference.individual);
      const sameCurrencyReference = individualReference && individualReference.currency === currency
        ? individualReference
        : null;
      const referenceFinance = sameCurrencyReference
        ? financialTimeline({
            target:sameCurrencyReference.value,
            current:personal,
            monthlySalary,
            monthlySavings
          })
        : null;
      const referenceUnavailable = !references.length
        ? copy.noReference
        : (individualReference && !sameCurrencyReference
          ? copy.referenceCurrencyMismatch
          : copy.referenceNotIndividual);
      return {
        slug: profile.slug,
        name,
        image: profile.image && safeHttpsUrl(profile.image.url) ? {
          url: safeHttpsUrl(profile.image.url),
          thumbnailUrl: safeHttpsUrl(profile.image.thumbnail_url),
          cardUrl: safeHttpsUrl(profile.image.card_url),
          alt: profile.image.alt || name,
          credit: profile.image.credit || "",
          license: profile.image.license || "",
          licenseUrl: safeHttpsUrl(profile.image.license_url),
          sourceUrl: safeHttpsUrl(profile.image.source_url),
          transformationNote: profile.image.transformation_note || ""
        } : null,
        value: worth ? worth.value : null,
        valueCurrency: worth ? worth.currency : null,
        sameCurrency: metrics.sameCurrency,
        ratio: metrics.ratio,
        formatted,
        gapText,
        ratioText,
        rank: rank ? rank.value : null,
        rankScope: rank ? rank.label : copy.unranked,
        date: profile.as_of_date || copy.notDisclosed,
        wealthScope: profile.wealth_scope || copy.notDisclosed,
        industry: profile.industry || copy.notDisclosed,
        companies: Array.isArray(profile.companies)
          ? profile.companies.filter(company => typeof company === "string" && company.trim()).slice(0, 3)
          : [],
        finance,
        financeUnavailable,
        references,
        referenceFinance,
        referenceCurrency: sameCurrencyReference ? sameCurrencyReference.currency : null,
        referenceUnavailable,
        sources: (Array.isArray(profile.sources) ? profile.sources : [])
          .map(source => ({ title: source.title || source.publisher || "Source", url: safeHttpsUrl(source.url) }))
          .filter(source => source.url)
          .slice(0, 4)
      };
    });

    const chartContainer = buildReportCharts(comparisons, personal, currency);
    const savingsRate = monthlySalary !== null && monthlySalary > 0 && monthlySavings !== null
      ? monthlySavings/monthlySalary*100
      : null;
    const savingsRateFormatted = savingsRate === null ? copy.notAvailable : localeNumber(savingsRate,1)+"%";
    const personalTimeline = financialTimeline({
      target:personal,
      current:0,
      monthlySalary,
      monthlySavings
    });
    const personalSalaryTime = personalTimeline && personalTimeline.grossMonthsFromZero !== null
      ? formatDuration(personalTimeline.grossMonthsFromZero)
      : copy.notAvailable;
    const personalSavingsTime = personalTimeline && personalTimeline.savingsMonthsForGap !== null
      ? formatDuration(personalTimeline.savingsMonthsForGap)
      : copy.notAvailable;
    const incomeRateTable = createIncomeRateTable(salaryAmount,currency);
    const financeTable = createFinanceTable(
      comparisons,personal,currency,salaryAmount,savingsAmount,
      annualReturnPercent,annualInflationPercent,savingsRateFormatted,
      personalSalaryTime,personalSavingsTime
    );
    const inputTable = createInputTable(personal,currency,salaryAmount,savingsAmount,savingsRateFormatted,annualReturnPercent,annualInflationPercent);
    latestReport = {
      created: new Date().toLocaleString(locale === "hi" ? "hi-IN" : "en-IN"),
      ownFormatted: formatNetWorth(personal,currency),
      salaryFormatted:salaryAmount===null?copy.notEntered:formatMonthlyFlow(salaryAmount,currency),
      savingsFormatted:savingsAmount===null?copy.notEntered:formatMonthlyFlow(savingsAmount,currency),
      savingsRateFormatted,
      annualReturnPercent,
      annualInflationPercent,
      comparisons,
      inputTableHtml: inputTable.outerHTML,
      earningsRateTableHtml: incomeRateTable.outerHTML,
      chartsHtml: chartContainer.outerHTML,
      financeTableHtml: financeTable.outerHTML
    };

    output.replaceChildren();
    const heading = document.createElement("div");
    heading.className = "eyebrow";
    heading.textContent = copy.report;
    output.append(heading);

    const summary = document.createElement("p");
    summary.textContent = copy.ownWorth + ": " + latestReport.ownFormatted;
    output.append(summary);

    const inputsHeading=document.createElement("h2");
    inputsHeading.textContent=copy.inputs;
    output.append(inputsHeading,inputTable);

    const incomeRateHeading=document.createElement("h2");
    incomeRateHeading.textContent=copy.incomeRateTitle;
    output.append(incomeRateHeading,incomeRateTable);

    const profilesHeading=document.createElement("h2");
    profilesHeading.textContent=copy.profileResults;
    output.append(profilesHeading);

    const cards = document.createElement("div");
    cards.className = "compare-result-grid";
    comparisons.forEach(item => {
      const card = document.createElement("article");
      card.className = "compare-result-card";

      const identity = document.createElement("div");
      identity.className = "compare-result-person";
      if (item.image && safeHttpsUrl(item.image.url)) {
        const portrait = document.createElement("img");
        portrait.className = "compare-result-person-photo";
        portrait.src = item.image.cardUrl || item.image.thumbnailUrl || item.image.url;
        portrait.alt = item.image.alt || item.name + " portrait";
        portrait.loading = "lazy";
        portrait.decoding = "async";
        portrait.referrerPolicy = "no-referrer";
        portrait.title = [item.image.credit,item.image.license,item.image.transformationNote].filter(Boolean).join(" · ");
        if (item.image.licenseUrl) portrait.dataset.licenseUrl = item.image.licenseUrl;
        if (item.image.sourceUrl) portrait.dataset.sourceUrl = item.image.sourceUrl;
        identity.append(portrait);
      } else {
        const fallback = document.createElement("span");
        fallback.className = "compare-result-person-photo compare-result-person-placeholder";
        fallback.textContent = String(item.name || "R").split(/ +/).slice(0,2).map(part => part[0] || "").join("").toUpperCase();
        fallback.setAttribute("role","img");
        fallback.setAttribute("aria-label",item.name+" — portrait not yet available from a verified reusable source");
        identity.append(fallback);
      }

      const identityText = document.createElement("div");
      identityText.className = "compare-result-identity";
      const nameLine = document.createElement("div");
      nameLine.className = "compare-result-name-line";
      const rank = document.createElement("span");
      rank.className = "compare-result-rank";
      rank.textContent = item.rank === null ? "—" : "#" + item.rank;
      const name = document.createElement("h3");
      name.textContent = item.name;
      nameLine.append(rank,name);

      const company = document.createElement("p");
      company.className = "compare-result-company";
      company.textContent = item.companies.length ? item.companies.join(", ") : item.industry;

      const worth = document.createElement("strong");
      worth.className = "compare-result-worth";
      worth.textContent = item.formatted;

      const referenceTag=document.createElement("small");
      referenceTag.className="compare-result-reference-tag";
      referenceTag.textContent=item.finance?item.wealthScope:(item.references.length?copy.referenceEstimateTitle:copy.notPublished);

      const detail = document.createElement("small");
      detail.textContent = item.rankScope + " · " + copy.date + ": " + item.date;
      identityText.append(nameLine,company,worth,referenceTag,detail);
      identity.append(identityText);

      const metrics = document.createElement("div");
      metrics.className = "compare-result-metrics";
      [[copy.difference,item.gapText],[copy.ratio,item.ratioText]].forEach(([label,value])=>{
        const metric = document.createElement("div");
        metric.className = "compare-result-metric";
        const title = document.createElement("small");
        title.textContent = label;
        const content = document.createElement("strong");
        content.textContent = value;
        metric.append(title,content);
        metrics.append(metric);
      });

      const financeSummary=document.createElement("div");
      financeSummary.className="compare-result-finance";
      if(item.finance){
        [
          [copy.progress,localeNumber(item.finance.progressPercent,1)+"%"],
          [copy.grossTime,item.finance.grossMonthsFromZero===null?copy.notAvailable:formatDuration(item.finance.grossMonthsFromZero)],
          [copy.grossGapTime,item.finance.grossMonthsForGap===null?copy.notAvailable:formatDuration(item.finance.grossMonthsForGap)],
          [copy.savingsTime,item.finance.savingsMonthsForGap===null?copy.notAvailable:formatDuration(item.finance.savingsMonthsForGap)],
          [copy.savingsRate,item.finance.savingsRatePercent===null?copy.notAvailable:localeNumber(item.finance.savingsRatePercent,1)+"%"],
          [copy.projectedTimeToTarget,item.finance.projection.monthsToTarget===null?copy.notReached:formatDuration(item.finance.projection.monthsToTarget)]
        ].forEach(([label,value])=>{
          const metric=document.createElement("p");
          const title=document.createElement("span");
          title.textContent=label;
          const content=document.createElement("strong");
          content.textContent=value;
          metric.append(title,content);
          financeSummary.append(metric);
        });
      } else {
        const unavailable=document.createElement("p");
        unavailable.className="compare-result-unavailable";
        unavailable.textContent=item.financeUnavailable;
        financeSummary.append(unavailable);
      }

      const scope = document.createElement("p");
      scope.className = "compare-result-scope";
      scope.textContent = item.wealthScope;

      const sourceList = document.createElement("p");
      sourceList.className = "compare-result-sources";
      sourceList.append(document.createTextNode(locale === "hi" ? "स्रोत: " : "Sources: "));
      if (!item.sources.length) sourceList.append(document.createTextNode(copy.notDisclosed));
      item.sources.forEach((source, index) => {
        if (index) sourceList.append(document.createTextNode(" · "));
        const link = document.createElement("a");
        link.href = source.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer nofollow";
        link.textContent = source.title;
        sourceList.append(link);
      });

      const referencesBox=document.createElement("div");
      referencesBox.className="compare-result-reference";
      const referencesTitle=document.createElement("strong");
      referencesTitle.textContent=copy.referenceEstimateTitle;
      referencesBox.append(referencesTitle);
      if(item.references.length){
        item.references.forEach(reference=>{
          const paragraph=document.createElement("p");
          const amount=document.createElement("b");
          amount.textContent=reference.amountText;
          const label=document.createTextNode(" · "+referenceStatus(reference)+" · "+reference.detailsText);
          paragraph.append(amount,label);
          const details=document.createElement("small");
          details.textContent=reference.scope+(reference.note?" · "+reference.note:"");
          paragraph.append(document.createTextNode(" "),details);
          if(reference.sourceUrl){
            const link=document.createElement("a");
            link.href=reference.sourceUrl;
            link.target="_blank";
            link.rel="noopener noreferrer nofollow";
            link.textContent=" · "+reference.publisher;
            paragraph.append(link);
          }
          (reference.relatedSources || []).forEach(source=>{
            const link=document.createElement("a");
            link.href=source.url;
            link.target="_blank";
            link.rel="noopener noreferrer nofollow";
            link.textContent=" · "+source.title;
            paragraph.append(link);
          });
          referencesBox.append(paragraph);
        });
      } else {
        const unavailable=document.createElement("p");
        unavailable.textContent=copy.noReference;
        referencesBox.append(unavailable);
      }
      const referenceSummary=document.createElement("div");
      referenceSummary.className="compare-result-reference-finance";
      if(item.referenceFinance){
        [
          [copy.referenceProgress,localeNumber(item.referenceFinance.progressPercent,1)+"%"],
          [copy.referenceGap,formatNetWorth(item.referenceFinance.gap,item.referenceCurrency)],
          [copy.referenceSalaryTime,formatDuration(item.referenceFinance.grossMonthsFromZero)],
          [copy.referenceSavingsTime,formatDuration(item.referenceFinance.savingsMonthsForGap)]
        ].forEach(([label,value])=>{
          const metric=document.createElement("p");
          const title=document.createElement("span");
          title.textContent=label;
          const content=document.createElement("strong");
          content.textContent=value;
          metric.append(title,content);
          referenceSummary.append(metric);
        });
      } else {
        const unavailable=document.createElement("p");
        unavailable.className="compare-result-unavailable";
        unavailable.textContent=item.referenceUnavailable;
        referenceSummary.append(unavailable);
      }

      card.append(identity,metrics,financeSummary,referencesBox,referenceSummary,scope,sourceList);
      cards.append(card);
    });
    output.append(cards);

    const chartHeading = document.createElement("h2");
    chartHeading.textContent = copy.charts;
    const projectionHeading = document.createElement("h2");
    projectionHeading.textContent = copy.advancedProjection;
    output.append(chartHeading, projectionHeading, chartContainer);

    const tableHeading=document.createElement("h2");
    tableHeading.textContent=copy.table;
    output.append(tableHeading,financeTable);

    const notice = document.createElement("p");
    notice.className = "report-disclaimer";
    notice.textContent = copy.private + " " + copy.assumptions + " " + copy.projectionAssumptions + " " + copy.disclaimer;
    output.append(notice);
    output.classList.remove("hidden");
    status.textContent = copy.generated;
    downloadButton.disabled = false;
    printButton.disabled = false;
    if (typeof output.scrollIntoView === "function") {
      output.scrollIntoView({ behavior: "smooth", block: "start" });
    }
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
      configureCurrencyUnits();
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

  function refreshOptions() {
    renderOptions();
    latestReport = null;
    output.classList.add("hidden");
    downloadButton.disabled = true;
    printButton.disabled = true;
  }

  configureCurrencyUnits();
  currencyInput.addEventListener("change", () => {
    configureCurrencyUnits();
    salaryInput.value = "";
    savingsInput.value = "";
    refreshOptions();
    status.textContent = copy.currencyReset;
  });
  [scopeInput, genderInput, searchInput].forEach(control => {
    control.addEventListener(control.tagName === "INPUT" ? "input" : "change", refreshOptions);
  });
  profilesInput.addEventListener("change", () => {
    latestReport = null;
    output.classList.add("hidden");
    downloadButton.disabled = true;
    printButton.disabled = true;
  });
  [amountInput,unitInput,salaryInput,savingsInput,annualReturnInput,annualInflationInput].forEach(control=>{
    control.addEventListener(control.tagName==="INPUT"?"input":"change",()=>{
      latestReport=null;
      output.classList.add("hidden");
      downloadButton.disabled=true;
      printButton.disabled=true;
    });
  });
  form.addEventListener("submit", buildReport);
  downloadButton.addEventListener("click", downloadReport);
  printButton.addEventListener("click", () => {
    if (latestReport) window.print();
  });
  init();
})();
