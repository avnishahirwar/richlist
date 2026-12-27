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
        target = (file.parent / path).resolve() if not path.startswith("/") else (ROOT / path.lstrip("/")).resolve()
        if target.is_dir():
            target = target / "index.html"
        if not target.exists():
            report(f"{file.relative_to(ROOT)} references missing local asset/page: {value}")

try:
    json.loads((ROOT / "data/billionaires.json").read_text(encoding="utf-8"))
except Exception as exc:
    report(f"data/billionaires.json is invalid: {exc}")

try:
    ET.parse(ROOT / "sitemap.xml")
except Exception as exc:
    report(f"sitemap.xml is invalid: {exc}")

for policy in ("privacy.html", "terms.html", "refund-cancellation.html", "contact.html"):
    path = ROOT / policy
    if not path.exists():
        report(f"Required policy/contact page is missing: {policy}")

if ERRORS:
    print("\n".join("ERROR: " + item for item in ERRORS))
    sys.exit(1)

print(f"Site check passed: {len(html_files)} HTML pages, local references, JSON and sitemap are valid.")
