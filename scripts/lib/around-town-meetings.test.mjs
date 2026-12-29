import { THINKING_ROOM } from "./claude.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { resolveAroundTownMeetingSources, recoverAroundTownMeetingAgendas, aroundTownSourceForItem, hasUnsupportedNonDisclosureClaim, hasUnsupportedMeetingAction, hasPastAgendaFutureFraming, hasUnscopedMeetingCancellation, hasUnsupportedRetailSpaceClaim } from "./around-town-meetings.mjs";
import { polishAroundTownItem } from "./civic-copy.mjs";

test("the Keys School zoning correction survives a regenerated headline and summary", () => {
  const meeting = {
    cityId: "palo-alto",
    date: "2026-12-03",
    meetingBody: "Architectural Review Board",
    sourceRecordId: "55",
    sourceUrl: "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=22117",
  };
  const old = {
    ...meeting,
    id: "palo-alto-2026-12-03-38fb504d",
    headline: "Board agenda listed early review of Keys School expansion and parking garage",
    summary: "The December 3 Architectural Review Board agenda listed a preliminary review of the Keys School campus expansion at 3981 El Camino Real. " +
      "The proposal includes new buildings, a parking garage, and a merger with the lot at 3945 El Camino Real. " +
      "The land is zoned Service Commercial (CS) and High-Density Multiple-Family Residential (RM-40).",
  };
  const refreshed = {
    ...meeting,
    id: "palo-alto-2026-12-03-5c1dff36",
    headline: "Keys School campus expansion on El Camino gets preliminary design review",
    summary: "The Architectural Review Board's December 3 agenda listed a preliminary review of the Keys School campus expansion at 3981 El Camino Real. " +
      "The proposal includes new buildings, a parking garage, and a lot merger with 3945 El Camino Real. " +
      "The site spans Service Commercial (CS) and High-Density Multiple-Family Residential (RM-40) zoning.",
  };
  const expected = "The December 3 Architectural Review Board agenda listed a preliminary review of the Keys School campus expansion at 3981 El Camino Real. " +
    "The proposal includes new buildings, a parking garage, and a merger with the lot at 3945 El Camino Real. " +
    "The staff report lists the school parcel as Service Commercial (CS) and the adjoining lot as split between CS and medium-density multifamily residential (RM-30).";

  for (const item of [old, refreshed, { ...refreshed, summary: "The proposed lot merger spans CS and RM‑40." }]) {
    const corrected = { ...item, headline: old.headline, summary: expected };
    assert.deepEqual(polishAroundTownItem(item), corrected);
    assert.deepEqual(polishAroundTownItem(corrected), corrected);
  }

  for (const change of [
    { cityId: "sunnyvale" },
    { date: "2026-12-04" },
    { sourceRecordId: "56" },
    { meetingBody: "Planning Commission" },
    { headline: "Board reviews a housing proposal", summary: "The proposal is in RM-40." },
  ]) {
    const item = { ...refreshed, ...change };
    assert.deepEqual(polishAroundTownItem(item), item);
  }
  const withCorrectZoning = { ...refreshed, summary: expected };
  assert.deepEqual(polishAroundTownItem(withCorrectZoning), { ...withCorrectZoning, headline: old.headline });
  const withStudySession = {
    ...old,
    summary: "The Architectural Review Board's December 3 agenda listed a preliminary review of the Keys School campus expansion at 3981 El Camino Real. " +
      "The proposal includes new buildings, a parking garage, and a lot merger with 3945 El Camino Real. " +
      "The same agenda listed a study session on objective design standards for the South of Forest Area (SOFA) plan.",
  };
  assert.deepEqual(polishAroundTownItem(withStudySession), {
    ...withStudySession,
    summary: "The Architectural Review Board's December 3 agenda listed a preliminary review of the Keys School campus expansion at 3981 El Camino Real. " +
      "The proposal includes new buildings, a parking garage, and a merger with the lot at 3945 El Camino Real. " +
      "The same agenda listed a study session on objective design standards for the South of Forest Area (SOFA) plan.",
  });
});

test("a refreshed Park Boulevard brief lists both proposed prices from the agenda", () => {
  const draft = {
    cityId: "palo-alto",
    date: "2026-11-30",
    sourceRecordId: "53",
    meetingBody: "City Council",
    sourceUrl: "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=22165",
    headline: "Council agenda listed Park Boulevard property purchases, including $2.2 million parcel",
    summary: "The November 30 City Council agenda listed approval of purchase agreements for 3525 Park Boulevard at $2,200,000 and for 3543 Park Boulevard. " +
      "The agenda is the only record supplied, so the outcome isn't confirmed.",
  };
  const expected = {
    ...draft,
    headline: "Palo Alto agenda listed two Park Boulevard purchase agreements",
    summary: "The November 30 City Council agenda listed purchase agreements for 3525 Park Boulevard at $2,200,000 and 3543 Park Boulevard at $2,498,000.",
  };
  assert.deepEqual(polishAroundTownItem(draft), expected);
  assert.deepEqual(polishAroundTownItem(expected), expected);

  const updatedDraft = {
    ...draft,
    headline: "Council agenda listed Park Boulevard property purchases, one at $2.2 million",
    summary: "The November 30 City Council agenda listed approval of purchase agreements for 3525 Park Boulevard at $2,200,000 and for 3543 Park Boulevard. " +
      "The agenda text supplied does not show the price of the second parcel.",
  };
  assert.deepEqual(polishAroundTownItem(updatedDraft), expected);

  const anotherAgenda = { ...updatedDraft, sourceRecordId: "54" };
  assert.doesNotMatch(polishAroundTownItem(anotherAgenda).summary, /\$2,498,000/);
});

test("Los Gatos reorganization cites the amended Town Council agenda", () => {
  const draft = { cityId: "los-gatos", date: "2026-12-08", sourceRecordId: "12", meetingBody: "City Council",
    headline: "Los Gatos to pick new mayor and vice mayor Dec. 8", summary: "The council agenda lists an election.",
    sourceUrl: "https://www.losgatosca.gov/m/newsflash/home/detail/3046" };
  const corrected = polishAroundTownItem(draft);
  assert.equal(corrected.meetingBody, "Town Council");
  assert.equal(corrected.sourceUrl, "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Packet-2e9e7bfefb53479ba182a6df306eb0d3.pdf");
  assert.match(corrected.summary, /accepting the certified Nov\. 3 election results/);
  assert.match(corrected.summary, /electing a mayor and vice mayor/);
  assert.deepEqual(polishAroundTownItem(corrected), corrected);
  const otherMeeting = { ...draft, sourceRecordId: "13" };
  assert.deepEqual(polishAroundTownItem(otherMeeting), otherMeeting);
});

test("a proposed commercial space cannot become a shop based on an existing use", () => {
  // Santa Clara Planning Commission, November 18, 2026, file 26-1093.
  const meeting = {
    fullAgendaText: "The proposal includes 14 townhomes and a duplex with commercial space. The existing site is an auto body shop.",
  };
  assert.equal(hasUnsupportedRetailSpaceClaim({ headline: "Townhomes and a duplex with shop space proposed" }, meeting), true);
  assert.equal(hasUnsupportedRetailSpaceClaim({ summary: "The duplex includes retail space." }, meeting), true);
  assert.equal(hasUnsupportedRetailSpaceClaim({ headline: "Townhomes and a duplex with commercial space proposed" }, meeting), false);
  assert.equal(hasUnsupportedRetailSpaceClaim({ headline: "Townhomes and a duplex with retail space proposed" }, {
    ...meeting,
    fullAgendaText: meeting.fullAgendaText + " The application specifies ground-floor retail use.",
  }), false);
});

test("old agenda headlines cannot omit is to imply a still-pending hearing", () => {
  const meeting = { city: "Sunnyvale", source: "ingest", excerpt: "Presentation on recent changes to SB 9." };
  for (const state of ["slated", "scheduled", "set", "expected"]) {
    const item = { date: "2026-11-04", headline: `Heritage commission ${state} to hear SB 9 changes on lot splits`,
      summary: "The November 4 agenda listed a presentation on SB 9." };
    assert.equal(hasPastAgendaFutureFraming(item, meeting, "2026-11-12"), true);
    assert.equal(hasPastAgendaFutureFraming(item, meeting, item.date), false);
    assert.equal(hasPastAgendaFutureFraming(item, { ...meeting, source: "youtube-transcript" }, "2026-11-12"), false);
    assert.equal(hasPastAgendaFutureFraming({ ...item, headline: `The November 4 agenda listed: ${item.headline}` }, meeting, "2026-11-12"), false);
  }
});

test("Campbell planning captions recover their own exact dated agenda, separately from Council", async () => {
  const config = { escribe: { host: "pub-campbell.escribemeetings.com" },
    planningAgenda: { baseUrl: "https://www.campbellca.gov", calendarId: "Planning-Commission-6" } };
  const meeting = { id: 7349, city: "Campbell", date: "2026-10-27", meetingType: "Planning Commission",
    source: "ingest", excerpt: "PLN 202683, sometime in November possibly" };
  const agenda = { id: "official-planning", date: meeting.date, source: "civicengage-direct",
    sourceUrl: "https://www.campbellca.gov/AgendaCenter/ViewFile/Agenda/_10272026-3293",
    fullAgendaText: "Replacement Housing and Demolition Control Ordinance (PLN-2026-83). Tentative City Council Date: December 1, 2026." };
  let calls = 0;
  const fetchPlanningAgenda = async (options) => {
    calls++; assert.equal(options.today, meeting.date);
    assert.equal(options.calendarId, "Planning-Commission-6"); return agenda;
  };
  const recovered = await recoverAroundTownMeetingAgendas(config, [meeting, { ...meeting, id: 7350 }], {
    fetchPlanningAgenda, fetchEscribe: async () => { throw new Error("Planning must not borrow Council's source"); },
  });
  assert.equal(calls, 1);
  assert.equal(recovered.length, 1);
  assert.equal(recovered[0].meetingType, "Planning Commission");
  assert.match(recovered[0].fullAgendaText, /December 1, 2026/);
  const sources = await resolveAroundTownMeetingSources(config, recovered, { fallbackBody: "City hearing" });
  assert.equal(sources.get(agenda.id).body, "Planning Commission");
  assert.equal(sources.get(agenda.id).sourceUrl, agenda.sourceUrl);
  for (const fetchPlanningAgenda of [async () => null, async () => { throw new Error("unavailable"); },
    async () => ({ ...agenda, date: "2026-10-13" })]) {
    assert.deepEqual(await recoverAroundTownMeetingAgendas(config, [meeting], { fetchPlanningAgenda }), []);
  }
});

test("Campbell planning votes cite the recorded hearing and identify the Whole Body section", async () => {
  const config = { stoaCity: "Campbell", agendaUrl: "https://pub-campbell.escribemeetings.com/",
    planningAgenda: { baseUrl: "https://www.campbellca.gov", calendarId: "Planning-Commission-6" } };
  const sourceUrl = "https://www.youtube.com/watch?v=2VDZJkRYBhs";
  const meeting = { city: "Campbell", meetingType: "Planning Commission", source: "ingest", id: 7500,
    date: "2026-12-08", fullAgendaText: "YouTube auto-captions: " + sourceUrl + "\n\n" +
      "I'm the chair of the Campbell Planning Commission. Welcome to tonight's meeting on December 8th. " +
      "The whole body expansion at Whole Foods." };
  const resolve = async (record) => (await resolveAroundTownMeetingSources(config, [record],
    { fallbackBody: "City hearing" })).get(String(record.id));
  assert.deepEqual(await resolve(meeting), { body: "Planning Commission", date: meeting.date, sourceUrl });
  assert.deepEqual(await resolve({ ...meeting, sourceUrl }), await resolve(meeting));
  assert.equal(await resolve({ ...meeting, sourceUrl: config.agendaUrl }), undefined);
  for (const mismatch of [{ date: "2026-12-01" }, { id: 7501 },
    { fullAgendaText: meeting.fullAgendaText.replace("Campbell Planning Commission", "City Council") },
    { fullAgendaText: meeting.fullAgendaText.replace("youtube.com", "youtube.com.example.org") }]) {
    assert.notEqual((await resolve({ ...meeting, ...mismatch }))?.sourceUrl, sourceUrl);
  }
  const item = { cityId: "campbell", date: meeting.date, sourceRecordId: "7500", sourceUrl,
    meetingBody: "Planning Commission", headline: "Whole Foods remodel",
    summary: "The change allows merging the Whole Foods and grocery areas and lifting the 12-seat indoor seating cap." };
  const reviewed = polishAroundTownItem(item);
  assert.match(reviewed.summary, /Whole Body/);
  assert.match(reviewed.summary, /12-seat/);
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
});

test("Campbell council reorganization cites the recording and keeps the official spellings", async () => {
  const config = { stoaCity: "Campbell", agendaUrl: "https://pub-campbell.escribemeetings.com/",
    escribe: { host: "pub-campbell.escribemeetings.com" } };
  const sourceUrl = "https://www.youtube.com/watch?v=j6B4xqjgRCI";
  const meeting = { city: "Campbell", meetingType: "City Council", source: "ingest", id: 7561,
    date: "2026-12-15", fullAgendaText: "YouTube auto-captions: " + sourceUrl + "\n\n" +
      "The regular meeting of the Campbell City Council for December 15th, 2026." };
  const sources = await resolveAroundTownMeetingSources(config, [meeting]);
  assert.deepEqual(sources.get("7561"), { body: "City Council", date: meeting.date, sourceUrl });

  const conflicting = await resolveAroundTownMeetingSources(config, [{ ...meeting,
    fullAgendaText: meeting.fullAgendaText.replace("December 15th", "December 1st") }]);
  assert.equal(conflicting.has("7561"), false);

  const item = { cityId: "campbell", date: meeting.date, sourceRecordId: "7561", sourceUrl,
    meetingBody: "City Council", headline: "Campbell council elects Terry Heinz mayor",
    summary: "Darius Sorabji took office. Heinds said he will hold office hours." };
  const reviewed = polishAroundTownItem(item);
  assert.equal(reviewed.headline, "Campbell council elects Terry Hines mayor");
  assert.equal(reviewed.summary, "Daraius Sorabji took office. Hines said he will hold office hours.");
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
  const otherItem = { ...item, sourceRecordId: "another-record" };
  assert.deepEqual(polishAroundTownItem(otherItem), otherItem);
});

test("Campbell planning headlines keep vote totals, conditions and the commission's role", () => {
  const meeting = { cityId: "campbell", date: "2026-12-08", meetingBody: "Planning Commission",
    sourceRecordId: "7500", sourceUrl: "https://www.youtube.com/watch?v=2VDZJkRYBhs" };
  for (const [headline, expected] of [
    ["Planning Commission 6-1 approves Whole Foods remodel, lifts indoor seating cap",
      "Planning Commission approves Whole Foods remodel 6-1, lifts indoor seating cap"],
    ["Residents say White Oaks Road neighbors were misled on covenant signatures",
      "Residents say they were misled about White Oaks Road building plans"],
    ["Commission backs 10-unit ministerial threshold, rejects affordable housing rule changes",
      "Commission backs 10-unit limit for ministerial housing approval, rejects affordability rule changes"],
    ["Planning Commission OKs Whole Foods remodel, 6-1, with holiday trailer permit condition",
      "Commission approves Whole Foods remodel 6-1, requires permits for holiday storage trailers"],
    ["Commission backs sending business permit streamlining package to City Council",
      "Commission backs sending City Council a plan to simplify business permits"],
    ["Planning Commission backs 10-unit limit for ministerial housing approval, keeps affordable requirements",
      "Planning Commission backs 10-unit limit for ministerial housing approval, keeps affordability rules"],
  ]) {
    const original = { ...meeting, headline, summary: "The commission voted on December 8." };
    const reviewed = { ...original, headline: expected };
    assert.deepEqual(polishAroundTownItem(original), reviewed);
    assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
    const other = { ...original, sourceRecordId: "7501" };
    assert.deepEqual(polishAroundTownItem(other), other);
  }
});

test("Campbell separates the two housing roll calls and reports what neighbors were asked to sign", () => {
  const meeting = { cityId: "campbell", date: "2026-12-08", meetingBody: "Planning Commission",
    sourceRecordId: "7500", sourceUrl: "https://www.youtube.com/watch?v=2VDZJkRYBhs" };
  const housing = { ...meeting, headline: "Commission discusses housing",
    summary: "On December 8, commissioners voted 6-1 to recommend that housing projects of 10 units or fewer be approved ministerially. They then voted 6-1 to keep inclusionary housing requirements as staff proposed, rejecting a subcommittee plan to cut the rate for denser projects from 15% to 10%." };
  const neighbors = { ...meeting, headline: "White Oaks Road neighbors say signatures were obtained for 1995 White Oaks demolition",
    summary: "During oral requests on December 8, five speakers said they signed to end the 1954 one-story covenant after being told of a two-story family remodel, but an application for six three-story townhomes had already been filed. Staff said the applications are ministerial and cannot come before the commission." };
  const refreshedNeighbors = { ...meeting, headline: "White Oaks Manor neighbors say signatures were misused for six-townhome plan at 1995 White Oaks Road",
    summary: "At the December 8 meeting, residents alleged they signed away a 1954 one-story covenant believing it was for a family remodel, not six three-story townhomes. Staff said the applications are ministerial and cannot come before the commission or be appealed." };
  const market = { ...meeting, headline: "Whole Foods remodel",
    summary: "The vote lifted the 12-seat indoor limit and the whole-body/grocery separation." };
  assert.equal(polishAroundTownItem(housing).summary,
    "On December 8, commissioners voted 5-2 to recommend that housing projects of 10 units or fewer be approved ministerially. "
    + "They then voted 6-1 to back staff's proposal to keep the 15% affordable housing requirement for denser projects and let developers meet part of it by paying a fee. The subcommittee had proposed lowering the rate to 10%.");
  const reviewed = polishAroundTownItem(neighbors);
  assert.match(reviewed.headline, /lift one-story restriction at 1995 White Oaks Road/);
  assert.match(reviewed.summary, /asked to lift a 1954 one-story restriction.*preliminary application for six three-story townhomes.*Staff said/);
  const refreshed = polishAroundTownItem(refreshedNeighbors);
  assert.equal(refreshed.headline, reviewed.headline);
  assert.match(refreshed.summary, /asked to lift a 1954 one-story restriction.*no hearing or appeal before the Planning Commission or City Council/);
  assert.match(polishAroundTownItem(market).summary, /12-seat indoor limit.*Whole Body and grocery sections/);
  for (const item of [housing, neighbors, refreshedNeighbors, market]) {
    const fixed = polishAroundTownItem(item);
    assert.deepEqual(polishAroundTownItem(fixed), fixed);
    const other = { ...item, sourceRecordId: "7501" };
    assert.deepEqual(polishAroundTownItem(other), other);
  }
});

test("Palo Alto electric bond headline keeps the proposed borrowing ceiling", () => {
  const item = { cityId: "palo-alto", date: "2026-12-07", meetingBody: "City Council",
    sourceRecordId: "56", sourceUrl: "https://cities-index.com/palo_alto/2026-12-07-city-council/agenda.html",
    headline: "Palo Alto agenda lists $77 million electric bond for grid upgrades",
    summary: "The resolution would authorize electric revenue bonds up to $77,000,000." };
  const fixed = polishAroundTownItem(item);
  assert.match(fixed.headline, /up to \$77 million in electric revenue bonds/);
  assert.deepEqual(polishAroundTownItem(fixed), fixed);
  for (const other of [{ ...item, sourceRecordId: "57" }, { ...item, summary: "The amount changed." }]) {
    assert.deepEqual(polishAroundTownItem(other), other);
  }
});

test("Campbell separates the permit address from the conditions and retains the current vote and limit", () => {
  const item = { cityId: "campbell", date: "2026-12-08", meetingBody: "Planning Commission",
    sourceRecordId: "7500", sourceUrl: "https://www.youtube.com/watch?v=2VDZJkRYBhs", headline: "Whole Foods remodel",
    summary: "On December 8 the Planning Commission voted 6-1 to modify the Whole Foods conditional use permit at 1690 S. Bascom Avenue It lifts the 14-seat indoor cap and the Whole Body/grocery separation rule, and requires a temporary use permit for the seasonal holiday storage trailers." };
  const reviewed = polishAroundTownItem(item);
  assert.match(reviewed.summary, /^On December 8, .* voted 6-1 .*1690 S\. Bascom Avenue\. The change lifts the 14-seat indoor limit/);
  assert.match(reviewed.summary, /Whole Body and grocery sections, and requires a temporary use permit for holiday storage trailers\./);
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
  const expanded = { ...item, summary: item.summary.replace("Avenue It", "Avenue. It") };
  assert.deepEqual(polishAroundTownItem(expanded), reviewed);
  const wrongAddress = { ...item, summary: item.summary.replace("1690", "1960") };
  assert.deepEqual(polishAroundTownItem(wrongAddress), reviewed);
  const other = { ...item, sourceRecordId: "7501" };
  assert.deepEqual(polishAroundTownItem(other), other);
});

test("San José office and retail permit edits retain the permit valuations and later notes", () => {
  for (const [summary, match] of [
    ["A tenant improvement permit was issued for POP MART TI #1584 at 925 Blossom Hill Road, an interior build-out of an existing retail building, with a permit valuation of $689,100.",
      /POP MART TI #1584 covers an interior build-out at 925 Blossom Hill Road\..*existing retail building at \$689,100\. A new note\.$/],
    ["A tenant improvement permit was issued for PNC Bank at 3155 Olsen Drive, an office use, with a permit valuation of $1,910,000. The work is an interior build-out of an existing building rather than a new structure.",
      /PNC Bank's office build-out inside an existing building at 3155 Olsen Drive\..*\$1,910,000/],
  ]) {
    const item = { cityId: "san-jose", source: "permit", headline: "Tenant improvement", summary: summary + " A new note." };
    const reviewed = polishAroundTownItem(item);
    assert.match(reviewed.summary, match);
    assert.ok(reviewed.summary.endsWith(" A new note."));
    assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
    const other = { ...item, source: "council" };
    assert.deepEqual(polishAroundTownItem(other), other);
  }
});

test("San José garage conversions keep the four streets and code cases without the partial ADU total", () => {
  const permit = { cityId: "san-jose", source: "permit", headline: "The feed lists 9 ADU permits, many for garage conversions",
    summary: "Of the 9 ADU permits in the feed, four are garage conversions: Markham Av, Marchant Dr, Harmony Ln and Flickinger Av. " +
      "Two are tagged as code cases (Marchant Dr and Flickinger Av), the latter described as legalizing an existing attached garage conversion." };
  const reviewed = polishAroundTownItem(permit);
  assert.equal(reviewed.headline, "Four San José ADU permits cover garage conversions");
  assert.doesNotMatch(reviewed.summary, /\b(9|nine)\b/);
  const edited = { ...reviewed, headline: "Four of nine ADU permits cover garage conversions",
    summary: reviewed.summary.replace("Four permits for accessory dwelling units cover", "The records list 9 permits for accessory dwelling units, including four for") };
  assert.deepEqual(polishAroundTownItem(edited), reviewed);
  const beforeBackfill = { ...reviewed, summary: reviewed.summary.replace("Four permits for accessory dwelling units cover",
    "San José's Dec. 8–15 records list 10 permits for accessory dwelling units. Four cover") };
  assert.deepEqual(polishAroundTownItem(beforeBackfill), reviewed);
  assert.match(reviewed.summary, /Markham Avenue, Marchant Drive, Harmony Lane, and Flickinger Avenue/);
  assert.match(reviewed.summary, /Marchant Drive and Flickinger Avenue permits are flagged as code cases\. The Flickinger Avenue permit/);
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
  const changed = { ...permit, summary: permit.summary.replace("four", "three") };
  assert.equal(polishAroundTownItem(changed).headline, changed.headline);
  const rebuild = { ...permit, headline: "Dry Creek Road permit", summary: "A new single-family home, described as a rebuild on a lot split into Parcel A, received a building permit at 1724 Dry Creek Road, with a permit valuation of $889,300." };
  assert.match(polishAroundTownItem(rebuild).summary, /1724 Dry Creek Road.*Parcel A of a subdivided lot\. The permit lists a valuation of \$889,300\./);
});

test("San José home permits retain valuations, parcel labels and additional conditions", () => {
  const permit = { cityId: "san-jose", source: "permit" };
  const court = { ...permit, headline: "Permit issued for new single-family residence on Francisco Palou Ct",
    summary: "A building permit was issued for a new single-family residence at 2235 Francisco Palou Court, with a permit valuation of $431,381.50." };
  const road = { ...permit, headline: "Permit issued for rebuilt single-family home on split lot, Dry Creek Rd",
    summary: 'A building permit was issued for a new single-family house described as a "Parcel A Rebuild On a Subdivided Lot Split" at 1724 Dry Creek Road, with a permit valuation of $888,046. The description points to a lot that has been divided, with this permit covering one of the resulting parcels. A separate permit covers the garage.' };
  const home = polishAroundTownItem(court);
  assert.match(home.headline, /Francisco Palou Court$/);
  assert.match(home.summary, /2235 Francisco Palou Court values the work at \$431,381\.50\.$/);
  const rebuild = polishAroundTownItem(road);
  assert.match(rebuild.headline, /Dry Creek Road.*subdivided lot/);
  assert.match(rebuild.summary, /Parcel A of a subdivided lot at 1724 Dry Creek Road\. The permit values the work at \$888,046\. A separate permit covers the garage\.$/);
  const otherParcel = { ...road, summary: road.summary.replace("Parcel A", "Parcel B") };
  assert.equal(polishAroundTownItem(otherParcel).summary, otherParcel.summary);
  for (const result of [home, rebuild]) assert.deepEqual(polishAroundTownItem(result), result);
});

test("December planning and agenda edits carry forward current votes, limits and proposals", () => {
  const planning = { cityId: "campbell", date: "2026-12-08", meetingBody: "Planning Commission",
    sourceRecordId: "7500", sourceUrl: "https://www.youtube.com/watch?v=2VDZJkRYBhs" };
  const council = { cityId: "palo-alto", date: "2026-12-07", meetingBody: "City Council",
    sourceRecordId: "56", sourceUrl: "https://cities-index.com/palo_alto/2026-12-07-city-council/agenda.html" };
  const cases = [
    [planning, "Planning Commission OKs Whole Foods remodel, adds permit for storage trailers",
      "On December 8, the Planning Commission voted 7-0 to modify the Whole Foods conditional use permit at 1690 S. Bascom Avenue, lifting the 14-seat indoor limit and the whole-body/grocery separation. A condition now requires temporary use permits for outdoor storage trailers.",
      /requires permits for storage trailers/, /7-0.*Whole Foods' conditional use permit.*Avenue\. The change lifts the 14-seat indoor limit.*Whole Body and grocery sections\. A condition now requires/],
    [planning, "Planning Commission backs 10-unit ministerial cutoff and keeps affordable housing rules",
      "Commissioners voted 5-2 on housing and 6-1 on the 15% requirement. They also forwarded a business permit streamlining report to council.",
      /10-unit limit for ministerial housing approval/, /5-2.*6-1.*15%.*sent the council a report on streamlining business permits/],
    [council, "Palo Alto agenda lists up to $78 million in electric bonds for grid upgrades",
      "The agenda listed a resolution authorizing tax-exempt electric revenue bonds up to $78,000,000 to finance grid upgrades.",
      /agenda listed up to \$78 million in electric revenue bonds for grid upgrades/, /authorizing up to \$78,000,000 in tax-exempt electric revenue bonds to finance grid upgrades/],
    [council, "531 Stanford: map to split one parcel into 18 lots", "The agenda listed a public hearing on a tentative map.",
      /Dec\. 7 agenda listed a proposed 18-lot subdivision at 531 Stanford/, /public hearing on a tentative map/],
  ];
  for (const [meeting, headline, summary, title, text] of cases) {
    const item = { ...meeting, headline, summary };
    const edited = polishAroundTownItem(item);
    assert.match(edited.headline, title);
    assert.match(edited.summary, text);
    assert.deepEqual(polishAroundTownItem(edited), edited);
    const anotherMeeting = { ...item, sourceRecordId: "123" };
    assert.deepEqual(polishAroundTownItem(anotherMeeting), anotherMeeting);
  }
});

test("street expansion retains the sentence break after a street suffix", async () => {
  const { expandStreetAbbreviations } = await import("../generate-around-town.mjs");
  assert.equal(expandStreetAbbreviations("at 1690 S. Bascom Ave. It lifts the cap."),
    "at 1690 S. Bascom Avenue. It lifts the cap.");
  assert.equal(expandStreetAbbreviations("at 1690 S. Bascom Ave. in Campbell"),
    "at 1690 S. Bascom Avenue in Campbell");
});

test("the Blossom Hill permit does not establish whether the tenant is new", async () => {
  const { finishAroundTown } = await import("../generate-around-town.mjs");
  const fact = "A tenant improvement permit was issued for POP MART TI #1583 at 925 Blossom Hill Road.";
  const review = summary => finishAroundTown([], [], [{ cityId: "san-jose", date: "2026-12-14",
    headline: "POP MART retail space permitted", source: "permit", summary }]).items[0].summary;
  assert.equal(review(fact + " It points to a new retail tenant for the Blossom Hill corridor."), fact);
  assert.equal(review(fact + " The valuation is $688,325."), fact + " The valuation is $688,325.");
});

test("a permit description cannot establish how common a lot split is", async () => {
  const { finishAroundTown } = await import("../generate-around-town.mjs");
  const permit = { cityId: "san-jose", cityName: "San José", headline: "Dry Creek Road home", source: "permit", date: "2026-12-10" };
  const fact = "The permit for a rebuild on a subdivided lot lists a valuation of $888,046.";
  const review = summary => finishAroundTown([], [], [{ ...permit, summary }]).items[0].summary;
  assert.equal(review(fact + " The description points to a subdivided lot, which is less common than a routine new house."), fact);
  const accurate = fact + " The description identifies Parcel A.";
  assert.equal(review(accurate), accurate);
});

test("a named city cannot turn an old agenda into present business", () => {
  const meeting = { city: "Palo Alto", date: "2026-10-20", excerpt: "Recommendation on electric bonds up to $100 million" };
  const item = { date: meeting.date, headline: "Palo Alto weighs up to $100M in electric bonds for grid upgrades" };
  assert.equal(hasPastAgendaFutureFraming(item, meeting, "2026-11-01"), true);
  assert.equal(hasPastAgendaFutureFraming({ ...item, headline: "October 20 agenda listed a recommendation on $100M in electric bonds" }, meeting, "2026-11-01"), false);
  assert.equal(hasPastAgendaFutureFraming(item, meeting, meeting.date), false);
});

test("a named city study claim needs evidence beyond its study-session agenda", () => {
  const meeting = { city: "Sunnyvale", date: "2026-10-26", fullAgendaText: "Planning Commission study session: proposed three condominiums at 536 Hawthorn Avenue." };
  const item = { date: meeting.date, headline: "Sunnyvale studied plan to replace Hawthorn Avenue duplex with three condos" };
  assert.equal(hasUnsupportedMeetingAction(item, meeting), true);
  assert.equal(hasUnsupportedMeetingAction({ ...item, headline: "October 26 agenda listed three-condo plan on Hawthorn Avenue" }, meeting), false);
  assert.equal(hasUnsupportedMeetingAction(item, { ...meeting, fullAgendaText: "Sunnyvale studied the three-condo plan." }), false);
  assert.equal(hasUnsupportedMeetingAction(item, { ...meeting, source: "youtube-transcript" }), false);
});

test("past agendas cannot advertise compliance reviews or extension requests as current", () => {
  const meeting = { city: "Campbell", fullAgendaText: "Agenda listed a permit compliance review and a request to extend deadlines." };
  for (const headline of [
    "Campbell Home Depot up for permit compliance review",
    "Pruneyard asks to extend office tower deadlines to 2031",
  ]) {
    const item = { date: "2026-10-27", headline };
    assert.equal(hasPastAgendaFutureFraming(item, meeting, "2026-11-03"), true, headline);
    assert.equal(hasPastAgendaFutureFraming(item, meeting, item.date), false, headline);
    assert.equal(hasPastAgendaFutureFraming(item, { ...meeting, source: "youtube-transcript" }, "2026-11-03"), false, headline);
    assert.equal(hasPastAgendaFutureFraming({ ...item, headline: `The October 27 agenda listed ${headline}` }, meeting, "2026-11-03"), false, headline);
  }
});

test("Around Town replaces unattributed Council text before assigning provenance", async () => {
  const config = { escribe: { host: "pub-campbell.escribemeetings.com" } };
  const meeting = { id: 7324, city: "Campbell", date: "2026-10-20", meetingType: "City Council", source: "ingest", excerpt: "military trailer and VTA" };
  const agenda = { id: "official-agenda", date: meeting.date, meetingType: "City Council", source: "escribe-direct",
    sourceUrl: "https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=official-agenda",
    fullAgendaText: "Thermoplastic Melter Trailer. Pruneyard Master Use Permit extension." };
  const calls = [];
  const recovered = await recoverAroundTownMeetingAgendas(config, [meeting, { ...meeting, id: 7325 }], {
    fetchEscribe: async (options) => { calls.push(options); return agenda; },
  });
  assert.equal(calls.length, 1, "records on the same date share one archive lookup");
  assert.equal(calls[0].today, meeting.date);
  assert.deepEqual(recovered, [{ ...agenda, city: meeting.city }]);
  const sources = await resolveAroundTownMeetingSources(config, recovered);
  assert.equal(sources.has("7324"), false);
  assert.equal(sources.get("official-agenda").sourceUrl, agenda.sourceUrl);
});

test("Around Town withholds failed or mismatched recovery without relabeling other bodies", async () => {
  const config = { escribe: { host: "pub-campbell.escribemeetings.com" } };
  const meeting = { id: 7324, date: "2026-10-20", meetingType: "City Council", source: "ingest" };
  for (const fetchEscribe of [async () => null, async () => { throw new Error("HTTP 503"); },
    async () => ({ date: "2026-10-06", sourceUrl: "https://example.gov/agenda", fullAgendaText: "Other meeting" })]) {
    assert.deepEqual(await recoverAroundTownMeetingAgendas(config, [meeting], { fetchEscribe }), []);
  }
  const planning = { ...meeting, meetingType: "Planning Commission" };
  assert.deepEqual(await recoverAroundTownMeetingAgendas(config, [planning], {
    fetchEscribe: async () => { throw new Error("must not look up Council for a Commission"); },
  }), [planning]);
});

test("a regular-meeting cancellation cannot hide a separate joint special meeting", () => {
  const meeting = {
    fullAgendaText: "Review October 13, 2026 Final Agenda. - Cancelled. Joint City of San José and Santa Clara Valley Water District Special\nMeeting.",
  };
  assert.equal(hasUnscopedMeetingCancellation({ summary: "The October 13, 2026 meeting was cancelled." }, meeting), true);
  assert.equal(hasUnscopedMeetingCancellation({ keyTopics: ["October 13 meeting canceled"] }, meeting), true);
  assert.equal(hasUnscopedMeetingCancellation({ summary: "The regular October 13 City Council meeting was canceled; a separate joint special meeting remains scheduled." }, meeting), false);
  assert.equal(hasUnscopedMeetingCancellation({ summary: "The October 13 meeting was canceled." }, { excerpt: "October 13 meeting canceled." }), false);
  assert.equal(hasUnscopedMeetingCancellation({ summary: "The agenda listed a joint special meeting." }, meeting), false);
});

test("old agendas cannot describe their hearing or appointment as upcoming", () => {
  const meeting = { date: "2026-09-30", excerpt: "Proposed use permit" };
  for (const text of [
    "The Zoning Administrator is scheduled to consider a use permit.",
    "Council to discuss appointing new City Attorney",
    "Council weighs legal action against fire truck makers",
    "Los Gatos council hears appeals over expanded hours on Farley Road",
    "Los Gatos council to certify election and pick new mayor",
  ]) {
    assert.equal(hasPastAgendaFutureFraming({ date: "2026-09-30", headline: text }, meeting, "2026-10-04"), true);
  }
  assert.equal(hasPastAgendaFutureFraming({
    date: "2026-09-30", summary: "The September 30 agenda listed a use permit for Chabad of Sunnyvale.",
  }, meeting, "2026-10-04"), false);
  const future = { date: "2026-10-06", headline: "Council will consider a use permit" };
  assert.equal(hasPastAgendaFutureFraming(future, meeting, "2026-10-04"), false);
  assert.equal(hasPastAgendaFutureFraming(future, meeting, "2026-10-06"), false);
  assert.equal(hasPastAgendaFutureFraming({ ...future, date: "2026-09-30" }, { source: "youtube-transcript" }, "2026-10-04"), false);
});

const config = {
  primegov: "cityofpaloalto.primegov.com",
  agendaUrl: "https://www.paloalto.gov/City-Hall/City-Council/Council-Agendas-Minutes",
};
const councilUrl = "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=21568";
const parksUrl = "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=21587";
const meetings = [
  { id: 7196, date: "2026-09-22", title: "CONFERENCE WITH REAL PROPERTY NEGOTIATORS", excerpt: "Cubberley Site" },
  { id: 7197, date: "2026-09-22", title: "Council Liaison Report", excerpt: "Playground Synthetic Turf Use Guidelines" },
];

test("same-day Council and Parks records retain separate body and agenda provenance", async () => {
  const sources = await resolveAroundTownMeetingSources(config, meetings, {
    verifyPrimeGov: async (_host, _date, text) => text.includes("Cubberley")
      ? { body: null, councilMet: true, sourceUrl: councilUrl }
      : { body: "Parks and Recreation Commission", sourceUrl: parksUrl },
  });
  assert.deepEqual(aroundTownSourceForItem({ sourceRecordId: "7196", date: "2026-09-22" }, sources), {
    body: "City Council", sourceUrl: councilUrl, date: "2026-09-22",
  });
  assert.equal(aroundTownSourceForItem({ sourceRecordId: 7197, date: "2026-09-22" }, sources).sourceUrl, parksUrl);
  assert.equal(sources.get("7197").body, "Parks and Recreation Commission");
  assert.equal(aroundTownSourceForItem({ date: "2026-09-22" }, sources), null);
  assert.equal(aroundTownSourceForItem({ sourceRecordId: 9999, date: "2026-09-22" }, sources), null);
  assert.equal(aroundTownSourceForItem({ sourceRecordId: 7196, date: "2026-09-23" }, sources), null);
});

test("failed and ambiguous verification cannot publish an unchecked Council record", async () => {
  for (const answer of [null, { body: null, councilMet: false }]) {
    const sources = await resolveAroundTownMeetingSources(config, meetings, { verifyPrimeGov: async () => answer });
    assert.equal(sources.size, 0);
  }
  const sources = await resolveAroundTownMeetingSources(config, meetings, {
    verifyPrimeGov: async () => { throw new Error("upstream unavailable"); },
  });
  assert.equal(sources.size, 0);
});

test("a planning ingest label cannot override a verified Zoning Administrator hearing", async () => {
  const sourceUrl = "https://sunnyvaleca.legistar.com/MeetingDetail.aspx?LEGID=4568";
  const sources = await resolveAroundTownMeetingSources({ legistarApi: "sunnyvaleca" }, [{
    id: 26, date: "2026-09-30", meetingType: "Planning Commission",
    title: "Use permit at 645 W. Fremont Avenue", excerpt: "Chabad of Sunnyvale, PLNG-2026-0312",
  }], {
    fallbackBody: "City hearing",
    verifyLegistar: async (client, date, text) => {
      assert.equal(client, "sunnyvaleca");
      assert.equal(date, "2026-09-30");
      assert.match(text, /PLNG-2026-0312/);
      return { body: "Zoning Administrator Hearing", sourceUrl };
    },
  });
  assert.deepEqual(aroundTownSourceForItem({ sourceRecordId: 26, date: "2026-09-30" }, sources), {
    body: "Zoning Administrator Hearing", sourceUrl, date: "2026-09-30",
  });
  const fallback = await resolveAroundTownMeetingSources({ agendaUrl: "https://example.gov/agendas" }, [meetings[0]], {
    fallbackBody: "City hearing",
  });
  assert.equal(fallback.get("7196").body, "City hearing");
});

test("cities without a verifier still bind highlights to supplied records", async () => {
  const sources = await resolveAroundTownMeetingSources({ agendaUrl: "https://example.gov/agendas" }, meetings);
  assert.equal(sources.size, 2);
  assert.equal(aroundTownSourceForItem({ sourceRecordId: 7196, date: "2026-09-22" }, sources).sourceUrl, "https://example.gov/agendas");
  assert.equal(aroundTownSourceForItem({ sourceRecordId: "", date: "2026-09-22" }, sources), null);
});

test("a closed-session agenda cannot establish that no outcome was disclosed", () => {
  const meeting = {
    title: "5:00 P.M.-CLOSED SESSION",
    excerpt: "Conference with Legal Counsel (1 potential case): Pierce Manufacturing, Oshkosh Corporation.",
    fullAgendaText: "CLOSED SESSION REPORT. Public Employee Appointment: City Attorney.",
  };
  assert.equal(hasUnsupportedNonDisclosureClaim({
    summary: "No outcome or further detail was disclosed in the open session.",
  }, meeting), true);
  assert.equal(hasUnsupportedNonDisclosureClaim({ summary: "There was no reportable action." }, meeting), true);
  assert.equal(hasUnsupportedNonDisclosureClaim({ summary: "The outcome was not reported." }, meeting), true);
  assert.equal(hasUnsupportedNonDisclosureClaim({
    summary: "The September 22 agenda listed a potential case involving fire truck manufacturers.",
  }, meeting), false);
});

test("an explicit source report can support a non-disclosure claim", () => {
  assert.equal(hasUnsupportedNonDisclosureClaim({ summary: "There was no reportable action." }, {
    source: "youtube-transcript",
    excerpt: "The city attorney reported no reportable action from the closed session.",
  }), false);
});

test("a dated agenda does not establish a completed council discussion or hearing", () => {
  const agenda = {
    title: "Conference with Legal Counsel",
    excerpt: "Public Employee Appointment: City Attorney. Public Hearing: 408 residential units at 451-475 El Camino Real.",
  };
  for (const summary of [
    "The council met in closed session to discuss a potential legal matter.",
    "The City Council held a public hearing on the housing project.",
    "The council discussed appointing a new city attorney.",
    "The council also considered appointing a new city attorney.",
    "Public comments were also heard on the housing proposal.",
  ]) assert.equal(hasUnsupportedMeetingAction({ summary }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({
    summary: "The September 22 agenda listed a public hearing on the housing project.",
  }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction({ summary: "The council heard the housing proposal." }, {
    excerpt: "The council heard the housing proposal and continued the hearing.",
  }), false);
  assert.equal(hasUnsupportedMeetingAction({ summary: "The council approved the housing proposal." }, {
    excerpt: "The council heard the housing proposal and continued the hearing.",
  }), true);
  assert.equal(hasUnsupportedMeetingAction({ summary: "The council discussed the housing proposal." }, {
    source: "youtube-transcript", excerpt: "Recorded council discussion of the housing proposal.",
  }), false);
  assert.equal(hasUnsupportedMeetingAction({ summary: "Public comments were heard on the housing proposal." }, {
    excerpt: "Public comments were heard on the housing proposal and the hearing was continued.",
  }), false);
});

test("an applicant-interview agenda does not establish interviews took place", () => {
  const agenda = { fullAgendaText: "October 20, 2026 City Council agenda. Study Session: Environmental Planning Commission Applicant Interviews." };
  const summary = "The agenda shows council members were interviewing candidates for seats on that commission.";
  assert.equal(hasUnsupportedMeetingAction({ summary }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({ summary: "The council was reviewing the applicants." }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({ summary: "The October 20 agenda listed applicant interviews." }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction({ summary }, { fullAgendaText: summary }), false);
  assert.equal(hasUnsupportedMeetingAction({ summary }, { ...agenda, source: "youtube-transcript" }), false);
});

test("an agenda's subcommittee reports do not establish that commissioners reported", () => {
  const item = {
    headline: "Campbell commissioners report on two permit-streamlining subcommittees",
    summary: "The November 10 agenda listed reports from two subcommittees.",
  };
  const agenda = { fullAgendaText: "Planning Commission Subcommittee Reports" };
  assert.equal(hasUnsupportedMeetingAction(item, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({ ...item, headline: "Campbell agenda listed two permit-streamlining reports" }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction(item, { fullAgendaText: "Commissioners reported on two subcommittees." }), false);
});

test("a past study-session agenda cannot be advertised as newly set for interviews", () => {
  const item = { date: "2026-10-20", headline: "Council study session set for Environmental Planning Commission applicant interviews" };
  assert.equal(hasPastAgendaFutureFraming(item, {}, "2026-10-24"), true);
  assert.equal(hasPastAgendaFutureFraming(item, {}, "2026-10-20"), false);
  assert.equal(hasPastAgendaFutureFraming(item, {}, "2026-10-19"), false);
  assert.equal(hasPastAgendaFutureFraming(item, { source: "youtube-transcript" }, "2026-10-24"), false);
  assert.equal(hasPastAgendaFutureFraming({
    date: item.date, summary: "The October 20 agenda listed a study session set for applicant interviews.",
  }, {}, "2026-10-24"), false);
});

test("a study-session agenda cannot establish what the session covered", () => {
  const agenda = { fullAgendaText: "6 P.M. SPECIAL PLANNING COMMISSION MEETING (Study Session). Proposed Project: Peery Park Specific Plan Amendment." };
  const summary = "A special Planning Commission study session on October 12 covered a proposed amendment to the Peery Park Specific Plan.";
  assert.equal(hasUnsupportedMeetingAction({ summary }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({ summary: "The October 12 agenda listed a study session on the proposed amendment." }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction({ summary }, { fullAgendaText: summary }), false);
  assert.equal(hasUnsupportedMeetingAction({ summary }, { ...agenda, source: "youtube-transcript" }), false);
});

test("a planned scoping meeting does not establish that the meeting served that role", () => {
  const agenda = {
    fullAgendaText: "October 12, 2026 Planning Commission agenda. Proposed Project: Peery Park Specific Plan Amendment, and Scoping Meeting to receive public comments on a Supplemental EIR.",
  };
  const summary = "The meeting also served as a scoping session for public comment on a Supplemental EIR to the 2016 Peery Park plan's environmental report.";
  assert.equal(hasUnsupportedMeetingAction({ summary }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({ headline: "The meeting served as a scoping meeting" }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({
    summary: "The agenda also listed a scoping session for public comment on a Supplemental EIR.",
  }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction({ summary }, { fullAgendaText: summary }), false);
  assert.equal(hasUnsupportedMeetingAction({ summary }, {
    fullAgendaText: "The meeting served as a study session.",
  }), true);
  assert.equal(hasUnsupportedMeetingAction({ summary }, { ...agenda, source: "youtube-transcript" }), false);
});

test("proposed agenda actions cannot become a list of notable decisions", () => {
  const agenda = { fullAgendaText: "Hakone Gardens Koi Pond Renovation Project – Budget Amendment. Recommended Action: Adopt the Resolution amending the budget for $2,500,000." };
  const summary = "The agenda listed several notable decisions: a $2.5 million budget amendment and a new no-parking zone.";
  assert.equal(hasUnsupportedMeetingAction({ summary }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({ summary: "The agenda listed items for consideration: a proposed budget amendment and a no-parking zone." }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction({ summary: "The agenda listed a decision on the long-term law enforcement provider." }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction({ summary }, { fullAgendaText: summary }), false);
  assert.equal(hasUnsupportedMeetingAction({ summary }, { ...agenda, source: "youtube-transcript" }), false);
});

test("Around Town body verification receives the full agenda instead of a clipped preview", async () => {
  let observedText;
  await resolveAroundTownMeetingSources(config, [{
    ...meetings[0], excerpt: "Participation instructions", fullAgendaText: "Cubberley property negotiations",
  }], {
    verifyPrimeGov: async (_host, _date, text) => {
      observedText = text;
      return { body: null, councilMet: true, sourceUrl: councilUrl };
    },
  });
  assert.match(observedText, /Cubberley property negotiations/);
  assert.doesNotMatch(observedText, /Participation instructions/);
});

test("closed-session agenda language cannot become ongoing talks in a headline", () => {
  const agenda = { fullAgendaText: "Property: 10480 Finch Avenue. Under Negotiation: Price and terms of payment." };
  assert.equal(hasUnsupportedMeetingAction({ headline: "City in closed talks over Finch Avenue property" }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({ headline: "Finch Avenue property negotiations listed on October 6 council agenda" }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction({ headline: "City in closed talks over Finch Avenue property" }, {
    excerpt: "The city is in closed talks over Finch Avenue property.",
  }), false);
});

test("past commission and permit agendas do not establish current pending action", () => {
  for (const headline of [
    "Human Relations panel to weigh in on housing bond measure",
    "Chabad seeks permit for Sunnyvale worship space",
  ]) {
    const item = { date: "2026-09-29", headline };
    assert.equal(hasPastAgendaFutureFraming(item, {}, "2026-10-09"), true);
    assert.equal(hasPastAgendaFutureFraming(item, {}, "2026-09-29"), false);
    assert.equal(hasPastAgendaFutureFraming(item, { source: "youtube-transcript" }, "2026-10-09"), false);
  }
});

test("past agendas cannot become present-tense interview or pay headlines", () => {
  const agenda = {
    date: "2026-10-09",
    fullAgendaText: "CLOSED SESSION: Public Employee Appointment: City Attorney.",
  };
  for (const headline of [
    "Council holds closed-session interviews for new city attorney",
    "Council holds second day of city attorney interviews",
    "Council to address city attorney transition, manager's pay",
    "Council will address the city attorney transition",
    "Task force reviews the draft Station Area plan",
  ]) {
    const item = { date: "2026-10-09", headline };
    assert.equal(hasPastAgendaFutureFraming(item, agenda, "2026-10-18"), true, headline);
    assert.equal(hasPastAgendaFutureFraming(item, agenda, "2026-10-09"), false);
    assert.equal(hasPastAgendaFutureFraming(item, agenda, "2026-10-08"), false);
    assert.equal(hasPastAgendaFutureFraming(item, { ...agenda, source: "youtube-transcript" }, "2026-10-18"), false);
  }
  assert.equal(hasPastAgendaFutureFraming({
    date: "2026-10-09", headline: "October 9 agenda listed city attorney interviews",
  }, agenda, "2026-10-18"), false);
  const summary = "The October 9 agenda listed a closed session for City Council to interview candidates for the City Attorney position.";
  assert.equal(hasPastAgendaFutureFraming({ date: "2026-10-09", summary }, agenda, "2026-10-18"), false);
  assert.equal(hasPastAgendaFutureFraming({
    date: "2026-10-09", headline: "Council holds city attorney interviews", summary,
  }, agenda, "2026-10-18"), true, "a source-qualified summary cannot excuse a false headline");
  assert.equal(hasPastAgendaFutureFraming({
    date: "2026-10-09", summary: `${summary} The council holds the interviews.`,
  }, agenda, "2026-10-18"), true, "agenda context does not carry into another sentence");
});

test("a task-force agenda cannot establish that the task force reviewed a plan", () => {
  const agenda = {
    fullAgendaText: "Station Area Task Force. Public Hearing: Benton-Brokaw Multimodal Crossing Feasibility Study. Review of the Complete Draft Specific Plan.",
  };
  const headline = "Task force reviewed draft Station Area plan, crossing study";
  assert.equal(hasUnsupportedMeetingAction({ headline }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({
    headline: "October 15 task force agenda listed Station Area plan, crossing study",
  }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction({ headline }, {
    excerpt: "The task force reviewed the draft Station Area plan and the crossing study.",
  }), false);
  assert.equal(hasUnsupportedMeetingAction({ headline }, { ...agenda, source: "youtube-transcript" }), false);
});

test("an old planning agenda cannot advertise its planners' review as upcoming", () => {
  // https://sunnyvaleca.legistar.com/MeetingDetail.aspx?LEGID=4414&GID=270
  const agenda = { fullAgendaText: "October 26, 2026 Planning Commission agenda. Proposed Project: three townhome style condominiums at 536 Hawthorn Avenue." };
  const item = {
    date: "2026-10-26",
    headline: "Sunnyvale planners to review duplex-to-townhome swap at 536 Hawthorn",
    summary: "The Planning Commission's October 26 agenda listed a study session on the proposal.",
  };
  assert.equal(hasPastAgendaFutureFraming(item, agenda, "2026-10-28"), true);
  assert.equal(hasPastAgendaFutureFraming(item, agenda, "2026-10-26"), false);
  assert.equal(hasPastAgendaFutureFraming(item, agenda, "2026-10-25"), false);
  assert.equal(hasPastAgendaFutureFraming(item, { ...agenda, source: "youtube-transcript" }, "2026-10-28"), false);
  assert.equal(hasPastAgendaFutureFraming({
    ...item, headline: "October 26 agenda listed three-townhome proposal at 536 Hawthorn Avenue",
  }, agenda, "2026-10-28"), false);
});

test("an agenda-listed continuance does not establish a completed postponement", () => {
  // https://santaclara.legistar.com/MeetingDetail.aspx?LEGID=4815&GID=693
  const agenda = { fullAgendaText: "Continuance of the Architectural Review (PLN25-00536) for the Demolition of the Existing Structures and Construction of a Three-Story, 692,634 Square-Foot Office Building located at 2300 and 2350 Walsh Avenue to the November 18, 2026, Development Review Hearing" };
  const item = {
    headline: "692,634-square-foot Walsh Avenue office project pushed to November 18",
    summary: "The October 14 agenda listed a continuance to November 18, 2026, for architectural review.",
  };
  assert.equal(hasUnsupportedMeetingAction(item, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({ ...item, headline: "Walsh Avenue office review was postponed to November 18" }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({ ...item, headline: "Walsh Avenue hearing continued to November 18" }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({
    ...item, headline: "692,634-square-foot Walsh Avenue proposal: November 18 continuance listed on agenda",
  }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction({ summary: "The agenda listed a request for the hearing to be postponed to November 18." }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction({ summary: "The agenda listed a hearing continued to November 18." }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction(item, { excerpt: item.headline }), false);
  assert.equal(hasUnsupportedMeetingAction(item, { ...agenda, source: "youtube-transcript" }), false);
});

test("a parking ordinance continuance request does not establish a delayed rewrite", () => {
  // Sunnyvale Planning Commission, October 26, 2026: minutes and action
  // results were unavailable; the published agenda only requested a continuance.
  const agenda = {
    fullAgendaText: "REQUEST FOR CONTINUANCE TO NOVEMBER 9, 2026 Proposed Project: Forward a recommendation to the City Council on related items associated with residential off-street parking requirements. Introduce an ordinance to repeal and replace Chapter 19.46 Parking.",
  };
  const item = {
    headline: "Citywide residential parking rules rewrite delayed to November 9",
    summary: "The October 26 Planning Commission agenda carried a request to continue to November 9 a recommendation to the City Council on a proposed ordinance.",
  };
  assert.equal(hasUnsupportedMeetingAction(item, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({ ...item, headline: "Parking ordinance was deferred until November 9" }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({ ...item, headline: "Parking rules were delayed to November 9" }, agenda), true);
  assert.equal(hasUnsupportedMeetingAction({
    ...item, headline: "Citywide residential parking rules rewrite: continuance to November 9 requested",
  }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction({
    summary: "The agenda listed a request for the parking rewrite to be delayed until November 9.",
  }, agenda), false);
  assert.equal(hasUnsupportedMeetingAction(item, {
    fullAgendaText: "The citywide residential parking rules rewrite was delayed to November 9.",
  }), false);
  assert.equal(hasUnsupportedMeetingAction(item, { ...agenda, source: "youtube-transcript" }), false);
});

test("failing verification doesn't consume a place and the boundary includes both December 3 bodies", async () => {
  const { aroundTownMeetingCandidates } = await import("./around-town-meetings.mjs");
  const city = "Palo Alto";
  const records = [11, 10, 9, 8, 7, 6, 3, 3, 2].map((day, id) => ({
    id, city, date: `2026-12-${String(day).padStart(2, "0")}`,
    excerpt: "Public hearing on the new site plan for the community recreation center.", title: String(id),
  }));
  for (const input of [records, [...records].reverse()]) {
    const ordered = aroundTownMeetingCandidates(input, city, "2026-12-14");
    const calls = [];
    const verified = await resolveAroundTownMeetingSources(config, ordered, {
      verifyPrimeGov: async (_host, _date, text) => {
        calls.push(text[0]);
        return text[0] === "0" ? null : { body: "Board " + text[0], sourceUrl: "https://example.org/" + text[0] };
      },
    });
    assert.deepEqual([...verified.keys()], ["1", "2", "3", "4", "5", "6", "7"]);
    assert.equal(verified.get("7").body, "Board 7");
    assert.equal(calls.length, 8);
  }
});

test("December 14 refresh reaches the right board and the eleventh record without using placeholders", async () => {
  const { gatherMeetingItems, finishAroundTown } = await import("../generate-around-town.mjs");
  const city = "Palo Alto";
  const base = { city, meetingType: "City Council", source: "ingest", title: "Board business" };
  const stub = "Meeting agenda available. Search for specific items.";
  const unverified = [11, 10, 9, 8, 7, 3].map((day, i) => ({
    ...base, id: i === 5 ? 7501 : 60 - i, date: `2026-12-${String(day).padStart(2, "0")}`,
    excerpt: "Committee review of proposals for next year's work plan and calendar",
  }));
  const keys = { ...base, id: 55, date: "2026-12-03", excerpt:
    "3981 El Camino Real [26PLN-00310]: Keys School Campus Expansion, merging with 3945 El Camino Real. Architectural Review Board" };
  const park = { ...base, id: 7503, source: "cities-index", date: "2026-11-30", excerpt: stub,
    sourceUrl: "https://cities-index.com/palo_alto/2026-11-30-city-council/agenda.html",
    fullAgendaText: "Approval of purchase agreements for 3525 Park Boulevard for $2,200,000 and 3543 Park Boulevard for $2,498,000." };
  const records = [...unverified, keys, { ...base, id: 53, date: "2026-12-02", excerpt: stub },
    { ...base, id: 54, date: "2026-12-01", excerpt: stub }, { ...base, id: 52, date: park.date, excerpt: stub },
    park, { ...park, id: 500, date: "2026-11-29" }, { ...park, id: 501, date: "2026-12-15" }];
  const options = { cityIds: ["palo-alto"], today: "2026-12-14", calendar: {},
    request: async url => {
      const query = new URL(url).searchParams;
      assert.equal(query.get("after"), "2026-11-30");
      assert.equal(query.get("type"), "City Council");
      return Response.json({ total: records.length, records: records.slice(0, Number(query.get("limit"))) });
    } };
  let received;
  const items = await gatherMeetingItems("City+Council", { ...options, select: async (_city, rows) => {
    received = rows.map(r => r.id);
    return [
      { sourceRecordId: "55", date: keys.date, headline: "Keys School expansion", summary: "The agenda listed RM-40." },
      { sourceRecordId: "7503", date: park.date, headline: "Two purchase agreements", summary: "3525 Park Boulevard and 3543 Park Boulevard." },
      { sourceRecordId: "53", date: park.date, headline: "Wrong date", summary: "Old id" },
    ];
  } });
  assert.deepEqual(received, [55, 7503]);
  const result = finishAroundTown(items, [], []).items;
  assert.deepEqual(result.map(i => i.meetingBody), ["Architectural Review Board", "City Council"]);
  assert.match(result[0].sourceUrl, /=22117$/);
  assert.match(result[0].summary, /RM-30/);
  assert.match(result[1].sourceUrl, /=22165$/);
  assert.match(result[1].summary, /\$2,498,000/);
  assert.deepEqual(await gatherMeetingItems("City+Council", { ...options, select: async () => [] }), []);
});

test("archive links require a matching city, date, document and full text", async () => {
  const cfg = { stoaCity: "Los Gatos", councilBody: "Town Council", archivedCouncil: true };
  const record = { id: 12, city: cfg.stoaCity, date: "2026-12-08", meetingType: "City Council", source: "cities-index",
    sourceUrl: "https://cities-index.com/los_gatos/2026-12-08-city-council/agenda.html",
    fullAgendaText: "Certification of the November 3, 2026 election. Elect a Mayor and Vice Mayor." };
  const map = await resolveAroundTownMeetingSources(cfg, [record]);
  assert.equal(map.get("12").body, "Town Council");
  assert.match(map.get("12").sourceUrl, /MEET-Packet-2e9e7bfefb53479ba182a6df306eb0d3.pdf$/);
  for (const change of [{ city: "Palo Alto" }, { date: "2026-12-01" }, { sourceUrl: "https://example.org/" },
    { fullAgendaText: "" }, { meetingType: "Planning Commission" }, { source: "ingest" }]) {
    assert.equal((await resolveAroundTownMeetingSources(cfg, [{ ...record, ...change }])).size, 0);
  }
});

test("December Los Gatos and Palo Alto highlights retain their verified council agendas", async () => {
  const agendas = [
    {
      id: 13, city: "Los Gatos", date: "2026-12-15",
      sourceUrl: "https://cities-index.com/los_gatos/2026-12-15-city-council/agenda.html",
      fullAgendaText: "Kennedy Road Sidewalk and Class II Bike Lanes Project. Urban Lot Splits and Two-Unit Housing Developments.",
      body: "Town Council",
      officialUrl: "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Agenda-814039c2cbdd45139f06948b0723b843.pdf",
    },
    {
      id: 7569, city: "Palo Alto", date: "2026-12-14",
      sourceUrl: "https://cities-index.com/palo_alto/2026-12-14-city-council/agenda.html",
      fullAgendaText: "Near 670 Guinda Street and 754 Homer Avenue. Lease for the Community Center Café at Mitchell Park.",
      body: "City Council",
      officialUrl: "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=22333",
    },
  ];
  for (const { body, officialUrl, ...agenda } of agendas) {
    const config = { stoaCity: agenda.city, councilBody: body, archivedCouncil: true };
    const record = { ...agenda, meetingType: "City Council", source: "cities-index" };
    const verified = await resolveAroundTownMeetingSources(config, [record]);
    assert.deepEqual(verified.get(String(record.id)), { body, date: record.date, sourceUrl: officialUrl });

    const reassigned = { ...record, fullAgendaText: "Different agenda for this date." };
    const fallback = await resolveAroundTownMeetingSources(config, [reassigned]);
    assert.equal(fallback.get(String(record.id)).sourceUrl, agenda.sourceUrl);
  }
});

test("the digest's saved Legistar denial suppresses both highlights passes and a new 403 stops verification", async () => {
  const { gatherMeetingItems } = await import("../generate-around-town.mjs");
  const calendar = { generatedAt: "2026-12-15T04:11:10.660Z", sourceHealth: { sunnyvale: {
    detail: "Legistar Web API: HTTP 403 | Legistar calendar: HTTP 403: https://sunnyvaleca.legistar.com/Calendar.aspx",
  } } };
  let calls = 0;
  for (const type of ["City+Council", "Planning+Commission"]) {
    await gatherMeetingItems(type, { cityIds: ["sunnyvale"], now: Date.parse("2026-12-15T16:11:10.659Z"),
      request: async () => { calls++; }, calendar });
  }
  assert.equal(calls, 0);
  const map = await resolveAroundTownMeetingSources({ legistarApi: "sunnyvaleca" }, meetings, {
    verifyLegistar: async (_host, _date, _text, { onUnavailable }) => { calls++; onUnavailable("HTTP 403"); return null; },
  });
  assert.equal(calls, 1);
  assert.equal(map.size, 0);
});

test("a blank or truncated selector response cannot publish an empty edition", async t => {
  const { gatherMeetingItems, finishAroundTown } = await import("../generate-around-town.mjs");
  const previous = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = "test";
  t.after(() => {
    if (previous === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = previous;
  });
  const agenda = { city: "Los Gatos", id: 12, date: "2026-12-08", meetingType: "City Council",
    source: "cities-index", sourceUrl: "https://cities-index.com/los_gatos/2026-12-08-city-council/agenda.html",
    fullAgendaText: "Certification of the November 3, 2026 election. Elect a Mayor and Vice Mayor." };
  const options = { today: "2026-12-14", calendar: {}, cityIds: ["los-gatos"],
    request: async () => Response.json({ records: [agenda] }) };
  let response;
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, req) => {
    assert.equal(url, "https://api.anthropic.com/v1/messages");
    calls.push(JSON.parse(req.body));
    return Response.json(response);
  });
  const select = (extra = {}) => gatherMeetingItems("City+Council", { ...options, ...extra });
  const text = value => ({ type: "text", text: value });
  response = { stop_reason: "max_tokens", content: [text("[]")] };
  const failures = [];
  const items = await select({ onError: error => failures.push(error) });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].thinking, { type: "adaptive" });
  assert.equal(calls[0].max_tokens, 1024 + THINKING_ROOM);
  assert.match(calls[0].messages[0].content, /at most three items across all these meetings/);
  assert.match(calls[0].messages[0].content, /Return \[\] if nothing is genuinely interesting/);
  assert.match(failures[0].message, /Los Gatos.*truncated/);
  assert.throws(() => finishAroundTown(items, [], [], failures), /Incomplete civic selection/);
  response = { stop_reason: "end_turn", content: [{ type: "thinking" }] };
  await assert.rejects(select(), /no text block/);
  response = { stop_reason: "end_turn", content: [text('[{"date":')] };
  await assert.rejects(select(), /JSON/);
  response = { stop_reason: "end_turn", content: [text('{"items":[]}')] };
  await assert.rejects(select(), /Expected an array/);
  response = { stop_reason: "end_turn", content: [text("```json\n[]\n```")] };
  assert.deepEqual(finishAroundTown(await select(), [], []).items, []);
  const item = { sourceRecordId: "12", headline: "Council reorganization", date: agenda.date,
    summary: "The agenda listed elections for mayor and vice mayor." };
  response = { stop_reason: "end_turn", content: [text(JSON.stringify([item]))] };
  const complete = finishAroundTown(await select(), [], [], failures);
  assert.deepEqual(complete.items.map(row => row.sourceRecordId), ["12"]);
});

test("the Palo Alto subdivision brief describes the parcel's zoning separately from the proposed road", () => {
  const item = {
    cityId: "palo-alto", date: "2026-12-07", sourceRecordId: "56", meetingBody: "City Council",
    headline: "Dec. 7 agenda listed 20-lot subdivision at 531 Stanford",
    summary: "The December 7 City Council agenda listed a public hearing on a tentative map to subdivide a 31,363-square-foot parcel at 531 Stanford into 20 fee-simple lots with a private road, in an RM-30 (TOD) multifamily zone.",
  };
  const expected = {
    ...item,
    summary: "The December 7 City Council agenda listed a public hearing on a tentative map to subdivide a 31,363-square-foot parcel at 531 Stanford into 20 fee-simple lots with a private road. The parcel is in an RM-30 (TOD) multifamily zone.",
  };
  assert.deepEqual(polishAroundTownItem(item), expected);
  assert.deepEqual(polishAroundTownItem(expected), expected);
  const other = { ...item, summary: item.summary.replace("531 Stanford", "a different address") };
  assert.deepEqual(polishAroundTownItem(other), other);
});

test("reviewed past agenda wording stays with the matching body, document and item", () => {
  const appeals = { cityId: "los-gatos", date: "2026-12-02", meetingBody: "Town Council", sourceRecordId: "7473",
    sourceUrl: "https://cities-index.com/los_gatos/2026-12-02-city-council/agenda.html",
    headline: "Appeals of mosque's expanded-hours permit listed for Town Council",
    summary: "The agenda listed appeals of expanded hours for the West Valley Muslim Association at 16769 Farley Road." };
  const fixed = polishAroundTownItem(appeals);
  assert.match(fixed.headline, /agenda listed appeals over longer hours/);
  assert.match(fixed.summary, /Planning Commission's decision.*West Valley Muslim Association/);
  assert.match(fixed.sourceUrl, /MEET-Agenda-3d66051af9e243648e1074fe18637bb7.pdf$/);
  assert.deepEqual(polishAroundTownItem(fixed), fixed);
  const palo = { cityId: "palo-alto", date: "2026-11-30", meetingBody: "City Council", sourceRecordId: "7503",
    sourceUrl: "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=22165",
    headline: "Agenda listed ban on immigration enforcement staging on city property",
    summary: "The agenda listed a ban on staging for civil immigration enforcement." };
  const resolution = polishAroundTownItem(palo);
  assert.match(resolution.headline, /staging civil immigration enforcement/);
  assert.match(resolution.summary, /would bar the use of city-owned or city-controlled property as staging areas, processing sites, or bases of operations for civil immigration enforcement/);
  assert.deepEqual(polishAroundTownItem(resolution), resolution);
  const housing = polishAroundTownItem({ ...palo, summary: "The proposal listed 72 dwelling units at 450 Lytton Avenue." });
  assert.match(housing.headline, /72 proposed homes/);
  assert.match(housing.summary, /\$5.5 million construction loan agreement/);
  for (const changed of [{ sourceRecordId: "53" }, { date: "2026-12-02" }, { meetingBody: "Board" },
      { sourceUrl: "https://example.org" }, { summary: "Another agenda item." }]) {
    assert.equal(polishAroundTownItem({ ...palo, ...changed }).headline, palo.headline);
  }
});

test("December permit copy keeps the values, plan and lot in the current record", () => {
  const permit = { cityId: "san-jose", source: "permit", headline: "Building permits" };
  const court = { ...permit, summary: "Building permits were issued for new single-family residences at 2227, 2231, 2235 and 2239 Francisco Palou Court, with permit valuations ranging from $431,381.50 to $520,000. Another note follows." };
  const drive = { ...permit, summary: "A building permit was issued for a new single-family residence (Plan 3B, 'Lot 18') at 9 Aldeia Drive, with a permit valuation of $440,555." };
  assert.match(polishAroundTownItem(court).summary, /list valuations ranging from \$431,381\.50 to \$520,000\. Another note follows\.$/);
  assert.match(polishAroundTownItem(drive).summary, /9 Aldeia Drive lists a valuation of \$440,555\. It identifies the project as Plan 3B, Lot 18\.$/);
  const unquotedLot = { ...drive, summary: "A building permit was issued for a new single-family home (Plan 2A, Lot 16) at 9 Aldeia Drive, with a permit valuation of $430,555. Another note follows." };
  assert.equal(polishAroundTownItem(unquotedLot).summary, "The permit for a new single-family home at 9 Aldeia Drive lists a valuation of $430,555. It identifies the project as Plan 2A, Lot 16. Another note follows.");
  for (const item of [court, drive, unquotedLot]) {
    const result = polishAroundTownItem(item);
    assert.deepEqual(polishAroundTownItem(result), result);
    const other = { ...item, cityId: "campbell" };
    assert.deepEqual(polishAroundTownItem(other), other);
  }
});

test("Campbell permit and planning edits keep each vote, limit and condition", () => {
  const meeting = { cityId: "campbell", date: "2026-12-08", meetingBody: "Planning Commission",
    sourceRecordId: "7500", sourceUrl: "https://www.youtube.com/watch?v=2VDZJkRYBhs" };
  const review = { ...meeting, headline: "Commission backs ministerial review for housing projects up to 8 units",
    summary: "The commission recommended staff approval for housing projects of eight units or fewer." };
  assert.equal(polishAroundTownItem(review).headline, "Commission backs ministerial review for housing projects with up to 8 units");
  for (const [summary, expected] of [
    ["On December 8, the commission voted 6-1 to modify the Campbell Whole Foods permit at 1690 S. Bascom Avenue, allowing the Whole Body area to merge into the grocery store and removing the 14 indoor seat cap. It added a condition requiring temporary use permits for outdoor storage trailers.",
      /voted 6-1 .*1690 S\. Bascom Avenue in Campbell\..*limit of 14 indoor seats\..*requiring temporary use permits for outdoor storage trailers\./],
    ["On December 8, the Planning Commission voted 7-0 to forward a 17-item subcommittee report to City Council. It proposes easing permits for brewery tastings; council direction would come before any ordinance drafting.",
      /voted 7-0 to send the City Council a 17-item subcommittee report\..*brewery tastings\. The council would give direction/],
    ["Commissioners voted to recommend that housing projects of 8 units or fewer be approved ministerially (staff-only, no hearing). They then adopted staff's recommendation to keep the 15% requirement.",
      /8 units or fewer\. Staff could approve those projects without a hearing\..*15% requirement\./],
  ]) {
    const original = { ...meeting, headline: "Planning Commission", summary };
    const edited = polishAroundTownItem(original);
    assert.match(edited.summary, expected);
    assert.deepEqual(polishAroundTownItem(edited), edited);
    const other = { ...original, sourceRecordId: "7501" };
    assert.deepEqual(polishAroundTownItem(other), other);
  }
});

test("Palo Alto keeps the bond ceiling and identifies the proposed subdivision in the refreshed agenda copy", () => {
  const meeting = { cityId: "palo-alto", date: "2026-12-07", meetingBody: "City Council",
    sourceRecordId: "56", sourceUrl: "https://cities-index.com/palo_alto/2026-12-07-city-council/agenda.html" };
  const bond = { ...meeting, headline: "Agenda listed $77 million electric bond for grid upgrades",
    summary: "The agenda listed a resolution authorizing tax-exempt electric revenue bonds of up to $77,000,000 to finance grid upgrades." };
  const edited = polishAroundTownItem(bond);
  assert.match(edited.headline, /listed up to \$77 million in electric revenue bonds/);
  assert.match(edited.summary, /authorizing up to \$77,000,000 in tax-exempt electric revenue bonds/);
  for (const amount of ["$70,000,000", "$77,000,000.50", "$77,000,000,000"]) {
    const updated = polishAroundTownItem({ ...bond, summary: bond.summary.replace("$77,000,000", amount) });
    assert.equal(updated.headline, bond.headline);
    assert.ok(updated.summary.includes(amount));
  }
  const map = { ...meeting, headline: "Agenda listed 21-lot subdivision at 531 Stanford",
    summary: "The agenda listed a tentative map to split one 31,363-square-foot RM-30 (TOD) parcel at 531 Stanford into 21 fee-simple lots with a private road, exempt from CEQA under Assembly Bill 130." };
  const subdivision = polishAroundTownItem(map);
  assert.match(subdivision.headline, /proposed 21-lot subdivision/);
  const homesHeadline = polishAroundTownItem({ ...map, headline: "Agenda listed 20-home subdivision at 531 Stanford Avenue" });
  assert.equal(homesHeadline.headline, "Dec. 7 agenda listed a proposed 20-lot subdivision at 531 Stanford Avenue");
  assert.match(subdivision.summary, /31,363-square-foot parcel at 531 Stanford into 21 fee-simple lots with a private road\..*RM-30 \(TOD\).*Assembly Bill 130\./);
  for (const item of [edited, subdivision]) assert.deepEqual(polishAroundTownItem(item), item);
});

test("permit headlines and financing copy retain the current limits and agenda status", () => {
  const commission = { cityId: "campbell", date: "2026-12-08", meetingBody: "Planning Commission",
    sourceRecordId: "7500", sourceUrl: "https://www.youtube.com/watch?v=2VDZJkRYBhs", summary: "The vote was 6-1." };
  const council = { cityId: "palo-alto", date: "2026-12-07", meetingBody: "City Council",
    sourceRecordId: "56", sourceUrl: "https://cities-index.com/palo_alto/2026-12-07-city-council/agenda.html", headline: "Council agenda" };
  for (const [item, field, before, after] of [
    [commission, "headline", "Planning Commission approves Whole Foods remodel, lifts 14-seat indoor limit",
      "Planning Commission approves Whole Foods remodel and lifts cap of 14 indoor seats"],
    [commission, "headline", "Commission backs streamlining permits for restaurants, retail, auto and R&D uses",
      "Commission backs simpler permitting for restaurant, retail, automotive and R&D uses"],
    [council, "summary", "The agenda listed a resolution authorizing up to $71,000,000 in tax-exempt electric revenue bonds to finance the Grid Modernization for Electrification project, as recommended by the Finance Committee.",
      "The agenda listed a resolution authorizing up to $71,000,000 in tax-exempt electric revenue bonds. The Finance Committee recommended the bonds to fund the Grid Modernization for Electrification project."],
    [council, "summary", "The December 7 City Council agenda listed a public hearing on a tentative map to divide a parcel at 531 Stanford into 21 lots.",
      "The December 7 City Council agenda called for a public hearing on a tentative map to divide a parcel at 531 Stanford into 21 lots."],
  ]) {
    const source = { ...item, [field]: before };
    const edited = { ...item, [field]: after };
    assert.deepEqual(polishAroundTownItem(source), edited);
    assert.deepEqual(polishAroundTownItem(edited), edited);
    const other = { ...source, sourceRecordId: "different" };
    assert.deepEqual(polishAroundTownItem(other), other);
  }
});

test("the Ada's Café brief presents the five-year lease amendment as agenda business", () => {
  const item = {
    cityId: "palo-alto", source: "council",
    headline: "December 14 agenda listed five-year Ada's Café lease amendment",
    summary: "The December 14 City Council agenda listed approval of a lease amendment with Ada's Café for the Community Center Café at Mitchell Park, for a five-year term.",
  };
  const reviewed = {
    ...item,
    headline: "December 14 agenda listed a five-year lease amendment for Ada's Café",
    summary: "The December 14 City Council agenda listed a proposed five-year lease amendment with Ada's Café for the Community Center Café at Mitchell Park.",
  };
  const cached = { ...item, summary: "The December 14 City Council agenda listed a lease amendment for approval. The amendment with Ada's Café would cover a five-year term for the Community Center Café at Mitchell Park." };
  assert.deepEqual(polishAroundTownItem(item), reviewed);
  assert.deepEqual(polishAroundTownItem(cached), reviewed);
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
});

test("the Palo Alto utility pole brief keeps the appeal and both addresses", () => {
  const item = { cityId: "palo-alto", source: "council",
    headline: "December 14 agenda listed appeal over antennas on utility poles",
    summary: "The December 14 City Council agenda listed an appeal of a director's approval for new antennas, equipment and seven-foot pole extensions on city-owned utility poles near 670 Guinda Street and 754 Homer Avenue.",
  };
  const expected = { ...item,
    headline: "December 14 agenda listed an appeal over antennas on utility poles",
    summary: "The December 14 City Council agenda listed an appeal of a director's decision to approve new antennas, equipment, and seven-foot pole extensions on city-owned utility poles near 670 Guinda Street and 754 Homer Avenue.",
  };
  assert.deepEqual(polishAroundTownItem(item), expected);
  assert.deepEqual(polishAroundTownItem(expected), expected);
  const carried = { ...item, summary: item.summary.replace("approval for new antennas", "approval of new antennas") };
  assert.deepEqual(polishAroundTownItem(carried), expected);
  const updated = { ...item, summary: item.summary.replace("754 Homer Avenue", "750 Homer Avenue") };
  assert.deepEqual(polishAroundTownItem(updated), { ...expected, summary: expected.summary.replace("754 Homer Avenue", "750 Homer Avenue") });
});

test("the December 15 housing and transportation headlines keep the scope of each proposal", () => {
  const chapman = {
    cityId: "campbell",
    date: "2026-12-15",
    source: "council",
    sourceRecordId: "escribe-pub-campbell.escribemeetings.com-1f04de64-a608-4344-bf2e-f677614b88cf",
    headline: "December 15 agenda listed rezoning 480 Chapman Drive for single-family homes",
    summary: "Campbell's December 15 City Council agenda listed a second reading of an ordinance rezoning 480 Chapman Drive from Neighborhood Commercial to R-1-10, a single-family residential zone.",
  };
  const kennedy = {
    cityId: "los-gatos",
    date: "2026-12-15",
    source: "council",
    headline: "December 15 agenda listed Kennedy Road sidewalk, bike lane extension",
    summary: "The December 15 Town Council agenda listed a recommendation to extend a Santa Clara Valley Transportation Authority funding agreement for the Kennedy Road Sidewalk and Class II Bike Lanes Project.",
  };

  const reviewedChapman = polishAroundTownItem(chapman);
  assert.equal(reviewedChapman.headline, "December 15 agenda listed a proposal to rezone 480 Chapman Drive");
  assert.match(reviewedChapman.summary, /existing use as a single-family home\.$/);
  assert.deepEqual(polishAroundTownItem(reviewedChapman), reviewedChapman);
  const otherMeeting = { ...chapman, sourceRecordId: "different" };
  assert.deepEqual(polishAroundTownItem(otherMeeting), otherMeeting);

  const reviewedKennedy = polishAroundTownItem(kennedy);
  assert.match(reviewedKennedy.headline, /extension of the Kennedy Road sidewalk and bike lane funding agreement$/);
  assert.equal(reviewedKennedy.summary, kennedy.summary);
  assert.deepEqual(polishAroundTownItem(reviewedKennedy), reviewedKennedy);
});
