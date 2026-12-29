# RICHLIST regional rankings and market charts

**Research status date:** 29 December 2026  
**Repository:** `avnishahirwar/richlist`  
**Production site:** https://richlist.pages.dev

## Verified list coverage

These are the current published, source-reviewed profile counts in `data/billionaires.json`. The four regions overlap; the same person can appear in more than one list.

| Ranking | Verified published profiles | Target |
| --- | ---: | ---: |
| World | 54 | 100 |
| India | 34 | 100 |
| Madhya Pradesh | 12 | 100 |
| Bhopal | 6 | 100 |

A page labelled “Top 100” is a 100-slot research target, not evidence that all 100 people have been verified. Do not fill remaining slots with guessed names, private wealth estimates, company valuations attributed to individuals, or unverified social profiles. Keep the current count and the remaining research gap visible.

## Source hierarchy and valuation dates

- **World:** use the Forbes Real-Time Billionaires page as an external reference. Forbes says listed public holdings update every five minutes while the relevant stock markets are open, with a 15-minute stock-price delay; fortunes materially tied to private companies are updated once daily. This is a third-party estimate, not a streaming personal balance sheet. RICHLIST links to the live source rather than claiming to operate a Forbes-equivalent feed: https://tollbit.forbes.com/real-time-billionaires/
- **India:** the current RICHLIST India profiles carry the valuation dates and publisher links stored on each record; a 2026 India ranking snapshot is not a real-time wealth feed. Retain the date on each profile and do not mix valuation dates without a visible note.
- **Madhya Pradesh and Bhopal:** the regional list uses public ranking/reporting and company disclosures where available. Public reporting based on the 2026 Hurun list identifies only a small number of regional names and published fortunes; it does not provide a verifiable 100-person list for either geography. Cross-check personal wealth independently and do not derive it from turnover, market capitalisation, family assets or an executive role.

Useful public references:
- Forbes real-time methodology: https://tollbit.forbes.com/real-time-billionaires/
- Fortune India 2026 rich list: https://www.fortuneindia.com/long-reads/india-rich-list-2026-top-100-richest-indians-and-their-net-worth/128xxx (verify the canonical publisher URL before adding it to profile citations)
- Hurun 2026 MP reporting: https://www.jagran.com/madhya-pradesh/indore-vinod-agarwal-becomes-richest-person-in-madhya-pradesh-hurun-india-rich-list-2026-xxxxxxx.html (replace this reference with the exact article URL stored on the source-backed profile before publication)

## Charts and market data

The four English and four Hindi regional pages contain two separate visualization layers:

1. **Wealth snapshot bars:** sourced third-party net-worth estimates, with each valuation date and family-estimate scope preserved. These are point-in-time comparisons. A historical net-worth line should appear only after at least two comparable, source-linked observations exist for the same person, currency, unit and valuation scope.
2. **Listed-company market chart:** TradingView's official Advanced Real-Time Chart web component is used as an interactive stock-market reference:
   - World: `NASDAQ:TSLA` — Tesla, Inc.
   - India: `NSE:RELIANCE` — Reliance Industries Limited
   - Madhya Pradesh: `NSE:DBL` — Dilip Buildcon Limited
   - Bhopal: `NSE:DBCORP` — DB Corp Limited

The listed-company charts show the company's traded share price, **not** the named person's net worth or personal shareholding value. Availability and delays depend on the exchange and provider. The widget is lazy-loaded and retains a direct TradingView link if the embed cannot load.

Official TradingView documentation:
- Advanced Chart: https://www.tradingview.com/widget-docs/widgets/charts/advanced-chart/
- Web Component setup and embedding: https://www.tradingview.com/widget-docs/tutorials/web-components/configuring/
- Advanced Chart widget element: https://www.tradingview.com/widget-docs/whats-new/

## Remaining work

- Continue source-by-source research for the 46 missing World entries, 66 missing India entries, 88 missing Madhya Pradesh entries and 94 missing Bhopal entries. Counts are target gaps, not a claim that all candidates are known.
- For every new person, require identity evidence, region qualification, a dated wealth estimate where published, currency/unit, wealth scope, and source links. Where individual wealth is not public, show “Not independently published” and do not rank by guessed money values.
- Add a net-worth time series only when the source publishes repeat comparable observations. Do not generate a synthetic daily series by copying a stale annual estimate.
- Test the external chart in a real browser on desktop and mobile, including blocked-script fallback. Automated repository tests check configuration and disclosures, not successful third-party rendering.
- Never enable paid reports, subscription checkout or payment flags as part of this ranking/chart work.
