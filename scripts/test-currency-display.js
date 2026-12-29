import assert from "node:assert/strict";
import {
  parseMoneyText,
  calculateConvertedAmount,
  convertMoneyText,
  formatCurrencyValue,
  currencyForCountry,
  filterCurrencyOptions
} from "../assets/currency-display.js";
import { onRequestGet as getVisitorGeo } from "../functions/api/geo.js";

const rates = {
  EUR: { rate: 1, date: "2026-12-28" },
  USD: { rate: 1.1, date: "2026-12-28" },
  INR: { rate: 95, date: "2026-12-28" },
  GBP: { rate: 0.86, date: "2026-12-28" },
  JPY: { rate: 165, date: "2026-12-28" }
};

const globalFortune = parseMoneyText("USD 215.5 billion");
assert.ok(globalFortune, "ISO currency + billion should be parsed.");
assert.equal(globalFortune.currency, "USD");
assert.equal(globalFortune.amount, 215.5);
assert.equal(globalFortune.multiplier, 1e9);

const indianFortune = parseMoneyText("INR 10,200 crore");
assert.ok(indianFortune, "INR crore values should be parsed.");
assert.equal(indianFortune.currency, "INR");
assert.equal(indianFortune.multiplier, 1e7);

const symbolValue = parseMoneyText("$969B");
assert.ok(symbolValue, "Compact USD symbol values should be parsed.");
assert.equal(symbolValue.currency, "USD");
assert.equal(symbolValue.multiplier, 1e9);

const rupeeSymbol = parseMoneyText("₹10,200 Cr");
assert.ok(rupeeSymbol, "Compact INR symbol values should be parsed.");
assert.equal(rupeeSymbol.currency, "INR");
assert.equal(rupeeSymbol.multiplier, 1e7);

const suffixValue = parseMoneyText("+ 0.85 USD billion");
assert.ok(suffixValue, "Currency-after amount style from the daily dashboard should be parsed.");
assert.equal(suffixValue.currency, "USD");
assert.equal(suffixValue.amount, 0.85);
assert.equal(suffixValue.sign, "+");

assert.equal(parseMoneyText("₹999"), null, "Amounts without a wealth unit should not be rewritten.");
assert.equal(parseMoneyText("Not publicly disclosed"), null);

const converted = calculateConvertedAmount(globalFortune, "INR", rates);
assert.ok(converted);
assert.equal(converted.value, 215.5 * 1e9 * (95 / 1.1));
assert.equal(converted.rateDate, "2026-12-28");

const convertedText = convertMoneyText("USD 215.5 billion", "INR", rates, "en-IN");
assert.ok(convertedText?.converted);
assert.equal(convertedText.sourceCurrency, "USD");
assert.equal(convertedText.targetCurrency, "INR");
assert.match(convertedText.text, /₹/);

const unchanged = convertMoneyText("USD 215.5 billion", "USD", rates);
assert.equal(unchanged.converted, false);
assert.equal(unchanged.text, "USD 215.5 billion");

assert.equal(convertMoneyText("USD 215.5 billion", "CAD", rates), null,
  "When the target rate is unavailable, keep the original value.");
assert.match(formatCurrencyValue(1.86e13, "INR", "en-IN"), /₹/);

assert.equal(currencyForCountry("IN"), "INR");
assert.equal(currencyForCountry("US"), "USD");
assert.equal(currencyForCountry("GB"), "GBP");
assert.equal(currencyForCountry("AE"), "AED");
assert.equal(currencyForCountry("DE"), "EUR");
assert.equal(currencyForCountry("unknown"), null);

const options = filterCurrencyOptions([
  { iso_code: "INR", name: "Indian Rupee", symbol: "₹", type: "currency" },
  { iso_code: "USD", name: "United States Dollar", symbol: "$", type: "currency" },
  { iso_code: "BTC", name: "Bitcoin", symbol: "₿", type: "crypto" },
  { iso_code: "XAU", name: "Gold", symbol: "oz t", type: "metal" }
], new Set(["INR", "USD", "BTC", "XAU"]));
assert.deepEqual(options.map(item => item.code), ["INR", "USD"],
  "The selector must include only fiat currency records, not crypto or metal instruments.");

const indiaGeo = await getVisitorGeo({ request: { cf: { country: "IN" } } });
assert.equal(indiaGeo.status, 200);
assert.equal(indiaGeo.headers.get("cache-control"), "no-store");
assert.deepEqual(await indiaGeo.json(), { country: "IN", suggestedCurrency: "INR" });

const unsupportedGeo = await getVisitorGeo({ request: { cf: { country: "XX" } } });
assert.deepEqual(await unsupportedGeo.json(), { country: null, suggestedCurrency: null });

console.log("RICHLIST visitor currency parsing, conversion and country detection tests passed.");
