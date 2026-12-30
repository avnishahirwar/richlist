# India Top 100 — public profile research coverage

**Research snapshot:** 30 December 2026  
**Dataset:** `data/billionaires.json`, cross-referenced with `data/forbes-india-rich-list-2026.json`  
**Scope:** the 100 entries in the 2026 Forbes India list; source ranks remain the publisher's ranks, not RICHLIST personal net-worth ranks.

## Coverage snapshot

| Field | Profiles with a populated source-backed record |
|---|---:|
| Portrait | 25 / 100 |
| Portrait stored on RICHLIST as first-party WebP | 25 / 100 |
| Verified exact date of birth | 20 / 100 |
| Dated reported age (not an exact DOB) | 73 / 100 |
| Education | 30 / 100 |
| Reported car associations | 7 / 100 |
| Yacht / ship associations | 1 / 100 |
| Aircraft associations | 1 / 100 |
| Mansion / property association | 1 / 100 |
| Public adult family details | 6 / 100 |
| Historical / public-record timeline | 100 / 100 |
| Media / ranking references | 100 / 100 |
| Social-profile links recorded | 2 / 100 |
| Social accounts with independently verified platform badges | 0 / 100 |
| Official-website reference register entries | 40 / 100 |

Coverage counts describe records, not completeness or endorsement. A profile may have a reported association without proof of current legal ownership. An official company website is a corporate source, not automatically a personal website for the individual.

## Portrait additions in this research pass

Four individual profiles were enriched with Wikimedia Commons photographs and then imported as locally hosted WebP assets:

| Profile | Commons source | Credit | Licence |
|---|---|---|---|
| Venu Srinivasan | https://commons.wikimedia.org/wiki/File:Venu_Srinivasan.jpg | World Economic Forum / Matthew Jordaan | CC BY-SA 2.0 |
| M. A. Yusuff Ali | https://commons.wikimedia.org/wiki/File:M._A._Yusuff_Ali.jpg | KM Adhil | CC BY-SA 4.0 |
| Joy Alukkas | https://commons.wikimedia.org/wiki/File:Joy_Alukkas.jpg | Ratook | CC0 1.0 |
| Anand Mahindra | https://commons.wikimedia.org/wiki/File:Anand_Mahindra.jpg | Nikitamnm | CC BY-SA 3.0 |

The original file URL, Commons file page, creator credit, licence URL, alt text, checksum, and transformation note are stored with each profile's image record. The portrait importer generated full, 128px and 320px WebP variants and preserved existing portrait assets. Image pixels were not retouched or altered; the files were resized and converted for delivery.

## Evidence and publication rules

- Exact birth dates are displayed only when a source explicitly supports the date and the profile is marked verified.
- A publisher-reported age is shown only with its own source and an as-of date; it is not converted into a fabricated date of birth.
- Reported vehicles, yachts, aircraft and properties are labelled as reported associations unless current legal ownership is independently documented.
- Family-wealth entries must not inherit one person's DOB, age, private assets or personal social accounts.
- Do not publish personal social URLs as official based solely on matching names or third-party snippets. A platform verification badge requires its own dated evidence.
- Do not treat corporate pages, company social accounts or employer pages as the person's personal website or account.
- Do not use press photographs in production unless a reusable licence or documented permission is recorded. Search previews alone do not establish reuse rights.
- Unknown information remains “Not publicly disclosed” or research pending. Do not fill gaps with guesses.

## Remaining research gaps

The largest gaps are licensed portraits, education records, verified personal social links, and independently sourced personal-asset associations. In this snapshot, assets are reported for only a small subset of profiles; the absence of a record does not mean a person owns no such asset. The research queue should prioritize primary company biographies, regulatory filings, government records, reputable reporting with claim-specific evidence, and licensed Commons/official images.

## Related implementation

- Repository: https://github.com/avnishahirwar/richlist
- Production website: https://richlist.pages.dev/
- India directory: https://richlist.pages.dev/india-top-100.html
- Hindi India directory: https://richlist.pages.dev/hi/india-top-100.html
- Portrait asset workflow: `.github/workflows/materialize-portraits.yml`
- Importer: `scripts/materialize-portraits.js`
