import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const directory = path.join(ROOT, "assets", "seo");
fs.mkdirSync(directory, { recursive: true });

const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title desc">',
  '<title id="title">RICHLIST — Global Billionaire Intelligence</title>',
  '<desc id="desc">Know the wealth. Discover the business. Understand the empire.</desc>',
  '<defs>',
  '<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#080d16"/><stop offset="1" stop-color="#121b2b"/></linearGradient>',
  '<linearGradient id="gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f3dc9d"/><stop offset="1" stop-color="#b88b43"/></linearGradient>',
  '<radialGradient id="glow"><stop offset="0" stop-color="#d9b66e" stop-opacity=".22"/><stop offset="1" stop-color="#d9b66e" stop-opacity="0"/></radialGradient>',
  '</defs>',
  '<rect width="1200" height="630" fill="url(#bg)"/>',
  '<circle cx="970" cy="300" r="370" fill="url(#glow)"/>',
  '<g fill="none" stroke="#d9b66e" stroke-opacity=".16" stroke-width="1">',
  '<path d="M730 0V630M810 0V630M890 0V630M970 0V630M1050 0V630M1130 0V630"/>',
  '<path d="M700 90H1200M700 170H1200M700 250H1200M700 330H1200M700 410H1200M700 490H1200M700 570H1200"/>',
  '<circle cx="950" cy="315" r="205"/><circle cx="950" cy="315" r="145"/><circle cx="950" cy="315" r="85"/>',
  '</g>',
  '<path d="M0 520H1200" stroke="#d9b66e" stroke-opacity=".35"/>',
  '<rect x="90" y="96" width="8" height="300" rx="4" fill="url(#gold)"/>',
  '<text x="135" y="230" font-family="DejaVu Sans, Arial, sans-serif" font-size="104" font-weight="700" letter-spacing="5" fill="#f5f1e7">RICH<tspan fill="url(#gold)">LIST</tspan></text>',
  '<text x="140" y="290" font-family="DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="600" letter-spacing="4" fill="#d9b66e">GLOBAL BILLIONAIRE INTELLIGENCE</text>',
  '<text x="140" y="370" font-family="DejaVu Sans, Arial, sans-serif" font-size="27" fill="#e6e9ef">Know the wealth.</text>',
  '<text x="140" y="415" font-family="DejaVu Sans, Arial, sans-serif" font-size="27" fill="#e6e9ef">Discover the business.</text>',
  '<text x="140" y="460" font-family="DejaVu Sans, Arial, sans-serif" font-size="27" fill="#e6e9ef">Understand the empire.</text>',
  '<text x="140" y="572" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" letter-spacing="2" fill="#aab3c2">SOURCE-LED WEALTH • BUSINESS • OWNERSHIP RESEARCH</text>',
  '</svg>'
].join("\n");

const svgPath = path.join(directory, "richlist-social-card.svg");
const pngPath = path.join(directory, "richlist-social-card.png");
fs.writeFileSync(svgPath, svg + "\n");

const result = spawnSync("magick", [
  "-background", "#080d16", "-density", "144", svgPath,
  "-resize", "1200x630!", "-strip", "-define", "png:compression-level=9", pngPath
], { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });

if (result.error) throw result.error;
if (result.status !== 0) throw new Error(String(result.stderr || result.stdout || "ImageMagick social image generation failed"));

const png = fs.readFileSync(pngPath);
if (png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
  throw new Error("Generated social image is not a valid PNG.");
}
console.log("Generated RICHLIST social image, 1200×630, " + png.length + " bytes.");
