import assert from "node:assert/strict";
import {
  TECHNICAL_ANALYSIS_LIMITS,
  analyzeCsv,
  analyzeOhlcvRows,
  buildIndicatorCsv,
  parseOhlcvCsv
} from "../assets/technical-analysis-core.js";

const rows = [];
for (let i = 0; i < 240; i++) {
  const date = new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10);
  const close = 100 + (i * 0.4) + (Math.sin(i / 5) * 2);
  rows.push({
    date,
    open: close - 0.3,
    high: close + 1.1,
    low: close - 1.2,
    close,
    volume: 1000 + i
  });
}
const csv = [
  "Date,Open,High,Low,Close,Volume",
  ...rows.map(row => [row.date,row.open,row.high,row.low,row.close,row.volume].join(","))
].join("\n");

const parsed = parseOhlcvCsv(csv);
assert.equal(parsed.rows.length, 240);
assert.equal(parsed.delimiter, ",");
assert.equal(parsed.skippedRows, 0);
assert.equal(parsed.duplicateDatesRemoved, 0);

const result = analyzeCsv(csv);
assert.equal(result.rowCount, 240);
assert.equal(result.startDate, rows[0].date);
assert.equal(result.endDate, rows.at(-1).date);
assert.ok(Number.isFinite(result.latest.sma20));
assert.ok(Number.isFinite(result.latest.sma50));
assert.ok(Number.isFinite(result.latest.sma200));
assert.ok(Number.isFinite(result.latest.ema12));
assert.ok(Number.isFinite(result.latest.ema26));
assert.ok(Number.isFinite(result.latest.rsi14));
assert.ok(result.latest.rsi14 >= 0 && result.latest.rsi14 <= 100);
assert.ok(Number.isFinite(result.latest.macd));
assert.ok(Number.isFinite(result.latest.macdSignal));
assert.ok(Number.isFinite(result.latest.bollingerUpper));
assert.ok(Number.isFinite(result.latest.bollingerLower));
assert.ok(Number.isFinite(result.latest.atr14));
assert.ok(result.availableHistory.sma200);

const short = analyzeOhlcvRows(rows.slice(0, 60));
assert.equal(short.availableHistory.sma20, true);
assert.equal(short.availableHistory.sma50, true);
assert.equal(short.availableHistory.sma200, false);
assert.equal(short.latest.sma200, null);

const semicolon = parseOhlcvCsv([
  "Date;Adj Close;Volume",
  ...rows.slice(0, 30).map(row => row.date + ";" + row.close + ";" + row.volume)
].join("\n"));
assert.equal(semicolon.delimiter, ";");
assert.equal(semicolon.rows.length, 30);

const quoted = parseOhlcvCsv([
  '"Date","Adj Close","Volume"',
  ...rows.slice(0, 30).map(row => '"' + row.date + '","' + row.close.toFixed(2) + '","' + row.volume + '"')
].join("\n"));
assert.equal(quoted.rows.length, 30);

const duplicateCsv = [
  "Date,Close",
  ...rows.slice(0, 21).map(row => row.date + "," + row.close),
  rows[20].date + ",999"
].join("\n");
const duplicate = parseOhlcvCsv(duplicateCsv);
assert.equal(duplicate.duplicateDatesRemoved, 1);
assert.equal(duplicate.rows.at(-1).close, 999);

const withBadRows = [
  "Date,Close",
  ...rows.slice(0, 21).map(row => row.date + "," + row.close),
  "not-a-date,12",
  "2025-12-31,not-a-price"
].join("\n");
const bad = parseOhlcvCsv(withBadRows);
assert.equal(bad.skippedRows, 2);

assert.throws(() => parseOhlcvCsv("Date,Close\n2025-01-01,100"), /20/);
assert.throws(() => parseOhlcvCsv("Date,Volume\n2025-01-01,100"), /Close/);
assert.throws(() => parseOhlcvCsv("Date,Close\n"), /20/);
assert.throws(() => parseOhlcvCsv("Date,Close\n" + rows.slice(0, 21).map(row => row.date + ",-1").join("\n")), /20 valid/);
assert.throws(() => parseOhlcvCsv("x".repeat(TECHNICAL_ANALYSIS_LIMITS.maxFileBytes + 1)), /2 MB/);

const report = buildIndicatorCsv(result);
assert.ok(report.startsWith('"Date","Close","SMA 20"'));
assert.ok(report.includes('"RSI 14"'));
assert.ok(report.split("\r\n").length > 200);

const rising = analyzeOhlcvRows(rows.map((row, i) => ({...row, close: 50 + i, high: 52 + i, low: 49 + i})));
assert.equal(rising.latest.rsi14, 100);
const flat = analyzeOhlcvRows(rows.map(row => ({...row, close: 50, high: 51, low: 49})));
assert.equal(flat.latest.rsi14, 50);

console.log("RICHLIST local CSV technical analysis tests passed.");
