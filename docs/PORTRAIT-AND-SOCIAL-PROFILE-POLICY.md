# RICHLIST Portrait, Source and Social Profile Policy

## Portrait image requirements

RICHLIST uses a first-party portrait asset only when the image is reasonably matched to the exact person or the expressly named principal of a family/group profile and the source grants a reusable licence or is demonstrably public domain.

Before publication, each portrait record must include:
- a precise Commons source page and the original file URL;
- creator/photographer credit;
- the licence name and direct licence URL;
- useful alt text describing the identifiable public context without inventing details;
- the first-party asset path, WebP MIME type, byte size and SHA-256 checksum;
- a note that the image was resized proportionally and converted to WebP without face alteration.

The production page serves the first-party WebP copy from `assets/library/people/<slug>/portrait.webp`. External editorial images from Forbes, Bloomberg, Hurun, Google or other publishers are not copied or hotlinked merely because they are visible in search results. A search result or Knowledge Panel is a discovery source, not a reuse licence.

A missing or unsuitable portrait remains an honest initials placeholder. Do not invent an image URL, use an unrelated namesake, or imply that all profiles have photographs.

## Social profile links

A social URL is clickable only when it:
1. uses HTTPS and the host matches the stated platform;
2. matches the person or profile represented by the record;
3. matches the corresponding record in `public_reference_sources`;
4. carries a transparent status.

Use `verified` only with direct official/primary evidence and a dated review. Use `reported` for a plausible third-party attribution that is not independently confirmed. Use `not_verified` when identity is uncertain, and `research_pending` when no person-specific check is complete. Do not show the latter two as clickable social icons.

Family/group profiles must not inherit one member's personal social account as an account for every family member.

## Build and quality controls

The static sync script updates both English and Hindi profile pages. It adds reviewed source links, renders available social icons beneath portraits, preserves photo credit/licence links, and places first-party image URLs into Open Graph, Twitter and JSON-LD metadata.

The deployment sequence is:
1. materialize eligible portraits into first-party WebP files;
2. sync static English/Hindi profile HTML and social icons;
3. regenerate SEO metadata and the image sitemap;
4. run profile, portrait, source-link, SEO and site validation;
5. commit the generated assets and content.

The image inventory and the SEO image sitemap must match the actual rendered HTML. A successful build or CI run is not evidence of production deployment; verify the Cloudflare Pages production deployment and live profile pages separately.


## Media mentions and public coverage

A profile's media-mentions section is a source index, not an endorsement. Each entry must carry a publisher, exact page title, direct HTTPS URL, a publication date where one is supplied, a mention type, a dated review marker, and an evidence label. Use `reported` for source references that have not been independently checked end-to-end; do not call them verified merely because a citation was present in an earlier research note. Include only material that names or clearly profiles the person or expressly includes them in a ranking. Keep article summaries original and brief; do not republish article text, photographs, paywalled content, or proprietary ranking tables. Exclude social-media rumours, unrelated namesakes, sponsored promotion without disclosure, and company-only pages that do not materially mention the individual. A missing record means no eligible item has been recorded, not that no coverage exists.

## Personal vehicles and vessels

Use the personal-assets schema for cars, aircraft, yachts and cruise ships. Record a cruise ship only when an identifiable vessel and a source-supported personal/family/company ownership, charter or use relationship is documented. Do not relabel a yacht as a cruise ship or infer a person's asset from their company's fleet. Preserve the distinction between ownership, family ownership, company ownership, leasing, chartering and use-only association. When evidence is absent, leave the array empty and show the "not yet publicly sourced" state rather than implying no asset exists.


## Separate reference registries

The five mandatory discovery categories (Wikipedia, Facebook, Instagram, Google Knowledge Panel and official website) stay in `public_reference_sources`. Individual social-account URLs and account-level identity evidence belong in `social_reference_sources`. Do not mix LinkedIn or X account URLs into the five-category registry. Every clickable `social_profiles` entry must match an account-level record by exact platform and URL. Use `reported` until the account identity is supported but the platform badge itself has not been independently checked; never infer platform verification from a name, follower count or search snippet.

