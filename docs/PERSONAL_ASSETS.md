# RICHLIST — Personal aircraft and vessel records

The optional \`personal_assets\` array belongs to an individual record in \`data/billionaires.json\`. It covers private jets, aircraft, helicopters, yachts and cruise/sea vessels.

## Evidence and ownership rules

- Add an entry only when a reliable public source supports the asset identity and its association with the person.
- Label the relationship precisely: \`personal\`, \`family\`, \`company\`, \`chartered_or_leased\`, \`reported_use_only\` or \`unknown\`. Do not describe a company aircraft, charter or reported use as personal ownership.
- Each entry needs at least one source for identity/model, one source supporting its status, and (where applicable) ownership or operation evidence in \`claims_supported\`.
- Images are optional. Show a photo only when the image URL, alt text, credit, licence, licence URL and original image source are recorded. Do not copy an image just because it appears in an article.
- Do not publish registration/tail numbers, IMO/MMSI identifiers, live location, route, flight schedule or tracking links.

## Lifecycle

- \`active\` appears in the current assets group.
- When a reliable source confirms a sale, change only the status to \`sold\` and set \`status_as_of\`. The profile renderer automatically moves it out of the current group into former-asset history.
- For a verified write-off/destruction following an accident, use \`destroyed\`; for withdrawal from service without a sale, use \`retired\`.
- Never delete the old entry. Its model, image attribution, ownership relationship and evidence remain in the profile history.
- For a newly acquired asset, append a new record with a new \`asset_id\`; do not overwrite a previous asset. Set \`active\` only after the current status is supported by a source.

This is editorial automation after a reviewed data change, not an unrestricted live-web ownership tracker. Do not automatically change a person's asset status based only on a rumour, an unverified social post or an incident report that does not identify the vessel/aircraft.