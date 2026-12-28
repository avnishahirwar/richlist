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
