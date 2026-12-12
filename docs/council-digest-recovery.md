# Council digest source recovery

`npm run generate-digests` reads Stoa search records, verifies the body's
identity, and uses a first-party agenda when the search record is stale,
regresses behind the published card, or cannot be attributed safely. Palo
Alto's PrimeGov adapter selects committee 9 **and** a City Council title,
excludes canceled, postponed, future and wholly closed sessions, and reads the
record's own published compiled agenda document. Template IDs are reusable
and do not identify a unique meeting.

The rendered agenda's body/title and printed date must agree with the archive
record. PrimeGov's HTML title timestamp is UTC; the archive's `dateTime` and
the date printed inside the agenda are Pacific. The full numbered business
items feed both attribution and summarization. A short search excerpt or
participation notice cannot establish Council business, discussion, or a vote.

When several other bodies met, their own agenda items can identify an upstream
record that does not name its body. A disproven or unverifiable Council label
still holds the previous digest unless a verified source can recover it. The
published-date floor, content checks, carry-forward streaks and freshness audit
remain in force. Recovery runs before the date-regression guard as well as
after a failed attribution, so the next run can retain the recovered date.

## Legistar outages

The five Legistar cities can recover agendas through [Docket City’s public records archive](https://www.docketcity.com/api)
when the direct provider reports an error. The generator uses the archive’s
public meetings API and the corresponding published agenda page. It checks
the archive’s crawl policy, matches the exact official meeting link, body and
Pacific date, and checks the numbered agenda against the index’s item count.
It rejects canceled, closed and future meetings and keeps the published date
and any newer, already-started official calendar date as lower bounds.

The archive needs independent corroboration. The Mini’s Stoa snapshot
(`~/Projects/stoa.works/src/data/council-meetings.json`) preserves the original
Legistar event ID and body omitted from the public Stoa search response. The
digest also checks distinctive agenda items against that snapshot. A confirmed
first-party calendar entry for the same body and date can corroborate the
event by ID or matching local time. A conflicting Stoa event is rejected.
The digest still cites the city’s official record, preserves the archive URL
and records the Legistar error. Missing proof or a lagging archive keeps the
published card and its freshness alert.

On December 8, 2026, Mountain View's agenda vendor was offline and Docket City
still ended at the November 17 council meeting. The generator can use the
reviewed December 8 agenda capture during a Legistar outage. Legigram's
public copy includes the original Legistar event 3370, the final agenda status
and 18 numbered items. All 18 item numbers and titles match [the independent
agenda listing](https://areamatter.com/ca/mountain-view/city-council-7916ba068d).
The city's calendar and [official meeting
detail](https://mountainview.legistar.com/MeetingDetail.aspx?GUID=D39CE018-E9FB-4EF3-AC1B-7A34BA76E053&ID=1352192)
confirm the body and the 6:30 p.m. Pacific regular session. The capture is
eligible after that start time and yields to a newer published digest or
newer confirmed council meeting that has started. The runtime reads the
checked-in capture and keeps the official record and archive links with the
digest.

## December 11, 2026

Los Gatos returned no Town Council search results. Its untyped response
included the [amended December 8 packet](https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Packet-2e9e7bfefb53479ba182a6df306eb0d3.pdf)
as record 12 under City Council, with a resolution title. The title filter
discarded it in favor of December 1. Use the reviewed packet only when the
record, date and both business items match.

The [Sunnyvale clerk's calendar](https://calendar.google.com/calendar/ical/cityclerksunnyvale%40gmail.com/public/basic.ics)
moved the December 15 occurrence to December 8 at 6:45 p.m. Pacific.
The upcoming file had already rolled forward to January. The archive
fallback now checks the clerk's historical occurrence against the
[published agenda](https://www.docketcity.com/ca/sunnyvale/meeting/526096)
when the current calendar and Stoa cannot corroborate the meeting. A
different public start, a cancellation or a later started sitting prevents
that match. The normal agenda, body, date and conflict checks still apply.

Santa Clara's December 8 agenda cannot establish what happened on December
11. The outage path keeps the latest elapsed public slot separately in
`sourceHealth[city].lastStarted` so dropping it from upcoming dates cannot
lower the date required of an archived agenda. Keep the last good digest
and increment its carry count when the newer agenda is unavailable.

For a scoped repair on the locked Mini checkout, run
`node --env-file=.env.local scripts/generate-digests.mjs --cities=los-gatos,sunnyvale,santa-clara`.
The generator preserves unselected records and audits all eleven cities.
Omit the option for the normal scheduled run.

## Mini runtime

As verified October 28, 2026, native Claude `CCDScheduledTasks` runs the enabled
`southbaysignal-data-refresh` at `0 20 * * *`, with dispatch jitter. Its task is
`~/.claude/scheduled-tasks/southbaysignal-data-refresh/SKILL.md`, and actual
firings are logged in `~/Library/Logs/Claude/main.log`. Inspect that task and
the live registry before making runtime changes. The 15-minute watchdog is a
monitor; it does not establish the generator schedule.

Acquire the existing `~/.claude/scheduled-tasks/lib/repo-lock.sh` mutex before
changing the Mini checkout, installing merged code, generating, or publishing.
Preserve another owner's lock and unrelated dirty files. Install merged code
with a fast-forward, run `npm run generate-digests`, review the resulting
body/date/content/source, then commit and push only verified generated changes.
Verify the Mini artifact and the deployed `/gov/palo-alto` page; merging source
alone does not install it on the Mini or prove recovery.

Offline source and publication-preservation checks:

```sh
node --test scripts/lib/civic-meetings.test.mjs scripts/lib/primegov-digest.test.mjs scripts/lib/digest-staleness.test.mjs scripts/generate-digests.test.mjs
```
