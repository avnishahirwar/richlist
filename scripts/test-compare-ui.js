import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  numberValue,
  filterProfiles,
  wealthValue,
  rankInfo,
  isIndividuallyComparable,
  comparisonMetrics,
  publishedReferenceEstimates
} from "../assets/compare-core.js";
import {
  userNetWorthToBase,
  monthlyFlowToBase,
  baseToMonthlyFlow,
  financialTimeline,
  advancedProjection,
  durationBreakdown,
  incomeRateBreakdown
} from "../assets/compare-finance.js";

assert.equal(numberValue("1,234.5"), 1234.5);
assert.equal(numberValue("0"), 0);
assert.equal(numberValue("-1"), null);
assert.equal(numberValue("not a number"), null);

assert.equal(userNetWorthToBase(100, "INR", "lakh"), 1);
assert.equal(userNetWorthToBase(2.5, "INR", "crore"), 2.5);
assert.equal(userNetWorthToBase(250, "USD", "million"), 0.25);
assert.equal(userNetWorthToBase(0.5, "USD", "billion"), 0.5);
assert.equal(userNetWorthToBase(10, "INR", "million"), null);
assert.equal(monthlyFlowToBase(10000000, "INR"), 1);
assert.equal(monthlyFlowToBase(1000000000, "USD"), 1);
assert.equal(baseToMonthlyFlow(0.01, "INR"), 100000);
const timeline = financialTimeline({target:100,current:25,monthlySalary:5,monthlySavings:2});
assert.equal(timeline.gap,75);
assert.equal(timeline.progressPercent,25);
assert.equal(timeline.savingsRatePercent,40);
assert.equal(timeline.grossMonthsFromZero,20);
assert.equal(timeline.grossMonthsForGap,15);
assert.equal(timeline.savingsMonthsForGap,37.5);
assert.equal(timeline.requiredMonthlySavings.oneYear,6.25);
assert.equal(timeline.requiredMonthlySavings.fiveYears,1.25);
assert.equal(timeline.requiredMonthlySavings.tenYears,0.625);
const personalTimeline = financialTimeline({target:2,current:0,monthlySalary:0.2,monthlySavings:0.1});
assert.equal(personalTimeline.grossMonthsFromZero,10);
assert.equal(personalTimeline.savingsMonthsForGap,20);
const salaryOnlyTimeline = financialTimeline({target:100,current:25,monthlySalary:5,monthlySavings:null});
assert.equal(salaryOnlyTimeline.grossMonthsForGap,15);
assert.equal(salaryOnlyTimeline.savingsMonthsForGap,null);
assert.equal(salaryOnlyTimeline.savingsRatePercent,null);
const savingsOnlyTimeline = financialTimeline({target:100,current:25,monthlySalary:null,monthlySavings:2});
assert.equal(savingsOnlyTimeline.grossMonthsFromZero,null);
assert.equal(savingsOnlyTimeline.savingsMonthsForGap,37.5);
assert.equal(savingsOnlyTimeline.savingsRatePercent,null);
const noMonthlyInputsTimeline = financialTimeline({target:100,current:25,monthlySalary:null,monthlySavings:null});
assert.equal(noMonthlyInputsTimeline.gap,75);
assert.equal(noMonthlyInputsTimeline.requiredMonthlySavings.oneYear,6.25);
assert.equal(noMonthlyInputsTimeline.savingsMonthsForGap,null);
const oneYearDuration = durationBreakdown(12);
assert.ok(Math.abs(oneYearDuration.days - 365.2425) < 1e-9);
assert.ok(Math.abs(oneYearDuration.weeks - 365.2425 / 7) < 1e-9);
assert.ok(Math.abs(oneYearDuration.hours - 365.2425 * 24) < 1e-9);
assert.equal(oneYearDuration.months,12);
assert.equal(oneYearDuration.years,1);
assert.ok(oneYearDuration.seconds > oneYearDuration.minutes);
assert.ok(oneYearDuration.minutes > oneYearDuration.hours);

const salaryRates = incomeRateBreakdown(20000);
assert.equal(salaryRates.perMonth,20000);
assert.equal(salaryRates.perYear,240000);
assert.ok(Math.abs(salaryRates.perDay - 20000 / (365.2425 / 12)) < 1e-9);
assert.ok(Math.abs(salaryRates.perHour - salaryRates.perDay / 24) < 1e-9);
assert.ok(Math.abs(salaryRates.perMinute - salaryRates.perHour / 60) < 1e-9);
assert.ok(Math.abs(salaryRates.perSecond - salaryRates.perMinute / 60) < 1e-12);
assert.ok(Math.abs(salaryRates.perWeek - salaryRates.perDay * 7) < 1e-9);
assert.equal(incomeRateBreakdown(-1),null);
assert.equal(financialTimeline({target:10,current:10,monthlySalary:0,monthlySavings:0}).savingsMonthsForGap,0);

const flatProjection = advancedProjection({
  target:100,current:25,monthlySavings:2,annualReturnPercent:0,annualInflationPercent:0
});
assert.equal(flatProjection.oneYear.projectedWealth,49);
assert.equal(flatProjection.fiveYears.projectedWealth,145);
assert.equal(flatProjection.tenYears.projectedWealth,265);
assert.equal(flatProjection.oneYear.inflationAdjustedTarget,100);
assert.equal(flatProjection.oneYear.requiredMonthlySavings,6.25);
assert.equal(flatProjection.monthsToTarget,38,
  "Month-end contributions should reach the target in the first whole month at or above the target.");

const compoundingProjection = advancedProjection({
  target:100,current:25,monthlySavings:2,annualReturnPercent:12,annualInflationPercent:3
});
assert.ok(compoundingProjection.oneYear.projectedWealth > flatProjection.oneYear.projectedWealth,
  "Positive investment return should increase projected wealth.");
assert.ok(compoundingProjection.oneYear.inflationAdjustedTarget > 100,
  "Positive inflation should increase the future target amount.");
assert.ok(compoundingProjection.oneYear.requiredMonthlySavings < flatProjection.oneYear.requiredMonthlySavings,
  "Positive return should reduce required monthly savings when other inputs are unchanged.");
assert.ok(compoundingProjection.oneYear.purchasingPowerToday < compoundingProjection.oneYear.projectedWealth,
  "Inflation-adjusted purchasing power should be below future nominal wealth when inflation is positive.");

const noSavingsProjection = advancedProjection({
  target:100,current:25,monthlySavings:null,annualReturnPercent:0,annualInflationPercent:3
});
assert.equal(noSavingsProjection.monthsToTarget,null,
  "With no contributions and zero return, a rising inflation-adjusted target should not be reached.");
const alreadyReachedProjection = advancedProjection({
  target:100,current:120,monthlySavings:0,annualReturnPercent:0,annualInflationPercent:3
});
assert.equal(alreadyReachedProjection.monthsToTarget,0,
  "A target already met today should report zero months to target.");
assert.equal(advancedProjection({
  target:100,current:25,monthlySavings:0,annualReturnPercent:-100,annualInflationPercent:0
}),null,"A return at or below -100% is invalid.");
assert.equal(advancedProjection({
  target:100,current:25,monthlySavings:0,annualReturnPercent:0,annualInflationPercent:51
}),null,"Inflation input above the supported range is invalid.");

const profiles = JSON.parse(readFileSync(new URL("../data/billionaires.json", import.meta.url), "utf8"));
const published = profiles.filter(profile => profile && profile.status === "published");
const all = filterProfiles(profiles, { scope: "all" });

assert.equal(all.length, published.length, "All lists must include every published profile.");
assert.ok(all.some(profile => profile.compare_eligible === false), "All lists must keep published non-comparable profiles selectable.");
assert.ok(all.some(profile => !rankInfo(profile, "all")), "All lists must keep unranked published profiles selectable.");
assert.ok(all.some(profile => profile.currency === "USD") && all.some(profile => profile.currency === "INR"),
  "The all-profile list must not filter profiles by the user's input currency.");

for (const scope of ["global","india","mp","bhopal"]) {
  const scoped = filterProfiles(profiles, { scope });
  assert.ok(scoped.length > 0, "The " + scope + " scope should return reviewed ranked profiles.");
  assert.ok(scoped.every(profile => rankInfo(profile, scope)), "The " + scope + " scope must include only profiles ranked in that list.");
}

const family = published.find(profile => profile.profile_type === "family_wealth_group") ||
  published.find(profile => profile.compare_eligible === false && /joint family|combined family/i.test(profile.wealth_scope || ""));
assert.ok(family, "The dataset must retain a joint-family example for comparison eligibility tests.");
assert.equal(isIndividuallyComparable(family), false, "Combined family estimates must never be plotted as individual wealth.");

const individual = published.find(profile => isIndividuallyComparable(profile) && wealthValue(profile));
assert.ok(individual, "The dataset must contain a published individually attributable comparison value.");
assert.ok(wealthValue(individual).value > 0, "Individual comparison values must be positive.");
const sameCurrency = comparisonMetrics(individual, 10, individual.currency, "all");
assert.equal(sameCurrency.sameCurrency, true);
assert.ok(Number.isFinite(sameCurrency.difference));
assert.ok(Number.isFinite(sameCurrency.ratio));

const differentCurrencyCode = individual.currency === "INR" ? "USD" : "INR";
const differentCurrency = comparisonMetrics(individual, 10, differentCurrencyCode, "all");
assert.equal(differentCurrency.worth.currency, individual.currency);
assert.equal(differentCurrency.sameCurrency, false);
assert.equal(differentCurrency.difference, null);
assert.equal(differentCurrency.ratio, null);

const searchable = published.find(profile => profile.name);
const searched = filterProfiles(profiles, { scope: "all", query: searchable.name });
assert.ok(searched.some(profile => profile.slug === searchable.slug), "Search must find a published person by name.");

const vimal = published.find(profile => profile.slug === "vimal-todi");
assert.ok(vimal && !isIndividuallyComparable(vimal));
const vimalReference = publishedReferenceEstimates(vimal).find(reference => reference.currency === "INR");
assert.ok(vimalReference && vimalReference.value === 1500);
assert.equal(vimalReference.individual,false,
  "Vimal Todi's published ₹1,500 crore estimate must remain a family-linked reference, not a personal target.");

const dbCorpSudhir = published.find(profile => profile.slug === "sudhir-agarwal");
assert.ok(dbCorpSudhir && dbCorpSudhir.organization === "D.B. Corp Ltd.");
assert.equal(publishedReferenceEstimates(dbCorpSudhir).some(reference => reference.publisher === "The Sootr"),false,
  "The Sootr's Sudhir Kumar Agrawal estimate must not be attached to the separate D.B. Corp director.");

const sagarGroupSudhir = published.find(profile => profile.slug === "sudhir-kumar-agarwal");
assert.ok(sagarGroupSudhir && /Sagar Group/.test(sagarGroupSudhir.organization || ""));
assert.equal(wealthValue(sagarGroupSudhir).value,1800,
  "The ₹1,800 crore Hurun reference belongs to Sudhir Kumar Agrawal of Sagar Group.");
assert.equal(isIndividuallyComparable(sagarGroupSudhir),true,
  "The Sagar Group founder's existing separately reviewed personal estimate remains on his own profile.");

const nitin = published.find(profile => profile.slug === "nitin-agrawal");
const nitinReference = publishedReferenceEstimates(nitin).find(reference => reference.publisher === "360 ONE");
assert.ok(nitinReference && nitinReference.value === 427 && nitinReference.currency === "INR");
assert.equal(nitinReference.individual,true,
  "360 ONE labels Nitin Agrawal's estimate as an individual estimate.");
assert.ok(nitinReference.publishedDate === "2026-07-29",
  "The 360 ONE estimate should display the official list release date.");
assert.ok(nitinReference.relatedSources.some(source => source.title === "Estimate methodology"),
  "The 360 ONE profile should expose its methodology source separately.");
assert.ok(nitinReference.note.includes("31 March 2026"),
  "The mixed valuation basis should be disclosed instead of inventing a single date.");

const annualIndividual = published.find(profile =>
  (profile.third_party_wealth_estimates || []).some(reference => reference.wealth_scope === "individual estimate")
);
assert.ok(annualIndividual);
assert.ok(publishedReferenceEstimates(annualIndividual).some(reference => reference.individual),
  "Annual third-party individual estimates must be exposed separately from live wealth.");
const annualFamily = published.find(profile =>
  (profile.third_party_wealth_estimates || []).some(reference => /family|combined/i.test(reference.wealth_scope || ""))
);
assert.ok(annualFamily);
assert.ok(publishedReferenceEstimates(annualFamily).every(reference => !reference.individual || reference.referenceType === "profile"),
  "Combined-family annual estimates must not be promoted to individual reference targets.");

const referenceTimeline = financialTimeline({target:427,current:2,monthlySalary:0.2,monthlySavings:0.1});
assert.equal(referenceTimeline.gap,425);
assert.ok(Math.abs(referenceTimeline.progressPercent - (2/427*100)) < 1e-9);
assert.equal(referenceTimeline.grossMonthsFromZero,2135);
assert.equal(referenceTimeline.savingsMonthsForGap,4250);

const byGender = published.find(profile => profile.gender && profile.gender !== "Not publicly disclosed");
assert.ok(filterProfiles(profiles, { scope: "all", gender: byGender.gender }).every(profile => profile.gender === byGender.gender));

const ui = readFileSync(new URL("../assets/compare.js", import.meta.url), "utf8");
assert.ok(ui.includes("buildReportCharts") && ui.includes("compare-chart-svg"),
  "The report must render chart SVGs below the comparison form.");
assert.ok(ui.includes("advancedProjection") && ui.includes("createProjectionChart"),
  "The report must calculate and chart compound-growth projections.");
assert.ok(ui.includes("projectionAssumptions") && ui.includes("inflationAdjustedTarget"),
  "The report must disclose compounding assumptions and show inflation-adjusted targets.");
assert.ok(ui.includes("copy.compoundSaveOneYear") && ui.includes("copy.compoundSaveFiveYears") && ui.includes("copy.compoundSaveTenYears"),
  "The finance table must show compound-adjusted monthly savings targets for 1, 5 and 10 years.");
assert.ok(ui.startsWith("import { numberValue,") && ui.includes("numberValue(amountInput.value)"),
  "The comparison form must import and use the validated numeric input parser on submit.");
assert.ok(ui.includes("filterProfiles(profiles") && !ui.includes("wealth.currency !== currency"),
  "Profile discovery must include all currencies in All lists.");
assert.ok(ui.includes("isIndividuallyComparable(profile) || publishedReferenceEstimates(profile).length > 0"),
  "The profile picker must exclude published profiles without a source-backed wealth estimate or reference.");
assert.ok(ui.includes('noMatch:"No published profiles match the selected filters."') &&
  ui.includes('noMatch:"चुने गए फ़िल्टर से मेल खाती कोई प्रकाशित प्रोफ़ाइल नहीं मिली।"'),
  "Empty search states must describe active filters, not imply currency-based exclusion.");
assert.ok(ui.includes("buildReportCharts") && ui.includes("scrollIntoView"),
  "The report must build available charts and scroll the completed report into view.");
assert.ok(ui.includes("createReportImageBlob") && ui.includes("image/svg+xml") &&
  ui.includes('canvas.toBlob(resolve,"image/png")') && ui.includes("downloadReportImage"),
  "The report must render a browser-native PNG image without an external screenshot service.");
assert.ok(ui.includes("navigator.share") && ui.includes("navigator.canShare") &&
  ui.includes("navigator.clipboard.writeText") && ui.includes("shareReport") &&
  ui.includes("copy.shareUnavailable"),
  "The share action must share the PNG when supported and fall back to a page link.");
assert.ok(ui.includes("latestReportImageBlob") && ui.includes("prepareReportImage(reportSnapshot)") &&
  ui.includes("const sharePromise=navigator.share") &&
  ui.includes("if(reportToolbar)reportToolbar.hidden=true") &&
  ui.includes("if(reportToolbar)reportToolbar.hidden=false"),
  "The PNG must be prepared before enabling the native share-sheet button, and report actions must hide when inputs change.");
assert.ok(!ui.includes("createReportHtml") && !ui.includes("download-report-html") &&
  !ui.includes("text/html;charset=utf-8"),
  "The HTML report download must be removed.");

assert.ok(ui.includes("createPieChart") && ui.includes("finance-table") && ui.includes("savingsRatePercent"),
  "The report must include pie charts, a comparison table and a savings-rate percentage.");
assert.ok(ui.includes("function createInputTable") && ui.includes("salaryAmount===null?null") &&
  ui.includes("if(salaryAmount===null)return null"),
  "The input and income-rate tables must omit unentered optional fields and empty salary sections.");
assert.ok(ui.includes("companies: Array.isArray(profile.companies)") && ui.includes("item.companies.join(", ")"),
  "Comparison cards must show a person's verified company names when available.");
assert.ok(ui.includes("compare-result-person-photo") && ui.includes("compare-result-rank") &&
  ui.includes("compare-result-worth") && ui.includes("copy.profileResults"),
  "Selected profiles must render clear portrait, rank, name and net-worth cards.");
assert.ok(ui.includes("comparisons.forEach(item =>") && ui.includes("compare-result-grid"),
  "Selected comparison results must retain the visual profile-card grid for PNG rendering.");
assert.ok(ui.includes("const headers=[copy.particular,...comparisons.map(item=>item.name)]"),
  "The comparison report must use an EMI-style particulars-by-profile table.");
assert.ok(ui.includes('salaryRaw === "" ? null : numberValue(salaryRaw)') &&
  ui.includes('savingsRaw === "" ? null : numberValue(savingsRaw)'),
  "Monthly salary and savings must be independently optional.");
assert.ok(ui.includes("copy.grossTime") && ui.includes("copy.grossGapTime") && ui.includes("copy.savingsTime"),
  "The report must distinguish total salary time, salary time for the remaining gap and savings time.");
assert.ok(ui.includes("copy.saveOneYear") && ui.includes("copy.saveFiveYears") && ui.includes("copy.saveTenYears"),
  "The table must show required monthly savings for 1, 5 and 10 year target horizons.");
assert.ok(ui.includes("duration.seconds") && ui.includes("duration.minutes") && ui.includes("duration.hours") &&
  ui.includes("duration.days") && ui.includes("duration.weeks") && ui.includes("duration.months") && ui.includes("duration.years"),
  "Durations must display seconds, minutes, hours, days, weeks, months and years.");
assert.ok(ui.includes("incomeRateBreakdown") && ui.includes("createIncomeRateTable") &&
  ui.includes("if(incomeRateTable)") && ui.includes("copy.perSecond") && ui.includes("copy.perYear"),
  "The report must show salary-equivalent earnings per time unit only when monthly salary is entered.");
assert.ok(ui.includes("personalSalaryTime") && ui.includes("personalSavingsTime") &&
  ui.includes('comparisons.map(()=>savingsRate===null?null:localeNumber(savingsRate,1)+"%")'),
  "Personal earning/savings timelines and savings percentage must remain available without a published comparison estimate.");
assert.ok(ui.includes("publishedReferenceEstimates") && ui.includes("copy.referenceEstimateTitle") &&
  ui.includes("allComparisons.filter(item => item.value !== null || item.references.length > 0)") &&
  ui.includes("referenceFinance") && ui.includes("copy.referenceProgress") &&
  ui.includes("copy.referenceSalaryTime") && ui.includes("copy.referenceSavingsTime") &&
  ui.includes("reference.relatedSources") && ui.includes("source.title"),
  "The report must surface separately published estimates and calculate same-currency individual benchmarks without mixing them into current rankings.");
assert.ok(ui.includes("item.references.forEach(reference=>") && ui.includes("referencesBox.append(paragraph)"),
  "Published reference values and source details must remain visible in the report cards.");
assert.ok(ui.includes('copy.salary') && ui.includes('copy.savings') && ui.includes("formatMonthlyFlow(salaryAmount,currency)"),
  "The comparison table and report must show monthly salary and monthly savings.");
assert.ok(ui.includes("savingsRate,annualReturnPercent,annualInflationPercent") &&
  !ui.includes("savingsRateFormatted"),
  "Input and comparison tables must receive the numeric savings rate, not a preformatted localized string.");
assert.ok(ui.includes(": (primaryReference ? primaryReference.amountText : null);"),
  "Profiles without a published wealth value must be safely omitted instead of throwing during report creation.");
assert.ok(ui.includes('configureCurrencyUnits();') && ui.includes('salaryInput.value = ""') && ui.includes('savingsInput.value = ""'),
  "Switching currency must update net-worth units and clear monthly flows so they cannot be misread in a different currency.");
assert.ok(ui.includes("const financeTable = createFinanceTable(") &&
  ui.includes("personalSalaryTime") && ui.includes("personalSavingsTime") &&
  ui.includes(".filter(entry=>entry.values.some(value=>value!==null&&value.trim()!==\"\"))"),
  "The report table must omit unavailable cells and rows with no values.");
assert.ok(ui.includes("copy.assumptions") && ui.includes("Gross salary is not treated as savings."),
  "The report must disclose that timelines exclude expenses, taxes and returns and do not treat gross salary as savings.");
assert.ok(ui.includes("monthly-salary") && ui.includes("monthly-savings") && ui.includes("personal-net-worth-unit"),
  "The comparison flow must collect salary, monthly savings and the net-worth unit.");
assert.ok(ui.includes("if(chartContainer)") && ui.includes("if(financeTable)") &&
  ui.includes("if(item.references.length)") && ui.includes("if(item.referenceFinance)"),
  "Empty charts, tables, references and finance sections must be omitted.");
assert.ok(ui.includes("output.append(profilesHeading)") && ui.includes("output.append(tableHeading,financeTable)"),
  "The profile cards should appear before the chart and EMI-style comparison table.");

for (const path of ["../compare.html", "../hi/compare.html"]) {
  const html = readFileSync(new URL(path, import.meta.url), "utf8");
  assert.ok(html.includes('id="comparison-profiles-count"'), path + " must show the published profile count.");
  assert.ok(html.includes('size="12"'), path + " must provide a taller profile selector.");
  assert.ok(html.includes('type="module" src="/assets/compare.js'), path + " must load the shared comparison module.");
  assert.ok(html.includes('id="personal-net-worth-unit"') && html.includes('id="monthly-salary"') && html.includes('id="monthly-savings"'), path + " must include lakh/crore, salary and savings inputs.");
  assert.ok(html.includes('id="annual-return-rate"') && html.includes('id="fd-interest-rate"') && html.includes('id="annual-inflation-rate"'), path + " must include SIP, FD / RD and inflation assumptions.");
  assert.ok(html.includes('value="12"') && html.includes('value="7"'), path + " must prefill editable illustrative SIP and FD / RD assumptions.");
  assert.ok(html.includes('id="download-report-image"') && html.includes('id="share-report"'), path + " must include image-save and share actions.");
  assert.ok(/class="report-toolbar"[^>]*hidden/.test(html), path + " report actions must be hidden until a report is completed.");
  assert.ok(!html.includes('class="technical-locked"'), path + " must omit the unfinished Premium teaser from the comparison page.");
  assert.ok(!html.includes('class="ad-slot"'), path + " must omit the empty advertisement placeholder from the comparison page.");
  assert.ok(!html.includes('id="download-report-html"') && !html.includes('HTML report') && !html.includes('HTML रिपोर्ट डाउनलोड'), path + " must not expose an HTML download action.");
  const returnInput = html.match(/<input\b[^>]*id="annual-return-rate"[^>]*>/);
  const inflationInput = html.match(/<input\b[^>]*id="annual-inflation-rate"[^>]*>/);
  assert.ok(returnInput && !/\brequired\b/.test(returnInput[0]), path + " annual return must be optional.");
  assert.ok(inflationInput && !/\brequired\b/.test(inflationInput[0]), path + " annual inflation must be optional.");
  const salaryInput = html.match(/<input\b[^>]*id="monthly-salary"[^>]*>/);
  const savingsInput = html.match(/<input\b[^>]*id="monthly-savings"[^>]*>/);
  assert.ok(salaryInput && !/\brequired\b/.test(salaryInput[0]), path + " monthly salary must be optional.");
  assert.ok(savingsInput && !/\brequired\b/.test(savingsInput[0]), path + " monthly savings must be optional.");
}

assert.ok(ui.includes("copy.incomeRateTitle") && ui.includes("copy.personalSalaryTime") &&
  ui.includes("copy.personalSavingsTime"),
  "Bilingual report labels must cover income rates and personal salary/savings timelines.");

const fdIllustration = advancedProjection({
  target:100,current:25,monthlySavings:2,annualReturnPercent:7,annualInflationPercent:3
});
const sipIllustration = advancedProjection({
  target:100,current:25,monthlySavings:2,annualReturnPercent:12,annualInflationPercent:3
});
assert.ok(fdIllustration && sipIllustration);
assert.ok(sipIllustration.tenYears.projectedWealth > fdIllustration.tenYears.projectedWealth,
  "The illustrative SIP rate should produce a distinct projection from the FD / RD-style rate.");
assert.ok(ui.includes('fdInterestInput') && ui.includes('annualReturnPercent:fdInterestPercent'),
  "The comparison engine must calculate an independently assumed FD / RD-style scenario.");
assert.ok(ui.includes('item.finance.fdProjection.tenYears.projectedWealth') &&
  ui.includes('item.finance.projection.tenYears.projectedWealth') &&
  ui.includes('copy.fdTargetTime') && ui.includes('copy.sipTargetTime'),
  "The report must show FD and SIP amounts and separate time-to-target calculations.");
assert.ok(ui.includes('copy.fdProjectionAssumptions') && ui.includes('copy.sipProjectionAssumptions'),
  "The report must explain FD/RD approximation and the non-guaranteed, market-linked nature of SIP returns.");

console.log("RICHLIST comparison directory, earnings-rate, FD/SIP and chart tests passed.");
