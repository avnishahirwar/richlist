import { numberValue, filterProfiles, rankInfo, wealthValue, isIndividuallyComparable, comparisonMetrics, publishedReferenceEstimates } from "/assets/compare-core.js?v=fca1738287ac9bb3";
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
  const fdInterestInput = $("fd-interest-rate");
  const salaryCurrencyLabel = $("monthly-salary-currency");
  const savingsCurrencyLabel = $("monthly-savings-currency");
  const scopeInput = $("comparison-scope");
  const genderInput = $("comparison-gender");
  const searchInput = $("comparison-search");
  const profilesInput = $("comparison-profiles");
  const output = $("comparison-output");
  const status = $("comparison-status");
  const imageButton = $("download-report-image");
  const shareButton = $("share-report");
  const printButton = $("print-report-pdf");
  const reportToolbar = document.querySelector(".report-toolbar");
  let profiles = [];
  let latestReport = null;
  let latestReportImageBlob = null;
  let latestReportImagePromise = null;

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
    image:"रिपोर्ट इमेज सेव करें",
    share:"शेयर करें",
    shareCopied:"रिपोर्ट का लिंक कॉपी हो गया।",
    shareLinkFallback:"इस डिवाइस पर image sharing उपलब्ध नहीं है; वेबसाइट का लिंक साझा किया गया।",
    shareUnavailable:"इस डिवाइस पर शेयरिंग उपलब्ध नहीं है। रिपोर्ट इमेज सेव करके साझा करें।",
    shared:"रिपोर्ट शेयर करने के लिए तैयार है।",
    shareCancelled:"शेयर रद्द किया गया।",
    shareError:"रिपोर्ट शेयर नहीं हो सकी। इमेज सेव करके साझा करें।",
    imageError:"रिपोर्ट इमेज तैयार नहीं हो सकी। फिर प्रयास करें।",
    imageTooLong:"रिपोर्ट बहुत लंबी है। इमेज बनाने के लिए कम प्रोफ़ाइल चुनें।",
    noComparableProfiles:"चुनी गई प्रोफ़ाइलों में कोई स्रोत-आधारित संपत्ति अनुमान नहीं मिला। कृपया अन्य प्रोफ़ाइल चुनें।",
    omittedProfiles:count=>count+" अधूरी प्रोफ़ाइलों को रिपोर्ट से हटाया गया क्योंकि उनका तुलनीय प्रकाशित संपत्ति डेटा उपलब्ध नहीं था।",
    shareText:"RICHLIST पर मेरी net worth, कमाई का समय और FD बनाम SIP अनुमान देखें।",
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
    annualReturn:"मान्य सालाना SIP रिटर्न",
    fdInterest:"उदाहरण FD / RD सालाना ब्याज दर",
    fdProjectedOneYear:"FD / RD-जैसा अनुमानित मूल्य · 1 वर्ष",
    fdProjectedFiveYears:"FD / RD-जैसा अनुमानित मूल्य · 5 वर्ष",
    fdProjectedTenYears:"10 वर्ष बाद FD / RD-जैसा अनुमानित मूल्य",
    sipProjectedOneYear:"SIP का अनुमानित मूल्य · 1 वर्ष",
    sipProjectedFiveYears:"SIP का अनुमानित मूल्य · 5 वर्ष",
    sipProjectedTenYears:"10 वर्ष बाद SIP का अनुमानित मूल्य",
    fdTargetTime:"FD / RD-जैसे अनुमान के अनुसार लक्ष्य तक समय",
    sipTargetTime:"SIP अनुमान के अनुसार लक्ष्य तक समय",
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
    projectionAssumptions:"Compound प्रोजेक्शन में पूरी मौजूदा संपत्ति पर समान सालाना SIP रिटर्न, मासिक निवेश महीने के अंत में और लक्ष्य पर समान सालाना महँगाई मानी गई है। टैक्स, शुल्क, निकासी, आय/बचत में बढ़ोतरी और रिटर्न के उतार-चढ़ाव शामिल नहीं हैं।",
    fdProjectionAssumptions:"FD / RD-जैसे उदाहरण में पूरी शुरुआती संपत्ति को एकमुश्त निवेश और हर महीने की बचत को महीने के अंत में recurring deposit माना गया है। वास्तविक FD/RD दर, अवधि, compounding, टैक्स, TDS और बैंक की शर्तें अलग हो सकती हैं; यह बैंक ऑफर नहीं है।",
    sipProjectionAssumptions:"SIP उदाहरण में शुरुआती संपत्ति को शुरुआती निवेश और मासिक बचत को महीने के अंत में SIP माना गया है। 12% केवल editable अनुमान है; mutual fund returns market-linked हैं और guaranteed नहीं हैं।",
    rateValidation:"FD / RD ब्याज 0%–20%, SIP रिटर्न -99.9%–100% और महँगाई 0%–50% के बीच दर्ज करें।",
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
    image:"Save report as image",
    share:"Share",
    shareCopied:"Report link copied.",
    shareLinkFallback:"Image sharing is unavailable on this device; the website link was shared instead.",
    shareUnavailable:"Sharing is unavailable on this device. Save the report image and share it manually.",
    shared:"The report is ready to share.",
    shareCancelled:"Sharing was cancelled.",
    shareError:"The report could not be shared. Save the image and share it instead.",
    imageError:"The report image could not be created. Please try again.",
    imageTooLong:"The report is too long to render as one image. Select fewer profiles and try again.",
    noComparableProfiles:"The selected profiles have no source-backed wealth estimate to compare. Please choose other profiles.",
    omittedProfiles:count=>count+" incomplete profile(s) were omitted because no comparable published wealth data was available.",
    shareText:"View my net-worth comparison, earnings timeline and FD vs SIP scenarios on RICHLIST.",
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
    annualReturn:"Assumed annual SIP return",
    fdInterest:"Illustrative annual FD / RD interest",
    fdProjectedOneYear:"FD / RD-style estimated value · 1 year",
    fdProjectedFiveYears:"FD / RD-style estimated value · 5 years",
    fdProjectedTenYears:"10-year FD / RD-style estimated value",
    sipProjectedOneYear:"SIP projected value · 1 year",
    sipProjectedFiveYears:"SIP projected value · 5 years",
    sipProjectedTenYears:"10-year SIP projected value",
    fdTargetTime:"Time to target under FD / RD-style assumptions",
    sipTargetTime:"Time to target under SIP assumptions",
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
    projectionAssumptions:"The compound projection assumes the entire starting net worth is invested, monthly savings are invested at each month-end, and the target grows at the assumed annual inflation rate. Taxes, fees, withdrawals, rising income/savings and return volatility are excluded.",
    fdProjectionAssumptions:"The FD / RD-style illustration treats the starting net worth as a lump-sum deposit and each monthly saving as a recurring-deposit-like contribution at month-end. Actual FD/RD rates, tenure, compounding, tax, TDS and bank terms vary; this is not a bank offer.",
    sipProjectionAssumptions:"The SIP illustration treats starting net worth as an initial investment and monthly savings as month-end SIP contributions. 12% is an editable illustration only; mutual-fund returns are market-linked and not guaranteed.",
    rateValidation:"Enter FD / RD interest from 0% to 20%, SIP return from -99.9% to 100%, and inflation from 0% to 50%.",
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
    }).filter(profile => isIndividuallyComparable(profile) || publishedReferenceEstimates(profile).length > 0);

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

  function waitForNextPaint() {
    return new Promise(resolve => window.requestAnimationFrame(() =>
      window.requestAnimationFrame(resolve)
    ));
  }
  function readBlobAsDataUrl(blob) {
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(String(reader.result||""));
      reader.onerror=()=>reject(reader.error||new Error("Could not read image data."));
      reader.readAsDataURL(blob);
    });
  }
  async function inlineReportImages(root) {
    for(const image of Array.from(root.querySelectorAll("img"))){
      const source=image.currentSrc||image.src;
      if(!source)continue;
      try{
        const response=await fetch(source,{mode:"cors",credentials:"omit",cache:"force-cache"});
        if(!response.ok)throw new Error("Portrait request failed.");
        image.src=await readBlobAsDataUrl(await response.blob());
        image.removeAttribute("srcset");
      }catch{
        const fallback=document.createElement("span");
        fallback.className="compare-result-person-photo compare-result-person-placeholder";
        fallback.textContent=String(image.alt||"R").split(/ +/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase();
        fallback.setAttribute("role","img");fallback.setAttribute("aria-label",image.alt||"Portrait unavailable");
        image.replaceWith(fallback);
      }
    }
  }
  function copyComputedStyles(source,target) {
    const computed=window.getComputedStyle(source);
    const declarations=[];
    for(let index=0;index<computed.length;index++){
      const property=computed[index],value=computed.getPropertyValue(property);
      if(value)declarations.push(property+":"+value);
    }
    target.setAttribute("style",declarations.join(";"));
    const sourceChildren=Array.from(source.children),targetChildren=Array.from(target.children);
    sourceChildren.forEach((child,index)=>{if(targetChildren[index])copyComputedStyles(child,targetChildren[index]);});
  }
  async function createReportImageBlob() {
    if(!latestReport||output.classList.contains("hidden"))return null;
    const mount=document.createElement("div");
    mount.setAttribute("aria-hidden","true");
    mount.style.cssText="position:fixed;left:-20000px;top:0;width:1200px;z-index:-1;pointer-events:none;";
    const stage=document.createElement("section");
    stage.className="compare-report-image-stage";
    stage.style.cssText=[
      "display:block","position:relative","box-sizing:border-box","width:1200px","max-width:none",
      "margin:0","padding:48px","overflow:visible","background:#0b1320","color:#f2eee5",
      "font-family:Arial,Helvetica,sans-serif","line-height:1.55","border:1px solid #2a394d","border-radius:18px"
    ].join(";");
    const brand=document.createElement("header");
    brand.style.cssText="display:block;margin:0 0 28px;padding:0 0 22px;border-bottom:1px solid #455267;";
    const brandName=document.createElement("div");
    brandName.textContent="RICHLIST  ·  PERSONAL WEALTH INTELLIGENCE";
    brandName.style.cssText="color:#d8b66d;font-size:13px;font-weight:700;letter-spacing:2px;";
    const title=document.createElement("h1");title.textContent=copy.report;
    title.style.cssText="margin:12px 0 4px;color:#f5ead1;font:36px/1.15 Georgia,serif;font-weight:600;";
    const generated=document.createElement("p");generated.textContent=copy.created+": "+latestReport.created;
    generated.style.cssText="margin:0;color:#aeb8c7;font-size:13px;";
    const ownWorth=document.createElement("p");ownWorth.textContent=copy.ownWorth+": "+latestReport.ownFormatted;
    ownWorth.style.cssText="margin:14px 0 0;color:#fff;font-size:20px;font-weight:700;";
    brand.append(brandName,title,generated,ownWorth);
    const clone=output.cloneNode(true);clone.classList.remove("hidden");
    clone.style.cssText+=";display:block!important;width:100%!important;max-width:none!important;margin:0!important;padding:0!important;background:transparent!important;border:0!important;box-shadow:none!important;";
    const cardGrid=clone.querySelector(".compare-result-grid");
    if(cardGrid)cardGrid.style.cssText+=";display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:16px!important;";
    clone.querySelectorAll(".finance-table-wrap,.chart-scroll").forEach(element=>{element.style.cssText+=";overflow:visible!important;width:100%!important;max-width:none!important;";});
    clone.querySelectorAll(".finance-table").forEach(table=>{table.style.cssText+=";width:100%!important;min-width:0!important;table-layout:auto!important;";});
    const footer=document.createElement("footer");footer.textContent="RICHLIST  ·  "+copy.disclaimer;
    footer.style.cssText="margin:30px 0 0;padding:18px 0 0;border-top:1px solid #455267;color:#aeb8c7;font-size:12px;line-height:1.6;";
    stage.append(brand,clone,footer);mount.append(stage);document.body.append(mount);
    try{
      await inlineReportImages(stage);
      if(document.fonts&&document.fonts.ready)await document.fonts.ready;
      await waitForNextPaint();
      const width=Math.ceil(Math.max(stage.scrollWidth,stage.getBoundingClientRect().width));
      const height=Math.ceil(Math.max(stage.scrollHeight,stage.getBoundingClientRect().height));
      if(!width||!height)throw new Error("The report image has no visible content.");
      if(height>14000)throw new Error("report-too-long");
      const stageClone=stage.cloneNode(true);copyComputedStyles(stage,stageClone);
      const htmlNamespace="http://www.w3.org/1999/xhtml",svgNamespace="http://www.w3.org/2000/svg";
      const svg=document.createElementNS(svgNamespace,"svg");
      svg.setAttribute("xmlns",svgNamespace);svg.setAttribute("width",String(width));
      svg.setAttribute("height",String(height));svg.setAttribute("viewBox","0 0 "+width+" "+height);
      const foreignObject=document.createElementNS(svgNamespace,"foreignObject");
      foreignObject.setAttribute("x","0");foreignObject.setAttribute("y","0");
      foreignObject.setAttribute("width",String(width));foreignObject.setAttribute("height",String(height));
      const htmlRoot=document.createElementNS(htmlNamespace,"div");htmlRoot.setAttribute("xmlns",htmlNamespace);
      htmlRoot.append(stageClone);foreignObject.append(htmlRoot);svg.append(foreignObject);
      const svgBlob=new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml;charset=utf-8"});
      const svgUrl=URL.createObjectURL(svgBlob);
      try{
        const image=new Image();image.decoding="async";
        await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error("The browser could not render the report image."));image.src=svgUrl;});
        const scale=Math.min(2,Math.max(1,Math.sqrt(24000000/(width*height))));
        const canvas=document.createElement("canvas");canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
        const context=canvas.getContext("2d");if(!context)throw new Error("Canvas is unavailable.");
        context.fillStyle="#0b1320";context.fillRect(0,0,canvas.width,canvas.height);
        context.drawImage(image,0,0,canvas.width,canvas.height);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
        if(!blob)throw new Error("PNG encoding failed.");
        return blob;
      }finally{URL.revokeObjectURL(svgUrl);}
    }finally{mount.remove();}
  }
  function reportImageFilename(){return "richlist-comparison-report-"+new Date().toISOString().slice(0,10)+".png";}
  function downloadBlob(blob){
    const url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download=reportImageFilename();document.body.append(link);link.click();link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  async function prepareReportImage(reportSnapshot){
    latestReportImageBlob=null;
    const pending=createReportImageBlob();
    latestReportImagePromise=pending;
    try{
      const blob=await pending;
      if(latestReport!==reportSnapshot)return null;
      if(!blob||blob.type!=="image/png")throw new Error("empty-report");
      latestReportImageBlob=blob;
      imageButton.disabled=false;
      shareButton.disabled=false;
      status.textContent=copy.generated;
      return blob;
    }catch(error){
      if(latestReport===reportSnapshot){
        imageButton.disabled=true;
        shareButton.disabled=false;
        status.textContent=error&&error.message==="report-too-long"?copy.imageTooLong:copy.generated+" "+copy.imageError;
      }
      return null;
    }finally{
      if(latestReportImagePromise===pending)latestReportImagePromise=null;
    }
  }
  async function downloadReportImage(){
    if(!latestReport)return;
    const reportSnapshot=latestReport;
    imageButton.disabled=true;status.textContent=copy.loading;
    try{
      const blob=latestReportImageBlob||await latestReportImagePromise||await createReportImageBlob();
      if(!blob)throw new Error("empty-report");
      latestReportImageBlob=blob;downloadBlob(blob);status.textContent=copy.generated;
    }catch(error){status.textContent=error&&error.message==="report-too-long"?copy.imageTooLong:copy.imageError;}
    finally{if(latestReport===reportSnapshot)imageButton.disabled=false;}
  }
  async function shareReport(){
    if(!latestReport)return;
    const reportSnapshot=latestReport;
    shareButton.disabled=true;status.textContent=copy.loading;
    const filename=reportImageFilename();
    const shareUrl=window.location.origin+window.location.pathname;
    try{
      const blob=latestReportImageBlob;
      const file=blob&&typeof File==="function"?new File([blob],filename,{type:"image/png"}):null;
      const canShareFile=Boolean(file&&typeof navigator.canShare==="function"&&navigator.canShare({files:[file]}));
      if(canShareFile&&typeof navigator.share==="function"){
        const sharePromise=navigator.share({title:copy.report,text:copy.shareText,files:[file]});
        await sharePromise;status.textContent=copy.shared;
      }else if(typeof navigator.share==="function"){
        const sharePromise=navigator.share({title:copy.report,text:copy.shareText,url:shareUrl});
        await sharePromise;status.textContent=copy.shareLinkFallback;
      }else if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function"){
        const copyPromise=navigator.clipboard.writeText(shareUrl);
        await copyPromise;
        if(blob)downloadBlob(blob);
        status.textContent=blob?copy.shareCopied+" "+copy.shareUnavailable:copy.shareCopied;
      }else{
        if(blob)downloadBlob(blob);
        status.textContent=copy.shareUnavailable;
      }
    }catch(error){
      if(error&&error.name==="AbortError")status.textContent=copy.shareCancelled;
      else if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function"){
        try{
          const copyPromise=navigator.clipboard.writeText(shareUrl);await copyPromise;
          if(latestReportImageBlob)downloadBlob(latestReportImageBlob);
          status.textContent=copy.shareCopied+" "+copy.shareUnavailable;
        }catch{status.textContent=copy.shareError;}
      }else{
        if(latestReportImageBlob)downloadBlob(latestReportImageBlob);
        status.textContent=copy.shareError;
      }
    }finally{if(latestReport===reportSnapshot)shareButton.disabled=false;}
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

  function createInputTable(ownWorth,currency,salaryAmount,savingsAmount,savingsRate,annualReturnPercent,annualInflationPercent,fdInterestPercent) {
    const wrapper=document.createElement("div");wrapper.className="finance-table-wrap";
    const table=document.createElement("table");table.className="finance-table finance-input-table";
    const thead=document.createElement("thead"),header=document.createElement("tr");
    [copy.particular,copy.you].forEach(label=>{const th=document.createElement("th");th.scope="col";th.textContent=label;header.append(th);});
    thead.append(header);const tbody=document.createElement("tbody");
    [
      [copy.yourWorth,formatNetWorth(ownWorth,currency)],
      [copy.salary,salaryAmount===null?null:formatMonthlyFlow(salaryAmount,currency)],
      [copy.savings,savingsAmount===null?null:formatMonthlyFlow(savingsAmount,currency)],
      [copy.savingsRate,savingsRate===null?null:localeNumber(savingsRate,1)+"%"],
      [copy.annualReturn,localeNumber(annualReturnPercent,1)+"%"],
      [copy.fdInterest,localeNumber(fdInterestPercent,1)+"%"],
      [copy.annualInflation,localeNumber(annualInflationPercent,1)+"%"]
    ].filter(([,value])=>value!==null&&value!==undefined&&String(value).trim()!=="").forEach(([label,value])=>{
      const row=document.createElement("tr"),heading=document.createElement("th"),cell=document.createElement("td");
      heading.scope="row";heading.textContent=label;cell.textContent=String(value);row.append(heading,cell);tbody.append(row);
    });
    table.append(thead,tbody);wrapper.append(table);return wrapper;
  }

  function createIncomeRateTable(salaryAmount,currency) {
    if(salaryAmount===null)return null;
    const rates=incomeRateBreakdown(salaryAmount);if(!rates)return null;
    const wrapper=document.createElement("div");wrapper.className="finance-table-wrap";
    const table=document.createElement("table");table.className="finance-table finance-input-table income-rate-table";
    table.setAttribute("aria-label",copy.incomeRateTitle);
    const thead=document.createElement("thead"),header=document.createElement("tr");
    [copy.period,copy.grossIncome].forEach(label=>{const th=document.createElement("th");th.scope="col";th.textContent=label;header.append(th);});
    thead.append(header);const tbody=document.createElement("tbody");
    [[copy.perSecond,rates.perSecond],[copy.perMinute,rates.perMinute],[copy.perHour,rates.perHour],[copy.perDay,rates.perDay],[copy.perWeek,rates.perWeek],[copy.perMonth,rates.perMonth],[copy.perYear,rates.perYear]].forEach(([label,value])=>{
      if(!Number.isFinite(value))return;
      const row=document.createElement("tr"),heading=document.createElement("th"),cell=document.createElement("td");
      heading.scope="row";heading.textContent=label;cell.textContent=formatCurrencyAmount(value,currency);row.append(heading,cell);tbody.append(row);
    });
    if(!tbody.children.length)return null;
    table.append(thead,tbody);wrapper.append(table);return wrapper;
  }

  function createFinanceTable(comparisons,ownWorth,currency,salaryAmount,savingsAmount,annualReturnPercent,annualInflationPercent,savingsRate,personalSalaryTime,personalSavingsTime,fdInterestPercent) {
    const wrapper=document.createElement("div");wrapper.className="finance-table-wrap";
    const table=document.createElement("table");table.className="finance-table";table.setAttribute("aria-label",copy.table);
    const headers=[copy.particular,...comparisons.map(item=>item.name)];
    const thead=document.createElement("thead"),headRow=document.createElement("tr");
    headers.forEach(label=>{const th=document.createElement("th");th.scope="col";th.textContent=label;headRow.append(th);});
    thead.append(headRow);
    const rows=[
      {label:copy.targetWorth,values:comparisons.map(item=>item.finance?item.formatted:null)},
      {label:copy.referenceEstimate,values:comparisons.map(item=>item.references.length?item.references.map(reference=>formatAmount(reference.value,reference.currency)+" · "+referenceStatus(reference)).join(" / "):null)},
      {label:copy.referenceDetails,values:comparisons.map(item=>item.references.length?item.references.map(formatReferenceDetails).join(" / "):null)},
      {label:copy.referenceProgress,values:comparisons.map(item=>item.referenceFinance?localeNumber(item.referenceFinance.progressPercent,1)+"%":null)},
      {label:copy.referenceGap,values:comparisons.map(item=>item.referenceFinance?formatNetWorth(item.referenceFinance.gap,item.referenceCurrency):null)},
      {label:copy.referenceSalaryTime,values:comparisons.map(item=>item.referenceFinance&&item.referenceFinance.grossMonthsFromZero!==null?formatDuration(item.referenceFinance.grossMonthsFromZero):null)},
      {label:copy.referenceSavingsTime,values:comparisons.map(item=>item.referenceFinance&&item.referenceFinance.savingsMonthsForGap!==null?formatDuration(item.referenceFinance.savingsMonthsForGap):null)},
      {label:copy.yourWorth,values:comparisons.map(()=>formatNetWorth(ownWorth,currency))},
      {label:copy.gap,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.gap,currency):null)},
      {label:copy.percentReached,values:comparisons.map(item=>item.finance?localeNumber(item.finance.progressPercent,1)+"%":null)},
      {label:copy.salary,values:comparisons.map(()=>salaryAmount===null?null:formatMonthlyFlow(salaryAmount,currency))},
      {label:copy.savings,values:comparisons.map(()=>savingsAmount===null?null:formatMonthlyFlow(savingsAmount,currency))},
      {label:copy.savingsRate,values:comparisons.map(()=>savingsRate===null?null:localeNumber(savingsRate,1)+"%")},
      {label:copy.personalSalaryTime,values:comparisons.map(()=>personalSalaryTime)},
      {label:copy.personalSavingsTime,values:comparisons.map(()=>personalSavingsTime)},
      {label:copy.annualReturn,values:comparisons.map(()=>localeNumber(annualReturnPercent,1)+"%")},
      {label:copy.fdInterest,values:comparisons.map(()=>localeNumber(fdInterestPercent,1)+"%")},
      {label:copy.annualInflation,values:comparisons.map(()=>localeNumber(annualInflationPercent,1)+"%")},
      {label:copy.earnFull,values:comparisons.map(item=>item.finance&&item.finance.grossMonthsFromZero!==null?formatDuration(item.finance.grossMonthsFromZero):null)},
      {label:copy.earnGap,values:comparisons.map(item=>item.finance&&item.finance.grossMonthsForGap!==null?formatDuration(item.finance.grossMonthsForGap):null)},
      {label:copy.saveEta,values:comparisons.map(item=>item.finance&&item.finance.savingsMonthsForGap!==null?formatDuration(item.finance.savingsMonthsForGap):null)},
      {label:copy.saveOneYear,values:comparisons.map(item=>item.finance?formatMonthlyFlow(baseToMonthlyFlow(item.finance.requiredMonthlySavings.oneYear,currency),currency):null)},
      {label:copy.saveFiveYears,values:comparisons.map(item=>item.finance?formatMonthlyFlow(baseToMonthlyFlow(item.finance.requiredMonthlySavings.fiveYears,currency),currency):null)},
      {label:copy.saveTenYears,values:comparisons.map(item=>item.finance?formatMonthlyFlow(baseToMonthlyFlow(item.finance.requiredMonthlySavings.tenYears,currency),currency):null)},
      {label:copy.fdProjectedOneYear,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.fdProjection.oneYear.projectedWealth,item.valueCurrency):null)},
      {label:copy.sipProjectedOneYear,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.projection.oneYear.projectedWealth,item.valueCurrency):null)},
      {label:copy.inflationAdjustedTarget+" · 1 "+copy.years,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.projection.oneYear.inflationAdjustedTarget,item.valueCurrency):null)},
      {label:copy.compoundSaveOneYear,values:comparisons.map(item=>item.finance?formatMonthlyFlow(baseToMonthlyFlow(item.finance.projection.oneYear.requiredMonthlySavings,currency),currency):null)},
      {label:copy.fdProjectedFiveYears,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.fdProjection.fiveYears.projectedWealth,item.valueCurrency):null)},
      {label:copy.sipProjectedFiveYears,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.projection.fiveYears.projectedWealth,item.valueCurrency):null)},
      {label:copy.inflationAdjustedTarget+" · 5 "+copy.years,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.projection.fiveYears.inflationAdjustedTarget,item.valueCurrency):null)},
      {label:copy.compoundSaveFiveYears,values:comparisons.map(item=>item.finance?formatMonthlyFlow(baseToMonthlyFlow(item.finance.projection.fiveYears.requiredMonthlySavings,currency),currency):null)},
      {label:copy.fdProjectedTenYears,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.fdProjection.tenYears.projectedWealth,item.valueCurrency):null)},
      {label:copy.sipProjectedTenYears,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.projection.tenYears.projectedWealth,item.valueCurrency):null)},
      {label:copy.inflationAdjustedTarget+" · 10 "+copy.years,values:comparisons.map(item=>item.finance?formatNetWorth(item.finance.projection.tenYears.inflationAdjustedTarget,item.valueCurrency):null)},
      {label:copy.compoundSaveTenYears,values:comparisons.map(item=>item.finance?formatMonthlyFlow(baseToMonthlyFlow(item.finance.projection.tenYears.requiredMonthlySavings,currency),currency):null)},
      {label:copy.fdTargetTime,values:comparisons.map(item=>item.finance?(item.finance.fdProjection.monthsToTarget===null?copy.notReached:formatDuration(item.finance.fdProjection.monthsToTarget)):null)},
      {label:copy.sipTargetTime,values:comparisons.map(item=>item.finance?(item.finance.projection.monthsToTarget===null?copy.notReached:formatDuration(item.finance.projection.monthsToTarget)):null)}
    ].map(entry=>({...entry,values:entry.values.map(value=>value===null||value===undefined||value===""?null:String(value))}))
     .filter(entry=>entry.values.some(value=>value!==null&&value.trim()!==""));
    const tbody=document.createElement("tbody");
    rows.forEach(entry=>{
      const row=document.createElement("tr"),heading=document.createElement("th");
      heading.scope="row";heading.textContent=entry.label;row.append(heading);
      entry.values.forEach(value=>{const cell=document.createElement("td");cell.textContent=value||"";row.append(cell);});
      tbody.append(row);
    });
    if(!tbody.children.length)return null;
    table.append(thead,tbody);wrapper.append(table);
    const note=document.createElement("p");note.className="finance-table-note";
    note.textContent=copy.assumptions+" "+copy.projectionAssumptions+" "+copy.fdProjectionAssumptions+" "+copy.sipProjectionAssumptions;
    const container=document.createElement("div");container.append(wrapper,note);return container;
  }

  function createProjectionChart(comparisons) {
    const eligible=comparisons.filter(item=>item.finance&&item.finance.projection&&item.valueCurrency);
    if(!eligible.length)return null;
    const rows=[];
    eligible.forEach(item=>{
      const fdProjection=item.finance.fdProjection.tenYears;
      const sipProjection=item.finance.projection.tenYears;
      rows.push({label:item.name+" · "+copy.fdProjectedTenYears,value:fdProjection.projectedWealth,formatted:formatNetWorth(fdProjection.projectedWealth,item.valueCurrency),kind:"profile"});
      rows.push({label:item.name+" · "+copy.sipProjectedTenYears,value:sipProjection.projectedWealth,formatted:formatNetWorth(sipProjection.projectedWealth,item.valueCurrency),kind:"you"});
      rows.push({label:item.name+" · "+copy.targetAfterInflation,value:sipProjection.inflationAdjustedTarget,formatted:formatNetWorth(sipProjection.inflationAdjustedTarget,item.valueCurrency),kind:"profile"});
    });
    return createChartPanel(copy.projectionChart,copy.projectionChartNote,rows.sort((a,b)=>b.value-a.value),copy.projectionChart);
  }

  function buildReportCharts(comparisons,personal,currency) {
    const panels=[];
    comparisons.forEach(item=>{const pie=createPieChart(item,personal,currency);if(pie)panels.push(pie);});
    const chartable=comparisons.filter(item=>Number.isFinite(item.value)&&item.value>0&&item.valueCurrency);
    const groups=new Map();
    chartable.forEach(item=>{if(!groups.has(item.valueCurrency))groups.set(item.valueCurrency,[]);groups.get(item.valueCurrency).push(item);});
    [...groups.keys()].sort().forEach(groupCurrency=>{
      const rows=groups.get(groupCurrency).map(item=>({label:item.name,value:item.value,formatted:formatAmount(item.value,groupCurrency),kind:"profile"}));
      if(groupCurrency===currency)rows.push({label:copy.you,value:personal,formatted:formatNetWorth(personal,currency),kind:"you"});
      panels.push(createChartPanel(copy.wealthChart+" · "+(groupCurrency==="INR"?"INR · ₹ crore":"USD · $ billion"),copy.wealthChartNote,rows.sort((a,b)=>b.value-a.value),copy.wealthChart));
    });
    const sameCurrency=comparisons.filter(item=>item.sameCurrency&&item.ratio!==null);
    if(sameCurrency.length){
      const rows=sameCurrency.map(item=>({label:item.name,value:item.ratio,formatted:item.ratio.toLocaleString(locale==="hi"?"hi-IN":"en-IN",{maximumFractionDigits:2})+"×",kind:"profile"})).sort((a,b)=>b.value-a.value);
      panels.push(createChartPanel(copy.ratioChart,copy.ratioChartNote,rows,copy.ratioChart));
    }
    const projection=createProjectionChart(comparisons);if(projection)panels.push(projection);
    if(!panels.length)return null;
    const wrapper=document.createElement("div");wrapper.className="compare-charts";wrapper.append(...panels);return wrapper;
  }

  function buildReport(event) {
    event.preventDefault();
    const personalAmount = numberValue(amountInput.value);
    const salaryRaw = salaryInput.value.trim();
    const savingsRaw = savingsInput.value.trim();
    const annualReturnRaw = annualReturnInput.value.trim();
    const fdInterestRaw = fdInterestInput.value.trim();
    const annualInflationRaw = annualInflationInput.value.trim();
    const salaryAmount = salaryRaw === "" ? null : numberValue(salaryRaw);
    const savingsAmount = savingsRaw === "" ? null : numberValue(savingsRaw);
    const annualReturnPercent = annualReturnRaw === "" ? 12 : Number(annualReturnRaw);
    const fdInterestPercent = fdInterestRaw === "" ? 7 : Number(fdInterestRaw);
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
      !Number.isFinite(fdInterestPercent) || fdInterestPercent < 0 || fdInterestPercent > 20 ||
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

    const allComparisons = selected.map(profile => {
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
        : (primaryReference ? primaryReference.amountText : null);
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
      const fdProjection = worth && worth.currency === currency
        ? advancedProjection({
            target:worth.value,
            current:personal,
            monthlySavings,
            annualReturnPercent:fdInterestPercent,
            annualInflationPercent
          })
        : null;
      const finance = timeline && projection && fdProjection ? { ...timeline, projection, fdProjection } : null;
      const gapText = metrics.difference === null
        ? null
        : (metrics.difference >= 0 ? "+" : "−") + formatNetWorth(Math.abs(metrics.difference),currency);
      const ratioText = metrics.ratio === null
        ? null
        : metrics.ratio.toLocaleString(locale === "hi" ? "hi-IN" : "en-IN", { maximumFractionDigits: 2 }) + "×";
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
        rankScope: rank ? rank.label : null,
        date: profile.as_of_date || null,
        wealthScope: profile.wealth_scope || null,
        industry: profile.industry || copy.notDisclosed,
        companies: Array.isArray(profile.companies)
          ? profile.companies.filter(company => typeof company === "string" && company.trim()).slice(0, 3)
          : [],
        finance,
        references,
        referenceFinance,
        referenceCurrency: sameCurrencyReference ? sameCurrencyReference.currency : null,
        sources: (Array.isArray(profile.sources) ? profile.sources : [])
          .map(source => ({ title: source.title || source.publisher || "Source", url: safeHttpsUrl(source.url) }))
          .filter(source => source.url)
          .slice(0, 4)
      };
    });
    const comparisons = allComparisons.filter(item => item.value !== null || item.references.length > 0);
    const omittedProfiles = allComparisons.length - comparisons.length;
    if (!comparisons.length) {
      status.textContent = copy.noComparableProfiles;
      return;
    }

    const chartContainer = buildReportCharts(comparisons, personal, currency);
    const savingsRate = monthlySalary !== null && monthlySalary > 0 && monthlySavings !== null
      ? monthlySavings/monthlySalary*100
      : null;
    const personalTimeline = financialTimeline({
      target:personal,
      current:0,
      monthlySalary,
      monthlySavings
    });
    const personalSalaryTime = personalTimeline && personalTimeline.grossMonthsFromZero !== null
      ? formatDuration(personalTimeline.grossMonthsFromZero)
      : null;
    const personalSavingsTime = personalTimeline && personalTimeline.savingsMonthsForGap !== null
      ? formatDuration(personalTimeline.savingsMonthsForGap)
      : null;
    const incomeRateTable = createIncomeRateTable(salaryAmount,currency);
    const financeTable = createFinanceTable(
      comparisons,personal,currency,salaryAmount,savingsAmount,
      annualReturnPercent,annualInflationPercent,savingsRate,
      personalSalaryTime,personalSavingsTime,fdInterestPercent
    );
    const inputTable = createInputTable(personal,currency,salaryAmount,savingsAmount,savingsRate,annualReturnPercent,annualInflationPercent,fdInterestPercent);
    latestReport = {
      created: new Date().toLocaleString(locale === "hi" ? "hi-IN" : "en-IN"),
      ownFormatted: formatNetWorth(personal,currency),
      annualReturnPercent,
      fdInterestPercent,
      annualInflationPercent,
      comparisons,
      omittedProfiles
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

    if(incomeRateTable){
      const incomeRateHeading=document.createElement("h2");incomeRateHeading.textContent=copy.incomeRateTitle;
      output.append(incomeRateHeading,incomeRateTable);
    }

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
        portrait.src=item.image.thumbnailUrl||item.image.url;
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
      if(item.rank!==null){
        const rank=document.createElement("span");rank.className="compare-result-rank";
        rank.textContent="#"+item.rank;nameLine.append(rank);
      }
      const name=document.createElement("h3");name.textContent=item.name;nameLine.append(name);

      identityText.append(nameLine);
      const companyText=item.companies.length?item.companies.join(", "):item.industry;
      if(companyText){const company=document.createElement("p");company.className="compare-result-company";company.textContent=companyText;identityText.append(company);}
      const worth=document.createElement("strong");worth.className="compare-result-worth";worth.textContent=item.formatted;identityText.append(worth);
      if(!item.finance&&item.references.length){const referenceTag=document.createElement("small");referenceTag.className="compare-result-reference-tag";referenceTag.textContent=copy.referenceEstimateTitle;identityText.append(referenceTag);}
      else if(item.wealthScope){const scopeTag=document.createElement("small");scopeTag.className="compare-result-reference-tag";scopeTag.textContent=item.wealthScope;identityText.append(scopeTag);}
      const detailParts=[];
      if(item.rankScope&&item.rank!==null)detailParts.push(item.rankScope+" #"+item.rank);
      if(item.date)detailParts.push(copy.date+": "+item.date);
      if(detailParts.length){const detail=document.createElement("small");detail.textContent=detailParts.join(" · ");identityText.append(detail);}
      identity.append(identityText);

      const metricItems=[];
      if(item.gapText)metricItems.push([copy.difference,item.gapText]);
      if(item.ratioText)metricItems.push([copy.ratio,item.ratioText]);
      let metrics=null;
      if(metricItems.length){
        metrics=document.createElement("div");metrics.className="compare-result-metrics";
        metricItems.forEach(([label,value])=>{
          const metric=document.createElement("div");metric.className="compare-result-metric";
          const title=document.createElement("small");title.textContent=label;
          const content=document.createElement("strong");content.textContent=value;
          metric.append(title,content);metrics.append(metric);
        });
      }

      let financeSummary=null;
      if(item.finance){
        const availableMetrics=[
          [copy.progress,Number.isFinite(item.finance.progressPercent)?localeNumber(item.finance.progressPercent,1)+"%":null],
          [copy.grossTime,item.finance.grossMonthsFromZero!==null?formatDuration(item.finance.grossMonthsFromZero):null],
          [copy.grossGapTime,item.finance.grossMonthsForGap!==null?formatDuration(item.finance.grossMonthsForGap):null],
          [copy.savingsTime,item.finance.savingsMonthsForGap!==null?formatDuration(item.finance.savingsMonthsForGap):null],
          [copy.savingsRate,item.finance.savingsRatePercent!==null?localeNumber(item.finance.savingsRatePercent,1)+"%":null],
          [copy.fdTargetTime,item.finance.fdProjection.monthsToTarget===null?copy.notReached:formatDuration(item.finance.fdProjection.monthsToTarget)],
          [copy.sipTargetTime,item.finance.projection.monthsToTarget===null?copy.notReached:formatDuration(item.finance.projection.monthsToTarget)],
          [copy.fdProjectedTenYears,formatNetWorth(item.finance.fdProjection.tenYears.projectedWealth,item.valueCurrency)],
          [copy.sipProjectedTenYears,formatNetWorth(item.finance.projection.tenYears.projectedWealth,item.valueCurrency)]
        ].filter(([,value])=>value!==null&&value!==undefined&&value!=="");
        if(availableMetrics.length){
          financeSummary=document.createElement("div");financeSummary.className="compare-result-finance";
          availableMetrics.forEach(([label,value])=>{
            const metric=document.createElement("p"),title=document.createElement("span"),content=document.createElement("strong");
            title.textContent=label;content.textContent=value;metric.append(title,content);financeSummary.append(metric);
          });
        }
      }

      let scope=null;
      if(item.wealthScope){scope=document.createElement("p");scope.className="compare-result-scope";scope.textContent=item.wealthScope;}
      let sourceList=null;
      if(item.sources.length){
        sourceList=document.createElement("p");sourceList.className="compare-result-sources";
        sourceList.append(document.createTextNode(locale==="hi"?"स्रोत: ":"Sources: "));
        item.sources.forEach((source,index)=>{
          if(index)sourceList.append(document.createTextNode(" · "));
          const link=document.createElement("a");link.href=source.url;link.target="_blank";
          link.rel="noopener noreferrer nofollow";link.textContent=source.title;sourceList.append(link);
        });
      }
      let referencesBox=null;
      if(item.references.length){
        referencesBox=document.createElement("div");referencesBox.className="compare-result-reference";
        const referencesTitle=document.createElement("strong");referencesTitle.textContent=copy.referenceEstimateTitle;referencesBox.append(referencesTitle);
        item.references.forEach(reference=>{
          const paragraph=document.createElement("p");
          const amount=document.createElement("b");amount.textContent=reference.amountText;
          const label=document.createTextNode(" · "+referenceStatus(reference)+" · "+reference.detailsText);
          paragraph.append(amount,label);
          const details=document.createElement("small");details.textContent=reference.scope+(reference.note?" · "+reference.note:"");
          paragraph.append(document.createTextNode(" "),details);
          if(reference.sourceUrl){
            const link=document.createElement("a");link.href=reference.sourceUrl;link.target="_blank";
            link.rel="noopener noreferrer nofollow";link.textContent=" · "+reference.publisher;paragraph.append(link);
          }
          (reference.relatedSources||[]).forEach(source=>{
            const link=document.createElement("a");link.href=source.url;link.target="_blank";
            link.rel="noopener noreferrer nofollow";link.textContent=" · "+source.title;paragraph.append(link);
          });
          referencesBox.append(paragraph);
        });
      }
      let referenceSummary=null;
      if(item.referenceFinance){
        referenceSummary=document.createElement("div");referenceSummary.className="compare-result-reference-finance";
        [
          [copy.referenceProgress,localeNumber(item.referenceFinance.progressPercent,1)+"%"],
          [copy.referenceGap,formatNetWorth(item.referenceFinance.gap,item.referenceCurrency)],
          [copy.referenceSalaryTime,item.referenceFinance.grossMonthsFromZero!==null?formatDuration(item.referenceFinance.grossMonthsFromZero):null],
          [copy.referenceSavingsTime,item.referenceFinance.savingsMonthsForGap!==null?formatDuration(item.referenceFinance.savingsMonthsForGap):null]
        ].filter(([,value])=>value!==null).forEach(([label,value])=>{
          const metric=document.createElement("p"),title=document.createElement("span"),content=document.createElement("strong");
          title.textContent=label;content.textContent=value;metric.append(title,content);referenceSummary.append(metric);
        });
        if(!referenceSummary.children.length)referenceSummary=null;
      }
      [identity,metrics,financeSummary,referencesBox,referenceSummary,scope,sourceList].filter(Boolean).forEach(element=>card.append(element));
      cards.append(card);
    });
    output.append(cards);
    if(omittedProfiles>0){
      const omittedNote=document.createElement("p");omittedNote.className="report-disclaimer";
      omittedNote.textContent=copy.omittedProfiles(omittedProfiles);output.append(omittedNote);
    }
    if(chartContainer){
      const chartHeading=document.createElement("h2");chartHeading.textContent=copy.charts;
      output.append(chartHeading,chartContainer);
    }
    if(financeTable){
      const tableHeading=document.createElement("h2");tableHeading.textContent=copy.table;
      output.append(tableHeading,financeTable);
    }

    const notice = document.createElement("p");
    notice.className = "report-disclaimer";
    notice.textContent = copy.private + " " + copy.assumptions + " " + copy.projectionAssumptions + " " + copy.fdProjectionAssumptions + " " + copy.sipProjectionAssumptions + " " + copy.disclaimer;
    output.append(notice);
    output.classList.remove("hidden");
    if(reportToolbar)reportToolbar.hidden=false;
    imageButton.disabled=true;
    shareButton.disabled=true;
    printButton.disabled=false;
    status.textContent=copy.loading;
    const reportSnapshot=latestReport;
    prepareReportImage(reportSnapshot);
    if (typeof output.scrollIntoView === "function") {
      output.scrollIntoView({ behavior: "smooth", block: "start" });
    }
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

  function resetReport(){
    latestReport=null;
    latestReportImageBlob=null;
    latestReportImagePromise=null;
    output.classList.add("hidden");
    imageButton.disabled=true;
    shareButton.disabled=true;
    printButton.disabled=true;
    if(reportToolbar)reportToolbar.hidden=true;
  }
  function refreshOptions() {
    renderOptions();
    resetReport();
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
  profilesInput.addEventListener("change", resetReport);
  [amountInput,unitInput,salaryInput,savingsInput,annualReturnInput,fdInterestInput,annualInflationInput].forEach(control=>{
    control.addEventListener(control.tagName==="INPUT"?"input":"change",resetReport);
  });
  form.addEventListener("submit", buildReport);
  imageButton.addEventListener("click",downloadReportImage);
  shareButton.addEventListener("click",shareReport);
  printButton.addEventListener("click", () => {
    if (latestReport) window.print();
  });
  init();
})();
