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
  for (const value of [target, current, monthlySalary, monthlySavings]) {
    if (!Number.isFinite(value) || value < 0) return null;
  }
  if (target <= 0) return null;
  const gap = Math.max(0, target - current);
  return {
    gap,
    progressPercent: current / target * 100,
    savingsRatePercent: monthlySalary > 0 ? monthlySavings / monthlySalary * 100 : null,
    grossMonthsFromZero: monthlySalary > 0 ? target / monthlySalary : null,
    grossMonthsForGap: monthlySalary > 0 ? gap / monthlySalary : null,
    savingsMonthsForGap: gap === 0 ? 0 : (monthlySavings > 0 ? gap / monthlySavings : null),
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
