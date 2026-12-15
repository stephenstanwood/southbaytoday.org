# Mini civic refresh recovery

The existing enabled Claude `southbaysignal-data-refresh` task remains the
canonical caller, at `0 20 * * *`. Its installed prompt is
`~/.claude/scheduled-tasks/southbaysignal-data-refresh/SKILL.md` on the Mini.
This directory versions that prompt; copy it there after merging and installing
the repository code. Preserve the live prompt before installation and inspect
the diff. No registry, cron, launchd, other schedule, or shared mutex change is
required. The prompt's existing notification policy still applies.

Four October 14–17 runs hit fact-check's mutex and returned immediately. The
scheduler recorded a firing rather than successful data publication, leaving
October 13 meetings until October 18. `scripts/data-refresh-recovery.mjs wait`
now waits up to 25 minutes under the existing caller. It probes the existing
helper and only attempts acquisition when free. Contention or an unknown lock
state cannot authorize stealing/releasing another owner's lock. A timed-out
request persists outside Git and is retried by the next existing run.

Meetings run first. `check` refuses stale/past/unconfirmed rows or incomplete
provider outcomes. Each city's row also stores the meeting after its next one
under `following`. That meeting meets the same bar and must fall on a later
date. Readers show the first of the two dated on or after their Pacific day, so
a city rolls forward the morning after a meeting instead of going blank until
this refresh runs. `complete`, called after push while the same mutex remains
held, requires fresh artifact bytes identical to the committed main version and
an actual remote main SHA matching HEAD. Only then is pending recovery cleared;
the completion receipt preserves unresolved provider errors. A green timer,
attempted generator, or local commit cannot clear the request. This receipt
proves source publication, while incident closeout also verifies Vercel's live
artifact/page. Known source errors are not a claim of full provider recovery.

For a scoped civic incident, run the same wait, generate-upcoming-meetings,
check, scoped publication, complete and release commands from this prompt. Do
not refresh other artifacts or upload data from another checkout. Always read
current Mini data, lock ownership, dirty state and origin/main before mutation.

Focused regressions: `npm run test:civic-refresh`. In addition, exercise wait
against the installed mutex using its existing `SBT_REPO_LOCK` and
`SBT_REPO_LOCK_LOG` overrides pointing to a private temporary directory. Verify
real contention, delayed release, timeout retention, and an old live owner
without touching the production lock.

## Event publication

On December 7 the general generator normalized a meditation description and a
cached Mahjong blurb only after the corresponding reviewed-copy rules had
already run. The dedicated event job finished the copy before publication.
The general job published the intermediate wording from generation.

Both library edits now settle in the first pass. The general job also calls
`data-refresh-publish.mjs prepare-events` to apply the shared finalizer and run
the health and audit gates before staging. Its publisher reconciles Git before
each push and checks the actual resulting event files with the current rules.
The Playwright, inbound and official snapshots must pass the existing four-hour
Mini health ceiling. If event collection or preparation fails, the recipe
restores the event artifacts and publishes the other data through the same
publisher, which checks that the reconciled commit contains no event changes
of its own. `npm run test:event-refresh` covers the first-pass wording and a
concurrent Git update that brings older wording back into the candidate.

## Upcoming council calendars

The five Legistar cities and Campbell check their public calendars alongside
the agenda feeds. A published cancellation supersedes the same slot in the
feed. When the first public slot matches, the feed can still supply the agenda
preview. During Legistar outages Cupertino's televised meeting schedule and
[Sunnyvale's City Clerk subscription](https://www.sunnyvale.ca.gov/your-government/governance/city-council/subscribe-to-public-meetings-calendar)
can confirm dated public sessions and cancellations. The Mini uses the exact
public iCalendar URL the City Clerk publishes for calendar applications.
Sunnyvale uses the subscription's Pacific and UTC times, published repeating
events, exclusions and rescheduled occurrences. An exhausted or unreadable
subscription leaves the schedule unconfirmed. When installing this adapter on
the Mini, install the locked dependencies before running the generator.

When a city source fails, the collector retains still-current, previously
confirmed slots that lack an observed replacement or cancellation. The
artifact records the provider failure and any retained dates. The publication
check compares the candidate with the committed artifact and rejects a
retained slot whose original details or confirmation changed. At completion
the same check uses the preceding version of the published artifact. A
successful empty calendar can still clear a city's schedule.

### San José, Mountain View and Santa Clara

When both Legistar requests return HTTP 403, the generator reuses that
city's denial for 12 hours from the original observation. The December 13
evening refresh encountered this for all three cities. As of December 14,
the Mini also received HTTP 403 for the three municipal robots files.
The three Granicus video hosts exclude the aggregator. Recovery still needs
permitted access to a current city schedule that reports changes and
cancellations. Keep the source error until the calendar can be verified.

On December 14 the last confirmed date in all three cities was December 15.
The [Mountain View city bulletin](https://content.govdelivery.com/bulletins/gd/CAMOUNTAINVIEW-431b36b)
and [San José District 10 newsletter](https://civiccause.com/official-newsletters/935716bd-b6b6-484f-8cfd-915fa9105165)
mention January 12, 2027. Neither tracks intervening meetings or withdrawals.
Leave those leads out of the published slots until the schedule is verified.
Santa Clara event 4831 on December 17 is the Station Area Task Force, even
though the search snapshot groups it under City Council.

On an error, the government and city pages flag just the retained dates.
Once the last date expires, the council panel links to the official calendar
without claiming a recess. A working municipal fallback needs no warning.
In a withdrawal label such as “Cancellation Notice - Final”, the final status
applies to the notice. Check the replacement date separately.

The [Docket City index](https://www.docketcity.com/api) can flag a later
listing or a possible withdrawal even after the last retained date expires.
Only retained dates get individual archive agenda checks. These observations
go in the error detail and cannot add, move or remove a published meeting.
The December 15 [Santa Clara agenda](https://www.docketcity.com/ca/santa-clara/meeting/531312)
illustrates why the distinction between a posted opening and public start
matters. The closed session opens at 5:30 p.m. and the regular meeting
begins at 7 p.m. The calendar importer checks the running order in the
city's own agenda for the same meeting before adjusting its time.

For a move or withdrawal across dates, compare the city's exact meeting
record. Keep the Web API event identifier separate from the public site's
ID and GUID pair. A department link, a shared calendar URL or a similar
title cannot establish that a different date replaces a confirmed one.
Test with `npm run test:civic-refresh`, then verify each source outcome on
the Mini and compare the published dates and links on `/city/<slug>`,
`/gov/<slug>` and the coming week's listings on `/gov`.

### Individual city checks

Palo Alto reads the city's public event directory for regular and special
meetings. It checks the city's robots policy before fetching event details.
The directory can confirm a date when its detail page is excluded.

The December 11, 2026 directory returned an explicit empty result even
without filters. During that failure the generator checks permitted Clerk
detail pages for previously confirmed dates. The [December 14 listing](https://www.paloalto.gov/Events-Directory/City-Clerk/2026/121426-City-Council-Meeting)
confirmed 4:30 p.m. The January 11 detail path was excluded by the city's
robots policy. An individual page can update its own time or explicitly
withdraw a meeting. The calendar remains in error until coverage returns.

The [Santa Clara council calendar](https://santaclara.legistar.com/DepartmentDetail.aspx?GUID=32E11AAE-9E2A-411B-97B2-D576D68DEF1B&ID=35649&Mode=MainBody)
listed December 15 at 7 p.m. in Council Chambers. The adjournment in the
[December 8 agenda](https://santaclara.legistar.com/View.ashx?M=A&ID=1349166&GUID=0258CC88-29F6-40A6-8071-74B6327FEF1D&G=51628CB4-1CB3-4C6E-87AA-7605356B8A63)
also names December 15 as the next regular meeting, as seen in the
[archived text](https://cities-index.com/santa_clara/2026-12-08-city-council-and-authorities-concurrent/agenda.html).
That observation applies only to the December 11 evening rollover from
the 3 p.m. slot. It cannot supersede cancellations or a newer observation.
Both cities retain an explicit error for partial coverage. The recovery
gate replays the Pacific cutoff using the artifact timestamp and checks
the prior public slot against the published baseline.

## Los Gatos meeting source

Los Gatos's MuniCode transport fails, and its calendar/feed access is restricted.
The upcoming-meetings adapter instead reads the town's permitted
[public meetings information page](https://www.losgatosca.gov/3044/Town-Council-Public-Meetings-Information)
and follows its official meeting-schedule PDF. It respects the town's ten-second
crawl delay and keeps the aggregator identity. No MuniCode, calendar, RSS or
iCalendar request is used by this adapter.

Dates come from explicit regular-council rows, including moved dates and
cancellations. The 2026 document, for example, lists Monday November 2 and
cancels Tuesday November 3. This confirms scheduled dates, not agenda retrieval,
special-meeting coverage or per-meeting start times. The confirmation cites the
PDF; the reader link opens the town's meeting information page. Missing links,
non-PDF responses, unknown row formats, stale years and exhausted schedules
remain source errors. No recurring date or time is projected.

Deploy through the existing source PR/main path, then fast-forward the Mini's
clean checkout under its existing repo mutex. Run `npm run test:civic-refresh`
and the installed `generate-upcoming-meetings.mjs`, check the resulting Los Gatos
confirmation, and publish only the meetings artifact. A scoped repair must
preserve a pending full-refresh request owned by an unrelated failure; do not
call `data-refresh-recovery.mjs complete` to clear that request.
