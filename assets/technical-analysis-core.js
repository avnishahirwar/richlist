export const TECHNICAL_ANALYSIS_LIMITS = Object.freeze({
  maxFileBytes: 2 * 1024 * 1024,
  maxRows: 5000,
  minRows: 20
});

const HEADER_ALIASES = {
  date: ["date", "datetime", "timestamp", "time", "tradedate"],
  close: ["adjustedclose", "adjclose", "close", "closingprice", "last", "ltp", "price"],
  open: ["open", "openingprice"],
  high: ["high", "dayhigh"],
  low: ["low", "daylow"],
  volume: ["volume", "vol", "tradedvolume"]
};

function parseDelimitedLine(line, delimiter) {
  const fields = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      fields.push(value.trim());
      value = "";
    } else {
      value += char;
    }
  }
  if (quoted) throw new Error("A CSV row contains an unclosed quotation mark.");
  fields.push(value.trim());
  return fields;
}

function detectDelimiter(headerLine) {
  const candidates = [",", ";", "\t"];
  const counts = candidates.map(delimiter => ({
    delimiter,
    count: parseDelimitedLine(headerLine, delimiter).length
  }));
  counts.sort((a, b) => b.count - a.count);
  return counts[0].count > 1 ? counts[0].delimiter : ",";
}

function normalizeHeader(value) {
  return String(value || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findColumn(headers, key) {
  for (const alias of HEADER_ALIASES[key]) {
    const index = headers.findIndex(header => header === alias);
    if (index >= 0) return index;
  }
  return -1;
}

function parseDate(value) {
  const text = String(value || "").trim();
  if (!text) return null;

  let match = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/);
  if (match) {
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    if (date.getUTCFullYear() === Number(match[1]) &&
        date.getUTCMonth() === Number(match[2]) - 1 &&
        date.getUTCDate() === Number(match[3])) return date.toISOString().slice(0, 10);
    return null;
  }

  match = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (match) {
    // Ambiguous slash/dash dates are interpreted as DD/MM/YYYY (common India export format).
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
      return date.toISOString().slice(0, 10);
    }
    return null;
  }

  const timestamp = Date.parse(text);
  if (!Number.isFinite(timestamp)) return null;
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function parseNumber(value) {
  let text = String(value ?? "").trim();
  if (!text || text === "-" || text.toLowerCase() === "null" || text.toLowerCase() === "na") return null;
  const isNegative = /^\(.*\)$/.test(text);
  text = text.replace(/^\((.*)\)$/, "$1");
  text = text.replace(/[,\s₹$€£¥]/g, "").replace(/%$/, "");
  const number = Number(text);
  if (!Number.isFinite(number)) return null;
  return isNegative ? -number : number;
}

function movingAverage(values, period) {
  const output = Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) output[i] = sum / period;
  }
  return output;
}

function exponentialMovingAverage(values, period) {
  const output = Array(values.length).fill(null);
  if (values.length < period) return output;
  const factor = 2 / (period + 1);
  let current = values.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
  output[period - 1] = current;
  for (let i = period; i < values.length; i++) {
    current = values[i] * factor + current * (1 - factor);
    output[i] = current;
  }
  return output;
}

function rsi(values, period = 14) {
  const output = Array(values.length).fill(null);
  if (values.length <= period) return output;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const change = values[i] - values[i - 1];
    if (change > 0) gains += change;
    else losses -= change;
  }
  let averageGain = gains / period;
  let averageLoss = losses / period;
  const valueFor = () => {
    if (averageLoss === 0 && averageGain === 0) return 50;
    if (averageLoss === 0) return 100;
    if (averageGain === 0) return 0;
    const relativeStrength = averageGain / averageLoss;
    return 100 - (100 / (1 + relativeStrength));
  };
  output[period] = valueFor();
  for (let i = period + 1; i < values.length; i++) {
    const change = values[i] - values[i - 1];
    const gain = Math.max(change, 0);
    const loss = Math.max(-change, 0);
    averageGain = ((averageGain * (period - 1)) + gain) / period;
    averageLoss = ((averageLoss * (period - 1)) + loss) / period;
    output[i] = valueFor();
  }
  return output;
}

function bollinger(values, period = 20, deviations = 2) {
  const middle = movingAverage(values, period);
  const upper = Array(values.length).fill(null);
  const lower = Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i++) {
    const start = i - period + 1;
    const mean = middle[i];
    const variance = values.slice(start, i + 1)
      .reduce((sum, value) => sum + ((value - mean) ** 2), 0) / period;
    const standardDeviation = Math.sqrt(variance);
    upper[i] = mean + (deviations * standardDeviation);
    lower[i] = mean - (deviations * standardDeviation);
  }
  return { middle, upper, lower };
}

function averageTrueRange(rows, period = 14) {
  const output = Array(rows.length).fill(null);
  if (rows.length <= period) return output;
  const ranges = Array(rows.length).fill(null);
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Number.isFinite(row.high) || !Number.isFinite(row.low)) return output;
    const previousClose = rows[i - 1].close;
    ranges[i] = Math.max(
      row.high - row.low,
      Math.abs(row.high - previousClose),
      Math.abs(row.low - previousClose)
    );
  }
  let current = ranges.slice(1, period + 1).reduce((sum, value) => sum + value, 0) / period;
  output[period] = current;
  for (let i = period + 1; i < rows.length; i++) {
    current = ((current * (period - 1)) + ranges[i]) / period;
    output[i] = current;
  }
  return output;
}

export function parseOhlcvCsv(text) {
  if (typeof text !== "string") throw new Error("Choose a text CSV file.");
  if (text.length === 0) throw new Error("The selected CSV file is empty.");
  if (new TextEncoder().encode(text).byteLength > TECHNICAL_ANALYSIS_LIMITS.maxFileBytes) {
    throw new Error("CSV file is larger than the 2 MB limit.");
  }

  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(line => line.trim() !== "");
  if (lines.length < 2) throw new Error("The CSV needs a header row and at least 20 dated price rows.");

  const delimiter = detectDelimiter(lines[0]);
  const headers = parseDelimitedLine(lines[0], delimiter).map(normalizeHeader);
  const columns = Object.fromEntries(
    Object.keys(HEADER_ALIASES).map(key => [key, findColumn(headers, key)])
  );
  if (columns.date < 0 || columns.close < 0) {
    throw new Error("CSV needs a Date column and a Close (or Adj Close) column.");
  }
  if (lines.length - 1 < TECHNICAL_ANALYSIS_LIMITS.minRows) {
    throw new Error("At least 20 dated price rows are required for the indicators.");
  }
  if (lines.length - 1 > TECHNICAL_ANALYSIS_LIMITS.maxRows) {
    throw new Error("The CSV contains more than 5,000 data rows. Split the file and try again.");
  }

  const records = [];
  let skippedRows = 0;
  for (let lineIndex = 1; lineIndex < lines.length; lineIndex++) {
    const fields = parseDelimitedLine(lines[lineIndex], delimiter);
    const date = parseDate(fields[columns.date]);
    const close = parseNumber(fields[columns.close]);
    const open = columns.open >= 0 ? parseNumber(fields[columns.open]) : null;
    const high = columns.high >= 0 ? parseNumber(fields[columns.high]) : null;
    const low = columns.low >= 0 ? parseNumber(fields[columns.low]) : null;
    const volume = columns.volume >= 0 ? parseNumber(fields[columns.volume]) : null;
    if (!date || !Number.isFinite(close) || close <= 0) {
      skippedRows++;
      continue;
    }
    if (Number.isFinite(high) && Number.isFinite(low) && (high < low || high <= 0 || low <= 0)) {
      skippedRows++;
      continue;
    }
    records.push({ date, open, high, low, close, volume, sourceRow: lineIndex + 1 });
  }

  if (records.length < TECHNICAL_ANALYSIS_LIMITS.minRows) {
    throw new Error("Fewer than 20 valid dated closing-price rows remain after validation.");
  }

  records.sort((a, b) => a.date.localeCompare(b.date) || a.sourceRow - b.sourceRow);
  const unique = [];
  let duplicateDatesRemoved = 0;
  for (const record of records) {
    if (unique.length && unique[unique.length - 1].date === record.date) {
      unique[unique.length - 1] = record;
      duplicateDatesRemoved++;
    } else {
      unique.push(record);
    }
  }

  if (unique.length < TECHNICAL_ANALYSIS_LIMITS.minRows) {
    throw new Error("At least 20 unique trading dates are required.");
  }

  return {
    rows: unique.map(({ sourceRow, ...record }) => record),
    skippedRows,
    duplicateDatesRemoved,
    delimiter: delimiter === "\t" ? "tab" : delimiter
  };
}

export function analyzeOhlcvRows(rows) {
  if (!Array.isArray(rows) || rows.length < TECHNICAL_ANALYSIS_LIMITS.minRows) {
    throw new Error("At least 20 valid rows are required.");
  }
  if (rows.length > TECHNICAL_ANALYSIS_LIMITS.maxRows) {
    throw new Error("A maximum of 5,000 rows can be analysed at once.");
  }
  const normalized = rows.map((row, index) => {
    const date = parseDate(row.date);
    const close = Number(row.close);
    if (!date || !Number.isFinite(close) || close <= 0) {
      throw new Error("Invalid date or close price at data row " + (index + 1) + ".");
    }
    return {
      date,
      open: row.open === null || row.open === undefined || row.open === "" ? null : Number(row.open),
      high: row.high === null || row.high === undefined || row.high === "" ? null : Number(row.high),
      low: row.low === null || row.low === undefined || row.low === "" ? null : Number(row.low),
      close,
      volume: row.volume === null || row.volume === undefined || row.volume === "" ? null : Number(row.volume)
    };
  }).sort((a, b) => a.date.localeCompare(b.date));

  const closes = normalized.map(row => row.close);
  const sma20 = movingAverage(closes, 20);
  const sma50 = movingAverage(closes, 50);
  const sma200 = movingAverage(closes, 200);
  const ema12 = exponentialMovingAverage(closes, 12);
  const ema26 = exponentialMovingAverage(closes, 26);
  const macdLine = closes.map((_, i) => ema12[i] === null || ema26[i] === null ? null : ema12[i] - ema26[i]);
  const firstMacdIndex = macdLine.findIndex(value => value !== null);
  const macdValues = firstMacdIndex < 0 ? [] : macdLine.slice(firstMacdIndex);
  const macdSignalTail = exponentialMovingAverage(macdValues, 9);
  const macdSignal = Array(normalized.length).fill(null);
  macdSignalTail.forEach((value, i) => { macdSignal[firstMacdIndex + i] = value; });
  const rsi14 = rsi(closes, 14);
  const bands = bollinger(closes, 20, 2);
  const atr14 = averageTrueRange(normalized, 14);

  const enrichedRows = normalized.map((row, i) => ({
    ...row,
    sma20: sma20[i],
    sma50: sma50[i],
    sma200: sma200[i],
    ema12: ema12[i],
    ema26: ema26[i],
    rsi14: rsi14[i],
    macd: macdLine[i],
    macdSignal: macdSignal[i],
    macdHistogram: macdLine[i] === null || macdSignal[i] === null ? null : macdLine[i] - macdSignal[i],
    bollingerMiddle: bands.middle[i],
    bollingerUpper: bands.upper[i],
    bollingerLower: bands.lower[i],
    atr14: atr14[i]
  }));

  const latest = enrichedRows[enrichedRows.length - 1];
  const previous = enrichedRows[enrichedRows.length - 2];
  const dailyChangePercent = previous.close === 0 ? null : ((latest.close - previous.close) / previous.close) * 100;
  const availableHistory = {
    sma20: latest.sma20 !== null,
    sma50: latest.sma50 !== null,
    sma200: latest.sma200 !== null,
    rsi14: latest.rsi14 !== null,
    macd: latest.macd !== null && latest.macdSignal !== null,
    bollinger: latest.bollingerUpper !== null,
    atr14: latest.atr14 !== null
  };

  return {
    rowCount: enrichedRows.length,
    startDate: enrichedRows[0].date,
    endDate: latest.date,
    latest,
    dailyChangePercent,
    availableHistory,
    rows: enrichedRows
  };
}

export function analyzeCsv(text) {
  const parsed = parseOhlcvCsv(text);
  return {
    ...analyzeOhlcvRows(parsed.rows),
    skippedRows: parsed.skippedRows,
    duplicateDatesRemoved: parsed.duplicateDatesRemoved,
    delimiter: parsed.delimiter
  };
}

export function buildIndicatorCsv(result) {
  if (!result || !Array.isArray(result.rows)) throw new Error("No analysis result is available.");
  const columns = [
    ["Date", "date"], ["Close", "close"], ["SMA 20", "sma20"], ["SMA 50", "sma50"],
    ["SMA 200", "sma200"], ["EMA 12", "ema12"], ["EMA 26", "ema26"], ["RSI 14", "rsi14"],
    ["MACD", "macd"], ["MACD Signal", "macdSignal"], ["MACD Histogram", "macdHistogram"],
    ["Bollinger Middle", "bollingerMiddle"], ["Bollinger Upper", "bollingerUpper"],
    ["Bollinger Lower", "bollingerLower"], ["ATR 14", "atr14"], ["Volume", "volume"]
  ];
  const quote = value => {
    const text = value === null || value === undefined ? "" : String(value);
    return '"' + text.replace(/"/g, '""') + '"';
  };
  return [
    columns.map(([label]) => quote(label)).join(","),
    ...result.rows.map(row => columns.map(([, key]) => quote(row[key])).join(","))
  ].join("\r\n");
}
