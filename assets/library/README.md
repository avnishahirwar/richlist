# RICHLIST first-party public asset library

This folder is the first-party repository store for public images and documents that RICHLIST is legally allowed to redistribute.

## What may be committed

- Images with a verified licence permitting redistribution on a public website, or written permission that explicitly covers the intended publication.
- Public-domain assets only after the source and public-domain basis have been checked.
- Public methodology documents, original research files and downloadable reports authored by RICHLIST.
- Files with a recorded SHA-256 checksum, source, creator/rights holder, licence, attribution and review date.

## What must not be committed

- Private, confidential, unpublished or customer documents.
- Paywalled article copies, proprietary rankings, copyrighted images without redistribution permission, or images whose licence is unknown.
- Credentials, access tokens, personal contact lists or any secrets.
- Any image whose licence excludes the website's intended redistribution or commercial use.

## Suggested paths

- `assets/library/people/<slug>/portrait.webp`
- `assets/library/companies/<slug>/logo.webp`
- `assets/library/documents/<topic>/<filename>.pdf`

The admin rights register stores the path, checksum, licence, attribution, permission evidence and related record. The binary file itself is committed through a reviewed GitHub change. Do not reference an asset on a public page until the file exists in this folder and its rights metadata is verified.

Cloudflare R2 is not enabled for this account. This repository-backed model avoids enabling a storage product or billing path. Do not enable R2 or any paid asset service without the owner's explicit instruction.
