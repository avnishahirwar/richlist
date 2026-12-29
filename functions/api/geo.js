const COUNTRY_CURRENCY = Object.freeze({
  IN: "INR", US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", NZ: "NZD",
  JP: "JPY", CN: "CNY", SG: "SGD", HK: "HKD", KR: "KRW", TW: "TWD",
  CH: "CHF", LI: "CHF", AE: "AED", SA: "SAR", QA: "QAR", KW: "KWD",
  BH: "BHD", OM: "OMR", BR: "BRL", MX: "MXN", ZA: "ZAR", NG: "NGN",
  KE: "KES", EG: "EGP", GH: "GHS", ID: "IDR", MY: "MYR", TH: "THB",
  PH: "PHP", VN: "VND", PK: "PKR", BD: "BDT", LK: "LKR", NP: "NPR",
  TR: "TRY", IL: "ILS", RU: "RUB", SE: "SEK", NO: "NOK", DK: "DKK",
  IS: "ISK", PL: "PLN", CZ: "CZK", HU: "HUF", RO: "RON", BG: "EUR",
  UA: "UAH", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN",
  DE: "EUR", FR: "EUR", IT: "EUR", ES: "EUR", PT: "EUR", NL: "EUR",
  BE: "EUR", AT: "EUR", FI: "EUR", GR: "EUR", CY: "EUR", MT: "EUR",
  LU: "EUR", SK: "EUR", SI: "EUR", EE: "EUR", LV: "EUR", LT: "EUR",
  HR: "EUR", IE: "EUR"
});

export async function onRequestGet(context) {
  const rawCountry = String(context.request.cf?.country || "").toUpperCase();
  const country = /^[A-Z]{2}$/.test(rawCountry) && rawCountry !== "XX"
    ? rawCountry
    : null;

  return new Response(JSON.stringify({
    country,
    suggestedCurrency: country ? (COUNTRY_CURRENCY[country] || null) : null
  }), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}
