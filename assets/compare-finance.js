export function userNetWorthToBase(amount, currency, unit) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0) return null;
  if (currency === "INR") {
    if (unit === "lakh") return value / 100;
    if (unit === "crore") return value;
    return null;
  }
  if (currency === "USD") {
    if (unit === "million") return value / 1000;
    if (unit === "billion") return value;
    return null;
  }
  return null;
}

export function monthlyFlowToBase(amount, currency) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0) return null;
  if (currency === "INR") return value / 10000000;
  if (currency === "USD") return value / 1000000000;
  return null;
}

export function baseToMonthlyFlow(amount, currency) {
  if (!Number.isFinite(amount) || amount < 0) return null;
  if (currency === "INR") return amount * 10000000;
  if (currency === "USD") return amount * 1000000000;
  return null;
}

export function financialTimeline({ target, current, monthlySalary, monthlySavings }) {
  if (!Number.isFinite(target) || target <= 0 || !Number.isFinite(current) || current < 0) {
    return null;
  }
  for (const value of [monthlySalary, monthlySavings]) {
    if (value !== null && (!Number.isFinite(value) || value < 0)) return null;
  }
  const gap = Math.max(0, target - current);
  const hasSalary = monthlySalary !== null && monthlySalary > 0;
  const hasSavings = monthlySavings !== null && monthlySavings > 0;
  return {
    gap,
    progressPercent: current / target * 100,
    savingsRatePercent: hasSalary && monthlySavings !== null
      ? monthlySavings / monthlySalary * 100
      : null,
    grossMonthsFromZero: hasSalary ? target / monthlySalary : null,
    grossMonthsForGap: hasSalary ? gap / monthlySalary : null,
    savingsMonthsForGap: gap === 0 ? 0 : (hasSavings ? gap / monthlySavings : null),
    requiredMonthlySavings: {
      oneYear: gap / 12,
      fiveYears: gap / 60,
      tenYears: gap / 120
    }
  };
}

function equivalentMonthlyRate(annualPercent) {
  return Math.pow(1 + annualPercent / 100, 1 / 12) - 1;
}

function annuityFactor(months, monthlyRate) {
  if (months <= 0) return 0;
  if (Math.abs(monthlyRate) < 1e-12) return months;
  return (Math.pow(1 + monthlyRate, months) - 1) / monthlyRate;
}

/**
 * Builds an assumption-based projection in the same base currency as the
 * profile estimate. Monthly savings are deposited at each month-end.
 * Rates are effective annual percentages, converted to equivalent monthly
 * rates so 12 monthly periods compound to the stated annual rate.
 */
export function advancedProjection({
  target,
  current,
  monthlySavings = null,
  annualReturnPercent = 0,
  annualInflationPercent = 0
}) {
  if (!Number.isFinite(target) || target <= 0 || !Number.isFinite(current) || current < 0) {
    return null;
  }
  if (monthlySavings !== null && (!Number.isFinite(monthlySavings) || monthlySavings < 0)) {
    return null;
  }
  if (
    !Number.isFinite(annualReturnPercent) ||
    annualReturnPercent <= -100 ||
    annualReturnPercent > 100 ||
    !Number.isFinite(annualInflationPercent) ||
    annualInflationPercent < 0 ||
    annualInflationPercent > 50
  ) {
    return null;
  }

  const monthlyReturn = equivalentMonthlyRate(annualReturnPercent);
  const monthlyInflation = equivalentMonthlyRate(annualInflationPercent);
  const contribution = monthlySavings === null ? 0 : monthlySavings;

  function atMonths(months) {
    const returnFactor = Math.pow(1 + monthlyReturn, months);
    const inflationFactor = Math.pow(1 + monthlyInflation, months);
    const contributionFactor = annuityFactor(months, monthlyReturn);
    const grownCurrentWealth = current * returnFactor;
    const grownContributions = contribution * contributionFactor;
    const projectedWealth = grownCurrentWealth + grownContributions;
    const inflationAdjustedTarget = target * inflationFactor;
    const savingsFactor = contributionFactor > 0 ? contributionFactor : null;
    const requiredMonthlySavings = savingsFactor === null
      ? null
      : Math.max(0, inflationAdjustedTarget - grownCurrentWealth) / savingsFactor;

    return {
      months,
      grownCurrentWealth,
      grownContributions,
      projectedWealth,
      inflationAdjustedTarget,
      purchasingPowerToday: projectedWealth / inflationFactor,
      remainingGap: Math.max(0, inflationAdjustedTarget - projectedWealth),
      progressPercent: projectedWealth / inflationAdjustedTarget * 100,
      requiredMonthlySavings
    };
  }

  let monthsToTarget = current >= target ? 0 : null;
  if (monthsToTarget === null) {
    let balance = current;
    let targetValue = target;
    for (let month = 1; month <= 1200; month += 1) {
      balance = balance * (1 + monthlyReturn) + contribution;
      targetValue *= 1 + monthlyInflation;
      if (balance >= targetValue) {
        monthsToTarget = month;
        break;
      }
    }
  }

  return {
    annualReturnPercent,
    annualInflationPercent,
    monthlyReturnPercent: monthlyReturn * 100,
    monthlyInflationPercent: monthlyInflation * 100,
    monthsToTarget,
    oneYear: atMonths(12),
    fiveYears: atMonths(60),
    tenYears: atMonths(120),
    horizonLimitYears: 100
  };
}

export function incomeRateBreakdown(monthlyAmount) {
  if (!Number.isFinite(monthlyAmount) || monthlyAmount < 0) return null;
  const daysPerYear = 365.2425;
  const daysPerMonth = daysPerYear / 12;
  const perDay = monthlyAmount / daysPerMonth;
  const perHour = perDay / 24;
  return {
    perSecond: perHour / 3600,
    perMinute: perHour / 60,
    perHour,
    perDay,
    perWeek: perDay * 7,
    perMonth: monthlyAmount,
    perYear: monthlyAmount * 12
  };
}

export function durationBreakdown(months) {
  if (!Number.isFinite(months) || months < 0) return null;
  const years = months / 12;
  const days = years * 365.2425;
  const hours = days * 24;
  return {
    seconds: hours * 3600,
    minutes: hours * 60,
    hours,
    days,
    weeks: days / 7,
    months,
    years
  };
}
