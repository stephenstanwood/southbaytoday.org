# Food permit refresh

## San José building permits

The Mini's evening data refresh uses the same City CSV for
`permit-pulse.json` and `restaurant-radar.json`. The previously published
link returned HTTP 301 to the portal's `/api/` on December 21, 2026.
The [City's access rules](https://data.sanjoseca.gov/robots.txt) exclude both
`/api/` and `/datastore/`. The
[30-day permit catalog](https://data.sanjoseca.gov/dataset/last-30-days-building-permits)
still lists the data, but the resource preview points all five export formats
to `/api/`. The separate [permit reports host](https://sjpermits.org/robots.txt)
excludes automated access, and the
[City GIS catalog](https://gisdata-csj.opendata.arcgis.com/) did not provide
a verified equivalent export.

Both generators keep their last published files on any redirect or failed
download. The shared reader waits ten seconds, makes one request with
redirects disabled, and requires a complete HTTP 200 response that passes
CSV validation before either generator can write.

Recheck when the City publishes a CSV link that permits automated use.
Inspect redirects without following them and verify the current 30-day
file and its required columns from the Mini. Use the existing repo mutex
when refreshing the two files, and verify both published results before
closing the source incident.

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
