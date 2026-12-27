from html.parser import HTMLParser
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
                self.targets.append(value)

def report(message):
    ERRORS.append(message)

html_files = sorted(ROOT.rglob("*.html"))
for file in html_files:
    parser = Links()
    parser.feed(file.read_text(encoding="utf-8"))
    for value in parser.targets:
        parsed = urlparse(value)
        if parsed.scheme or parsed.netloc or value.startswith(("#", "data:")):
            continue
        path = parsed.path
        if not path:
            continue
        target = (file.parent / path).resolve()
        if target.is_dir():
            target = target / "index.html"
        if not target.exists() and not target.suffix:
            clean_route = target.with_suffix(".html")
            if clean_route.exists():
                target = clean_route
        if not target.exists():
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
                if scope not in published_counts:
                    report(f"Published profile {slug} must have rank_scope India or Global.")
                else:
                    published_counts[scope] += 1
                    if published_counts[scope] > 100:
                        report(f"{scope} directory exceeds its 100-profile limit.")

                normalized_name = " ".join(str(profile.get("name") or "").casefold().split())
                if normalized_name in published_names:
                    report(f"Duplicate published profile name: {profile.get('name')}")
                published_names.add(normalized_name)

                gender = profile.get("gender")
                if gender not in (None, "", "Male", "Female", "Not publicly disclosed"):
                    report(f"Published profile {slug} has an unsupported gender value: {gender}")

                rank_key = "rank_india_2026" if scope == "India" else "rank_global_2026"
                rank = profile.get(rank_key)
                if rank is not None and (not isinstance(rank, int) or rank < 1):
                    report(f"Published profile {slug} has an invalid {rank_key}.")
                route = ROOT / f"{slug}.html"
                if not route.exists():
                    report(f"Published profile {slug} is missing its static route: {route.name}")
                if profile.get("image"):
                    image = profile["image"]
                    if not all(image.get(key) for key in ("url", "credit", "license", "license_url", "source_url")):
                        report(f"Published profile {slug} has incomplete photo attribution/licence.")
except Exception as exc:
    report(f"data/billionaires.json is invalid: {exc}")

for json_file in (ROOT / "data/profile-schema.json", ROOT / "data/dossiers.json", ROOT / "data/companies.json"):
    try:
        json.loads(json_file.read_text(encoding="utf-8"))
        if json_file.name in ("dossiers.json", "companies.json") and not isinstance(json.loads(json_file.read_text(encoding="utf-8")), list):
            report(f"{json_file.relative_to(ROOT)} must contain an array.")
    except Exception as exc:
        report(f"{json_file.relative_to(ROOT)} is invalid: {exc}")

try:
    sitemap_root = ET.parse(ROOT / "sitemap.xml").getroot()
    sitemap_locs = {node.text for node in sitemap_root.findall("{http://www.sitemaps.org/schemas/sitemap/0.9}url/{http://www.sitemaps.org/schemas/sitemap/0.9}loc")}
    for profile in json.loads((ROOT / "data/billionaires.json").read_text(encoding="utf-8")):
        if profile.get("status") == "published":
            expected = f"https://richlist.pages.dev/{profile['slug']}"
            if expected not in sitemap_locs:
                report(f"Published profile {profile['slug']} is missing from sitemap.xml")
except Exception as exc:
    report(f"sitemap.xml is invalid: {exc}")

for required in (
    "privacy.html", "terms.html", "refund-cancellation.html", "contact.html",
    "membership.html", "account.html", "profile.html",
    "functions/api/auth/register.js", "functions/api/auth/password.js",
    "functions/_lib/local_auth.js", "migrations/0003_local_password_auth.sql",
    "scripts/test-password-auth.js",
    "functions/_lib/premium_compare.js", "functions/api/premium/compare.js",
    "scripts/test-premium-compare.js", "assets/premium.js",
    "data/dossiers.json", "data/companies.json", "migrations/0004_personal_watchlists.sql",
    "functions/_lib/premium_access.js", "functions/_lib/watchlists.js",
    "functions/api/premium/research.js", "functions/api/premium/watchlists/index.js",
    "functions/api/premium/watchlists/[watchlistId].js",
    "functions/api/premium/watchlists/[watchlistId]/items.js",
    "assets/research-modules.js", "scripts/test-watchlists.js"
):
    if not (ROOT / required).exists():
        report(f"Required page is missing: {required}")

if ERRORS:
    print("\n".join("ERROR: " + item for item in ERRORS))
    sys.exit(1)

print(f"Site check passed: {len(html_files)} HTML pages, profile records, licences, local links, JSON and sitemap are valid.")
