const UNIT_MULTIPLIERS = Object.freeze({
  trillion: 1e12, t: 1e12,
  billion: 1e9, b: 1e9,
  million: 1e6, m: 1e6,
  crore: 1e7, cr: 1e7,
  lakh: 1e5, l: 1e5,
  thousand: 1e3, k: 1e3,
  "lakh crore": 1e12
});

const SYMBOL_TO_CURRENCY = Object.freeze({
  "$": "USD", "US$": "USD", "₹": "INR", "€": "EUR", "£": "GBP",
  "¥": "JPY", "₩": "KRW", "₺": "TRY", "₽": "RUB",
  "CA$": "CAD", "AU$": "AUD", "NZ$": "NZD", "SG$": "SGD", "HK$": "HKD"
});

const COMMON_CURRENCIES = [
  "INR", "USD", "EUR", "GBP", "AED", "CAD", "AUD", "SGD", "JPY", "CNY",
  "CHF", "SAR", "QAR", "KWD", "HKD", "NZD", "KRW", "BRL", "MXN", "ZAR",
  "IDR", "MYR", "THB", "PHP", "TRY", "SEK", "NOK", "DKK", "PLN", "ILS",
  "PKR", "BDT", "LKR", "NPR", "NGN", "EGP", "KES", "GHS", "TWD", "VND", "BHD", "OMR", "ISK", "ARS", "CLP", "COP", "PEN", "UAH", "RON"
];

const COUNTRY_CURRENCY = Object.freeze({
  IN: "INR", US: "USD", GB: "GBP", IE: "EUR", DE: "EUR", FR: "EUR",
  IT: "EUR", ES: "EUR", PT: "EUR", NL: "EUR", BE: "EUR", AT: "EUR",
  FI: "EUR", GR: "EUR", CY: "EUR", MT: "EUR", LU: "EUR", SK: "EUR",
  SI: "EUR", EE: "EUR", LV: "EUR", LT: "EUR", HR: "EUR",
  CA: "CAD", AU: "AUD", NZ: "NZD", JP: "JPY", CN: "CNY", SG: "SGD",
  HK: "HKD", KR: "KRW", TW: "TWD", CH: "CHF", LI: "CHF",
  AE: "AED", SA: "SAR", QA: "QAR", KW: "KWD", BH: "BHD", OM: "OMR",
  BR: "BRL", MX: "MXN", ZA: "ZAR", NG: "NGN", KE: "KES", EG: "EGP",
  GH: "GHS", ID: "IDR", MY: "MYR", TH: "THB", PH: "PHP", VN: "VND",
  PK: "PKR", BD: "BDT", LK: "LKR", NP: "NPR", TR: "TRY", IL: "ILS",
  RU: "RUB", SE: "SEK", NO: "NOK", DK: "DKK", IS: "ISK", PL: "PLN",
  CZ: "CZK", HU: "HUF", RO: "RON", BG: "EUR", UA: "UAH", AR: "ARS",
  CL: "CLP", CO: "COP", PE: "PEN"
});

const CURRENCY_CACHE_KEY = "richlist-fx-rates-v1";
const CURRENCIES_CACHE_KEY = "richlist-fx-currencies-v1";
const PREFERENCE_KEY = "richlist-display-currency";
const RATES_URL = "https://api.frankfurter.dev/v2/rates?base=EUR";
const CURRENCIES_URL = "https://api.frankfurter.dev/v2/currencies";
const RATE_CACHE_MS = 12 * 60 * 60 * 1000;
const CURRENCY_CACHE_MS = 7 * 24 * 60 * 60 * 1000;

export function parseMoneyText(text) {
  if (typeof text !== "string") return null;
  const value = text.replace(/\u00a0/g, " ").trim();
  const unitPattern = "(lakh\\s+crore|trillion|billion|million|crore|lakh|thousand|T|B|M|Cr|L|K)";
  const currencyPattern = "(US\\$|CA\\$|AU\\$|NZ\\$|SG\\$|HK\\$|[A-Z]{3}|₹|€|£|¥|₩|₺|₽|\\$)";
  const prefix = value.match(new RegExp("^([+\\-−]?)\\s*" + currencyPattern + "\\s*([\\d,]+(?:\\.[\\d]+)?)\\s*" + unitPattern + "$", "i"));
  const suffix = prefix ? null : value.match(new RegExp("^([+\\-−]?)\\s*([\\d,]+(?:\\.[\\d]+)?)\\s*" + currencyPattern + "\\s*" + unitPattern + "$", "i"));
  const sign = prefix ? prefix[1] : suffix?.[1];
  const tokenValue = prefix ? prefix[2] : suffix?.[3];
  const amountValue = prefix ? prefix[3] : suffix?.[2];
  const unitValue = prefix ? prefix[4] : suffix?.[4];
  if (!tokenValue || !amountValue || !unitValue) return null;

  const token = tokenValue.toUpperCase();
  const currency = SYMBOL_TO_CURRENCY[token] || SYMBOL_TO_CURRENCY[tokenValue] || token;
  const amount = Number(amountValue.replace(/,/g, ""));
  const unit = unitValue.toLowerCase().replace(/\s+/g, " ");
  const multiplier = UNIT_MULTIPLIERS[unit];

  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(multiplier)) return null;
  return {
    sign: sign === "+" ? "+" : (sign === "-" || sign === "−" ? "−" : ""),
    currency,
    amount,
    unit,
    multiplier,
    raw: text
  };
}

export function calculateConvertedAmount(parsed, targetCurrency, rates) {
  if (!parsed || !targetCurrency || !rates) return null;
  const source = rates[parsed.currency];
  const target = rates[targetCurrency];
  const sourceRate = typeof source === "number" ? source : source?.rate;
  const targetRate = typeof target === "number" ? target : target?.rate;
  if (!Number.isFinite(sourceRate) || sourceRate <= 0 ||
      !Number.isFinite(targetRate) || targetRate <= 0) return null;

  const value = parsed.amount * parsed.multiplier * (targetRate / sourceRate);
  if (!Number.isFinite(value)) return null;

  const sourceDate = typeof source === "object" ? source.date : null;
  const targetDate = typeof target === "object" ? target.date : null;
  const dates = [sourceDate, targetDate].filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date || "")).sort();
  return {
    value,
    rateDate: dates[0] || null,
    rate: targetRate / sourceRate
  };
}

export function formatCurrencyValue(value, currency, locale = "en-IN") {
  if (!Number.isFinite(value) || !/^[A-Z]{3}$/.test(currency || "")) return "";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: "compact",
      compactDisplay: "short",
      maximumFractionDigits: 2
    }).format(value);
  } catch {
    return currency + " " + new Intl.NumberFormat(locale, {
      notation: "compact",
      maximumFractionDigits: 2
    }).format(value);
  }
}

export function convertMoneyText(text, targetCurrency, rates, locale = "en-IN") {
  const parsed = parseMoneyText(text);
  if (!parsed || !/^[A-Z]{3}$/.test(targetCurrency || "")) return null;
  if (parsed.currency === targetCurrency) {
    return { text, converted: false, sourceCurrency: parsed.currency, targetCurrency };
  }

  const conversion = calculateConvertedAmount(parsed, targetCurrency, rates);
  if (!conversion) return null;
  const formatted = formatCurrencyValue(conversion.value, targetCurrency, locale);
  if (!formatted) return null;
  return {
    text: parsed.sign + formatted,
    converted: true,
    sourceCurrency: parsed.currency,
    targetCurrency,
    rateDate: conversion.rateDate,
    rate: conversion.rate
  };
}

export function filterCurrencyOptions(rows, supportedCodes) {
  const supported = supportedCodes instanceof Set ? supportedCodes : new Set(supportedCodes || []);
  if (!Array.isArray(rows)) return [];
  return rows
    .filter(item => item && item.type === "currency" &&
      supported.has(String(item.iso_code || "").toUpperCase()))
    .map(item => ({
      code: String(item.iso_code).toUpperCase(),
      name: String(item.name || item.iso_code),
      symbol: String(item.symbol || "")
    }));
}

export function currencyForCountry(country) {
  return COUNTRY_CURRENCY[String(country || "").toUpperCase()] || null;
}

function localeCountry(language) {
  const match = String(language || "").match(/[-_]([A-Za-z]{2})(?:$|[-_])/);
  return match ? match[1].toUpperCase() : null;
}

function defaultCurrency(country, languages) {
  const edgeCurrency = currencyForCountry(country);
  if (edgeCurrency) return edgeCurrency;
  for (const language of languages || []) {
    const currency = currencyForCountry(localeCountry(language));
    if (currency) return currency;
  }
  return "USD";
}

function safeLocalGet(key) {
  try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; }
}

function safeLocalSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Storage may be unavailable. */ }
}

function readCache(key, maxAge) {
  const cached = safeLocalGet(key);
  if (!cached || typeof cached.savedAt !== "number" ||
      Date.now() - cached.savedAt > maxAge || !cached.value) return null;
  return cached.value;
}

async function fetchJson(url) {
  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    credentials: "omit"
  });
  if (!response.ok) throw new Error("FX data request failed: " + response.status);
  return response.json();
}

async function loadRates() {
  const cached = readCache(CURRENCY_CACHE_KEY, RATE_CACHE_MS);
  if (cached && cached.rates && cached.rates.EUR) return cached;

  const rows = await fetchJson(RATES_URL);
  if (!Array.isArray(rows) || !rows.length) throw new Error("FX rates were not returned.");

  const rates = { EUR: { rate: 1, date: rows[0].date || null } };
  for (const row of rows) {
    if (!row || typeof row.quote !== "string" || !Number.isFinite(row.rate) || row.rate <= 0) continue;
    rates[row.quote.toUpperCase()] = { rate: row.rate, date: row.date || null };
  }
  if (!rates.USD || !rates.INR) throw new Error("The required reference rates are unavailable.");

  const value = {
    rates,
    rateDate: rows.map(row => row?.date).filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date || "")).sort()[0] || null
  };
  safeLocalSet(CURRENCY_CACHE_KEY, { savedAt: Date.now(), value });
  return value;
}

async function loadCurrencies(rates) {
  const supported = new Set(Object.keys(rates));
  const cached = readCache(CURRENCIES_CACHE_KEY, CURRENCY_CACHE_MS);
  if (Array.isArray(cached)) return cached.filter(item => supported.has(item?.code));

  try {
    const rows = await fetchJson(CURRENCIES_URL);
    if (!Array.isArray(rows)) throw new Error("Currency names were not returned.");
    const list = filterCurrencyOptions(rows, supported);
    safeLocalSet(CURRENCIES_CACHE_KEY, { savedAt: Date.now(), value: list });
    return list;
  } catch {
    return Object.keys(rates).map(code => ({ code, name: code, symbol: "" }));
  }
}

function readPreferredCurrency() {
  try {
    const value = localStorage.getItem(PREFERENCE_KEY);
    return /^[A-Z]{3}$/.test(value || "") ? value : null;
  } catch {
    return null;
  }
}

function persistPreferredCurrency(value) {
  try { localStorage.setItem(PREFERENCE_KEY, value); } catch { /* Storage may be unavailable. */ }
}

function formatLocale() {
  const language = document.documentElement.lang || "";
  if (language.toLowerCase().startsWith("hi")) return "hi-IN";
  const browserLocale = navigator.languages?.[0] || navigator.language || "en-IN";
  try {
    new Intl.NumberFormat(browserLocale).format(1234.5);
    return browserLocale;
  } catch {
    return "en-IN";
  }
}

function setCurrencyOptions(select, list, selected) {
  const preferredOrder = new Map(COMMON_CURRENCIES.map((code, index) => [code, index]));
  const ordered = [...list].sort((a, b) => {
    const ai = preferredOrder.has(a.code) ? preferredOrder.get(a.code) : 1000;
    const bi = preferredOrder.has(b.code) ? preferredOrder.get(b.code) : 1000;
    return ai === bi ? a.name.localeCompare(b.name) : ai - bi;
  });

  select.replaceChildren();
  for (const item of ordered) {
    const option = document.createElement("option");
    option.value = item.code;
    option.textContent = item.code + " — " + item.name;
    select.append(option);
  }
  if (ordered.some(item => item.code === selected)) select.value = selected;
}

function installStyles() {
  if (document.getElementById("richlist-currency-styles")) return;
  const style = document.createElement("style");
  style.id = "richlist-currency-styles";
  style.textContent = `
    .richlist-currency-control{display:flex;flex:0 1 auto;flex-direction:column;gap:2px;margin:0;min-width:0;color:var(--muted,#a6adba);font:inherit}
    .richlist-currency-control>span{font-size:9px;line-height:1.1;letter-spacing:.08em;text-transform:uppercase}
    .richlist-currency-control select{width:104px;max-width:100%;min-height:38px;border:1px solid var(--line,#283241);border-radius:8px;background:var(--panel,#111824);color:var(--text,#f3f0e8);padding:7px 8px;font:inherit;font-size:11px;line-height:1.2}
    .richlist-currency-control select:focus{outline:2px solid var(--gold,#d9b66e);outline-offset:2px}
    .richlist-currency-status{font-size:8px;line-height:1;color:var(--muted,#a6adba);white-space:nowrap}
    @media(max-width:1100px) and (min-width:761px){.richlist-currency-control{min-width:0}.richlist-currency-control select{width:88px;font-size:10px}}
    @media(max-width:760px){.site-header-actions .richlist-currency-control{margin:0;min-width:0;gap:0;flex:0 1 auto}.richlist-currency-control>span,.richlist-currency-status{display:none}.richlist-currency-control select{width:78px;max-width:78px;min-height:42px;padding:8px 5px;font-size:10px}}
    @media(max-width:380px){.site-header-actions .richlist-currency-control select{width:64px;max-width:64px;padding:5px 2px;font-size:9px}}
  `;
  document.head.append(style);
}

function installControl(initialCurrency) {
  const header = document.querySelector('header.site-header[data-site-shell="header"]');
  if (!header) return null;

  const isHindi = document.documentElement.lang.toLowerCase().startsWith("hi") ||
    location.pathname.toLowerCase() === "/hi" ||
    location.pathname.toLowerCase().startsWith("/hi/");
  let control = header.querySelector(".richlist-currency-control");
  let select = control?.querySelector("#richlist-display-currency");
  let status = control?.querySelector(".richlist-currency-status");

  if (!control || !select || !status) {
    control = document.createElement("label");
    control.className = "richlist-currency-control";

    const label = document.createElement("span");
    label.textContent = isHindi ? "मुद्रा" : "Currency";
    select = document.createElement("select");
    select.id = "richlist-display-currency";
    status = document.createElement("small");
    status.className = "richlist-currency-status";
    status.setAttribute("aria-live", "polite");
    status.textContent = isHindi ? "दरें लोड हो रही हैं…" : "Loading FX rates…";
    control.append(label, select, status);

    const actions = header.querySelector(".site-header-actions");
    const menu = actions?.querySelector(".menu-toggle");
    if (actions) {
      if (menu) actions.insertBefore(control, menu);
      else actions.append(control);
    } else {
      const nav = header.querySelector("#primary-nav");
      if (nav) header.insertBefore(control, nav);
      else header.append(control);
    }
  }

  select.setAttribute("aria-label", isHindi ? "प्रदर्शित मुद्रा चुनें" : "Choose display currency");
  select.title = isHindi
    ? "मूल संपत्ति अनुमान नहीं बदलेगा। दिखाई गई मुद्रा नवीनतम प्रकाशित reference FX दरों से बदली जाती है।"
    : "Display-only conversion using the latest published reference FX rates. Original source estimates and valuation dates are unchanged.";

  return { control, select, status, isHindi };
}

function installNodeFormatter(rates, getTargetCurrency, getLocale) {
  const states = new WeakMap();
  const originalTitles = new WeakMap();

  function eligible(node) {
    const parent = node.parentElement;
    if (!parent || !node.nodeValue?.trim()) return false;
    if (parent.closest("script,style,noscript,template,textarea,select,option,code,pre,[data-currency-skip]")) return false;
    return true;
  }

  function restoreTitle(parent) {
    if (!parent) return;
    const original = originalTitles.get(parent);
    if (original !== undefined) {
      if (original) parent.setAttribute("title", original);
      else parent.removeAttribute("title");
      originalTitles.delete(parent);
    }
  }

  function processTextNode(node) {
    if (!eligible(node)) return;
    const current = node.nodeValue;
    let state = states.get(node);
    if (!state) {
      state = { source: current, rendered: null };
      states.set(node, state);
    } else if (current !== state.rendered) {
      state.source = current;
    }

    const currentRates = typeof rates === "function" ? rates() : rates;
    const result = convertMoneyText(state.source, getTargetCurrency(), currentRates, getLocale());
    const parent = node.parentElement;
    if (!result) {
      state.rendered = current;
      return;
    }

    if (result.converted) {
      if (parent && !originalTitles.has(parent)) originalTitles.set(parent, parent.getAttribute("title") || "");
      if (parent) {
        const dateNote = result.rateDate ? " on " + result.rateDate : "";
        const note = "Display-only conversion from "+ result.sourceCurrency +" to " +
          result.targetCurrency + " using Frankfurter reference rates" + dateNote +
          ". Original estimate and valuation date are unchanged.";
        const original = originalTitles.get(parent) || "";
        parent.setAttribute("title", (original ? original + " · " : "") + note);
      }
      if (node.nodeValue !== result.text) node.nodeValue = result.text;
      state.rendered = result.text;
    } else {
      restoreTitle(parent);
      if (node.nodeValue !== state.source) node.nodeValue = state.source;
      state.rendered = state.source;
    }
  }

  function scan(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      processTextNode(root);
      return;
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) processTextNode(node);
  }

  scan(document.body);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData") processTextNode(record.target);
      else for (const node of record.addedNodes) scan(node);
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true });
  return { refresh: () => scan(document.body) };
}

async function detectVisitorCurrency() {
  try {
    const response = await fetch("/api/geo", {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store"
    });
    if (!response.ok) return null;
    const data = await response.json();
    const code = String(data?.suggestedCurrency || "").toUpperCase();
    return /^[A-Z]{3}$/.test(code) ? code : currencyForCountry(data?.country);
  } catch {
    return null;
  }
}

async function initializeCurrencyDisplay() {
  if (!document.body || !document.querySelector(".site-header")) return;
  installStyles();

  const languages = [...(navigator.languages || []), navigator.language || "", document.documentElement.lang || ""];
  const browserCurrency = defaultCurrency("", languages);
  const savedCurrency = readPreferredCurrency();
  const detectedCurrency = savedCurrency || await detectVisitorCurrency() || browserCurrency;
  let selectedCurrency = detectedCurrency;

  const ui = installControl(selectedCurrency);
  if (!ui) return;

  const locale = formatLocale();
  let rateData = null;
  let currencyList = COMMON_CURRENCIES.map(code => ({ code, name: code, symbol: "" }));
  const formatter = installNodeFormatter(
    () => rateData?.rates || null,
    () => selectedCurrency,
    () => locale
  );

  setCurrencyOptions(ui.select, currencyList, selectedCurrency);
  ui.select.addEventListener("change", () => {
    selectedCurrency = ui.select.value;
    persistPreferredCurrency(selectedCurrency);
    formatter.refresh();
    updateStatus();
  });

  function updateStatus() {
    const date = rateData?.rateDate;
    const note = date
      ? (ui.isHindi ? "FX दर " : "FX ") + date
      : (ui.isHindi ? "मूल मुद्रा दिखाई जा रही है" : "Source currency shown");
    ui.status.textContent = note;
    ui.select.title = date
      ? (ui.isHindi
          ? "संपत्ति estimates केवल display के लिए बदले गए हैं। नवीनतम उपलब्ध reference FX दर: " + date + "। मूल source estimates अपरिवर्तित हैं।"
          : "Display-only conversion using the latest available reference FX rates dated " + date + ". Original source estimates and valuation dates are unchanged. Source: Frankfurter (frankfurter.dev).")
      : (ui.isHindi ? "FX दर उपलब्ध नहीं है; मूल source currency दिखाई जा रही है।" : "Reference FX rates are unavailable; original source currencies are shown.");
  }

  try {
    rateData = await loadRates();
    currencyList = await loadCurrencies(rateData.rates);
    const supported = new Set(Object.keys(rateData.rates));
    if (!supported.has(selectedCurrency)) {
      selectedCurrency = supported.has(detectedCurrency) ? detectedCurrency : "USD";
      persistPreferredCurrency(selectedCurrency);
    }
    setCurrencyOptions(ui.select, currencyList, selectedCurrency);
    formatter.refresh();
    updateStatus();
  } catch {
    ui.status.textContent = ui.isHindi ? "FX दर उपलब्ध नहीं" : "FX rates unavailable";
    ui.select.title = ui.isHindi
      ? "FX दर उपलब्ध नहीं है। मूल मुद्रा दिखाई जा रही है।"
      : "FX rates are unavailable. Original source currencies are shown.";
  }
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  const start = () => initializeCurrencyDisplay().catch(() => {});
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}
