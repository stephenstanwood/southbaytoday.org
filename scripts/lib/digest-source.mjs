import {
  fetchLegistarPastMeeting, fetchPrimeGovPastMeeting, isConfirmedMeeting, storedMeetings,
  substantiveAgendaTitles, verifyLegistarBodyOnDate, verifyPrimeGovBodyOnDate,
} from "./civic-meetings.mjs";

// Stoa's excerpt is a 500-character search-card preview. Prefer the ingested
// agenda for BOTH attribution and summarization so they read the same source.
export function agendaTextForMeeting(meeting) {
  return meeting.fullAgendaText?.trim() || meeting.excerpt || "";
}

export function startedCouncilMeetings(calendar, bodyNames, today, clock, lastStarted) {
  return [...storedMeetings(calendar), lastStarted].filter(slot => isConfirmedMeeting(slot)
    && slot.closedSession === false && bodyNames.includes(slot.bodyName)
    && (slot.date < today || (slot.date === today && slot.startTime && slot.startTime <= clock)));
}

export function archivedLegistarEventUrl(value, client, eventId) {
  const url = URL.parse(value ?? "");
  if (url?.origin !== `https://${client}.legistar.com` || url.username || url.password
      || url.pathname !== "/MeetingDetail.aspx" || url.searchParams.get("LEGID") !== String(eventId)) return null;
  return url.href;
}

// This path receives only an agenda checked against independent public records
// and committed with the generator. It can recover that exact sitting offline.
export function recoverCapturedLegistarAgenda(agenda, {
  config, today, clock, publishedDate, calendar, lastStarted, stoaArchive,
}) {
  if (!agenda) return null;
  const { id, date, body, status, startTime, items } = agenda;
  const bodyNames = config.legistarBodies ?? ["City Council"];
  const sourceUrl = archivedLegistarEventUrl(agenda.sourceUrl, config.legistarApi, id);
  const started = startedCouncilMeetings(calendar, bodyNames, today, clock, lastStarted);
  if (!sourceUrl || status !== "Final" || !bodyNames.includes(body)
      || date > today || (date === today && (!clock || startTime > clock))
      || (publishedDate && date < publishedDate) || started.some(slot => slot.date > date)) return null;

  const conflictingRecord = stoaArchive.some(row => row.city === config.stoaCity
    && String(row.legistarEventId) === String(id) && (row.date !== date || row.legistarBodyName !== body));
  if (conflictingRecord || !Array.isArray(items) || items.length !== agenda.itemCount
      || new Set(items.map(item => item.number)).size !== items.length
      || items.some(item => !item.number || !item.title)) return null;

  const keywords = [...new Set(substantiveAgendaTitles(items.map(item => item.title)))];
  if (keywords.length < 2) return null;
  return {
    id: `captured-legistar-${config.legistarApi}-${id}`,
    date, meetingType: body, title: `${body} — ${date}`,
    fullAgendaText: items.map(({ number, title, recommendation }) =>
      [`${number} ${title}`, recommendation].filter(Boolean).join("\n")).join("\n\n"),
    keywords: keywords.slice(0, 5),
    source: "captured-legistar", sourceUrl, archiveUrl: agenda.archiveUrl,
  };
}

// Some upstream records contain auto-caption fragments but are labeled only
// "ingest". Without an attributable source, those words cannot establish an
// agenda item. Call only for a city with a configured first-party archive;
// an explicitly sourced transcript keeps its own provenance and limitations.
export async function recoverUnattributedMeetingAgenda(meeting, { fetchAgenda } = {}) {
  if (!meeting || meeting.source !== "ingest" || meeting.sourceUrl) return meeting;
  const text = meeting.fullAgendaText?.trim();
  if (text && !text.startsWith("YouTube auto-captions:")) return meeting;
  const agenda = await fetchAgenda(meeting.date);
  if (agenda?.date !== meeting.date || !agenda.sourceUrl || !agenda.fullAgendaText?.trim()) return null;
  return { ...agenda, city: meeting.city };
}

// A recent Stoa record can be misattributed or describe another body.
// A correctly identified other body remains usable unless the city has a
// later, verified council agenda. The published date is also a lower bound.
export async function recoverLegistarDigestSource({ client, bodyNames, publishedDate, newerThan, today, onUnavailable } = {}) {
  let meeting;
  try {
    meeting = await fetchLegistarPastMeeting({ client, bodyNames, today, onUnavailable });
  } catch (error) {
    onUnavailable?.(error.message);
    return null;
  }
  if (!meeting || (publishedDate && meeting.date < publishedDate)
      || (newerThan && meeting.date <= newerThan)) return null;
  const actual = await verifyLegistarBodyOnDate(
    client, meeting.date, `${meeting.title} ${agendaTextForMeeting(meeting)}`,
    { eventId: meeting.legistarEventId, onUnavailable },
  );
  if (!actual || actual.councilMet !== true || actual.body) return null;
  return { meeting, actual };
}

// A fresh upstream date can belong to a committee even when tagged Council.
// Recover the Council's own agenda, then pass it through the same body guard.
// The published-date floor applies before either regeneration or relabeling.
export async function recoverPrimeGovDigestSource({ domain, committeeId, publishedDate, today } = {}) {
  let meeting;
  try {
    meeting = await fetchPrimeGovPastMeeting({ domain, committeeId, today });
  } catch {
    return null;
  }
  if (!meeting || (publishedDate && meeting.date < publishedDate)) return null;
  const actual = await verifyPrimeGovBodyOnDate(
    domain, meeting.date, `${meeting.title} ${agendaTextForMeeting(meeting)}`,
  );
  if (!actual || actual.councilMet !== true || actual.body) return null;
  return { meeting, actual };
}
