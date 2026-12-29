# RICHLIST feeds, embeds and Premium exports

## Free public tools

- RSS 2.0 routes: `/feed.xml`, with `list=world`, `india`, `madhya-pradesh`, `bhopal` or `all`.
- Feeds include published profiles, source links and dated estimates. RSS is a public syndication format, not a live personal-wealth price stream.
- Responsive iframe Embed Builder: `/embed.html`. It supports the four regional lists and published-profile view.
- Public ranking pages provide Share (native share sheet, with clipboard fallback), Print, RSS and Embed actions.
- Print is a page-level print view, not a bulk export entitlement. Full report and downloadable data packages belong to Premium.

## Premium downloads

- Endpoint: `/api/premium/exports`.
- Datasets: `profiles`, `dossiers`, `ownership` and multi-sheet `research`.
- Formats:
  - CSV (`.csv`)
  - Excel 2003 XML workbook (`.xls`)
  - Native Office Open XML workbook (`.xlsx`)
  - JSON (`.json`)
  - Full-package PDF via the Premium print-ready report; the user chooses **Save as PDF** in the browser print dialog. This is a browser-produced PDF, not a server-rendered PDF binary.
- Every file request goes through `requirePremium`: both `PREMIUM_FEATURES_LIVE` and `PREMIUM_REPORTS_LIVE` must be enabled; the user must be signed in; and the server must confirm an active paid Premium membership in RICHDB.
- The download centre appears only after the Premium overview endpoint confirms that the Reports module is available.
- Responses use attachment content disposition and `private, no-store` cache headers. CSV/spreadsheet cells are protected against formula injection.

## Release and access limitations

- Both Premium release flags remain OFF. This implementation does not turn on checkout, billing or paid access. Until the existing launch gates are deliberately released, the server returns HTTP 503 and no user can download the Premium package.
- Public RSS, embed and ranking pages are intended for publicly published profile information. The Premium API protects the downloadable reports and export routes.
- **The source JSON assets remain publicly retrievable:** `data/billionaires.json`, `data/dossiers.json` and `data/companies.json` are still static Pages assets used by public pages and the Embed Builder. Therefore, the Premium endpoint itself is gated, but strict confidentiality of the underlying full dataset is not achieved. Preventing direct retrieval requires moving those datasets behind a protected data service and adapting the public pages / free embed to return only the approved public subset. No source files were moved or deleted in this change.
