# Photo cache

`photos.southbaytoday.org`, Vercel project `sbt-photo-cache` (root directory
`photo-cache/`). It serves `/api/place-photo` for the site, which relays every
CDN miss here. It also serves public event thumbnails at `/api/event-thumbnail`.

Vercel keys its CDN cache by deployment, and the site deploys many times a day.
Before this project existed, every deploy emptied the photo cache and each
photo was bought from Google again: in November 2026 that was 89% of the
Places photo bill. This project redeploys only when its sources change
(`ignore-build.mjs` compares `source-files.mjs`'s hash with the live
`/version.json`), so a cached photo lasts its full week. Only pushes to `main`
reach it (`git.deploymentEnabled` in `vercel.json`). That file is one of its
sources, so editing it redeploys the cache once.

- The code is the site's: `build.mjs` copies `src/lib/placePhoto.mjs`,
  `src/lib/photoCache.mjs` and `venue-photos.json` in. Change them in `src/`.
- A request without the `x-sbt-photo-secret` header gets 403 on a miss, so only
  the site can cause a Google download. Env: `GOOGLE_PLACES_API_KEY` (the South
  Bay Today server key) and `PHOTO_CACHE_SECRET`, matching the site's.
- The site falls back to its own loader if this project does not answer.

### Event thumbnails

Event list cards, day-plan cards and newsletter web issues request square
WebP thumbnails up to 240 px. Weekend picks keep the proportions of flyers.
The public endpoint fetches
only the publisher image hosts and paths listed in `eventThumbnail.mjs`.
It checks redirects against that list as well. Unsplash thumbnails use
Unsplash's resize parameters. The cards keep their usual fallbacks, and
the newsletter web view retries the original if a thumbnail fails.

`source-files.mjs` includes the new route and its shared code in the build
hash. After deploying `main`, confirm the photo project's `/version.json`
matches the deployed sources and test a thumbnail URL for `image/webp`, a
maximum dimension of 240 px, and a cache hit on repeat. Sent issue HTML and
full-size artwork on individual event pages keep their original sources.

Details and measurement: `docs/place-photos.md`.
