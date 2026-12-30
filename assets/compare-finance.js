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

export function durationBreakdown(months) {
  if (months === 0) return { days: 0, months: 0, years: 0 };
  if (!Number.isFinite(months) || months < 0) return null;
  return {
    days: Math.ceil(months * 365.2425 / 12),
    months,
    years: months / 12
  };
}
