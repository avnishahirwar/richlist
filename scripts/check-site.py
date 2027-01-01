from html.parser import HTMLParser
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse
import json
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ERRORS = []

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.targets = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        for key in ("href", "src"):
            value = attrs.get(key)
            if value:
                self.targets.append((tag.lower(), key, value))

def report(message):
    ERRORS.append(message)

html_files = sorted(ROOT.rglob("*.html"))
for file in html_files:
    parser = Links()
    parser.feed(file.read_text(encoding="utf-8"))
    for tag, attribute, value in parser.targets:
        parsed = urlparse(value)
        if parsed.scheme or parsed.netloc or value.startswith(("#", "data:")):
            continue
        path = parsed.path
        if not path:
            continue
        # Legacy Hindi anchors are redirected to English routes by Pages middleware
        # and removed from the delivered HTML; they are intentionally not static files.
        if tag == "a" and attribute == "href":
            segments = [part for part in path.replace("\\", "/").split("/") if part not in ("", ".")]
            while segments and segments[0] == "..":
                segments.pop(0)
            if segments and segments[0].lower() == "hi":
                continue
        # A leading slash is a site-root path, not a filesystem-root path.
        target = ((ROOT / path.lstrip("/")) if path.startswith("/") else (file.parent / path)).resolve()
        if target.is_dir():
            target = target / "index.html"
        if not target.exists() and not target.suffix:
            clean_route = target.with_suffix(".html")
            if clean_route.exists():
                target = clean_route
        if not target.exists():
            # Retired Hindi URLs are intentionally kept as inbound link targets:
            # Cloudflare Pages middleware permanently redirects /hi/... to the
            # English canonical route. Validate that the redirect destination
            # exists instead of requiring the removed Hindi file to exist.
            try:
                relative_target = target.relative_to(ROOT)
            except ValueError:
                relative_target = None
            if relative_target and relative_target.parts and relative_target.parts[0] == "hi":
                english_target = ROOT.joinpath(*relative_target.parts[1:])
                if english_target.is_dir():
                    english_target = english_target / "index.html"
                if not english_target.exists() and not english_target.suffix:
                    clean_route = english_target.with_suffix(".html")
                    if clean_route.exists():
                        english_target = clean_route
                if not english_target.exists():
                    report(f"{file.relative_to(ROOT)} references a retired Hindi route without an English redirect destination: {value}")
                continue
            report(f"{file.relative_to(ROOT)} references missing local asset/page: {value}")

try:
    profiles = json.loads((ROOT / "data/billionaires.json").read_text(encoding="utf-8"))
    if not isinstance(profiles, list):
        report("data/billionaires.json must contain an array.")
    else:
        slugs = set()
        published_counts = {"India": 0, "Global": 0}
        published_names = set()
        for profile in profiles:
            slug = profile.get("slug")
            if not slug or slug in slugs:
                report(f"Missing or duplicate profile slug: {slug}")
            slugs.add(slug)
            if profile.get("status") == "published":
                if not profile.get("name") or not profile.get("sources"):
                    report(f"Published profile {slug} needs a name and sources.")

                scope = profile.get("rank_scope")
                is_unranked_business_profile = profile.get("directory_classification") == "public_business_leader"
                if scope not in published_counts and not is_unranked_business_profile:
                    report(f"Published profile {slug} must have rank_scope India or Global.")
                if is_unranked_business_profile and scope in published_counts:
                    report(f"Unranked business profile {slug} must not declare a wealth-ranking scope.")

                normalized_name = " ".join(str(profile.get("name") or "").casefold().split())
                if normalized_name in published_names:
                    report(f"Duplicate published profile name: {profile.get('name')}")
                published_names.add(normalized_name)

                gender = profile.get("gender")
                if gender not in (None, "", "Male", "Female", "Not publicly disclosed"):
                    report(f"Published profile {slug} has an unsupported gender value: {gender}")

                history = profile.get("net_worth_history") or []
                if not isinstance(history, list):
                    report(f"Published profile {slug} net_worth_history must be an array.")
                else:
                    previous_timestamp = None
                    history_currency = None
                    history_unit = None
                    for point in history:
                        if not isinstance(point, dict):
                            report(f"Published profile {slug} has a non-object net-worth history point.")
                            continue
                        required_history_fields = ("as_of", "value", "unit", "currency", "source_name", "source_url")
                        if any(not point.get(field) for field in required_history_fields):
                            report(f"Published profile {slug} has an incomplete net-worth history point.")
                            continue
                        try:
                            timestamp = datetime.fromisoformat(str(point["as_of"]).replace("Z", "+00:00"))
                            if timestamp.tzinfo is None:
                                report(f"Published profile {slug} history timestamps must include a timezone.")
                            if previous_timestamp is not None and timestamp <= previous_timestamp:
                                report(f"Published profile {slug} history points must be strictly chronological.")
                            previous_timestamp = timestamp
                        except (TypeError, ValueError):
                            report(f"Published profile {slug} has an invalid ISO 8601 history timestamp.")
                        if not isinstance(point.get("value"), (int, float)) or point.get("value") < 0:
                            report(f"Published profile {slug} has an invalid net-worth history value.")
                        if point.get("unit") not in ("million", "billion", "trillion"):
                            report(f"Published profile {slug} has an unsupported net-worth history unit.")
                        if not str(point.get("source_url", "")).startswith("https://"):
                            report(f"Published profile {slug} history source_url must use HTTPS.")
                        if history_currency is None:
                            history_currency = point.get("currency")
                            history_unit = point.get("unit")
                        elif point.get("currency") != history_currency or point.get("unit") != history_unit:
                            report(f"Published profile {slug} history points must use one currency and unit.")
                    if history and isinstance(history[-1], dict) and history[-1].get("as_of", "")[:10] != profile.get("as_of_date"):
                        report(f"Published profile {slug} latest history date must match as_of_date.")

                rank_key = "rank_india_2026" if scope == "India" else "rank_global_2026" if scope == "Global" else None
                rank = profile.get(rank_key) if rank_key else None
                if rank_key and rank is not None and (type(rank) is not int or rank < 1):
                    report(f"Published profile {slug} has an invalid {rank_key}.")
                if scope in published_counts and type(rank) is int and 1 <= rank <= 100:
                    published_counts[scope] += 1
                    if published_counts[scope] > 100:
                        report(f"{scope} Top 100 directory exceeds its 100-profile limit.")
                if is_unranked_business_profile and any(profile.get(key) is not None for key in ("rank_global_2026", "rank_india_2026")):
                    report(f"Unranked business profile {slug} must not contain global or India wealth ranks.")

                regional = profile.get("regional_rankings") or {}
                if not isinstance(regional, dict):
                    report(f"Published profile {slug} regional_rankings must be an object.")
                else:
                    for regional_key in ("madhya_pradesh_2026", "bhopal_2026"):
                        regional_rank = regional.get(regional_key)
                        if regional_rank is not None and (type(regional_rank) is not int or regional_rank < 1):
                            report(f"Published profile {slug} has an invalid regional rank: {regional_key}.")

                if "compare_eligible" in profile and type(profile["compare_eligible"]) is not bool:
                    report(f"Published profile {slug} compare_eligible must be a boolean.")

                route = ROOT / f"{slug}.html"
                if not route.exists():
                    report(f"Published profile {slug} is missing its English static route: {route.name}")
                if profile.get("image"):
                    image = profile["image"]
                    if not all(image.get(key) for key in ("url", "credit", "license", "license_url", "source_url")):
                        report(f"Published profile {slug} has incomplete photo attribution/licence.")
except Exception as exc:
    report(f"data/billionaires.json is invalid: {exc}")

for json_file in (ROOT / "data/profile-schema.json", ROOT / "data/dossiers.json", ROOT / "data/companies.json", ROOT / "data/sec-issuers.json", ROOT / "data/sec-filings.json"):
    try:
        json.loads(json_file.read_text(encoding="utf-8"))
        if json_file.name in ("dossiers.json", "companies.json", "sec-issuers.json") and not isinstance(json.loads(json_file.read_text(encoding="utf-8")), list):
            report(f"{json_file.relative_to(ROOT)} must contain an array.")
    except Exception as exc:
        report(f"{json_file.relative_to(ROOT)} is invalid: {exc}")

try:
    sitemap_root = ET.parse(ROOT / "sitemap.xml").getroot()
    sitemap_path = ROOT / "sitemap.xml"
    sitemap_text = sitemap_path.read_text(encoding="utf-8")
    sitemap_namespace = "http://www.sitemaps.org/schemas/sitemap/0.9"
    image_namespace = "http://www.google.com/schemas/sitemap-image/1.1"
    if not sitemap_text.startswith('<?xml version="1.0" encoding="UTF-8"?>'):
        report("sitemap.xml must begin with a UTF-8 XML declaration.")
    if sitemap_root.tag != "{" + sitemap_namespace + "}urlset":
        report("sitemap.xml root must be the standard sitemap urlset element.")
    if image_namespace not in sitemap_text:
        report("sitemap.xml must declare the Google image sitemap namespace.")
    sitemap_url_nodes = sitemap_root.findall("{" + sitemap_namespace + "}url")
    sitemap_loc_nodes = [node.find("{" + sitemap_namespace + "}loc") for node in sitemap_url_nodes]
    all_sitemap_locs = [node.text.strip() for node in sitemap_loc_nodes if node is not None and node.text and node.text.strip()]
    if len(all_sitemap_locs) != len(sitemap_loc_nodes):
        report("Every sitemap url entry must contain a non-empty loc element.")
    if len(all_sitemap_locs) != len(set(all_sitemap_locs)):
        report("sitemap.xml must not contain duplicate loc URLs.")
    if len(all_sitemap_locs) > 50000:
        report("sitemap.xml exceeds the 50,000 URL limit.")
    if sitemap_path.stat().st_size > 50 * 1024 * 1024:
        report("sitemap.xml exceeds the 50 MB uncompressed size limit.")
    for sitemap_url in all_sitemap_locs:
        parsed_sitemap_url = urlparse(sitemap_url)
        if parsed_sitemap_url.scheme != "https" or parsed_sitemap_url.netloc != "richlist.pages.dev" or parsed_sitemap_url.query or parsed_sitemap_url.fragment:
            report(f"sitemap.xml contains a non-canonical or off-host URL: {sitemap_url}")

    robots_path = ROOT / "robots.txt"
    robots_lines = [line.strip() for line in robots_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    if not any(line.lower() == "allow: /" for line in robots_lines):
        report("robots.txt must allow crawling of the site root.")
    if not any(line.lower() == "sitemap: https://richlist.pages.dev/sitemap.xml" for line in robots_lines):
        report("robots.txt must declare the canonical RICHLIST sitemap URL.")
    if any(line.lower() == "disallow: /sitemap.xml" for line in robots_lines):
        report("robots.txt must not block the sitemap URL.")

    headers_lines = (ROOT / "_headers").read_text(encoding="utf-8").splitlines()
    def get_static_header_block(route):
        try:
            start = next(index for index, line in enumerate(headers_lines) if line.strip() == route)
        except StopIteration:
            return []
        block = []
        for line in headers_lines[start + 1:]:
            if not line.strip():
                break
            block.append(line.strip().lower())
        return block

    required_static_headers = {
        "/assets/*": (
            "cache-control: public, max-age=86400, stale-while-revalidate=604800",
        ),
        "/assets/library/people/*": (
            "! cache-control",
            "cache-control: public, max-age=31536000, immutable",
        ),
        "/assets/*.js": (
            "! cache-control",
            "cache-control: public, max-age=31536000, immutable",
        ),
        "/assets/*.mjs": (
            "! cache-control",
            "cache-control: public, max-age=31536000, immutable",
        ),
        "/styles.css": (
            "! cache-control",
            "cache-control: public, max-age=31536000, immutable",
        ),
        "/app.js": (
            "! cache-control",
            "cache-control: public, max-age=31536000, immutable",
        ),
        "/data/*": (
            "cache-control: public, max-age=300, stale-while-revalidate=600",
        ),
        "/sitemap.xml": (
            "content-type: application/xml; charset=utf-8",
            "cache-control: public, max-age=300, s-maxage=300",
            "x-content-type-options: nosniff"
        ),
        "/robots.txt": (
            "content-type: text/plain; charset=utf-8",
            "cache-control: public, max-age=300, s-maxage=300",
            "x-content-type-options: nosniff"
        )
    }
    for route, required_headers in required_static_headers.items():
        actual_headers = get_static_header_block(route)
        if not actual_headers:
            report(f"_headers is missing an explicit static response header block for {route}.")
        for required_header in required_headers:
            if required_header not in actual_headers:
                report(f"_headers {route} block is missing: {required_header}")
    header_route_positions = {
        line.strip(): index for index, line in enumerate(headers_lines) if line.strip().startswith("/")
    }
    for versioned_route in ("/assets/library/people/*", "/assets/*.js", "/assets/*.mjs"):
        if header_route_positions.get(versioned_route, -1) <= header_route_positions.get("/assets/*", -1):
            report(f"The versioned cache rule for {versioned_route} must follow /assets/* so it can detach and replace Cache-Control.")
    sitemap_locs = {node.text for node in sitemap_root.findall("{http://www.sitemaps.org/schemas/sitemap/0.9}url/{http://www.sitemaps.org/schemas/sitemap/0.9}loc")}
    if any("/hi/" in value or value.endswith("/hi") for value in sitemap_locs):
        report("English-only sitemap must not contain Hindi routes.")
    if (ROOT / "hi").exists():
        report("English-only release must not contain a published hi/ directory.")
    for profile in json.loads((ROOT / "data/billionaires.json").read_text(encoding="utf-8")):
        if profile.get("status") == "published":
            expected = f"https://richlist.pages.dev/{profile['slug']}"
            if expected not in sitemap_locs:
                report(f"Published profile {profile['slug']} is missing from sitemap.xml")
    for expected_page in (
        "https://richlist.pages.dev/global-top-100.html",
        "https://richlist.pages.dev/india-top-100.html",
        "https://richlist.pages.dev/madhya-pradesh-top-100.html",
        "https://richlist.pages.dev/bhopal-top-100.html",
        "https://richlist.pages.dev/compare.html",
        "https://richlist.pages.dev/today.html",
    ):
        # .html source files redirect to clean routes; sitemaps must list only final canonical URLs.
        clean_page = expected_page[:-5] if expected_page.endswith(".html") else expected_page
        if clean_page not in sitemap_locs:
            report(f"Important canonical landing page is missing from sitemap.xml: {clean_page}")
        if expected_page.endswith(".html") and expected_page in sitemap_locs:
            report(f"Redirecting .html URL must not appear in sitemap.xml: {expected_page}")
except Exception as exc:
    report(f"sitemap.xml is invalid: {exc}")

for required in (
    "privacy.html", "terms.html", "refund-cancellation.html", "contact.html",
    "membership.html", "account.html", "profile.html",
    "functions/api/auth/register.js", "functions/api/auth/password.js",
    "functions/_lib/local_auth.js", "migrations/0003_local_password_auth.sql",
    "scripts/test-password-auth.js", "assets/age.js", "scripts/test-age.js",
    "functions/_lib/premium_compare.js", "functions/api/premium/compare.js",
    "scripts/test-premium-compare.js", "assets/premium.js",
    "data/dossiers.json", "data/companies.json", "migrations/0004_personal_watchlists.sql",
    "functions/_lib/premium_access.js", "functions/_lib/watchlists.js",
    "functions/api/premium/research.js", "functions/api/premium/watchlists/index.js",
    "functions/api/premium/watchlists/[watchlistId].js",
    "functions/api/premium/watchlists/[watchlistId]/items.js",
    "assets/research-modules.js", "scripts/test-watchlists.js",
    "scripts/update-sec-filings.js", "scripts/test-sec-filings.js",
    "workers/richlist-sec-filings.js", "scripts/test-cloudflare-sec-filings.js", "scripts/test-geo-rankings.js",
    ".github/workflows/sec-filings-refresh.yml",
    "global-top-100.html", "india-top-100.html", "madhya-pradesh-top-100.html", "bhopal-top-100.html",
    "compare.html", "assets/compare.js", "technical-analysis.html",
    "assets/technical-analysis.js", "assets/technical-analysis-core.js", "scripts/test-technical-analysis.js", "scripts/test-technical-analysis-ui.js",
    "today.html", "assets/today.js", "assets/today-data.js", "data/today-movers.json", "scripts/test-today-dashboard.js",
    "assets/countries.js", "data/countries-195.json", "scripts/test-country-directory.js",
    "functions/api/premium/technical-analysis.js",
    "admin.html", "assets/admin.js", "assets/admin.css", "assets/library/README.md",
    "functions/_middleware.js", "functions/_lib/admin.js", "functions/_lib/editor-validation.js",
    "functions/api/admin/records.js", "functions/api/admin/drafts.js", "functions/api/admin/draft-review.js",
    "functions/api/admin/drafts-export.js", "functions/api/admin/assets.js", "functions/api/admin/metrics.js",
    "migrations/0006_editor_assets_metrics.sql", "scripts/audit-intelligence-quality.js",
    "scripts/test-editor-system.js", ".github/workflows/intelligence-quality.yml", "docs/ADMIN-DATA-GOVERNANCE.md"
):
    if not (ROOT / required).exists():
        report(f"Required page is missing: {required}")

if ERRORS:
    print("\n".join("ERROR: " + item for item in ERRORS))
    sys.exit(1)

print(f"Site check passed: {len(html_files)} HTML pages, profile records, licences, local links, JSON, sitemap XML, robots.txt and delivery headers are valid.")
