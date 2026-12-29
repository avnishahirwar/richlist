import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

export const STATIC_ASSET_ORIGIN = "https://richlist.pages.dev";

export function isVersionableStaticAsset(pathname) {
  return pathname === "/styles.css" || pathname === "/app.js" ||
    (/^\/assets\/.+\.(?:m?js)$/i.test(String(pathname || "")));
}

function htmlAttributeValue(value) {
  return String(value || "").replace(/&amp;/gi, "&");
}

function escapeHtmlAttribute(value) {
  return String(value || "").replace(/&/g, "&amp;");
}

export function versionStaticAssetUrl(assetUrl, baseUrl, getVersionForPath) {
  const original = String(assetUrl || "").trim();
  if (!original) return original;

  try {
    const parsed = new URL(htmlAttributeValue(original), baseUrl);
    const base = new URL(baseUrl);
    if (parsed.origin !== base.origin || !isVersionableStaticAsset(parsed.pathname)) {
      return original;
    }

    const version = typeof getVersionForPath === "function"
      ? getVersionForPath(parsed.pathname)
      : null;
    if (!version) return original;

    parsed.searchParams.set("v", String(version));
    return escapeHtmlAttribute(parsed.pathname + parsed.search + parsed.hash);
  } catch {
    return original;
  }
}

export function versionHtmlAssetUrls(html, pageUrl, getVersionForPath) {
  let referencesVersioned = 0;

  const rewriteTagAttribute = (tag, attribute) => {
    const pattern = new RegExp("(\\b" + attribute + "\\s*=\\s*)([\\\"'])(.*?)\\2", "i");
    return tag.replace(pattern, (whole, prefix, quote, currentValue) => {
      const nextValue = versionStaticAssetUrl(currentValue, pageUrl, getVersionForPath);
      if (nextValue === currentValue) return whole;
      referencesVersioned++;
      return prefix + quote + nextValue + quote;
    });
  };

  const updated = String(html || "")
    .replace(/<script\b[^>]*>/gi, tag => rewriteTagAttribute(tag, "src"))
    .replace(/<link\b[^>]*>/gi, tag => rewriteTagAttribute(tag, "href"));

  return { html: updated, referencesVersioned };
}

function resolveAssetPath(root, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const rootPath = path.resolve(root);
  const absolutePath = path.resolve(rootPath, "." + decodedPath);
  const relative = path.relative(rootPath, absolutePath);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) return null;
  try {
    if (!fs.statSync(absolutePath).isFile()) return null;
  } catch {
    return null;
  }
  return absolutePath;
}

function createAssetVersionResolver(root) {
  const versions = new Map();
  return pathname => {
    if (!isVersionableStaticAsset(pathname)) return null;
    if (versions.has(pathname)) return versions.get(pathname);

    const assetPath = resolveAssetPath(root, pathname);
    if (!assetPath) {
      versions.set(pathname, null);
      return null;
    }

    const hash = createHash("sha256")
      .update(fs.readFileSync(assetPath))
      .digest("hex")
      .slice(0, 16);
    versions.set(pathname, hash);
    return hash;
  };
}

function publicUrlForHtmlFile(root, file) {
  const relative = path.relative(root, file).split(path.sep).join("/");
  if (relative === "index.html") return STATIC_ASSET_ORIGIN + "/";
  if (relative.endsWith("/index.html")) {
    return STATIC_ASSET_ORIGIN + "/" + relative.slice(0, -"index.html".length);
  }
  return STATIC_ASSET_ORIGIN + "/" + relative;
}

export function versionHtmlFiles(files, root) {
  const rootPath = path.resolve(root);
  const getVersionForPath = createAssetVersionResolver(rootPath);
  let filesChanged = 0;
  let assetReferencesVersioned = 0;

  for (const file of files) {
    const absoluteFile = path.resolve(file);
    const before = fs.readFileSync(absoluteFile, "utf8");
    const pageUrl = publicUrlForHtmlFile(rootPath, absoluteFile);
    const result = versionHtmlAssetUrls(before, pageUrl, getVersionForPath);
    assetReferencesVersioned += result.referencesVersioned;

    if (result.html !== before) {
      fs.writeFileSync(absoluteFile, result.html);
      filesChanged++;
    }
  }

  return {
    filesChecked: files.length,
    filesChanged,
    assetReferencesVersioned
  };
}
