# Event source refresh reliability

The event database is refreshed by a guarded Mini job and independently checked
by GitHub Actions. Source adapters must fail closed: an unknown fetch or parser
failure must never be represented as a successful empty season.

### Interrupted source work and the shared checkout

The weekly SEO review prepares and publishes through
`node scripts/seo/workspace.mjs prepare` and `publish <returned-path>`.
These commands use the existing mutex only for bounded Git operations; all
editing, tests and browser work happen in an isolated worktree. A stopped agent
therefore retains its work without blocking the scheduled event, plan or
newsletter checkout. Publication refuses a moved remote until the review
merges and revalidates it; the scheduled checkout's dirty guard stays intact.


The Mini's hourly fact-check and copy-edit reviews also use isolated worktrees.
Their live contracts in `~/.claude/scheduled-tasks/sbs-fact-check/SKILL.md`
and `~/.claude/scheduled-tasks/sbs-copy-edit/SKILL.md` use
`scripts/editorial/workspace.mjs` from the scheduled checkout:

```bash
node scripts/editorial/workspace.mjs prepare sbs-fact-check
node scripts/editorial/workspace.mjs publish sbs-fact-check /absolute/prepared/worktree
node scripts/editorial/workspace.mjs finish sbs-fact-check /absolute/prepared/worktree
```

Use `sbs-copy-edit` as the task name for the copy desk. Preparation selects a
published revision under the existing mutex, then releases it before creating
the checkout. All research, edits, commits and tests happen in the worktree
returned by `prepare`. Publication takes the mutex for the clean-checkout check,
fetch and fast-forward push. Exit 75 means another job holds the lock. The
existing gate records a deferral and the worktree stays available for retry.
If published main advances, merge the latest published revision **into the
worktree**, reconcile its changes and rerun the affected checks before retrying.
Publication protects the current source snapshots and their provenance in the
calendar database. `finish` removes only a clean worktree whose commit is
already on published main. A blocked or interrupted review retains its work.

On November 22 the watchdog ran out of its 20-minute lock wait while fact-check
held the shared checkout for 26 minutes. An earlier attempt deferred behind
copy-edit. Moving the reviews into their own worktrees removes those long lock
holds while keeping the existing schedule and publication checks.

On October 27 the SEO agent stopped on a model-capacity error, and its terminal
lock holder later ended without releasing the age-only lease. At 80 minutes
the event runner correctly reclaimed a dead holder's expired lock, then
refused six tracked edits, including code and tests. Recovery preserved all
nine changed or untracked files, the index, binary diffs and independent file
hashes before moving the exact work to a private recovery worktree. An expired
lease alone does not establish a crash, authorship or disposable output;
inspect the actual process and preserve all work before any recovery.

## Production path

1. `org.southbaytoday.events-refresh` runs on the Mini at 7:15 PM PT, with an
   8:45 PM retry. A success under three hours old coalesces the retry; older
   daytime recoveries never suppress the whole nightly cycle.
2. `scripts/events/scheduled-refresh.mjs` acquires the shared repo lock, refreshes
   Playwright, inbound, and official-source snapshots, runs every adapter in strict mode, commits
   generated data, preflights again, pushes, and writes the success heartbeat.
3. `org.southbaytoday.events-refresh-watchdog` checks hourly. It restores the
   primary launch agent if it is missing and forces one guarded refresh when
   any of the three input snapshots is over four hours old or missing, or when
   the pushed success or generated output is unhealthy. Recovery uses the whole
   producer pipeline: live Playwright/inbound/official fetches, strict generation,
   audit, commit and push, then a fresh health check. It does not restamp old data.
   Recovery passes `--wait-for-lock`, retrying the existing mutex once a minute
   for up to 20 minutes. This lets an active fact-check or copy-edit finish before
   recovery instead of repeatedly deferring at the same hourly phase. A holder
   that outlasts the wait still blocks publication and leaves health unhealthy.
   Normal primary slots and manual `--force` calls still defer immediately.
   The four-hour threshold leaves room for the next hourly check, a busy repo
   lock, and source collection before GitHub's unchanged eight-hour limit.
4. The primary job restores the watchdog if that companion agent disappears.
5. `.github/workflows/refresh-events.yml` runs after the Mini with an eight-hour
   snapshot ceiling. GitHub scheduled starts can be hours late: the October 19
   05:17 UTC check started at 10:42 UTC, after its nightly inputs were 8.4 hours
   old. The Mini now maintains source freshness independently of that schedule.
   GitHub remains an independent strict check and alerts on workflow failure.

Install or repair both Mini agents — and relink the tracked pre-commit hook —
with:

```bash
bash scripts/events/install-mini-refresh.sh
```

## GitHub runtime and regression checks

`.node-version` selects Node 24 LTS for both the independent refresh and
`event-refresh-checks.yml`, which runs on every pull request and main push.
The package requires Node >=22.18.0: Astro 6 needs >=22.12.0, and the generator's
retired-slug ledger imports `eventSlug.ts`, which needs default native type
stripping (available starting with 22.18.0). Both workflows install with
`npm ci --engine-strict` so an unsupported runtime fails at installation.

Run `npm run test:event-refresh` with the declared Node runtime before changing
the workflow or generator. The suite executes the real generator in disposable
offline fixtures without a TypeScript loader, checks publication protection,
and prevents the refresh and PR workflows from choosing different runtimes.
The refresh runs the same checks before contacting sources. Node 20 previously
passed dependency installation with warnings and then failed before generation
with `ERR_UNKNOWN_FILE_EXTENSION` for the transitive `.ts` import.

After a runtime repair ships, dispatch `refresh-events.yml` on `main` and verify
generation, output health, and the data commit/push all succeed before clearing
failure alerts. Keep the eight-hour input snapshot ceiling; stale inputs are a
separate recovery problem, not a reason to relax the workflow.

The workflow publishes through `scripts/events/publish-refresh.mjs`, using the
same guarded Git preflight as the Mini's scheduled publishers. Both paths
apply reviewed event copy to the generated file before verification and commit.
The publisher fetches and merges competing `main` commits before pushing, retries
a rejected push at most three times, and preserves the remote version of
conflicting generated JSON. It rejects reviewed-copy mismatches after reconciliation.
Mini snapshots and concurrent editorial/source commits remain in the merged
history. The one-hour output and eight-hour input-snapshot health gates run
again after every merge, including a no-op, so a conflict cannot quietly replace
the checked output with stale or unhealthy remote data. Dirty checkouts and
local source/configuration commits still block publication; no force push or
shared-checkout reset is used.

If a merge replaces healthy output with output that fails validation, both
paths run strict generation once more using the merged source, editorial rules
and snapshots. GitHub reapplies reviewed copy and verifies its one-hour output
and eight-hour input limits before committing again. The Mini does the same
under the shared lock with its two-hour limit for all three inputs and its
pre-commit audit. Each path repeats Git preflight and verifies the output before
pushing. A second unhealthy overlap blocks publication. The Mini's success
heartbeat records only a verified, pushed result.

Copy repairs must also work on the first source pass. Hammer's Images preview
arrives with `IMAGES` and lowercase `and performance`; its existing sentence
repair runs after prose casing. Re-polishing the published `Images`/`And` form
alone would miss that ordering regression.

## Fail-closed contract

- Meetup live API ingestion was retired on 2026-10-28. The production source
  registry, strict credential preflight, output health requirements and GitHub
  environment no longer depend on Meetup. Do not restore token or GraphQL
  requests during a refresh. Historical adapter fixtures and archived event
  records remain available; other sources keep their existing health gates.

- Projected farmers markets are verified only when their configured season,
  start/end dates, weekday, and closures leave an eligible occurrence within
  the 90-day publication horizon. Expired or out-of-window schedules neither
  fetch nor alert; upcoming and active schedules still fail closed on HTTP or
  wording failures. A known end date never rolls forward into another year.
- Critical-source, per-source future-coverage, and aggregate-regression guards
  apply to **every** `generate-events.mjs` invocation, including the general
  data-refresh job and manual runs without `SBT_STRICT_EVENT_REFRESH=1`. Strict
  mode adds credential and input-snapshot preflight; it is not permission to
  publish incomplete output when omitted. A rejected refresh leaves the event
  database, archive, and retired-slug ledger unchanged.
- Adapter exceptions reach source-health policy rather than masquerading as
  empty calendars. Critical failures block; optional failures remain visible
  and count toward the systemic-outage threshold even when rows are retained.
- Shared HTTP fetches (including Ticketmaster Discovery) retry temporary
  network failures, rate limits, and 5xx responses with bounded backoff. JSON
  and text reads keep the same per-attempt deadline through consumption of the
  body and retry temporary read failures within that same budget. Permanent
  4xx responses and malformed JSON fail immediately.
- Opera San José observes the site's ten-second crawl delay between requests
  and retries. Its live calendar refresh succeeds only when all discovered
  production pages load. A failed page records its error in source health and
  retains previously published future performances under the optional-source policy.
- If a critical adapter still fails on a transient status after retries, the
  refresh reuses that source's previously published future listings when
  available and records `status: "fallback"` with the failed fetch and the
  retained snapshot's timestamp. Fallback coverage is measured against the
  eligible published listings. The next live fetch is checked against the last
  live date counts, even after several fallbacks. A critical source with zero
  usable listings still blocks. Optional adapters that 429 are absorbed unless
  many fail at once, and the heartbeat uses the same tolerance.
- Gamble Garden and Kepler's Books opt into this transient fallback in both
  scheduled and manual runs. An interrupted response cost Gamble Garden 31
  future listings on October 29. A Squarespace HTTP 503 on December 15 retired
  all 12 Kepler's URLs. The previous live count was 16, including four online
  book clubs. Only still-upcoming rows published under `Kepler's Books` can
  carry forward when the calendar or a detail page fails temporarily. Record
  the error, zero live rows, `retainedCount`, `retainedFrom` and
  `lastLiveDateCounts`. Permanent errors and successful responses, including
  empty calendars, never trigger this fallback.
- Los Altos Village Association, Silicon Valley Leadership Group (SVLG) and
  MACLA use the Mini's existing official calendar snapshot. On December 17,
  hosted run 50043979667 got a 403, a page with no recognizable SVLG cards
  and a CAPTCHA respectively. The Mini and a later read-only hosted check
  (50048325072) both got HTTP 200 and the same four occurrences, including
  two dated SVLG cards. The failed run did not save the SVLG response body.
  The City of Los Altos remains retired.

  The Mini requests these feeds once per collection with the usual adapters.
  MACLA keeps its ten-second delay before any eligible exhibition detail
  request. Every generator uses the validated observations and records their
  original `observedAt` in source health. A later publication rechecks the
  Pacific date, MACLA performance starts and gallery closing times. The
  snapshot age gate covers the envelope and each individual result.

  An optional calendar failure records only the error, URL and `attemptedAt`.
  A failed attempt carrying event data is invalid. Missing, malformed and
  stale inputs still block publication. A valid error reaches the usual
  source policy and alerting. These calendars retain their previously published
  future occurrences when the live adapter fails, including an access refusal
  or an unrecognized calendar. No alternate endpoint, browser identity or
  access bypass is attempted. Their source-health rows remain `error`, with
  `count: 0`, the original error, `retainedCount`, `retainedDateCounts` and
  `retainedFrom`. Repeated failures preserve the original provenance timestamp
  and age out expired occurrences. Retention does not turn the source healthy
  or remove it from the systemic failure threshold. A successful response
  replaces the prior rows; ordinary cancellation and expiry filters still run.
  A hosted publication never advances the date of the last live observation.
  To verify recovery, compare the Mini writer's live counts and timestamps
  with the published source health, the hosted log and the public event pages.
- Missing credentials, stale/empty snapshots, critical empty sources, and
  aggregate event/source regressions block the output write.
- A Playwright task that returns an empty array after previously contributing
  still-future rows is retried once, sequentially. If that retry is also empty,
  it is recorded as an error and only those still-future rows carry forward.
  Sources with no future rows still age out normally; the aggregate regression
  gate and its thresholds remain unchanged.
- Every adapter records per-date raw counts in `sourceHealth`. The next run
  blocks a source that suddenly loses most or all records that were still
  scheduled for the future. Past date buckets age out automatically, so a
  legitimate seasonal ending needs no allowlist.
- The Mini's `scripts/events/snapshot-official-sources.mjs` collects the three
  official calendars listed above. Every generator invocation reads the
  committed `official-event-sources.json`, including the general data refresh
  and manual runs. The writer calls the live adapters and atomically replaces
  the snapshot after each calendar returns a validated result.
  Consumers validate the source observations and snapshot timestamp against the
  two-hour Mini and eight-hour GitHub limits. Invalid snapshots block publication.
  The output health report includes each consumed snapshot.

  The October 28 recurrence came from the existing general evening refresh:
  its published receipt identifies `1dfa88b7`, whose output dropped the official
  snapshot row at 03:17 UTC after the guarded refresh had recorded all three at
  03:10 UTC. Earlier general-refresh commits show the same transition. Requiring
  snapshot consumption and measurement in the generator closes that caller gap;
  adding a flag only to one recipe would leave other publishers able to repeat it.
  Missing, invalid, failed, or stale official snapshots abort before modifying
  the event database, archive, or retired-slug ledger, even in non-strict mode.
- The Los Altos History Museum iCalendar source was retired on December 23,
  2026. Its last successful Mini fetch was December 22 at 9:57 AM PT.
  The scheduled runs and a December 23 4:30 AM PT request with the existing
  aggregator User-Agent received HTTP 202 SiteGround CAPTCHA pages. Remove the
  adapter and its registration in both the snapshot writer and generator. The
  published January 20 lecture follows the ordinary event URL retirement
  process. Historical snapshots and offline fixtures remain evidence of
  earlier collection. A separately authorized source can supply future museum
  listings.
- The San Jose Jazz Summer Fest lineup was retired on December 23, 2026.
  Its December 22 Mini observation contained zero upcoming performances.
  The December 23 runs and a 9:46 AM PT request with the existing aggregator
  User-Agent received HTTP 202 SiteGround CAPTCHA pages. Remove the lineup
  adapter from the snapshot, generator, and required source health rows.
  Keep its parsers and historical observations for offline verification.
  The year-round San Jose Jazz calendar has its own access hold below.
- San Jose Museum of Art is owned by the Playwright snapshot. Its redundant
  direct HTTP adapter was retired after Cloudflare began returning a managed
  403 challenge; browser failures retain that source's last healthy future rows.
  Calendar date labels are not clock times, and a museum listing does not
  establish paid admission. The browser adapter leaves both unknown unless
  sourced. Verified October–December 2026 detail-page corrections live in
  `eventSourceFacts.mjs`, apply before publication filtering, and preserve free
  admission versus a tour included with paid museum admission. A rejected
  browser request remains an error; these corrections do not imply that the
  live crawl recovered or authorize bypassing the challenge.
- City of Los Altos was retired on 2026-09-20 at Stephen's explicit request
  after its calendar HTML and published Main Calendar iCal both returned a
  managed Cloudflare 403. Do not retry or bypass the city endpoints. The prior
  general refresh had published an empty city source because output guards
  depended on strict mode; those guards now apply to every invocation.
- Los Altos Village Association supplies replacement downtown coverage through
  the public Tribe REST feed advertised by its calendar at
  `https://downtownlosaltos.org/events/list/`. Its robots rules allow that feed,
  and the Mini verified HTTP 200 with nine upcoming listings on 2026-09-20.
  Attribute these events to the association, never to the city government.
  Preserve Pacific dates/times, all-day status, venue, event links, and unknown
  pricing (a blank cost is not free). It is a seasonal organizer source under
  the normal optional-source policy, with a required health row and the same
  per-source future-coverage checks as other adapters. It does not replace city
  meeting or recreation-program coverage. Libraries, the History Museum, Stage
  Company, and Linden Tree continue supplying their own Los Altos events.
- Opera San José retired the CivicPlus iCal at `/events/?ical=1` when the site
  moved to Divi production pages (404 on 2026-09-11). Tribe iCal/REST exports
  are not published; the adapter reads the `26-27-season` lander for current
  `/productions/*` slugs and each page's server-rendered performance rows.
- Mexican Heritage Plaza reads its public `/allevents` HTML calendar and each
  dated detail page. Its robots policy excludes `?format=json`. Preserve the
  detail page's program text and admission terms: the October 2026 calendar
  preview for Fiesta Navideña incorrectly repeated Avenida de Altares. An
  image-only detail keeps empty copy; never substitute another event's preview.
  When Squarespace omits the upcoming list, require a blank slot between the
  upcoming and past markers and a complete list of past cards with valid
  public links, titles and dates strictly before today in Pacific time. Check
  both dates for a multi-day event. Only upcoming listings need detail fetches.
  Missing dates, mismatched details and HTTP/parser failures remain failures
  in both scheduled and manual runs.
- MOAH, Kepler's and East West also exclude `?format=json`. Their registered
  adapters use `scripts/lib/squarespace-public-events.mjs` to read ordinary
  public calendars and dated HTML detail pages, with sequential paced requests.
  Match the visible heading and occurrence date, retain event-scoped body
  admission/audience evidence, and never turn a started single-day workshop
  into an ongoing exhibit. See `qa/2026-11-07-0107z-fact-check.md`.
  The museum files its [BayLUG Holiday LEGO Show](https://www.moah.org/moahevents/baylug-holiday-lego-show)
  as one Squarespace record spanning the whole run. The calendar still carried
  it on December 6, but the generic run mapper discarded the record after its
  December 5 opening time. Build dated occurrences only on the Saturdays and
  Sundays in the museum's published interval. For December 5, 2026 through
  January 9, 2027, [BayLUG](https://baylug.org/baylug_event/annual-holiday-show-2026-2027/)
  confirms 11 AM to 4 PM with last admission at 3:30 PM and no listed weekend
  exceptions.
- The Christmas Crèche Exhibit reads its organizer's
  [Plan Your Visit page](https://www.christmascreche.org/plan-your-visit).
  The site's robots policy allows this public, server-rendered Wix page. The
  adapter uses the explicit season and daily hours, checks each program
  heading against that season, and includes the day's marionette times and
  evening program on the exhibit listing. Expired seasons produce no rows.
  An unreadable page or a broken schedule surfaces as a source error.
- San Jose Theaters (California Theatre, San Jose Civic, Center for the
  Performing Arts, Montgomery Theater) moved from sanjosetheaters.org to Visit
  San Jose in September 2026. The old All-in-One Event Calendar iCal export
  began answering HTTP 200 with the `https://www.sanjose.org/theaters` HTML
  landing page; the adapter parsed zero VEVENTs as an empty success and the
  per-source regression guard blocked the 2026-09-22 refresh ("lost 59
  still-upcoming source records") — the guard was right and stays as is. The
  adapter now reads the public `/event-listings` JSON that the theaters page
  itself loads, keeps the rows that page keeps (`field_team_san_jose_theater`
  or one of the four houses), and takes show times from each listing's own
  detail page: the structured When time for single nights, the presenter's
  per-performance list for runs. Multi-night Opera San José and Broadway San
  Jose runs are skipped because fetchOperaSanJoseEvents and Ticketmaster
  already carry them under titles the dedup cannot match. Presenter listings
  that name a P.O. box resolve to the house named in their copy, and addresses
  come from a canonical map, never the listing. Every failure throws (HTML in
  place of JSON, no theater rows, more than a fifth of detail pages failing,
  nothing parsed), so a future move reads as one degraded source rather than a
  blocked refresh. robots.txt is stock Drupal and allows both paths. iCal
  adapters now call `assertIcalCalendar`, so an HTML page served from an old
  export URL is a source error there too.
- SJDA (Downtown San Jose) was retired 2026-08-24, and unlike SJMA the whole
  site is walled rather than one endpoint: the events API, `/events/feed/`,
  `?ical=1` and the sitemap that sjdowntown.com's own robots.txt advertises all
  answer 403 with a Cloudflare interstitial. The refusal is deliberate and
  stated, not just a bot wall — robots.txt names and disallows ClaudeBot, GPTBot,
  CCBot, Bytespider, Amazonbot, Google-Extended and meta-externalagent, and it
  disallows `CloudflareBrowserRenderingCrawler` too, so a headless browser is
  refused as explicitly as an HTTP client. Do not re-register the adapter, give
  it a browser User-Agent, or move it to the Playwright snapshot the way SJMA
  went; every one of those is the sidestep the host has asked us not to make.
  The coverage cost is real — roughly 332 upcoming downtown records, and no other
  adapter covers that beat, though downtown venues with their own adapters (SAP
  Center, San Jose Theaters, City Lights) are unaffected. SJDA does still
  reach us through the sanctioned channel: sjda@sjdowntown.com mails events to
  the inbound intake address, at a couple of events rather than hundreds. If
  downtown coverage needs restoring, ask SJDA for a feed — do not re-scrape.
- Saratoga's direct city-calendar adapter was retired on 2026-10-23 after a
  fresh robots review. Its policy excludes calendar, RSS and iCalendar
  collection paths for named AI crawlers. Do not rely on the configured
  iCalendar URL's mixed casing to escape the lowercase exclusion, or substitute
  another export, host, header or browser. No city calendar content was fetched
  during this review. Preserve the captured winter-clock parser regression
  offline with an example.test feed URL. The nine previously published city
  listings are not established cancellations: correct SMASH against its own
  organizer, leave the others intact, and let the ordinary refresh maintain
  their retired URLs. Newsletter intake and independent organizers remain
  separate source channels; the old source-health row is historical.
- The Town of Los Gatos iCal adapter was retired on 2026-12-01 after a fresh
  robots review. A normal request to `https://www.losgatosca.gov/robots.txt`
  returned HTTP 200. Its `User-agent: *` group has disallowed
  `/common/modules/icalendar/` since a block "added 2026-10-20 by
  Add-RobotsRules", and its group for ClaudeBot, GPTBot and other named AI
  crawlers also excludes `/calendar.aspx` and `/Calendar.aspx`. The adapter had
  kept requesting `/common/modules/iCalendar/iCalendar.aspx?catID=16`. Don't
  rely on that mixed casing to escape the exclusion, and don't substitute
  another export, host, header or browser. The calendar wasn't requested
  during the review. `catID=16` was the Town's special-events category (Fourth
  of July, Music in the Park, Oktoberfest, Art & Wine, St. Mary's fair). It
  published 7 rows in mid-August, its last row was October 4, and it reported
  `empty` from about October 10. That empty is not evidence of a quiet season.
  Town events still reach us through the City Newsletter intake. Music in the
  Park reads an ordinary Town page, `/350/Music-in-the-Park`, which robots
  allows. Verified one-offs such as the Children's Holiday Parade go through
  `fetchMiscHardcodedEvents` with their organizer's evidence.
- VBO's Pear Theatre, Sunnyvale Community Players and Hammer Theatre adapters
  were retired on 2026-10-24. A normal request to
  `https://plugin.vbotickets.com/robots.txt` returned HTTP 200 with
  `Disallow: /v*/`; all three adapters requested occurrence dates from
  `/v5.0/controls/events.asp`. Remove those request implementations and source
  registrations. Do not substitute another version, host, identity or browser
  for the excluded calendar controls. The separately allowed ticket landing
  pages do not establish every performance's dates; no excluded control was
  requested during review. Keep the pure parsers and their offline fixtures.
  The 103 existing rows from these adapters are not confirmed cancellations;
  leave their facts intact and let ordinary refresh maintain retired URLs when
  they leave the feed. Historical source-health rows describe their earlier
  collection. Independent organizer/newsletter records remain separate channels.
  Restoring direct collection requires an approved source channel.
- Mountain View and Los Gatos Library LibCal collection was retired on
  2026-10-24. Normal requests to each tenant's `/robots.txt` returned HTTP 200
  with `User-agent: GPTBot` and `Disallow: /`. No calendar, occurrence or list
  endpoint was requested after reviewing those exclusions. Remove both source
  registrations and all LibCal request code, including the optional live venue
  verifier. Do not substitute an endpoint, host, header or browser. Retain the
  pure captured-row parser and location/attendance fixtures offline. Existing
  published library rows are not established cancellations; leave their facts
  intact and let ordinary refresh maintain retired URLs when they leave the
  feed. Historical health rows describe earlier collection. Restoring either
  tenant requires an approved source channel; BiblioCommons and independent
  newsletter/organizer records remain separate channels.
  Mountain View's approved channel (2026-12-02) is the library's own monthly
  eNewsletter, The Next Chapter. The City sends it through its GovDelivery
  account, CAMOUNTAINVIEW, whose city newsletters already reach
  `events@in.southbaytoday.org` from `MountainView@public.govdelivery.com`
  (`inbound-publisher-city.mjs` maps that sender to Mountain View). Each issue
  lists storytimes and other programs with their dates. Winter Outdoor
  Storytime was listed for Tuesdays, January 6, 13, 20 and 27. [January 2026
  issue](https://content.govdelivery.com/accounts/CAMOUNTAINVIEW/bulletins/3ff06fd)

  From August 20 to December 2, 2026 the intake received a dozen City topics from
  that account but no library issue, because the library topic wasn't
  subscribed. GovDelivery's signup form carries MTCaptcha, so a person
  subscribes the intake address at
  `https://library.mountainview.gov/connect/subscribe-to-news`; an agent does
  not. `public.govdelivery.com/robots.txt` allows `/accounts/`, but
  `library.mountainview.gov` refuses robots requests with HTTP 403. Issues then
  arrive as ordinary newsletter intake, and the generator needs no change.
  The Playwright coverage baseline explicitly excludes these two retired
  sources only while their tasks are absent. Their 217 historical rows in the
  October 24 snapshot otherwise made every fresh run fail the 60% guard
  (441 to 224 events). Unknown task removals and losses among remaining sources
  retain the same thresholds. Old snapshot bytes are not rewritten or restamped;
  the next complete guarded refresh and slug ledger handle the transition.
- Japanese American Museum of San Jose (JAMsj) live collection was retired on
  2026-10-23. A normal request to `https://www.jamsj.org/robots.txt` returned
  HTTP 200 with `Disallow: /` for GPTBot, ClaudeBot and other named AI agents.
  The generator still registered a Squarespace adapter for that host. Remove
  its request code and registration; do not substitute another export, host,
  header or browser. No content page was fetched after the exclusion was
  observed. The six previously published future listings are not confirmed
  cancellations and are left unchanged; the next ordinary refresh may retire
  their URLs through the existing slug ledger. Historical source-health rows
  describe the earlier run, not restored collection. Any future ingestion
  requires an approved source channel.
- Hicklebee's HTTP adapter recovered on 2026-08-29 by removing spoofed
  Safari headers. At that time Node's default headers returned event HTML
  while browser headers triggered a Cloudflare challenge. Keep that historical
  diagnosis distinct from current access permission: do not add a browser
  User-Agent, Accept, or Sec-Fetch headers. `/events` is current-month-only;
  the old HTTP implementation walked `/events/YYYY/MM` and parsed `event-list__*`,
  rather than the footer's single `event-block__*` widget.
  The obsolete Playwright duplicate was removed on 2026-10-22 after repeated
  `networkidle` timeouts; the generator had already recorded four future
  Hicklebee's rows through its HTTP adapter that morning. No publication or
  carry-forward guard was relaxed.
  **Current access policy (2026-10-22):** a normal Mini request for
  `https://hicklebees.com/robots.txt` returned 200, but its named-agent group now
  disallows GPTBot, ChatGPT, Claude and several other crawlers. The wildcard
  group also requests `crawl-delay: 10`. This differs from the August policy
  recorded here previously. Agent-driven live verification stopped after this
  robots read: do not change identity, headers, hosts, or tools to evade those
  exclusions. Any future live ingestion requires an approved source channel
  and a new decision to restore it. Prior generated rows and passing offline
  tests do not establish source permission.
  With no approved channel available, the HTTP adapter is also retired from
  the scheduled generator. Its request code and registration were removed, so
  the next refresh cannot treat this access gap as fresh Hicklebee's coverage.
  The four previously published rows may leave the feed at that refresh; this
  is an explicit source retirement, not a successful empty season. The pure
  parser and fixtures remain offline. Stephen accepted permanent retirement
  on 2026-10-22; no source-permission or replacement-feed follow-up remains for
  this incident. Close the scraper alert on verified retirement without
  claiming that the venue's live crawl recovered.

## October 22 Playwright zero-source review

The repeated zeros belonged to one health incident, not thirteen independent
outages. These are source dispositions, not an empty-season allowlist. Counts
below come from the same morning's committed output or the scoped live checks;
only date-backed records count as coverage.

| Task(s) | Verified disposition |
| --- | --- |
| City of Mountain View, Sunnyvale, San Jose | Existing blocked CivicPlus paths; direct adapters were already disabled. Browser zeros do not prove a quiet calendar or restored city coverage. Do not bypass the restrictions. |
| The Tech Interactive (legacy) | The Tech Upcoming supplied 11 events in the same snapshot. |
| Hicklebee's | Both live adapters remain retired at Stephen's instruction. This is the accepted incident outcome; no replacement-feed follow-up remains. Four prior future rows may leave the feed on refresh. |
| SCCCFD (Eventbrite) | The generator's structured organizer adapter supplied six rows; this browser parser is redundant coverage. |
| Hammer Theatre | The generator's first-party adapter supplied 61 rows; the legacy browser zero is not a venue outage. |
| Palo Alto Art Center | The configured cityofpaloalto.org host denied a normal robots request with HTTP 403. Treat as an access gap, not an off-season. Do not probe alternate hosts to sidestep it. |
| Downtown Mountain View | `/events` returned 404; the domain's homepage redirected to a real-estate page at galliteam.com. Retired the obsolete task without claiming replacement coverage. |
| California's Great America | Live event index showed only “More Days & More Fun Through 11/1” and “Select Dates thru Nov. 1,” with no enumerated occurrence dates. Do not turn a park-opening promotion into invented calendar entries. |
| Books Inc | Genuine parser drift: the rendered cards dropped the regional-label line required by the old regex. The current calendar's Event JSON-LD carries explicit years, Pacific offsets, clocks and addresses. The repaired adapter recovered six South Bay listings from the live first page; Pruneyard maps to Campbell. Missing prices remain unknown. |
| Barnes & Noble, Half Price Books | Normal robots requests returned HTTP 403 (Akamai / Cloudflare). No alternate endpoint, browser identity, or challenge attempt was used. These zeros are not verified quiet seasons. |

POST separately recovered two events on its existing sequential retry. SJMA's
known 403 retained six still-future listings through the unchanged error guard;
its retired direct HTTP adapter remains retired.

### October 24 follow-up: classify repeated zeros before alerting

The same ten empty tasks recurred in the 15:52 and 16:08 UTC snapshots, which
both retained 224 events from 20 sources. Repetition alone did not establish a
selector regression or a cancellation. The current review supersedes the
October 22 counts and Hammer disposition above:

- Mountain View, Sunnyvale and San Jose still refused normal robots requests
  with HTTP 403. Half Price Books did too. No calendar content or alternate
  identity was requested after those refusals.
- Palo Alto's robots file now returns 200, but excludes the Art Center's
  `Events/*` and `Our-Calendar` paths under its published department paths.
  Do not use a bare path, another department spelling or another host to avoid
  those exclusions. The browser collector is retired; restoration requires an
  approved source channel. This remains an access gap, not a quiet season.
- Hammer's VBO collector was retired on October 24; the October 22 report of
  61 direct-source rows is historical. A normal request to
  `https://hammertheatre.com/robots.txt` now returns HTTP 403 (error 1010).
  No event page, VBO control or alternate channel was requested in this review.
- The Tech Upcoming supplied ten dated browser rows. The fire department's
  structured organizer adapter supplied four dated rows, two of which were
  published inside the feed's horizon. Their legacy browser zeros are not
  evidence that the corresponding organizations have no events.
- Great America's allowed [event index](https://www.sixflags.com/cagreatamerica/events)
  and its [linked promotion](https://www.sixflags.com/cagreatamerica/events/more-days-more-fun) still offer
  only “More Days & More Fun Through 11/1” / “Select Dates thru Nov. 1”.
  Neither establishes individual event occurrences. Do not invent dates or
  fetch the `/api/` paths excluded by its robots policy.
- Barnes & Noble's store-host robots request now returns 404. Ordinary HTTP
  requests return store-page shells without dated events, while the default
  browser receives 403 from both configured store pages. Stop at that refusal;
  the shells do not establish a successful calendar crawl or a quiet season.
- SJMA still reports its actual HTTP 403 and retains six prior future rows.
  Retention is not a successful live crawl and does not restore its retired
  direct adapter.

The browser wrapper now records main-frame HTTP 401, 403 and 429 responses as
access errors even when an adapter swallows the failure or returns partial
rows. Unrelated resource/iframe refusals do not turn a valid empty calendar
into an error. Existing specific errors, bounded future-row retention,
coverage thresholds and freshness checks remain unchanged.

The Mini's `sbs-playwright-scrape` recipe must classify fresh source health
against the latest review and current date-backed alternate coverage before
notifying MILO. Already reviewed, unchanged gaps and undated promotions stay
visible in source evidence without creating another repair request. New parser
errors, unknown persistent zeros, failed alternate coverage or unexpected loss
of retained future rows still require an exact actionable alert. A source name
in this document is never an empty-season allowlist.

## November 6: POST access refusal and collection hold

The November 6 snapshots at 14:01:22.547Z and 17:38:14.302Z both recorded
HTTP 403 at `https://openspacetrust.org/events/`. The latter snapshot was
published at `01ad711ea04e2f04815bbcfb97fe486ad46069b3`. This supersedes the
October 22 POST recovery above: it is a reviewed access gap, not a selector
defect, a quiet season, a cancellation or proof of restored access. This
review used the captured producer evidence; no repeat POST request was made.

The legacy Chrome/124 User-Agent override and Cloudflare-settling wait have
been removed. POST remains a registered task under an explicit access hold.
It makes no network request and reports the captured HTTP 403 with its original
observation time and `collection not attempted`. Do not probe alternate hosts
or endpoints, change browser/client identity or add challenge workarounds.
Resuming collection requires a source-policy review establishing an approved
channel or permission. This is not source retirement or a schedule change.
The historical event parser remains available only for offline fixtures.

Both previously published future rows remain eligible for the unchanged
error-retention path: December 4 **Bear Creek Redwoods Hike** and December 12
**Hike at Calero County Park**. The captured snapshot contains 185 unique rows
from 19 source labels, with 180 live rows and five retained rows (SJMA three,
POST two); no future IDs were lost. These are historical snapshot counts.
POST health remains `status: error` and `carriedForward: true` while eligible
rows remain. `liveCount` stays zero and `retainedCount` is separate from the
legacy retained-inclusive `count`; a new whole-snapshot timestamp does not
establish fresh POST collection. Ordinary date expiry, cancellation filtering,
snapshot freshness and aggregate/per-source coverage guards remain in force.
Do not restamp or edit old snapshots to imply a successful source check.

The installed Mini `sbs-playwright-scrape` recipe already requires consulting
the latest dated review before alerting. An unchanged POST hold/refusal with
intact eligible retained rows stays visible in local source evidence without
another MILO repair request. New parser defects, changed access conditions,
failed alternate coverage, unexpected loss of still-eligible retained rows,
and freshness/coverage failures remain actionable. Normal expiry is not an
unexpected loss; this disposition is not a blanket suppression by source name.

## October 29: retire the Timely theater mirror

The browser's legacy Timely stream supplied nine November theater listings
one hour earlier than the existing Team San Jose occurrence-page adapter.
Both copies survived because their shared source label and different clocks
could represent separate performances. Eight fresh dated organizer pages
confirm the later clocks; the ninth authoritative record retains its previously
reviewed facts after a fresh page request returned HTTP 403.

Remove the Timely browser task and reject its generic
`https://www.sanjose.org/theaters` snapshot rows at ingestion. The existing
direct adapter remains the theater source. Preserve the raw historical browser
snapshot rather than relabeling it as a fresh collection. Do not restore the
mirror as fallback coverage. Evidence and exact corrections:
[`2026-10-29-2307-fact-check.md`](qa/2026-10-29-2307-fact-check.md).

## October 30: Mountain Winery upstream empty calendar

The persistent zero is a **verified upstream empty concert calendar**,
consistent with the end of the published concert schedule. It is not evidence
of parser drift or a reason to retire the source.

The official [concert series page](https://www.mountainwinery.com/concert-series/)
publishes its calendar file in the event container's `data-file` attribute:
[`events/35/events.json`](https://aegwebprod.blob.core.windows.net/json/events/35/events.json).
At 08:19 PT on October 30, a normal Mini request received HTTP 200 and
`{"meta":{"total":0,"locale":"en-US","page":1,"rows":100},"events":[]}`.
The response's `Last-Modified` was October 30 at 08:15:10 PT. This is a fresh
empty upstream payload, not a failed selector applied to populated cards.

A scoped Mini browser run at 08:38 PT confirmed HTTP 200 for both the page and
that same empty calendar payload. The calendar initialized its month-list and
event containers but displayed no dated cards or detail links, including after
an additional seven-second settle. The existing `scrapeMountainWinery` and
`runScraper` wrapper returned zero events with `error: null`. This check left
the source code and generated snapshots byte-for-byte unchanged. All 66
official-source and Playwright resilience tests passed on the Mini.

The last retained source row was **Foreigner with Alex & Justina Lucero** on
October 28, 2026 at 7:30 PM. The official
[AXS event page](https://www.axs.com/events/1390753/foreigner-tickets) confirms
that date, venue and supporting act. The row aged out after its date in
`a68ecdbc`; both the October 30 Playwright snapshot and generated event database
contain zero Mountain Winery rows. There were no still-future Mountain Winery
rows to retain. The venue's older detail URL now renders from the same empty
calendar file, so it is not independent evidence of a later show.

This review establishes the currently published empty calendar. It does not
establish that the venue will add no further concerts, that its next season is
announced, or that ordinary wine-tasting hours are dated concert occurrences.
Keep the source enabled and its zero/error health visible. Apply the normal
freshness, access-error and still-future-row guards on every run; a later
populated calendar, parser error or lost future coverage requires a fresh
source check. This dated disposition is not an empty-season allowlist.

## November 23: Children's Discovery Museum celebration cards

This was parser drift. The 8:05 a.m. PT Mini snapshot (`8d50021d`) recorded
the third consecutive zero. A scoped run using the normal Mini browser returned
HTTP 200 and showed three cards under [Upcoming Celebrations](https://www.cdm.org/calendar/).
The importer returned zero because it expected a program label before the title.
The prior Toddler Storytime row expired on November 22. The program runs
Wednesday through Sunday, so Monday had no storytime occurrence.

The importer now reads each celebration article's title, date label and
official event link. A yearless card can cross January 1 when its printed
weekday agrees and the date is inside the 180-day event horizon. Explicit past
dates stay expired. The calendar and the organizer's structured event date
agree on January 9, 2027 for El Día de los Tres Reyes Magos. The detail page's
body separately mentions January 10. Use January 9.

The dated cards do not supply start times. The normal event refresh still
requires a verified clock for one-day events. Previously verified facts and
City Newsletter coverage provide the published clocks for Menorahs & Miracles
and El Día de los Tres Reyes Magos. Noon Year's Eve remains covered by
City Newsletter. The scoped Mini detail probe received HTTP 403 from the
Menorahs & Miracles link. The importer reads the calendar cards alone.

## December 1: family-outing coverage gaps

A family outing search for Saturday, December 5 found three verified
kid-friendly events SBT didn't list. None of them was parser drift.

- **Environmental Volunteers** ("Holiday Hikes & Hands-on Fun", EcoCenter,
  Palo Alto Baylands) was never in scope. `fetchEventbriteEvents` is still
  unregistered because Eventbrite removed `/v3/events/search/`, and SC County
  Fire was the only Eventbrite organizer page SBT read. The new
  `fetchEnvironmentalVolunteersEvents` reads Environmental Volunteers'
  organizer page the same way. robots.txt allows `/o/` and `/e/` for every
  user agent and names no AI crawlers. The organizer list's `end_time` only
  repeats the start, and it has no summary, so the adapter also reads each
  event page's `__NEXT_DATA__` for the summary, end time and age rule. A series
  page (the Saturday walks) spans the whole run, so a series takes its date
  and clock from the organizer list and publishes no end time. If an event
  page can't be read, the organizer's facts still publish with a generic
  description. The listing's walk times for December 5 are a verified
  correction in `eventSourceFacts.mjs`.
- **The Los Gatos Children's Christmas/Holidays Parade** (December 5, 11 AM)
  would have come from the Town calendar, which is now retired (see above).
  It is a `fetchMiscHardcodedEvents` row backed by LGS Recreation's parade
  page, 2026 FAQ and street-closure letter.
- **Roaring Camp's Holiday Lights Train** (December 5–6 and 12–23, departing
  5:00 and 6:30 PM from the Santa Cruz Beach Boardwalk) is in
  `fetchSantaCruzPicks`, sourced from `roaringcamp.com/holiday-lights`. Its
  Holiday Tree Walk is not. Neither its event page nor the steam-train page
  gives departure times; both link to FareHarbor's booking calendar, and
  `fareharbor.com/robots.txt` disallows `/embeds/book/` for every user agent.
  A one-day event needs a verified clock, so the Tree Walk waits until Roaring
  Camp publishes its times somewhere readable. The expired spring and summer
  Roaring Camp rows were removed from that list at the same time.

`fetchLgChamberEvents` was removed the same day. It was a hand-made list of
April–October 2026 mixers. It reported `empty` on every run after its last row
on October 1, which looks the same in source health as an adapter that broke. Chamber
coverage would need an adapter for its ChamberMaster calendar, which robots
allows apart from `/events/search`.

## Campbell Recreation coverage gap on December 6

The December 6 refresh at 19:28 UTC reported `fetchCampbellEvents` healthy
with three theatre listings. A fresh read of the configured community feed
also omitted Storytime with Santa. The incident check found zero items in
the separate Recreation & Community Services and Campbell Community Event
Calendar RSS categories. The city's Special Events page mainly covers
permits and projects. [Community RSS](https://www.campbellca.gov/RSSFeed.aspx?ModID=58&CID=14-Community-Event-Calendar) · [Special Events page](https://www.campbellca.gov/396/Events-Initiatives-Projects)

- The November 4 commission packet lists two $30 Storytime with Santa dates
  at the Campbell Community Center. Public packets vary with the meeting
  schedule. The December 2 entry was a meeting cancellation notice.
  [November packet, page 14](https://campbellca.gov/AgendaCenter/ViewFile/Agenda/_11042026-3295#page=14) · [Commission agenda index](https://campbellca.gov/AgendaCenter/Parks-Recreation-Commission-5)
- The fall guide confirms Room M49 and a sibling discount. The catalog showed
  activity 7900.22 on Sunday, December 6, 2–4 PM, for ages 12 and under.
  Registration closed at 2 PM and enrollment was 30 of 36 when checked. The
  catalog repeated the activity under Toddler Classes, Youth Specialty
  Classes and Special Events. The guide's December 4 session had dropped
  out of the catalog by December 6.
  [Fall guide, page 11](https://campbellca.hflip.co/e0cb8717aa.html) · [Registration listing](https://secure.rec1.com/CA/campbell-ca/catalog/index/aa849137a458956c897eb84221909331?filter=c2VhcmNoPXN0b3J5dGltZQ%3D%3D)
- The city's holiday announcement links to the catalog's Special Events
  category. It listed Elves’ Fun Shop on December 12 (7901.20, 10 AM–3 PM,
  $52) and five separately booked Kids’ Nights from January through May
  (7902.30–7902.34, 6–9:30 PM, $36), all in Room M49. The city also published
  the February 6 Valentine Fun Run schedule and fees. The catalog lists race
  sponsorship offers alongside public registration.
  [City holiday announcement](https://nextdoor.com/agency-post/ca/campbell/city-of-campbell/the-holiday-season-is-almost-here-and-campbell-recreation-has-some-festive-529327291/) · [Valentine Fun Run](https://www.campbellca.gov/valentine) · [Winter/spring guide](https://campbellca.hflip.co/88844359cf.html)

CivicRec serves the catalog through a JavaScript registration interface.
Its robots file is empty. CivicPlus's terms address automated extraction
and expressly authorized feeds. The earlier camp-price code uses browser
selectors. The city's robots rules exclude its iCalendar paths and also
exclude the calendar and RSS feed paths for named AI crawlers. The
flipbook host limits use of its materials to viewing. [Catalog terms](https://www.civicplus.help/legal-center/docs/civicplus-terms-of-use) · [City robots rules](https://www.campbellca.gov/robots.txt) · [Flipbook terms](https://api.heyzine.com/legal/terms-of-service)

Automatic coverage remains unresolved. CivicPlus supports a public event
feed that the city can generate. The city also offers its own Recreation
newsletter. The inbound snapshot contains Campbell's theatre newsletter.
Delivery and event coverage for the Recreation newsletter remain unverified.
[Recreation newsletter](https://www.campbellca.gov/Recreation/index.htm) · [Public feed setup](https://www.civicplus.help/recreation-management/docs/integrate-recreation-management-and-web-central-calendars)

Until an authorized feed is available, use the existing editorial intake in
`scripts/lib/campbell-recreation-events.mjs`. Keep the community RSS import
for the listings it carries. Review the current seasonal guide and Special
Events category, then verify the date, Pacific time, venue, age rule, fee and
registration status against the matching city listing. Enter one row per
independently bookable occurrence and omit ordinary classes, sponsorships
and registration deadlines. The usual refresh filters past dates and
deduplicates syndicated copies. [Current activity guide](https://campbellca.gov/230/Activity-Guide-Registration)

Keep enrollment counters in the source. A waitlist can stay active after the
headcount drops, and staff can hide closed or canceled sessions. A missing
row leaves cancellation unconfirmed. Update the dated record when the
organizer confirms a change. Use the existing registration status for
confirmed full or closed sessions and the existing cancellation handling
for confirmed cancellations. [Waitlists](https://www.civicplus.help/recreation-management/docs/activate-a-waiting-list) · [Closed sessions](https://www.civicplus.help/recreation-management/docs/hide-program-period-sessions) · [Cancellation visibility](https://www.civicplus.help/recreation-management/docs/organization-options-guide)

## The Tech Interactive's IMAX listings

The Playwright collector identifies multi-day film runs by their official
booking links on the museum's Hollywood IMAX list. It reads the Pacific
date, title, showtime and matching ticket link from the film's entry in
the museum's Daily Schedule. The start and end of a run on Upcoming Events
do not establish screening times. Existing IMAX showtime IDs use the same
clock format as before, so their event URLs stay stable.

The clock is in the first paragraph after the film's `h4`. The ticket can
appear there or after the synopsis. Collect links only up to the next film
heading and require a single distinct ticket matching the catalog title.
Never follow the ticket links. On December 17, 2026 the separate ticket
paragraph was the difference between zero and eight dated screenings of
*Dune: Part Three* for December 17–20. Check the dated rows even when the
coverage warning below is expected.

The museum publishes one week at a time. When a run extends outside the
published days, or the weekly schedule fails to load or parse, The Tech
Upcoming records the gap as an error and still reports its live rows.
Only previously verified Daily Schedule showtimes on uncovered dates can
be retained for a partial result. A later run with dates still outside
the posted week is a known coverage limit. A failed page, broken parser,
or loss of previously verified showtimes warrants investigation.

## December 16, 2026 — Santana Row weekday schedules

The [calendar](https://santanarow.com/events/) returned six cards but the
browser snapshot showed zero Santana Row events after the December 15 listings
expired. The [Snow Showers details](https://santanarow.com/event/snow-showers/)
confirm Tuesdays and Saturdays from December 1 through 29, 6–8 p.m. Pacific,
in Park Valencia in front of Maggiano’s. The four remaining evenings were
December 19, 22, 26 and 29. The half-hour snow intervals share one listing
per evening.

Individually dated hours take precedence. For a bounded range within one
year, the importer also accepts a single “every” rule naming one or two
weekdays with shared start and end times. Check both feeds for one row per
remaining date and verify live counts separately from retained rows.
Leave Cielo’s weekday span and the two promotions without hours out.
The New Year’s Eve restaurant roundup and Work On The Row job listings
remain excluded. Recheck the organizer if the schedule changes.

## December 19, 2026 — Linden Tree Books Outdoor Storytime

The Mini loaded the [bookstore calendar](https://www.lindentreebooks.com/events-calendar/)
with HTTP 200, and the scraper returned zero future rows without error. The
December 18 ornament workshop had already passed. Outdoor Storytime was
advertised for Sundays at 10:30 a.m. without individual dates or holiday
exceptions. The published feed also had zero upcoming Linden Tree events.

When a fresh check confirms these conditions, record an undated weekly program
with zero eligible events and keep the evidence in the source-health report.
Reserve repair alerts for changes that need investigation, such as a missed
dated listing, a scrape error, or loss of an eligible future row.

A [bookstore flyer](https://jowu.co/wp-content/uploads/2026/12/jo-wu-linden-tree-sst-april-18-1.png)
on [author Jo Wu's site](https://jowu.co/2026/12/01/cover-reveal-and-upcoming-events-for-a-village-made-of-rainbows/)
confirms her guest storytime on April 18, 2027 at 10:30 a.m. Recheck the
bookstore calendar for this occurrence before publishing. Linden Tree entries
require the exact occurrence date on a source page on the bookstore's domain.

## December 22: downtown San José family programs

The Tech Interactive's Upcoming Events mixes a dated Polar Play Days season
card with individually dated copies of the same program. The season card's
first and last timestamps name its bounds. The museum's Daily Schedule lists
the public hours for individual days. The collector reads both the rolling
week and the explicitly dated holiday hours, skips closed days, and honors
later public entry on member mornings. It publishes one listing per verified
date inside the season and retains a separately dated card when no daily
hours are posted for it. The IMAX collector and Polar Play Days share one
Daily Schedule request. [Upcoming Events](https://www.thetech.org/explore/upcoming-events/)
· [Daily Schedule](https://www.thetech.org/visit/daily-schedule/)
· [Museum announcement](https://www.thetech.org/about-us/press-office/press-releases/press-releases/press-release-12-2-26/)

The December 22 schedule gives December 23 public hours of 10 AM–5 PM and
December 24 hours of 10 AM–3 PM. The museum closes December 25. On January 3,
public admission begins at 11 AM after a member hour. Activity hours and
ticket requirements can differ from museum entry hours. The season ends
January 3, 2027. [Polar Play Days](https://www.thetech.org/polar)

December 22 requests to both organizers' robots files returned HTTP 403 on
the MacBook and Mini. The downtown Santa sessions and LEGO Winter Wonderland
are confirmed coverage gaps. The museum's existing calendar job remained
healthy, but the activity card omits the start and end times needed for dated
publication. The activity's hours and exceptions are on a separate detail
page. Christmas in the Park's pet photo slot is separate from its general
sessions, and its season-ended message appears alongside the schedule in the
indexed text. Adding either program requires an approved collection channel
that supplies the schedule. [Santa schedule](https://christmasinthepark.com/programs/santa-visits/)
· [Museum calendar](https://www.cdm.org/calendar/)
· [LEGO activity schedule](https://www.cdm.org/recurring-event/lego-winter-wonderland/)
· [Museum hours](https://www.cdm.org/hours-pricing/)

## December 23: San Jose Jazz year-round calendar access hold

The Mini's Playwright collector received HTTP 202 with
`sg-captcha=challenge` at `https://sanjosejazz.org/events/`. The page
navigated during extraction. The December 23 report at 16:04:57.685 UTC
records an access refusal. The preceding successful snapshot contained 30
upcoming listings. The December 23 snapshot retained all 30 with zero live
rows. The older combined calendar contained 24 of those listings.

The year-round collector remains registered and makes no requests during the
hold. It reports the captured refusal with the original report time and
`Collection not attempted`. Its health stays at `error` with zero live
rows. Eligible listings retain their original data and expire normally.
Cancellation filtering and freshness and coverage checks still apply. New
shows and changes to existing shows may be missed while collection is held.

The unchanged hold stays in the scheduled run's source-health record. New
evidence of changed access, unexpected loss of eligible listings, and other
freshness or coverage failures still require review. Resume collection only
after a source-policy review confirms an approved channel or permission. Keep
the existing calendar URL and browser identity during the hold and leave the
service unprobed.

## Other refresh safeguards

- Inbound events arrive as one Vercel Blob shard per intake email (866 as of
  2026-08). Shard reads are bounded to 24 at a time and retry transient
  failures. What still fails is weighed, not simply counted: a subset (up to 5%,
  minimum 2) degrades the pull with a warning and a `shardFailures` stamp in
  `_meta`, while a larger share blocks. This is not a catch-and-empty path — the
  failures are reported, and the zero-events and coverage-regression guards
  still gate the write. A failed shard *listing* always blocks, because without
  a denominator a silent undercount is indistinguishable from a clean read.
  Three unreachable shards out of 860 aborted the 2026-08-23/24 refreshes after
  the 40-minute Playwright stage had already produced good data.
- `eventCount` in `upcoming-events.json` is derived data. `generate-events`
  writes it with `events` so they cannot disagree, but the editing routines
  (fact-check, copy-edit, one-off backfills) mutate `events` directly. The
  tracked `scripts/hooks/pre-commit` hook normalizes the stamp whenever anything
  under `src/data/south-bay/` is staged, and never blocks a commit. It is
  installed by `install-mini-refresh.sh`, which the scheduled refresh runs on
  every pass, so the link self-heals.
- An "empty" source is not automatically an honest off-season. Three of the ten
  reporting `status: "empty"` on 2026-09-01 turned out to be adapters looking in
  the wrong place, and a hand-curated list nobody had a reason to revisit is the
  same failure as a broken selector — it just fails quietly and on a delay:
  - **Heritage Theatre (Campbell)** read Ticketmaster's Discovery feed for venue
    `KovZpZAAnItA`. That id is right — it is the only "Heritage Theatre"
    Ticketmaster lists in California — but the feed returns `totalElements: 0`
    with no date filter at all, and had for long enough that a whole Campbell
    season was invisible: eight shows inside the same 180-day window, Neil
    Diamond Superstar three days out. The adapter now reads the theatre's own
    Wix calendar, which is a primary source and an easier one: `robots.txt`
    allows everything but `*?lightbox=` and advertises
    `event-pages-sitemap.xml`, and every event page carries schema.org Event
    JSON-LD with a Pacific offset on `startDate`. Two shapes to know: a
    sitemap `…/form` entry is the registration form for an event page Wix
    sometimes omits (the live Oct 3 2026 AIM for Seva concert is only reachable
    that way, while the sitemap's bare slug for it points at a cancelled
    duplicate), and `eventStatus` marks scrapped shows *and* retired drafts
    `EventCancelled`, so it is the filter that keeps "Testing Event" out. This
    is not the SJMA/SJDA situation — nothing here is a host refusing automated
    access.
  - **San Jose Giants** asked StatsAPI for `gameType=R`, so the postseason was
    never in scope. On 2026-09-01 the Giants had clinched the California League
    North first half (standings API, `standingsTypes=firstHalf`, 37–29,
    `clinched: true`) and held two home Division Series dates at Excite
    Ballpark, while every remaining regular-season game was in Fresno — the
    source reported "empty" for all of September. The query now spans
    `R,F,D,L,W` and runs to Oct 5. Postseason rows carry the placeholder
    franchise "To Be Determined" (team id 41) on the undecided side, which
    matches no California League market and so hits the same guard that keeps
    Copa de la Diversión promo identities out; and a slot the league has not
    timed yet carries a filler stamp flagged by `status.startTimeTBD` (the
    Sep 8 game reads 3:33 a.m. PT) that must not be published as a clock time.
  - **Santa Clara County Fire Department** was a hardcoded array carrying the
    note "Update annually or when the organizer posts new events," and nobody
    did — every date in it ran Apr–Aug 2026. Eventbrite's
    `/v3/events/search/` API really is gone, which is why the list existed, but
    the organizer page needs no API: it embeds `upcomingEvents` as JSON in
    `__NEXT_DATA__` with dates, times, timezone, venue address, online flag,
    cancellation flag, and minimum ticket price, and `robots.txt` allows `/o/`
    for `User-agent: *`. Two shapes to know: "ON DEMAND" listings are evergreen
    recordings dated whenever they went up (one reads 2025-05-07) and are not
    calendar events, and the organizer packs metadata into its own titles
    ("… | $15 | Campbell | 1.5 hrs - 2026") where the price contradicts the
    card — $15 is the class fee, checkout starts at $17.85 with the Eventbrite
    fee. Monte Sereno has no `City` slug; the canonical `SLUG_TO_CITY_TOKENS`
    map already folds it into Los Gatos, and the venue and street stay as
    published.
- A failed Mini run rolls back only its uncommitted generated data, leaves the
  last known-good database deployed, alerts, and retries.
- Host saturation is reported as host saturation, not as a source outage. A
  pinned Mini makes every `page.goto` burn its full timeout and return zero
  rows, which trips the coverage gate with counts that look like a mass
  adapter failure. The gate still fails closed; its message now carries the
  host's load-per-core and the share of source errors that were timeouts, so
  a saturated machine names itself. On 2026-08-29 the refresh reported
  "22→17 sources, 615→575 events" while load average sat at 84 on 10 cores and
  every "down" venue answered curl with a 200 in under half a second — 23
  leaked Discord plugin `bun` processes (orphaned to PID 1 by exited Claude
  sessions) held ~9 of the 10 cores. Reaping them restored the run to 613
  events from 22 sources in 2 minutes. Check `uptime` on the Mini before
  investigating any adapter that reports a navigation timeout.
- A dirty scheduled checkout names the job that dirtied it. The preflight
  refuses to publish from a tree with tracked changes and that guard is
  deliberate — do not weaken it. What the alert adds is attribution: when this
  run stole a stale lock from a crashed prior holder, the block message says
  whose abandoned output the modified files most likely are. The 2026-08-17
  alert listed 20 modified data files with no hint that
  `southbaysignal-data-refresh` had crashed 124 minutes earlier holding the
  lock; that crash also left `upcoming-events.json` without its
  `inputSnapshots` array, which is what turned the heartbeat red alongside it.

## Shared-lock retries and homepage plans

A source refresh may overlap the homepage-plan retry. A busy plan retry verifies
all four current today/tomorrow plans at the actual `origin/main` tip, including
the shared pillar-pair contract, before deciding whether publication is missing.
Already published plans make that retry a quiet no-op. The check downloads Git
objects without changing HEAD, the index, FETCH_HEAD or remote refs. Missing,
invalid or unverifiable remote plans keep the existing failure alert; local-only
plans never establish publication. Forced refreshes and explicit preflights still
require the shared lock.

## Verification and recovery

Library descriptions preserve HTML list boundaries before tag stripping, then
pass through `polishDescription`. Keep that order: once a list becomes a run
of words, generic prose cleanup cannot recover arbitrary item boundaries.
The shared library extractor covers BiblioCommons and LibCal, including
entity-encoded HTML. Its captured source fixtures and the normalizer tests run
in `npm run test:event-refresh` before publication. They preserve brand names,
month abbreviations, raw and previously split meridiems, equipment acronyms,
exception dates, attendance requirements and identifiers. New shorter source
copy still replaces older wording; the pipeline does not restore historical
descriptions by event ID.

The exported title/body normalizers also keep source-supplied LinkedIn, STAR,
SJ, LCSW, CMEMS and AAUW spellings. Name abbreviations before English or Spanish
conjunctions (for example, "Super Smash Bros. y más") keep their continuation
case, while genuine following sentences still capitalize. Full reviewed-copy
fixtures cover all six October 20 regressions and repeated normalization.
Internal ellipses preserve the source's continuation case, while full stops,
question marks and exclamation marks still capitalize following sentences.
Full reviewed SCCLD/AAUW and Linden Tree Wish Ring Cipher descriptions are
checked through repeated refresh passes without changing their facts or contact.

### Reviewed copy survives source refreshes

The generator applies `eventCopyEdits.mjs` after description normalization and
blurb resolution. Its publisher-specific phrase repairs cover the
October 29 copy-desk audits, including title spacing and grammar. Raw source spacing
can hide a repair before normalization; cached blurbs can restore old grammar
afterward. Both paths therefore pass through the same final publication step.

The table edits only matched phrases in display fields such as `title`, `venue`,
`description`, and `blurb`. An
anchored suffix repair removes an unfinished accessibility instruction only
while it ends at "please visit"; complete directions remain intact. It does not
look up old text by event ID, restore an older feed, or change structured fields.
New source wording and facts flow through; a removed redundant title echo is
cleared only when it is the whole description. Source-text blurb fingerprints
are computed before this display pass, so copy repairs do not regenerate
otherwise valid blurbs. A changed source description still gets a different key.

When copy-editing generated event text, persist a narrow source-aware repair
here or in the original normalizer, and capture its complete before/after text
in a regression fixture. A generated-JSON edit alone will be lost on refresh.
The November 9 bilingual fixture covers Spanish tech-help slash spacing and
agreement, plus clothing-giveaway schedule punctuation in both languages.
The November 9 LEGO fixture preserves brand capitalization in the STEaM
description and book-club blurb, plus grade-range hyphens in the book-club copy.
`event-copy-refresh.test.mjs` replays the complete reviewed audits, the captured
raw Linden Tree snapshot, and an isolated real cache hit. Every pass starts
from the source again and checks facts, identifiers, and repeated stability.
The night audit also covers missing contact-sentence punctuation and new
library and theatre grammar; contact repairs leave later instructions and
changed addresses intact.

The November 7 late audit also preserves the feed's registration punctuation,
resume-workshop wording, missing article in the mending workshop, and family
game description and blurb. These repairs match source-specific phrases rather
than event IDs. Regression cases change the session hours, lateness limit,
prices, and contact details to verify that new source facts still flow through.

Offline publication fixtures intentionally produce source failures and must
never reach personal MILO intake. `notification-intake.mjs` rejects uninjected
live transports inside Node test workers. CLI fixtures preserve
`NODE_TEST_CONTEXT` and set `SBT_NOTIFICATION_TEST_DIR` to their own temporary
directory; both notification intents and cooldowns stay there. The fixtures
assert that their blocking alerts were recorded locally and that published
files remain byte-identical. Production callers keep their normal intake route.

```bash
uptime  # load-per-core first: a saturated Mini fakes a mass source outage
node scripts/events/verify-refresh-output.mjs --max-age-hours 30 --snapshot-max-age-hours 30
node --input-type=module <<'NODE'
import fs from "node:fs";
import os from "node:os";
import { inspectMiniEventRefresh } from "./scripts/events/event-refresh-health.mjs";
console.log(inspectMiniEventRefresh({
  state: JSON.parse(fs.readFileSync(`${os.homedir()}/Library/Application Support/SouthBayToday/events-refresh-state.json`)),
  data: JSON.parse(fs.readFileSync("src/data/south-bay/upcoming-events.json")),
}));
NODE
node scripts/events/scheduled-refresh.mjs --force
launchctl print gui/$(id -u)/org.southbaytoday.events-refresh
launchctl print gui/$(id -u)/org.southbaytoday.events-refresh-watchdog
tail -n 200 ~/Library/Logs/sbt-events-refresh.log
tail -n 200 ~/Library/Logs/sbt-events-refresh-watchdog.log
```

The module inspection above is read-only. `refresh-watchdog.mjs --check-only`
still ensures the primary launch agent and signals unhealthy output; use it
only when those effects are intended.

When adding a source, register it in the main `sources` array and return actual
event dates. Do not add a degraded catch-and-empty path for strict mode; date
buckets and the health verifier depend on the adapter exposing failures and
future occurrences honestly.
