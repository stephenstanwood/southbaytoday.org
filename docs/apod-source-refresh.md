# APOD refresh

`node scripts/generate-apod.mjs` reads the dated articles linked by NASA's
[APOD archive](https://science.nasa.gov/apod/archive/). It keeps up to 12 images
from the last 15 calendar dates, newest first. Videos are skipped. Each output
row retains its NASA article permalink and the article's credit text.
Under `/image-article/`, NASA uses `apod-YYYY-month-D-slug/`,
`apod/YYYY-month-D-slug/` and, as seen on December 14, 2026,
`apod/apod-YYYY-month-D-slug/`. The generator keeps the exact link and
checks it against the article's canonical URL. The archive label and
the article's displayed date and title must agree.
NASA can reuse an older permalink for a republication. The generator retains
the archive's label and link on those rows so offline validation can compare
them with the published entry. A permalink dated later than the archive label
is rejected.

For [December 10, 2026](https://science.nasa.gov/image-article/apod-2026-december-10-toward-the-galactic-center-with-roman/),
the archive and the article's HTML title both omit “with” before “Roman”.
The heading and canonical slug both include it. The parser checks those exact
pairs on that dated page and publishes the full heading. It still rejects a
different date, URL, heading or document title. Other publications continue
to require the normal archive and heading match.

On October 21, 2026 the legacy `api.nasa.gov/planetary/apod` endpoint returned
HTTP 200 with 15 different dates, all titled `NASA Science`, all pointing at
NASA's logo, and all carrying today's explanation. The old daily URLs redirect
to NASA Science after the site migration. A successful HTTP response or fresh
`generatedAt` therefore does not establish valid APOD content.

The generator checks each dated permalink and requires the article's
canonical URL, featured title and explicit APOD Date metadata to match the
archive entry. It extracts images from the article's featured media module.
Permalinks, titles, explanations, and underlying images must be distinct across
output dates. Resized versions of one image count as duplicates. Unknown layouts, redirects, missing fields, stale archives,
HTTP failures and invalid content fail before the atomic write. The previous
artifact, including its timestamp, remains byte-for-byte unchanged on failure.
An invalid previous artifact is not automatically considered good fallback data.

The public NASA Science robots policy allowed these paths when checked on
October 21. Requests run sequentially, one second apart, with a 30-second
timeout and no automatic retries. No API key or paid dependency is required.
The existing refresh caller, repo mutex and publication gates remain in place.

Validation:

```sh
node --test scripts/generate-apod.test.mjs
node scripts/generate-apod.mjs --check
node scripts/generate-apod.mjs --output /absolute/private/candidate.json
```

`--check [PATH]` checks an existing artifact without fetching or writing.
`--output PATH` runs the same acquisition and validation but writes a candidate
outside the committed artifact. Do not publish a candidate until it has passed
validation. The offline fixtures retain dated NASA source excerpts and the
exact 12-row rejected committed artifact for this regression.
