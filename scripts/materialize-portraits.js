import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const DATA_PATH = path.join(ROOT, "data", "billionaires.json");
const PUBLIC_ORIGIN = "https://richlist.pages.dev";
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const allowedLicence = /^(creative commons attribution(?:-sharealike)? (?:2\.0|3\.0|4\.0)(?: generic| unported| international)?|cc0 1\.0 universal public domain dedication|public domain|government open data license - india(?: \(godl-india\))?|pib copyright policy: free reproduction of pib-owned material; third-party materials excluded)$/i;

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function assertSlug(slug) {
  if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error("Unsafe portrait slug: " + String(slug));
  }
}

function convertToWebp(source, outputPath) {
  const result = spawnSync("magick", [
    "-", "-auto-orient", "-thumbnail", "640x640>", "-strip",
    "-quality", "82", outputPath
  ], {
    input: source,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error("ImageMagick failed: " + String(result.stderr || result.stdout || ""));
  }

  const output = fs.readFileSync(outputPath);
  if (output.length < 16 ||
      output.toString("ascii", 0, 4) !== "RIFF" ||
      output.toString("ascii", 8, 12) !== "WEBP") {
    throw new Error("Output is not a valid WebP file: " + outputPath);
  }
  return output;
}


const THUMBNAIL_SIZE = 128;

function convertThumbnailToWebp(source, outputPath) {
  const result = spawnSync("magick", [
    "-", "-auto-orient", "-thumbnail", THUMBNAIL_SIZE + "x" + THUMBNAIL_SIZE + ">",
    "-strip", "-quality", "72", outputPath
  ], {
    input: source,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error("Thumbnail ImageMagick conversion failed: " +
      String(result.stderr || result.stdout || ""));
  }
  const output = fs.readFileSync(outputPath);
  if (output.length < 16 ||
      output.toString("ascii", 0, 4) !== "RIFF" ||
      output.toString("ascii", 8, 12) !== "WEBP") {
    throw new Error("Portrait thumbnail is not a valid WebP file: " + outputPath);
  }
  return output;
}

function ensurePortraitThumbnail(profile, fullResolutionBytes, image) {
  assertSlug(profile.slug);
  const expectedFullHash = sha256(fullResolutionBytes);
  if (image.sha256 !== expectedFullHash) {
    throw new Error("Cannot create a thumbnail from an unverified portrait: " + profile.slug);
  }

  const thumbnailPath = "assets/library/people/" + profile.slug + "/portrait-128.webp";
  const outputPath = path.join(ROOT, thumbnailPath);
  const expectedVersionedUrl = PUBLIC_ORIGIN + "/" + thumbnailPath;
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  if (fs.existsSync(outputPath) &&
      image.thumbnail_path === thumbnailPath &&
      image.thumbnail_for_sha256 === expectedFullHash &&
      /^[a-f0-9]{64}$/i.test(String(image.thumbnail_sha256 || ""))) {
    const existing = fs.readFileSync(outputPath);
    const existingHash = sha256(existing);
    const expectedUrl = expectedVersionedUrl + "?v=" + existingHash.slice(0, 12);
    if (existingHash === image.thumbnail_sha256 &&
        image.thumbnail_url === expectedUrl &&
        existing.length === image.thumbnail_byte_size) {
      return false;
    }
  }

  const thumbnailBytes = convertThumbnailToWebp(fullResolutionBytes, outputPath);
  const thumbnailHash = sha256(thumbnailBytes);
  image.thumbnail_path = thumbnailPath;
  image.thumbnail_sha256 = thumbnailHash;
  image.thumbnail_byte_size = thumbnailBytes.length;
  image.thumbnail_max_dimension = THUMBNAIL_SIZE;
  image.thumbnail_for_sha256 = expectedFullHash;
  image.thumbnail_url = expectedVersionedUrl + "?v=" + thumbnailHash.slice(0, 12);
  return true;
}


const CARD_IMAGE_SIZE = 320;

function convertCardImageToWebp(source, outputPath) {
  const result = spawnSync("magick", [
    "-", "-auto-orient", "-thumbnail", CARD_IMAGE_SIZE + "x" + CARD_IMAGE_SIZE + ">",
    "-strip", "-quality", "78", outputPath
  ], {
    input: source,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error("Card image ImageMagick conversion failed: " +
      String(result.stderr || result.stdout || ""));
  }
  const output = fs.readFileSync(outputPath);
  if (output.length < 16 ||
      output.toString("ascii", 0, 4) !== "RIFF" ||
      output.toString("ascii", 8, 12) !== "WEBP") {
    throw new Error("Portrait card derivative is not a valid WebP file: " + outputPath);
  }
  return output;
}

function ensurePortraitCardImage(profile, fullResolutionBytes, image) {
  assertSlug(profile.slug);
  const expectedFullHash = sha256(fullResolutionBytes);
  if (image.sha256 !== expectedFullHash) {
    throw new Error("Cannot create a card derivative from an unverified portrait: " + profile.slug);
  }

  const cardPath = "assets/library/people/" + profile.slug + "/portrait-320.webp";
  const outputPath = path.join(ROOT, cardPath);
  const publicPath = PUBLIC_ORIGIN + "/" + cardPath;
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  if (fs.existsSync(outputPath) &&
      image.card_path === cardPath &&
      image.card_for_sha256 === expectedFullHash &&
      /^[a-f0-9]{64}$/i.test(String(image.card_sha256 || ""))) {
    const existing = fs.readFileSync(outputPath);
    const existingHash = sha256(existing);
    const expectedUrl = publicPath + "?v=" + existingHash.slice(0, 12);
    if (existingHash === image.card_sha256 &&
        image.card_url === expectedUrl &&
        existing.length === image.card_byte_size) {
      return false;
    }
  }

  const cardBytes = convertCardImageToWebp(fullResolutionBytes, outputPath);
  const cardHash = sha256(cardBytes);
  image.card_path = cardPath;
  image.card_sha256 = cardHash;
  image.card_byte_size = cardBytes.length;
  image.card_max_dimension = CARD_IMAGE_SIZE;
  image.card_for_sha256 = expectedFullHash;
  image.card_url = publicPath + "?v=" + cardHash.slice(0, 12);
  return true;
}

async function main() {
  const profiles = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
  if (!Array.isArray(profiles)) throw new Error("billionaires.json must be an array.");

  // Keep newly reviewed portrait metadata in a small source file. Merge it into
  // the master people array at materialization time so the large data file is
  // updated only after the image is downloaded, checked and self-hosted.
  const overridesPath = path.join(ROOT, "data", "portrait-overrides.json");
  if (fs.existsSync(overridesPath)) {
    const overrides = JSON.parse(fs.readFileSync(overridesPath, "utf8"));
    if (!Array.isArray(overrides)) throw new Error("portrait-overrides.json must contain an array.");
    const seenOverrides = new Set();
    for (const override of overrides) {
      const slug = override && override.slug;
      assertSlug(slug);
      if (seenOverrides.has(slug)) throw new Error("Duplicate portrait override for " + slug);
      seenOverrides.add(slug);
      const profile = profiles.find(item => item && item.slug === slug);
      if (!profile || profile.status !== "published") {
        throw new Error("Portrait override does not match a published profile: " + slug);
      }
      const candidate = override.image;
      if (!candidate || !candidate.url || !candidate.original_url ||
          !candidate.alt || !candidate.credit || !candidate.license ||
          !candidate.license_url || !candidate.source_url ||
          candidate.storage !== "wikimedia_commons_remote") {
        throw new Error("Portrait override is missing required source/licence metadata: " + slug);
      }
      if (profile.image && profile.image.url) {
        if (profile.image.source_url !== candidate.source_url ||
            profile.image.license_url !== candidate.license_url) {
          throw new Error("Portrait override conflicts with an existing profile image: " + slug);
        }
        // Preserve the materialized first-party path, hashes and thumbnails.
        continue;
      }
      profile.image = { ...candidate };
    }
    console.log("Merged " + overrides.length + " reviewed portrait override records.");
  }

  let processed = 0;
  let skipped = 0;
  let versioned = 0;
  let thumbnailsGenerated = 0;
  let thumbnailsSkipped = 0;
  let cardImagesGenerated = 0;
  let cardImagesSkipped = 0;
  const requestedSlugs = new Set(String(process.env.PORTRAIT_SLUGS || "").split(",").map(value => value.trim()).filter(Boolean));
  const foundRequestedSlugs = new Set();
  for (const slug of requestedSlugs) assertSlug(slug);

  for (const profile of profiles) {
    if (requestedSlugs.size && !requestedSlugs.has(profile && profile.slug)) continue;
    if (requestedSlugs.size) foundRequestedSlugs.add(profile.slug);
    const image = profile && profile.image;
    if (!image || !image.url) continue;

    if (image.local_path && image.url.startsWith(PUBLIC_ORIGIN + "/assets/library/people/")) {
      const existing = path.join(ROOT, image.local_path);
      if (fs.existsSync(existing)) {
        const bytes = fs.readFileSync(existing);
        if (image.sha256 && sha256(bytes) === image.sha256) {
          const versionedUrl = PUBLIC_ORIGIN + "/" + image.local_path + "?v=" + image.sha256.slice(0, 12);
          if (image.url !== versionedUrl) {
            image.url = versionedUrl;
            versioned++;
          }
          if (ensurePortraitThumbnail(profile, bytes, image)) thumbnailsGenerated++;
          else thumbnailsSkipped++;
          if (ensurePortraitCardImage(profile, bytes, image)) cardImagesGenerated++;
          else cardImagesSkipped++;
          skipped++;
          continue;
        }
      }
    }

    assertSlug(profile.slug);
    const originalUrl = image.original_url || image.url;
    const parsed = new URL(originalUrl);
    const isPibSource = image.storage === "pib_free_reproduction";
    if (!image.credit || !image.license || !image.license_url || !image.source_url) {
      throw new Error("Missing creator, licence, licence URL or source page for " + profile.slug);
    }
    if (!allowedLicence.test(image.license)) {
      throw new Error("Portrait licence is not in the approved reuse set: " + image.license);
    }
    if (isPibSource) {
      const sourceUrl = new URL(image.source_url);
      if (parsed.protocol !== "https:" || parsed.hostname !== "static.pib.gov.in" ||
          !parsed.pathname.startsWith("/WriteReadData/")) {
        throw new Error("PIB-reuse images must originate from the official PIB static media host: " + originalUrl);
      }
      if (sourceUrl.protocol !== "https:" ||
          !["www.pib.gov.in", "pib.gov.in"].includes(sourceUrl.hostname) ||
          sourceUrl.pathname !== "/PressReleasePage.aspx") {
        throw new Error("PIB-reuse portraits must cite their official PIB press-release page: " + image.source_url);
      }
      if (image.license !== "PIB Copyright Policy: free reproduction of PIB-owned material; third-party materials excluded" ||
          image.license_url !== "https://www.pib.gov.in/ContentPage.aspx?lang=2&menuid=630&reg=48") {
        throw new Error("PIB-reuse portrait must use the documented PIB copyright-policy terms and link.");
      }
    } else {
      if (image.storage !== "wikimedia_commons_remote" ||
          parsed.protocol !== "https:" || parsed.hostname !== "upload.wikimedia.org") {
        throw new Error("Portrait source host is not approved for this one-time import: " + originalUrl);
      }
      if (!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/i.test(image.source_url)) {
        throw new Error("Expected a Wikimedia Commons file source page for " + profile.slug);
      }
    }
    if (!/^https:\/\//i.test(image.license_url)) {
      throw new Error("Expected an HTTPS licence URL for " + profile.slug);
    }

    let response;
    const maxAttempts = 5;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      response = await fetch(originalUrl, {
        redirect: "follow",
        headers: {
          "User-Agent": "RICHLIST portrait asset importer/1.0 (https://richlist.pages.dev/)"
        }
      });
      if (response.ok) break;

      const retryable = [429, 500, 502, 503, 504].includes(response.status);
      if (!retryable || attempt === maxAttempts) {
        throw new Error("Portrait download failed for " + profile.slug +
          ": HTTP " + response.status + " after " + attempt + " attempt(s)");
      }

      const retryAfter = String(response.headers.get("retry-after") || "").trim();
      let retryDelay = 1500 * (2 ** (attempt - 1));
      if (retryAfter) {
        const seconds = Number(retryAfter);
        const retryDate = Date.parse(retryAfter);
        if (Number.isFinite(seconds) && seconds >= 0) {
          retryDelay = Math.max(retryDelay, seconds * 1000);
        } else if (Number.isFinite(retryDate)) {
          retryDelay = Math.max(retryDelay, retryDate - Date.now());
        }
      }
      retryDelay = Math.min(Math.max(retryDelay, 1000), 30000);
      console.warn("Temporary portrait download response HTTP " + response.status +
        " for " + profile.slug + "; retry " + (attempt + 1) + "/" + maxAttempts +
        " after " + Math.ceil(retryDelay / 1000) + "s.");
      if (response.body) await response.body.cancel().catch(() => {});
      await new Promise(resolve => setTimeout(resolve, retryDelay));
    }
    if (!response?.ok) {
      throw new Error("Portrait download did not complete for " + profile.slug + ".");
    }

    const contentType = String(response.headers.get("content-type") || "").toLowerCase();
    if (!contentType.startsWith("image/")) {
      throw new Error("Portrait source did not return an image for " + profile.slug + ": " + contentType);
    }

    const sourceBytes = Buffer.from(await response.arrayBuffer());
    if (!sourceBytes.length || sourceBytes.length > MAX_SOURCE_BYTES) {
      throw new Error("Portrait file size is invalid for " + profile.slug + ": " + sourceBytes.length);
    }

    const localPath = "assets/library/people/" + profile.slug + "/portrait.webp";
    const outputPath = path.join(ROOT, localPath);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    const webp = convertToWebp(sourceBytes, outputPath);

    image.original_url = originalUrl;
    image.local_path = localPath;
    image.mime_type = "image/webp";
    image.byte_size = webp.length;
    image.sha256 = sha256(webp);
    image.url = PUBLIC_ORIGIN + "/" + localPath + "?v=" + image.sha256.slice(0, 12);
    if (ensurePortraitThumbnail(profile, webp, image)) thumbnailsGenerated++;
    else thumbnailsSkipped++;
    if (ensurePortraitCardImage(profile, webp, image)) cardImagesGenerated++;
    else cardImagesSkipped++;
    image.source_storage = image.storage;
    image.storage = "first_party_static_asset";
    image.transformation_note = isPibSource
      ? "Official PIB-hosted photograph from the linked Government of India press release. The PIB copyright policy permits free reproduction of PIB-owned website material, excludes third-party material and requires prominent source acknowledgement. Resized proportionally to a maximum 640 × 640 pixels and converted to WebP without retouching."
      : "Resized proportionally to a maximum 640 × 640 pixels and converted to WebP. No content edits or face alterations.";
    image.derivative_license = image.license;
    image.materialized_at = new Date().toISOString();
    processed++;
    console.log(profile.slug + ": " + sourceBytes.length + " bytes -> " + webp.length + " bytes");
  }

  if (requestedSlugs.size) {
    const missingSlugs = [...requestedSlugs].filter(slug => !foundRequestedSlugs.has(slug));
    if (missingSlugs.length) throw new Error("Requested portrait slug(s) not present in the dataset: " + missingSlugs.join(", "));
    const ineligibleSlugs = [...requestedSlugs].filter(slug => !profiles.find(profile => profile.slug === slug)?.image?.url);
    if (ineligibleSlugs.length) throw new Error("Requested portrait slug(s) do not have an image source: " + ineligibleSlugs.join(", "));
  }
  if (!processed && !skipped) {
    throw new Error("No eligible portraits were found. No profile data was changed.");
  }

  fs.writeFileSync(DATA_PATH, JSON.stringify(profiles, null, 2) + "\n");
  console.log("Materialized " + processed + " licensed portrait assets; already-local assets skipped: " + skipped + "; cache-busted portrait URLs updated: " + versioned + ".");
  console.log("Generated " + thumbnailsGenerated + " small 128px WebP portrait thumbnails; verified existing thumbnails: " + thumbnailsSkipped + ".");
  console.log("Generated " + cardImagesGenerated + " 320px WebP directory-card images; verified existing card images: " + cardImagesSkipped + ".");
  console.log("RICHLIST first-party portrait import workflow completed.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
