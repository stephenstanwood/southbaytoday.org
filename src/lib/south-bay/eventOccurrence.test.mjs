import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  hasRequiredOccurrenceEvidence,
  isEventExplicitlyInactive,
  isEventPublishable,
} from "./eventOccurrence.mjs";
import { isEventEditoriallySuppressed } from "./eventAvailability.mjs";
import { snapshotEvent } from "./eventSlugLedger.mjs";

test("Frosty's San José ticket dates after the organizer's run stay out of the calendar", () => {
  const ticket = {
    title: "Frosty's Christmas Bar - San Jose, CA",
    venue: "The Continental Bar - Lounge and Patio",
    time: "6:00 PM",
    source: "Ticketmaster",
    url: "https://www.universe.com/events/frostys-christmas-bar-san-jose-ca-tickets-PDBG10?ref=ticketmaster",
  };
  assert.equal(isEventPublishable({ ...ticket, date: "2027-01-02" }), true);
  assert.equal(isEventPublishable({ ...ticket, date: "2027-01-03" }), false);
  assert.equal(isEventPublishable({ ...ticket, date: "2027-01-10" }), false);
  assert.equal(isEventPublishable({
    ...ticket, date: "2027-01-03",
    url: "https://frostyschristmas.bar/san-jose/ticketing/",
  }), true);
});

test("the canceled December 9 San Jose Civic show cannot return from the newsletter", () => {
  const event = {
    title: "Jamey Johnson - Traveling Truebadour Tour",
    date: "2026-12-09",
    time: "8:00 PM",
    venue: "San Jose Civic",
    source: "City Newsletter",
    url: "https://www.ticketmaster.com/jamey-johnson-traveling-truebadour-tour-san-jose-california-12-09-2026/event/1C0064C1B9B8ECF4",
  };
  assert.equal(isEventPublishable(event), false);
  assert.equal(isEventPublishable({ ...event, date: "2026-12-10" }), true);
});

test("withholds the Milpitas crafts calendar copy and preserves the exact library occurrence", () => {
  const newsletter = {
    title: "Fall Crafts for Grades K-5", date: "2026-11-24", time: "3:30 PM",
    venue: "Milpitas Library", source: "City Newsletter",
    url: "https://sccl.bibliocommons.com/v2/events?locations=MI",
  };
  const library = {
    ...newsletter, source: "Santa Clara County Library",
    url: "https://sccl.bibliocommons.com/events/6add3e7629c3d60033323c19",
    registration: "closed",
  };
  assert.equal(isEventPublishable(newsletter), false);
  assert.equal(isEventPublishable(library), true);
  assert.equal(isEventPublishable({ ...newsletter, date: "2026-11-25" }), true);
});

test("withholds the unconfirmed November 30 Almaden study hall occurrence", () => {
  const studyHall = {
    id: "sjpl-6b06060b3377ce00332d69af",
    title: "Fall Finals Study Hall",
    venue: "Almaden Library",
    date: "2026-11-30",
    time: "3:00 PM",
    url: "https://sjpl.bibliocommons.com/events/6b06060b3377ce00332d69af",
  };
  assert.equal(isEventPublishable(studyHall), false);
  assert.equal(isEventPublishable({
    ...studyHall, id: undefined, url: studyHall.url.replace("/events/", "/v2/events/"),
  }), false);
  assert.equal(isEventPublishable({
    ...studyHall,
    id: "sjpl-6b06060b3377ce00332d69b1",
    date: "2026-12-07",
    url: "https://sjpl.bibliocommons.com/v2/events/6b06060b3377ce00332d69b1",
  }), true);
  assert.equal(isEventPublishable({ ...studyHall, date: "2026-12-07" }), true);
});

test("withholds the Mountain West placeholder while keeping a local SJSU home game", () => {
  const placeholder = {
    title: "Football - San Jose State vs. Mountain West", date: "2026-12-04", time: "6:00 PM",
    venue: "Mountain West Championship", source: "SJSU Events",
    url: "https://events.sjsu.edu/event/football-san-jose-state-vs-mountain-west",
  };
  assert.equal(isEventPublishable(placeholder), false);
  const retired = snapshotEvent({ ...placeholder, blurb: "Watch San Jose State play for the title." });
  assert.equal(retired.time, undefined);
  assert.match(retired.blurb, /schedule placeholder/);
  assert.equal(isEventPublishable({ ...placeholder, venue: "San Jose State University" }), false);
  assert.equal(isEventPublishable({
    ...placeholder, title: "Football - San Jose State vs. North Dakota State",
    date: "2026-11-27", venue: "CEFCU Stadium",
    url: "https://events.sjsu.edu/event/football-san-jose-state-vs-ndsu",
  }), true);
});

test("withholds campus listings when the full organizer page corrects a sparse public feed", () => {
  const webinar = {
    title: "Enhance your Professional Development with LinkedIn Learning", date: "2026-12-01",
    time: "12:00 PM", venue: "Santa Clara University", source: "Santa Clara University",
    url: "https://events.scu.edu/leavey-school-of-business/event/533869-enhance-your-professional-development-with",
  };
  const studentMeeting = {
    title: "All Recovery Meeting", date: "2026-11-23", time: "6:15 PM", venue: "Student Union",
    source: "SJSU Events", url: "https://events.sjsu.edu/event/all-recovery-meeting-3060",
  };
  assert.equal(isEventPublishable(webinar), false);
  assert.equal(isEventPublishable(studentMeeting), false);
  assert.equal(isEventPublishable({ ...studentMeeting, date: "2026-11-30" }), false);
  assert.equal(isEventPublishable({ ...studentMeeting, title: "All Recovery Meeting at Student Union", venue: "Student Union, Meeting Room 1B" }), false);
  assert.equal(isEventPublishable({ ...studentMeeting, url: "https://events.sjsu.edu/event/community-recovery" }), true);
  assert.equal(isEventPublishable({ ...webinar, date: "2026-12-02" }), true);
});

test("withholds the exact SCU campus auditions and the duplicate Village Square class", () => {
  const audition = {
    title: "Coherence Open Call Auditions", date: "2026-12-04", venue: "Benson Parlor A",
    url: "https://events.scu.edu/arts-and-sciences/event/534030-coherence-open-call-auditions",
  };
  assert.equal(isEventPublishable(audition), false);
  assert.equal(isEventPublishable({ ...audition, date: "2026-12-09", url: "https://events.scu.edu/live/events/534030" }), false);
  assert.equal(isEventPublishable({ ...audition, url: "https://example.com/public-auditions" }), true);

  const classListing = {
    title: "OneInMath: Math Program for K-3rd at Village Square Branch",
    date: "2026-11-21", time: "3:00 PM", venue: "Village Square Library",
    url: "https://sjpl.bibliocommons.com/v2/events/6af61c5c9bd80b00451901ab",
  };
  assert.equal(isEventPublishable(classListing), false);
  assert.equal(isEventPublishable({ ...classListing, url: "https://sjpl.bibliocommons.com/events/6a7e0ffdd4b10d00300647e4" }), true);
  assert.equal(isEventPublishable({ ...classListing, date: "2026-11-28" }), true);
  const extraSession = {
    ...classListing,
    date: "2026-11-28",
    url: "https://sjpl.bibliocommons.com/events/6af61c5c9bd80b00451901ac",
  };
  assert.equal(isEventPublishable(extraSession), false);
  assert.equal(isEventPublishable({ ...extraSession, date: "2027-01-30" }), true);
  assert.equal(isEventPublishable({ ...classListing, time: "4:00 PM" }), true);
  assert.equal(isEventPublishable({ ...classListing, venue: "Alum Rock Library" }), true);
});

test("withholds the December 15 HSAS listing until the performer and venue are confirmed", () => {
  const event = {
    title: "Spirit of the Row: HSAS Full Ensemble & Vocal Ensemble",
    date: "2026-12-15", time: "6:00 PM", venue: "Hammer Theatre", source: "San Jose Jazz",
    url: "https://sanjosejazz.org/events/spirit-of-the-row-hsas-full-ensemble-vocal-ensemble/",
  };
  assert.equal(isEventPublishable(event), false);
  assert.equal(isEventPublishable({ ...event, venue: "Santana Row" }), false);
  assert.equal(isEventPublishable({ ...event, date: "2026-12-08" }), true);
  assert.equal(isEventPublishable({ ...event, title: "Spirit of the Row", venue: "Santana Row" }), true);
});

test("withholds the Music Library Association meeting while organizer eligibility, year and meeting point conflict", () => {
  const event = {
    title: "Music Library Association California Chapter Annual Meeting",
    date: "2026-11-05", time: "2:00 PM", endTime: "4:00 PM",
    venue: "Hohbach Hall", source: "Stanford Events",
    url: "https://events.stanford.edu/event/music-library-association-california-chapter-annual-meeting",
  };
  assert.equal(isEventPublishable(event), false);
  assert.equal(isEventPublishable({ ...event, date: "2026-11-06" }), false);
  assert.equal(isEventPublishable({ ...event, venue: "Braun Music Center" }), false, "choosing an agenda venue does not resolve eligibility or the year");
  assert.equal(isEventPublishable({ ...event, date: "2027-11-05" }), true);
  assert.equal(isEventPublishable({ ...event, title: "Public music lecture" }), true);
});

const grpgEvent = {
  source: "Guadalupe River Park Conservancy",
  title: "Yoga and Zumba in the River Park",
  date: "2026-07-25",
  venue: "Arena Green West",
};

test("GRPG dates require exact first-party occurrence-page evidence", () => {
  assert.equal(hasRequiredOccurrenceEvidence(grpgEvent), false);
  assert.equal(hasRequiredOccurrenceEvidence({
    ...grpgEvent,
    occurrenceEvidence: {
      kind: "first-party-occurrence-page",
      sourceUrl: "https://grpg.org/calendar/events/",
      date: "2026-07-25",
    },
  }), true);
  assert.equal(hasRequiredOccurrenceEvidence({
    ...grpgEvent,
    occurrenceEvidence: {
      kind: "first-party-occurrence-page",
      sourceUrl: "https://grpg.org/calendar/events/",
      date: "2026-08-29",
    },
  }), false);
});

test("an aggregator or tracking link cannot stand in for first-party evidence", () => {
  assert.equal(hasRequiredOccurrenceEvidence({
    source: "Linden Tree Books",
    title: "Teen Writing Workshop",
    date: "2026-07-16",
    occurrenceEvidence: {
      kind: "first-party-occurrence-page",
      sourceUrl: "https://m4e9g4bab.cc.rs6.net/tn.jsp",
      date: "2026-07-16",
    },
  }), false);
});

test("projected farmers markets require a live, date-matched first-party schedule check", () => {
  const market = {
    source: "South Bay Signal",
    title: "Cupertino Farmers Market",
    date: "2026-07-17",
    url: "https://www.cafarmersmkts.com/cupertino-market",
  };

  assert.equal(hasRequiredOccurrenceEvidence(market), false);
  assert.equal(hasRequiredOccurrenceEvidence({
    ...market,
    occurrenceEvidence: {
      kind: "first-party-market-schedule",
      sourceUrl: "https://www.cafarmersmkts.com/cupertino-market",
      date: "2026-07-24",
      checkedAt: "2026-07-17T10:00:00.000Z",
    },
  }), false);
  assert.equal(hasRequiredOccurrenceEvidence({
    ...market,
    occurrenceEvidence: {
      kind: "first-party-market-schedule",
      sourceUrl: "https://events.example.com/cupertino-market",
      date: "2026-07-17",
      checkedAt: "2026-07-17T10:00:00.000Z",
    },
  }), false);
  assert.equal(hasRequiredOccurrenceEvidence({
    ...market,
    occurrenceEvidence: {
      kind: "first-party-market-schedule",
      sourceUrl: "https://cafarmersmkts.com/cupertino-market",
      date: "2026-07-17",
      checkedAt: "2026-07-17T10:00:00.000Z",
    },
  }), true);
});

test("structured inactive statuses and explicit cancellation titles are rejected", () => {
  assert.equal(isEventExplicitlyInactive({ eventStatus: "https://schema.org/EventCancelled" }), true);
  assert.equal(isEventExplicitlyInactive({ sourceStatus: "postponed" }), true);
  assert.equal(isEventExplicitlyInactive({ title: "CANCELLED: Garden Workday" }), true);
  assert.equal(isEventExplicitlyInactive({
    eventStatus: "https://schema.org/EventScheduled",
    description: "Refunds are available if the event is canceled.",
  }), false);
});

test("an explicitly undecided kickoff cannot publish an extracted clock time", () => {
  const event = {
    source: "City Newsletter", date: "2026-11-28",
    title: "Stanford Football vs. SMU – Fan Appreciation Night",
    venue: "Stanford Stadium", time: "7:00 PM",
    description: "Stanford's home finale against SMU. Kickoff time is still to be determined.",
  };
  for (const notice of [
    event.description, "Kickoff TBA.", "Kick-off time remains TBD.",
    "Start time is to be announced.",
  ]) assert.equal(isEventPublishable({ ...event, description: notice }), false, notice);
  for (const description of [
    "Kickoff is at 7 PM.", "Parking details are still to be determined.",
    "Kickoff time was previously TBD; kickoff is now at 7 PM.",
  ]) assert.equal(isEventPublishable({ ...event, description }), true, description);
});

test("publishability combines occurrence evidence with editorial place availability", () => {
  assert.equal(isEventPublishable({
    ...grpgEvent,
    occurrenceEvidence: {
      kind: "first-party-occurrence-page",
      sourceUrl: "https://www.grpg.org/events",
      date: "2026-07-25",
    },
  }), true);
  assert.equal(isEventPublishable({
    source: "Santa Clara University",
    title: "Museum Open House",
    date: "2026-09-05",
    venue: "de Saisset Museum",
    eventStatus: "https://schema.org/EventScheduled",
  }), false);
});

test("the rescheduled Engelbert show cannot return through a stale calendar", () => {
  const old = {
    id: "feee73927455", title: "Engelbert Humperdinck",
    date: "2026-10-21", venue: "California Theatre", source: "San Jose Theaters",
  };
  assert.equal(isEventPublishable(old), false);
  assert.equal(isEventPublishable({
    ...old, id: "another-feed", title: "Engelbert Humperdinck - The Celebration Tour 2026",
    source: "Ticketmaster",
  }), false);
  // The exclusion belongs to the withdrawn occurrence, not the artist or ID.
  for (const event of [
    { ...old, date: "2027-07-18" },
    { ...old, date: "2026-10-22" },
    { ...old, venue: "San Jose Civic" },
    { ...old, title: "Another Concert" },
  ]) assert.equal(isEventPublishable(event), true);
});

test("canonical evidence-required rows contain exact occurrence evidence", () => {
  const upcoming = JSON.parse(readFileSync(
    new URL("../../data/south-bay/upcoming-events.json", import.meta.url),
    "utf8",
  ));
  const evidenceRequiredEvents = (upcoming.events || []).filter(
    (event) => ["Guadalupe River Park Conservancy", "Linden Tree Books"].includes(event.source),
  );

  assert.equal(evidenceRequiredEvents.every((event) => hasRequiredOccurrenceEvidence(event)), true);
  assert.equal(evidenceRequiredEvents.every((event) => isEventPublishable(event)), true);
});

test("unconfirmed 2026-08-19 library rows stay unpublished until first-party confirm", () => {
  const lotus = {
    id: "sccl-6a5a7fe7fa641fe01af3cb52",
    title: "Lotus Lantern Craft",
    date: "2026-08-19",
    time: "4:00 PM",
    venue: "Cupertino Library",
    source: "Santa Clara County Library",
  };
  const weeExplore = {
    id: "sjpl-69d5759be2a2952aed0d5074",
    title: "Wee Explore Outdoors: Sand and Water Play",
    date: "2026-08-19",
    time: "10:30 AM",
    venue: "Educational Park Library",
    source: "San Jose Public Library",
  };
  const knitting = {
    id: "sjpl-6a7e0ae8d4b10d0030064691",
    title: "Knitting/Crocheting/Tatting/Bobbin Lace Club",
    date: "2026-08-19",
    time: "5:00 PM",
    venue: "East SJ Carnegie Library",
    source: "San Jose Public Library",
  };

  assert.equal(isEventEditoriallySuppressed(lotus), true);
  assert.equal(isEventEditoriallySuppressed(weeExplore), true);
  assert.equal(isEventEditoriallySuppressed(knitting), true);
  assert.equal(isEventPublishable(lotus), false);
  assert.equal(isEventPublishable({
    ...lotus,
    id: "sccl-other",
  }), false);
  assert.equal(isEventEditoriallySuppressed({
    ...knitting,
    date: "2026-08-26",
    id: "sjpl-next-week",
  }), false);
});

test("withholds the Stanford-affiliate vaccination clinic without hiding public clinics", () => {
  const clinic = {
    id: "stanford-54310688843389-2026-10-26",
    title: "EH&S: Flu & COVID-19 Vaccination Clinic", date: "2026-10-26",
    time: "9:00 AM", venue: "Stanford University", source: "Stanford Events",
  };
  assert.equal(isEventPublishable(clinic), false);
  assert.equal(isEventPublishable({
    ...clinic, id: "stanford-54310717422431-2026-10-27", date: "2026-10-27",
  }), false);
  assert.equal(isEventEditoriallySuppressed({ ...clinic, title: "Community Vaccination Clinic" }), false);
  assert.equal(isEventEditoriallySuppressed({ ...clinic, venue: "Public Health Center" }), false);
  assert.equal(isEventEditoriallySuppressed({ ...clinic, date: "2026-10-28" }), false);
});

test("withholds the Zoom workshop's false San Jose street occurrence", () => {
  const workshop = {
    title: "San Jose 7 Claude Techniques You'll Use Tomorrow", date: "2026-10-25",
    time: "8:15 PM", venue: "Walsh & Northwestern", source: "Meetup",
  };
  assert.equal(isEventPublishable(workshop), false);
  assert.equal(isEventEditoriallySuppressed({ ...workshop, title: "Community Coding Workshop" }), false);
  assert.equal(isEventEditoriallySuppressed({ ...workshop, date: "2026-10-26" }), false);
});

test("suppresses Ticketmaster-only Dru Hill at Mountain Winery", () => {
  const druHill = {
    id: "tm-Z7r9jZ1A7x78p",
    title: "Dru Hill w/ Ginuwine & Troop",
    date: "2026-08-22",
    time: "7:30 PM",
    venue: "Mountain Winery",
    source: "Ticketmaster",
  };
  assert.equal(isEventEditoriallySuppressed(druHill), true);
  assert.equal(isEventPublishable(druHill), false);
  assert.equal(isEventEditoriallySuppressed({
    ...druHill,
    date: "2026-08-29",
    id: "tm-other-dru",
  }), false);
});

test("canonical events suppress the unconfirmed Cupertino market projection", () => {
  const upcoming = JSON.parse(readFileSync(
    new URL("../../data/south-bay/upcoming-events.json", import.meta.url),
    "utf8",
  ));
  const cupertinoMarkets = (upcoming.events || []).filter(
    (event) => event.title === "Cupertino Farmers Market",
  );
  assert.deepEqual(cupertinoMarkets, []);
});

test("canonical projected markets all carry current first-party schedule evidence", () => {
  const upcoming = JSON.parse(readFileSync(
    new URL("../../data/south-bay/upcoming-events.json", import.meta.url),
    "utf8",
  ));
  const projectedMarkets = (upcoming.events || []).filter(
    (event) => event.projectedRecurrence === true,
  );

  assert.ok(projectedMarkets.length > 0);
  assert.equal(projectedMarkets.every((event) => hasRequiredOccurrenceEvidence(event)), true);
  assert.equal(projectedMarkets.every((event) => isEventPublishable(event)), true);
});
