import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { agendaTextForMeeting, recoverLegistarDigestSource, recoverUnattributedMeetingAgenda } from "./digest-source.mjs";

import {
  confirmMeeting,
  escribeAgendaUrl,
  escribeMeetingUrl,
  escribeRowDateISO,
  extractEscribeAgendaItems,
  extractEscribeAgendaTitles,
  fetchCivicClerkAgenda,
  fetchCivicClerkPastMeeting,
  fetchCivicEngagePastMeeting,
  fetchEscribePastMeeting,
  fetchLegistarPastMeeting,
  isSubstantiveAgendaTitle,
  parseCivicEngageAgendaLinks,
  substantiveAgendaTitles,
  formatMeetingTime,
  isClosedSessionMeeting,
  legistarMeetingUrl,
  primeGovAgendaUrl,
  relabelIfOtherBodyMatches,
  normalizeMeetingTime,
  onlyConfirmedMeetings,
  parseSessionSchedule,
  pickBodyByItemTitles,
  pickCivicClerkMeeting,
  resolvePublicStart,
  verifyLegistarBodyOnDate,
  verifyPrimeGovBodyOnDate,
  extractPrimeGovAgendaItems,
} from "./civic-meetings.mjs";

test("Legistar links use the provider-owned public URL instead of rebuilding API ids", () => {
  const providerUrl = "https://cupertino.legistar.com/MeetingDetail.aspx?LEGID=5295&GID=341&G=74359C04-A5F0-4CB2-A97A-0032996BB90E";
  assert.equal(legistarMeetingUrl("cupertino", "2026-07-21", providerUrl), providerUrl);
  assert.equal(
    legistarMeetingUrl("cupertino", "2026-07-21", "https://evil.example/MeetingDetail.aspx?LEGID=5295"),
    "https://cupertino.legistar.com/Calendar.aspx?From=7%2F21%2F2026&To=7%2F21%2F2026",
  );
});

test("Sunnyvale legacy callers retain the current city's provider URL and calendar", () => {
  const providerUrl = "https://sunnyvaleca.legistar.com/MeetingDetail.aspx?GUID=2C17C703-F1E3-43D4-A094-5B4D8ECBACE0&ID=1351627&Search=";
  for (const site of ["sunnyvale", "sunnyvaleca"]) {
    assert.equal(legistarMeetingUrl(site, "2026-10-06", providerUrl), providerUrl);
    assert.equal(legistarMeetingUrl(site, "2026-10-06"), "https://sunnyvaleca.legistar.com/Calendar.aspx?From=10%2F6%2F2026&To=10%2F6%2F2026");
    assert.equal(legistarMeetingUrl(site, "2026-10-06", "https://evil.example/MeetingDetail.aspx?ID=1351627"), "https://sunnyvaleca.legistar.com/Calendar.aspx?From=10%2F6%2F2026&To=10%2F6%2F2026");
  }
});

test("the publication gate rejects projected or date-mismatched meetings", () => {
  const projected = { date: "2026-07-21", bodyName: "City Council" };
  const mismatched = confirmMeeting(projected, {
    provider: "civicclerk",
    sourceUrl: "https://www.milpitas.gov/129/Agendas-Minutes",
    observedDate: "2026-07-22",
  });
  const confirmed = confirmMeeting(projected, {
    provider: "civicclerk",
    sourceUrl: "https://www.milpitas.gov/129/Agendas-Minutes",
  });

  assert.equal(mismatched, null);
  assert.deepEqual(Object.keys(onlyConfirmedMeetings({ projected, mismatched, confirmed })), ["confirmed"]);
});

test("CivicClerk selection publishes only concrete, current, non-cancelled events", () => {
  assert.equal(pickCivicClerkMeeting([], "2026-07-21"), null);
  const selected = pickCivicClerkMeeting([
    { id: 1, categoryName: "City Council", eventName: "City Council Meeting - CANCELLED", eventDate: "2026-07-21T19:00:00Z" },
    { id: 2, categoryName: "Planning Commission", eventName: "Planning Commission", eventDate: "2026-07-22T19:00:00Z" },
    { id: 3, categoryName: "City Council", eventName: "City Council Meeting", eventDate: "2026-08-04T19:00:00Z" },
  ], "2026-07-21");
  assert.equal(selected?.id, 3);
});

const losAltosCancellation = {
  id: 2111, categoryName: "City Council", eventName: "City Council Regular Meeting",
  eventDate: "2026-11-10T19:00:00Z", hasAgenda: true,
  publishedFiles: [{
    type: "Agenda", fileId: 11042, name: "Agenda Files 11-10-2026 City Council Regular Meeting Cancellation Notice",
  }],
};

test("CivicClerk detects a cancellation filed as the meeting's agenda", () => {
  const next = {
    id: 3219, categoryName: "City Council", eventName: "City Council Regular Meeting",
    eventDate: "2026-12-08T19:00:00Z",
  };
  assert.equal(pickCivicClerkMeeting([losAltosCancellation, next], "2026-11-10"), next);
  assert.equal(pickCivicClerkMeeting([losAltosCancellation], "2026-11-10"), null);
});

test("each portal's start time normalizes to the city's own wall clock", () => {
  // Legistar (San José 2026-08-11) — the meeting the newsletter called "tonight".
  assert.equal(normalizeMeetingTime("1:30 PM"), "13:30");
  assert.equal(normalizeMeetingTime("5:00 PM"), "17:00");
  assert.equal(normalizeMeetingTime("12:15 AM"), "00:15");
  assert.equal(normalizeMeetingTime("12:00 PM"), "12:00");
  // PrimeGov (Palo Alto) and eScribe (Campbell) post naive local timestamps.
  assert.equal(normalizeMeetingTime("2026-08-17T17:30:00"), "17:30");
  assert.equal(normalizeMeetingTime("2026/08/11 19:00:00"), "19:00");
  // Nothing to read: EventDate alone, a blank field, junk.
  assert.equal(normalizeMeetingTime("2026-08-11"), null);
  assert.equal(normalizeMeetingTime(""), null);
  assert.equal(normalizeMeetingTime(null), null);
  assert.equal(normalizeMeetingTime("whenever"), null);
});

test("CivicClerk's trailing Z is the city's clock, not UTC", () => {
  // Milpitas 2026-08-11 posts "…T16:00:00Z" and the agenda PDF says 4:00 PM.
  // Reading the Z as UTC would file a 4 PM special meeting at 9:00 AM.
  assert.equal(normalizeMeetingTime("2026-08-11T16:00:00Z"), "16:00");
  assert.equal(normalizeMeetingTime("2026-08-18T19:00:00Z"), "19:00");
});

test("meeting times render as a reader-facing clock", () => {
  assert.equal(formatMeetingTime("13:30"), "1:30 PM");
  assert.equal(formatMeetingTime("17:00"), "5:00 PM");
  assert.equal(formatMeetingTime("00:15"), "12:15 AM");
  assert.equal(formatMeetingTime("12:00"), "12:00 PM");
  assert.equal(formatMeetingTime(null), null);
  assert.equal(formatMeetingTime("5:00 PM"), null);
});

test("a non-televised closed session is flagged as unattendable", () => {
  // Cupertino 2026-08-11, listed in the issue as a plain council meeting.
  assert.equal(isClosedSessionMeeting({
    bodyName: "City Council",
    comment: "Non-Televised Special Meeting Closed Session",
  }), true);
  assert.equal(isClosedSessionMeeting({ bodyName: "City Council Closed Session" }), true);
  assert.equal(isClosedSessionMeeting({ bodyName: "Special Meeting Executive Session" }), true);
});

test("a public meeting that merely mentions an earlier closed session stays public", () => {
  // San José 2026-08-11: a public 1:30 PM sitting whose comment notes a
  // separate 9:30 AM closed session. Flagging it would hide real civic news.
  assert.equal(isClosedSessionMeeting({
    bodyName: "City Council",
    comment: "https://sanjoseca.zoom.us/j/98221474336   Closed Session at 9:30 a.m.",
  }), false);
  // Milpitas 2026-08-11 runs closed session AND public business at 4:00 PM.
  assert.equal(isClosedSessionMeeting({
    bodyName: "City Council Special Meeting",
    description: "",
  }), false);
  assert.equal(isClosedSessionMeeting({}), false);
  assert.equal(isClosedSessionMeeting(), false);
});

// ---------------------------------------------------------------------------
// resolvePublicStart — a posted start that is really the closed session
// ---------------------------------------------------------------------------

// Sunnyvale's own EventComment for 2026-08-25, verbatim from Legistar. The row
// is named plainly "City Council" and EventTime is 4:30 PM, so nothing in the
// name-based closed-session vocabulary can see that 4:30 is the shut hour.
const SUNNYVALE_AUG_25_COMMENT =
  "Special Meeting: Closed Session - 4:30 PM | Special Meeting: Presentation - 6 PM"
  + " | Regular Meeting - 7 PM\r\n\r\nMeeting online link:  https://sunnyvale-ca-gov.zoom.us/j/96111580540";

test("Sunnyvale's posted start is its closed session; the public start is the block after", () => {
  // The 2026-08-25 issue opened "Sunnyvale at 4:30 … this is the afternoon to
  // scratch [a civic itch]" — a locked room. 6 PM is the first block a reader
  // can walk into; the regular meeting follows at 7.
  assert.deepEqual(
    resolvePublicStart({ startTime: "16:30", comment: SUNNYVALE_AUG_25_COMMENT }),
    { startTime: "18:00", closedSessionStart: "16:30" },
  );
  assert.deepEqual(
    parseSessionSchedule(SUNNYVALE_AUG_25_COMMENT).map((b) => [b.startTime, b.closed]),
    [["16:30", true], ["18:00", false], ["19:00", false]],
  );
});

test("the rule holds across Sunnyvale's other 2026 postings, including the unspaced dash", () => {
  // Nine 2026 entries carry this shape; these cover both punctuations and the
  // two-block form where the regular meeting is the only public block.
  assert.deepEqual(
    resolvePublicStart({
      startTime: "16:30",
      comment: "Special Meeting: Closed Session - 4:30 PM | Special Meeting: Study Session - 5 PM | Regular Meeting - 7 PM",
    }),
    { startTime: "17:00", closedSessionStart: "16:30" },
  );
  assert.deepEqual(
    resolvePublicStart({
      startTime: "17:30",
      comment: "Special Meeting: Closed Session-5:30 PM | Special Meeting: Special Order of the Day-6:30 PM"
        + " | Regular Meeting-7 PM |  Joint Meeting City Council & Sunnyvale Financing Authority-7 PM",
    }),
    { startTime: "18:30", closedSessionStart: "17:30" },
  );
  assert.deepEqual(
    resolvePublicStart({
      startTime: "17:30",
      comment: "Special Meeting: Closed Session - 5:30 PM | Regular Meeting - 7 PM",
    }),
    { startTime: "19:00", closedSessionStart: "17:30" },
  );
});

test("a closed session at some other hour never moves the posted start", () => {
  // San José 2026-08-25: a public 1:30 PM sitting whose comment notes a
  // separate 9:30 a.m. closed session, posted as its own Legistar row. Reading
  // the colon inside "9:30" as a label separator would invent a block and hand
  // readers the wrong hour for the meeting they can actually attend.
  assert.deepEqual(parseSessionSchedule("Closed Session at 9:30 a.m."), []);
  assert.deepEqual(
    resolvePublicStart({ startTime: "13:30", comment: "Closed Session at 9:30 a.m." }),
    { startTime: "13:30", closedSessionStart: null },
  );
  assert.deepEqual(
    resolvePublicStart({
      startTime: "13:30",
      comment: "https://sanjoseca.zoom.us/j/98221474336   Closed Session at 9:30 a.m.",
    }),
    { startTime: "13:30", closedSessionStart: null },
  );
  // Mountain View 2026-08-25, and every provider that posts no schedule at all.
  assert.deepEqual(
    resolvePublicStart({ startTime: "17:00", comment: "REGULAR MEETING" }),
    { startTime: "17:00", closedSessionStart: null },
  );
  assert.deepEqual(
    resolvePublicStart({ startTime: "19:00" }),
    { startTime: "19:00", closedSessionStart: null },
  );
  assert.deepEqual(resolvePublicStart({}), { startTime: null, closedSessionStart: null });
  assert.deepEqual(
    resolvePublicStart({ startTime: null, comment: SUNNYVALE_AUG_25_COMMENT }),
    { startTime: null, closedSessionStart: null },
    "no posted start means nothing to correct",
  );
});

test("the start only moves when the posted hour is closed and something public follows", () => {
  // Posted start already public — the closed block runs earlier and is not the
  // hour on the row, so leave the row alone.
  assert.deepEqual(
    resolvePublicStart({
      startTime: "19:00",
      comment: "Special Meeting: Closed Session - 5:30 PM | Regular Meeting - 7 PM",
    }),
    { startTime: "19:00", closedSessionStart: null },
  );
  // Public business convenes at the same hour as the closed session (Milpitas's
  // shape). The posted time is attendable; don't push readers later.
  assert.deepEqual(
    resolvePublicStart({
      startTime: "16:00",
      comment: "Closed Session - 4 PM | Regular Meeting - 4 PM | Study Session - 6 PM",
    }),
    { startTime: "16:00", closedSessionStart: null },
  );
  // Nothing public follows: an entirely closed sitting stays as posted rather
  // than being handed an invented public hour.
  assert.deepEqual(
    resolvePublicStart({
      startTime: "16:30",
      comment: "Special Meeting: Closed Session - 4:30 PM | Closed Session - 6 PM",
    }),
    { startTime: "16:30", closedSessionStart: null },
  );
  // A lone block is a restatement of the posted time, not a running order.
  assert.deepEqual(
    resolvePublicStart({ startTime: "16:30", comment: "Special Meeting: Closed Session - 4:30 PM" }),
    { startTime: "16:30", closedSessionStart: null },
  );
});

test("the schedule is read from a description when the provider has no comment field", () => {
  // eScribe and CivicClerk carry their free text in Description /
  // eventDescription; the same rule has to reach those providers.
  assert.deepEqual(
    resolvePublicStart({
      startTime: "17:00",
      description: "City Council Closed Session - 5 PM | City Council Regular Session - 7 PM",
    }),
    { startTime: "19:00", closedSessionStart: "17:00" },
  );
});

// ---------------------------------------------------------------------------
// primeGovAgendaUrl
// ---------------------------------------------------------------------------

// Shape of a PrimeGov ListArchivedMeetings record: the HTML agenda is
// compileOutputType 3; the PDF agenda and packet are compileOutputType 1.
const PALO_ALTO_ARB_AUG_6 = {
  id: 3055,
  title: "Architectural Review Board Regular Meeting",
  dateTime: "2026-08-06T08:30:00",
  documentList: [
    { id: 21163, compileOutputType: 3, publishStatus: 1, templateName: "HTML Agenda" },
    { id: 21128, compileOutputType: 1, publishStatus: 1, templateName: "Agenda" },
    { id: 21127, compileOutputType: 1, publishStatus: 1, templateName: "Packet" },
  ],
};

test("primeGovAgendaUrl links the meeting's own HTML agenda", () => {
  assert.equal(
    primeGovAgendaUrl("cityofpaloalto.primegov.com", PALO_ALTO_ARB_AUG_6),
    "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=21163",
  );
});

test("primeGovAgendaUrl refuses hosts outside primegov.com", () => {
  assert.equal(primeGovAgendaUrl("evil.example", PALO_ALTO_ARB_AUG_6), null);
  assert.equal(primeGovAgendaUrl("primegov.com.evil.example", PALO_ALTO_ARB_AUG_6), null);
  assert.equal(primeGovAgendaUrl("", PALO_ALTO_ARB_AUG_6), null);
});

test("primeGovAgendaUrl returns null when no HTML agenda is published", () => {
  assert.equal(primeGovAgendaUrl("cityofpaloalto.primegov.com", { documentList: [] }), null);
  assert.equal(primeGovAgendaUrl("cityofpaloalto.primegov.com", {}), null);
  assert.equal(
    primeGovAgendaUrl("cityofpaloalto.primegov.com", {
      documentList: [{ id: 1, compileOutputType: 3, publishStatus: 0 }],
    }),
    null,
    "unpublished agendas are not linkable",
  );
});

// ── eScribe archive parsing ─────────────────────────────────────────────────
// Fixtures are trimmed from the real Campbell August 18 2026 agenda page and
// the PastMeetings?Year=2026 envelope behind it.

test("escribeRowDateISO reads ASP.NET /Date()/ as a Pacific calendar date", () => {
  // Campbell's August 18 2026 regular session: 7:00:26 PM PDT.
  assert.equal(escribeRowDateISO({ Start: "/Date(1787079626413)/" }), "2026-08-18");
});

test("escribeRowDateISO puts a late-evening sitting on the day the city held it", () => {
  // 2026-08-19T02:00:00Z is still the 18th in Pacific time. Reading the epoch
  // as UTC would file the meeting a day late and make the digest look newer
  // than the agenda it summarizes.
  assert.equal(escribeRowDateISO({ Start: "/Date(1787104800000)/" }), "2026-08-18");
});

test("escribeRowDateISO returns null for rows with no usable start", () => {
  assert.equal(escribeRowDateISO({}), null);
  assert.equal(escribeRowDateISO({ Start: "2026-08-18" }), null);
  assert.equal(escribeRowDateISO({ Start: "/Date(nope)/" }), null);
  assert.equal(escribeRowDateISO(null), null);
});

const campbellUnattributed = {
  id: 7324, city: "Campbell", date: "2026-10-20", source: "ingest",
  excerpt: "procure the thermoplastic military trailer [clears throat] strategic plan for VTA",
};
const campbellVerifiedAgenda = {
  id: "escribe-campbell-october-20", date: "2026-10-20", source: "escribe-direct",
  sourceUrl: "https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=e1c38040-6364-4852-b54c-255525e508ef&Agenda=Agenda&lang=English",
  fullAgendaText: "Thermoplastic Melter Trailer TPM-1500. Pruneyard Master Use Permit extension.",
};

test("unattributed ingest reads the same-date official agenda before summarizing", async () => {
  const dates = [];
  const recovered = await recoverUnattributedMeetingAgenda(campbellUnattributed, {
    fetchAgenda: async (date) => { dates.push(date); return campbellVerifiedAgenda; },
  });
  assert.deepEqual(dates, ["2026-10-20"]);
  assert.equal(recovered.sourceUrl, campbellVerifiedAgenda.sourceUrl);
  assert.equal(recovered.city, "Campbell");
  assert.match(agendaTextForMeeting(recovered), /Thermoplastic Melter Trailer/);
  assert.doesNotMatch(agendaTextForMeeting(recovered), /military|VTA/);
});

test("Campbell's full December 15 auto-captions need the same-date official agenda", async () => {
  const meeting = {
    id: 7561, city: "Campbell", date: "2026-12-15", source: "ingest",
    fullAgendaText: "YouTube auto-captions: https://www.youtube.com/watch?v=j6B4xqjgRCI\n\n"
      + "Welcome to our meeting and to our newly remodeled council chambers.",
  };
  const agenda = {
    date: "2026-12-15", source: "escribe-direct", sourceUrl: "https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=1f04de64-a608-4344-bf2e-f677614b88cf&Agenda=Agenda&lang=English",
    fullAgendaText: "Second reading of Ordinance 26-2362. City Council reorganization.",
  };
  const fetchAgenda = async (date) => {
    assert.equal(date, meeting.date);
    return agenda;
  };

  assert.deepEqual(await recoverUnattributedMeetingAgenda(meeting, { fetchAgenda }), { ...agenda, city: meeting.city });
  assert.equal(await recoverUnattributedMeetingAgenda(meeting, { fetchAgenda: async () => null }), null);
});

test("unattributed recovery cannot substitute another date or a thin agenda", async () => {
  for (const agenda of [null, { ...campbellVerifiedAgenda, date: "2026-10-06" },
    { ...campbellVerifiedAgenda, date: "2026-11-03" },
    { ...campbellVerifiedAgenda, fullAgendaText: "" },
    { ...campbellVerifiedAgenda, sourceUrl: null }]) {
    assert.equal(await recoverUnattributedMeetingAgenda(campbellUnattributed, {
      fetchAgenda: async () => agenda,
    }), null);
  }
});

test("verified agendas and explicitly identified transcripts retain their provenance", async () => {
  for (const meeting of [campbellVerifiedAgenda,
    { ...campbellUnattributed, source: "youtube-transcript" },
    { ...campbellUnattributed, sourceUrl: "https://example.gov/agenda" },
    { ...campbellUnattributed, fullAgendaText: "Published full agenda" }]) {
    assert.equal(await recoverUnattributedMeetingAgenda(meeting, {
      fetchAgenda: async () => { throw new Error("unnecessary collection"); },
    }), meeting);
  }
});

test("eScribe preserves long business titles and motions in the agenda used by summaries", async (t) => {
  const longTitle = "Public Hearing to consider the application of the Pruneyard Center Association for an Amendment to the Pruneyard Master Use Permit to extend the approved phasing deadlines for Phases 3 and 4, which provide for construction of a five-story office building, expansions of the existing parking structure, additional commercial buildings, and related site improvements";
  const longAction = "Adopt a temporary moratorium on the approval of applications for new facilities while city staff and the Planning Commission study amendments to the zoning ordinance, review public comments, and recommend updated rules for detention and custodial processing facilities.";
  const titles = ["Approving Payment of Bills and Claims", "Approving a Five Year Lease for a Thermoplastic Melter Trailer", longTitle];
  t.mock.method(globalThis, "fetch", async (input) => {
    if (String(input).includes("/PastMeetings")) return Response.json({ d: { Meetings: [{
      Id: "e1c38040-6364-4852-b54c-255525e508ef", HasAgenda: true,
      Start: `/Date(${Date.parse("2026-10-21T02:30:00Z")})/`,
    }] } });
    const agenda = titles.map((title) => `<div class="AgendaItemTitle"><a>${title}</a></div>`).join("\n");
    return new Response(`${agenda}<li><div class="MotionText">${longAction}</div></li>`);
  });
  const meeting = await fetchEscribePastMeeting({ host: "pub-campbell.escribemeetings.com",
    meetingTypes: ["City Council Regular Session Meeting"], today: "2026-10-25" });
  assert.equal(meeting.date, "2026-10-20");
  assert.ok(meeting.fullAgendaText.includes(longTitle));
  assert.ok(meeting.fullAgendaText.includes(longAction));
  assert.doesNotMatch(meeting.excerpt, /custodial processing facilities/);
  assert.equal(agendaTextForMeeting(meeting), meeting.fullAgendaText);
});

// The U+200B in the Measure O title is verbatim from the city's own page.
const CAMPBELL_AGENDA_HTML = `
<div class="AgendaItem"><div class="AgendaItemTitleRow"><h3><div class="AgendaItemCounter">7.</div>
<div class="AgendaItemNavigate indent"><div class="AgendaItemTitle" style="width:auto;display:inline-block">
<a href="javascript:SelectItem(1519);" style="display: flex;">CONSENT CALENDAR
</a></div></div></h3></div></div>
<div class="AgendaItem"><div class="AgendaItemTitleRow"><h3><div class="AgendaItemCounter">7.3</div>
<div class="AgendaItemNavigate indent"><div class="AgendaItemTitle" style="width:auto;display:inline-block">
<a href="javascript:SelectItem(1522);" style="display: flex;">Acceptance of Campbell Police Foundation Donations
</a></div></div></h3>
<div class="AgendaItemContentRow indent"><ul class="AgendaItemMotions"><li class="AgendaItemMotion"><div class="MotionLabel">Recommended Action</div><div class="Number"></div><div class="MotionText RichText"><div style="display: block;"><span>It is recommended that the City Council adopt a resolution to accept donations in the aggregate amount of $41,911.62 from the Campbell Police Foundation for K9 veterinarian services.</span></div></div></li></ul></div></div></div>
<div class="AgendaItem"><div class="AgendaItemTitleRow"><h3><div class="AgendaItemCounter">9.1</div>
<div class="AgendaItemNavigate indent"><div class="AgendaItemTitle" style="width:auto;display:inline-block">
<a href="javascript:SelectItem(1530);" style="display: flex;">FY 2025 Annual Report of the Citizen&rsquo;s Bond Oversight Committee for Measure O${"\u200B"}
</a></div></div></h3></div></div>
<div class="AgendaItem"><div class="AgendaItemTitleRow"><h3><div class="AgendaItemCounter">11.1</div>
<div class="AgendaItemNavigate indent"><div class="AgendaItemTitle" style="width:auto;display:inline-block">
<a href="javascript:SelectItem(1536);" style="display: flex;">Approval of Memorandum of Understanding between City of Campbell &amp; the Campbell Peace Officers Association (CPOA)
</a></div></div></h3></div></div>
<div class="AgendaItem"><div class="AgendaItemTitleRow"><h3><div class="AgendaItemCounter">12.</div>
<div class="AgendaItemNavigate indent"><div class="AgendaItemTitle" style="width:auto;display:inline-block">
<a href="javascript:SelectItem(1540);" style="display: flex;">ADJOURN
</a></div></div></h3></div></div>
`;

test("extractEscribeAgendaTitles pulls item titles in agenda order", () => {
  assert.deepEqual(extractEscribeAgendaTitles(CAMPBELL_AGENDA_HTML), [
    "CONSENT CALENDAR",
    "Acceptance of Campbell Police Foundation Donations",
    "FY 2025 Annual Report of the Citizen's Bond Oversight Committee for Measure O",
    "Approval of Memorandum of Understanding between City of Campbell & the Campbell Peace Officers Association (CPOA)",
    "ADJOURN",
  ]);
});

test("extractEscribeAgendaTitles strips the zero-width characters eScribe titles carry", () => {
  const [, , measureO] = extractEscribeAgendaTitles(CAMPBELL_AGENDA_HTML);
  assert.ok(!/[\u200B-\u200D\uFEFF]/.test(measureO), `zero-width survived: ${JSON.stringify(measureO)}`);
});

test("extractEscribeAgendaTitles returns nothing for a page with no agenda", () => {
  assert.deepEqual(extractEscribeAgendaTitles("<html><body>Meeting video only</body></html>"), []);
  assert.deepEqual(extractEscribeAgendaTitles(null), []);
});

test("substantiveAgendaTitles drops the procedural scaffolding around real items", () => {
  assert.deepEqual(substantiveAgendaTitles(extractEscribeAgendaTitles(CAMPBELL_AGENDA_HTML)), [
    "Acceptance of Campbell Police Foundation Donations",
    "FY 2025 Annual Report of the Citizen's Bond Oversight Committee for Measure O",
    "Approval of Memorandum of Understanding between City of Campbell & the Campbell Peace Officers Association (CPOA)",
  ]);
});

// A title alone can invert the fact it describes: read cold, "Acceptance of
// Campbell Police Foundation Donations" sounds like the city donating to the
// foundation. The recommended action says the money runs the other way, and
// the first generated digest off title-only excerpts got it backwards.
test("extractEscribeAgendaItems pairs each title with its recommended action", () => {
  const items = extractEscribeAgendaItems(CAMPBELL_AGENDA_HTML);
  const donations = items.find((i) => i.title.startsWith("Acceptance"));
  assert.match(donations.action, /^It is recommended that the City Council adopt a resolution/);
  assert.match(donations.action, /\$41,911\.62 from the Campbell Police Foundation/);
  assert.ok(!/Recommended Action/.test(donations.action), "the label is not part of the action");
});

test("extractEscribeAgendaItems leaves the action empty when the page publishes none", () => {
  const items = extractEscribeAgendaItems(CAMPBELL_AGENDA_HTML);
  assert.equal(items.find((i) => i.title === "ADJOURN").action, "");
});

test("extractEscribeAgendaItems does not attach an action to the item above it", () => {
  // The motion sits between its own title and the next one, so the item
  // *before* the donations item must not inherit that text.
  const items = extractEscribeAgendaItems(CAMPBELL_AGENDA_HTML);
  assert.equal(items.find((i) => i.title === "CONSENT CALENDAR").action, "");
});

test("isSubstantiveAgendaTitle separates city business from procedural scaffolding", () => {
  assert.equal(isSubstantiveAgendaTitle("Acceptance of Campbell Police Foundation Donations"), true);
  assert.equal(isSubstantiveAgendaTitle("CONSENT CALENDAR"), false, "all-caps banners are structure");
  assert.equal(isSubstantiveAgendaTitle("Roll call of the members present"), false);
  assert.equal(isSubstantiveAgendaTitle("Short item"), false, "too short to carry a topic");
  assert.equal(isSubstantiveAgendaTitle("x".repeat(400)), false, "that length is a legal notice");
});

test("substantiveAgendaTitles keeps only the first line and survives junk input", () => {
  assert.deepEqual(
    substantiveAgendaTitles(["Approval of the Capital Improvement Program budget\nSecond line", null, "", 42]),
    ["Approval of the Capital Improvement Program budget"],
  );
  assert.deepEqual(substantiveAgendaTitles(undefined), []);
});

test("escribeAgendaUrl points at the meeting's own agenda page", () => {
  assert.equal(
    escribeAgendaUrl("pub-campbell.escribemeetings.com", "6561dfc6-9aed-4336-b160-074b064d588b"),
    "https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=6561dfc6-9aed-4336-b160-074b064d588b&Agenda=Agenda&lang=English",
  );
});

test("escribeMeetingUrl ignores the calendar SPA route and links the meeting page by id", () => {
  // Real row shape from pub-campbell's GetCalendarMeetings for 2026-09-15; its
  // `Url` 404s when fetched directly (the 2026-09-15 issue's dead Campbell link).
  const row = {
    ID: "c7aedd80-9fee-4e2b-ae5e-53956fc71189",
    MeetingName: "City Council Regular Session Meeting",
    Url: "https://pub-campbell.escribemeetings.com/MeetingsCalendarView.aspx/Meeting?Id=c7aedd80-9fee-4e2b-ae5e-53956fc71189",
  };
  assert.equal(
    escribeMeetingUrl("pub-campbell.escribemeetings.com", row),
    "https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=c7aedd80-9fee-4e2b-ae5e-53956fc71189&Agenda=Agenda&lang=English",
  );
  // No usable id → the portal home, never the SPA route.
  assert.equal(
    escribeMeetingUrl("pub-campbell.escribemeetings.com", { Url: row.Url }),
    "https://pub-campbell.escribemeetings.com/",
  );
  assert.equal(
    escribeMeetingUrl("pub-campbell.escribemeetings.com", { ID: "not-a-guid", Url: row.Url }),
    "https://pub-campbell.escribemeetings.com/",
  );
});

// ── CivicEngage agenda index ────────────────────────────────────────────────
// Trimmed from the real saratoga.ca.us/AgendaCenter/City-Council-13 markup.

const SARATOGA_INDEX = `
<h2><a href="/AgendaCenter/ViewFile/Agenda/_08192026-1465">City Council Regular Meeting Agenda</a></h2>
<a href="/AgendaCenter/ViewFile/Agenda/_08192026-1465"><span>Agenda</span></a>
<a href="/AgendaCenter/PreviousVersions/_08192026-1465">Previous Versions</a>
<h2><a href="/AgendaCenter/ViewFile/Agenda/_08192026-1466">City Council Meeting Chinese Agenda</a></h2>
<h2><a href="/AgendaCenter/ViewFile/Agenda/_08112026-1461">Special City Council Meeting Agenda</a></h2>
<h2><a href="/AgendaCenter/ViewFile/Agenda/_09022026-1470">City Council Regular Meeting Agenda</a></h2>
<h2><a href="/AgendaCenter/ViewFile/Minutes/_07012026-1455">City Council Regular Meeting Minutes</a></h2>
`;

test("parseCivicEngageAgendaLinks returns past agendas newest first, absolutized", () => {
  const links = parseCivicEngageAgendaLinks(SARATOGA_INDEX, {
    baseUrl: "https://www.saratoga.ca.us",
    today: "2026-08-27",
  });
  assert.deepEqual(links.map((l) => l.date), ["2026-08-19", "2026-08-11"]);
  assert.equal(links[0].url, "https://www.saratoga.ca.us/AgendaCenter/ViewFile/Agenda/_08192026-1465");
});

// The city posts a machine-translated agenda beside the English one. Its PDF
// text layer is a font subset that decodes to mojibake, so a summarizer handed
// it produces confident nonsense.
test("parseCivicEngageAgendaLinks skips translated agendas", () => {
  const links = parseCivicEngageAgendaLinks(SARATOGA_INDEX, {
    baseUrl: "https://www.saratoga.ca.us",
    today: "2026-08-27",
  });
  assert.ok(!links.some((l) => /1466/.test(l.url)), "the Chinese agenda must not be a candidate");
});

test("parseCivicEngageAgendaLinks ignores future meetings and minutes", () => {
  const links = parseCivicEngageAgendaLinks(SARATOGA_INDEX, {
    baseUrl: "https://www.saratoga.ca.us",
    today: "2026-08-27",
  });
  assert.ok(!links.some((l) => l.date === "2026-09-02"), "an agenda for a meeting that has not happened is not a digest");
  assert.ok(!links.some((l) => /Minutes/.test(l.url)), "minutes are a different document");
});

test("parseCivicEngageAgendaLinks dedupes the title and download links to one entry", () => {
  const links = parseCivicEngageAgendaLinks(SARATOGA_INDEX, {
    baseUrl: "https://www.saratoga.ca.us",
    today: "2026-08-27",
  });
  assert.equal(links.filter((l) => l.date === "2026-08-19").length, 1);
});

test("parseCivicEngageAgendaLinks survives an empty or unrecognized page", () => {
  assert.deepEqual(parseCivicEngageAgendaLinks("", { baseUrl: "https://example.gov" }), []);
  assert.deepEqual(parseCivicEngageAgendaLinks(null, { baseUrl: "https://example.gov" }), []);
});

const milpitasFixtureRoot = new URL("./fixtures/milpitas-2026-10-20/", import.meta.url);
const milpitasOctoberEvent = JSON.parse(readFileSync(new URL("event.json", milpitasFixtureRoot), "utf8"));
const milpitasOctoberAgenda = readFileSync(new URL("agenda.txt", milpitasFixtureRoot), "utf8");
const milpitasSource = { apiHost: "milpitasca.api.civicclerk.com", today: "2026-10-21" };

function stubMilpitasArchive(t, { events = [milpitasOctoberEvent], agenda = milpitasOctoberAgenda, fileStatus = 200 } = {}) {
  const requested = [];
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = new URL(String(input));
    requested.push(url.toString());
    assert.equal(url.hostname, milpitasSource.apiHost);
    if (url.pathname === "/v1/Events") return Response.json({ value: events });
    assert.equal(url.pathname, "/v1/Meetings/GetMeetingFileStream(fileId=5631,plainText=true)");
    return new Response(agenda, { status: fileStatus });
  });
  return requested;
}

test("the real Milpitas fallback recovers October 20 public business from CivicClerk", async (t) => {
  const requested = stubMilpitasArchive(t);
  const record = await fetchCivicClerkPastMeeting(milpitasSource);
  assert.equal(record?.date, "2026-10-20");
  assert.equal(record.meetingType, "City Council");
  assert.equal(record.sourceUrl, "https://milpitasca.portal.civicclerk.com/event/2944/files");
  assert.match(record.excerpt, /Callander Associates Landscape Architecture, Inc\./);
  assert.match(record.excerpt, /not-to-exceed \$130,000/);
  assert.match(record.excerpt, /Larry Itliong Community Garden/);
  assert.match(record.excerpt, /FY2026-27 Commission Work Plans for Eight Commissions/);
  assert.doesNotMatch(record.excerpt, /CONFERENCE WITH LEGAL COUNSEL|Staff Contact:|Milpitas City Council Agenda/);
  assert.equal(requested.length, 2, "one index and one official agenda; no speculative downloads");
});

test("CivicClerk PDF fallback recovers a published file with an empty text rendition", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (input) => {
    calls.push(new URL(input).pathname);
    return new Response(calls.length === 1 ? "" : "%PDF-1.7\nfixture");
  });
  const items = await fetchCivicClerkAgenda(milpitasSource.apiHost, milpitasOctoberEvent, {
    pdfToText: async (bytes, { joinWrappedHeadings }) => {
      assert.ok(joinWrappedHeadings);
      assert.match(new TextDecoder().decode(bytes), /^%PDF-/);
      return milpitasOctoberAgenda;
    },
  });
  assert.ok(items.some(({ title }) => /Callander Associates Landscape Architecture/.test(title)));
  assert.deepEqual(calls, [true, false].map((plainText) => `/v1/Meetings/GetMeetingFileStream(fileId=5631,plainText=${plainText})`));
});

test("Milpitas recovery excludes future, deleted, cancelled and wholly closed sittings", async (t) => {
  const event = milpitasOctoberEvent;
  const requested = stubMilpitasArchive(t, { events: [
    { ...event, eventDate: "2026-10-22T19:00:00Z" },
    { ...event, isDeleted: true },
    { ...event, eventName: "City Council Meeting - CANCELLED" },
    { ...event, eventName: "City Council Special Closed Session Meeting" },
  ] });
  assert.equal(await fetchCivicClerkPastMeeting(milpitasSource), null);
  assert.equal(requested.length, 1, "excluded meetings must not consume the document budget");
});

test("Milpitas recovery keeps the two-substantive-item floor and refuses failed downloads", async (t) => {
  const request = stubMilpitasArchive(t, {
    agenda: "CALL TO ORDER\nC1. Receive the City Council calendar of meetings\n" + "Recommendation: receive the calendar. ".repeat(10) + "\nADJOURNMENT",
  });
  assert.equal(await fetchCivicClerkPastMeeting(milpitasSource), null);
  assert.equal(request.length, 2);
  t.mock.restoreAll();
  const failed = stubMilpitasArchive(t, { fileStatus: 503 });
  assert.equal(await fetchCivicClerkPastMeeting(milpitasSource), null);
  assert.equal(failed.length, 2);
});

test("CivicClerk digest recovery skips a cancellation notice without downloading it", async (t) => {
  const requested = stubMilpitasArchive(t, { events: [
    { ...losAltosCancellation, eventDate: "2026-10-21T19:00:00Z" },
    milpitasOctoberEvent,
  ] });
  const record = await fetchCivicClerkPastMeeting({ ...milpitasSource, maxCandidates: 1 });
  assert.equal(record?.date, "2026-10-20");
  assert.equal(record.latestCouncilDate, record.date, "a cancelled sitting does not advance the calendar");
  assert.equal(requested.length, 2);
});

test("CivicClerk keeps a newer public sitting visible even before its agenda is posted", async (t) => {
  const requested = stubMilpitasArchive(t, { events: [
    { ...milpitasOctoberEvent, id: 9999, eventDate: "2026-10-21T19:00:00Z", hasAgenda: false, publishedFiles: [] },
    milpitasOctoberEvent,
  ] });
  const record = await fetchCivicClerkPastMeeting(milpitasSource);
  assert.equal(record?.date, "2026-10-20");
  assert.equal(record.latestCouncilDate, "2026-10-21");
  assert.equal(requested.length, 2);
});

const saratogaFixtureRoot = new URL("./fixtures/saratoga-2026-10-03/", import.meta.url);
const saratogaOctoberIndex = readFileSync(new URL("index.html", saratogaFixtureRoot), "utf8");
const saratogaSource = {
  baseUrl: "https://www.saratoga.ca.us",
  calendarId: "City-Council-13",
  today: "2026-10-03",
};

test("Saratoga's translated download aliases cannot displace the latest usable agenda", () => {
  const links = parseCivicEngageAgendaLinks(saratogaOctoberIndex, saratogaSource);
  assert.deepEqual(links.slice(0, 3).map(({ url }) => url.split("/").at(-1)), [
    "_09302026-1481", "_09192026-1477", "_09162026-1475",
  ]);
  assert.ok(links.every(({ date }) => date <= saratogaSource.today));
  assert.ok(!links.some(({ url }) => /-(1478|1476|1470)$/.test(url)));
});

test("translation exclusion applies to every alias, regardless of link order", () => {
  const translated = "/AgendaCenter/ViewFile/Agenda/_09192026-1478";
  const aliases = [
    `<a href="${translated}">City Council Special Meeting Chinese Agenda</a>`,
    `<a href="https://www.saratoga.ca.us${translated}">Agenda</a>`,
  ];
  for (const html of [aliases.join(""), [...aliases].reverse().join("")]) {
    assert.deepEqual(parseCivicEngageAgendaLinks(html, saratogaSource), []);
  }
  assert.deepEqual(parseCivicEngageAgendaLinks(
    `<a aria-label="City Council Special Meeting Chinese Agenda. Agenda" href="${translated}">Agenda</a>`,
    saratogaSource,
  ), []);
});

function stubSaratogaArchive(t) {
  const requested = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    requested.push(String(url));
    if (String(url).endsWith("/AgendaCenter/City-Council-13")) {
      return new Response(saratogaOctoberIndex);
    }
    const filename = `${String(url).split("/").at(-1)}.pdf`;
    // Only the three official English PDFs are fixtures. Downloading a
    // translation is a failure, even if the PDF parser would reject it later.
    return new Response(readFileSync(new URL(filename, saratogaFixtureRoot)));
  });
  return requested;
}

test("the real Saratoga archive reaches September 16 within the existing three-document limit", async (t) => {
  const requested = stubSaratogaArchive(t);
  const record = await fetchCivicEngagePastMeeting(saratogaSource);
  assert.equal(record?.date, "2026-09-16");
  assert.equal(record.meetingType, "City Council");
  assert.equal(record.sourceUrl, `${saratogaSource.baseUrl}/AgendaCenter/ViewFile/Agenda/_09162026-1475`);
  assert.match(record.excerpt, /20517 Carniel Avenue/);
  assert.match(record.excerpt, /Law Enforcement Discussion/);
  assert.match(record.fullAgendaText, /20517 Carniel Avenue/);
  assert.ok(record.fullAgendaText.length > record.excerpt.length, "the source body retains details clipped from the search preview");
  assert.deepEqual(requested.slice(1).map(url => url.split("/").at(-1)), [
    "_09302026-1481", "_09192026-1477", "_09162026-1475",
  ]);
});

test("Saratoga's newer single-topic town halls still fail the existing content floor", async (t) => {
  const requested = stubSaratogaArchive(t);
  assert.equal(await fetchCivicEngagePastMeeting({ ...saratogaSource, maxCandidates: 2 }), null);
  assert.equal(requested.length, 3, "one index plus two agendas; keep the fetch budget bounded");
});

// ── pickBodyByItemTitles ────────────────────────────────────────────────────
// Fixtures mirror San José 2026-08-26: the Rules and Open Government Committee
// agenda whose text never names the committee, alongside a Planning Commission
// event that publishes zero EventItems. Name-token matching scored both 0 and
// the digest carried forward three nights; the numbered agenda items are the
// signal that resolves it.

const SJ_RULES_ITEMS = [
  { agendaNumber: null, title: "For live translations in over 50 languages, please go to https://attend.wordly.ai/join/FAYU-7105" },
  { agendaNumber: null, title: "How to submit written Public Comment for items on the agenda:" },
  { agendaNumber: "A.", title: "City Council (City Clerk)" },
  { agendaNumber: "1.", title: "Review Final Agenda" },
  { agendaNumber: "2.", title: "Review Draft Agenda" },
  { agendaNumber: "B.", title: "Consent Calendar" },
  { agendaNumber: "C.", title: "Rules Committee Reviews, Recommendations and Approvals" },
  { agendaNumber: null, title: "Review September 1, 2026 Final Agenda.  a. Add New Items to Final Agenda  b. Assign \"Time Certain\" to Agenda Items (if needed)" },
  { agendaNumber: "1.", title: "The Public Record for August 13, 2026 - August 20, 2026. (City Clerk)" },
  { agendaNumber: "2.", title: "VEBA Advisory Committee Appointment. (City Manager)" },
  { agendaNumber: "3.", title: "Joint Special Meeting of the City Council of San José and San José/Santa Clara Treatment Plant Advisory Committee. (Environmental Services)" },
];

const SJ_RULES_RECORD_TEXT =
  "Review September 1, 2026 Final Agenda.\r\na. Add New Items to Final Agenda\r\nb. Assign \"Time Certain\" to Agenda Items (if needed) " +
  "Review September 8, 2026 Draft Agenda. - Cancelled. " +
  "The Public Record for August 13, 2026 - August 20, 2026. (City Clerk). " +
  "VEBA Advisory Committee Appointment. (City Manager). " +
  "Joint Special Meeting of the City Council of San José and San José/Santa Clara Treatment Plant Advisory Commit";

test("agenda-item matching resolves a record whose text never names the body", () => {
  const picked = pickBodyByItemTitles(
    [
      { body: "Rules and Open Government Committee and Committee of the Whole", sourceUrl: null, items: SJ_RULES_ITEMS },
      { body: "Planning Commission", sourceUrl: null, items: [] },
    ],
    SJ_RULES_RECORD_TEXT,
  );
  assert.equal(picked?.body, "Rules and Open Government Committee and Committee of the Whole");
});

test("unnumbered boilerplate items are not evidence of a body", () => {
  // The record contains only the shared how-to-participate text; every San
  // José agenda opens with it, so it must not hand the win to whichever
  // candidate happened to publish its items.
  const picked = pickBodyByItemTitles(
    [
      {
        body: "Rules and Open Government Committee and Committee of the Whole",
        sourceUrl: null,
        items: [
          { agendaNumber: null, title: "How to submit written Public Comment for items on the agenda: by email to city.clerk@sanjoseca.gov" },
          { agendaNumber: null, title: "For live translations in over 50 languages, please go to the meeting portal" },
        ],
      },
      { body: "Planning Commission", sourceUrl: null, items: [] },
    ],
    "How to submit written Public Comment for items on the agenda: by email to city.clerk@sanjoseca.gov. For live translations in over 50 languages, please go to the meeting portal.",
  );
  assert.equal(picked, null);
});

test("one matched item is too thin to overturn hold-don't-guess", () => {
  const picked = pickBodyByItemTitles(
    [
      { body: "Rules and Open Government Committee and Committee of the Whole", sourceUrl: null, items: [
        { agendaNumber: "1.", title: "VEBA Advisory Committee Appointment. (City Manager)" },
      ] },
      { body: "Planning Commission", sourceUrl: null, items: [] },
    ],
    "VEBA Advisory Committee Appointment. (City Manager).",
  );
  assert.equal(picked, null);
});

test("an item cross-listed on two agendas identifies neither", () => {
  const shared = [
    { agendaNumber: "1.", title: "The Public Record for August 13, 2026 - August 20, 2026. (City Clerk)" },
    { agendaNumber: "2.", title: "VEBA Advisory Committee Appointment. (City Manager)" },
  ];
  const picked = pickBodyByItemTitles(
    [
      { body: "Rules and Open Government Committee and Committee of the Whole", sourceUrl: null, items: shared },
      { body: "Neighborhood Services and Education Committee", sourceUrl: null, items: [...shared] },
    ],
    SJ_RULES_RECORD_TEXT,
  );
  assert.equal(picked, null);
});

test("agenda-item matching returns null on empty text or no candidates", () => {
  assert.equal(pickBodyByItemTitles([], SJ_RULES_RECORD_TEXT), null);
  assert.equal(
    pickBodyByItemTitles(
      [{ body: "Planning Commission", sourceUrl: null, items: SJ_RULES_ITEMS }],
      "",
    ),
    null,
  );
});


// ── Body verifiers: null means "could not check", never "label is correct" ──
//
// These four pin the return contract that generate-digests reads. Before
// 2026-09-02 both verifiers answered a bare null for BOTH "the calendar lists a
// council sitting" and "the request failed", so one flaky fetch published an
// unverified "City Council" heading over whichever body actually met. Palo
// Alto's 2026-08-26 Economic Development Committee meeting shipped that way.

async function withStubbedFetch(impl, run) {
  const original = globalThis.fetch;
  globalThis.fetch = impl;
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
}

const jsonResponse = (body) => ({ ok: true, json: async () => body });

test("PrimeGov verifier reports councilMet:true when the council actually sat", async () => {
  const result = await withStubbedFetch(
    async () =>
      jsonResponse([
        { dateTime: "2026-08-10T17:00:00", title: "City Council Regular Meeting", documentList: [] },
      ]),
    () => verifyPrimeGovBodyOnDate("cityofpaloalto.primegov.com", "2026-08-10", "anything"),
  );
  assert.deepEqual(result, { body: null, sourceUrl: null, councilMet: true });
});

test("PrimeGov verifier returns null (not agreement) when the request fails", async () => {
  const result = await withStubbedFetch(
    async () => {
      throw new Error("ECONNRESET");
    },
    () => verifyPrimeGovBodyOnDate("cityofpaloalto.primegov.com", "2026-08-26", "anything"),
  );
  assert.equal(result, null);
});

test("PrimeGov verifier relabels a committee-only day", async () => {
  const result = await withStubbedFetch(
    async () =>
      jsonResponse([
        {
          dateTime: "2026-08-26T16:30:00",
          title: "Economic Development Committee Special Meeting",
          documentList: [{ id: 21329, compileOutputType: 3, publishStatus: 1 }],
        },
      ]),
    () =>
      verifyPrimeGovBodyOnDate(
        "cityofpaloalto.primegov.com",
        "2026-08-26",
        "Business Retention, Expansion, and Attraction (BRE/A) Strategy presentation",
      ),
  );
  assert.equal(result.body, "Economic Development Committee");
  assert.equal(
    result.sourceUrl,
    "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=21329",
  );
});

test("Legistar verifier separates councilMet:true from an unanswerable check", async () => {
  const sat = await withStubbedFetch(
    async () => jsonResponse([{ EventBodyName: "City Council", EventId: 1 }]),
    () => verifyLegistarBodyOnDate("sanjose", "2026-09-01", "anything"),
  );
  assert.deepEqual(sat, { body: null, sourceUrl: null, councilMet: true });

  const unreachable = await withStubbedFetch(
    async () => ({ ok: false, json: async () => [] }),
    () => verifyLegistarBodyOnDate("sanjose", "2026-09-01", "anything"),
  );
  assert.equal(unreachable, null);
});

test("Legistar retains the direct agenda when it verifies a single council sitting", async () => {
  const sourceUrl = "https://santaclara.legistar.com/MeetingDetail.aspx?LEGID=4894&GID=693";
  const council = { EventBodyName: "City Council and Authorities Concurrent", EventId: 4894, EventInSiteURL: sourceUrl };
  await withStubbedFetch(async () => jsonResponse([council]), async () => {
    assert.deepEqual(await verifyLegistarBodyOnDate("santaclara", "2026-11-17", "Electric rates"), {
      body: null, sourceUrl, councilMet: true,
    });
    assert.deepEqual(await verifyLegistarBodyOnDate("santaclara", "2026-11-17", "Possible recommendation to the City Council"), {
      body: null, sourceUrl: null, councilMet: false,
    });
  });
  await withStubbedFetch(async () => jsonResponse([council, {
    ...council, EventId: 4895, EventInSiteURL: "https://santaclara.legistar.com/MeetingDetail.aspx?LEGID=4895&GID=693",
  }]), async () => {
    assert.deepEqual(await verifyLegistarBodyOnDate("santaclara", "2026-11-17", "Electric rates"), {
      body: null, sourceUrl: null, councilMet: true,
    });
  });
});

test("Legistar cites the public San José agenda when Council also held a closed session", async (t) => {
  const publicAgenda = "https://sanjose.legistar.com/MeetingDetail.aspx?LEGID=8126&GID=317";
  const closedAgenda = "https://sanjose.legistar.com/MeetingDetail.aspx?LEGID=8144&GID=317";
  const publicItems = [
    "Amendment to Agreement with Repario Data, LLC for eDiscovery Software",
    "Stormwater Treatment Alternative Compliance Pilot Program for Residential Development Projects",
  ];
  const agendas = new Map([
    [8126, publicItems],
    [8144, ["Conference with Labor Negotiators Regarding Employee Organizations"]],
    [8403, ["Consideration of Public Art Maintenance for the Downtown Plaza"]],
  ]);
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/Events")) {
      return Response.json([
        { EventId: 8126, EventBodyName: "City Council", EventInSiteURL: publicAgenda },
        { EventId: 8144, EventBodyName: "City Council Closed Session", EventInSiteURL: closedAgenda },
        { EventId: 8403, EventBodyName: "Arts Commission" },
      ]);
    }
    const eventId = Number(url.pathname.split("/").at(-2));
    return Response.json(agendas.get(eventId).map((title, index) => ({
      EventItemAgendaNumber: String(index + 1),
      EventItemTitle: title,
    })));
  });
  const verify = (record) => verifyLegistarBodyOnDate("sanjose", "2026-12-01", record);
  assert.deepEqual(await verify(publicItems.join(". ")), {
    body: null, sourceUrl: publicAgenda, councilMet: true,
  });
  assert.deepEqual(await verify(publicItems[0]), {
    body: null, sourceUrl: null, councilMet: true,
  });
  agendas.get(8144).push(...publicItems);
  assert.deepEqual(await verify(publicItems.join(". ")), {
    body: null, sourceUrl: null, councilMet: true,
  });
});

const fixture = JSON.parse(readFileSync(new URL("./fixtures/san-jose-2026-09-09.json", import.meta.url)));

function stubCalendar(t, eventItems = fixture.eventItems) {
  t.mock.method(globalThis, "fetch", async (url) => {
    const eventId = String(url).match(/Events\/(\d+)\/EventItems/)?.[1];
    return { ok: true, json: async () => eventId ? eventItems[eventId] ?? [] : fixture.events };
  });
}

test("San José's full source resolves September 9 without weakening the two-item attribution guard", async (t) => {
  stubCalendar(t);
  const { record } = fixture;
  const clipped = await verifyLegistarBodyOnDate("sanjose", record.date, `${record.title} ${record.excerpt}`);
  assert.deepEqual(clipped, { body: null, sourceUrl: null, councilMet: false });

  const resolved = await verifyLegistarBodyOnDate("sanjose", record.date, `${record.title} ${agendaTextForMeeting(record)}`);
  assert.equal(resolved.body, "Rules and Open Government Committee and Committee of the Whole");
  assert.equal(resolved.eventId, 8094);
  assert.ok(resolved.score >= 2);
  assert.equal(resolved.sourceUrl, fixture.events.find(e => e.EventId === 8094).EventInSiteURL);
  assert.match(agendaTextForMeeting(record), /Council Transparency and Private Non-Disclosure Agreements/);
});

test("complete source text still cannot relabel genuinely ambiguous agendas", async (t) => {
  stubCalendar(t, { ...fixture.eventItems, 8218: fixture.eventItems[8094] });
  const result = await verifyLegistarBodyOnDate("sanjose", fixture.record.date, agendaTextForMeeting(fixture.record));
  assert.deepEqual(result, { body: null, sourceUrl: null, councilMet: false });
});

test("an unavailable calendar still blocks attribution even with the full source", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new Error("unavailable"); });
  assert.equal(await verifyLegistarBodyOnDate("sanjose", fixture.record.date, agendaTextForMeeting(fixture.record)), null);
});

const santaClaraFixture = JSON.parse(readFileSync(new URL("./fixtures/santa-clara-2026-10-08.json", import.meta.url)));
const santaClaraBodies = ["City Council and Authorities Concurrent"];

function stubSantaClaraSource(t, { events = santaClaraFixture.events, eventItems = santaClaraFixture.eventItems } = {}) {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    const parsed = new URL(String(url));
    requests.push(parsed);
    const eventId = parsed.pathname.match(/Events\/(\d+)\/EventItems/)?.[1];
    if (eventId) return jsonResponse(eventItems[eventId] ?? []);
    const filter = parsed.searchParams.get("$filter") ?? "";
    const date = filter.match(/EventDate ge datetime'(\d{4}-\d{2}-\d{2})/)?.[1];
    if (date) return jsonResponse(events.filter(event => event.EventDate.startsWith(date)));
    return jsonResponse(events);
  });
  return requests;
}

test("Santa Clara's disclosure-only Stoa record stays unresolved while its real council agenda recovers", async (t) => {
  const requests = stubSantaClaraSource(t);
  const { record } = santaClaraFixture;
  assert.deepEqual(
    await verifyLegistarBodyOnDate("santaclara", record.date, `${record.title} ${agendaTextForMeeting(record)}`),
    { body: null, sourceUrl: null, councilMet: false },
  );
  const recovered = await recoverLegistarDigestSource({
    client: "santaclara", bodyNames: santaClaraBodies, publishedDate: "2026-09-22", today: "2026-10-08",
  });
  assert.equal(recovered.meeting.id, "legistar-santaclara-4890");
  assert.equal(recovered.meeting.date, "2026-10-06");
  assert.equal(recovered.meeting.meetingType, santaClaraBodies[0]);
  assert.equal(recovered.actual.councilMet, true);
  assert.equal(recovered.meeting.sourceUrl, santaClaraFixture.events.find(e => e.EventId === 4890).EventInSiteURL);
  const longBusinessItem = santaClaraFixture.eventItems[4890].find(item => item.EventItemAgendaNumber === "7.").EventItemTitle;
  assert.ok(longBusinessItem.length > 300);
  assert.ok(agendaTextForMeeting(recovered.meeting).includes(longBusinessItem));
  assert.ok(requests.some(url => url.searchParams.get("$filter")?.includes("EventBodyName eq 'City Council and Authorities Concurrent'")));

  // A subsequent run may read the same older Stoa record. The real agenda
  // remains eligible at the already-published date, with no timestamp bypass.
  const nextRun = await recoverLegistarDigestSource({
    client: "santaclara", bodyNames: santaClaraBodies, publishedDate: recovered.meeting.date, today: "2026-10-08",
  });
  assert.equal(nextRun.meeting.id, recovered.meeting.id);
});

test("Legistar recovery excludes other bodies, cancelled council sittings, and future dates", async (t) => {
  const council = santaClaraFixture.events.find(event => event.EventId === 4890);
  const events = [
    { ...council, EventId: 9001, EventDate: "2026-10-09T00:00:00" },
    { ...council, EventId: 9002, EventDate: "2026-10-07T00:00:00", EventAgendaStatusName: "CANCELLED" },
    ...santaClaraFixture.events,
  ];
  const requests = stubSantaClaraSource(t, { events });
  const meeting = await fetchLegistarPastMeeting({ client: "santaclara", bodyNames: santaClaraBodies, today: "2026-10-08" });
  assert.equal(meeting.id, "legistar-santaclara-4890");
  assert.ok(requests.every(url => !/Events\/(?:9001|9002|4838|4868|4959)\//.test(url.pathname)));
});

test("Santa Clara fallback keeps the two-substantive-item content floor", async (t) => {
  const council = santaClaraFixture.events.find(event => event.EventId === 4890);
  stubSantaClaraSource(t, {
    events: [council],
    eventItems: { 4890: [{ EventItemAgendaNumber: "7.", EventItemTitle: "Discussion of the City's Data Center Water Usage Policy" }] },
  });
  assert.equal(await recoverLegistarDigestSource({
    client: "santaclara", bodyNames: santaClaraBodies, publishedDate: "2026-09-22", today: "2026-10-08",
  }), null);
});

test("recovery cannot regress a published meeting or confirm an unavailable calendar", async (t) => {
  const requests = stubSantaClaraSource(t);
  assert.equal(await recoverLegistarDigestSource({
    client: "santaclara", bodyNames: santaClaraBodies, publishedDate: "2026-10-07", today: "2026-10-08",
  }), null);
  assert.equal(requests.length, 2); // No verification/summarization of an older source.

  const council = santaClaraFixture.events.find(event => event.EventId === 4890);
  t.mock.method(globalThis, "fetch", async url => {
    const parsed = new URL(String(url));
    if (parsed.searchParams.get("$filter")?.includes("EventDate ge")) throw new Error("calendar unavailable");
    return jsonResponse(parsed.pathname.endsWith("/EventItems") ? santaClaraFixture.eventItems[4890] : [council]);
  });
  assert.equal(await recoverLegistarDigestSource({
    client: "santaclara", bodyNames: santaClaraBodies, publishedDate: "2026-09-22", today: "2026-10-08",
  }), null);
});

test("unavailable council retrieval leaves the original carry-forward path intact", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new Error("source unavailable"); });
  assert.equal(await recoverLegistarDigestSource({
    client: "santaclara", bodyNames: santaClaraBodies, publishedDate: "2026-09-22", today: "2026-10-08",
  }), null);
});

test("a lone calendar body cannot inherit an unrelated agenda record", async (t) => {
  const sourceUrl = "https://cupertino.legistar.com/MeetingDetail.aspx?LEGID=5209&GID=341&G=74359C04-A5F0-4CB2-A97A-0032996BB90E";
  const items = [
    { EventItemAgendaNumber: "1", EventItemTitle: "Subject: Parks and Recreation Department Youth/Teen/Events/Facilties Division" },
    { EventItemAgendaNumber: "2", EventItemTitle: "Subject: September 3, 2026 Parks and Recreation Commission Meeting Minutes" },
    { EventItemAgendaNumber: "3", EventItemTitle: "Subject: Upcoming Draft Agenda Items" },
  ];
  t.mock.method(globalThis, "fetch", async (url) => jsonResponse(
    String(url).includes("/EventItems") ? items : [{
      EventId: 5209, EventBodyName: "Parks and Recreation Commission", EventInSiteURL: sourceUrl,
    }],
  ));

  const unrelated = await verifyLegistarBodyOnDate(
    "cupertino", "2026-10-01",
    "IN-PERSON PUBLIC PARTICIPATION INFORMATION. Subject: Cupertino Cybersecurity Public Awareness Event.",
  );
  assert.deepEqual(unrelated, { body: null, sourceUrl: null, councilMet: false });

  const matched = await verifyLegistarBodyOnDate(
    "cupertino", "2026-10-01", items.map((item) => item.EventItemTitle).join(". "),
  );
  assert.equal(matched.body, "Parks and Recreation Commission");
  assert.equal(matched.sourceUrl, sourceUrl);
});

test("sources without a full agenda retain their original excerpt", () => {
  assert.equal(agendaTextForMeeting({ excerpt: "Existing source", fullAgendaText: " " }), "Existing source");
  assert.equal(agendaTextForMeeting({ excerpt: "Existing source" }), "Existing source");
  assert.equal(agendaTextForMeeting({}), "");
});

// Palo Alto 2026-09-09: City Council special meeting and the Planning &
// Transportation Commission sat the same evening; the record was the PTC
// agenda but shipped under the Council's name because a council sitting on
// the date was read as proof the record came from it.
test("relabelIfOtherBodyMatches: same-day non-council body wins only with a hit in the record", () => {
  const ptc = { body: "Planning & Transportation Commission", sourceUrl: "https://x.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=1" };
  const hit = relabelIfOtherBodyMatches([ptc], "Approval of Planning & Transportation Commission draft minutes from August 12, 2026");
  assert.deepEqual(hit, ptc);

  // A lone other body earns nothing without a token hit — the council label stands.
  assert.deepEqual(
    relabelIfOtherBodyMatches([ptc], "Approval of minutes; oral communications; consent calendar"),
    { body: null, sourceUrl: null, councilMet: true },
  );

  // Two rivals tying leaves the council label in place rather than guessing.
  const rail = { body: "Rail Committee", sourceUrl: "https://x.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=2" };
  assert.deepEqual(
    relabelIfOtherBodyMatches([ptc, rail], "Rail grade separation and transportation impact"),
    { body: null, sourceUrl: null, councilMet: true },
  );
  assert.deepEqual(relabelIfOtherBodyMatches([], "anything"), { body: null, sourceUrl: null, councilMet: true });
});

const sunnyvaleCouncilAgenda = readFileSync(new URL("./fixtures/sunnyvale-2026-11-09/council-agenda.txt", import.meta.url), "utf8");

test("Sunnyvale's presentation-planning notices do not rename its Council agenda", () => {
  const planning = { body: "Planning Commission", sourceUrl: "https://sunnyvaleca.legistar.com/MeetingDetail.aspx?LEGID=4415" };
  assert.match(sunnyvaleCouncilAgenda, /Planning a presentation for a City Council meeting/);
  assert.deepEqual(relabelIfOtherBodyMatches([planning], sunnyvaleCouncilAgenda), {
    body: null, sourceUrl: null, councilMet: true,
  });
  assert.deepEqual(relabelIfOtherBodyMatches([planning], "Planning Commission: Proposed preschool and residential parking requirements."), planning);
});

test("the real Legistar verifier keeps the same-day Sunnyvale Council source distinct", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async input => {
    const url = new URL(String(input));
    calls.push(url.pathname);
    if (url.pathname.endsWith("/Events")) return Response.json([
      { EventId: 4527, EventBodyName: "City Council", EventInSiteURL: "https://sunnyvaleca.legistar.com/MeetingDetail.aspx?LEGID=4527" },
      { EventId: 4415, EventBodyName: "Planning Commission", EventInSiteURL: "https://sunnyvaleca.legistar.com/MeetingDetail.aspx?LEGID=4415" },
    ]);
    assert.equal(url.pathname, "/v1/sunnyvaleca/Events/4415/EventItems");
    return Response.json([
      { EventItemAgendaNumber: "1", EventItemTitle: "Approve Planning Commission Meeting Minutes of October 26, 2026" },
      { EventItemAgendaNumber: "2", EventItemTitle: "Proposed Project: Related applications on a 1.11 acre site: SPECIAL DEVELOPMENT PERMIT: To demolish a vacant commercial building and construct a new 16,000-square-foot, 2-story building for a childcare and preschool facility of up to 192 children." },
      { EventItemAgendaNumber: "3", EventItemTitle: "Proposed Project: Forward a recommendation to the City Council on related items associated with residential off-street parking requirements" },
    ]);
  });
  assert.deepEqual(await verifyLegistarBodyOnDate("sunnyvaleca", "2026-11-09", sunnyvaleCouncilAgenda), {
    body: null, sourceUrl: null, councilMet: true,
  });
  assert(calls.includes("/v1/sunnyvaleca/Events/4415/EventItems"));
});

test("a recommendation TO council cannot earn council attribution from its date alone", () => {
  const text = "Discussion and Possible Recommendation to the City Council Regarding Implementation of Housing Element Program 3.9A";
  assert.deepEqual(relabelIfOtherBodyMatches([], text), {
    body: null, sourceUrl: null, councilMet: false,
  });
  const ptc = { body: "Planning & Transportation Commission", sourceUrl: "https://example.test/ptc" };
  assert.deepEqual(relabelIfOtherBodyMatches([ptc], text), {
    body: null, sourceUrl: null, councilMet: false,
  });
  assert.deepEqual(relabelIfOtherBodyMatches([ptc], `Planning & Transportation Commission: ${text}`), ptc);
});

test("both civic providers withhold date-only Council attribution for an advisory recommendation", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => jsonResponse(String(url).includes("ListArchivedMeetings")
    ? [{ title: "City Council Regular Meeting", dateTime: "2026-10-13T17:00:00" }]
    : [{ EventId: 1, EventBodyName: "City Council", EventDate: "2026-10-13T00:00:00", EventAgendaStatusName: "Final" }]);
  try {
    for (const verify of [
      (text) => verifyPrimeGovBodyOnDate("cityofpaloalto.primegov.com", "2026-10-13", text),
      (text) => verifyLegistarBodyOnDate("sanjose", "2026-10-13", text),
    ]) {
      assert.equal((await verify("Discussion and Possible Recommendation to the City Council Regarding Implementation of Housing Element Program 3.9A")).councilMet, false);
      assert.equal((await verify("Council agenda: approval of minutes and financial reports")).councilMet, true);
    }
  } finally { globalThis.fetch = originalFetch; }
});

// Santa Clara 2026-09-17: Legistar listed the Civil Service Commission
// (CANCELLED) alongside the Station Area Task Force (Final). The commission
// matched the committee/commission preference, the task force did not, and a
// lone candidate is returned unscored — so the digest shipped headed "Civil
// Service Commission" over a summary of the task force's agenda.
test("Legistar verifier ignores cancelled sittings and treats task forces as deliberative", async () => {
  const events = [
    {
      EventId: 4828, EventBodyName: "Station Area Task Force", EventAgendaStatusName: "Final",
      EventTime: "6:00 PM", EventLocation: "City Hall",
      EventInSiteURL: "https://santaclara.legistar.com/MeetingDetail.aspx?LEGID=4828&GID=693&G=51628CB4-1CB3-4C6E-87AA-7605356B8A63",
    },
    {
      EventId: 5080, EventBodyName: "Civil Service Commission", EventAgendaStatusName: "CANCELLED",
      EventTime: "6:00 PM", EventLocation: "CANCELLED",
      EventInSiteURL: "https://santaclara.legistar.com/MeetingDetail.aspx?LEGID=5080&GID=693&G=51628CB4-1CB3-4C6E-87AA-7605356B8A63",
    },
  ];
  const resolved = await withStubbedFetch(
    async () => jsonResponse(events),
    () => verifyLegistarBodyOnDate(
      "santaclara", "2026-09-17",
      "Station Area Task Force Review of Chapter 2 - Vision and Goals and Chapter 3 - Land Use",
    ),
  );
  assert.equal(resolved.body, "Station Area Task Force");
  assert.equal(resolved.eventId, 4828);

  // A cancelled council sitting does not license the "City Council" label.
  const cancelledCouncil = await withStubbedFetch(
    async () => jsonResponse([{ EventBodyName: "City Council", EventId: 1, EventAgendaStatusName: "CANCELLED" }]),
    () => verifyLegistarBodyOnDate("santaclara", "2026-09-17", "anything"),
  );
  assert.deepEqual(cancelledCouncil, { body: null, sourceUrl: null, councilMet: false });
});

// withStubbedFetch restores fetch as soon as run() returns its promise, which
// only covers the verifier's first request. The item matcher fetches agendas
// after an await, so keep the stub in place until the whole call settles.
async function withStubbedFetchAsync(impl, run) {
  const original = globalThis.fetch;
  globalThis.fetch = impl;
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
}

const primeGovItem = (n, title) =>
  `<td class='number-cell'><div><span>${n}.</span></div>\n</td><td class='item-cell'><div class='agenda-item' id='AgendaItem_${n}'><div style="x"><span>${title}</span></div>\n</div>`;

test("extractPrimeGovAgendaItems reads numbered items from a PrimeGov HTML agenda", () => {
  const html = primeGovItem(5, "Review the Proposed Playground Synthetic Turf Use Guidelines &ndash;&nbsp;45 minutes");
  assert.deepEqual(extractPrimeGovAgendaItems(html), [
    { agendaNumber: "5", title: "Review the Proposed Playground Synthetic Turf Use Guidelines – 45 minutes" },
  ]);
});

// 2026-09-22: Council special meeting + Parks and Recreation Commission. The
// PRC record never names its body, and the Council record names the PRC (it
// interviews PRC applicants) — agenda items must decide both ways.
test("PrimeGov verifier uses agenda items, not body names, on a council day", async () => {
  const meetings = [
    { dateTime: "2026-09-22T17:45:00", title: "City Council Special Meeting", documentList: [{ id: 1, compileOutputType: 3, publishStatus: 1 }] },
    { dateTime: "2026-09-22T19:00:00", title: " Parks and Recreation Commission Regular Meeting", documentList: [{ id: 2, compileOutputType: 3, publishStatus: 1 }] },
  ];
  const agendas = {
    1: primeGovItem(1, "Interview Candidates for Vacancies on the Parks Recreation Commission (PRC) and Public Art Commission (PAC)")
      + primeGovItem(2, "Conference with Real Property Negotiators for 4000 Middlefield Road Cubberley Site"),
    2: primeGovItem(5, "Review the Proposed Playground Synthetic Turf Use Guidelines – 45 minutes – Staff Presentation")
      + primeGovItem(6, "Park Improvements Ordinance Recommendation for Foothills Natures Preserve Improvement Project"),
  };
  const fetchStub = async (url) => {
    if (url.includes("ListArchivedMeetings")) return jsonResponse(meetings);
    const id = url.match(/FileId=(\d+)/)[1];
    return { ok: true, text: async () => agendas[id] };
  };
  const prc = await withStubbedFetchAsync(fetchStub, () =>
    verifyPrimeGovBodyOnDate("cityofpaloalto.primegov.com", "2026-09-22",
      "Review the Proposed Playground Synthetic Turf Use Guidelines – 45 minutes – Staff Presentation. Park Improvements Ordinance Recommendation for Foothills Natures Preserve Improvement Project"));
  assert.equal(prc.body, "Parks and Recreation Commission");
  const council = await withStubbedFetchAsync(fetchStub, () =>
    verifyPrimeGovBodyOnDate("cityofpaloalto.primegov.com", "2026-09-22",
      "Conference with Real Property Negotiators for 4000 Middlefield Road Cubberley Site. Interview Candidates for Vacancies on the Parks Recreation Commission (PRC) and Public Art Commission (PAC)"));
  assert.deepEqual(council, {
    body: null,
    sourceUrl: "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=1",
    councilMet: true,
  });
});
