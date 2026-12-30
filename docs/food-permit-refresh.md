# Food permit refresh

## San José building permits

The Mini's evening data refresh reads the city CSV for Permit Pulse
(`permit-pulse.json`) and Restaurant Radar (`restaurant-radar.json`).
On December 21, 2026, the published CSV started returning HTTP 301 to the
catalog's `/api/`. The [catalog's access rules](https://data.sanjoseca.gov/robots.txt)
exclude `/api/` and `/datastore/`. The shared CSV reader waits ten seconds,
stops at any redirect, and requires a complete validated CSV before returning
records. The separate [permit reports host](https://sjpermits.org/robots.txt)
excludes automated access.

Permit Pulse can use the city's [30-day building permit map](https://geo.sanjoseca.gov/server/rest/services/PLN/PLN_PermitsAndComplaints/MapServer/7)
when the CSV redirects to the catalog's CSV endpoint. The map has permit IDs,
issue dates, addresses, work types, subtypes, units, and valuations. For
December 13–17, the map reproduced the five totals in the published snapshot,
including its count of 404 permits, and the ten featured permit IDs. The
generator requests just the reporting window and keeps the last snapshot if
the response is empty, truncated, or malformed.
Permit Pulse uses the city's work type for the map-sourced description.
Restaurant Radar uses a separate [city building permit layer with project
names](https://geo.sanjoseca.gov/server/rest/services/PLN/PLN_Geocortex_Public_PRD/MapServer/340)
only on the same recognized catalog redirect. It reads all nine permit
fields, including the city's folder name and description, without requesting
applicant, owner or contractor names. It matches the paged rows to the
layer's full ID inventory, checks the recent issue dates and keeps the
previous report if a page is missing, changes mid-read or has invalid permit
fields. The fallback uses the permit names for business identification.

On December 30 the two city layers agreed on all 1,864 permit IDs and their
shared fields. The map covered November 30 through December 29. The open
data catalog's 1,810-row count matched the previous day's city map, which
covered November 29 through December 28. Both generators still prefer the
validated CSV if the published download returns a complete file directly.
Publish changed reports on the Mini under the existing repo mutex.

## Santa Clara County food inspections

The existing `southbaysignal-data-refresh` job on the Mini runs
`scripts/generate-scc-food-openings.mjs`. Its published lists remain capped at
12 each; console totals before that slice can be larger. A final inspection
does not establish an opening or an opening date.

`sourceHealth` in `scc-food-openings.json` separates three observations:

- A failed county HTTP/JSON request exits nonzero, preserves the prior output,
  and queues the actual request failure through the existing notification intake.
- Dataset age comes from SCC's `X-SODA2-Truth-Last-Modified` response header,
  falling back to `Last-Modified`. More than 14 days without a county update
  triggers a source-age alert. Missing metadata is reported as unknown.
- The newest raw and eligible inspection dates are recorded separately. A
  quiet or empty eligible restaurant list does not trigger a freshness alert.
  Schools, mobile facilities and vending remain intentionally excluded.

Optional blurbs use a structured JSON schema, exact record IDs, low effort and
a 3,072-token budget. One retry has a 4,608-token ceiling; SDK retries are
disabled and each request times out after 60 seconds. Only `end_turn` responses
are parsed. Valid rows survive a retry; invalid/missing descriptions remain
null. City guards apply to all groups, and inspection descriptions cannot make
opening or operating claims. Prompts use only the supplied name, address and
city; unstated brand/menu details and speculative business-type alternatives
are excluded. Hedged alternatives are rejected rather than published as facts.
The final type-description check also drops modifiers absent from the permit
name; unsupported brand knowledge cannot become a published permit fact.
These intentional nulls are content guards, not JSON-generation failures, and
do not consume a generation retry.

Coming-soon retries request only the IDs still missing, with the permit name
and city and a target of five to eight words. The limit stays at 12. If both
complete answers for an ID exceed it, the generator can write a new line from
an explicit food type in the permit name and the county city. This path never
uses the rejected prose. It cannot replace an intentional null, repair malformed
rows or describe an inspection. The usual type and city checks still apply.
The log marks these IDs with `from_permit` and retains both responses privately.

The October 21 repair probe reproduced the previous 1,024-token request ending
with `stop_reason: max_tokens`: 760 tokens went to thinking and its JSON text
was unfinished. [Anthropic's structured output documentation](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
also requires handling incomplete output when the token limit is reached.

Each request logs its stop reason, output tokens, coverage and diagnostic path.
Diagnostics live privately at
`~/.local/state/sbt-food-openings/blurb-diagnostics/`; rejected responses retain
their exact model content there, outside Git and public artifacts.

Focused offline checks:

```sh
node --test scripts/lib/scc-food-generation.test.mjs scripts/lib/scc-food-openings.test.mjs
```

After merging source changes, fast-forward the Mini under its existing repo
mutex before running the generator. Keep the mutex through publication of the
generated JSON. Merging a PR alone does not update the Mini's installed source.
