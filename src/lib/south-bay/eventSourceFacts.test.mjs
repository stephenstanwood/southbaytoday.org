import test from "node:test";
import assert from "node:assert/strict";
import fs, { readFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { fileURLToPath } from "node:url";
import { deduplicateEventSlots } from "../../../scripts/lib/event-url-dedup.mjs";
import { normalizeInboundEventPresentation } from "../../../scripts/lib/inbound-event-normalize.mjs";
import {
  applyVerifiedEventFacts,
  copyMentionsEvent,
  eventCopyFactConflict,
  rotationActivityForOccurrence,
  verifiedExhibitSchedule,
} from "./eventSourceFacts.mjs";
import { eventBlurbCacheKey, resolveEventBlurbs } from "./eventBlurbs.mjs";
import { polishReviewedEventCopy } from "./eventCopyEdits.mjs";
import { fuzzyDedupEvents } from "./eventFuzzyDedup.mjs";
import { isEventPublishable, showtimeEvidenceMatchesUrl } from "./eventOccurrence.mjs";
import { resolveRetired, retireSlugs } from "./eventSlugLedger.mjs";
import { isRegistrationClosedForDay, registrationLabel, requiresAdvanceRegistration, requiresAttendanceConfirmation, REGISTRATION_APPOINTMENT } from "./eventFilters.mjs";

test("Pacific Art League newsletter listings keep their published course links and prices through refresh", () => {
  const courses = [
    ["2027-01-08", "inbound-f4fb10abbadd90e7", "1566-01-08-pal-speaker-series-josel-cabaccan", "$20"],
    ["2027-01-09", "inbound-cb392d07afac97ca", "1578-01-09-techniques-with-acrylic-and-mixed-media", "$110"],
    ["2027-01-30", "inbound-4c5b98a121556fed", "1509-01-30-aquatic-animals-in-watercolor-workshop", "$100"],
    ["2027-02-13", "inbound-1e0e8476ec025153", "1582-02-13-watercolor-landscape-bookmarks-workshop", "$110"],
  ];
  for (const [date, id, template, costNote] of courses) {
    const listing = { date, id, source: "City Newsletter", venue: "Pacific Art League", url: "", cost: null };
    const corrected = {
      ...listing, url: `https://www.pacificartleague.org/class/?eventtemplate=${template}`, cost: "paid", costNote,
    };
    assert.deepEqual(applyVerifiedEventFacts(listing), corrected);
    const updated = { ...listing, url: "https://www.pacificartleague.org/classes", cost: "paid", costNote: "$90" };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
    const unrelated = { ...listing, date: "2027-03-01" };
    assert.deepEqual(applyVerifiedEventFacts(unrelated), unrelated);
  }
});

test("the Banda Maguey rave stays in Music and carries the ticket seller's age limit", () => {
  const event = {
    id: "tm-G5vYZ__dR42iQ", date: "2027-03-26", category: "arts",
    audienceAge: "all", description: "Banda Maguey and EDM DJs Ella and GEO in a first-time collaboration.",
  };
  const checked = applyVerifiedEventFacts(event);
  assert.equal(checked.category, "music");
  assert.equal(checked.audienceAge, "adult");
  assert.equal(checked.attendanceNote, "Ages 18+.");
  assert.match(checked.description, /Ella and GEO/);
  assert.doesNotMatch(checked.description, /first-time/);
  assert.deepEqual(applyVerifiedEventFacts(checked), checked);
});

test("newsletter imports retain the verified age restrictions for dated listings", () => {
  const listings = [
    ["2026-12-31", "https://www.instagram.com/p/DgtvC9XuRXA/?lqvp=example", 21],
    ["2026-12-31", "https://www.eventbrite.com/e/grandball-nye2027-glasshouse-sj-downtown-san-joses-1-massive-nye-event-tickets-1997094924680", 21],
    ["2026-12-31", "https://www.eventbrite.com/e/all-white-nye-2027-bollywood-new-years-eve-nightclub-party-san-jose-tickets-2005989236807?aff=example", 21],
    ["2026-12-31", "https://www.eventbrite.com/e/soul-street-presents-a-platinum-new-year-nye-2027-tickets-2005948368569?aff=odeimcmailchimp", 21],
    ["2026-12-31", "https://www.eventbrite.com/e/new-years-eve-bollywood-ballroom-party-guild-house-san-jose-dec-31-tickets-2005202385313?aff=odeimcmailchimp", 21],
    ["2026-12-31", "https://www.instagram.com/p/DhCP_v-Rps9/", 21],
    ["2027-01-30", "https://www.numulosgatos.org/events/docent-jan2027", 18],
  ];
  for (const [date, url, age] of listings) {
    const event = { source: "City Newsletter", date, url, audienceAge: "all", attendanceNote: "This event is sold out." };
    const corrected = {
      ...event,
      kidFriendly: false,
      audienceAge: "adult",
      sourceAudiences: [`Adults, ages ${age}+`],
      attendanceNote: `This event is sold out. Admission is limited to ages ${age} and up.`,
    };
    assert.deepEqual(applyVerifiedEventFacts(event), corrected);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    const differentDate = { ...event, date: "2027-02-01" };
    assert.deepEqual(applyVerifiedEventFacts(differentDate), differentDate);
  }
  const sameDate = { source: "City Newsletter", date: "2026-12-31", url: "https://example.org/all-ages-party" };
  assert.deepEqual(applyVerifiedEventFacts(sameDate), sameDate);
});

test("the restaurant schedule and venue replace the newsletter's New Year's Eve summary", () => {
  const listing = {
    date: "2026-12-31",
    source: "City Newsletter",
    url: "https://sjdowntown.com/event-details/?slug=poppy-claro-new-years-eve-celebration",
    category: "community",
    kidFriendly: true,
    address: "Poppy & Claro",
  };
  const corrected = applyVerifiedEventFacts(listing);
  assert.equal(corrected.url, "https://www.poppyandclaro.com/brunch-to-bubbles-nye-at-poppy-and-claro/");
  assert.equal(corrected.address, "50 West San Fernando St, San Jose, CA 95113");
  assert.equal(corrected.time, "11:00 AM");
  assert.equal(corrected.endTime, "9:00 PM");
  assert.equal(corrected.category, "food");
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.kidFriendly, false);
  assert.match(corrected.description, /brunch from 11 AM to 3 PM, happy hour from 3 to 5 PM, and à la carte dinner from 5 to 9 PM/);
  assert.match(corrected.attendanceNote, /reserve a table/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const anotherDate = { ...listing, date: "2027-12-31" };
  assert.deepEqual(applyVerifiedEventFacts(anotherDate), anotherDate);
});

test("the January Sunnyvale workshop keeps its city signup link and youth enrollment rules", () => {
  const title = "Let's Build the Best Day Ever! LEGO Friends Workshop";
  const source = { title, startsAt: "2027-01-16T09:00:00-08:00", cityKey: "sunnyvale" };
  const { url } = normalizeInboundEventPresentation(source);
  assert.equal(url, "https://anc.apm.activecommunities.com/sunnyvaleactivities/activity/search/detail/2576?onlineSiteId=0");
  const listing = {
    date: "2027-01-16", title, url, cost: null, kidFriendly: false,
    blurb: "Watch your kids build LEGO snowy hideouts, holiday scenes and character hangouts at this hands-on workshop.",
  };
  const verified = applyVerifiedEventFacts(listing);
  assert.equal(verified.cost, "paid");
  assert.equal(verified.kidFriendly, true);
  assert.equal(verified.audienceAge, "kids");
  assert.equal(verified.registration, "required");
  assert.equal(verified.venue, "Sunnyvale Recreation Center");
  assert.match(verified.attendanceNote, /Ages 5–8.*Neighborhood Room/);
  assert.equal(verified.blurb, "Kids build LEGO snowy hideouts, holiday scenes and character hangouts at this hands-on workshop.");
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  assert.equal(applyVerifiedEventFacts({ ...listing, registration: "full" }).registration, "full");
  assert.equal(normalizeInboundEventPresentation({ ...source, startsAt: "2027-01-23T09:00:00-08:00" }).url, "");
});

test("the museum robotics demo appears in the kids filter", () => {
  const listing = {
    date: "2027-01-10", url: "https://www.cdm.org/event/ftc-team-kronos-robotics/",
    title: "FTC Kronos Robotics Demonstration", kidFriendly: false, audienceAge: "all",
  };
  assert.deepEqual(applyVerifiedEventFacts(listing), {
    ...listing, title: "FTC Team Kronos Robotics", kidFriendly: true,
  });
  const otherDate = { ...listing, date: "2027-01-17" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the March 14 Kepler's title uses the speaker's verified surname", () => {
  const event = {
    date: "2027-03-14",
    url: "https://www.keplers.org/upcoming-events-internal/harding-blanchard",
    title: "Sara Blanchard and Kelli Harding with Esther Wojkicki",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.title, "Sara Blanchard and Kelli Harding with Esther Wojcicki");
  assert.equal(applyVerifiedEventFacts(corrected), corrected);
  const differentDate = { ...event, date: "2027-03-15" };
  assert.equal(applyVerifiedEventFacts(differentDate), differentDate);
});

test("Rachel Rader's workshop and Community Night retain their separate admission terms", () => {
  const classListing = {
    date: "2027-02-17", url: "https://bagi.org/blogs/visiting-artists/rachel-rader-pattern-play-polish", cost: null,
  };
  const communityNight = {
    date: "2027-02-19", url: "https://bagi.org/products/rachel-rader-community-night", cost: null,
  };
  assert.deepEqual(applyVerifiedEventFacts(classListing), {
    ...classListing, cost: "paid", costNote: "$950 for the five-day class.", registration: "required",
    attendanceNote: "Ages 16 and up.",
  });
  assert.deepEqual(applyVerifiedEventFacts(communityNight), {
    ...communityNight, cost: "free", registration: "required",
  });
  const closed = { ...classListing, cost: "paid", costNote: "$900", registration: "closed" };
  assert.deepEqual(applyVerifiedEventFacts(closed), { ...closed, attendanceNote: "Ages 16 and up." });
  const otherDate = { ...communityNight, date: "2027-02-20" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the SCU calendar's MLK Day planting uses Boggini Park in San José", () => {
  const event = {
    id: "scu-1f8f8210ad69006a", date: "2027-01-18", city: "santa-clara", address: "",
  };
  for (const venue of [
    "Boggin Park (Remington Way and Millbrook Drive)",
    "Boggin Park - Remington Way & Millbrook Drive",
  ]) {
    const corrected = applyVerifiedEventFacts({ ...event, venue });
    assert.deepEqual(corrected, {
      ...event, venue: "Boggini Park",
      address: "Remington Way & Millbrook Drive, San Jose, CA 95148", city: "san-jose",
    });
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
  const relocated = { ...event, venue: "Another park" };
  assert.equal(applyVerifiedEventFacts(relocated), relocated);
});

test("the two remaining Santana Row snow showers name Park Valencia", () => {
  const event = {
    source: "Santana Row",
    url: "https://santanarow.com/event/snow-showers/",
    title: "Snow Showers",
    venue: "Santana Row",
    description: "Snow showers and holiday music take place in Park Valencia.",
    blurb: "Watch snow fall over Santana Row's shops and restaurants at a North Pole-themed celebration in San Jose.",
  };
  for (const date of ["2026-12-26", "2026-12-29"]) {
    const corrected = applyVerifiedEventFacts({ ...event, date });
    assert.equal(corrected.blurb, "Catch snow showers and holiday music in Park Valencia, in front of Maggiano's.");
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
  const changedLocation = { ...event, date: "2026-12-26", description: "Snow showers outside the cinema." };
  assert.equal(applyVerifiedEventFacts(changedLocation), changedLocation);
});

test("Happy Hollow's December 31 listing uses the zoo's event page and hours", () => {
  const event = {
    date: "2026-12-31", title: "Noon Year's Eve Celebration at Happy Hollow",
    source: "City Newsletter", city: "san-jose", venue: "Happy Hollow Park & Zoo",
    time: "11:00 AM", endTime: null,
    address: "Happy Hollow Park & Zoo, San José",
    url: "https://www.sanjoseca.gov/news-stories/city-calendar",
    description: "A New Year's party for kids with games, crafts, special entertainment, and a countdown to noon with an eco-friendly confetti cannon blast.",
    blurb: "Kids can play games, make crafts, and enjoy special entertainment. Count down to noon with a blast from an eco-friendly confetti cannon.",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.url, "https://happyhollow.org/noon-years-eve/");
  assert.equal(corrected.endTime, "1:30 PM");
  assert.equal(corrected.address, "748 Story Rd, San Jose, CA 95112");
  assert.match(corrected.description, /a countdown to noon with a disco ball drop and a burst of paper confetti/);
  assert.match(corrected.blurb, /Count down to noon with a disco ball drop and a burst of paper confetti/);
  assert.deepEqual(polishReviewedEventCopy(corrected), {
    ...corrected,
    description: "This New Year's party for kids features games, crafts, and special entertainment. The countdown to noon ends with a disco ball drop and a burst of paper confetti.",
  });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  assert.equal(applyVerifiedEventFacts({ ...event, endTime: "2:00 PM" }).endTime, "2:00 PM");

  const refreshed = applyVerifiedEventFacts({
    ...event,
    venue: "Picnic Basket Patio",
    address: "Picnic Basket Patio, Happy Hollow Park & Zoo, 1300 Senter Road, San Jose, CA 95112",
    category: "arts",
    url: corrected.url,
    endTime: "1:30 PM",
  });
  assert.equal(refreshed.venue, "Happy Hollow Park & Zoo");
  assert.equal(refreshed.address, "748 Story Rd, San Jose, CA 95112");
  assert.equal(refreshed.category, "family");
  assert.deepEqual(applyVerifiedEventFacts(refreshed), refreshed);

  const rescheduled = { ...event, time: "10:00 AM" };
  assert.equal(applyVerifiedEventFacts(rescheduled), rescheduled);
});

test("Evergreen's January 5 Vietnamese computer-help session is online", () => {
  const event = {
    date: "2027-01-05",
    url: "https://sjpl.bibliocommons.com/v2/events/6b04a349f018c30033451454",
    venue: "Evergreen Library", address: "2635 Aborn Rd San Jose", registration: "required",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.deepEqual(corrected, { ...event, virtual: true, venue: "Online (Zoom)", address: "" });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const other = { ...event, date: "2027-01-06" };
  assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("San Jose Jazz keeps the opening sets separate from the January and February jams", () => {
  const occurrences = [
    ["2027-01-15", "sjz-break-room-jazz-jam-5"],
    ["2027-02-05", "sjz-break-room-jazz-jam-4"],
  ];
  for (const [date, slug] of occurrences) {
    const event = {
      date, url: `https://sanjosejazz.org/events/${slug}/`,
      source: "San Jose Jazz", time: "5:20 PM", endTime: null, cost: null,
    };
    const corrected = applyVerifiedEventFacts(event);
    assert.equal(corrected.cost, "free");
    assert.equal(corrected.time, "5:20 PM");
    assert.equal(corrected.endTime, "9:00 PM");
    assert.match(corrected.description, /jazz jam runs from 7 to 9 PM/);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

    const unreviewedDate = { ...event, date: "2027-03-05" };
    assert.deepEqual(applyVerifiedEventFacts(unreviewedDate), unreviewedDate);
  }
});

test("San Jose Jazz lists the Boss Guitars classes as education with free registration", () => {
  const event = {
    date: "2027-01-16", url: "https://sanjosejazz.org/events/guitar-master-class-peter-bernstein/",
    time: "12:00 PM", category: "music", cost: null, blurb: "Catch a midday set.",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.time, "12:00 PM");
  assert.equal(corrected.category, "education");
  assert.equal(corrected.cost, "free");
  assert.equal(requiresAdvanceRegistration(corrected), true);
  assert.match(corrected.blurb, /Peter Bernstein in a free masterclass/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
});

test("San Jose Jazz keeps the prices attached to the individual set pages", () => {
  const event = { date: "2027-01-23", venue: "SJZ Break Room", source: "San Jose Jazz", cost: null };
  const first = { ...event, url: "https://sanjosejazz.org/events/ken-okada-group-ft-yoyoka-3/" };
  const second = { ...event, url: "https://sanjosejazz.org/events/ken-okada-group-ft-yoyoka-4/" };
  assert.equal(applyVerifiedEventFacts(first).costNote, "$32.20 including fees");
  assert.equal(applyVerifiedEventFacts(second).costNote, "$27 including fees");

  const madsTolling = {
    ...event,
    date: "2027-01-29",
    url: "https://sanjosejazz.org/events/mads-tolling-mads-men/",
  };
  assert.equal(applyVerifiedEventFacts(madsTolling).costNote, "$32.20 including fees");

  const newerPrice = { ...second, cost: "paid", costNote: "$30 including fees" };
  assert.equal(applyVerifiedEventFacts(newerPrice).costNote, newerPrice.costNote);
});

test("the Campbell Library portraits use the exact occurrence and adult audience", () => {
  const newsletter = {
    id: "inbound-230c3ad64d48b040",
    source: "City Newsletter",
    title: "Caricature Holiday Portraits",
    date: "2026-12-21",
    url: "https://sccl.bibliocommons.com/v2/events?startDate=2026-12-14&endDate=2026-12-31&locations=CA",
    address: "Campbell Library",
    audienceAge: "all",
  };

  const corrected = applyVerifiedEventFacts(newsletter);
  assert.equal(corrected.url, "https://sccl.bibliocommons.com/events/6aeb6aa79dbc2b002c935539");
  assert.equal(corrected.endTime, "8:00 PM");
  assert.equal(corrected.address, "77 Harrison Ave., Campbell, CA 95008");
  assert.equal(corrected.audienceAge, "adult");
  assert.match(corrected.attendanceNote, /Community Room/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const otherListing = { ...newsletter, id: "other-newsletter-listing" };
  assert.deepEqual(applyVerifiedEventFacts(otherListing), otherListing);
});

test("Saratoga's native plant talk surfaces conflicting signup instructions", () => {
  const event = {
    date: "2027-01-25", url: "https://sccl.bibliocommons.com/v2/events/6b247f133c44772f5f56fec3",
    registration: "required", registrationClosesBy: "2027-01-26T03:00:00.000Z",
    description: "California's biodiversity is unparalleled and its botanical treasures are worth exploring the year round. "
      + "Ger Erickson compares Bay Area native plants. Registration is not required to attend, but if you would like a reminder to be sent to you a day or two before the event, please register.",
  };
  const updated = applyVerifiedEventFacts(event);
  assert.equal(updated.description, "Ger Erickson compares Bay Area native plants.");
  assert.equal(updated.registration, null);
  assert.equal(updated.registrationClosesBy, null);
  assert.equal(requiresAttendanceConfirmation(updated), true);
  assert.match(updated.attendanceNote, /only for reminders.*as required.*Saratoga Library/);
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);

  const clarified = { ...event, description: "Register in advance for the native plant talk." };
  assert.deepEqual(applyVerifiedEventFacts(clarified), clarified);
});

test("the January Sunnyvale climate roundtable links to the county's RSVP form", () => {
  const event = {
    source: "City Newsletter", city: "sunnyvale", date: "2027-01-16",
    title: "Climate Roundtable: Against the Current, Ahead of the Curve",
    venue: "Silicon Valley Clean Energy Headquarters", url: "",
  };
  assert.equal(applyVerifiedEventFacts(event).url,
    "https://docs.google.com/forms/d/e/1FAIpQLSdfSk0QvuTTmUqLj5vjYgtNPGEN_HQ8vHroTbKdd9cuYPh7lw/viewform");

  const rescheduled = { ...event, date: "2027-01-23" };
  assert.deepEqual(applyVerifiedEventFacts(rescheduled), rescheduled);
  const withSource = { ...event, url: "https://example.org/updated-roundtable" };
  assert.deepEqual(applyVerifiedEventFacts(withSource), withSource);
});

test("the January D3 awards ceremony links to the public copy of the county newsletter", () => {
  const event = {
    source: "City Newsletter", city: "san-jose", date: "2027-01-11",
    title: "D3 Presidential Award Ceremony", venue: "Isaac Newton Senter Auditorium", url: "",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.url, "https://civiccause.com/official-newsletters/90127414-5f5e-4a59-a925-69197b7a5a8c");
  assert.equal(corrected.registration, undefined);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  for (const changes of [{ date: "2027-01-12" }, { url: "https://example.org/updated-ceremony" }]) {
    const different = { ...event, ...changes };
    assert.deepEqual(applyVerifiedEventFacts(different), different);
  }
});

test("the retired Lexington Reservoir listing resolves to the verified museum opening", () => {
  const stale = {
    id: "inbound-95ef77b0307082ee", source: "City Newsletter", city: "los-gatos",
    title: "History of the Lexington Reservoir", venue: "New Museum Los Gatos",
    date: "2027-06-18", time: "10:00 AM", url: "https://www.numulosgatos.org/exhibitions-2/belle-yang",
    description: "An older description from the newsletter.",
  };
  const corrected = applyVerifiedEventFacts(stale);
  assert.equal(corrected.date, "2027-06-25");
  assert.equal(corrected.displayDate, "Fri, Jun 25");
  assert.equal(corrected.url, "https://www.numulosgatos.org/exhibitions-2/lexington");
  assert.match(corrected.description, /Reception Gallery.*November 27/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const belleYang = { ...stale, title: "Belle Yang: Between Memory and Becoming" };
  assert.deepEqual(applyVerifiedEventFacts(belleYang), belleYang);

  const today = "2026-12-20";
  const ledger = retireSlugs({}, [stale], [corrected], today);
  const { redirects } = resolveRetired(ledger, [corrected], [], today);
  assert.equal(redirects.get("2027-06-18-history-of-the-lexington-reservoir"),
    "2027-06-25-history-of-the-lexington-reservoir");
});

test("Stanford's January 6 online panel keeps the organizer's registration and category", () => {
  const webinar = {
    source: "Stanford Events", date: "2027-01-06", virtual: true, category: "arts",
    url: "https://events.stanford.edu/event/whodecideswhatgoodlookslike",
    description: 'Join us on January 6th 12-1 PM PT for a panel discussion entitled, "Who decides what good looks like?',
  };
  const corrected = applyVerifiedEventFacts(webinar);
  assert.equal(corrected.category, "education");
  assert.equal(corrected.cost, "free");
  assert.equal(corrected.registration, "required");
  assert.match(corrected.description, /Spring Health, Vals AI and Beth Israel Deaconess Medical Center/);
  assert.match(corrected.attendanceNote, /Zoom/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  assert.equal(applyVerifiedEventFacts({ ...webinar, registration: "full" }).registration, "full");
});

test("January 5 Stanford rooms and signup instructions stay with the verified occurrence", () => {
  const seminar = (slug, venue) => ({
    source: "Stanford Events", date: "2027-01-05", url: "https://events.stanford.edu/event/" + slug, venue,
  });
  const book = seminar("carlos-alonso-nugent-imagined-environments-the-making-of-the-borderlands", "Building 360");
  const talk = seminar("convenient-morality-public-opinion-on-wartime-conduct-nivedita-jhunjhunwala", "Encina Hall");
  const rounds = seminar("copy-of-pediatric-grand-rounds-cme-precision-behavioral-science-examples-from-pediatric-type-1-diabetes", "Center for Academic Medicine");
  assert.equal(applyVerifiedEventFacts(book).cost, "free");
  assert.equal(applyVerifiedEventFacts({ ...book, cost: "paid" }).cost, "paid");
  assert.match(applyVerifiedEventFacts(book).attendanceNote, /CCSRE Conference Room.*RSVP/);
  assert.match(applyVerifiedEventFacts(talk).attendanceNote, /William J\. Perry Conference Room.*in person/);
  assert.match(applyVerifiedEventFacts(rounds).attendanceNote, /Grand Rounds Room or register.*Zoom/);
  assert.match(applyVerifiedEventFacts(rounds).onlineUrl, /^https:\/\/stanford\.zoom\.us\/webinar\/register\//);
  assert.equal(applyVerifiedEventFacts({ ...rounds, onlineUrl: "https://example.org/new" }).onlineUrl, "https://example.org/new");
  for (const event of [book, talk, rounds]) {
    const result = applyVerifiedEventFacts(event);
    assert.equal(result.registration, undefined);
    assert.deepEqual(applyVerifiedEventFacts(result), result);
    for (const change of [{ date: "2027-01-12" }, { venue: "Elsewhere" }, { virtual: true }]) {
      const changed = { ...event, ...change };
      assert.deepEqual(applyVerifiedEventFacts(changed), changed);
    }
  }
});

test("the January 4 Stanford energy seminar repairs the cached STEER spelling", () => {
  const event = { date: "2027-01-04", url: "https://events.stanford.edu/event/stanford-energy-seminar-jan042027",
    blurb: "Hear Nicholas Siemons of Steer present on batteries." };
  assert.equal(applyVerifiedEventFacts(event).blurb, "Hear Nicholas Siemons of STEER present on batteries.");
  assert.equal(applyVerifiedEventFacts({ ...event, date: "2027-01-11" }).blurb, event.blurb);
});

test("SJSU's February 17 home softball game fills only a missing, city-only or campus-wide venue", () => {
  const event = { source: "SJSU Events", date: "2027-02-17", time: "5:00 PM", city: "san-jose",
    url: "https://events.sjsu.edu/event/softball-san-jose-state-vs-pacific-9985", address: "", venue: null };
  for (const venue of [null, "San Jose, Calif.", "San Jose State University"]) {
    const result = applyVerifiedEventFacts({ ...event, venue });
    assert.equal(result.venue, "Spartan Softball Complex");
    assert.deepEqual(applyVerifiedEventFacts(result), result);
  }
  for (const change of [{ venue: "New location" }, { address: "123 Main St" }, { virtual: true },
    { time: "4:00 PM" }, { date: "2027-02-18" }, { city: "palo-alto" }]) {
    const changed = { ...event, ...change };
    assert.deepEqual(applyVerifiedEventFacts(changed), changed);
  }
});

test("NUMU workshop fees and age limits keep their own registration rules, including the tin class's separate wine age", () => {
  for (const [date, page, time, endTime, description] of [
    ["2027-01-31", "collage-bag", "1:00 PM", "3:00 PM", "Ages 16+; $80 general, $75 members."],
    ["2027-02-11", "tin-mobile", "6:00 PM", "7:30 PM", "$75 general, $65 members; includes a glass of wine for those 21+."],
    ["2027-02-28", "bookmaking", "11:00 AM", "2:00 PM", "Ages 10+; participants under 15 must be accompanied by a ticketed adult; $75 general, $65 members."],
    ["2027-03-14", "local-landscape", "12:00 PM", "3:00 PM", "$110 general, $100 members."],
  ]) {
    const row = { source: "City Newsletter", date, time, endTime, description, city: "los-gatos",
      url: "https://www.numulosgatos.org/events/" + page, venue: "New Museum Los Gatos (NUMU)",
      address: "New Museum Los Gatos (NUMU), Los Gatos", cost: null };
    const result = applyVerifiedEventFacts(row);
    assert.equal(result.cost, "paid");
    assert.equal(result.registration, "required");
    assert.equal(result.audienceAge, "all");
    assert.equal(result.kidFriendly, page === "bookmaking");
    assert.match(result.attendanceNote, page === "bookmaking" ? /10 and up.*under 15.*ticketed adult/ : /16 and up/);
    assert.equal(result.address, "106 E. Main Street, Los Gatos, CA 95030");
    assert.deepEqual(applyVerifiedEventFacts(result), result);
    for (const change of [{ date: "2027-04-01" }, { time: "8:00 AM" }, { cost: "free" },
      { description: description + " Ages 18+." }, { description: description + " No registration required." }]) {
      const updated = { ...row, ...change };
      assert.deepEqual(applyVerifiedEventFacts(updated), updated);
    }
    for (const registration of ["full", "closed"]) {
      assert.equal(applyVerifiedEventFacts({ ...row, registration }).registration, registration);
    }
  }
});

test("the December 18 District 3 bulletin keeps the pet visit separate from general Santa hours and identifies both library rooms", async () => {
  const { polishDescription } = await import("../../../scripts/generate-events.mjs");
  const rows = [
    {
      id: "inbound-c482a6fa5cf456cd", title: "Crafting with Cops", date: "2026-12-19",
      time: "9:00 AM", endTime: "11:00 AM", venue: "Milpitas Police Department Community Room",
      city: "milpitas", address: "Milpitas Police Department Community Room",
      category: "community", description: "Holiday crafting event hosted at the Milpitas Police Department Community Room.",
    },
    {
      id: "inbound-b4d4d4ba7b63c6b3", title: "Meet & Greet Santa Claus for Pets", date: "2026-12-20",
      time: "10:30 AM", endTime: "3:00 PM", venue: "Downtown San José",
      city: "san-jose", address: "Downtown San José, 194 S. Market St., San Jose",
      category: "community", description: "Pets can meet and take photos with Santa Claus in downtown San José.",
    },
    {
      id: "inbound-89b3ff6086d5fc29", title: "San Pedro Square Market Holiday Craft Fair", date: "2026-12-19",
      time: "2:00 PM", endTime: "6:00 PM", venue: "San Pedro Square Market",
      city: "san-jose", address: "San Pedro Square Market, 87 N. San Pedro St., San José",
      category: "market", description: "Holiday craft fair in downtown San José at San Pedro Square Market.",
    },
    {
      id: "inbound-fbd827ab7e3d36e3", title: "Beaded Snowflake Making", date: "2026-12-21",
      time: "4:00 PM", endTime: "5:00 PM", venue: "Sunnyvale Public Library",
      city: "sunnyvale", address: "Sunnyvale Public Library",
      category: "community", description: "Library craft program where participants make beaded snowflakes.",
    },
    {
      id: "inbound-8b81f143b1565a3e", title: "Winter Magic Show", date: "2026-12-21",
      time: "5:00 PM", endTime: "6:00 PM", venue: "Lakewood Branch Library and Learning Center",
      city: "sunnyvale", address: "Lakewood Branch Library and Learning Center, Sunnyvale",
      category: "education", description: "Winter-themed magic show at the Lakewood Branch Library.",
    },
  ].map(event => ({ ...event, source: "City Newsletter", url: "", cost: null }));
  const [crafts, pets, fair, beads, magic] = rows.map(row => applyVerifiedEventFacts(row));
  assert.match(crafts.sourceNote, /Otto Lee/);
  assert.equal(crafts.url, "https://nextdoor.com/agency-post/ca/milpitas/milpitas-police-department/crafting-with-the-cops-529682946/");
  assert.equal(crafts.category, "arts");
  assert.match(fair.url, /^https:\/\/sfomo\.org\/event\/holiday-craft-fair/);
  assert.equal(pets.venue, "Santa's House at Christmas in the Park");
  assert.equal(pets.endTime, "12:00 PM");
  assert.equal(pets.url, "https://christmasinthepark.com/programs/santa-visits/");
  assert.match(pets.attendanceNote, /30 minutes early/);
  assert.equal(beads.title, "Beaded Snowflakes");
  assert.equal(beads.venue, "Sunnyvale Main Library, Program Room");
  assert.equal(beads.category, "arts");
  assert.match(beads.description, /grades K–8/);
  assert.equal(beads.blurb, beads.description);
  assert.equal(magic.venue, "Lakewood Branch Library, Program Room");
  assert.equal(magic.category, "family");
  for (const show of [beads, magic]) {
    assert.equal(show.kidFriendly, true);
    assert.equal(show.registration, "none");
    assert.match(show.attendanceNote, /room fills/);
    const cached = { ...show, description: polishDescription(show.description), blurb: "Old listing" };
    assert.deepEqual(applyVerifiedEventFacts(cached), show);
  }
  for (const row of rows) {
    const result = applyVerifiedEventFacts(row);
    assert.deepEqual(applyVerifiedEventFacts(result), result);
    for (const change of [{ id: "other" }, { source: "Other" }, { time: "7:00 PM" }, { endTime: "8:00 PM" },
      { url: "https://example.org/updated" }, { description: "Moved to next month." },
      { address: "New location" }, { registration: "required" }, { cost: "paid" }]) {
      const updated = { ...row, ...change };
      assert.deepEqual(applyVerifiedEventFacts(updated), updated);
    }
  }
});

test("Mojo Brookzz retains his stage name and uses Brooks in his full name at both Civic shows", () => {
  const url = "https://www.sanjose.org/theaters/events/mojo-brookzz-outta-pocket-tour";
  for (const [time, ticketId] of [["7:00 PM", "1C006553991FB623"], ["9:45 PM", "1C0065677CAD3FF8"]]) {
    const show = {
      source: "San Jose Theaters", title: "Mojo Brookzz: Outta Pocket Tour", venue: "San Jose Civic",
      date: "2027-02-05", time, url, description: "See Dyon “Mojo” Brookzz live.",
      blurb: 'Comedian Dyon "Mojo" Brookzz performs as Mojo Brookzz.',
    };
    const corrected = applyVerifiedEventFacts(show);
    assert.deepEqual(corrected, {
      ...show, description: "See Dyon “Mojo” Brooks live.",
      blurb: 'Comedian Dyon "Mojo" Brooks performs as Mojo Brookzz.',
    });
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    assert.deepEqual(applyVerifiedEventFacts({ ...show, date: "2027-02-06" }), { ...show, date: "2027-02-06" });
    const ticket = applyVerifiedEventFacts({
      ...show, source: "Ticketmaster",
      url: `https://www.ticketmaster.com/mojo-brookzz-outta-pocket-tour-san-jose-california-02-05-2027/event/${ticketId}`,
    });
    assert.equal(ticket.blurb, corrected.blurb);
    assert.equal(ticket.occurrenceEvidence.time, time);
  }
});

test("Bascom LEGO and Alum Rock English flag signup conflicts using each session's own instructions", () => {
  for (const [id, title, venue, description, cutoff, closing] of [
    ["6a85eaec69166f088b934e2f", "LEGO Fun!", "Bascom Library", "Registration recommended but not required.", "2026-12-20T22:00:00.000Z", "2 PM"],
    ["6a3f10cc4407827f8aa7ada6", "Basic English Level 1", "Alum Rock Library", "Registration requested, but not required.", "2026-12-20T23:00:00.000Z", "3 PM"],
    ["6a88a8afb2047800299484a7", "Basic English Level 0", "Alum Rock Library", "Registration requested, but not required.", null, null],
  ]) {
    const event = {
      source: "San Jose Public Library", title, venue, date: "2026-12-20",
      url: 'https://sjpl.bibliocommons.com/events/' + id, description: "Free. " + description,
      registration: "required", registrationClosesBy: cutoff, attendanceNote: "Room B.",
    };
    const result = applyVerifiedEventFacts(event);
    assert.ok(requiresAttendanceConfirmation(result));
    assert.equal(registrationLabel(result), "");
    assert.equal(result.registrationClosesBy, null);
    assert.equal(result.description, "Free.");
    assert.match(result.attendanceNote, /^Room B\. .*requires registration.*optional/);
    assert.ok(result.attendanceNote.includes(venue));
    if (closing) assert.ok(result.attendanceNote.includes(closing));
    else assert.doesNotMatch(result.attendanceNote, /closes/);
    assert.deepEqual(applyVerifiedEventFacts(result), result);

    const next = applyVerifiedEventFacts({ ...event, date: "2027-01-17",
      url: "https://sjpl.bibliocommons.com/v2/events/0123456789abcdef01234567" });
    assert.ok(requiresAttendanceConfirmation(next));
    assert.doesNotMatch(next.attendanceNote, /closes/);
    for (const change of [
      { registration: "closed" }, { registration: "full" }, { registration: "appointment-only" },
      { registration: "none" }, { description: "Registration is required." }, { venue: "Another Library" },
      { attendanceNote: "The session is now full." }, { attendanceNote: "No walk-ins." },
      { attendanceNote: "Registration has closed." }, { attendanceNote: "You must register." },
      { url: "https://example.org/events/" + id }, { source: "Other library" }, { virtual: true },
    ]) {
      const updated = { ...event, ...change };
      assert.equal(applyVerifiedEventFacts(updated), updated);
    }
  }
});

test("Alviso STEM Sundays show desk signup on the card only when this session specifies it", () => {
  const event = {
    source: "San Jose Public Library", title: "STEM Sundays: Experiment with Gravity", venue: "Alviso Library",
    url: "https://sjpl.bibliocommons.com/events/69c588e69057005337d09002", date: "2026-12-20",
    registration: "required",
    description: "In-person registration required. Participants can register for the program 30 minutes prior to start of program at information desk. 20 seats total.",
  };
  for (const description of [
    event.description,
    "In-person registration required. Participants can register for the program 30 minutes prior to the start of the program at the information desk.",
    "In-person registration is required. Sign up at the information desk 30 minutes before the program starts.",
  ]) {
    const result = applyVerifiedEventFacts({ ...event, description });
    assert.equal(registrationLabel(result), "Register in person");
    assert.match(result.attendanceNote, /information desk 30 minutes before/);
    assert.deepEqual(applyVerifiedEventFacts(result), result);
  }
  for (const change of [
    { registration: "full" }, { registration: "closed" }, { registrationClosesBy: "2026-12-19T20:00:00Z" },
    { venue: "Another Library" }, { description: event.description.replace("30", "15") },
    { description: "Registration required. Sign up online." },
  ]) {
    const updated = { ...event, ...change };
    assert.equal(applyVerifiedEventFacts(updated), updated);
  }
});

test("Seven Trees and Willow Glen distinguish registration forms from conflicting program instructions", () => {
  const workshops = [
    {
      title: "The GreenRoots Collective: Environmental Technology Workshops", venue: "Seven Trees Library",
      date: "2026-12-18", url: "https://sjpl.bibliocommons.com/events/6b04d05e92dc1500457ce9d8",
      registrationClosesBy: "2026-12-19T00:15:00.000Z", description: "Ages: 6-12 Registration Recommended!",
      reviewed: "For ages 6–12. Registration recommended.", note: /requires signup.*recommends.*Seven Trees Library/,
    },
    {
      title: "1 on 1 Tech Assistance", venue: "Willow Glen Library",
      date: "2026-12-19", url: "https://sjpl.bibliocommons.com/v2/events/68df10f9023ff328007ce8e4",
      registrationClosesBy: "2026-12-18T18:00:00.000Z", description: "Participants are encouraged to pre-register, however drop-ins are also considered.",
      reviewed: "The library encourages advance registration when spots are available. Drop-ins are also considered.",
      note: /requires registration.*may consider drop-ins.*Willow Glen Library/,
    },
  ];
  for (const { reviewed, note, ...session } of workshops) {
    const raw = { ...session, source: "San Jose Public Library", registration: "required", attendanceNote: "Room B." };
    const next = { ...raw, url: raw.url.replace(/[a-f0-9]{24}$/, "0123456789abcdef01234567"), date: "2027-01-08",
      title: raw.title.replace("1 on 1", "1-on-1"), description: reviewed };
    for (const event of [raw, next]) {
      const result = applyVerifiedEventFacts(event);
      assert.equal(registrationLabel(result), "");
      assert.equal(result.registrationClosesBy, null);
      assert.ok(requiresAttendanceConfirmation(result));
      assert.match(result.attendanceNote, /^Room B\. /);
      assert.match(result.attendanceNote, note);
      assert.deepEqual(applyVerifiedEventFacts(result), result);
      for (const registration of ["full", "closed"]) {
        const booked = applyVerifiedEventFacts({ ...event, registration });
        assert.equal(booked.registration, registration);
        assert.equal(booked.registrationClosesBy, event.registrationClosesBy);
        assert.deepEqual(applyVerifiedEventFacts(booked), booked);
      }
      for (const update of [
        { description: "Registration is required." }, { registration: "none" }, { venue: "Another Library" },
        { source: "Another calendar" }, { url: "https://example.org/events/0123456789abcdef01234567" },
      ]) {
        const revised = { ...event, ...update };
        assert.equal(applyVerifiedEventFacts(revised), revised);
      }
    }
  }
});

test("Seven Trees Mahjong cards keep the conditional drop-in policy beside the current signup state", () => {
  const session = {
    title: "Mahjong Club", source: "San Jose Public Library", venue: "Seven Trees Library",
    date: "2026-12-17", url: "https://sjpl.bibliocommons.com/events/6a3dafd3c52cdc3600eceb7a",
    registration: "full", attendanceNote: "Quiet Study Room.",
  };
  for (const description of ["Registration required. Drop-ins welcome depending on space.",
    "Advance registration is required to reserve a spot. Drop-ins are welcome if space is available."]) {
    const result = applyVerifiedEventFacts({ ...session, description });
    assert.equal(registrationLabel(result), "Registration full");
    assert.equal(result.attendanceNote, "Quiet Study Room. The library allows drop-ins if space is available.");
    assert.deepEqual(applyVerifiedEventFacts(result), result);
  }
  const changed = { ...session, description: "Registration required. No drop-ins." };
  assert.equal(applyVerifiedEventFacts(changed), changed);
});

test("Joyce Ellington's pre-opening screening time stays out of backfill until the library corrects it", async () => {
  const { isEventTimeBackfillCandidate } = await import("../../../scripts/generate-events.mjs");
  const event = {
    date: "2026-12-19", url: "https://sjpl.bibliocommons.com/events/6ada5bb7de300e00451c288c",
    category: "education", time: "8:00 AM", endTime: "4:30 PM",
    description: "This movie runs for 105 minutes. Learn more about the move on Imbd. No registration required.",
  };
  const listing = applyVerifiedEventFacts(event);
  assert.deepEqual([listing.time, listing.endTime, listing.category], [null, null, "arts"]);
  assert.equal(isEventTimeBackfillCandidate(listing), false);
  assert.match(listing.attendanceNote, /Confirm the screening time/);
  assert.equal(listing.description, "This movie runs for 105 minutes. No registration required.");
  assert.deepEqual(applyVerifiedEventFacts(listing), listing);
  const corrected = applyVerifiedEventFacts({ ...event, time: "2:00 PM" });
  assert.equal(corrected.time, "2:00 PM");
  assert.equal(corrected.attendanceStatus, undefined);
});

test("Willow Glen's December 17 English class keeps its published signup closure in both languages", () => {
  const lesson = "Practica la lectura de textos sencillos y la escritura de oraciones básicas para usar el inglés con más confianza.";
  const reviewedLesson = "Lee textos sencillos y escribe oraciones básicas para ganar confianza al usar el inglés.";
  const event = {
    source: "San Jose Public Library", venue: "Willow Glen Library", date: "2026-12-17",
    url: "https://sjpl.bibliocommons.com/events/6acaac1fe8cf1c005cb124a3", registration: "required",
    attendanceNote: "Register now—space is limited! Registration required.",
    description: "Learn English. Registration required. " + lesson + " ¡Inscríbete ahora! ¡El cupo es limitado! Se requiere y registración previa.",
  };
  const publish = e => polishReviewedEventCopy(applyVerifiedEventFacts(e));
  const result = publish(event);
  assert.equal(registrationLabel(result), "Registration closed");
  assert.ok(isRegistrationClosedForDay(result, event.date));
  assert.equal(result.attendanceNote, "Registration closed on November 19.");
  assert.equal(result.description, "Learn English. Registration closed on November 19. " + reviewedLesson + " La inscripción se cerró el 19 de noviembre.");
  assert.deepEqual(publish(result), result);
  assert.deepEqual(publish({
    ...event, attendanceNote: "Space is limited. Registration is required.",
    description: "Learn English. Registration required. " + reviewedLesson + " El cupo es limitado. Debes inscribirte antes de la clase.",
  }), result);
  for (const change of [
    { date: "2026-12-24" },
    { url: "https://sjpl.bibliocommons.com/events/6aea769c377296003a50de3f", venue: "Educational Park Library" },
    { registrationClosesBy: "2026-12-17T18:30:00.000Z" },
    { attendanceNote: "Registration has reopened." },
  ]) {
    const updated = { ...event, ...change };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
});

test("library book sale previews need evidence of used or donated stock", () => {
  const event = {
    source: "San Jose Public Library", title: "Friends of the Village Square Library Lobby Book Sale",
    venue: "Village Square Library", description: "Book sale in the front lobby. Cash only.",
  };
  for (const detail of ["used", "secondhand", "donated"]) {
    const blurb = "Browse " + detail + " books in the library lobby.";
    assert.equal(eventCopyFactConflict(blurb, { ...event, blurb }), "unsupported book sale inventory");
    assert.equal(eventCopyFactConflict(blurb, { ...event, description: blurb }), null);
    assert.equal(eventCopyFactConflict(blurb, { ...event, title: "Book Club" }), null);
  }
  assert.equal(eventCopyFactConflict("Shop the cash-only book sale in the front lobby.", event), null);
  assert.equal(eventCopyFactConflict("Village Square Library hosts a book sale. A different store sells used books.", event), null);
});

test("Joyce Ellington preserves the calendar and play schedule only while their end times differ", () => {
  const event = {
    date: "2026-12-18", title: "Baby Lapsit Storytime", time: "12:15 PM", endTime: "12:45 PM",
    url: "https://sjpl.bibliocommons.com/events/6ac02753de300e004517d2ac",
    description: "Lapsit Storytime: 12:15 to 12:40 p.m. Stay & Play: 12:40 p.m. to 1:15 p.m.",
    attendanceNote: "Space is limited.",
  };
  for (const description of [event.description, event.description.replaceAll(": ", " runs from ")]) {
    const result = applyVerifiedEventFacts({ ...event, description });
    assert.equal(result.endTime, event.endTime);
    assert.equal(result.attendanceStatus, "needs-confirmation");
    assert.match(result.attendanceNote, /^Space is limited\..*12:45 PM.*12:40 PM.*1:15 PM/);
    assert.match(result.attendanceNote, /Confirm the end time with Joyce Ellington Library\.$/);
    const previous = "The library calendar lists a 12:45 PM end time. The program lists storytime until 12:40 PM and Stay & Play until 1:15 PM. Confirm the finish with Joyce Ellington Library.";
    assert.deepEqual(applyVerifiedEventFacts({ ...event, description, attendanceNote: "Space is limited. " + previous }), result);
    assert.deepEqual(applyVerifiedEventFacts(result), result);
  }
  for (const change of [
    { date: "2026-12-25" }, { endTime: "1:15 PM" }, { url: event.url + "0" },
    { description: event.description.replace("1:15", "12:45") },
  ]) {
    const updated = { ...event, ...change };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
});

test("the December adult DIY listing drops only the two outdated project lists", () => {
  const fixture = JSON.parse(readFileSync(new URL("../../../scripts/lib/fixtures/reviewed-event-copy-2026-12-14-late-library.json", import.meta.url)));
  const row = fixture.cases.find(r => r.field === "description" && r.events[0].title.includes("Adult DIY"));
  for (const description of [row.refreshed, row.reviewed]) {
    const event = { ...row.events[0], source: row.source, description };
    const fixed = applyVerifiedEventFacts(event);
    assert.doesNotMatch(fixed.description, /\/26 - |confeti|Confetti/);
    assert.match(fixed.description, /Gratis.*294-1237.*Sala Comunitaria.*Free.*294-1237.*Community Room/);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    for (const change of [{ date: "2026-10-30" }, { description: "12/18/26 - Updated project. Free." }]) {
      const updated = { ...event, ...change };
      assert.deepEqual(applyVerifiedEventFacts(updated), updated);
    }
  }
});

test("library blurbs need evidence for small groups and one-on-one instruction", () => {
  for (const [source, title, venue, description, blurb] of [
    ["Santa Clara County Library", "ESL Conversation Club", "Campbell Library",
      "Practice your English conversation skills at the library. Space is limited. Registration is required.",
      "Practice English with other learners in a small-group library session."],
    ["San Jose Public Library", "ESL Writing Club", "Tully Library",
      "Practice basic writing skills in English with our tutor in a welcoming environment for adult learners.",
      "Practice grammar with a tutor in a small group."],
    ["San Jose Public Library", "Library Tech Help", "Alum Rock Library",
      "Get help from a librarian or watch short videos about using everyday technology.",
      "Get one-on-one help from a librarian."],
  ]) {
    const event = { source, title, venue, description, blurb };
    assert.equal(eventCopyFactConflict(blurb, event), "unsupported library session format");
    assert.equal(eventCopyFactConflict(description, event), null);
    assert.equal(eventCopyFactConflict(blurb, { ...event, description: "Work one-on-one or in small groups." }), null);
    assert.equal(eventCopyFactConflict(blurb, { ...event, source: "City Newsletter" }), null);
    assert.equal(eventCopyFactConflict(title + " meets at the library. A different class offers one-on-one instruction.", event), null);
  }
});

test("East SJ Carnegie's December 17 ocean craft keeps conditional walk-ins after the signup cutoff", () => {
  const raw = {
    title: "Make an Ocean in a Jar", date: "2026-12-17", venue: "East SJ Carnegie Library",
    source: "San Jose Public Library", url: "https://sjpl.bibliocommons.com/events/6b0f0d0f2c76170041d02b52",
    registration: "required", registrationClosesBy: "2026-12-18T00:00:00.000Z",
    description: "Registration is recommended, but walk-ins are welcome if there is space. Supplies are limited.",
  };
  for (const url of [raw.url, raw.url.replace("/events/", "/v2/events/")]) {
    const fixed = applyVerifiedEventFacts({ ...raw, url });
    assert.equal(requiresAdvanceRegistration(fixed), false);
    assert.equal(fixed.registrationClosesBy, null);
    assert.match(fixed.attendanceNote, /recommended.*walk-ins.*if there is space/);
    assert.equal(fixed.description, raw.description);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
  for (const change of [
    { date: "2026-12-18" }, { url: raw.url + "0" }, { venue: "Bascom Library" },
    { registration: "full" }, { registration: "closed" }, { registration: "appointment-only" },
    { attendanceNote: "No walk-ins." }, { attendanceNote: "Registration is now closed." },
    { description: "Registration is recommended." }, { description: raw.description + " This program is full." },
  ]) {
    const updated = { ...raw, ...change };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
});

test("Biblioteca Latinoamericana's ornament meeting follows the stated teen ages over broad catalog tags", () => {
  const raw = {
    date: "2026-12-17", source: "San Jose Public Library", title: "Teens Reach Crafternoon: Ornament Decorating",
    url: "https://sjpl.bibliocommons.com/v2/events/6b11b4cf7241dc0947e61e34",
    sourceAudiences: ["Adults, ages 18+", "Pre-Teens, ages 10-12", "Teens, ages 12-18"], audienceAge: "all",
    description: "With supplies, participants will will be able customize ornaments. This program is specifically for teens ages 13-18.",
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.deepEqual(fixed.sourceAudiences, ["Teens, ages 13-18"]);
  assert.equal(fixed.audienceAge, "kids");
  assert.equal(fixed.kidFriendly, true);
  assert.match(fixed.description, /participants can customize ornaments/);
  assert.ok(fixed.description.includes(fixed.attendanceNote));
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const description of ["This program is specifically for teens ages 14-17.", "All ages welcome."]) {
    const updated = { ...raw, description };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
});

test("Seven Trees spells Teens Reach consistently and does not advertise unsupported drop-off", () => {
  const raw = {
    id: "sjpl-6b19a487c6bedf2beeee7eec", title: "Holiday Wrapping with Seven Trees' TeensReach",
    date: "2026-12-18", venue: "Seven Trees Library", city: "san-jose", time: "4:00 PM",
    source: "San Jose Public Library", url: "https://sjpl.bibliocommons.com/events/6b19a487c6bedf2beeee7eec",
    description: "Join our Teens Reach volunteers at the library. While supplies last.",
    blurb: "Drop off your presents and let Teens Reach volunteers add the finishing touches with holiday wrapping, while supplies last.",
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.equal(fixed.title, "Holiday Wrapping with Seven Trees' Teens Reach");
  assert.match(fixed.blurb, /^Bring your presents.*Teens Reach.*while supplies last/);
  assert.equal(applyVerifiedEventFacts({ ...fixed, blurb: raw.blurb }).blurb, fixed.blurb);
  const updated = { ...fixed, blurb: "Bring up to three gifts." };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  const today = "2026-12-14";
  const ledger = retireSlugs({}, [raw], [fixed], today);
  const { redirects } = resolveRetired(ledger, [fixed], [], today);
  assert.equal(redirects.get("2026-12-18-holiday-wrapping-with-seven-trees-teensreach"),
    "2026-12-18-holiday-wrapping-with-seven-trees-teens-reach");
});

test("Linden Tree's December ornament workshop has a per-child fee on the booking form", () => {
  const raw = {
    date: "2026-12-18", time: "10:30am", source: "Linden Tree Books", venue: "Linden Tree Books",
    title: "Dried Flower Ornament Workshop, ages 8+", cost: null, description: "",
    url: "https://www.lindentreebooks.com/events-calendar/",
  };
  for (const time of [raw.time, "10:30 AM"]) {
    const fixed = applyVerifiedEventFacts({ ...raw, time });
    assert.equal(fixed.cost, "paid");
    assert.match(fixed.costNote, /^\$60 per child/);
    assert.match(fixed.attendanceNote, /workshop form/);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
  for (const change of [{ time: "2:00 PM" }, { date: "2026-12-19" }, { cost: "free" },
    { costNote: "$45" }, { registration: "full" }, { description: "Now free for everyone." }]) {
    const updated = { ...raw, ...change };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
});

test("the January 6 Savvy Bike notice picks up the Chamber's link, closing time and free admission", () => {
  const raw = {
    source: "City Newsletter", city: "campbell", venue: "Savvy Bike", title: "Savvy Bike Ribbon Cutting",
    date: "2027-01-06", time: "1:00 PM", endTime: null, cost: null, url: "",
  };
  const checked = applyVerifiedEventFacts(raw);
  assert.deepEqual(checked, {
    ...raw, endTime: "2:30 PM", cost: "free",
    url: "https://business.campbellchamber.net/events/details/savvy-bike-ribbon-cutting-16574",
  });
  assert.deepEqual(applyVerifiedEventFacts(checked), checked);
  const revised = { ...raw, endTime: "3:00 PM", cost: "paid", registration: "closed" };
  assert.deepEqual(applyVerifiedEventFacts(revised), { ...revised, url: checked.url });
  for (const change of [{ date: "2027-01-07" }, { time: "1:30 PM" }, { venue: "Campbell Park" },
    { title: "Savvy Bike Ride" }, { url: "https://example.org/updated" }, { virtual: true }]) {
    const other = { ...raw, ...change };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("the two January Mission concerts use the campus location and Fever admission terms", () => {
  for (const [slug, time] of [
    ["535475-candlelight-concert-tribute-to-taylor-swift", "5:30 PM"],
    ["535476-candlelight-concert-tribute-to-queen", "7:45 PM"],
  ]) {
    const raw = {
      date: "2027-01-09", source: "Santa Clara University", time, city: "santa-clara",
      url: "https://events.scu.edu/center-for-spirituality-and-faith/event/" + slug,
      venue: "Mission Santa Clara de Asís", cost: "", address: "",
      description: "A quartet plays at Mission Santa Clara de Asís in San José.",
    };
    const checked = applyVerifiedEventFacts(raw);
    assert.equal(checked.description, "A quartet plays at Mission Santa Clara de Asís in Santa Clara.");
    assert.match(checked.address, /500 El Camino Real, Santa Clara/);
    assert.equal(checked.cost, "paid");
    assert.equal(requiresAdvanceRegistration(checked), true);
    assert.match(checked.attendanceNote, /Fever.*8 and up.*adult.*under 16/);
    assert.deepEqual(applyVerifiedEventFacts(checked), checked);
    const updated = applyVerifiedEventFacts({ ...raw, registration: "full", attendanceNote: "Sold out." });
    assert.equal(updated.registration, "full");
    assert.match(updated.attendanceNote, /^Sold out\./);
    for (const change of [{ date: "2027-01-10" }, { venue: "Recital Hall" }, { time: "8:30 PM" }]) {
      const other = { ...raw, ...change };
      assert.deepEqual(applyVerifiedEventFacts(other), other);
    }
  }
});

test("Jiang Yuheng's verified tour survives a ticket-only excerpt or a stale pianist preview", async () => {
  const raw = {
    date: "2027-01-16", title: "Jiang Yuheng", venue: "Center for the Performing Arts",
    url: "https://www.sanjose.org/theaters/events/jiang-yuheng",
    description: "Please Note: A ticketing link is coming soon!",
    attendanceNote: "The venue says a ticket link is coming soon.", cost: null,
  };
  const rows = [raw.url, raw.url + "-0"].flatMap(url => [
    { ...raw, url }, { ...raw, url, blurb: "See pianist Jiang Yuheng perform in a Saturday evening concert." },
  ]);
  await resolveEventBlurbs(rows, { enabled: false });
  for (const checked of rows) {
    assert.match(checked.description, /Cloud9 Waves Music/);
    assert.match(checked.blurb, /singer Jiang Yuheng.*Looking Back Again/);
    assert.equal(checked.attendanceNote, raw.attendanceNote);
    assert.equal(checked.cost, null);
    assert.deepEqual(applyVerifiedEventFacts(checked), checked);
  }
  const updated = { ...raw, description: "Tickets are now on sale.", blurb: "Jiang Yuheng performs in San José." };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
});

test("the January 28 Silicon Valley Reads kickoff puts the exhibit before the panel and signing after it", () => {
  const raw = {
    source: "City Newsletter", city: "cupertino", venue: "Visual & Performing Arts Center",
    title: "Silicon Valley Reads 2027 Kickoff", date: "2027-01-28", time: "7:00 PM",
    endTime: null, cost: null, url: "https://sccl.bibliocommons.com/v2/events/6b133e0314ad16002cb88b6a",
    blurb: "Hear authors Manoush Zomorodi, Anna Johnston, and Silvia Vasquez-Lavado discuss health, wellness, and longevity, then get books signed and see the Euphrat Museum's \"Threads of Resilience\" exhibit beforehand.",
  };
  const checked = applyVerifiedEventFacts(raw);
  assert.equal(checked.cost, "free");
  assert.equal(checked.endTime, "8:30 PM");
  assert.match(checked.attendanceNote, /register/i);
  assert.match(checked.blurb, /Threads of Resilience.*before.*panel.*sign.*afterward/);
  assert.deepEqual(applyVerifiedEventFacts(checked), checked);
  for (const change of [{ date: "2027-01-29" }, { time: "6:30 PM" }, { url: "https://example.org/" },
    { cost: "paid", endTime: "9:00 PM", registration: "closed", attendanceNote: "Registration closed.", blurb: "Updated program." }]) {
    const revised = { ...raw, ...change };
    assert.deepEqual(applyVerifiedEventFacts(revised), revised);
  }
});

test("the December 18 gospel concert uses the choir's guest name and scheduled end", () => {
  const raw = {
    source: "City Newsletter", city: "mountain-view", venue: "Mountain View Center for the Performing Arts",
    date: "2026-12-18", time: "7:30 PM", endTime: null, url: null,
    title: "Oakland Interfaith Gospel Choir's 18th Annual South Bay Holiday Gospel Concert",
    description: "The choir performs holiday gospel favorites, joined by the Southbay Workshop Choir.",
    blurb: "Hear holiday gospel favorites with the Southbay Workshop Choir.",
  };
  const expected = {
    ...raw, endTime: "9:30 PM", cost: "paid", url: "https://tickets.mvcpa.com/eventperformances.asp?evt=798",
    description: "The choir performs holiday gospel favorites with the South Bay Holiday Workshop Choir.",
    blurb: "Hear holiday gospel favorites with the South Bay Holiday Workshop Choir.",
  };
  for (const input of [raw, polishReviewedEventCopy(raw), expected]) {
    assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(input)), expected);
  }
  const revised = { ...expected, endTime: "9:00 PM", description: "The guest choir has changed." };
  assert.deepEqual(applyVerifiedEventFacts(revised), revised);
  for (const other of [{ ...raw, date: "2026-12-19" }, { ...raw, time: "4:00 PM" },
    { ...raw, url: "https://tickets.mvcpa.com/eventperformances.asp?evt=801" }]) {
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("Cupertino's Dilli Haat notice does not establish stalls or activities for 2027", async () => {
  const event = {
    source: "City of Cupertino", date: "2027-06-12", venue: "Memorial Park",
    title: "Dilli Haat Festival", time: "10:00 AM", endTime: "6:00 PM",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Festivals/Dilli-Haat-Festival",
    description: "The Dilli Haat Festival is a City-sponsored event managed by an external organization. For details, visit the event organizer's webpage.",
  };
  const cached = "Browse the festival's market-style stalls and outdoor community programming at this City-sponsored Saturday event, run by an outside organizer.";
  const reviewed = polishReviewedEventCopy({ ...event, blurb: cached });
  const expected = { ...reviewed, blurb: "The city sponsors the Dilli Haat Festival, and an outside organization runs it. Visit the organizer's website for details." };
  for (const input of [event, { ...event, blurb: cached }, reviewed, expected]) {
    const listing = { ...input };
    await resolveEventBlurbs([listing], { enabled: false });
    assert.deepEqual(polishReviewedEventCopy(listing), expected);
  }
  for (const change of [
    { date: "2027-06-13" }, { source: "Another publisher" }, { url: "https://example.org/" },
    { venue: "Another park" }, { description: "The organizer has published the program." },
  ]) {
    const revised = { ...event, ...change };
    assert.deepEqual(applyVerifiedEventFacts(revised), revised);
  }
});

test("Bascom's December 17 HICAP listing uses Sourcewise's appointment line", () => {
  const event = {
    source: "San Jose Public Library", venue: "Bascom Library", date: "2026-12-17",
    title: "Health Insurance Counseling & Advocacy Program (HICAP)",
    url: "https://sjpl.bibliocommons.com/events/6aecc7aff4d1423e2ce5c79a",
    registration: REGISTRATION_APPOINTMENT,
    description: "Free. Registration Required. Please call (408) 350-3239 Monday-Friday between 8 AM and 5 PM to set up a free one-on-one counseling appointment.",
  };
  for (const listing of [event, polishReviewedEventCopy(event)]) {
    const verified = applyVerifiedEventFacts(listing);
    assert.deepEqual(verified, { ...listing, description: listing.description.replace("350-3239", "350-3288") });
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);
    assert.match(polishReviewedEventCopy(verified).description, /350-3288 Monday through Friday between 8 AM and 5 PM/);
  }
  for (const change of [
    { date: "2027-01-21" }, { venue: "Evergreen Library" }, { url: event.url + "1" },
    { description: "Please call (408) 555-0123 to book." }, { description: "Call (408) 350-3239 for general questions." },
  ]) {
    const revised = { ...event, ...change };
    assert.deepEqual(applyVerifiedEventFacts(revised), revised);
  }
});

test("Stanford's November sale cannot return on a newsletter refresh or through cached copy", async () => {
  for (const [date, time, slug, promotion, percent] of [
    ["2027-01-06", "6:00 PM", "mens-basketball-vs-virginia-iytikb", "6af4d9bbd8932c30f6c50836", 25],
    ["2027-01-07", "7:00 PM", "womens-basketball-vs-miami-7qwydr", "6af78fcf65f5de9f80866047", 50],
    ["2027-01-08", "7:00 PM", "womens-gymnastics-vs-michigan-10p4ke", "6ac93dd93b036650d708f43b", 40],
    ["2027-02-07", "1:00 PM", "womens-basketball-vs-florida-state-nkvu7h", "6af793624005ef01bb695f41", 50],
  ]) {
    const regular = "https://tickets.gostanford.com/events/" + slug;
    const copy = "Stanford hosts. Cardinal Friday tickets are " + percent + "% off.";
    const event = {
      source: "City Newsletter", venue: "Maples Pavilion", city: "palo-alto", date, time,
      url: regular + "/" + promotion, description: copy, blurb: copy, attendanceNote: copy + " Doors open early.",
    };
    const fixed = applyVerifiedEventFacts(event);
    assert.equal(fixed.url, regular);
    assert.equal(fixed.attendanceNote, "Stanford hosts. Doors open early.");
    assert.doesNotMatch(fixed.description + fixed.blurb, /Cardinal Friday|% off/);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const cached = { ...event, url: regular };
    await resolveEventBlurbs([cached], { enabled: false });
    assert.doesNotMatch(cached.description + cached.blurb, /Cardinal Friday|% off/);
    if (percent === 50) {
      assert.equal(fixed.cost, "low");
      assert.equal(fixed.costNote, "From $10");
      const updated = { ...fixed, cost: "paid", costNote: "Only premium seats remain." };
      assert.deepEqual(applyVerifiedEventFacts(updated), updated);
    }
    for (const other of [{ ...event, date: "2027-02-12" }, { ...event, url: regular + "/new-offer" }]) {
      assert.deepEqual(applyVerifiedEventFacts(other), other);
    }
  }
});

test("Stanford softball uses the regular opening-day page for both the newsletter and retained offer", () => {
  const url = "https://tickets.gostanford.com/events/softball-demarini-invitational-day-1-4eh8bz";
  for (const link of ["https://tickets.gostanford.com/p/cardinal-friday", url + "/6afe2335840266cfd4f847cb"]) {
    const event = { date: "2027-02-11", title: "Stanford Softball DeMarini Invitational Tournament", url: link };
    const fixed = applyVerifiedEventFacts(event);
    assert.equal(fixed.url, url);
    assert.equal(fixed.time, "2:30 PM");
    assert.equal(fixed.cost, undefined);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
});

test("Stanford's quad meet links to the Sunday ticket listing when the flyer has the wrong weekday", () => {
  const meet = {
    date: "2027-03-14", displayDate: "Sun, Mar 14", time: "2:00 PM", source: "City Newsletter",
    title: "Stanford Women's Gymnastics Quad Meet and Senior Day", venue: "Maples Pavilion",
    url: "https://gostanford.com/promotions/womens-gymnastics-promotions",
    description: "Home quad meet vs. Sac State, Washington and ASU, with Senior Day and a T-shirt giveaway. The flyer labels the date 'Sat, Mar. 14'.",
  };
  const fixed = applyVerifiedEventFacts(meet);
  assert.equal(fixed.displayDate, "Sun, Mar 14");
  assert.doesNotMatch(fixed.description, /Sat,|flyer/);
  assert.match(fixed.description, /Sacramento State.*Washington.*Arizona State.*while supplies last/);
  assert.match(fixed.url, /^https:\/\/tickets\.gostanford\.com\/events\/womens-gymnastics-quad-meet-/);
  assert.equal(fixed.date, meet.date);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const update of [{ date: "2027-03-13" }, { title: "Open practice" }, { description: "Revised meet details." }]) {
    const other = { ...meet, ...update };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("Stanford Kids Day tickets retain the paid adult and grade limits on refresh", async () => {
  const game = {
    date: "2027-01-10", time: "11:00 AM", city: "palo-alto", source: "City Newsletter",
    url: "https://tickets.gostanford.com/events/6aa88823650115edc110877b/6ae0ee2b4cc8da8adb6c0e11",
    title: "Cardinal Kids Day: Stanford Women's Basketball vs. NC State",
    description: "Fans can get up to two free kids' tickets with the purchase of a paid adult ticket.",
    blurb: "Watch Stanford women's basketball take on NC State, with up to two free kids' tickets for each paid adult ticket.",
  };
  const cached = { ...game, description: "Fans can get up to two free kids' tickets with each paid adult ticket." };
  await resolveEventBlurbs([cached], { enabled: false });
  for (const result of [polishReviewedEventCopy(applyVerifiedEventFacts(game)), cached]) {
    assert.equal(result.venue, "Maples Pavilion");
    assert.match(result.address, /655 Campus Drive/);
    assert.equal(result.cost, "paid");
    for (const copy of [result.costNote, result.description, result.blurb]) {
      assert.match(copy, /eighth grade or younger/i);
      assert.match(copy, /paid adult ticket/i);
      assert.match(copy, /up to two free/i);
    }
    assert.deepEqual(applyVerifiedEventFacts(result), result);
  }
  for (const change of [{ date: "2027-01-11" }, { url: "https://example.org" }, { venue: "New arena" }]) {
    const unrelated = { ...game, ...change };
    assert.deepEqual(applyVerifiedEventFacts(unrelated), unrelated);
  }
  assert.equal(applyVerifiedEventFacts({ ...game, registration: "full" }).registration, "full");
});

test("Stanford's second Kids Day newsletter keeps the grade limit alongside the activities", () => {
  const game = {
    date: "2027-01-10", city: "palo-alto", source: "City Newsletter", venue: "Maples Pavilion",
    url: "https://tickets.gostanford.com/events/6aa88823650115edc110877b/6ae0ee2b4cc8da8adb6c0e11",
    description: "Kids-focused Stanford game day with youth activities on the concourse, in-game kids' competitions, and postgame layups on the court. With the purchase of one adult ticket, fans can get up to two free youth tickets.",
  };
  const publish = event => polishReviewedEventCopy(applyVerifiedEventFacts(event));
  for (const listing of [game, polishReviewedEventCopy(game)]) {
    const reviewed = publish(listing);
    assert.match(reviewed.description, /concourse.*compete.*layups.*paid adult ticket.*up to two free tickets.*eighth grade or younger/);
    assert.deepEqual(publish(reviewed), reviewed);
  }
  const other = { ...game, date: "2027-01-11" };
  assert.deepEqual(publish(other), polishReviewedEventCopy(other));
});

test("Stanford's conflicting holiday giveaway descriptions do not promise a specific garment", () => {
  const game = {
    date: "2026-12-17", source: "City Newsletter",
    url: "https://tickets.gostanford.com/events/womens-basketball-vs-arizona-state-jmu0c4",
    description: "Bring a new toy. The first fans through the doors get a free holiday sweater while supplies last.",
    blurb: "Watch Stanford women's basketball host Arizona State, with holiday photo ops, in-game contests, a toy drive and free sweaters for the first fans in.",
  };
  for (const listing of [game, polishReviewedEventCopy(game)]) {
    const fixed = polishReviewedEventCopy(applyVerifiedEventFacts(listing));
    assert.doesNotMatch(fixed.description + fixed.blurb, /sweater|shirt/i);
    assert.match(fixed.description, /toy.*while supplies last/i);
    assert.match(fixed.blurb, /toy drive/i);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
  const unrelated = { ...game, date: "2026-12-18" };
  assert.deepEqual(applyVerifiedEventFacts(unrelated), unrelated);
});

test("Stanford's December 18 toy drive requests new, unwrapped toys in both the listing and preview", async () => {
  const game = {
    date: "2026-12-18", time: "7:00 PM", venue: "Maples Pavilion", source: "City Newsletter",
    url: "https://tickets.gostanford.com/events/mens-basketball-vs-san-jose-state-4od63v",
    title: "Holiday Toy Drive: Stanford vs. San Jose State",
    description: "Fans attending the Stanford vs. San Jose State men's basketball game are invited to bring an unwrapped toy (newborn to 12 years old) and drop it off at the doors for the holiday toy drive.",
    blurb: "Watch Stanford take on San Jose State in men's basketball and drop an unwrapped toy for ages newborn to 12 at the doors.",
  };
  const earlier = polishReviewedEventCopy(game);
  for (const listing of [{ ...game }, { ...earlier }]) {
    await resolveEventBlurbs([listing], { enabled: false });
    const published = polishReviewedEventCopy(listing);
    for (const field of ["description", "blurb"]) {
      assert.equal(published[field], earlier[field].replace("an unwrapped toy", "a new, unwrapped toy"));
    }
    assert.deepEqual(applyVerifiedEventFacts(published), published);
  }
  for (const change of [{ date: "2026-12-19" }, { url: "https://example.org" }, { source: "Another publisher" }]) {
    const other = { ...game, ...change };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
  const revised = earlier.blurb.replace("age 12", "age 10");
  assert.equal(applyVerifiedEventFacts({ ...earlier, blurb: revised }).blurb, revised);
});

test("Sunnyvale's baking class uses estimated fees, its room and its 50+ audience", () => {
  const raw = {
    date: "2027-01-21", title: "Baking Demonstration: Brown Butter Chocolate Chip Cookies",
    url: "https://anc.apm.activecommunities.com/sunnyvaleactivities/activity/search/detail/2802?onlineSiteId=0&locale=en-US&from_original_cui=true",
    address: "Sunnyvale Senior Center, Laurel Room", venue: "Sunnyvale Senior Center", cost: null,
    description: "Chef Michele demonstrates baking. For ages 50 and up; $5 residents, $6 nonresidents.",
    registration: "full", attendanceNote: "Registration full.",
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.equal(fixed.audienceAge, "adult");
  assert.equal(fixed.kidFriendly, false);
  assert.equal(fixed.cost, "low");
  assert.match(fixed.costNote, /estimates \$5\.15.*\$6\.18.*processing fees.*checkout/);
  assert.ok(fixed.description.includes(fixed.costNote));
  assert.doesNotMatch(fixed.description, /\$5 residents/);
  assert.equal(fixed.venue, raw.address);
  assert.match(fixed.address, /550 E\. Remington/);
  assert.equal(fixed.registration, raw.registration);
  assert.equal(fixed.attendanceNote, raw.attendanceNote);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const changed = { ...fixed, cost: "free", costNote: "Sponsored.", description: "Updated class details." };
  assert.deepEqual(applyVerifiedEventFacts(changed), changed);
  for (const other of [{ date: "2027-01-22" }, { url: raw.url.replace("2802", "28021") }, { title: "Another class" }]) {
    assert.deepEqual(applyVerifiedEventFacts({ ...raw, ...other }), { ...raw, ...other });
  }
});

test("the club's February benefit fills only missing ticket and venue details", () => {
  const raw = {
    date: "2027-02-06", url: "https://www.zeffy.com/en-US/ticketing/cwcc-29th-annual-crab-and-pasta-fundraiser",
    cost: null, address: "Orchard City Banquet Hall, Campbell",
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.deepEqual(fixed, { ...raw, cost: "paid", costNote: "$85 per person", address: "1 W. Campbell Ave., Campbell, CA 95008" });
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, address: "Orchard City Banquet Hall" }), fixed);
  for (const other of [fixed, { ...fixed, costNote: "$90", address: "New entrance" }, { ...raw, date: "2028-02-06" }]) {
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("the January Campbell Chamber luncheon fills missing admission prices", () => {
  const raw = {
    date: "2027-01-20", url: "https://business.campbellchamber.net/events/details/monthly-luncheon-16573",
    cost: null,
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.deepEqual(fixed, { ...raw, cost: "paid", costNote: "$35 for Chamber members, $40 for guests and walk-ins" });
  for (const other of [fixed, { ...raw, cost: "free" }, { ...raw, costNote: "Sold out" }, { ...raw, date: "2027-02-17" }]) {
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("the city's senior expo, kids' anatomy session and Christmas Mass keep their audiences", () => {
  const expo = {
    date: "2027-05-14", url: "https://www.cupertino.gov/Parks-Recreation/Events/Live-Well-Age-Well-Health-Expo/Live-Well-Age-Well-Health-Expo-Event",
  };
  assert.equal(applyVerifiedEventFacts(expo).audienceAge, "adult");
  const anatomy = { date: "2026-12-12", url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/116043/" };
  for (const description of ["For children 2nd grade and up.", "The program is for children in 2nd grade and up."]) {
    assert.equal(applyVerifiedEventFacts({ ...anatomy, description }).audienceAge, "kids");
  }
  const mass = {
    date: "2026-12-25", url: "https://events.scu.edu/center-for-spirituality-and-faith/event/454709-christmas-day-10-am-mass",
  };
  assert.equal(applyVerifiedEventFacts({ ...mass, description: "Perfect for families and individuals alike." }).kidFriendly, true);
  for (const other of [anatomy, mass, { ...expo, date: "2027-05-15" }]) assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("Santa Clara's January 7 game uses the verified tipoff in the campus description", () => {
  const game = {
    url: "https://events.scu.edu/bronco-athletics/event/525204-santa-clara-university-mens-basketball-vs-san",
    date: "2027-01-07", time: "8:00 PM", endTime: "10:00 PM",
    description: "The Broncos take on San Francisco on Thursday, January 7, at 7:00 PM at the Leavey Center!",
  };
  const fixed = applyVerifiedEventFacts(game);
  assert.deepEqual(fixed, {
    ...game, endTime: null, description: game.description.replace("7:00 PM", "8:00 PM"),
    url: "https://scubroncos.scu.edu/events/santa-clara-mens-basketball-vs-san-francisco-xntoyc",
    address: "500 El Camino Real, Santa Clara", cost: "paid",
  });
  const updated = { ...game, endTime: "9:15 PM", cost: "low", costNote: "$10", address: "New entrance", description: "Doors open at 7:00 PM at the Leavey Center." };
  assert.deepEqual(applyVerifiedEventFacts(updated), { ...updated, url: fixed.url });
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const other of [
    { ...game, url: game.url.replace("525204", "525205") },
    { ...game, date: "2027-01-08" },
    { ...game, time: "7:00 PM" },
  ]) assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("Saratoga's January 14 book club needs confirmation only while the series omits January", async () => {
  const club = {
    id: "sccl-6b0cbac6bc2a23003351f6ac", title: "Chinese Book Club", venue: "Saratoga Library",
    date: "2027-01-14", time: "10:15 AM", endTime: "11:45 AM",
    description: "The Chinese Book Club of Saratoga Library will meet on the second Thursday every other month for the rest of the year unless noted otherwise. The meetings for 2027 are scheduled for February 11, April 8, June 10, Aug 12, Oct 14 and Dec 9. The discussion is primarily in Mandarin. The February book selection will be announced at the Dec 10, 2026 book club meeting. Accessibility information follows.",
  };
  for (const row of [club, { ...club, blurb: "Join a discussion every other month.", attendanceNote: "Room changed." }]) {
    const fixed = applyVerifiedEventFacts(row);
    assert.equal(requiresAttendanceConfirmation(fixed), true);
    assert.match(fixed.attendanceNote, /January 14.*February 11/);
    if (row.attendanceNote) assert.ok(fixed.attendanceNote.includes(row.attendanceNote));
    assert.match(fixed.blurb, /Check the date.*Mandarin/);
    assert.equal(fixed.description, "The discussion is primarily in Mandarin. Accessibility information follows.");
    for (const field of ["id", "date", "time", "endTime"]) assert.equal(fixed[field], row[field]);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const refreshed = { ...row };
    await resolveEventBlurbs([refreshed], { enabled: false });
    assert.deepEqual(polishReviewedEventCopy(refreshed), fixed);
  }
  for (const other of [
    { ...club, id: "sccl-other" },
    { ...club, date: "2027-02-11" },
    { ...club, description: club.description.replace("February 11", "January 14, February 11") },
    { ...club, description: "The library confirms the meeting on January 14." },
  ]) assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("Palo Alto's reminder text cannot promise walk-in admission when the signup panel requires registration", () => {
  const writers = "Registration is not required, but if you register, you'll receive an email reminder the day before the event.";
  for (const [date, id, branch, reminder] of [
    ["2026-12-18", "6a7bdbcb60ccaf01c01da5dc", "Mitchell Park Library",
      "Registration is optional. If you register, you will receive an email reminder."],
    ["2027-01-21", "694ae5edb5ff473000577f55", "Rinconada Library", writers],
    ["2027-03-18", "694ae5edb5ff473000577f57", "Rinconada Library", writers],
    ["2027-04-10", "6a4d39c49bc7ad432012454b", "Palo Alto City Library",
      "(You don't have to register but doing so means you'll receive a reminder email the day before.)"],
  ]) {
    const event = {
      date, source: "Palo Alto City Library", url: "https://paloalto.bibliocommons.com/events/" + id,
      description: "Join us. " + reminder + " Doors open at noon.",
      attendanceNote: "Bring a notebook.",
    };
    for (const input of [event, {
      ...polishReviewedEventCopy(event), url: event.url.replace("/events/", "/v2/events/") + "/",
      registration: "required", registrationClosesBy: date + "T20:00:00Z",
    }]) {
      const fixed = applyVerifiedEventFacts(input);
      assert.equal(fixed.description, "Join us. Doors open at noon.");
      assert.equal(requiresAttendanceConfirmation(fixed), true);
      assert.equal(registrationLabel(fixed), "");
      assert.ok(!fixed.registrationClosesBy);
      assert.match(fixed.attendanceNote, /^Bring a notebook\. .*registration is required.*optional.*email reminder/);
      assert.ok(fixed.attendanceNote.includes(branch));
      assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(fixed)), fixed);
    }
    for (const update of [
      { registration: "full" }, { registration: "closed" }, { registration: REGISTRATION_APPOINTMENT },
      { description: "Registration is required." }, { date: "2027-04-11" }, { url: event.url + "1" },
    ]) {
      const other = { ...event, ...update };
      assert.deepEqual(applyVerifiedEventFacts(other), other);
    }
  }
});

test("Rinconada Book Fair keeps the program schedule without directing readers to wait for a form already open", () => {
  const fixture = new URL("../../../scripts/lib/fixtures/reviewed-event-copy-2026-12-12-reading-and-workshops.json", import.meta.url);
  const row = JSON.parse(readFileSync(fixture)).cases.find(r => r.events[0].title === "Rinconada Book Fair" && r.field === "description");
  for (const description of [row.refreshed, row.reviewed]) {
    const event = { ...row.events[0], source: row.source, description };
    const fixed = polishReviewedEventCopy(applyVerifiedEventFacts(event));
    assert.match(fixed.description, /Publishers' presentations start at noon.*open until 4:45 p\.m\.$/);
    assert.doesNotMatch(fixed.description, /registration|register|reminder/i);
    assert.ok(requiresAttendanceConfirmation(fixed));
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
  const edited = {
    ...row.events[0], source: row.source,
    description: "Publishers present at noon. The auditorium will be open until 4:45 p.m. The registration form will open in January. Registration is optional. Sign up for email updates and a reminder the day before.",
  };
  const fixed = applyVerifiedEventFacts(edited);
  assert.equal(fixed.description, "Publishers present at noon. The auditorium will be open until 4:45 p.m.");
  assert.match(fixed.attendanceNote, /signup panel says registration is required.*signup is optional/);
  assert.ok(requiresAttendanceConfirmation(fixed));

  const sourceText = "Publishers present at noon. The registration form will open in January. " +
    "Register to receive email updates. You don't have to register but doing so means you'll receive a reminder email the day before.";
  const fresh = { ...edited, description: sourceText, registration: "required" };
  const published = polishReviewedEventCopy(applyVerifiedEventFacts(fresh));
  assert.equal(published.description, "Publishers present at noon.");
  assert.ok(requiresAttendanceConfirmation(published));
  assert.equal(published.registration, null);
  assert.deepEqual(applyVerifiedEventFacts(published), published);
  assert.deepEqual(applyVerifiedEventFacts({ ...fresh, registration: "full" }), { ...fresh, registration: "full" });
});

test("Yalda Night keeps attendance guidance when the optional signup fills", () => {
  const event = {
    date: "2026-12-19", url: "https://paloalto.bibliocommons.com/events/6abc44f5295b3b0033ca0dd7",
    registration: "required", registrationClosesBy: "2026-12-19T23:30:00.000Z",
    description: "Join us. While registration isn't required and doesn't guarantee a spot, it is recommended if you'd like a reminder about the event. شب یلدا",
    attendanceNote: "Materials available while supplies last.",
  };
  for (const row of [event, {
    ...event, url: event.url.replace("/events/", "/v2/events/"), description: event.description.replaceAll("'", "’"),
  }]) {
    const fixed = applyVerifiedEventFacts(row);
    assert.equal(fixed.description, "Join us. شب یلدا");
    assert.equal(fixed.registration, null);
    assert.equal(fixed.registrationClosesBy, null);
    assert.equal(requiresAttendanceConfirmation(fixed), true);
    assert.equal(registrationLabel(fixed), "");
    assert.match(fixed.attendanceNote, /^Materials available.*requires registration.*optional.*without reserving a seat.*Children's Library/);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);

    const full = { ...row, registration: "full" };
    const updated = applyVerifiedEventFacts(full);
    assert.equal(registrationLabel(updated), "Registration full");
    assert.equal(requiresAttendanceConfirmation(updated), true);
    assert.match(updated.attendanceNote, /^Materials available while supplies last\. Online signup is full\./);
    assert.match(updated.attendanceNote, /optional.*reminder.*doesn't guarantee a spot.*Children's Library about walk-in availability/);
    assert.deepEqual(updated, { ...full, attendanceStatus: "needs-confirmation", attendanceNote: updated.attendanceNote });
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
  for (const update of [
    { registration: "closed" }, { registration: REGISTRATION_APPOINTMENT },
    { description: "Registration is required." }, { date: "2026-12-20" }, { url: event.url + "1" },
  ]) {
    const other = { ...event, ...update };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
  const changedPolicy = { ...event, registration: "full", description: "Registration is required." };
  assert.deepEqual(applyVerifiedEventFacts(changedPolicy), changedPolicy);
});

test("Palo Alto's graphic novel list keeps the author and publisher corrections through refresh", () => {
  const fixture = new URL("../../../scripts/lib/fixtures/reviewed-event-copy-2026-12-12-workshops-and-meetings.json", import.meta.url);
  const list = JSON.parse(readFileSync(fixture)).cases.find(row => row.refreshed.includes("Lizzy Stewart"));
  const copy = new URL("../../../scripts/lib/fixtures/reviewed-event-copy-2026-12-12-reading-lists-and-classes.json", import.meta.url);
  const revised = JSON.parse(readFileSync(copy)).cases.find(row => row.refreshed.includes("Lizzy Stewart"));
  const latest = new URL("../../../scripts/lib/fixtures/reviewed-event-copy-2026-12-12-reading-groups-and-admission.json", import.meta.url);
  const reviewedList = JSON.parse(readFileSync(latest)).cases.find(row => row.refreshed === revised.reviewed);
  assert.ok(reviewedList, "the speaker bio edit starts with the fact-checked reading list");
  const titles = new URL("../../../scripts/lib/fixtures/reviewed-event-copy-2026-12-14-reading-lists-and-performances.json", import.meta.url);
  const quotedList = JSON.parse(readFileSync(titles)).cases.find(row => row.refreshed === reviewedList.reviewed);
  assert.ok(quotedList, "title punctuation keeps the reviewed reading list and speaker bio");
  const linkFixture = new URL("../../../scripts/lib/fixtures/reviewed-event-copy-2026-12-31-book-club-and-yoga.json", import.meta.url);
  const link = JSON.parse(readFileSync(linkFixture)).priorPhraseEdits.find(edit => edit.source === list.source);
  assert.ok(quotedList.reviewed.includes(link.before));
  const reviewedDescription = quotedList.reviewed.replace(link.before, link.after);
  for (const occurrence of list.events) {
    const event = { ...occurrence, source: list.source, description: list.refreshed };
    const fixed = polishReviewedEventCopy(applyVerifiedEventFacts(event));
    const expected = list.reviewed
      .replace("The author, originally from Scotland, lives in London, England.", "Stewart grew up in Plymouth, England, and lives in London.")
      .replace("The Waiting by Keum Suk Gendry-Kim (2021, 247 pages)", "The Waiting by Keum Suk Gendry-Kim (2021, 248 pages)");
    assert.equal(revised.refreshed, expected);
    const retained = applyVerifiedEventFacts({ ...event, description: list.reviewed });
    assert.deepEqual(retained, { ...event, description: expected });
    assert.deepEqual(fixed, { ...event, description: reviewedDescription });
    assert.ok(fixed.description.includes("Stewart grew up in Plymouth, England, and lives in London."));
    assert.ok(fixed.description.includes('"The Waiting" by Keum Suk Gendry-Kim (2021, 248 pages)'));
    assert.deepEqual(polishReviewedEventCopy(retained), fixed);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    for (const update of [
      { source: "Another publisher" }, { title: "Another book club" }, { date: "2027-09-09" },
      { description: list.refreshed.replace("Lizzy Stewart", "Another author").replace("247 pages", "256 pages") },
    ]) {
      const other = { ...event, ...update };
      assert.deepEqual(applyVerifiedEventFacts(other), other);
    }
  }
});

test("the December 31 noon celebration explains the library's conflicting signup instructions", () => {
  const event = {
    date: "2026-12-31",
    url: "https://paloalto.bibliocommons.com/v2/events/6a750a3788e9bf28003613ac",
    registration: "required",
    registrationClosesBy: "2026-12-31T16:00:00.000Z",
    description: "Count down to noon. * Registration is not required, but recommended if you'd like to get an email reminder. Space is limited.",
  };
  const retained = {
    ...event,
    url: "https://paloalto.bibliocommons.com/events/6a750a3788e9bf28003613ac",
    registration: undefined,
    description: "Count down to noon. Registration is optional. Sign up if you'd like an email reminder. Space is limited.",
  };
  for (const entry of [event, retained]) {
    const fixed = applyVerifiedEventFacts(entry);
    assert.equal(fixed.description, "Count down to noon. Space is limited.");
    assert.equal(fixed.registration, null);
    assert.equal(fixed.registrationClosesBy, null);
    assert.equal(requiresAttendanceConfirmation(fixed), true);
    assert.match(fixed.attendanceNote, /panel says registration is required.*description says signup is optional.*Palo Alto City Library/);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
  for (const registration of ["full", "closed"]) {
    const later = applyVerifiedEventFacts({ ...event, registration });
    assert.equal(later.registration, registration);
    assert.equal(later.registrationClosesBy, event.registrationClosesBy);
  }
  const updated = { ...event, description: "Count down to noon. Registration is required." };
  assert.deepEqual(applyVerifiedEventFacts(updated), { ...updated, category: "family" });
});

test("Cupertino's December exam study space keeps its teen audience and food RSVP", () => {
  const event = {
    date: "2026-12-13", category: "family",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Cupertino-Caf%C3%A9",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.category, "education");
  assert.deepEqual(reviewed.sourceAudiences, ["Teens"]);
  assert.match(reviewed.attendanceNote, /RSVP/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const otherDate = { ...event, date: "2027-01-03" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Sunnyvale newsletter events keep verified links, addresses and access details through refresh", () => {
  const cafe = { id: "inbound-1f3d8a25864e2564", date: "2026-12-14", url: "", cost: null };
  const reviewedCafe = applyVerifiedEventFacts(cafe);
  assert.equal(reviewedCafe.url, "https://deathcafe.com/deathcafe/25940/");
  assert.equal(reviewedCafe.venue, "Sunnyvale Main Library, Program Room");
  assert.equal(reviewedCafe.address, "665 W. Olive Ave., Sunnyvale, CA 94086");
  assert.equal(reviewedCafe.cost, "free");
  assert.equal(reviewedCafe.category, "community");
  assert.equal(reviewedCafe.attendanceNote, "Doors close at 6:40 PM.");
  assert.deepEqual(applyVerifiedEventFacts(reviewedCafe), reviewedCafe);
  const laterCafe = { ...cafe, date: "2027-01-11" };
  assert.equal(applyVerifiedEventFacts(laterCafe), laterCafe);

  const bookGroup = { id: "inbound-468c1b13ee50dba2", date: "2026-12-18", url: "", audienceAge: "all" };
  const reviewedBookGroup = applyVerifiedEventFacts(bookGroup);
  assert.equal(reviewedBookGroup.url, "https://sunnyvale.bibliocommons.com/v2/list/display/1629367999/2884811877");
  assert.equal(reviewedBookGroup.cost, "free");
  assert.equal(reviewedBookGroup.audienceAge, "adult");
  assert.match(reviewedBookGroup.attendanceNote, /50 and older/);
  assert.deepEqual(applyVerifiedEventFacts(reviewedBookGroup), reviewedBookGroup);

  const workshop = {
    date: "2026-12-15",
    url: "https://sunnyvale.libcal.com/event/17087180",
    registration: "required",
  };
  const reviewedWorkshop = applyVerifiedEventFacts(workshop);
  assert.equal(reviewedWorkshop.category, "arts");
  assert.equal(reviewedWorkshop.registration, "none");
  assert.equal(reviewedWorkshop.venue, "Sunnyvale Main Library, Program Room");
  assert.equal(reviewedWorkshop.audienceAge, "adult");
  assert.match(reviewedWorkshop.attendanceNote, /18 and older.*optional signup/i);
  assert.deepEqual(applyVerifiedEventFacts(reviewedWorkshop), reviewedWorkshop);
});

test("Evergreen's gift wrapping keeps the booking methods and five-gift slot limit", () => {
  const event = {
    date: "2026-12-15",
    url: "https://sjpl.bibliocommons.com/v2/events/6af623969bd80b004519050a",
    registration: "required",
    description: "Register to reserve your spot. Limit 5 gifts per 15-minute time slot: Please register for multiple time slots if you have 5 or more gifts.",
  };

  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.registration, "required");
  assert.equal(reviewed.description, "Register to reserve your spot. Each 15-minute slot covers up to five gifts.");
  assert.equal(reviewed.attendanceNote,
    "Reserve in person at Evergreen Library or call 408-808-3060. Walk-ins with fewer than five gifts are welcome as time allows.");
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);

  const differentDate = { ...event, date: "2026-12-16" };
  assert.equal(applyVerifiedEventFacts(differentDate), differentDate);
});

test("the Holiday Art Walk keeps its direct Pacific Art League link after refresh", () => {
  const listing = { id: "inbound-089c31705e16847f", date: "2026-12-12", url: "", cost: null };
  const reviewed = applyVerifiedEventFacts(listing);
  assert.equal(reviewed.url, "https://www.pacificartleague.org/community-events/palo-alto-art-walk-1-e544y");
  assert.equal(reviewed.cost, "free");
  const differentDate = { ...listing, date: "2026-12-13" };
  assert.equal(applyVerifiedEventFacts(differentDate), differentDate);
});

test("Los Altos Kinusaiga admits teens alongside adults without a young children's badge", () => {
  const event = {
    date: "2027-01-15", source: "Santa Clara County Library", title: "Kinusaiga Workshop",
    venue: "Los Altos Library", url: "https://sccl.bibliocommons.com/events/6b173e196aa6bd003a335fc0",
    sourceAudiences: ["Adults", "Older Adults"], audienceAge: "adult", kidFriendly: false,
    description: "Program is designed for adults and teens. All materials will be provided.",
  };
  for (const description of [event.description, "This workshop is for adults and teens."]) {
    const row = { ...event, description };
    const reviewed = applyVerifiedEventFacts(row);
    assert.deepEqual(reviewed, { ...row, audienceAge: "all" });
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  for (const change of [{ date: "2027-01-22" }, { url: "https://example.org/" },
    { description: "This workshop is for adults only." }]) {
    const other = { ...event, ...change };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("county library previews keep activities within each program's description", () => {
  const preschool = {
    source: "Santa Clara County Library", venue: "Los Altos Library", title: "Preschool Storytime",
    description: "Join us for stories, music, movement and more in the Orchard Room.",
  };
  const baby = {
    source: "Santa Clara County Library", venue: "Cupertino Library", title: "Baby Sign and Sing",
    description: "Caregivers learn basic American Sign Language signs to communicate with their babies.",
  };
  for (const [event, blurb, reason, updated] of [
    [preschool, "Hear stories, sing songs, and move together with your preschooler in the Orchard Room.",
      "unsupported storytime singing", "Stories and songs in the Orchard Room."],
    [baby, "Learn basic American Sign Language signs to use with your baby during songs and play.",
      "unsupported baby playtime", "Learn signs during playtime."],
  ]) {
    assert.equal(eventCopyFactConflict(blurb, event), reason);
    const reviewed = polishReviewedEventCopy({ ...event, blurb });
    assert.notEqual(reviewed.blurb, blurb);
    assert.equal(eventCopyFactConflict(reviewed.blurb, event), null);
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
    assert.equal(eventCopyFactConflict(blurb, { ...event, description: updated }), null);
    assert.equal(eventCopyFactConflict(blurb, { ...event, venue: "Another Library" }), null);
  }
  assert.equal(eventCopyFactConflict("Baby Sign and Sing is free. Stay for playtime at the park.", baby), null);
});

test("ICAN bilingual storytime keeps literacy activities without assuming a singalong", () => {
  const event = {
    source: "San Jose Public Library", title: "Vietnamese Storytime with ICAN",
    description: "Early literacy activities in Vietnamese and English. Giờ kể chuyện song ngữ cùng ICAN.",
  };
  const reviewed = "Children and caregivers join ICAN for early literacy activities in Vietnamese and English.";
  for (const blurb of [
    "Sing along and enjoy early literacy stories in both Vietnamese and English with Ican.",
    "Children build early literacy skills with ICAN through songs and stories in Vietnamese and English.",
  ]) {
    assert.equal(eventCopyFactConflict(blurb, event), "unsupported storytime singing");
    assert.equal(polishReviewedEventCopy({ ...event, blurb }).blurb, reviewed);
  }
  assert.equal(eventCopyFactConflict(reviewed, event), null);
  assert.equal(eventCopyFactConflict("Join a singalong at Vietnamese Storytime with ICAN.", event), "unsupported storytime singing");
  assert.equal(eventCopyFactConflict("Vietnamese Storytime with ICAN is free. Sing at the choir concert.", event), null);
  assert.equal(eventCopyFactConflict("Sing songs with ICAN.", { ...event, description: "Stories and songs." }), null);
  assert.equal(eventCopyFactConflict("Sing along.", { ...event, description: "Bé cùng hát." }), null);
  assert.equal(eventCopyFactConflict("Sing along.", { ...event, title: "Music and Movement" }), null);
});

test("the December 14 and 15 Stanford talks keep the published Zoom registration options", () => {
  const seminar = {
    date: "2026-12-14",
    url: "https://events.stanford.edu/event/annie-liang-ai-and-the-production-of-ideas",
    attendanceNote: "Room 119.",
  };
  const reviewedSeminar = applyVerifiedEventFacts(seminar);
  assert.equal(reviewedSeminar.cost, "free");
  assert.equal(applyVerifiedEventFacts({ ...seminar, cost: "paid" }).cost, "paid");
  assert.equal(applyVerifiedEventFacts({ ...seminar, date: "2026-12-15" }).cost, undefined);
  assert.equal(reviewedSeminar.onlineUrl, "https://stanford.zoom.us/webinar/register/WN_O5bHzkZERAix1uazFXPuJQ");
  assert.match(reviewedSeminar.attendanceNote, /^Room 119\..*in-person or Zoom/);
  assert.deepEqual(applyVerifiedEventFacts(reviewedSeminar), reviewedSeminar);

  const grandRounds = {
    date: "2026-12-15",
    url: "https://events.stanford.edu/event/copy-of-pediatric-grand-rounds-cme-the-pediatricians-role-in-enhancing-longevity",
  };
  const reviewedGrandRounds = applyVerifiedEventFacts(grandRounds);
  assert.equal(reviewedGrandRounds.onlineUrl, "https://stanford.zoom.us/webinar/register/WN_hWgzeAjQTzGXbN3tWaXRBQ");
  assert.match(reviewedGrandRounds.attendanceNote, /in the Grand Rounds Room or register.*by Zoom/);
  assert.equal(reviewedGrandRounds.registration, undefined);
});

test("February and March line dancing listings explain conflicting signup instructions", () => {
  const sessions = [
    {
      date: "2027-02-04",
      url: "https://paloalto.bibliocommons.com/v2/events/6ac93f2febad220045444264",
      registration: "required",
      registrationClosesBy: "2027-02-04T23:30:00.000Z",
      description: "Meet at the Mitchell Park Bowl. Registration is not required. If you register, you will get an email reminder for the program including a link to the class playlist to practice.",
    },
    {
      date: "2027-03-04",
      url: "https://paloalto.bibliocommons.com/events/6ac93f2febad220045444265",
      description: "Meet at the Mitchell Park Bowl. Registration is not required. If you register, you'll get a reminder email with a link to the class playlist for practice.",
    },
  ];
  for (const session of sessions) {
    const reviewed = applyVerifiedEventFacts(session);
    assert.equal(reviewed.description, "Meet at the Mitchell Park Bowl.");
    assert.equal(reviewed.registration, null);
    assert.equal(reviewed.registrationClosesBy, null);
    assert.equal(requiresAttendanceConfirmation(reviewed), true);
    assert.match(reviewed.attendanceNote, /panel says registration is required.*description says signup is optional.*Mitchell Park Library/);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);

    for (const updated of [
      { ...session, registration: "full" },
      { ...session, registration: "closed" },
      { ...session, description: "Meet at the Mitchell Park Bowl. Registration is required." },
      { ...session, date: "2027-05-06" },
    ]) {
      assert.deepEqual(applyVerifiedEventFacts(updated), updated);
    }
  }
});

test("December 12 library facts preserve the workshop pickup and explain conflicting registration", () => {
  for (const id of ["69ebedec1e64afd01e6b7c52", "6a945a1a29a7dd0d6747c642"]) {
    const workshop = {
      date: "2026-12-12",
      url: "https://sjpl.bibliocommons.com/events/" + id,
      blurb: "Watch your design be printed.",
    };
    assert.match(applyVerifiedEventFacts(workshop).blurb, /pick up your 3D print later/);
  }
  for (const [id, description] of [
    ["6b049c0495b0491ca0048619", "Registration Recommended"],
    ["6b04a094682b471c94d11909", "Registration is recommended for a guaranteed spot."],
  ]) {
    const event = {
      date: "2026-12-12",
      url: "https://sjpl.bibliocommons.com/v2/events/" + id,
      registration: "required",
      registrationClosesBy: "2026-12-12T20:00:00.000Z",
      description,
    };
    const reviewed = applyVerifiedEventFacts(event);
    assert(requiresAttendanceConfirmation(reviewed));
    assert.equal(reviewed.registration, null);
    assert.equal(reviewed.registrationClosesBy, null);
    assert.match(reviewed.attendanceNote, /form requires signup.*description recommends it/);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    for (const status of ["full", "closed"]) {
      assert.equal(applyVerifiedEventFacts({ ...event, registration: status }).registration, status);
    }
    const updated = { ...event, description: "Registration is required." };
    assert.equal(applyVerifiedEventFacts(updated), updated);
  }
});

test("the Earthquakes' February home opener links to the team's official ticketing page", () => {
  const event = {
    id: "tm-Z7r9jZ1AA7S46",
    source: "Ticketmaster",
    date: "2027-02-27",
    time: "5:00 PM",
    venue: "PayPal Park",
    title: "San Jose Earthquakes vs. Houston Dynamo",
    url: "https://www.ticketmaster.com/san-jose-earthquakes-vs-houston-dynamo-san-jose-california-02-27-2027/event/Z7r9jZ1AA7S46",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.title, "San Jose Earthquakes vs. Houston Dynamo FC");
  assert.equal(reviewed.url, "https://www.tixr.com/groups/sjearthquakes/events/san-jose-earthquakes-vs-houston-dynamo-fc-196035");
  assert.equal(reviewed.occurrenceEvidence.date, event.date);
  assert.equal(reviewed.occurrenceEvidence.time, event.time);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const otherGame = { ...event, id: "tm-unrelated" };
  assert.equal(applyVerifiedEventFacts(otherGame), otherGame);
});

test("Pageturners explains conflicting sign-up information and preserves availability restrictions", () => {
  const event = {
    date: "2027-04-08",
    venue: "Rinconada Library",
    url: "https://paloalto.bibliocommons.com/v2/events/6759fea0da3a5e3d00ca4d1f",
    description: "The group has met International Booker Prize winner Andrey Kurkov. You don't have to register, but you will receive a reminder email if you do.",
    registration: "required",
    registrationClosesBy: "2026-12-10T02:30:00.000Z",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.description, "The group has met Andrey Kurkov.");
  assert.equal(reviewed.registration, null);
  assert.equal(reviewed.registrationClosesBy, null);
  assert(requiresAttendanceConfirmation(reviewed));
  assert.match(reviewed.attendanceNote, /sign-up as optional.*booking panel lists registration as required/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  for (const registration of ["full", "closed"]) {
    const unavailable = { ...event, registration };
    const stillUnavailable = applyVerifiedEventFacts(unavailable);
    assert.equal(stillUnavailable.registration, registration);
    assert.equal(stillUnavailable.registrationClosesBy, event.registrationClosesBy);
    assert.equal(stillUnavailable.attendanceStatus, undefined);
  }
});

test("Letters to Santa stops before the Seven Trees branch's two-day closure", () => {
  const event = {
    date: "2026-12-10",
    endDate: "2026-12-25",
    ongoing: true,
    url: "https://sjpl.bibliocommons.com/events/6b1b0c92821b6e002c1188e5",
    description: "Write a letter to Santa Clause. Santa stationary is available.",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.endDate, "2026-12-23");
  assert.equal(reviewed.description, "Write a letter to Santa Claus. Santa stationery is available.");
  assert.match(reviewed.attendanceNote, /closed December 24 and 25/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  assert.equal(isEventPublishable(reviewed), true);
  assert.equal(isEventPublishable(applyVerifiedEventFacts({ ...event, date: "2026-12-23" })), true);
  for (const date of ["2026-12-24", "2026-12-25"]) {
    const closed = { ...event, date };
    assert.equal(isEventPublishable(closed), false);
    assert.equal(isEventPublishable(applyVerifiedEventFacts(closed)), false);
  }
});

test("Mt. Pleasant letter drop-offs skip Sundays and end before the holiday closure", () => {
  const event = {
    id: "sjpl-6903916104e183f660372be0", source: "San Jose Public Library",
    url: "https://sjpl.bibliocommons.com/events/6903916104e183f660372be0",
    title: "Write a Letter to Santa", venue: "Mt. Pleasant Library",
    date: "2026-12-13", displayDate: "Sun, Dec 13", ongoing: true, time: null,
    startDate: "2026-12-12", endDate: "2026-12-25",
  };
  for (const [sunday, monday] of [["13", "14"], ["20", "21"]]) {
    const original = { ...event, date: "2026-12-" + sunday, displayDate: "Sun, Dec " + sunday };
    const next = applyVerifiedEventFacts(original);
    assert.equal(next.date, "2026-12-" + monday);
    assert.equal(next.displayDate, "Mon, Dec " + monday);
    assert.equal(next.endDate, "2026-12-23");
    assert.match(next.attendanceNote, /Sundays.*December 24 and 25/);
    assert.deepEqual(applyVerifiedEventFacts(next), next);
    const ledger = retireSlugs({}, [original], [next], original.date);
    assert.equal(ledger.entries[0].rolled, true);
  }
  const last = applyVerifiedEventFacts({ ...event, date: "2026-12-23", displayDate: "Wed, Dec 23" });
  assert.equal(last.date, last.endDate);
  assert.equal(isEventPublishable(last), true);
  for (const date of ["2026-12-24", "2026-12-25"]) {
    assert.equal(isEventPublishable({ ...event, date }), false);
    assert.equal(isEventPublishable({ ...last, date }), false);
  }
  for (const patch of [{ virtual: true }, { url: event.url + "0" }, { endDate: "2026-12-12" }]) {
    const other = { ...event, ...patch };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("the February 9 Hermanos de Leche listing links to the venue's event page", () => {
  const event = {
    date: "2027-02-09",
    source: "Ticketmaster",
    time: "7:30 PM",
    url: "https://www.ticketweb.com/event/hermanos-de-leche-en-espaol-san-jose-improv-tickets/15104613",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.deepEqual(reviewed, {
    ...event,
    url: "https://improv.com/sanjose/event/hermanos+de+leche+%28en%2Bespa%C3%B1ol%29/15104613/",
  });
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const otherDate = { ...event, date: "2027-02-10" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Cupertino's December 17 neighborhood meeting is categorized as community", () => {
  const event = {
    date: "2026-12-17",
    url: "https://www.cupertino.gov/Meetings/Notice-of-Neighborhood-Meeting",
    category: "food",
  };
  assert.equal(applyVerifiedEventFacts(event).category, "community");
  const replacement = { ...event, url: "https://www.cupertino.gov/Events-directory/Discuss-Use-of-the-Space-at-the-Former-Blue-Pheasant-Restaurant" };
  assert.deepEqual(applyVerifiedEventFacts(replacement), { ...replacement, category: "community" });
  const otherDate = { ...replacement, date: "2026-12-18" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("SJSU calendar corrections retain verified venue and admission details", () => {
  for (const [date, slug, time] of [
    ["2027-01-23", "mens-basketball-san-jose-state-vs-nevada-7249", "2:00 PM"],
    ["2027-01-27", "womens-basketball-san-jose-state-vs-wyoming-5420", "7:00 PM"],
    ["2027-02-02", "mens-basketball-san-jose-state-vs-new-mexico-2108", "7:00 PM"],
    ["2027-02-06", "womens-basketball-san-jose-state-vs-nevada-9619", "2:00 PM"],
    ["2027-02-09", "mens-basketball-san-jose-state-vs-uc-davis", "7:30 PM"],
  ]) {
    const listing = {
      source: "SJSU Events",
      city: "san-jose",
      date,
      url: `https://events.sjsu.edu/event/${slug}`,
      time,
      venue: null,
      address: "",
      cost: null,
    };
    const game = applyVerifiedEventFacts(listing);
    assert.equal(game.venue, "Provident Credit Union Event Center");
    assert.equal(game.address, "290 S. 7th St., San Jose, CA 95112");
    assert.equal(game.cost, "paid");
    assert.equal(game.time, time);
    const moved = { ...listing, venue: "Different Arena", address: "1 Example Way" };
    assert.equal(applyVerifiedEventFacts(moved).venue, moved.venue);
    assert.deepEqual(applyVerifiedEventFacts(game), game);
  }

  const takacs = {
    source: "SJSU Events",
    date: "2027-01-23",
    url: "https://events.sjsu.edu/event/the-takacs-quartet-concert",
    cost: null,
  };
  const concert = applyVerifiedEventFacts(takacs);
  assert.equal(concert.cost, null);
  assert.equal(concert.attendanceNote, "Tickets are pay what you can.");
  assert.deepEqual(applyVerifiedEventFacts(concert), concert);
  assert.deepEqual(applyVerifiedEventFacts({ ...takacs, date: "2027-01-24" }), { ...takacs, date: "2027-01-24" });
});

test("only the February 3 Beethoven Center talk needs advance registration", () => {
  const talk = {
    source: "SJSU Events", date: "2027-02-03", cost: null, description: "",
    url: "https://events.sjsu.edu/event/beethoven-center-scholar-series-dr-nicholas-chong",
  };
  const concert = {
    source: "SJSU Events", date: "2027-02-04", cost: null,
    url: "https://events.sjsu.edu/event/noontime-concerts-at-the-beethoven-center-series-february-4",
    description: "Performers: Morgan Balfour (soprano) and Melinda Lee Masur (piano) With lecture by Nicholas Chong (Rutgers University) Program -- Lieder by Beethoven: Gellert Lieder, op.",
  };
  for (const [listing, registration, program] of [
    [talk, "required", /Nicholas Chong.*Erica Buurman/],
    [concert, "none", /Gellert Lieder, Op\. 48/],
  ]) {
    const fixed = applyVerifiedEventFacts(listing);
    assert.equal(fixed.cost, "free");
    assert.equal(fixed.registration, registration);
    assert.match(fixed.description, program);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const reviewed = polishReviewedEventCopy(fixed);
    assert.deepEqual(reviewed, { ...fixed, description: fixed.description.replace("Gellert Lieder,", '"Gellert Lieder,"') });
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
    const revised = { ...listing, cost: "paid", registration: "closed", description: "Updated program." };
    assert.deepEqual(applyVerifiedEventFacts(revised), revised);
    const other = { ...listing, date: "2027-02-05" };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("STACK interview signup shows both organizer dates and requires a confirmed venue", () => {
  const listing = {
    source: "SJSU Events",
    date: "2027-01-27",
    url: "https://events.sjsu.edu/event/stack-infrastructure-hiring-event",
    description: "Stack Infrastructure (STACK) provides digital infrastructure to scale the world's most innovative companies.",
    venue: "TBD",
    address: "",
  };
  const event = applyVerifiedEventFacts(listing);
  assert.equal(event.venue, null);
  assert.equal(requiresAttendanceConfirmation(event), true);
  assert.equal(requiresAdvanceRegistration(event), true);
  assert.match(event.attendanceNote, /30-minute interview on January 27 or 28/);
  assert.match(event.description, /critical infrastructure and data center operations/);
  assert.doesNotMatch(event.description, /most innovative/);
  assert.deepEqual(applyVerifiedEventFacts(event), event);

  const sourceUpdate = { ...listing, venue: "New Venue", address: "1 Example Way", registration: "full" };
  const updated = applyVerifiedEventFacts(sourceUpdate);
  assert.equal(updated.venue, sourceUpdate.venue);
  assert.equal(updated.registration, "full");
  assert.equal(requiresAttendanceConfirmation(updated), false);
});

test("the SJSU Blockchain Tax Conference uses the organizer's year and paid signup", () => {
  const listing = {
    date: "2027-01-29",
    time: "8:30 AM",
    url: "https://events.sjsu.edu/event/blockchain-tax-conference-2027",
    description: "The conference will take place on Friday January 29, 2026 at the Delta Hotel in Santa Clara.",
    cost: null,
  };
  const event = applyVerifiedEventFacts(listing);
  assert.match(event.description, /Friday, January 29, 2027/);
  assert.equal(event.date, listing.date);
  assert.equal(event.time, listing.time);
  assert.equal(event.cost, "paid");
  assert.equal(event.registration, "required");
  assert.match(event.costNote, /\$250.*\$125.*rise by \$50 on January 15/);
  assert.deepEqual(applyVerifiedEventFacts(event), event);
  assert.equal(applyVerifiedEventFacts({ ...listing, registration: "closed" }).registration, "closed");
});

test("Max Amini's February 26 San Jose listing retains the box office age minimum", () => {
  const listings = [
    "https://www.sanjose.org/theaters/events/max-amini-live-san-jose",
    "https://www.sanjose.org/theaters/events/max-amini-live-san-jose-0",
    "https://www.ticketmaster.com/max-amini-live-in-san-jose-san-jose-california-02-26-2027/event/1C00658492ED9857",
  ];
  for (const url of listings) {
    const event = { date: "2027-02-26", url, attendanceNote: "Check ticket availability." };
    const corrected = applyVerifiedEventFacts(event);
    assert.equal(corrected.attendanceNote, "Check ticket availability. Ages 13 and up.");
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    const anotherDate = { ...event, date: "2027-02-27" };
    assert.deepEqual(applyVerifiedEventFacts(anotherDate), anotherDate);
  }
});

test("dated San José library listings preserve the conflict between the signup panel and the description", () => {
  const cases = [
    {
      date: "2026-12-10",
      url: "https://sjpl.bibliocommons.com/v2/events/6a83721e4cb69d003e216ef6",
      venue: "Bascom Library",
      description: "Learn to play chess. Registration encouraged but not required.",
      registrationClosesBy: "2026-12-11T00:00:00.000Z",
      correctedDescription: "Learn to play chess.",
    },
    {
      date: "2026-12-12",
      url: "https://sjpl.bibliocommons.com/events/6a3f10c0f56bd86e00b95e70",
      venue: "Alum Rock Library",
      description: "Free. Registration requested but not required.",
      registrationClosesBy: "2026-12-13T00:30:00.000Z",
      correctedDescription: "Free.",
    },
    {
      date: "2026-12-15",
      url: "https://sjpl.bibliocommons.com/events/6a83703f69166f088b92df1d",
      venue: "Bascom Library",
      description: "The meeting is for ages 13-18 and takes place in Group Study Room 2. Registration recommended but not required.",
      registrationClosesBy: "2026-12-16T01:00:00.000Z",
      correctedDescription: "The meeting is for ages 13-18 and takes place in Group Study Room 2.",
    },
    {
      date: "2026-12-15",
      url: "https://sjpl.bibliocommons.com/v2/events/6a83713669166f088b92df7f",
      venue: "Bascom Library",
      description: "Recommended for ages 6 to 12. Registration is recommended but not required. The library suggests reading Origami Zoo.",
      registrationClosesBy: "2026-12-15T23:14:00.000Z",
      correctedDescription: "Recommended for ages 6 to 12. The library suggests reading Origami Zoo.",
    },
    {
      date: "2026-12-17",
      url: "https://sjpl.bibliocommons.com/events/6a83721e4cb69d003e216ef7",
      venue: "Bascom Library",
      description: "Learn to play chess or join a game. Registration is encouraged but not required.",
      registrationClosesBy: "2026-12-17T23:59:00.000Z",
      correctedDescription: "Learn to play chess or join a game.",
    },
    {
      date: "2026-12-15",
      url: "https://sjpl.bibliocommons.com/events/6abc1962035faf0033d92bd8",
      venue: "Educational Park Library",
      description: "This month we'll be playing bingo. Free. Registration encouraged, but not required.",
      registrationClosesBy: "2026-12-14T18:30:00.000Z",
      correctedDescription: "This month we'll be playing bingo. Free.",
    },
  ];

  for (const { correctedDescription, ...listing } of cases) {
    const event = { ...listing, registration: "required" };
    const corrected = applyVerifiedEventFacts(event);
    assert.equal(requiresAdvanceRegistration(corrected), false);
    assert.equal(requiresAttendanceConfirmation(corrected), true);
    assert.equal(corrected.registrationClosesBy, null);
    assert.equal(corrected.description, correctedDescription);
    assert.equal(corrected.attendanceNote, "The signup panel says registration is required. The event description says it is optional. Confirm registration with " + listing.venue + ".");
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    for (const changed of [
      { ...event, registration: "full" },
      { ...event, registration: "closed" },
      { ...event, registration: "none" },
      { ...event, description: "Registration is now required." },
      { ...event, date: "2026-12-18" },
    ]) {
      assert.deepEqual(applyVerifiedEventFacts(changed), changed);
    }
  }
});

test("Cupertino's May 1 FootGolf tournament publishes the player signup terms", () => {
  const event = {
    date: "2027-05-01",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/FootGolf-Tournament/FootGolf-Tournament-Event",
    category: "community",
    kidFriendly: false,
    cost: null,
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.category, "sports");
  assert.equal(corrected.kidFriendly, true);
  assert.equal(requiresAdvanceRegistration(corrected), true);
  assert.equal(corrected.attendanceNote, "Registration to play opens in February 2027.");
  assert.equal(corrected.cost, null);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const later = { ...event, date: "2028-05-01" };
  assert.deepEqual(applyVerifiedEventFacts(later), later);
  const full = { ...event, registration: "full" };
  assert.equal(applyVerifiedEventFacts(full).registration, "full");
});

test("Sunnyvale's December 15 Paws to Read uses its scheduled slots and required signup", () => {
  const url = "https://sunnyvale.libcal.com/event/17103779";
  const inbound = {
    title: "Paws to Read",
    startsAt: "2026-12-15T00:00:00-08:00",
    endsAt: null,
    sourceUrl: url,
  };
  const presentation = normalizeInboundEventPresentation(inbound);
  assert.equal(presentation.time, "3:30 PM");
  assert.equal(presentation.endTime, "4:30 PM");
  assert.equal(presentation.kidFriendly, true);

  const event = { ...presentation, date: "2026-12-15" };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(requiresAdvanceRegistration(corrected), true);
  assert.equal(corrected.attendanceNote, "Register for one time slot through the library's event page.");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  for (const registration of ["full", "closed"]) {
    assert.equal(applyVerifiedEventFacts({ ...event, registration }).registration, registration);
  }
  const later = { ...event, date: "2027-01-19" };
  assert.deepEqual(applyVerifiedEventFacts(later), later);
});

test("the December 8 Los Altos concert links to both performances and keeps its dated evidence", () => {
  const event = {
    date: "2026-12-08",
    time: "7:30 PM",
    source: "Los Altos Stage Company",
    category: "arts",
    url: "https://losaltosstage.org/events/james-lanman-king-of-christmas-2/",
    occurrenceEvidence: {
      kind: "first-party-occurrence-page",
      sourceUrl: "https://losaltosstage.org/?rhc_action=get_icalendar_events&ID=11420",
      date: "2026-12-08",
      time: "7:30 PM",
    },
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.url, "https://losaltosstage.org/james-lanman-concert/");
  assert.equal(corrected.category, "music");
  assert.deepEqual(corrected.occurrenceEvidence, event.occurrenceEvidence);
  assert.equal(showtimeEvidenceMatchesUrl(corrected), true);
  assert.equal(showtimeEvidenceMatchesUrl({
    ...corrected,
    occurrenceEvidence: {
      ...corrected.occurrenceEvidence,
      sourceUrl: "https://losaltosstage.org/?rhc_action=get_icalendar_events&ID=11179",
    },
  }), false);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
});

test("Kepler's distinguishes the February 9 reception from the conversation", () => {
  const event = {
    date: "2027-02-09",
    url: "https://www.keplers.org/upcoming-events-internal/keegan-rumancik",
    time: "5:30 PM",
    endTime: "7:00 PM",
    description: "Hear The Eq School founder Genny Rumancik.",
  };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(verified.time, "5:30 PM");
  assert.equal(verified.attendanceNote, "Wine reception at 5:30 PM, conversation at 6 PM, and book signing at 7 PM.");
  assert.equal(verified.description, "Hear The EQ School founder Genny Rumancik.");
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  const rescheduled = { ...event, date: "2027-02-10" };
  assert.deepEqual(applyVerifiedEventFacts(rescheduled), rescheduled);
  const differentStart = { ...event, time: "6:00 PM" };
  assert.deepEqual(applyVerifiedEventFacts(differentStart), differentStart);
});

test("Stanford's December 9 listings preserve each event's attendance conditions", () => {
  const raw = { source: "Stanford Events", date: "2026-12-09", time: "12:00 PM", cost: null };
  const seminar = {
    ...raw,
    url: "https://events.stanford.edu/event/hai-seminar-with-angele-christin-in-conversation-with-hannah-zeavin",
    venue: "Gates Computer Science Building",
    attendanceNote: "Room 119. Register through the event page to attend on Zoom.",
  };
  const rounds = {
    ...raw,
    url: "https://events.stanford.edu/event/medicine-grand-rounds-with-marc-abrahams",
    venue: "Li Ka Shing Center",
  };
  const verifiedSeminar = applyVerifiedEventFacts(seminar);
  assert.equal(verifiedSeminar.cost, "free");
  assert.match(verifiedSeminar.attendanceNote, /Walk-ins are welcome if space is available/);
  assert.match(verifiedSeminar.attendanceNote, /register through the event page to attend on Zoom/i);
  assert.equal(verifiedSeminar.registration, undefined);

  const verifiedRounds = applyVerifiedEventFacts(rounds);
  assert.equal(verifiedRounds.venue, "Li Ka Shing Center, Berg Hall");
  assert.equal(requiresAttendanceConfirmation(verifiedRounds), true);
  assert.match(verifiedRounds.attendanceNote, /members of its community/);
  for (const [before, after] of [[seminar, verifiedSeminar], [rounds, verifiedRounds]]) {
    assert.deepEqual(applyVerifiedEventFacts(after), after);
    const moved = { ...before, date: "2026-12-10" };
    assert.deepEqual(applyVerifiedEventFacts(moved), moved);
  }

  const full = { ...seminar, registration: "full", attendanceNote: "In-person tickets are sold out." };
  assert.equal(applyVerifiedEventFacts(full).attendanceNote, full.attendanceNote);
  assert.equal(applyVerifiedEventFacts(full).registration, "full");
});

test("a retained attendance note survives display apostrophe normalization without repeating", () => {
  const source = {
    date: "2026-12-09",
    url: "https://events.stanford.edu/event/challenges-in-humanitarian-health-focus-on-sudan",
    attendanceNote: "Select Register on Stanford's event page to sign up for the free Zoom webinar. Keep the confirmation email.",
  };
  const corrected = applyVerifiedEventFacts(source);
  assert.equal(corrected.attendanceNote, "Select Register on Stanford’s event page to sign up for the free Zoom webinar. Keep the confirmation email.");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
});

test("Alviso's STEM Sunday opens sign-up in person before the program", () => {
  const event = {
    date: "2026-12-06",
    url: "https://sjpl.bibliocommons.com/v2/events/69c588e69057005337d09001",
    registration: "required",
    description: "Free. In-person registration required. Participants can register for the program 30 minutes prior to the start of the program at the information desk.",
  };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(registrationLabel(verified), "Register in person");
  assert.equal(verified.description, `Free. ${verified.attendanceNote}`);
  assert.equal(verified.attendanceNote, "In-person registration opens at the information desk 30 minutes before the program.");
  assert.equal(requiresAdvanceRegistration(verified), true);
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);

  const full = applyVerifiedEventFacts({ ...event, registration: "full" });
  assert.equal(registrationLabel(full), "Registration full");
  assert.equal(registrationLabel(event), "Reserve ahead");
});

test("the Los Altos writing workshop is for caregivers despite a broad library audience tag", () => {
  const event = {
    date: "2026-12-07",
    url: "https://sccl.bibliocommons.com/events/6a8e25f42dac6e003721b7ac",
    category: "family",
    kidFriendly: true,
    audienceAge: "all",
    sourceAudiences: ["Adults", "Kids: Grades K-8", "Older Adults"],
  };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(verified.category, "education");
  assert.equal(verified.kidFriendly, false);
  assert.equal(verified.audienceAge, "adult");
  assert.deepEqual(verified.sourceAudiences, event.sourceAudiences);
  const otherDate = { ...event, date: "2026-12-08" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("December 8 Stanford listings keep the organizer's admission and online details", () => {
  const saroyan = {
    date: "2026-12-08", url: "https://events.stanford.edu/event/2026-saroyan-prize",
    cost: null, venue: "Green Library, Bing Wing",
  };
  const ceremony = applyVerifiedEventFacts(saroyan);
  assert.equal(ceremony.cost, "free");
  assert.match(ceremony.attendanceNote, /Bender Room.*register through the event page/);
  assert.deepEqual(applyVerifiedEventFacts(ceremony), ceremony);

  const talk = {
    date: "2026-12-08", url: "https://events.stanford.edu/event/chinese-railroad-workers",
    venue: "CEMEX Auditorium", registration: "required", attendanceNote: "Registration required.",
  };
  const hybrid = applyVerifiedEventFacts(talk);
  assert.equal(hybrid.onlineUrl, "https://forms.gle/cvWNJZT3um7gfhuy5");
  assert.match(hybrid.attendanceNote, /Registration required.*in-person or Zoom attendance/);
  assert.equal(hybrid.venue, talk.venue);
  assert.equal(hybrid.registration, talk.registration);
  assert.deepEqual(applyVerifiedEventFacts(hybrid), hybrid);

  for (const event of [saroyan, talk]) {
    const anotherDate = { ...event, date: "2026-12-09" };
    assert.equal(applyVerifiedEventFacts(anotherDate), anotherDate);
  }
});

test("Stanford's Sudan webinar requires Zoom registration and is free", () => {
  const event = {
    date: "2026-12-09",
    url: "https://events.stanford.edu/event/challenges-in-humanitarian-health-focus-on-sudan",
    cost: null,
    virtual: true,
    description: "",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(fixed.cost, "free");
  assert.equal(fixed.registration, "required");
  assert.equal(fixed.onlineUrl, "https://stanford.zoom.us/webinar/register/WN_2c-5muWkToepx9iYecQ5Xw");
  assert.match(fixed.description, /patients and health workers face in Sudan/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const closed = { ...event, registration: "closed" };
  assert.equal(applyVerifiedEventFacts(closed).registration, "closed");
});

test("the public Hoover Tower program keeps free walk-in admission on refresh", () => {
  const event = {
    date: "2026-12-07",
    url: "https://events.stanford.edu/event/coffee-donuts-doughboys-at-hoover-tower",
    venue: "Hoover Tower", time: "8:30 AM", endTime: "10:00 AM", cost: null, description: "",
  };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(verified.cost, "free");
  assert.equal(verified.registration, "none");
  assert.match(verified.attendanceNote, /Drop-ins welcome.*Hoover Tower Rotunda/);
  assert.match(verified.description, /librarians who brought them reading materials/);
  assert.equal(verified.time, event.time);
  assert.equal(verified.endTime, event.endTime);
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  const closed = { ...event, registration: "closed", attendanceNote: "The organizer has closed admission." };
  assert.deepEqual(applyVerifiedEventFacts(closed), closed);
});

test("Jess Lee's paid ticket sale replaces the venue's placeholder for the verified show", () => {
  const venueUrl = "https://www.sanjose.org/theaters/events/jess-lee-radiant-2027-north-america-tour-san-jose";
  for (const url of [venueUrl, venueUrl + "-0"]) {
    const event = {
      date: "2027-02-28", title: "Jess Lee Radiant 2027 North America Tour — San Jose",
      source: "San Jose Theaters", venue: "San Jose Civic", time: "8:00 PM", url,
      cost: null,
      description: "Jess Lee performs at San Jose Civic. Please note: A ticketing link is coming soon!",
      attendanceNote: "The venue says a ticket link is coming soon.",
      occurrenceEvidence: {
        kind: "first-party-occurrence-page", date: "2027-02-28", time: "8:00 PM", sourceUrl: url,
      },
    };
    const verified = applyVerifiedEventFacts(event);
    assert.equal(verified.cost, "paid");
    assert.equal(verified.description, "Jess Lee performs at San Jose Civic.");
    assert.equal(verified.attendanceNote, "The organizer lists December 11 at 1 PM Pacific as the start of ticket sales on Eventbrite.");
    assert.equal(verified.url, url);
    assert.equal(verified.occurrenceEvidence, event.occurrenceEvidence);
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);

    const otherDate = { ...event, date: "2027-03-01" };
    assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  }
});

test("Kepler's wine tasting retains its adult audience and program details on refresh", () => {
  const source = {
    date: "2027-02-12",
    url: "https://www.keplers.org/upcoming-events-internal/mondavi",
    title: "Wine, Conversation & Stories with Michael Mondavi and David Glancy",
    description: "Michael Mondavi joins David Glancy for a conversation and a glass or two.",
    locality: "Menlo Park",
    time: "5:30 PM",
    audienceAge: "all",
  };
  const verified = applyVerifiedEventFacts(source);
  assert.equal(verified.audienceAge, "adult");
  assert.equal(verified.kidFriendly, false);
  assert.match(verified.description, /wine tasting led by Kristin Campbell/i);
  assert.equal(verified.locality, source.locality);
  assert.equal(verified.time, source.time);
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  const otherDate = { ...source, date: "2027-02-13" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Bill Kee Park's groundbreaking keeps its public event link and named location on refresh", () => {
  const source = {
    date: "2026-12-09", source: "City Newsletter", city: "san-jose",
    title: "Bill Kee Park Groundbreaking Ceremony", venue: "Rinconada Drive",
    address: "Rinconada Drive, adjacent to the Almaden Expressway and Curtner Avenue off-ramp, San José",
    time: "10:00 AM", endTime: "10:45 AM", category: "outdoor", url: "",
    description: "City leaders and Bill Kee's family break ground on a 1.2-acre project.",
    blurb: "Watch city leaders break ground on a 1.2-acre site.",
  };
  const event = applyVerifiedEventFacts(source);
  assert.equal(event.url, "https://www.chcp.org/event-6937087");
  assert.equal(event.venue, "Bill Kee Park site");
  assert.equal(event.address, source.address);
  assert.equal(event.category, "community");
  assert.doesNotMatch(`${event.description} ${event.blurb}`, /acre/);
  assert.deepEqual(applyVerifiedEventFacts(event), event);
});

test("the verified Chanticleer matinee keeps its box-office facts on refresh", () => {
  const source = {
    date: "2026-12-23", time: "4:00 PM", title: "Chanticleer Concert", cost: "",
    url: "https://events.scu.edu/center-for-spirituality-and-faith/event/517236-chanticleer-concert",
  };
  const event = applyVerifiedEventFacts(source);
  assert.equal(event.title, "A Chanticleer Christmas");
  assert.equal(event.cost, "paid");
  assert.equal(event.time, "4:00 PM");
  assert.equal(event.endTime, "6:00 PM");
  assert.match(event.url, /^https:\/\/www\.chanticleer\.org\/202627-concerts\//);
  assert.deepEqual(applyVerifiedEventFacts(event), event);

  const otherEvent = { ...source, time: "6:30 PM", url: "https://events.scu.edu/another-concert" };
  assert.deepEqual(applyVerifiedEventFacts(otherEvent), otherEvent);
});

test("Chanticleer's evening performance uses its own paid concert listing", () => {
  const source = {
    id: "evening", date: "2026-12-23", time: "6:30 PM", title: "Chanticleer Concert",
    source: "Santa Clara University", city: "santa-clara", venue: "Mission Santa Clara de Asís",
    url: "https://events.scu.edu/center-for-spirituality-and-faith/event/517241-chanticleer-concert",
  };
  const evening = applyVerifiedEventFacts(source);
  assert.equal(evening.time, "6:30 PM");
  assert.equal(evening.endTime, "8:30 PM");
  assert.equal(evening.cost, "paid");
  assert.match(evening.url, /-der88$/);
  assert.deepEqual(applyVerifiedEventFacts(evening), evening);
  const matinee = applyVerifiedEventFacts({
    ...source, id: "matinee", time: "4:00 PM",
    url: "https://events.scu.edu/center-for-spirituality-and-faith/event/517236-chanticleer-concert",
  });
  assert.equal(fuzzyDedupEvents(deduplicateEventSlots([matinee, evening])).kept.length, 2);
});

test("SAP Center game listings distinguish the ticketed game from the Breakaway Bay package", () => {
  for (const [slug, date, time, opposingTeam] of [
    ["sharks-vs-kings-27", "2026-12-11", "7:00 PM", "Los Angeles Kings"],
    ["sharks-vs-kings-31", "2027-01-02", "4:00 PM", "Toronto Maple Leafs"],
    ["sharks-vs-kings-35", "2027-01-09", "7:00 PM", "New York Rangers"],
    ["sharks-vs-kings-36", "2027-01-18", "1:00 PM", "Utah Mammoth"],
  ]) {
    const source = {
      date, time, cost: "paid", title: "Sharks home game",
      url: "https://www.sapcenter.com/events/detail/" + slug,
      description: "Your Breakaway Bay Admission Includes a meal. Special Guest Appearances between 5-6:30.",
      blurb: "Start with Breakaway Bay before puck drop.",
    };
    const game = applyVerifiedEventFacts(source);
    assert.equal(game.url, source.url);
    assert.equal(game.time, time);
    assert.equal(game.cost, "paid");
    assert.ok(game.description.includes(opposingTeam));
    assert.doesNotMatch(game.description + game.blurb, /Breakaway Bay|5-6:30/);
    assert.match(game.attendanceNote, /separately ticketed.*game ticket/);
    assert.deepEqual(applyVerifiedEventFacts(game), game);
  }
});

test("Sunnyvale programs inherit their dated bulletin only when the newsletter event has no link", () => {
  const fixtures = [
    {
      date: "2026-12-12", title: "EasyTech Seniors: Emergency Features on Your Smartphone",
      venue: "Sunnyvale Main Library Fiction Room", bulletin: "434ddd6",
    },
    {
      date: "2027-03-06", title: "Community Clothing Swap",
      venue: "Sunnyvale Community Center", bulletin: "43292b7",
    },
  ];
  for (const { bulletin, ...event } of fixtures) {
    const source = { ...event, source: "City Newsletter", city: "sunnyvale", url: "" };
    const fixed = applyVerifiedEventFacts(source);
    assert.ok(fixed.url.endsWith("/" + bulletin));
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const directlyLinked = { ...source, url: "https://www.sunnyvale.ca.gov/example-event" };
    assert.deepEqual(applyVerifiedEventFacts(directlyLinked), directlyLinked);
  }
});

test("the EasyTech bulletin fills in free admission and the library street address", () => {
  const event = {
    date: "2026-12-12", city: "sunnyvale", source: "City Newsletter",
    title: "EasyTech Seniors: Emergency Features on Your Smartphone",
    venue: "Sunnyvale Main Library Fiction Room",
    address: "Sunnyvale Main Library Fiction Room", cost: null,
    url: "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/434ddd6",
  };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(verified.address, "665 W. Olive Ave., Sunnyvale, CA 94086");
  assert.equal(verified.audienceAge, "adult");
  assert.equal(verified.venue, event.venue);
  assert.equal(verified.cost, "free");
  assert.equal(verified.registration, "none");
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
});

test("December 11 drop-in drawing uses the Anderson's published hours and admission", () => {
  const event = {
    date: "2026-12-11", url: "https://events.stanford.edu/event/anderson-friday-drop-in-drawing",
    venue: "Anderson Collection at Stanford University",
    address: "Anderson Collection at Stanford University", endTime: null, cost: null,
  };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(verified.address, "314 Lomita Dr, Stanford, CA 94305");
  assert.equal(verified.time, "12:00 PM");
  assert.equal(verified.endTime, "1:00 PM");
  assert.equal(verified.cost, "free");
  assert.equal(verified.registration, "none");
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "closed" }).registration, "closed");
  assert.equal(applyVerifiedEventFacts({ ...event, date: "2027-01-08" }).endTime, null);
});

test("Saratoga's December Quarry Park workdays carry the volunteer signup and audience rules", () => {
  for (const date of ["2026-12-16", "2026-12-19"]) {
    const event = {
      date, title: "Let's Work! Quarry Park Volunteer Clean-Up", source: "City Newsletter", city: "saratoga",
      url: "https://saratoga.volunteerlocal.com/volunteer/?id=53322",
      audienceAge: "kids", kidFriendly: true,
    };
    const fixed = applyVerifiedEventFacts(event);
    assert.equal(requiresAdvanceRegistration(fixed), true);
    assert.equal(fixed.audienceAge, "all");
    assert.equal(fixed.kidFriendly, false);
    assert.equal(applyVerifiedEventFacts({ ...event, registration: "full" }).registration, "full");
    const workday = { ...event, title: "Let's Work! Quarry Park Volunteer Workday" };
    assert.deepEqual(applyVerifiedEventFacts(workday), { ...fixed, title: workday.title });
    const closed = { ...workday, registration: "closed" };
    assert.equal(applyVerifiedEventFacts(closed).registration, "closed");
    const unrelated = { ...workday, date: "2026-12-17" };
    assert.deepEqual(applyVerifiedEventFacts(unrelated), unrelated);
  }
});

test("Cupertino's Family Trivia Day displays the conflicting registration guidance", () => {
  const source = {
    date: "2026-12-29",
    url: "https://sccl.bibliocommons.com/v2/events/6afe82e4e4f7a1002c08eba4",
    description: "Teams can have 2–6 people. Registration recommended.",
    registration: "required",
    registrationClosesBy: "2026-12-30T00:00:00.000Z",
  };
  const fixed = applyVerifiedEventFacts(source);
  assert.equal(fixed.registration, null);
  assert.equal(fixed.registrationClosesBy, null);
  assert.equal(requiresAttendanceConfirmation(fixed), true);
  assert.match(fixed.attendanceNote, /requires signup.*closes at 4 PM.*recommends signing up/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const full = { ...source, registration: "full" };
  assert.deepEqual(applyVerifiedEventFacts(full), full);
});

test("Bascom's origami signup conflict survives refresh without losing the program details", () => {
  const source = {
    date: "2026-12-08",
    url: "https://sjpl.bibliocommons.com/v2/events/6a83713669166f088b92df7e",
    description: "Supplies are provided. Registration is recommended but not required.",
    registration: "required",
    registrationClosesBy: "2026-12-08T23:14:00.000Z",
  };
  const fixed = applyVerifiedEventFacts(source);
  assert.equal(fixed.description, "Supplies are provided.");
  assert.equal(fixed.registration, null);
  assert.equal(fixed.registrationClosesBy, null);
  assert.equal(requiresAttendanceConfirmation(fixed), true);
  assert.match(fixed.attendanceNote, /requires signup.*makes signup optional.*Bascom Library/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
});

test("Cupertino's Freedom Readers club carries its in-person signup requirement", () => {
  const source = {
    date: "2026-12-29",
    url: "https://sccl.bibliocommons.com/v2/events/6afe842e22b92c0041aae375",
    description: "In-person registration required at the children's reference desk.",
    registration: null,
  };
  const fixed = applyVerifiedEventFacts(source);
  assert.equal(requiresAdvanceRegistration(fixed), true);
  assert.match(fixed.attendanceNote, /Register in person.*reference desk/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
});

test("Stanford curator tours keep their dated calendar links and free admission on refresh", () => {
  const tours = [
    {
      date: "2026-12-10",
      sourceUrl: "https://thethirdplace.is/event/solidpictures1210",
      url: "https://events.stanford.edu/event/copy-of-lunchtime-curator-talk-solid-pictures",
      time: "12:00 PM", endTime: "1:00 PM", address: "328 Lomita Drive, Stanford, CA 94305",
    },
    {
      date: "2026-12-14",
      sourceUrl: "https://docs.google.com/forms/d/e/1FAIpQLScYwW-iVqLd5r6O7BeBrZMCDwXcbX1xDm-IBg0qU6jOuMgSiQ/viewform",
      url: "https://events.stanford.edu/event/curator-led-talk-surfacing-dec",
      time: "1:00 PM", endTime: "2:00 PM", address: "314 Lomita Drive, Stanford, CA 94305",
    },
  ];
  for (const { date, sourceUrl, url, time, endTime, address } of tours) {
    const source = { startsAt: `${date}T00:00:00-08:00`, sourceUrl };
    const normalized = normalizeInboundEventPresentation(source);
    assert.equal(normalized.url, url);
    assert.equal(normalized.time, time);
    assert.equal(normalized.endTime, endTime);

    const event = { ...normalized, date };
    const verified = applyVerifiedEventFacts(event);
    assert.equal(verified.address, address);
    assert.equal(verified.cost, "free");
    assert.match(verified.attendanceNote, /asks guests to RSVP/);
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);

    const otherDate = { url: sourceUrl, date: "2027-01-01" };
    assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
  }
});

test("the January Solid Pictures talk keeps the gallery and free admission on refresh", () => {
  const event = {
    date: "2027-01-07",
    source: "Stanford Events",
    url: "https://events.stanford.edu/event/copy-of-lunchtime-curator-talk-solid-pictures-9909",
    venue: "Cantor Arts Center",
    time: "12:00 PM",
    cost: null,
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.cost, "free");
  assert.match(reviewed.attendanceNote, /Pigott Family Gallery \(142\)/);
  assert.equal(requiresAdvanceRegistration(reviewed), false);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);

  const otherDate = { ...event, date: "2027-01-14" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
  const moved = { ...event, venue: "Anderson Collection" };
  assert.deepEqual(applyVerifiedEventFacts(moved), moved);
  const updatedAdmission = { ...event, cost: "paid" };
  assert.equal(applyVerifiedEventFacts(updatedAdmission).cost, "paid");
});

test("the January 8 Stanford Memorial Church docent tour keeps its published admission", () => {
  const event = {
    date: "2027-01-08",
    url: "https://events.stanford.edu/event/stanford-memorial-church-docent-tour-4159",
    cost: null,
  };
  assert.equal(applyVerifiedEventFacts(event).cost, "free");
  for (const updated of [
    { ...event, date: "2027-01-15" },
    { ...event, cost: "paid" },
    { ...event, costNote: "Suggested donation" },
  ]) assert.deepEqual(applyVerifiedEventFacts(updated), updated);
});

test("Los Gatos author talk retains the library's schedule and advance registration on refresh", () => {
  const date = "2027-01-21";
  const url = "https://libraryc.org/losgatoscalibrary/260727";
  const presentation = normalizeInboundEventPresentation({
    startsAt: `${date}T00:00:00-08:00`, sourceUrl: url, virtual: true,
  });
  assert.equal(presentation.time, "11:00 AM");
  assert.equal(presentation.endTime, "12:00 PM");

  const event = {
    ...presentation, date,
    description: "Author Stephanie Krzywonos discusses her memoir. It can be watched live on this date, or as a recording any time afterward.",
  };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(verified.cost, "free");
  assert.equal(requiresAdvanceRegistration(verified), true);
  assert.match(verified.attendanceNote, /Register in advance/);
  assert.equal(verified.description, "Author Stephanie Krzywonos discusses her memoir. A recording will be available after the talk.");
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "closed" }).registration, "closed");
});

test("Los Gatos Nature Book Club links to the club from the dated newsletter listing", () => {
  const event = {
    title: "Nature Book Club: The Blue Hours",
    startsAt: "2027-02-07T11:00:00-08:00",
    sourceUrl: "https://losgatos.aspendiscovery.org/Union/Search?view=list&lookfor=Stephanie%20Krzywonos&searchIndex=Keyword&searchSource=local",
  };
  const presentation = normalizeInboundEventPresentation(event);
  assert.equal(presentation.url, "https://www.losgatosca.gov/2338/Book-Clubs");
  assert.equal(presentation.time, "11:00 AM");
  assert.equal(normalizeInboundEventPresentation({ ...event, title: "Another book club" }).url, event.sourceUrl);
});

test("dated attendance corrections keep public listings and remove their ineligible copies", () => {
  const firstFriday = {
    date: "2026-12-04", time: "5:00 PM", venue: "Harmony House", source: "Stanford Events",
    title: "First Fridays at IDA (Social)", url: "https://events.stanford.edu/event/first-fridays-at-ida-social",
  };
  assert.equal(isEventPublishable(firstFriday), false);
  assert.equal(isEventPublishable({ ...firstFriday, date: "2027-02-05" }), true);
  assert.equal(isEventPublishable({
    ...firstFriday, title: "F1RST FR(IDA)Y: heart & hearth", url: "https://events.stanford.edu/event/f1rst-friday-3",
  }), true);

  const preview = {
    date: "2027-04-22", venue: "Gamble Garden", source: "Gamble Garden", title: "Spring Tour Preview Party",
    url: "https://www.gamblegarden.org/event/spring-tour-preview-party/",
  };
  assert.equal(isEventPublishable(preview), false);
  const tour = applyVerifiedEventFacts({
    ...preview, date: "2027-04-23", title: "Spring Tour", endTime: "4:00 PM",
    url: "https://www.gamblegarden.org/event/springtoursaturday/",
  });
  assert.equal(isEventPublishable(tour), true);
  assert.equal(tour.endTime, null);
  assert.match(tour.attendanceNote, /4 PM closing Saturday/);

  const bookClub = applyVerifiedEventFacts({
    date: "2026-12-13", time: "11:00 AM", source: "City Newsletter", city: "los-gatos",
    title: "Nature Book Club: Raising Hare", url: "https://www.losgatosca.gov/2828/Los-Gatos-Public-Library",
  });
  assert.equal(bookClub.endTime, "12:00 PM");
  assert.equal(bookClub.url, "https://losgatosca.libcal.com/event/18082692");
  assert.match(bookClub.attendanceNote, /Conference Room/);
  assert.deepEqual(applyVerifiedEventFacts(bookClub), bookClub);
});

test("the Los Gatos Cookbook Swap keeps the library's category and room on refresh", () => {
  const event = {
    date: "2026-12-09",
    title: "Cookbook Swap",
    url: "https://losgatosca.libcal.com/event/17377130",
    venue: "Los Gatos Library",
    category: "education",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.deepEqual(corrected, {
    ...event,
    category: "food",
    attendanceNote: "The swap meets in the Conference Room.",
  });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const otherDate = { ...event, date: "2026-12-16" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("dated source corrections retain public admission and venue facts on refresh", () => {
  const screening = {
    date: "2026-12-03", url: "https://events.stanford.edu/event/film-screening-of-ulya",
    registration: "closed", cost: null,
  };
  assert.equal(applyVerifiedEventFacts(screening).cost, "free");
  assert.equal(applyVerifiedEventFacts(screening).registration, "closed");

  const reception = {
    date: "2026-12-08", url: "https://events.sjsu.edu/event/opening-reception-hammer2-gallery-impressions",
  };
  const gallery = applyVerifiedEventFacts(reception);
  assert.equal(gallery.cost, "free");
  assert.equal(requiresAdvanceRegistration(gallery), false);
  assert.match(gallery.attendanceNote, /register at the door/);
  assert.deepEqual(applyVerifiedEventFacts(gallery), gallery);

  const game = {
    date: "2026-12-08", url: "https://events.sjsu.edu/event/mens-basketball-san-jose-state-vs-long-beach-st-2076",
    time: "7:00 PM", venue: null,
  };
  const correctedGame = applyVerifiedEventFacts(game);
  assert.equal(correctedGame.venue, "Provident Credit Union Event Center");
  assert.match(correctedGame.address, /^290 S 7th St/);
  assert.equal(correctedGame.cost, "paid");
  assert.equal(correctedGame.time, game.time);
  const otherDate = { ...game, date: "2026-12-09" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);

  const choir = {
    date: "2026-12-20", url: "https://events.scu.edu/center-for-spirituality-and-faith/event/517232-the-choral-project-concert",
  };
  const concert = applyVerifiedEventFacts(choir);
  assert.equal(concert.title, "Winter's Gifts: LIGHT");
  assert.equal(concert.url, "https://www.choralproject.org/wintersgifts");
  assert.equal(concert.cost, "paid");
  assert.match(concert.attendanceNote, /\$50 standard.*\$45.*\$25/);
  assert.deepEqual(applyVerifiedEventFacts(concert), concert);

  const reenactment = {
    date: "2026-12-06",
    url: "https://events.scu.edu/diversity/event/339910-la-virgen-del-tepayac-our-lady-of-guadalupe",
    title: "La Virgen del Tepayac (Our Lady of Guadalupe)",
    time: "12:00 PM",
  };
  assert.deepEqual(applyVerifiedEventFacts(reenactment), {
    ...reenactment, title: "La Virgen del Tepeyac (Our Lady of Guadalupe)",
  });
});

test("dated listings keep source-verified admission and family details on refresh", () => {
  const ceremony = {
    date: "2026-12-04",
    url: "https://events.stanford.edu/event/us-army-commissioning-ceremony-2lt-tasheena-thompson",
    title: "U.S. Army Commissioning Ceremony – 2Lt TaSheena Thompson",
    description: "Celebrate Ta Sheena Thompson's commissioning.",
    cost: null,
    time: "10:00 AM",
  };
  const verified = applyVerifiedEventFacts(ceremony);
  assert.equal(verified.title, "U.S. Army Commissioning Ceremony – 2LT TaSheena Thompson");
  assert.equal(verified.description, "Celebrate TaSheena Thompson's commissioning.");
  assert.equal(verified.cost, "free");
  assert.equal(verified.time, "10:00 AM");
  assert.match(verified.attendanceNote, /Doors open at 9:30 AM.*RSVP/);
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);

  const treeLighting = {
    date: "2026-12-04",
    url: "https://www.santaclaraca.gov/our-city/departments-g-z/parks-recreation/parks-recreation-special-events/holiday-tree-lighting",
    city: "santa-clara",
    venue: "Central Park",
    title: "Holiday Tree Lighting",
    source: "City Newsletter",
    kidFriendly: false,
  };
  assert.deepEqual(applyVerifiedEventFacts(treeLighting), {
    ...treeLighting, title: "Annual Holiday Tree Lighting", kidFriendly: true,
  });
  const unrelatedDate = { ...treeLighting, date: "2027-12-03" };
  assert.deepEqual(applyVerifiedEventFacts(unrelatedDate), unrelatedDate);

  const show = {
    date: "2027-02-16",
    url: "https://broadwaysanjose.com/shows/mrs-doubtfire/",
    time: "7:30 PM",
    cost: null,
  };
  const ticketed = applyVerifiedEventFacts(show);
  assert.equal(ticketed.cost, "paid");
  assert.match(ticketed.address, /^255 Almaden Boulevard/);
  assert.match(ticketed.attendanceNote, /Every guest needs a ticket.*recommends the show for ages 8 and up/);
  assert.equal(ticketed.time, "7:30 PM");
  assert.deepEqual(applyVerifiedEventFacts(ticketed), ticketed);
});

test("the Dallas Pulse match uses the arena's start time when the ticket feed returns 3 PM", () => {
  const match = {
    date: "2027-01-17",
    source: "Ticketmaster",
    time: "3:00 PM",
    url: "https://www.ticketmaster.com/norcal-rumble-vs-dallas-pulse-volleyball-san-jose-california-01-17-2027/event/1C006577001C4CA3",
  };
  assert.deepEqual(applyVerifiedEventFacts(match), { ...match, time: "7:00 PM" });
  const changedTime = { ...match, time: "4:00 PM" };
  assert.deepEqual(applyVerifiedEventFacts(changedTime), changedTime);
});

test("the Laguna Seca BioBlitz links to the organizer's registration", () => {
  const event = {
    date: "2026-12-13",
    source: "City Newsletter",
    title: "Laguna Seca BioBlitz",
    venue: "Laguna Seca",
    url: "",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.url, "https://www.eventbrite.com/e/laguna-seca-bioblitz-tickets-2003830495955");
  assert.equal(corrected.venue, "Laguna Seca Open Space Preserve");
  assert.equal(corrected.category, "outdoor");
  assert.equal(corrected.kidFriendly, true);
  assert.equal(requiresAdvanceRegistration(corrected), true);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
});

test("Children's Discovery Museum storytime retains its all-ages audience and museum admission", () => {
  const storytime = {
    title: "All Ages Storytime: Ten on the Sled",
    date: "2026-12-08",
    time: "11:30 AM",
    url: "https://www.cdm.org/recurring-event/all-ages-storytime/",
    source: "City Newsletter",
    audienceAge: "kids",
    cost: null,
    attendanceNote: "Meet in the theatre.",
  };
  const corrected = applyVerifiedEventFacts(storytime);
  assert.deepEqual(corrected, {
    ...storytime,
    audienceAge: "all",
    cost: "paid",
    costNote: "Included with museum admission.",
    attendanceNote: "Meet in the theatre. Included with museum admission.",
  });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const freeSession = { ...storytime, date: "2026-12-15", cost: "free" };
  assert.deepEqual(applyVerifiedEventFacts(freeSession), { ...freeSession, audienceAge: "all" });

  const toddlerStorytime = {
    ...storytime,
    title: "Toddler Storytime",
    url: "https://www.cdm.org/recurring-event/toddler-storytime/",
  };
  assert.deepEqual(applyVerifiedEventFacts(toddlerStorytime), toddlerStorytime);
});

test("December 3 Stanford talks preserve free admission and the organizer's signup terms", () => {
  const jana = {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/the-child-of-freedom-temporal-sovereignty-in-habsburg-bohemia",
    attendanceNote: "Livestream available through the event page.",
  };
  const seminar = applyVerifiedEventFacts(jana);
  assert.equal(seminar.cost, "free");
  assert.ok(requiresAdvanceRegistration(seminar));
  assert.match(seminar.attendanceNote, /Livestream.*William J\. Perry Conference Room/);
  assert.equal(applyVerifiedEventFacts({ ...jana, registration: "closed" }).registration, "closed");
  assert.deepEqual(applyVerifiedEventFacts(seminar), seminar);

  for (const [slug, note] of [
    ["maisha-winn-futuring-black-lives-independent-black-institutions-and-the-literary-imagination", /CCSRE Conference Room.*signup form/],
    ["the-art-of-edmonia-lewis", /Roble Gym Lounge.*requests an RSVP/],
  ]) {
    const event = { date: "2026-12-03", url: "https://events.stanford.edu/event/" + slug };
    const corrected = applyVerifiedEventFacts(event);
    assert.equal(corrected.cost, "free");
    assert.equal(requiresAdvanceRegistration(corrected), false);
    assert.match(corrected.attendanceNote, note);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
});

test("the Cantor performance preserves free auditorium access with optional advance signup", () => {
  const event = {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/forms-frequencies-xina-xurner-with-tzotzona",
    time: "6:00 PM", endTime: "7:30 PM", venue: "Cantor Arts Center",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.venue, "Cantor Arts Center Auditorium");
  assert.equal(corrected.cost, "free");
  assert.equal(corrected.time, "6:00 PM");
  assert.equal(requiresAdvanceRegistration(corrected), false);
  assert.match(corrected.attendanceNote, /starts at 6:30 PM.*recommends registering/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const otherDate = { ...event, date: "2026-12-04" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the farm's December bouquet sessions keep the verified price and meeting point", () => {
  const event = {
    date: "2026-12-10",
    url: "https://events.stanford.edu/event/copy-of-build-your-own-bouquet-odonohue-family-stanford-educational-farm-4191",
    description: "Make a bouquet. This is a weekly event occuring every Thursday from 10am-2pm through October.",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.description, "Make a bouquet.");
  assert.equal(corrected.costNote, "About $23");
  assert.match(corrected.attendanceNote, /about \$23.*Back Oak Deck.*QR code/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const updatedPrice = applyVerifiedEventFacts({ ...event, costNote: "$25" });
  assert.equal(updatedPrice.costNote, "$25");
  assert.doesNotMatch(updatedPrice.attendanceNote, /\$23/);
  const otherDate = { ...event, date: "2026-12-24" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the late iSing concert keeps its own schedule and reserved-seat admission", () => {
  const event = {
    date: "2026-12-19", time: "4:30 PM", venue: "Mission Santa Clara de Asís",
    url: "https://events.scu.edu/center-for-spirituality-and-faith/event/517231-isings-holiday-concert",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.endTime, "6:00 PM");
  assert.equal(corrected.cost, "paid");
  assert.match(corrected.url, /holidays-the-mission-na4hf$/);
  assert.match(corrected.attendanceNote, /Ages 6 and up.*Seating is reserved/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const differentTime = { ...event, time: "2:00 PM" };
  assert.deepEqual(applyVerifiedEventFacts(differentTime), differentTime);
  const full = applyVerifiedEventFacts({ ...event, registration: "full" });
  assert.equal(full.registration, "full");
});

test("the Cupertino school fundraiser shows card fees in the published description", () => {
  const event = {
    date: "2027-03-20", url: "https://ceefcares.org/2027-ceef-5k/",
    title: "CEEF & CUSD Run for Great Schools 5K + Kids Dash", venue: "Homestead High School",
  };
  for (const prices of [
    "Registration prices are $35 for the 5K, $15 for the Kids Dash, and $90 for a family of 4, and increase on 2/14/2027.",
    "Registration costs $35 for the 5K, $15 for the Kids Dash, and $90 for a family of 4. Prices increase on 2/14/2027.",
  ]) {
    const verified = applyVerifiedEventFacts({ ...event, description: "The race supports local schools. " + prices });
    assert.equal(verified.description, "The race supports local schools. Early registration costs $35 for the 5K, $15 for the Kids Dash, or $90 for a family of four, plus card fees. Prices increase February 14.");
    assert.equal(verified.audienceAge, "all");
    assert.equal(verified.address, "21370 Homestead Rd, Cupertino, CA 95014");
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  }
});

test("Pacific Art League booking data replaces the extracted workshop details", () => {
  const card = {
    id: "inbound-a72afbe86208aa08", date: "2026-12-05", endTime: "8:00 PM",
    description: "Paint holiday decorations. The fee is $155 plus a $10 materials fee.",
  };
  const corrected = applyVerifiedEventFacts(card);
  assert.equal(corrected.endTime, "9:00 PM");
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.costNote, "$185 tuition");
  assert.equal(corrected.description, "Paint holiday decorations.");
  assert.match(corrected.attendanceNote, /Tuition is \$185.*\$10 materials fee/);
  assert.match(corrected.url, /eventtemplate=1564-/);
  assert.ok(requiresAdvanceRegistration(corrected));
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const otherDate = { ...card, date: "2026-12-06" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the public calendar withholds unverified listings without hiding updated access", () => {
  const choir = {
    title: "LeGatos a Cappella at Los Gatos Magical Memories Holiday Program",
    source: "City Newsletter", city: "los-gatos", date: "2026-12-12",
    venue: null, time: "5:00 PM", endTime: "9:00 PM", url: "https://www.lgmusic.org/",
  };
  assert.equal(isEventPublishable(choir), false);
  assert.equal(isEventPublishable({ ...choir, venue: "Old Town Los Gatos", time: "3:30 PM" }), true);

  const gathering = {
    title: "DAAAS x CCSRE Autumn Gathering 2026", date: "2026-12-03",
    source: "Stanford Events", url: "https://events.stanford.edu/event/ccsre-student-winter-party",
  };
  assert.equal(isEventPublishable(gathering), false);
  assert.equal(isEventPublishable({ ...gathering, sourceAudiences: ["Everyone"] }), true);
});

test("the December 3 Stanford listings retain verified gallery and stream instructions", () => {
  const event = (slug) => ({ date: "2026-12-03", url: "https://events.stanford.edu/event/" + slug });
  const curator = event("copy-of-lunchtime-curator-talk-california-current-art-and-histories-from-the-bay-area");
  const gallery = applyVerifiedEventFacts(curator);
  assert.equal(gallery.cost, "free");
  assert.equal(gallery.registration, undefined);
  assert.match(gallery.attendanceNote, /Freidenrich Family Gallery \(room 221\).*Register button/);
  assert.equal(applyVerifiedEventFacts({ ...curator, date: "2026-12-10" }).attendanceNote, undefined);
  assert.deepEqual(applyVerifiedEventFacts(gallery), gallery);

  const geology = event("geophysics-seminar-kirsty-tinto-from-mussels-to-mantle-predicting-the-impacts-of-21st-century-sea-level-change-in-greenland-communities");
  const hybrid = applyVerifiedEventFacts({ ...geology, venue: "Mitchell Earth Sciences" });
  assert.equal(hybrid.venue, "Mitchell Earth Sciences");
  assert.match(hybrid.attendanceNote, /room 350\/372.*Zoom details.*View stream information/);
  assert.deepEqual(applyVerifiedEventFacts(hybrid), hybrid);

  const politics = event("ivetta-sergeeva-the-authoritarian-passport-how-states-discipline-emigrants-without-repressing-them");
  const virtual = applyVerifiedEventFacts({ ...politics, virtual: true, venue: "Online", address: "" });
  assert.equal(virtual.virtual, true);
  assert.equal(virtual.address, "");
  assert.match(virtual.attendanceNote, /public can join via Zoom.*Stanford ID with room access/);
  assert.deepEqual(applyVerifiedEventFacts(virtual), virtual);
});

test("the dated December People and Sunami shows keep their verified music categories", () => {
  const rockfest = {
    date: "2026-12-05", title: "December People", category: "arts", cost: null,
    url: "https://www.heritagetheatre.org/events/december-people-december-5th",
  };
  const corrected = applyVerifiedEventFacts(rockfest);
  assert.equal(corrected.title, "San Jose Rocks Holiday Rockfest featuring December People");
  assert.equal(corrected.category, "music");
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.costNote, "$49–$69 online including fees");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const otherDate = { ...rockfest, date: "2026-12-06" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);

  const sunami = {
    date: "2026-12-26", category: "community", cost: "paid",
    url: "https://www.sanjose.org/events/sunami-holiday-bay",
  };
  assert.deepEqual(applyVerifiedEventFacts(sunami), { ...sunami, category: "music" });
});

test("Los Gatos High School concerts use the site and hours in the school's calendar", () => {
  const original = {
    id: "inbound-09f2b14611c38d51", date: "2026-12-02",
    title: "Lghs Winter Concert (Orchestra)", city: "los-gatos",
    venue: "Los Gatos High School", address: "Los Gatos High School",
    url: "https://www.lgmusic.org/", time: "7:00 PM", endTime: null,
  };
  const orchestra = applyVerifiedEventFacts(original);
  const choir = applyVerifiedEventFacts({ ...original, id: "inbound-1b6a272a98f61d2b", date: "2026-12-03" });
  const jazz = applyVerifiedEventFacts({ ...original, id: "inbound-1cd5b8260a0226cc", date: "2026-12-10" });

  assert.deepEqual([orchestra.city, choir.city, jazz.city], ["saratoga", "saratoga", "los-gatos"]);
  assert.equal(orchestra.venue, "McAfee Performing Arts and Lecture Center");
  assert.equal(choir.address, "20300 Herriman Ave, Saratoga, CA 95070");
  assert.equal(jazz.venue, "Los Gatos High School Auditorium");
  assert.deepEqual([orchestra.endTime, choir.endTime, jazz.endTime], ["9:00 PM", "8:00 PM", "8:30 PM"]);
  assert.equal(orchestra.url, "https://www.lghs.net/about-us/upcoming-events-calendar");
  assert.deepEqual(applyVerifiedEventFacts(orchestra), orchestra);
  assert.equal(applyVerifiedEventFacts({ ...original, date: "2027-12-02" }).venue, original.venue);
});

test("Saratoga High School winter concerts use the McAfee Center street address", () => {
  const url = "https://www.saratogamusicboosters.org/events.html";
  for (const [date, id] of [
    ["2026-12-08", "inbound-e4a5d609e5ce17b1"],
    ["2026-12-09", "inbound-a82178b4b595ccd7"],
    ["2026-12-11", "inbound-6ef8ee160122c6b1"],
  ]) {
    const event = {
      date, id, url, city: "saratoga", time: "7:00 PM",
      venue: "Saratoga High School", address: "Saratoga High School",
    };
    const corrected = applyVerifiedEventFacts(event);
    assert.equal(corrected.venue, "McAfee Performing Arts and Lecture Center");
    assert.equal(corrected.address, "20300 Herriman Ave, Saratoga, CA 95070");
    assert.equal(corrected.time, event.time);
    assert.equal(corrected.url, url);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
});

test("the Athena Project distinguishes recommended signup from a required booking", () => {
  const event = {
    date: "2026-12-05", url: "https://sjpl.bibliocommons.com/v2/events/6b049c0495b0491ca0048618",
    description: "Recommended for ages 7 to 11 (2nd to 5th grade). Registration Recommended",
    category: "arts", registration: "required", registrationClosesBy: "2026-12-05T23:00:00.000Z",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.category, "education");
  assert.equal(requiresAdvanceRegistration(corrected), false);
  assert.equal(corrected.registrationClosesBy, null);
  assert.match(corrected.attendanceNote, /Registration is recommended/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "full" }).registration, "full");
});

test("the organizer's sold-out Stargazing Night ticket listing applies to December 2", () => {
  const event = {
    date: "2026-12-02",
    url: "https://events.stanford.edu/event/stargazing-night-1815",
    registration: "required",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.registration, "full");
  assert.match(corrected.attendanceNote, /Weather permitting/);
  assert.equal(requiresAdvanceRegistration(corrected), true);
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "closed" }).registration, "closed");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const laterDate = { ...event, date: "2026-12-09" };
  assert.equal(applyVerifiedEventFacts(laterDate), laterDate);
});

test("both Campbell Nutcracker listings keep the theatre's hours and the producer's admission rules", () => {
  for (const url of [
    "https://www.campbellca.gov/Calendar.aspx?EID=3974",
    "https://www.heritagetheatre.org/events/world-ballet-company-the-nutcracker",
  ]) {
    const event = {
      url, date: "2026-12-16", time: "7:00 PM", category: "community",
      costNote: "From $65", kidFriendly: false, description: "A ballet for audiences of all ages.",
    };
    const verified = applyVerifiedEventFacts(event);
    assert.equal(verified.category, "arts");
    assert.equal(verified.time, "7:00 PM");
    assert.equal(verified.endTime, "9:00 PM");
    assert.equal(verified.kidFriendly, true);
    assert.equal(verified.audienceAge, "all");
    assert.equal(verified.costNote, "$76.50–$126.50 online, including fees");
    assert.match(verified.attendanceNote, /Online tickets are \$76\.50–\$126\.50 including fees\./);
    assert.match(verified.attendanceNote, /ages 2 and up/);
    assert.match(verified.attendanceNote, /1 hour and 40 minutes/);
    assert.doesNotMatch(verified.description, /all ages/);
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);
    const otherDate = { ...event, date: "2026-12-17" };
    assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
  }
});

test("the Huddle's dated calendar corrects the ornament workshop on refresh and redirects its old page", () => {
  const original = {
    id: "inbound-8e7f3e227dcfaaed", title: "Bookpage Ornament Workshop",
    date: "2026-12-11", time: "12:00 PM", endTime: "2:00 PM", city: "mountain-view",
    venue: "Google Visitor Center", address: "Google Visitor Center", source: "City Newsletter",
    url: "https://go.levitate.ai/community-events/bookpage-ornament?t=sample",
    description: "Make an ornament from book pages at the Google Visitor Center.",
  };
  const corrected = applyVerifiedEventFacts(original);
  assert.equal(corrected.date, "2026-12-12");
  assert.equal(corrected.displayDate, "Sat, Dec 12");
  assert.equal(corrected.venue, "The Huddle at Google Visitor Experience");
  assert.equal(corrected.address, "2000 N Shoreline Blvd, Mountain View, CA 94043");
  assert.equal(corrected.cost, "free");
  assert.equal(corrected.url, "https://rsvp.withgoogle.com/events/diy-book-page-ornament-with-pacific-art-league-2026");
  assert.equal(corrected.occurrenceEvidence?.sourceUrl, "https://visit.withgoogle.com/events/?location=the-huddle");
  assert.equal(corrected.occurrenceEvidence?.date, corrected.date);
  assert.equal(corrected.occurrenceEvidence?.time, corrected.time);
  assert.match(corrected.description, /Huddle at Google Visitor Experience/);
  assert.match(corrected.attendanceNote, /December 12.*RSVP/);
  assert.doesNotMatch(corrected.attendanceNote, /Friday|December 11/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const roundupCopy = {
    ...original, id: "inbound-232642a627d12c61",
    url: "https://go.levitate.ai/community-events?t=sample",
  };
  const correctedCopy = applyVerifiedEventFacts(roundupCopy);
  assert.equal(correctedCopy.date, corrected.date);
  assert.equal(correctedCopy.venue, corrected.venue);
  assert.equal(correctedCopy.url, corrected.url);
  assert.equal(deduplicateEventSlots([corrected, correctedCopy]).length, 1);

  const otherWorkshop = { ...roundupCopy, title: "Different Ornament Workshop" };
  assert.deepEqual(applyVerifiedEventFacts(otherWorkshop), otherWorkshop);
  const updated = { ...original, date: "2026-12-13" };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  const ledger = retireSlugs({ entries: [] }, [original], [corrected], "2026-12-01");
  const { redirects } = resolveRetired(ledger, [corrected], [], "2026-12-01");
  assert.equal(redirects.get("2026-12-11-bookpage-ornament-workshop"), "2026-12-12-bookpage-ornament-workshop");
});

test("the Evergreen and Berryessa tech sessions show the library's attendance terms", () => {
  const cases = [
    {
      date: "2026-12-04",
      url: "https://sjpl.bibliocommons.com/v2/events/6a6cdf02cca66c2f00a7571a",
      description: "Drop-ins are accepted. How to make an appointment: Priority will be given to patrons with appointments.",
      note: "Drop-ins are welcome. The library gives priority to people who make an appointment. Call 408-808-3060 to book.",
    },
    {
      date: "2026-12-03",
      url: "https://sjpl.bibliocommons.com/events/6ad13dc829c3d600333034e3",
      description: "Free with limited capacity. No registration required.",
      note: "Space is limited. No registration required.",
    },
  ];
  for (const { note, ...event } of cases) {
    const verified = applyVerifiedEventFacts(event);
    assert.equal(verified.attendanceNote, note);
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);
    const full = { ...event, registration: "full" };
    assert.deepEqual(applyVerifiedEventFacts(full), full);
    const changed = { ...event, description: "Check with the library for availability." };
    assert.deepEqual(applyVerifiedEventFacts(changed), changed);
  }
});

test("dated Sunnyvale listings retain admission and registration details from the city bulletins", () => {
  const seniorWorkshop = {
    date: "2026-12-02",
    title: "Getting Through the Holidays",
    url: "https://anc.apm.activecommunities.com/sunnyvaleactivities/activity/search/detail/2966?onlineSiteId=0",
    audienceAge: "all",
  };
  const workshop = applyVerifiedEventFacts(seniorWorkshop);
  assert.equal(workshop.cost, "free");
  assert.equal(workshop.audienceAge, "adult");
  assert.equal(workshop.registration, "required");
  assert.match(workshop.attendanceNote, /50 and up.*Laurel Room/);
  assert.equal(applyVerifiedEventFacts({ ...seniorWorkshop, registration: "full" }).registration, "full");
  assert.deepEqual(applyVerifiedEventFacts(workshop), workshop);

  const boardGames = { date: "2026-12-05", id: "inbound-4af32b7e61ff706b", cost: null };
  const games = applyVerifiedEventFacts(boardGames);
  assert.equal(games.cost, "free");
  assert.equal(games.registration, "none");
  const later = { ...boardGames, date: "2026-12-26" };
  assert.equal(applyVerifiedEventFacts(later), later);
});

test("Sunnyvale's December bulletin and fall guide confirm attendance details", async () => {
  const { fetchInboundEvents } = await import("../../../scripts/generate-events.mjs");
  const bulletin = "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/4335026";
  const studyTitle = "Sleigh Your Finals Study Hall";
  const danceTitle = "Therapeutic Recreation Cooperative Dance";
  const [rawStudy, rawDance] = fetchInboundEvents({ today: "2026-12-01", events: [
    {
      id: "inbound_mx4rnifd_azjf8n",
      title: studyTitle,
      cityKey: "sunnyvale",
      startsAt: "2026-12-12T13:00:00-08:00",
      endsAt: "2026-12-12T18:00:00-08:00",
      location: "Sunnyvale Senior Center",
      description: "Study session for high school students with free food, games and music.",
    },
    {
      id: "inbound_mx4rnifd_vb8mnt",
      title: danceTitle,
      cityKey: "san-jose",
      startsAt: "2026-12-04T19:00:00-08:00",
      endsAt: "2026-12-04T21:30:00-08:00",
      location: "San José (venue not specified)",
      description: "Dance and socialize with friends, open to ages 16 and older.",
    },
  ] });
  const events = [rawStudy, rawDance];
  await resolveEventBlurbs(events, { enabled: false });
  const [study, dance] = events;

  assert.equal(study.url, bulletin);
  assert.equal(study.category, "education");
  assert.equal(study.cost, "free");
  assert.equal(study.registration, "none");
  assert.equal(study.address, "550 E. Remington Drive, Sunnyvale, CA 94087");
  assert.match(study.description, /school ID,? and an empty reusable water bottle/);
  assert.match(study.description, /Study breaks include food, games, and music\. Crafts are available while supplies last\./);
  assert.match(study.blurb, /^Drop in/);
  const closed = applyVerifiedEventFacts({ ...study, registration: "closed" });
  assert.equal(closed.registration, "closed");
  assert.doesNotMatch(closed.blurb, /drop in/i);

  assert.equal(dance.url, bulletin);
  assert.equal(dance.category, "community");
  assert.equal(dance.venue, null);
  assert.equal(dance.address, "");
  assert.equal(dance.cost, "low");
  assert.equal(dance.costNote, "$7 at the door. Personal attendants enter free.");
  assert.match(dance.description, /\$7 at the door/);
  assert.match(dance.blurb, /people with disabilities ages 16 and up/);
  assert.match(dance.blurb, /Bring a completed registration form/);
  assert.match(dance.blurb, /Personal attendants enter free/);
  assert.equal(requiresAttendanceConfirmation(dance), true);
  assert.match(dance.attendanceNote, /408-559-8553 to confirm the venue/);
  for (const event of events) assert.deepEqual(applyVerifiedEventFacts(event), event);

  const relocated = { ...rawDance, venue: "Confirmed facility", address: "10 Main Street" };
  assert.equal(applyVerifiedEventFacts(relocated), relocated);
  const later = { ...rawStudy, date: "2027-12-12" };
  assert.equal(applyVerifiedEventFacts(later), later);
});

test("the December ice show links to arena information without losing newer attendance details", () => {
  const event = {
    date: "2026-12-13",
    url: "https://www.ticketmaster.com/holly-jolly-holiday-ice-premier-featuring-san-jose-california-12-13-2026/event/1C00654CDB0821EE",
    source: "Ticketmaster",
    description: "",
    attendanceNote: "Check the arena's accessibility information.",
  };
  const revised = applyVerifiedEventFacts(event);
  assert.match(revised.url, /^https:\/\/www\.techcuarena\.com\/events\/detail\/holly-jolly-/);
  assert.equal(revised.source, "Tech CU Arena");
  assert.match(revised.description, /Alysa Liu.*event page links to tickets/);
  assert.match(revised.attendanceNote, /^Check the arena's accessibility information\..*South Campus Parking Garage/);
  assert.deepEqual(applyVerifiedEventFacts(revised), revised);
  const otherDate = { ...event, date: "2026-12-20" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the December Sami Beigi listing uses the official venue name and ticket path", () => {
  const event = {
    date: "2026-12-19",
    url: "https://www.sanjose.org/theaters/events/sami-beigi-live-san-jose",
    description: "On December 19, 2026, Sami Beigi takes the stage at San Jose Civic Center for an unforgettable night of Persian pop music.",
  };
  const revised = applyVerifiedEventFacts(event);
  assert.equal(revised.description, "Sami Beigi brings his Persian pop tour to San Jose Civic.");
  assert.equal(revised.attendanceNote, "Find tickets through the San Jose Theaters event page.");
  assert.deepEqual(applyVerifiedEventFacts(revised), revised);
  assert.equal(applyVerifiedEventFacts({ ...event, description: "Updated organizer details." }).description,
    "Updated organizer details.");
});

test("Stanford's December 2 labyrinth walk discloses the conflicting access information", () => {
  const event = {
    date: "2026-12-02", time: "9:00 AM", endTime: "4:00 PM", venue: "Memorial Church",
    url: "https://events.stanford.edu/event/walk-the-labyrinth-at-memchu",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(requiresAttendanceConfirmation(reviewed), true);
  assert.equal(reviewed.time, event.time);
  assert.match(reviewed.attendanceNote, /calendar lists the walk.*temporarily unavailable.*Confirm access/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const otherDate = { ...event, date: "2026-12-09" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the Giving Machines kickoff uses Park Valencia and omits the disputed finish", () => {
  const event = {
    date: "2026-12-14", time: "4:30 PM", endTime: "6:00 PM", venue: "Santana Row",
    address: "377 Santana Row, San Jose, CA 95128",
    url: "https://santanarow.com/event/light-the-world-giving-machines-kickoff/",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.deepEqual(reviewed, {
    ...event, endTime: null, venue: "Park Valencia, Santana Row",
    address: "3055 Olin Avenue, San Jose, CA 95128",
  });
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const nextDay = { ...event, date: "2026-12-15" };
  assert.deepEqual(applyVerifiedEventFacts(nextDay), nextDay);
});

test("Stanford's OpenADMET listing keeps free Zoom registration", () => {
  const event = {
    date: "2026-12-01", virtual: true, cost: null, description: "A talk about Open ADMET.",
    url: "https://events.stanford.edu/event/openadmet",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), {
    ...event, cost: "free", registration: "required", description: "A talk about OpenADMET.",
  });
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "closed" }).registration, "closed");
});

test("Stanford's Textile Destress workshop is free, shows the waitlist, and preserves the room", () => {
  const event = {
    date: "2026-12-01", venue: "Y2E2 Building", cost: null, attendanceNote: "Room 335.",
    url: "https://events.stanford.edu/event/terman-library-presents-textile-destress-8847",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.deepEqual(reviewed, {
    ...event, cost: "free", registration: "full",
    attendanceNote: "Room 335. The library's booking page was waitlist-only when checked December 1. Check it through Stanford's event page for current availability.",
  });
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "closed" }).registration, "closed");
  const otherDate = { ...event, date: "2026-12-02" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Cupertino's Pop-Up Bug Museum appears under Education with the library address", () => {
  const event = {
    date: "2026-12-12", category: "arts", address: "", venue: "Cupertino Library",
    url: "https://sccl.bibliocommons.com/v2/events/6b0dc93914ad16002cb74a95",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.deepEqual(reviewed, {
    ...event, category: "education", address: "10800 Torre Avenue, Cupertino, CA 95014",
    attendanceNote: "Meet in Room 101.",
  });
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
});

test("the biomimicry workshop shows optional signup and omits an exact finish", () => {
  for (const endTime of ["12:00 PM", "1:00 PM"]) {
    const event = {
      date: "2026-12-05", time: "11:00 AM", endTime,
      url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/114934/",
    };
    const reviewed = applyVerifiedEventFacts(event);
    assert.equal(reviewed.time, event.time);
    assert.equal(reviewed.endTime, null);
    assert.equal(reviewed.registration, "none");
    assert.match(reviewed.attendanceNote, /noon finish.*1 PM/);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
});

test("the January 5 Romance UnBook Club keeps its confirmed start without a disputed finish", () => {
  const event = {
    date: "2027-01-05", source: "City Newsletter", time: "5:30 PM", endTime: "7:00 PM",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/116781/",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), { ...event, endTime: null });
  const updated = { ...event, endTime: "6:30 PM" };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
});

test("the December 3 Pruneyard listing discloses the conflicting hours", () => {
  const listing = {
    id: "inbound-b9c8d2ebffd2891c", date: "2026-12-03", time: "5:30 PM", endTime: "7:30 PM",
    description: "Tree lighting near Pete's Coffee.", url: "",
  };
  const reviewed = applyVerifiedEventFacts(listing);
  assert.equal(reviewed.endTime, null);
  assert.equal(reviewed.url, "https://campbelltoyprogram.com/");
  assert.equal(reviewed.description, "Tree lighting near Peet's Coffee.");
  assert.equal(requiresAttendanceConfirmation(reviewed), true);
  assert.match(reviewed.attendanceNote, /5:30–7:30 PM.*6–8 PM/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const nextDay = { ...listing, date: "2026-12-04" };
  assert.deepEqual(applyVerifiedEventFacts(nextDay), nextDay);
});

test("Palo Alto Art Center's December 6 teen studio retains the organizer's RSVP link", () => {
  const listing = {
    id: "inbound-b0f32ce1bdad6ffe", date: "2026-12-06", url: "", cost: null,
    description: "Open studio for high school students. An RSVP link is provided.",
  };
  const reviewed = applyVerifiedEventFacts(listing);
  assert.equal(reviewed.url, "https://us.openforms.com/Form/50969373-861a-49e4-9969-d496d00516b6");
  assert.equal(reviewed.description, "Open studio for high school students.");
  assert.match(reviewed.attendanceNote, /asks high school students to RSVP/);
  assert.equal(reviewed.registration, undefined);
  assert.equal(reviewed.cost, null);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const anotherDay = { ...listing, date: "2026-12-13" };
  assert.deepEqual(applyVerifiedEventFacts(anotherDay), anotherDay);
});

test("the View Teen Center uses current booking hours and keeps the parent exception", () => {
  const activityUrl = (id) => "https://anc.apm.activecommunities.com/mountainviewrecreation/activity/search/detail/" + id + "?onlineSiteId=0&from_original_cui=true";
  const takeover = { date: "2027-01-22", title: "AfterHours: Teen Takeover", venue: "The View Teen Center", time: "6:00 PM", endTime: "8:00 PM", category: "music" };
  const workshop = { date: "2027-01-21", url: activityUrl("19730"), time: "4:30 PM", endTime: "5:30 PM", audienceAge: "all" };
  const memberNote = "For Mountain View and Los Altos students in grades 6–12 with a View Teen Center membership.";
  const expectedTakeover = {
    ...takeover, url: activityUrl("19728"), time: "7:00 PM", endTime: "9:00 PM", category: "community", cost: "free",
    audienceAge: "kids", kidFriendly: true, attendanceNote: memberNote,
  };
  assert.deepEqual(applyVerifiedEventFacts({ ...takeover, url: activityUrl("19728") }), expectedTakeover);
  assert.deepEqual(applyVerifiedEventFacts({ ...takeover, url: activityUrl("19453") }), expectedTakeover);
  const decemberParty = applyVerifiedEventFacts({ date: "2026-12-18", url: activityUrl("19453") });
  assert.equal(decemberParty.url, activityUrl("19453"));
  assert.deepEqual(applyVerifiedEventFacts(workshop), {
    ...workshop, time: "5:30 PM", endTime: "6:30 PM", cost: "free",
    attendanceNote: memberNote + " Parents are welcome.",
  });
});

test("the View Teen Center's dated drop-ins use the city's calendar when the newsletter has no event link", () => {
  const calendar = "https://www.mountainview.gov/our-city/departments/community-services/recreation/youth-teens/the-view-teen-center/programs-and-events";
  const memberNote = "For Mountain View and Los Altos students in grades 6–12 with a View Teen Center membership.";
  for (const [date, id] of [
    ["2026-12-05", "inbound-b5379a27a4613436"],
    ["2026-12-19", "inbound-b2081034c50867a9"],
    ["2026-12-21", "inbound-61588cdf2938461a"],
    ["2027-01-07", "inbound-068302ef6be567ba"],
    ["2027-01-28", "inbound-5b96c6fbe9217d8a"],
  ]) {
    const listing = { id, date, url: "", audienceAge: "all" };
    const reviewed = applyVerifiedEventFacts(listing);
    assert.deepEqual(reviewed, {
      ...listing, url: calendar, audienceAge: "kids", kidFriendly: true, attendanceNote: memberNote,
    });
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    const withEventLink = { ...listing, url: "https://www.mountainview.gov/event-detail" };
    assert.equal(applyVerifiedEventFacts(withEventLink).url, withEventLink.url);
    const otherDate = { ...listing, date: "2026-12-24" };
    assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
  }
});

test("Cambrian's December 1 coding class retains its online cutoff and walk-in instructions", () => {
  const listing = {
    date: "2026-12-01",
    url: "https://sjpl.bibliocommons.com/v2/events/68dc40fdbcdffd0b64997e42",
    registration: "closed",
    registrationClosesBy: "2026-11-30T08:00:00.000Z",
  };
  const reviewed = applyVerifiedEventFacts(listing);
  assert.deepEqual(reviewed, {
    ...listing,
    attendanceNote: "Meet in the first-floor community room. Walk-ins may join when the class starts if space is available.",
  });
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const otherDate = { ...listing, date: "2026-12-02" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the Stanford lecture keeps the published room and requested RSVP", () => {
  const listing = {
    date: "2026-12-01", time: "12:00 PM",
    venue: "Building 260, Pigott Hall",
    url: "https://events.stanford.edu/event/german-studies-lecture-series-hannes-bajohr-worlds-in-ai-and-the-novel",
  };
  const reviewed = applyVerifiedEventFacts(listing);
  assert.deepEqual(reviewed, {
    ...listing, venue: "Pigott Hall, Room 216",
    attendanceNote: "The organizer requests an RSVP through Stanford's event page.",
  });
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const moved = { ...listing, venue: "Other Hall" };
  assert.equal(applyVerifiedEventFacts(moved).venue, moved.venue);
});

test("the December 3 Rose Garden Santa visit appears under Family", () => {
  const url = "https://sjpl.bibliocommons.com/events/6aff31010ad4ed003a045829";
  for (const sourceUrl of [url, url.replace("/events/", "/v2/events/")]) {
    const listing = { date: "2026-12-03", url: sourceUrl, category: "education", cost: "free" };
    assert.deepEqual(applyVerifiedEventFacts(listing), { ...listing, category: "family" });
  }
});

test("the Kepler's book talk is marked as ticketed without inventing a price", () => {
  const listing = {
    date: "2027-02-27", time: "4:00 PM", cost: null,
    url: "https://www.keplers.org/upcoming-events-internal/rinpoche",
  };
  const reviewed = applyVerifiedEventFacts(listing);
  assert.deepEqual(reviewed, {
    ...listing, cost: "paid", attendanceNote: "Use the ticket link on Kepler's event page to book.",
  });
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  assert.equal(applyVerifiedEventFacts({ ...listing, cost: "low", costNote: "From $25" }).cost, "low");
  const otherDate = { ...listing, date: "2027-02-26" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the Dec. 3 King Library workshop omits the unsourced hiring percentage", () => {
  const event = {
    date: "2026-12-03",
    url: "https://sjpl.bibliocommons.com/v2/events/6a99d8351c197d11325d14f6",
  };
  const claim = "When it comes to job searching, 80% of the US population gets their job through someone they know";
  const raw = { ...event, description: `${claim}, this workshop will cover networking. No registration required.` };
  const edited = { ...event, description: `${claim}. In this workshop, learn networking skills. No registration required.` };
  assert.equal(applyVerifiedEventFacts(raw).description, "This workshop will cover networking. No registration required.");
  assert.equal(applyVerifiedEventFacts(edited).description, "In this workshop, learn networking skills. No registration required.");
});

test("the December library listings show conflicting signup terms without a required badge", () => {
  const coloring = {
    date: "2026-12-03",
    url: "https://sjpl.bibliocommons.com/v2/events/6a02181d43b41b3d0065b7ee",
    time: "10:00 AM",
    registration: "required",
    registrationClosesBy: "2026-12-03T18:00:00.000Z",
    description: "Coloring sheets and pencils are provided every first Thursday of the month from 10:30-11:30 a.m. in Group Study Room B. No registration required.",
  };
  const techHelp = {
    date: "2026-12-03",
    url: "https://sjpl.bibliocommons.com/events/68df10f9023ff328007ce8dd",
    time: "11:00 AM",
    registration: "required",
    registrationClosesBy: "2026-12-02T19:00:00.000Z",
    description: "Advance registration is encouraged. Drop-ins are also considered.",
  };
  const saturdayTechHelp = {
    ...techHelp,
    date: "2026-12-12",
    url: "https://sjpl.bibliocommons.com/v2/events/68df10f9023ff328007ce8e1",
    time: "10:00 AM",
    registrationClosesBy: "2026-12-11T18:00:00.000Z",
  };
  const december17TechHelp = {
    ...techHelp,
    date: "2026-12-17",
    url: "https://sjpl.bibliocommons.com/events/68df10f9023ff328007ce8e3",
    registrationClosesBy: "2026-12-16T19:00:00.000Z",
  };
  for (const event of [coloring, techHelp, saturdayTechHelp, december17TechHelp]) {
    const reviewed = applyVerifiedEventFacts(event);
    assert.equal(reviewed.time, event.time);
    assert.equal(requiresAdvanceRegistration(reviewed), false);
    assert.equal(requiresAttendanceConfirmation(reviewed), true);
    assert.equal(reviewed.registrationClosesBy, null);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  const closedColoring = { ...coloring, registration: "closed" };
  assert.equal(applyVerifiedEventFacts(closedColoring), closedColoring);
  const reviewedColoring = applyVerifiedEventFacts(coloring);
  assert.match(reviewedColoring.attendanceNote, /10 AM.*10:30 AM.*Confirm the start time and signup/);
  assert.equal(reviewedColoring.description, "Coloring sheets and pencils are provided every first Thursday of the month in Group Study Room B.");
  for (const event of [techHelp, saturdayTechHelp, december17TechHelp]) {
    assert.match(applyVerifiedEventFacts(event).attendanceNote, /requires registration.*may consider drop-ins.*Willow Glen Library/);

    const closed = { ...event, registration: "closed" };
    const reviewedClosed = applyVerifiedEventFacts(closed);
    assert.equal(reviewedClosed.registration, "closed");
    assert.equal(reviewedClosed.registrationClosesBy, event.registrationClosesBy);
    assert.equal(requiresAttendanceConfirmation(reviewedClosed), true);
    assert.match(reviewedClosed.attendanceNote, /Online registration has closed.*may still consider drop-ins.*408-808-3045/);
    assert.deepEqual(applyVerifiedEventFacts(reviewedClosed), reviewedClosed);

    const full = { ...event, registration: "full" };
    const reviewedFull = applyVerifiedEventFacts(full);
    assert.equal(registrationLabel(reviewedFull), "Registration full");
    assert.equal(reviewedFull.registrationClosesBy, event.registrationClosesBy);
    assert.equal(requiresAttendanceConfirmation(reviewedFull), true);
    assert.match(reviewedFull.attendanceNote, /Online registration is full.*may still consider drop-ins.*408-808-3045/);
    assert.deepEqual(applyVerifiedEventFacts(reviewedFull), reviewedFull);

    const changed = { ...event, description: "Advance registration is required." };
    assert.equal(applyVerifiedEventFacts(changed), changed);
  }
  const differentDate = { ...saturdayTechHelp, date: "2026-12-19" };
  assert.equal(applyVerifiedEventFacts(differentDate), differentDate);
});

test("Seven Trees Mahjong keeps space-available drop-ins without repeating a stale booking state", () => {
  const event = {
    date: "2026-12-10",
    url: "https://sjpl.bibliocommons.com/v2/events/6a3dafd3c52cdc3600eceb79",
    description: "Play Hong Kong-style mahjong. Playing Mahjong improves cognitive function, helps reduce stress, and creates a sense of community. Free. Registration required. Drop-ins welcome depending on space.",
    attendanceNote: "Arrive at the Quiet Study Room. Online registration is full. The library allows drop-ins if space is available.",
  };
  for (const registration of ["required", "full", "closed"]) {
    const reviewed = applyVerifiedEventFacts({ ...event, registration });
    assert.equal(reviewed.registration, registration);
    assert.equal(reviewed.attendanceNote, "Arrive at the Quiet Study Room. The library allows drop-ins if space is available.");
    assert.equal(reviewed.description, "Play Hong Kong-style mahjong. Free. Registration required. Drop-ins welcome depending on space.");
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  const noDropIns = { ...event, description: "Free. Registration required.", attendanceNote: undefined };
  assert.equal(applyVerifiedEventFacts(noDropIns).attendanceNote, undefined);
  const statedWaitlist = applyVerifiedEventFacts({ ...event, registration: "full", attendanceNote: "Waitlist closes at 10 AM." });
  assert.equal(statedWaitlist.attendanceNote, "Waitlist closes at 10 AM. The library allows drop-ins if space is available.");
});

test("December 5 Berryessa copy drops the old display dates while preserving the 2026 event", () => {
  const event = {
    date: "2026-12-05", time: "11:00 AM", title: "Letters to the North Pole",
    url: "https://sjpl.bibliocommons.com/v2/events/6aff33ed0ad4ed003a0459ae",
    description: "Make a festive craft. Winter Wonderland on Display: December 2, 2024 – January 2, 2025. This event may last only one magical afternoon, but you'll have a full month to capture the perfect photo. Gift books are available while supplies last.",
  };
  const reviewed = { ...event, description: "Make a festive craft. Gift books are available while supplies last." };
  assert.deepEqual(applyVerifiedEventFacts(event), reviewed);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const anotherOccurrence = { ...event, date: "2026-12-06" };
  assert.equal(applyVerifiedEventFacts(anotherOccurrence), anotherOccurrence);
  const updatedDisplay = { ...event, description: "Winter Wonderland on Display: December 2, 2026 – January 2, 2027." };
  assert.deepEqual(applyVerifiedEventFacts(updatedDisplay), updatedDisplay);
});

test("the January 21 Wildcat Loop listing preserves the title and avoids the conflicting trail segment in its copy", () => {
  const event = {
    date: "2027-01-21", title: "Rancho San Antonio Preserve - Trail Maintenance: Wildcat Loop Trail (West Leg)",
    url: "https://www.openspace.org/events/volunteer-projects/rancho-san-antonio-preserve-trail-maintenance-wildcat-loop-trail-west-leg",
    registration: "required",
    description: "Join Midpen staff for a trail maintenance workday at Rancho San Antonio Open Space Preserve on the Wildcat Loop Trail's south leg along a creek.",
    blurb: "Help Midpen staff maintain the south leg of the Wildcat Loop Trail along a creek at Rancho San Antonio.",
  };
  const reviewed = {
    ...event,
    description: "Join Midpen staff for a trail maintenance workday at Rancho San Antonio Open Space Preserve on the Wildcat Loop Trail.",
    blurb: "Help Midpen staff maintain the Wildcat Loop Trail at Rancho San Antonio.",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), reviewed);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const southLegEvent = { ...event, url: event.url.replace("west-leg", "south-leg") };
  assert.equal(applyVerifiedEventFacts(southLegEvent), southLegEvent);
});

test("December 5 library listings keep the confirmed booking state and qualify walk-in access", () => {
  const workshop = {
    date: "2026-12-05",
    url: "https://sjpl.bibliocommons.com/events/6a3ec53af56bd86e00b94806",
    registration: "full",
    registrationClosesBy: "2026-12-04T00:00:00.000Z",
    description: "Free. Ages 8-14. Space is limited; no registration is required.",
    attendanceNote: "Free. Ages 8-14. Space is limited, no registration is required.",
  };
  const lesson = {
    date: "2026-12-05",
    url: "https://sjpl.bibliocommons.com/v2/events/6946ebdd2c65973d00139ebd",
    registration: "full",
    description: "Free. No registration required. Gratis. No es necesario registrarse.",
    blurb: "Practice English, free with no registration required.",
  };
  const reviewedWorkshop = applyVerifiedEventFacts(workshop);
  assert.equal(reviewedWorkshop.registration, "full");
  assert.equal(reviewedWorkshop.registrationClosesBy, "2026-12-06T00:00:00.000Z");
  assert.equal(reviewedWorkshop.description, "Free. Ages 8-14. Space is limited.");
  assert.match(reviewedWorkshop.attendanceNote, /no seats available.*Confirm walk-in availability with Almaden Library/);

  const reviewedLesson = applyVerifiedEventFacts(lesson);
  assert.equal(reviewedLesson.registration, "closed");
  assert.equal(reviewedLesson.description, "Free. Gratis.");
  assert.doesNotMatch(reviewedLesson.blurb, /registration required/);
  assert.match(reviewedLesson.attendanceNote, /registration is closed.*Confirm availability with Rose Garden Library/);

  for (const reviewed of [reviewedWorkshop, reviewedLesson]) {
    assert.equal(requiresAttendanceConfirmation(reviewed), true);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  const revisedLesson = { ...lesson, registration: "required", description: "Register in advance." };
  assert.equal(applyVerifiedEventFacts(revisedLesson), revisedLesson);
  const otherDate = { ...workshop, date: "2027-01-09" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  const newCutoff = { ...workshop, registration: "closed", registrationClosesBy: "2026-12-05T23:00:00.000Z" };
  const reviewedNewCutoff = applyVerifiedEventFacts(newCutoff);
  assert.equal(reviewedNewCutoff.registration, "closed");
  assert.equal(reviewedNewCutoff.registrationClosesBy, newCutoff.registrationClosesBy);
});

test("Rose Garden distinguishes the verified December 19 closure from later full sessions", async () => {
  const lesson = {
    source: "San Jose Public Library", venue: "Rose Garden Library", date: "2026-12-19",
    title: "Low-Intermediate English (ELL) / Inglés de nivel intermedio bajo (ELL)",
    url: "https://sjpl.bibliocommons.com/events/6946ebdd2c65973d00139ebf",
    registration: "full", description: "Free. No registration required. Gratis. No es necesario registrarse.",
    blurb: "Practice English with no registration required.",
  };
  const later = {
    ...lesson, date: "2027-01-02", url: "https://sjpl.bibliocommons.com/events/0123456789abcdef01234567",
    title: "English Language Learner (ELL) for Low-Intermediate / Inglés de nivel intermedio bajo (ELL)",
  };
  for (const [row, expected] of [[lesson, "closed"], [later, "full"]]) {
    const result = { ...row };
    await resolveEventBlurbs([result], { enabled: false });
    assert.equal(result.registration, expected);
    assert.equal(requiresAttendanceConfirmation(result), true);
    assert.equal(result.description, "Free. Gratis.");
    assert.doesNotMatch(result.blurb, /registration/i);
    assert.ok(result.attendanceNote.includes("Online registration is " + expected));
    assert.deepEqual(applyVerifiedEventFacts(result), result);
    for (const change of [{ registration: "required" }, { description: "Register online." }, { virtual: true }]) {
      const revised = { ...row, ...change };
      assert.equal(applyVerifiedEventFacts(revised), revised);
    }
  }
  const noPrice = applyVerifiedEventFacts({ ...later, description: "No registration required." });
  assert.doesNotMatch(noPrice.blurb, /free/i);
  const otherBranch = { ...later, venue: "Almaden Library" };
  assert.equal(applyVerifiedEventFacts(otherBranch), otherBranch);
});

test("the January genealogy class requires signup without reopening later booking states", () => {
  const row = {
    date: "2027-01-27", source: "City Newsletter", cost: null,
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/116746/",
    description: "A free beginner class on family history. In-person only. Registration is required.",
  };
  const result = applyVerifiedEventFacts(row);
  assert.equal(result.cost, "free");
  assert.equal(requiresAdvanceRegistration(result), true);
  assert.match(result.attendanceNote, /Registration is required through Eventbrite/);
  assert.deepEqual(applyVerifiedEventFacts(result), result);
  for (const change of [{ registration: "full" }, { registration: "closed" }, { description: "Walk-ins welcome." },
    { date: "2027-02-03" }, { url: row.url.replace("116746", "116747") }]) {
    const revised = { ...row, ...change };
    assert.equal(applyVerifiedEventFacts(revised), revised);
  }
});

test("Alum Rock tai chi keeps class details without promising medical results", () => {
  const event = {
    date: "2026-12-19", url: "https://sjpl.bibliocommons.com/events/6b1f181ac3c08a00336bcf34",
    description: "One hour of tai chi. Tai Chi improves strength, flexibility, aerobic conditioning, and balance. It's been proven to improve cardiovascular fitness, lower blood pressure, prevent falls, and help people who have arthritis. Free. No registration required.",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.description, "One hour of tai chi. The exercises focus on strength, flexibility, aerobic conditioning, and balance. Free. No registration required.");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const revised = { ...event, description: "Bring a water bottle." };
  assert.deepEqual(applyVerifiedEventFacts(revised), revised);
});

test("Rose Garden's December 12 English lesson flags the closed signup and conflicting walk-in copy", async () => {
  const lesson = {
    date: "2026-12-12", url: "https://sjpl.bibliocommons.com/events/6946ebdd2c65973d00139ebe",
    venue: "Rose Garden Library", registration: "full",
    description: "Free. No registration required. Gratis. No es necesario registrarse.",
    blurb: "Practice English, free with no registration required.",
  };
  const events = [lesson, { ...lesson, registration: "closed", url: lesson.url.replace("/events/", "/v2/events/") }];
  const otherDate = { ...lesson, date: "2026-12-05" };
  const reopened = { ...lesson, registration: "required" };
  await resolveEventBlurbs(events, { enabled: false });
  for (const reviewed of events) {
    assert.equal(reviewed.registration, "closed");
    assert.equal(requiresAttendanceConfirmation(reviewed), true);
    assert.equal(reviewed.description, "Free. Gratis.");
    assert.doesNotMatch(reviewed.blurb, /registration/i);
    assert.match(reviewed.attendanceNote, /Online registration is closed.*Confirm availability with Rose Garden Library/);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  assert.equal(applyVerifiedEventFacts(reopened), reopened);
});

test("Joyce Ellington's December 13 animation class previews story planning only", () => {
  const event = {
    date: "2026-12-13", url: "https://sjpl.bibliocommons.com/events/6b1316137716d90049f24f15",
    description: "Learn stop motion. Participants will have an opportunity to showcase their work at the end of the session. December 13 – Creating the Christmas Story. December 20 – Filming the Movie.",
    blurb: "Make simple stop-motion animations, then show your work.",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.match(reviewed.blurb, /plan the scenes/);
  assert.doesNotMatch(reviewed.description, /showcase/);
  assert.match(reviewed.description, /December 20 – Filming the Movie/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  for (const other of [{ ...event, date: "2026-12-20" }, { ...event, description: "December 13 – Filming the Movie." }]) {
    assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("Cambrian's December 3 storytime qualifies the conflicting ticket pickup times", () => {
  const opens = "A limited number of tickets will be distributed at the Information Desk when the Library opens.";
  const early = "A limited number of tickets will be distributed at the Information Desk 30 minutes prior to the start of Storytime.";
  const secondSession = "A second Storytime will be provided at 11:30 a.m., if necessary.";
  const event = {
    date: "2026-12-03",
    url: "https://sjpl.bibliocommons.com/events/6a74e3dd88e9bf2800360534",
    time: "11:00 AM",
    cost: "free",
    description: `Seating is first come, first served. ${opens} ${secondSession}`,
    attendanceNote: `Seating is first come, first served. ${opens} ${secondSession} ${early}`,
  };
  const edited = { ...event, description: event.description.replace(opens,
    "The library starts handing out a limited number of tickets at the information desk when the branch opens.") };
  for (const row of [event, edited]) {
    const reviewed = applyVerifiedEventFacts(row);
    assert.equal(reviewed.time, "11:00 AM");
    assert.equal(reviewed.cost, "free");
    assert.equal(requiresAttendanceConfirmation(reviewed), true);
    assert.equal(reviewed.description, `Seating is first come, first served. ${secondSession}`);
    assert.match(reviewed.attendanceNote, /11:30 a\.m\./);
    assert.match(reviewed.attendanceNote, /Cambrian Library's event page gives two times for ticket pickup\./);
    assert.match(reviewed.attendanceNote, /Its description says pickup starts when the branch opens\./);
    assert.match(reviewed.attendanceNote, /Its signup instructions say 30 minutes before storytime\./);
    assert.match(reviewed.attendanceNote, /Confirm the pickup time with the library\./);
    assert.doesNotMatch(reviewed.attendanceNote, /tickets will be distributed/);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  const resolved = { ...event, attendanceNote: event.attendanceNote.replace(early, "") };
  assert.equal(applyVerifiedEventFacts(resolved), resolved);
});

test("Bascom's crossword welcomes all ages while retaining the library's intended audience", () => {
  const event = {
    source: "San Jose Public Library", venue: "Bascom Library", title: "Tea Time & Crossword Puzzle",
    sourceAudiences: ["Adults, ages 18+", "Seniors, ages 65+"], kidFriendly: false, audienceAge: "adult",
    description: "No registration required. All ages welcome.",
  };
  for (const row of [
    event,
    { ...event, title: "Tea Time and Crossword Puzzle" },
    { ...event, description: "All ages are welcome in Study Room 2 at Bascom Library." },
  ]) {
    const reviewed = applyVerifiedEventFacts(row);
    assert.deepEqual(reviewed, { ...row, audienceAge: "all" });
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  for (const row of [
    { ...event, description: "Adults of all ages are welcome." },
    { ...event, description: "For adults only." },
    { ...event, venue: "Cambrian Library" },
    { ...event, title: "Adult Book Club" },
  ]) assert.equal(applyVerifiedEventFacts(row), row);
});

test("the two library coloring programs admit all ages according to their descriptions", () => {
  for (const venue of ["Bascom Library", "Cambrian Library"]) {
    const event = {
      source: "San Jose Public Library",
      title: "Coloring for Adults",
      venue,
      sourceAudiences: ["Adults, ages 18+"],
      kidFriendly: false,
      audienceAge: "adult",
      description: "All ages welcome to participate.",
    };
    const reviewed = applyVerifiedEventFacts(event);
    assert.equal(reviewed.audienceAge, "all");
    assert.deepEqual(reviewed.sourceAudiences, event.sourceAudiences);
    assert.equal(reviewed.kidFriendly, false);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    const restricted = { ...event, description: "This program is for adults ages 18 and up." };
    assert.equal(applyVerifiedEventFacts(restricted), restricted);
  }
});

test("the Rinconada study listings qualify Wednesday's finish without affecting other sessions", () => {
  const wednesday = {
    date: "2026-12-09",
    url: "https://paloalto.bibliocommons.com/v2/events/6b0c72b0c3c08a0033684e7c",
    time: "4:00 PM",
    endTime: "5:45 PM",
    description: "Wednesday, December 9: 4:00-8:55 pm; Thursday, December 10: unavailable",
  };
  const reviewed = applyVerifiedEventFacts(wednesday);
  assert.equal(reviewed.time, "4:00 PM");
  assert.equal(reviewed.endTime, null);
  assert.equal(requiresAttendanceConfirmation(reviewed), true);
  assert.match(reviewed.attendanceNote, /5:45 PM.*8:55 PM.*Rinconada Library/);
  assert.match(reviewed.description, /4:00 PM \(confirm the end time with Rinconada Library\); Thursday/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);

  const friday = { ...wednesday, date: "2026-12-11", url: "https://paloalto.bibliocommons.com/events/6b0c737c7716d90049f0fd25", time: "2:30 PM" };
  const reviewedFriday = applyVerifiedEventFacts(friday);
  assert.equal(reviewedFriday.description, reviewed.description);
  assert.equal(reviewedFriday.endTime, friday.endTime);
  assert.equal(requiresAttendanceConfirmation(reviewedFriday), false);
  const updated = { ...wednesday, description: wednesday.description.replace("8:55", "5:45") };
  assert.equal(applyVerifiedEventFacts(updated), updated);
});

test("verified admission and conflicting price handling survive event refreshes", () => {
  const expo = {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/big-earth-hackathon-project-expo",
    attendanceNote: "Room 106.",
    cost: null,
  };
  const reviewedExpo = applyVerifiedEventFacts(expo);
  assert.equal(reviewedExpo.cost, "free");
  assert.equal(requiresAdvanceRegistration(reviewedExpo), true);
  assert.equal(reviewedExpo.attendanceNote, "Room 106. Register through Stanford's event page.");
  assert.deepEqual(applyVerifiedEventFacts(reviewedExpo), reviewedExpo);
  assert.equal(applyVerifiedEventFacts({ ...expo, registration: "full" }).registration, "full");

  for (const [date, id] of [["2027-02-05", "14294084"], ["2027-02-06", "14294074"]]) {
    const show = {
      date, url: `https://www.ticketweb.com/event/danny-gonzalez-friends-san-jose-improv-tickets/${id}`,
      cost: "paid",
    };
    for (const costNote of ["From $108", "From $107.72"]) {
      assert.deepEqual(applyVerifiedEventFacts({ ...show, costNote }), { ...show, costNote: undefined });
    }
    const updated = { ...show, costNote: "From $37.17" };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
});

test("the tenant clinic's named venue applies to its published Escuela Avenue address", () => {
  const event = {
    title: "Housing Help Center for Tenants", city: "mountain-view",
    date: "2026-12-03", venue: null, address: "298 Escuela Ave, Mountain View, CA",
    url: "https://www.mountainview.gov/our-city/departments/housing/rent-stabilization/housing-and-eviction-prevention/housing-and-eviction-help-center#!/",
  };
  const reviewed = { ...event, venue: "Rent Stabilization Division Community Room" };
  assert.deepEqual(applyVerifiedEventFacts(event), reviewed);
  assert.equal(applyVerifiedEventFacts(reviewed), reviewed);
  const moved = { ...event, address: "500 Castro St, Mountain View, CA" };
  assert.equal(applyVerifiedEventFacts(moved), moved);
});

test("the December 5 basketball listing fills a missing or city-only venue", () => {
  const event = {
    date: "2026-12-05",
    url: "https://events.sjsu.edu/event/mens-basketball-san-jose-state-vs-seattle",
    cost: null,
  };
  for (const venue of [null, "San Jose, Calif.", "San Jose State University"]) {
    const source = { ...event, venue, address: "" };
    const reviewed = {
      ...source, venue: "Provident Credit Union Event Center",
      address: "290 S 7th St, San Jose, CA 95112", cost: "paid",
    };
    assert.deepEqual(applyVerifiedEventFacts(source), reviewed);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  const relocated = { ...event, venue: "Another Arena", address: "100 Main St" };
  assert.deepEqual(applyVerifiedEventFacts(relocated), { ...relocated, cost: "paid" });
  const otherDate = { ...event, date: "2026-12-06" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Candlelight admission and Polar Play Days category follow verified listings", () => {
  const concert = {
    date: "2026-12-05", time: "5:30 PM", cost: null,
    url: "https://events.sjsu.edu/event/candlelight-vivaldis-four-seasons-and-more",
  };
  const reviewed = applyVerifiedEventFacts(concert);
  assert.equal(reviewed.cost, "paid");
  assert.equal(reviewed.url, "https://feverup.com/m/132337");
  assert.match(reviewed.attendanceNote, /Buy tickets through Fever before arriving\. Ages 8 and up\./);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const otherShowtime = { ...concert, time: "8:00 PM" };
  assert.equal(applyVerifiedEventFacts(otherShowtime), otherShowtime);

  const polar = {
    date: "2026-12-06", title: "Polar Play Days", source: "The Tech Interactive",
    category: "arts", cost: "paid",
    url: "https://tickets.thetech.org/events/f4a8a127-14ee-4150-ca58-24df1287e87c",
  };
  assert.equal(applyVerifiedEventFacts(polar).category, "family");
  assert.match(applyVerifiedEventFacts(polar).attendanceNote, /Museum admission is required/);
  const outsideRun = { ...polar, date: "2027-01-04" };
  assert.equal(applyVerifiedEventFacts(outsideRun), outsideRun);
});

test("Stanford's November 30 talks keep source-confirmed admission and attendance details", () => {
  const abutsa = {
    date: "2026-11-30",
    url: "https://events.stanford.edu/event/faculty-candidate-talk-the-acoustics-of-accented-labor-genevieve-nnaji-and-industrial-authorship-in-lionheart-2018-rejoice-abutsa-doctoral-candidate-cornell-university",
    venue: "McMurtry Building",
    cost: null,
  };
  const reviewedAbutsa = { ...abutsa, cost: "free", attendanceNote: "Oshman Hall." };
  assert.deepEqual(applyVerifiedEventFacts(abutsa), reviewedAbutsa);
  assert.deepEqual(applyVerifiedEventFacts(reviewedAbutsa), reviewedAbutsa);
  const relocated = { ...abutsa, venue: "Another Building", attendanceNote: "Room 102." };
  assert.deepEqual(applyVerifiedEventFacts(relocated), { ...relocated, cost: "free" });

  const socher = {
    date: "2026-11-30",
    url: "https://events.stanford.edu/event/richard-socher-the-eureka-machine-why-ai-is-the-key-to-unlocking-a-new-era-of-scientific-discoveries",
    attendanceNote: "Room 119.",
    cost: null,
  };
  const reviewedSocher = {
    ...socher,
    cost: "free",
    registration: "required",
    onlineUrl: "https://stanford.zoom.us/webinar/register/WN__uUQ_ENnQtq-4pzBPEduQw",
    attendanceNote: "Room 119. Register through Stanford's event page to attend in person or on Zoom.",
  };
  assert.deepEqual(applyVerifiedEventFacts(socher), reviewedSocher);
  assert.deepEqual(applyVerifiedEventFacts(reviewedSocher), reviewedSocher);
  const closed = { ...socher, registration: "closed", onlineUrl: "https://example.org/updated-webinar" };
  assert.deepEqual(applyVerifiedEventFacts(closed), { ...reviewedSocher, registration: closed.registration, onlineUrl: closed.onlineUrl });
  const otherDate = { ...socher, date: "2026-12-07" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the Educational Park volunteer listing discloses conflicting walk-up instructions", () => {
  const dropInCopy = "Drop ins permitted but priority is given to those who register in advance.";
  const event = {
    date: "2026-12-02",
    url: "https://sjpl.bibliocommons.com/v2/events/6946e842c967cb41207dc53f",
    registration: "required",
    registrationClosesBy: "2026-12-02T01:00:00.000Z",
    description: `Help tidy the library. ${dropInCopy}`,
    attendanceNote: "Space is limited. Drop-ins are permitted, but priority is given to those who register in advance. Call 408-808-3073 to register.",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(requiresAdvanceRegistration(reviewed), false);
  assert.equal(requiresAttendanceConfirmation(reviewed), true);
  assert.equal(reviewed.registrationClosesBy, null);
  assert.match(reviewed.attendanceNote, /booking panel says registration is required/);
  assert.match(reviewed.attendanceNote, /description allows drop-ins/);
  assert.match(reviewed.attendanceNote, /408-808-3073/);
  assert.equal(reviewed.attendanceNote.match(/Confirm with Educational Park Library/g).length, 1);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);

  for (const current of [
    { ...event, date: "2026-12-09" },
    { ...event, description: "Registration required.", attendanceNote: undefined },
    { ...event, registration: "closed" },
  ]) {
    assert.equal(applyVerifiedEventFacts(current), current);
  }
});

test("the January 2 Almaden volunteer listing preserves both signup instructions", () => {
  const event = {
    date: "2027-01-02",
    url: "https://sjpl.bibliocommons.com/events/6b0e1a1cf73c4c0284f3ca0a",
    registration: "required",
    attendanceNote: "Space is limited. Drop-ins are permitted, but priority is given to those who register in advance. Call 408-808-3040 to register. Anyone under 15 must volunteer with a parent or guardian.",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(registrationLabel(reviewed), "");
  assert.equal(requiresAttendanceConfirmation(reviewed), true);
  assert.match(reviewed.attendanceNote, /booking panel says registration is required/);
  assert.match(reviewed.attendanceNote, /gives priority to people who register in advance/);
  assert.match(reviewed.attendanceNote, /408-808-3040.*parent or guardian/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);

  for (const current of [{ ...event, registration: "full" }, { ...event, date: "2027-01-09" }]) {
    assert.equal(applyVerifiedEventFacts(current), current);
  }
});

test("the December 1 CPMH seminar discloses conflicting public eligibility", () => {
  const event = {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/cpmh-seminar-series-cutting-edge-advances-towards-personalized-mental-health",
    time: "9:30 AM",
    attendanceNote: "In person and online.",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.time, event.time);
  assert.equal(requiresAttendanceConfirmation(reviewed), true);
  assert.match(reviewed.attendanceNote, /In person and online/);
  assert.match(reviewed.attendanceNote, /open to everyone.*Stanford research members.*Confirm eligibility/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const otherDate = { ...event, date: "2026-12-08" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Stanford's Welch concert blurb preserves the composers without claiming a work count", () => {
  const event = {
    date: "2026-12-06",
    url: "https://events.stanford.edu/event/matthew-welch-graduate-composers",
    blurb: "Hear Matthew Welch premiere four new Highland bagpipe pieces by Stanford graduate composers Stella Song, Mercedes Montemayor Elosúa, Alexander Wu, and Nicholas Shaheed.",
  };
  assert.equal(
    applyVerifiedEventFacts(event).blurb,
    "Hear Matthew Welch premiere new works for Highland bagpipe by Stanford graduate composers Stella Song, Mercedes Montemayor Elosúa, Alexander Wu, and Nicholas Shaheed.",
  );
});

test("Stanford's percussion concert uses Music and the venue's published spelling", () => {
  const event = {
    date: "2026-11-30",
    url: "https://events.stanford.edu/event/stanford-percussion-ensemble-fall26",
    category: "community",
    description: "Contemporary percussion works at Dinkelpsiel Auditorium. Admission: Free..",
  };
  const reviewed = {
    ...event,
    category: "music",
    description: "Contemporary percussion works at Dinkelspiel Auditorium. Admission is free.",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), reviewed);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const otherDate = { ...event, date: "2026-12-01" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Stanford's late copy pass consumes the source admission period", () => {
  const event = {
    source: "Stanford Events",
    description: "The ensemble plays at Dinkelspiel Auditorium. Admission Information Free admission.",
  };
  const reviewed = polishReviewedEventCopy(event);
  assert.equal(reviewed.description, "The ensemble plays at Dinkelspiel Auditorium. Admission is free.");
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const restricted = { ...event, description: "Admission Information Free admission for Stanford students." };
  assert.equal(polishReviewedEventCopy(restricted).description, restricted.description);
});

test("the Seven Trees College Readiness listing discloses conflicting signup terms", () => {
  const event = {
    date: "2026-12-02",
    url: "https://sjpl.bibliocommons.com/events/6b04909ff018c30033450dca",
    registration: "required",
    registrationClosesBy: "2026-12-03T00:00:00.000Z",
    description: "Registration is recommended for a guaranteed spot.",
    attendanceNote: "Space is limited.",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.registration, null);
  assert.equal(reviewed.registrationClosesBy, null);
  assert.ok(requiresAttendanceConfirmation(reviewed));
  assert.match(reviewed.attendanceNote, /requires registration.*recommends it.*Seven Trees Library/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);

  const closed = { ...event, registration: "closed" };
  const unambiguous = { ...event, description: "Registration is required." };
  assert.equal(applyVerifiedEventFacts(closed), closed);
  assert.equal(applyVerifiedEventFacts(unambiguous), unambiguous);
});

test("the iSing matinee uses the choir's hours, ticketed admission, and age limit", () => {
  const event = {
    date: "2026-12-19",
    time: "2:00 PM",
    endTime: null,
    cost: "",
    url: "https://events.scu.edu/center-for-spirituality-and-faith/event/517226-isings-holiday-concert",
    description: "I Sing's December Concert - Night Two",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.time, event.time);
  assert.equal(reviewed.endTime, "3:30 PM");
  assert.equal(reviewed.cost, "paid");
  assert.match(reviewed.url, /^https:\/\/isingsv\.com\//);
  assert.match(reviewed.description, /^Four iSing Silicon Valley choirs/);
  assert.match(reviewed.attendanceNote, /Ages 6 and up/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const differentOccurrence = { ...event, date: "2026-12-18" };
  assert.equal(applyVerifiedEventFacts(differentOccurrence), differentOccurrence);
});

test("Stanford's Grand Rounds retains the Zoom signup and trial acronym after a cache hit", () => {
  const event = {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/copy-of-pediatric-grand-rounds-cme-crystalloid-fluid-resuscitation-in-pediatric-sepsis-lessons-from-the-prompt-bolus-trial",
    blurb: "Attend a talk on the Prompt Bolus Trial.",
  };
  const reviewed = {
    ...event,
    blurb: "Attend a talk on the PROMPT BOLUS Trial.",
    onlineUrl: "https://stanford.zoom.us/webinar/register/WN_ge1cOBM2SruSofrnUbPa6Q",
    attendanceNote: "The public can attend in the Grand Rounds Room or register through Stanford's event page to join by Zoom.",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), reviewed);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
});

test("SCORE's December 11 workshop keeps verified check-in details through refresh", () => {
  const organizerUrl = "https://www.score.org/ca/silicon-valley/business-education/should-i-start-a-business-12-11-26/";
  const sourceEvent = {
    date: "2026-12-11",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/114853/",
    address: "Central Park Library - Board Room, 2635 Homestead Rd., Santa Clara, CA 95051",
    cost: null,
  };
  const reviewed = {
    ...sourceEvent,
    url: organizerUrl,
    cost: "free",
    address: "2635 Homestead Rd., Santa Clara, CA 95051",
    attendanceNote: "SCORE asks attendees to bring their registration confirmation email for check-in.",
  };
  assert.deepEqual(applyVerifiedEventFacts(sourceEvent), reviewed);
  assert.deepEqual(applyVerifiedEventFacts({ ...sourceEvent, url: organizerUrl }), reviewed);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);

  const changed = {
    ...sourceEvent,
    address: "275 Saratoga Avenue, Santa Clara, CA 95050",
    cost: "paid",
    registration: "closed",
    attendanceNote: "Registration is closed.",
  };
  assert.deepEqual(applyVerifiedEventFacts(changed), {
    ...changed,
    url: organizerUrl,
    attendanceNote: `Registration is closed. ${reviewed.attendanceNote}`,
  });
  const otherDate = { ...sourceEvent, date: "2026-12-12" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Mission Branch's November 30 TRUST listing omits the disputed newsletter end time", () => {
  const event = {
    date: "2026-11-30",
    title: "TRUST Information Table",
    venue: "Mission Branch Library",
    source: "City Newsletter",
    url: "https://momentumforhealth.org/trust-field-response-program",
    time: "10:00 AM",
    endTime: "12:00 PM",
  };
  const reviewed = { ...event, endTime: null };
  assert.deepEqual(applyVerifiedEventFacts(event), reviewed);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const updated = { ...event, endTime: "11:00 AM" };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  const otherDate = { ...event, date: "2026-12-07" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Santa Clara's hybrid outreach meeting uses only the street address for directions", () => {
  const event = {
    date: "2026-12-09",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/115515/",
    address: "275 Saratoga Avenue, Santa Clara, CA 95050 (also online via Zoom)",
    description: "City Ventures hosts an in-person and online community meeting.",
  };
  const corrected = {
    ...event,
    address: "275 Saratoga Avenue, Santa Clara, CA 95050",
    onlineUrl: "https://santaclaraca.zoom.us/j/85644360374",
  };

  assert.deepEqual(applyVerifiedEventFacts(event), corrected);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const updatedUrl = "https://example.org/updated-webinar";
  assert.deepEqual(applyVerifiedEventFacts({ ...event, onlineUrl: updatedUrl }), { ...corrected, onlineUrl: updatedUrl });
  const relocated = { ...event, address: "1500 Warburton Avenue, Santa Clara, CA 95050" };
  assert.deepEqual(applyVerifiedEventFacts(relocated), relocated);
  const otherDate = { ...event, date: "2026-12-16" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Santa Teresa's math club signup is for reminders and still honors availability", () => {
  const event = {
    date: "2026-11-30",
    url: "https://sjpl.bibliocommons.com/events/6a7faa735d8bc300315a6fe6",
    registration: "required",
    registrationClosesBy: "2026-12-01T00:15:00.000Z",
    description: "Free. Walk-ins are welcome until the session is full.",
  };
  for (const description of [event.description, "Free. No registration required. Walk-ins welcome until program participant capacity reached."]) {
    const reviewed = applyVerifiedEventFacts({ ...event, description });
    assert.equal(reviewed.registration, "none");
    assert.equal(reviewed.registrationClosesBy, null);
    assert.equal(reviewed.attendanceNote, "Online signup is optional and sends an email reminder.");
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  for (const changed of [
    { ...event, registration: "full" },
    { ...event, registration: "closed" },
    { ...event, date: "2026-12-07" },
    { ...event, attendanceNote: "Advance registration is required." },
  ]) {
    assert.deepEqual(applyVerifiedEventFacts(changed), changed);
  }
});

test("Quiz Club listings keep their individual schedules when the series has an exception", () => {
  const occurrences = [
    ["2026-12-13", "8", "", ""],
    ["2027-01-10", "9", "", ""],
    ["2027-02-21", "a", ",", "v2/"],
    ["2027-05-09", "d", ",", "v2/"],
  ];
  for (const [date, idSuffix, comma, urlPrefix] of occurrences) {
    const event = {
      date,
      url: `https://paloalto.bibliocommons.com/${urlPrefix}events/69adb99845f57dfccb1945c${idSuffix}`,
      time: "2:00 PM",
      endTime: "6:00 PM",
      description: `Our quizzes take place from 2 to 6 PM on the second Sunday of every month${comma} at Mitchell Park Library, Palo Alto.`,
    };
    const reviewed = {
      ...event, description: "Our quizzes take place from 2 to 6 PM at Mitchell Park Library, Palo Alto.",
    };
    assert.deepEqual(applyVerifiedEventFacts(event), reviewed);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    const unrelated = { ...event, url: "https://paloalto.bibliocommons.com/events/69484721571fb4d550be978c" };
    assert.deepEqual(applyVerifiedEventFacts(unrelated), unrelated);
  }
});

test("Bay Area Quiz Club uses the library's dated end time in fresh and retained descriptions", () => {
  const cases = [
    ["2027-01-10", "9", "5:45 PM"],
    ["2027-02-21", "a", "6:00 PM"],
    ["2027-03-14", "b", "5:45 PM"],
    ["2027-04-11", "c", "5:45 PM"],
    ["2027-05-09", "d", "5:45 PM"],
  ];
  for (const [date, suffix, endTime] of cases) {
    const event = {
      date, time: "2:00 PM", endTime, source: "Palo Alto City Library",
      url: "https://paloalto.bibliocommons.com/events/69adb99845f57dfccb1945c" + suffix,
    };
    const until = endTime === "6:00 PM" ? "6 PM" : endTime;
    for (const [original, expected] of [
      ["Our quizzes take place from 2-6 PM on the second Sunday of every month, at Mitchell Park Library.",
        "Our quizzes take place from 2 to " + until + " at Mitchell Park Library."],
      ["Quizzes run from 2 to 6 PM at Mitchell Park Library in Palo Alto.",
        "Quizzes run from 2 to " + until + " at Mitchell Park Library in Palo Alto."],
    ]) {
      const reviewed = polishReviewedEventCopy(applyVerifiedEventFacts({ ...event, description: original }));
      assert.deepEqual(reviewed, { ...event, description: expected });
      assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    }
    const updated = { ...event, description: "Quizzes run from 3 to 5 PM at Mitchell Park Library." };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
});

test("Rinconada's 2027 sustainability festival drops only the previous year's anniversaries", () => {
  const event = {
    date: "2027-04-18", title: "Earth and Arbor Day Festival", category: "arts",
    url: "https://paloalto.bibliocommons.com/events/6b11f96d6aa6bd003a325b7f",
    venue: "Rinconada Library", time: "1:00 PM", endTime: "4:00 PM",
    description: "Join us for a day of fun celebrating the 40th anniversary of Palo Alto earning its Tree City USA designation and the 30th anniversary of our partner in urban forestry, Canopy. Visit the exhibits.",
  };
  const reviewed = { ...event, category: "community", description: "Visit the exhibits." };
  assert.deepEqual(applyVerifiedEventFacts(event), reviewed);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  for (const other of [{ ...event, date: "2026-04-19" }, { ...event, url: "https://www.cupertino.gov/" }]) {
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("Santa Teresa Teens Reach keeps the dated December 11 meeting without the conflicting recurrence", () => {
  const intro = "This leadership and volunteer service group for teens ages 13-18 meets in person";
  const rest = " from 4-5 PM in the Community Room. Teens Reach is the youth council for the San José Public Library.";
  const event = {
    date: "2026-12-11",
    time: "4:00 PM",
    endTime: "5:00 PM",
    url: "https://sjpl.bibliocommons.com/events/690e61a19b8793410094ae67",
    description: `${intro} on the third Friday of each month${rest}`,
  };
  const corrected = { ...event, description: intro + rest };
  assert.deepEqual(applyVerifiedEventFacts(event), corrected);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const v2Url = event.url.replace("/events/", "/v2/events/");
  assert.deepEqual(applyVerifiedEventFacts({ ...event, url: v2Url }), { ...corrected, url: v2Url });
  for (const unchanged of [
    { ...event, date: "2026-12-18" },
    { ...event, url: "https://sjpl.bibliocommons.com/events/another-occurrence" },
    { ...event, description: intro + " on the second Friday of each month" + rest },
  ]) {
    assert.deepEqual(applyVerifiedEventFacts(unchanged), unchanged);
  }
});

test("Evergreen's December bilingual listings keep each date and the separate Friday program", () => {
  for (const [date, urlSuffix] of [
    ["2026-12-01", "events/6a6270e288e9bf280032dae3"],
    ["2026-12-07", "v2/events/6a5e909bf4e5db3d00c30f10"],
    ["2026-12-08", "events/6a6270e288e9bf280032dae4"],
  ]) {
    const event = {
      title: "Music and Movement in Vietnamese and English and Craft / Múa Hát Song Ngữ Anh-Việt và Thủ công",
      venue: "Evergreen Library",
      date,
      time: "4:30 PM",
      endTime: "5:30 PM",
      cost: "free",
      url: `https://sjpl.bibliocommons.com/${urlSuffix}`,
      description: "We host Vietnamese Storytime and Craft every Friday, plus a special bilingual session on the fourth Tuesday of each month. Free. No registration is required. "
        + "Thứ Sáu hằng tuần có hoạt động kể chuyện và thủ công tiếng Việt; riêng thứ Ba tuần thứ tư hằng tháng sẽ có chương trình kể chuyện song ngữ đặc biệt. Chương trình hoàn toàn miễn phí và không cần phải đăng ký trước.",
    };
    const reviewed = {
      ...event,
      description: "We host Vietnamese Storytime and Craft every Friday. Free. No registration is required. "
        + "Thứ Sáu hằng tuần có hoạt động kể chuyện và thủ công tiếng Việt. Chương trình hoàn toàn miễn phí và không cần phải đăng ký trước.",
    };
    assert.deepEqual(applyVerifiedEventFacts(event), reviewed);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    for (const unchanged of [
      { ...event, date: "2026-12-22" },
      { ...event, venue: "Other Library" },
      { ...event, title: "Family Storytime" },
    ]) assert.equal(applyVerifiedEventFacts(unchanged), unchanged);
  }
});

test("Cupertino Knit-Alongs leaves the conflicting December 4 room for the library to confirm", () => {
  const event = {
    date: "2026-12-04",
    time: "2:30 PM",
    venue: "Cupertino Library",
    url: "https://sccl.bibliocommons.com/events/69309193caa2e62f001e8bc8",
    description: "Community Room 201A. On the first Friday of each month we will meet in Room 201B. No registration or sign-up required.",
  };
  const reviewed = {
    ...event, description: "Check with Cupertino Library for the meeting room. No registration or sign-up required.",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), reviewed);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const secondFriday = { ...event, date: "2026-12-11", url: "https://sccl.bibliocommons.com/events/69309193caa2e62f001e8bc9" };
  assert.deepEqual(applyVerifiedEventFacts(secondFriday), secondFriday);
});

test("Small Business Saturday's timed listing describes the plaza giveaway", () => {
  const allDay = {
    title: "Small Business Saturday",
    date: "2026-11-28",
    url: "https://downtownlosaltos.org/event/small-business-saturday/",
    time: null,
    endTime: null,
    venue: "Downtown Los Altos",
  };

  const reviewed = applyVerifiedEventFacts(allDay);
  assert.equal(reviewed.venue, "Veterans Community Plaza");
  assert.equal(reviewed.time, "11:00 AM");
  assert.equal(reviewed.endTime, "2:00 PM");
  assert.match(reviewed.attendanceNote, /hours are for the plaza giveaway/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const nextYear = { ...allDay, date: "2027-11-27" };
  assert.equal(applyVerifiedEventFacts(nextYear), nextYear);
});

test("Stanford's coffee hour retains the organizer's intended audience during its published runs", () => {
  const event = {
    url: "https://events.stanford.edu/event/office-for-military-affiliated-communities-coffee-donuts",
    description: "Grab a donut and meet the folks from the Office for Military-Affiliated Communities.",
  };
  for (const date of ["2026-11-27", "2027-01-08", "2027-03-12"]) {
    const reviewed = applyVerifiedEventFacts({ ...event, date });
    assert.equal(reviewed.category, "community");
    assert.equal(reviewed.venue, "Old Union, 2nd Floor");
    assert.equal(reviewed.attendanceNote, "The coffee hour is intended for veterans, active-duty service members, reservists, and military-connected students.");
    assert.equal(reviewed.registration, undefined);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  for (const date of ["2026-12-18", "2027-03-19"]) {
    const outsideRun = { ...event, date };
    assert.equal(applyVerifiedEventFacts(outsideRun), outsideRun);
  }
});

test("Berryessa conversation club's blurb retains the library's welcome to other language learners", () => {
  const event = {
    date: "2026-11-28",
    title: "ELL Conversation Club for Mandarin Speakers",
    url: "https://sjpl.bibliocommons.com/v2/events/6a67cc6b7b79214226abb925",
    description: "The presenter is bilingual in both English and Chinese Mandarin. Other English language learners are welcome.",
    blurb: "Practice English at an in-person club for Mandarin speakers.",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.title, event.title);
  assert.match(reviewed.blurb, /Adults who speak other languages are welcome/);
  const editedCopy = {
    ...event,
    description: "The presenter speaks English and Mandarin Chinese. English learners who speak other languages are welcome, too.",
  };
  assert.equal(applyVerifiedEventFacts(editedCopy).blurb, reviewed.blurb);
  for (const description of [
    "The presenter speaks English and Mandarin Chinese.",
    "Other English language learners are welcome.",
  ]) {
    const changedSource = { ...event, description };
    assert.equal(applyVerifiedEventFacts(changedSource), changedSource);
  }
});

test("Educational Park Teens Reach shows the signup conflict without a reservation badge", () => {
  const event = {
    date: "2026-12-02",
    url: "https://sjpl.bibliocommons.com/v2/events/6a6265aae9de6536001dc48f",
    registration: "required",
    registrationClosesBy: "2026-12-03T00:00:00.000Z",
    description: "Registration is not necessary; it is used as a headcount for room preparation. All teens welcome to the activities. Walk-ins okay.",
  };
  const january = {
    ...event,
    date: "2027-01-06",
    url: "https://sjpl.bibliocommons.com/events/6a6265aae9de6536001dc490",
    registrationClosesBy: "2027-01-06T23:00:00.000Z",
    description: event.description.replace("All teens welcome to the activities.", "All teens are welcome to participate."),
  };
  for (const [occurrence, remainingCopy] of [
    [event, "All teens welcome to the activities."],
    [january, "All teens are welcome to participate."],
  ]) {
    const corrected = applyVerifiedEventFacts(occurrence);
    assert.equal(requiresAdvanceRegistration(corrected), false);
    assert.equal(requiresAttendanceConfirmation(corrected), true);
    assert.equal(corrected.registrationClosesBy, null);
    assert.equal(corrected.description, remainingCopy);
    assert.match(corrected.attendanceNote, /requires registration.*walk-ins are welcome/);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    for (const registration of ["full", "closed"]) {
      const unavailable = { ...occurrence, registration };
      assert.equal(applyVerifiedEventFacts(unavailable), unavailable);
    }
    const updated = { ...occurrence, description: "Registration is required for this session." };
    assert.equal(applyVerifiedEventFacts(updated), updated);
  }
});

test("Vineland's December 16 robotics class explains the conflicting booking advice and retains the cutoff", () => {
  const event = {
    date: "2026-12-16", url: "https://sjpl.bibliocommons.com/events/6af74ec922b92c0041a99a62",
    registration: "required", registrationClosesBy: "2026-12-16T20:30:00.000Z",
    description: "Free. Recommended for ages 8-15. Registration highly recommended. Supplies are limited.",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(requiresAttendanceConfirmation(fixed), true);
  assert.equal(registrationLabel(fixed), "");
  assert.equal(fixed.registrationClosesBy, null);
  assert.equal(fixed.description, "Free. Recommended for ages 8-15. Supplies are limited.");
  assert.match(fixed.attendanceNote, /requires registration by 12:30 PM.*strongly recommends.*Vineland Library/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const updated of [
    { ...event, registration: "full" }, { ...event, registration: "closed" },
    { ...event, registrationClosesBy: "2026-12-16T22:00:00.000Z" },
    { ...event, description: "Registration is required." }, { ...event, date: "2026-12-23" },
  ]) assert.deepEqual(applyVerifiedEventFacts(updated), updated);
});

test("Pearl Avenue's December 16 ticket conflict keeps the entry rules and defers to corrected instructions", () => {
  const opening = "A limited number of tickets will be distributed at the Information Desk when the Library opens.";
  const early = "A limited number of tickets will be distributed at the Information Desk 30 minutes prior to the start of Storytime.";
  const event = {
    date: "2026-12-16", time: "11:00 AM", url: "https://sjpl.bibliocommons.com/v2/events/695477f8cba30d92b60b3b81",
    description: "Tickets are required. " + opening,
    attendanceNote: "Capacity is limited to 50 participants. " + opening + " " + early,
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(requiresAttendanceConfirmation(fixed), true);
  assert.equal(fixed.description, "Tickets are required.");
  assert.match(fixed.attendanceNote, /^Capacity is limited to 50 participants\. The description says.*opens.*30 minutes.*Pearl Avenue Library/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const polished = { ...event, description: "Tickets are required. The library starts handing out a limited number of tickets at the information desk when the branch opens." };
  assert.deepEqual(applyVerifiedEventFacts(polished), fixed);
  for (const updated of [
    { ...event, attendanceNote: opening }, { ...event, description: early },
    { ...event, date: "2026-12-23" }, { ...event, time: "10:30 AM" },
  ]) assert.deepEqual(applyVerifiedEventFacts(updated), updated);
});

test("Calabazas drops October's craft list only from the dated December teen session", () => {
  const list = "October 7 - Trinket Trays; October 14 - Tote Bags; October 21 - Mini Pumpkins; October 28 - Bedazzling.";
  const event = {
    date: "2026-12-16", venue: "Calabazas Library", title: "Teen Craft & Connect",
    url: "https://sjpl.bibliocommons.com/events/6a945bfc29a7dd0d6747c754",
    description: "Ages 12–18. " + list + " Free supplies provided while they last.",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(fixed.description, "Ages 12–18. Free supplies provided while they last.");
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const updated of [
    { ...event, date: "2026-10-07" }, { ...event, description: "December 16 - Paper crafts." },
  ]) assert.deepEqual(applyVerifiedEventFacts(updated), updated);
});

test("King Library Music and Movement uses the published program finish", () => {
  const event = {
    date: "2026-12-02",
    url: "https://sjpl.bibliocommons.com/events/69fbb1fd43b41b3d0064a3f4",
    time: "5:30 PM",
    endTime: "6:15 PM",
    description: "Free, with limited capacity. Program finishes by 6:10pm.",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.endTime, "6:10 PM");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const december16 = {
    ...event, date: "2026-12-16", url: "https://sjpl.bibliocommons.com/v2/events/69fbb1fd43b41b3d0064a3f6",
    description: "The program finishes by 6:10 PM.",
  };
  assert.equal(applyVerifiedEventFacts(december16).endTime, "6:10 PM");
  const january6 = {
    ...december16, date: "2027-01-06", url: "https://sjpl.bibliocommons.com/events/6b172245bc2a230033558391",
  };
  assert.equal(applyVerifiedEventFacts(january6).endTime, "6:10 PM");
  for (const updated of [
    { ...december16, description: "The program finishes by 6:15 PM." },
    { ...december16, date: event.date }, { ...december16, endTime: "6:00 PM" },
  ]) assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  const changedSlot = { ...event, time: "5:45 PM" };
  assert.equal(applyVerifiedEventFacts(changedSlot), changedSlot);
});

test("verified signup instructions survive event refresh without overriding current booking states", () => {
  const workshop = {
    date: "2026-11-30",
    url: "https://events.stanford.edu/event/learn-about-consent-communication-coco-free-boba",
  };
  const studio = {
    date: "2026-12-02",
    url: "https://sjpl.bibliocommons.com/events/6927797a0886c5530056c25c",
    description: "In-person sign-up starts at 3:45 p.m. on the day of the event. The first five teens are guaranteed a spot.",
  };
  const reviewedWorkshop = applyVerifiedEventFacts(workshop);
  assert.match(reviewedWorkshop.attendanceNote, /RSVP is optional.*if space is available/);
  const closedWorkshop = { ...workshop, registration: "closed" };
  assert.equal(applyVerifiedEventFacts(closedWorkshop), closedWorkshop);

  const studioSource = {
    ...studio,
    description: "Pre-registration is now in-person, beginning at 3:45 PM on the day of the event. The first five teens are guaranteed space.",
  };
  for (const listing of [studioSource, studio]) {
    const reviewedStudio = applyVerifiedEventFacts(listing);
    assert.equal(reviewedStudio.attendanceNote, studio.description);
    assert.deepEqual(applyVerifiedEventFacts(reviewedStudio), reviewedStudio);
    const updatedStudio = { ...listing, description: listing.description.replace("3:45", "4:00") };
    assert.equal(applyVerifiedEventFacts(updatedStudio), updatedStudio);
    const otherDate = { ...reviewedStudio, date: "2027-01-13", attendanceNote: undefined };
    assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  }

  assert.deepEqual(applyVerifiedEventFacts(reviewedWorkshop), reviewedWorkshop);
  const otherDate = { ...reviewedWorkshop, date: "2027-01-13", attendanceNote: undefined };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Campbell's cancellation overrides both the workshop signup and the newsletter fallback", () => {
  const workshop = {
    id: "sccl-6b0b12b6be13a7003363d0d4",
    source: "Santa Clara County Library", title: "Crafter Dark: DIY Eco-Friendly Wrapping Paper",
    date: "2026-12-16", time: "6:30 PM", endTime: "8:30 PM", venue: "Campbell Library", city: "campbell",
    url: "https://sccl.bibliocommons.com/events/6b0b12b6be13a7003363d0d4",
    registration: "required", registrationClosesBy: "2026-12-17T02:30:00.000Z",
    attendanceNote: "Registration closes December 16 at 6:30 PM.",
  };
  const newsletter = {
    ...workshop, id: "inbound-bf7cb6dfe4a6b08e", source: "City Newsletter",
    title: "DIY Eco-Friendly Wrapping Paper", url: "https://sccl.bibliocommons.com/v2/events?locations=CA",
  };
  const datedUrl = workshop.url.replace("/events/", "/v2/events/");
  for (const row of [workshop, { ...workshop, url: datedUrl, title: "Crafter Dark: DIY eco friendly wrapping paper" }, newsletter]) {
    assert.equal(isEventPublishable(row), false);
    const corrected = applyVerifiedEventFacts(row);
    assert.equal(isEventPublishable(corrected), false);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    assert.equal(corrected.registration, null);
    assert.equal(corrected.registrationClosesBy, null);
    assert.equal(corrected.attendanceNote, null);
    const later = { ...row, date: "2027-01-13" };
    assert.equal(applyVerifiedEventFacts(later), later);
    assert.equal(isEventPublishable(later), true);
  }
  const otherBranch = { ...newsletter, venue: "Milpitas Library" };
  assert.equal(applyVerifiedEventFacts(otherBranch), otherBranch);
  assert.equal(isEventPublishable(otherBranch), true);
  const ledger = retireSlugs({}, [workshop, newsletter], [], "2026-12-16");
  const { orphans, redirects } = resolveRetired(ledger, [], [], "2026-12-16");
  assert.equal(redirects.size, 0);
  assert.equal(orphans.length, 2);
  for (const { event } of orphans) {
    assert.equal(event.time, undefined);
    assert.equal(event.endTime, undefined);
    assert.equal(event.url, datedUrl);
    assert.match(event.description, /Campbell Library canceled/);
    assert.equal(event.blurb, event.description);
  }
});

test("December museum listings preserve verified admission, the tour finish, and the harp concert link", () => {
  const tour = {
    date: "2026-12-09",
    title: "Walk with a Naturalist Family Tour",
    url: "https://sjmusart.org/programs-at-sjma/walk-with-a-naturalist",
    time: "12:30 PM",
    endTime: null,
    cost: null,
  };
  const maximalist = {
    date: "2026-12-18",
    url: "https://sjmusart.org/event/after-hours-maximalist",
    cost: null,
  };
  const concert = {
    date: "2026-12-19",
    url: "https://sjmusart.org/event/holiday-harps-2026",
    time: "2:00 PM",
    cost: null,
  };

  const reviewedTour = applyVerifiedEventFacts(tour);
  assert.equal(reviewedTour.title, "Walk with a Naturalist");
  assert.equal(reviewedTour.endTime, "1:30 PM");
  assert.equal(reviewedTour.cost, "paid");
  assert.match(reviewedTour.blurb, /a small ocean swallowed.*for all ages.*included with museum admission/);
  assert.match(reviewedTour.attendanceNote, /Walk-ins are welcome if space is available/);
  assert.equal(applyVerifiedEventFacts({ ...tour, endTime: "1:45 PM" }).endTime, "1:45 PM");
  assert.equal(applyVerifiedEventFacts(maximalist).cost, "free");
  assert.equal(applyVerifiedEventFacts({ ...maximalist, cost: "paid" }).cost, "paid");

  const reviewedConcert = applyVerifiedEventFacts(concert);
  assert.equal(reviewedConcert.url, "https://sjmusart.org/event/holiday-harp-concert-2026");
  assert.equal(reviewedConcert.time, "2:00 PM");
  assert.equal(reviewedConcert.cost, "paid");
  for (const event of [tour, maximalist, concert]) {
    const reviewed = applyVerifiedEventFacts(event);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    const otherDate = { ...event, date: "2027-01-13" };
    assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  }
});

test("San José Museum of Art's checkout links preserve the public event details", () => {
  const tickets = "https://52102.blackbaudhosting.com/52102/tickets";
  const cases = [
    ["2026-12-09", "Walk with a Naturalist: a small ocean swallowed",
      "?tab=2&txobjid=e4262008-9795-4c56-bc93-82c7e41af2df", "Walk with a Naturalist", "paid",
      "https://sjmusart.org/programs-at-sjma/walk-with-a-naturalist"],
    ["2026-12-18", "After-Hours: Maximalist",
      "?tab=2&txobjid=5676697e-7639-4d03-a259-de8ffeba33c3", "After Hours: Maximalist", "free",
      "https://sjmusart.org/event/after-hours-maximalist"],
    ["2026-12-19", "Holiday Harp Music",
      "?tab=3&txobjid=1b87ef14-b89d-4a5c-803f-79124cc2bcd8", "Holiday Harp Concert", "paid",
      "https://sjmusart.org/event/holiday-harp-concert-2026"],
  ];
  for (const [date, title, query, expectedTitle, cost, url] of cases) {
    const row = { date, title, url: tickets + query, cost: null };
    const reviewed = applyVerifiedEventFacts(row);
    assert.equal(reviewed.title, expectedTitle);
    assert.equal(reviewed.url, url);
    assert.equal(reviewed.cost, cost);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    const differentDate = { ...row, date: "2027-01-01" };
    assert.equal(applyVerifiedEventFacts(differentDate), differentDate);
  }
});

test("Festive Night drops the stale day-of surcharge from retained attendance copy", () => {
  const event = {
    date: "2026-12-11",
    url: "https://www.numulosgatos.org/events/festive2026",
    venue: "New Museum Los Gatos (NUMU)",
    address: "New Museum Los Gatos (NUMU)",
    attendanceNote: "$5 through December 10 and $10 on December 11. Free for NUMU members, Los Gatos residents, and guests under 18.",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.address, "106 E. Main St., Los Gatos, CA 95030");
  assert.equal(reviewed.venue, event.venue);
  assert.equal(reviewed.costNote, "$5 general admission. Free for NUMU members, Los Gatos residents, and guests under 18.");
  assert.equal(reviewed.attendanceNote, reviewed.costNote);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
});

test("Joseph uses the production page while keeping both dated Saturday performances", () => {
  const base = {
    title: "Joseph",
    date: "2026-12-12",
    url: "https://losaltosstage.org/events/joseph/",
    source: "Los Altos Stage Company",
    kidFriendly: false,
  };

  for (const time of ["3:00 PM", "8:00 PM"]) {
    const occurrence = {
      ...base, time,
      occurrenceEvidence: {
        kind: "first-party-occurrence-page",
        sourceUrl: "https://losaltosstage.org/?rhc_action=get_icalendar_events&ID=11179",
        date: base.date,
        time,
      },
    };
    const reviewed = applyVerifiedEventFacts(occurrence);
    assert.equal(reviewed.title, "Joseph and the Amazing Technicolor Dreamcoat");
    assert.equal(reviewed.url, "https://losaltosstage.org/joseph/");
    assert.equal(reviewed.kidFriendly, true);
    assert.equal(reviewed.time, time);
    assert.deepEqual(reviewed.occurrenceEvidence, occurrence.occurrenceEvidence);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  const later = { ...base, date: "2027-11-27" };
  assert.equal(applyVerifiedEventFacts(later), later);
});

test("Los Altos spring performances point to the production without losing their showtime evidence", () => {
  const productions = [
    ["mr-burns", "2027-01-24", "3:00 PM", 11181],
    ["the-hobbit", "2027-03-13", "2:00 PM", 11196],
    ["the-hobbit", "2027-03-13", "7:00 PM", 11196],
    ["inherit-the-wind", "2027-04-18", "3:00 PM", 11183],
    ["floyd-collins", "2027-06-20", "3:00 PM", 11185],
  ];
  for (const [slug, date, time, calendarId] of productions) {
    const event = {
      source: "Los Altos Stage Company", date, time, kidFriendly: false,
      url: "https://losaltosstage.org/events/" + slug + "/",
      occurrenceEvidence: {
        kind: "first-party-occurrence-page", date, time,
        sourceUrl: "https://losaltosstage.org/?rhc_action=get_icalendar_events&ID=" + calendarId,
      },
    };
    const reviewed = applyVerifiedEventFacts(event);
    assert.equal(reviewed.url, "https://losaltosstage.org/" + slug + "/");
    assert.equal(reviewed.date, date);
    assert.equal(reviewed.time, time);
    assert.equal(reviewed.kidFriendly, slug === "the-hobbit");
    assert.deepEqual(reviewed.occurrenceEvidence, event.occurrenceEvidence);
    assert.equal(showtimeEvidenceMatchesUrl(reviewed), true);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
});

test("the Saratoga wine stroll distinguishes advance tickets from door sales", () => {
  const event = {
    date: "2026-11-27",
    url: "https://www.eventbrite.com/e/saratogas-holiday-wine-experience-tickets-2001268102768?aff=oddtdtcreator",
  };
  const oldNote = "Check-in opens at 5 PM at the Saratoga Chamber of Commerce, 14460 Big Basin Way. Bring photo ID and your ticket confirmation.";
  const ageRule = "Guests under 21 must attend with a parent or legal guardian.";
  const reviewed = applyVerifiedEventFacts(event);
  assert.match(reviewed.attendanceNote, /^Check-in opens at 5 PM at the Saratoga Chamber of Commerce, 14460 Big Basin Way\./);
  assert.match(reviewed.attendanceNote, /Everyone needs photo ID\. Bring your confirmation if you bought tickets online\./);
  assert.match(reviewed.attendanceNote, /Online sales close at noon\. Any remaining tickets are sold at the door until 7:30 PM\./);
  assert.ok(reviewed.attendanceNote.endsWith(ageRule));
  assert.deepEqual(applyVerifiedEventFacts({ ...event, attendanceNote: oldNote }), reviewed);
  assert.deepEqual(applyVerifiedEventFacts({ ...event, attendanceNote: `${oldNote} ${ageRule}` }), reviewed);
  const availability = "Check the organizer for remaining ticket availability.";
  assert.equal(applyVerifiedEventFacts({ ...event, attendanceNote: `${oldNote} ${ageRule} ${availability}` }).attendanceNote,
    `${availability} ${reviewed.attendanceNote}`);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
});

test("Reading with Pets shows the required reservation and uses the verified library address", () => {
  const session = {
    date: "2026-12-01",
    source: "City Newsletter",
    city: "santa-clara",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/115099/",
    venue: "Central Park Library - Redwood Room",
    address: "Central Park Library - Redwood Room, 2635 Homestead Road, Santa Clara, CA 95051",
    description: "Call the library to reserve a time slot.",
    blurb: "Read to a therapy pet in the Redwood Room.",
  };
  const reviewed = applyVerifiedEventFacts(session);
  assert.equal(requiresAdvanceRegistration(reviewed), true);
  assert.equal(reviewed.venue, "Central Park Library");
  assert.equal(reviewed.address, "2635 Homestead Road, Santa Clara, CA 95051");
  assert.equal(reviewed.blurb, "Read to a therapy pet.");
  assert.equal(reviewed.attendanceNote, "Confirm the room when you reserve your time slot.");
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  assert.equal(applyVerifiedEventFacts({ ...session, registration: "full" }).registration, "full");
  assert.equal(applyVerifiedEventFacts({ ...session, venue: "Central Park Library - Edinger Room" }).venue,
    "Central Park Library - Edinger Room");
  const otherDate = { ...session, date: "2027-01-05" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Reading with Pets keeps January's room and individual appointments after copy editing", () => {
  const session = {
    date: "2027-01-05", source: "City Newsletter", city: "santa-clara", title: "Reading with Pets",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/116766/",
    venue: "Central Park Library - Redwood Room",
    description: "Kids in grades K-5 practice reading aloud to a quiet therapy pet. Space is limited; reserve a time slot by calling 408-615-2916 during open hours or sign up in person at the children's desk, with sign-ups opening 1 month ahead.",
  };
  const edited = polishReviewedEventCopy(session);
  assert.notEqual(edited.description, session.description);
  for (const row of [session, edited, { ...edited, registration: "required" }]) {
    const reviewed = applyVerifiedEventFacts(row);
    assert.deepEqual(reviewed, { ...row, registration: "appointment-only" });
    assert.equal(registrationLabel(reviewed), "Appointment required");
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    for (const change of [
      { registration: "full" }, { registration: "closed" }, { registration: "appointment-only" },
      { description: "No reservations required." }, { description: row.description + " Walk-ins welcome." },
      { city: "san-jose" }, { title: "Other program" }, { virtual: true },
    ]) {
      const updated = { ...row, ...change };
      assert.deepEqual(applyVerifiedEventFacts(updated), updated);
    }
  }
});

test("the dated Sunnyvale library bulletin supplies source links, rooms and admission", () => {
  const main = "Sunnyvale Public Library (Main)";
  const cases = [
    ["2026-12-02", "Silent Book Club", "6:30 PM", main, "", "Sunnyvale Main Library, Program Room", "none"],
    ["2026-12-04", "Yarn Lab", "10:00 AM", main, "", "Sunnyvale Main Library, Program Room", "none"],
    ["2026-12-05", "Level Up Literacy Holiday Celebration Social", "2:00 PM", main,
      "https://www.library.sunnyvale.ca.gov/services/other-services/adult-literacy", "Sunnyvale Main Library", undefined],
    ["2026-12-05", "Yege Guzheng Ensemble Mini Concert", "4:00 PM", "Lakewood Branch Library", "",
      "Lakewood Branch Library, Program Room", "none"],
  ];
  const corrected = cases.map(([date, title, time, venue, url, publishedVenue, registration]) => {
    const event = { date, title, time, venue, url, city: "sunnyvale", source: "City Newsletter", cost: null };
    const reviewed = applyVerifiedEventFacts(event);
    assert.equal(reviewed.url, "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/433f3d3");
    assert.equal(reviewed.venue, publishedVenue);
    assert.match(reviewed.address, publishedVenue.startsWith("Lakewood") ? /760 Lakechime/ : /665 W\. Olive/);
    assert.equal(reviewed.cost, "free");
    assert.equal(reviewed.registration, registration);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    const rescheduled = { ...event, time: "7:00 PM" };
    assert.equal(applyVerifiedEventFacts(rescheduled), rescheduled);
    const otherSource = { ...event, url: "https://www.sunnyvale.ca.gov/events" };
    assert.equal(applyVerifiedEventFacts(otherSource), otherSource);
    assert.equal(applyVerifiedEventFacts({ ...event, registration: "closed" }).registration, "closed");
    return reviewed;
  });
  assert.equal(corrected.at(-1).title, "YEGE Guzheng Ensemble Mini Concert");
  assert.equal(deduplicateEventSlots(corrected).length, cases.length);
});

test("January Sunnyvale library listings get street addresses for their named branch", () => {
  const bulletin = "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/4374493";
  const main = "Sunnyvale Main Library Program Room";
  const lakewood = "Lakewood Branch Library Program Room";
  const cases = [
    ["2027-01-04", "Mindfulness Monday", main, bulletin],
    ["2027-01-06", "Silent Book Club", main, bulletin],
    ["2027-01-08", "Yarn Lab", main, bulletin],
    ["2027-01-08", "Beginner Cantonese Club", lakewood, bulletin],
    ["2027-01-09", "EasyTech Seniors: Sunnyvale Beam App", main, bulletin],
    ["2027-01-04", "Lakewood Branch Library Tour", "Lakewood Branch Library Front Desk", "https://sunnyvale.libcal.com/event/18235542"],
  ];
  for (const [date, title, venue, url] of cases) {
    const event = { date, title, venue, address: venue, url, city: "sunnyvale", source: "City Newsletter" };
    const expectedAddress = venue === main ? "665 W. Olive Ave., Sunnyvale, CA 94086" : "760 Lakechime Drive, Sunnyvale, CA 94089";
    const checked = applyVerifiedEventFacts(event);
    assert.equal(checked.venue, venue);
    assert.equal(checked.address, expectedAddress);
    assert.equal(applyVerifiedEventFacts({ ...event, address: "" }).address, expectedAddress);
    assert.equal(applyVerifiedEventFacts({ ...event, address: "Alternate entrance on the official event page" }).address,
      "Alternate entrance on the official event page");
    assert.deepEqual(applyVerifiedEventFacts(checked), checked);
    const otherDate = { ...event, date: "2027-01-15" };
    assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
  }
});

test("Stanford's strategic stability panel links the livestream after in-person registration closes", () => {
  const event = {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/emerging-technologies-and-strategic-stability",
    venue: "Encina Hall",
    address: "616 Jane Stanford Way, Stanford, CA 94305",
  };
  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.virtual, true);
  assert.equal(reviewed.venue, null);
  assert.equal(reviewed.address, "");
  assert.match(reviewed.onlineUrl, /^https:\/\/stanford\.zoom\.us\/webinar\/register\//);
  assert.equal(requiresAdvanceRegistration(reviewed), true);
  assert.match(reviewed.attendanceNote, /In-person registration is closed/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const otherDate = { ...event, date: "2026-12-02" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Sunnyvale's auto workshop and film screening treat reminder forms as optional", () => {
  const workshop = {
    date: "2026-12-08",
    url: "https://sunnyvale.libcal.com/event/17838945",
    venue: "Sunnyvale Main Library Program Room",
    address: "Sunnyvale Main Library Program Room",
    description: "Learn basic vehicle maintenance. Registration is required.",
  };
  const film = {
    ...workshop,
    date: "2026-12-09",
    url: "https://sunnyvale.libcal.com/event/17762988",
    description: "Watch the film and discuss it. Registration is required.",
    registration: "required",
    registrationClosesBy: "2026-12-10T02:00:00Z",
    attendanceNote: "The library's booking page asks attendees to register in advance.",
  };
  const auto = applyVerifiedEventFacts(workshop);
  const movie = applyVerifiedEventFacts(film);
  for (const result of [auto, movie]) {
    assert.equal(result.venue, "Sunnyvale Main Library, Program Room");
    assert.equal(result.address, "665 W. Olive Ave., Sunnyvale, CA 94086");
    assert.equal(result.cost, "free");
    assert.equal(result.audienceAge, "adult");
    assert.deepEqual(applyVerifiedEventFacts(result), result);
  }
  assert.equal(auto.registration, "none");
  assert.equal(requiresAdvanceRegistration(auto), false);
  assert.match(auto.attendanceNote, /Optional signup sends an email reminder/);
  assert.doesNotMatch(auto.description, /registration is required/i);
  assert.equal(movie.registration, "none");
  assert.equal(movie.registrationClosesBy, null);
  assert.equal(requiresAdvanceRegistration(movie), false);
  assert.equal(movie.attendanceNote, "Signup is optional and sends an email reminder.");
  assert.equal(movie.description, "Watch the film and discuss it.");
  assert.equal(applyVerifiedEventFacts({ ...film, registration: "full" }).registration, "none");
  const laterFilm = { ...film, date: "2026-12-16" };
  assert.equal(applyVerifiedEventFacts(laterFilm), laterFilm);
});

test("Sunnyvale's dated workshop listings use the booking pages' locations and attendance terms", () => {
  const lipBalm = {
    date: "2026-12-03",
    url: "https://sunnyvale.libcal.com/event/16525085",
    venue: "Sunnyvale Main Library",
    address: "Sunnyvale Main Library, Program Room",
  };
  const lipBalmReviewed = applyVerifiedEventFacts(lipBalm);
  assert.equal(lipBalmReviewed.venue, "Sunnyvale Main Library, Program Room");
  assert.equal(lipBalmReviewed.address, "665 W. Olive Ave., Sunnyvale, CA 94086");
  assert.equal(requiresAdvanceRegistration(lipBalmReviewed), true);
  assert.match(lipBalmReviewed.attendanceNote, /takes walk-ins when space is available/);
  assert.equal(applyVerifiedEventFacts({ ...lipBalm, registration: "full" }).registration, "full");
  assert.deepEqual(applyVerifiedEventFacts(lipBalmReviewed), lipBalmReviewed);

  const embroidery = {
    date: "2026-12-03",
    url: "https://sunnyvale.libcal.com/event/17982107",
    address: "Lakewood Branch Library, Maker Lab",
    audienceAge: "kids",
    description: "Registration is not required.",
    blurb: "Drop in for teen embroidery.",
  };
  const embroideryReviewed = applyVerifiedEventFacts(embroidery);
  assert.equal(embroideryReviewed.venue, "Lakewood Branch Library, Program Room");
  assert.equal(embroideryReviewed.address, "760 Lakechime Drive, Sunnyvale, CA 94089");
  assert.equal(embroideryReviewed.audienceAge, "all");
  assert.deepEqual(embroideryReviewed.sourceAudiences, ["Teens", "Adults"]);
  assert.equal(embroideryReviewed.registration, "full");
  assert.match(embroideryReviewed.attendanceNote, /waitlist and no open seats on November 29/);
  assert.match(embroideryReviewed.attendanceNote, /asks for a child's grade/);
  assert.equal(applyVerifiedEventFacts({ ...embroidery, registration: "closed" }).registration, "closed");
  assert.deepEqual(applyVerifiedEventFacts(embroideryReviewed), embroideryReviewed);
  assert.equal(requiresAdvanceRegistration(embroideryReviewed), true);
  assert.match(embroideryReviewed.description, /registration is required/);
  assert.doesNotMatch(embroideryReviewed.blurb, /drop.in/i);

  const ai = {
    date: "2026-12-07",
    url: "https://sunnyvale.libcal.com/event/17861320",
    description: "Registration is required.",
    blurb: "Registration is required.",
  };
  const aiReviewed = applyVerifiedEventFacts(ai);
  assert.equal(requiresAttendanceConfirmation(aiReviewed), true);
  assert.match(aiReviewed.attendanceNote, /calls sign-up optional.*say registration is required/);
  assert.doesNotMatch(aiReviewed.description + aiReviewed.blurb, /registration is required/);
  assert.deepEqual(applyVerifiedEventFacts(aiReviewed), aiReviewed);
  const laterAi = { ...ai, date: "2027-01-20" };
  assert.equal(applyVerifiedEventFacts(laterAi), laterAi);
});

test("Sunnyvale's December volunteer club keeps its teen audience and discloses conflicting signup instructions", () => {
  const session = {
    date: "2026-12-10",
    url: "https://sunnyvale.libcal.com/event/16531841",
    venue: "Sunnyvale Main Library",
    address: "Sunnyvale Main Library, Teen Space",
    audienceAge: "all",
    registration: "required",
    registrationClosesBy: "2026-12-10T23:00:00Z",
  };
  const reviewed = applyVerifiedEventFacts(session);
  assert.equal(reviewed.venue, "Sunnyvale Main Library, Teen Space");
  assert.equal(reviewed.address, "665 W. Olive Ave., Sunnyvale, CA 94086");
  assert.equal(reviewed.audienceAge, "kids");
  assert.deepEqual(reviewed.sourceAudiences, ["Teens age 13 and up"]);
  assert.equal(reviewed.registration, null);
  assert.equal(reviewed.registrationClosesBy, null);
  assert.equal(requiresAttendanceConfirmation(reviewed), true);
  assert.equal(reviewed.attendanceNote, "The library's bulletin and event description say signing up is optional and will get you an email reminder. The booking panel says registration is required. Check with the library before walking in.");
  const extraNote = "See the library calendar for updates.";
  const oldNote = "The library’s bulletin and event description say signup is optional for an email reminder. The booking panel says registration is required. Check with the library before walking in.";
  const saved = { ...reviewed, attendanceNote: `${extraNote} ${oldNote}` };
  assert.deepEqual(applyVerifiedEventFacts(saved), {
    ...reviewed,
    attendanceNote: `${extraNote} ${reviewed.attendanceNote}`,
  });
  assert.match(reviewed.description, /volunteer hours, apply first/);
  assert.doesNotMatch(reviewed.description, /drop.in/i);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  assert.equal(applyVerifiedEventFacts({ ...session, registration: "full" }).registration, "full");
  const otherDate = { ...session, date: "2027-01-14" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the Berryessa Pokémon session describes the activity without a popularity ranking", () => {
  const session = {
    id: "sjpl-6affa6610ad4ed003a04847f",
    date: "2026-12-02",
    description: "Practice playing the most popular trading card game, Pokémon TCG. Tutorial decks are available.",
  };
  const reviewed = applyVerifiedEventFacts(session);
  assert.equal(reviewed.description, "Practice playing the Pokémon Trading Card Game. Tutorial decks are available.");
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
});

test("the Earthquakes watch party offers an RSVP and welcomes all ages", () => {
  const party = {
    date: "2026-11-28", title: "Quakes Game 2 Watch Party", source: "City Newsletter",
    city: "san-jose", venue: "San Pedro Square", url: "https://www.sjearthquakes.com/fans/watchparty",
  };
  const verified = applyVerifiedEventFacts(party);
  assert.equal(verified.attendanceNote, "All ages welcome. RSVP is available on the Earthquakes' watch party page.");
  assert.equal(requiresAdvanceRegistration(verified), false);
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  const otherDate = { ...party, date: "2026-12-05" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the Hip Hop Nutcracker welcomes families and requires a ticket for each child", () => {
  for (const [date, id] of [
    ["2026-12-02", "tm-G5vYZ_23i15i1"],
    ["2026-12-03", "tm-G5vYZ_23i5li9"],
  ]) {
    const listing = { id, date, category: "arts", kidFriendly: false };
    const reviewed = applyVerifiedEventFacts(listing);
    assert.deepEqual(reviewed, {
      ...listing,
      kidFriendly: true,
      attendanceNote: "Everyone needs a ticket, including children. The theater offers no lap seats.",
    });
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    const otherDate = { ...listing, date: "2026-12-05" };
    assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  }
});

test("Once Upon a Nutcracker's public matinee is a ballet for young audiences", () => {
  const matinee = {
    date: "2026-12-11", time: "1:00 PM", category: "arts",
    title: "Once Upon a Nutcracker", kidFriendly: false, audienceAge: "all",
    url: "https://www.sanjose.org/events/once-upon-nutcracker",
  };
  const reviewed = { ...matinee, kidFriendly: true, audienceAge: "kids" };
  assert.deepEqual(applyVerifiedEventFacts(matinee), reviewed);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);

  const otherDate = { ...matinee, date: "2026-12-12" };
  const fullBallet = {
    ...matinee,
    title: "The Original San Jose Nutcracker",
    url: "https://www.sanjose.org/theaters/events/original-san-jose-nutcracker",
  };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  assert.equal(applyVerifiedEventFacts(fullBallet), fullBallet);
});

test("My Very First Symphony remains music with a young audience", () => {
  const concert = {
    date: "2027-03-07", time: "11:00 AM", category: "music",
    title: "My Very First Symphony – Symphony San Jose", kidFriendly: true, audienceAge: "all",
    url: "https://www.sanjose.org/theaters/events/my-very-first-symphony-symphony-san-jose",
  };
  assert.deepEqual(applyVerifiedEventFacts(concert), { ...concert, audienceAge: "kids" });
});

test("Almaden's study hall displays dated hours without conflicting series copy", () => {
  const session = {
    date: "2026-12-14", time: "2:00 PM", endTime: "5:30 PM",
    source: "San Jose Public Library", venue: "Almaden Library", title: "Fall Finals Study Hall",
    url: "https://sjpl.bibliocommons.com/events/6b06060b3377ce00332d69b5",
  };
  const intro = "Almaden Library will open its Program Room as additional quiet study space after school";
  const raw = {
    ...session,
    description: intro + " from 3:00 PM to 30 minutes before closing on weekdays from Monday, December 7 through Wednesday, " +
      "December 16, except Tuesday, December 8. December 14-16 the space will open at 1 p.m. Light refreshments provided.",
  };
  const cached = {
    ...session,
    description: intro + ". The room will be open from 3:00 PM until 30 minutes before the library closes on weekdays from Monday, " +
      "December 7, through Wednesday, December 16, except Tuesday, December 8. On December 14–16, the room will open at 1 PM. " +
      "Light refreshments will be provided.",
  };
  const reviewed = { ...session, description: intro + ". Light refreshments will be provided." };
  assert.deepEqual(applyVerifiedEventFacts(raw), reviewed);
  assert.deepEqual(applyVerifiedEventFacts(cached), reviewed);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const unrelated = { ...raw, venue: "Berryessa Library" };
  assert.equal(applyVerifiedEventFacts(unrelated), unrelated);
});

test("the Christmas Carol opening follows the producer's dated sold-out performance", () => {
  const show = {
    date: "2026-12-04", title: "A Christmas Carol presented by Silicon Valley Shakespeare",
    city: "saratoga", venue: "Montalvo Arts Center", url: "https://my.montalvoarts.org/3261/3262",
    time: "6:00 PM", kidFriendly: false, attendanceStatus: "needs-confirmation",
  };
  const reviewed = applyVerifiedEventFacts(show);
  assert.equal(reviewed.time, "7:30 PM");
  assert.equal(reviewed.url, "https://www.svshakespeare.org/carol");
  assert.equal(reviewed.kidFriendly, true);
  assert.equal(reviewed.registration, "full");
  assert.match(reviewed.attendanceNote, /waitlist.*No tickets at the door/);
  assert.equal(requiresAttendanceConfirmation(reviewed), false);
  assert.equal(isEventPublishable(reviewed), true);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const browserRow = { ...show, title: "A Christmas Carol", url: "https://montalvoarts.org/christmas-carol/", time: null };
  assert.equal(applyVerifiedEventFacts(browserRow).time, "7:30 PM");
  const otherDate = { ...show, date: "2026-12-13" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the Carpenters tribute uses its verified concert category and theatre", () => {
  const event = {
    date: "2026-12-03", time: "7:30 PM", title: "Top of the World - A Carpenters Tribute",
    url: "https://my.montalvoarts.org/3110/3154",
    venue: "Montalvo Arts Center", category: "arts", cost: "paid",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(fixed.category, "music");
  assert.equal(fixed.venue, "Carriage House Theatre");
  assert.equal(fixed.title, event.title);
  assert.equal(fixed.time, event.time);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const otherDate = { ...event, date: "2026-12-10" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the Mountain View tree lighting appears in the Kids filter with its community category", () => {
  const event = {
    date: "2026-12-07", title: "Community Tree Lighting Celebration", venue: "Civic Center Plaza",
    url: "https://www.mountainview.gov/our-city/departments/community-services/special-events/community-tree-lighting-celebration/",
    category: "community", cost: "free", kidFriendly: false,
  };
  assert.deepEqual(applyVerifiedEventFacts(event), { ...event, kidFriendly: true });
  const otherDate = { ...event, date: "2027-12-06" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the Santa Clara tree lighting appears in the Kids filter with its community category", () => {
  const event = {
    date: "2026-12-04", title: "Annual Holiday Tree Lighting", venue: "Central Park",
    url: "https://www.santaclaraca.gov/our-city/departments-g-z/parks-recreation/special-events/holiday-tree-lighting",
    category: "community", kidFriendly: false,
  };
  assert.deepEqual(applyVerifiedEventFacts(event), { ...event, kidFriendly: true });
  const otherDate = { ...event, date: "2027-12-03" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the home tour has paid admission and separate check-in and house hours", () => {
  const source = {
    url: "https://www.eventbrite.com/e/santa-clara-home-tour-2026-tickets-2002670434179",
    venue: null, address: "",
  };
  for (const [date, time, endTime, window] of [
    ["2026-12-04", "6:00 PM", "10:00 PM", "5:30 to 8 PM"],
    ["2026-12-05", "12:00 PM", "5:00 PM", "11:30 AM to 3 PM"],
  ]) {
    const fixed = applyVerifiedEventFacts({ ...source, date, time, endTime });
    assert.equal(fixed.venue, "Santa Clara Woman's Club Adobe");
    assert.equal(fixed.address, "3260 The Alameda, Santa Clara, CA 95050");
    assert.deepEqual([fixed.time, fixed.endTime], [time, endTime]);
    assert.equal(fixed.cost, "paid");
    assert.equal(fixed.costNote, "$30 per person");
    const updatedPrice = applyVerifiedEventFacts({ ...source, date, cost: "paid", costNote: "$35 per person" });
    assert.equal(updatedPrice.costNote, "$35 per person");
    assert.equal(fixed.attendanceNote, "Tickets are $30 per person. Ages 12 and up. Pick up your wristband and tour program at the Adobe from " + window + ".");
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
  const sunday = { ...source, date: "2026-12-06" };
  assert.equal(applyVerifiedEventFacts(sunday), sunday);
});

test("ICA exhibits show regular gallery hours without changing run dates or timed programs", () => {
  const exhibit = {
    date: "2027-01-15", startDate: "2027-01-15", endDate: "2027-08-22",
    url: "https://www.icasanjose.org/upcoming-exhibitions/nimahgobirfamiliar/",
    source: "ICA San José", ongoing: true,
    blurb: "See Nimah Gobir's exhibition on your own schedule.",
  };
  const verified = applyVerifiedEventFacts(exhibit);
  assert.deepEqual(verified, {
    ...exhibit,
    blurb: "See Nimah Gobir's exhibition \"Familiar\" at ICA San José.",
    attendanceNote: "Regular gallery hours are Thursday through Sunday, noon to 5 PM.",
  });
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  const workshop = { ...exhibit, time: "5:00 PM", url: "https://www.icasanjose.org/upcoming-programs/decffzines/" };
  assert.equal(applyVerifiedEventFacts(workshop), workshop);
});

test("San José gallery visits roll to the next open weekday within the same run", () => {
  for (const [source, url, nextDate, label] of [
    ["ICA San José", "https://www.icasanjose.org/current-exhibitions/queeramericanmemorials/", "2026-12-17", "Thu, Dec 17"],
    ["ICA San José", "https://www.icasanjose.org/current-exhibitions/gregito-togiveandtake/", "2026-12-17", "Thu, Dec 17"],
    ["MACLA", "https://maclaarte.org/events/threadsofidentity2026/", "2026-12-16", "Wed, Dec 16"],
  ]) {
    const event = {
      id: "exhibit", title: "Exhibition", source, url, date: "2026-12-15", displayDate: "Tue, Dec 15",
      startDate: "2026-12-04", endDate: "2027-02-21", time: null, ongoing: true,
    };
    const visit = applyVerifiedEventFacts(event);
    assert.equal(visit.date, nextDate);
    assert.equal(visit.displayDate, label);
    for (const field of ["startDate", "endDate", "time"]) assert.equal(visit[field], event[field]);
    assert.deepEqual(applyVerifiedEventFacts(visit), visit);
    assert.equal(verifiedExhibitSchedule(visit, "2026-12-03"), null);
    assert.equal(verifiedExhibitSchedule(visit, "2027-02-22"), null);
    assert.equal(verifiedExhibitSchedule(visit, event.date).hours.tue, undefined);
    if (source === "ICA San José") {
      for (const date of ["2026-12-23", "2026-12-30"]) {
        assert.equal(verifiedExhibitSchedule(visit, date).nextVisit, undefined);
      }
    }
    assert.equal(verifiedExhibitSchedule(visit).hours.thu, "12:00 PM-5:00 PM");
    const ledger = retireSlugs({ entries: [] }, [event], [visit], event.date);
    const { redirects } = resolveRetired(ledger, [visit], [], event.date);
    assert.equal(redirects.get("2026-12-15-exhibition"), nextDate + "-exhibition");
    for (const changed of [
      { time: "6:00 PM" }, { virtual: true }, { ongoing: false }, { endDate: event.date },
      { startDate: "2026-12-18" }, { date: "2026-12-20" },
    ]) {
      const other = { ...event, ...changed };
      assert.equal(applyVerifiedEventFacts(other).date, other.date);
    }
  }
});

test("the San José holiday opening has one free ceremony and one public route", () => {
  const ceremony = {
    source: "City Newsletter", city: "san-jose", date: "2026-11-27", id: "opening",
    title: "Christmas in the Park Opening Night Ceremony and Tree Lighting",
    url: "https://christmasinthepark.com/events/", category: "outdoor", time: "6:00 PM",
    venue: "Plaza de San Jose", cost: null, kidFriendly: false,
  };
  const cityAdvisory = {
    ...ceremony, id: "advisory", time: "5:45 PM",
    title: "Christmas in the Park Tree-Lighting and Santa's All-Electric Home Debut",
    url: "https://christmasinthepark.com/",
  };
  const verified = applyVerifiedEventFacts(ceremony);
  assert.equal(verified.cost, "free");
  assert.equal(verified.category, "community");
  assert.equal(verified.kidFriendly, true);
  assert.equal(verified.venue, "Plaza de San José");
  assert.equal(verified.time, "6:00 PM");
  assert.equal(verified.endTime, "7:00 PM");
  assert.match(verified.description, /all-electric house returns/);
  assert.deepEqual(deduplicateEventSlots([verified, applyVerifiedEventFacts(cityAdvisory)]), [verified]);
  const ledger = retireSlugs(null, [cityAdvisory], [verified], "2026-11-25");
  const retired = resolveRetired(ledger, [verified], [], "2026-11-25");
  assert.deepEqual([...retired.redirects.values()], ["2026-11-27-christmas-in-the-park-opening-night-ceremony-and-tree-lighting"]);
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  const vipParty = { ...ceremony, title: "Opening Night VIP Party" };
  assert.equal(applyVerifiedEventFacts(vipParty), vipParty);
});

test("Saratoga's Celebration of Light and Community Carol Sing retain their own venues and clocks", () => {
  const { verifiedCase } = JSON.parse(readFileSync(new URL(
    "../../../scripts/lib/fixtures/reviewed-event-copy-2026-11-25-saratoga.json", import.meta.url,
  )));
  const plaza = {
    date: "2026-12-05", city: "saratoga", source: "City Newsletter",
    title: "Saratoga Celebration of Light", venue: "Blaney Park", time: "6:00 PM",
  };
  const combined = { ...plaza, title: "Saratoga Celebration of Light & Community Carol Sing" };
  const carols = {
    ...plaza, title: "Community Carol Sing", time: "6:30 PM", venue: "Saratoga Federated Church parking lot",
  };
  const ceremony = applyVerifiedEventFacts(combined);
  const singing = applyVerifiedEventFacts(carols);
  assert.deepEqual(applyVerifiedEventFacts(plaza), ceremony);
  assert.equal(ceremony.url, "https://www.saratoga.ca.us/Calendar.aspx?EID=2705");
  assert.equal(ceremony.venue, "Blaney Plaza");
  assert.equal(ceremony.endTime, "9:00 PM");
  assert.equal(singing.url, "https://www.saratoga.ca.us/Calendar.aspx?EID=2681");
  assert.equal(singing.venue, "Saratoga Federated Church parking lot");
  assert.equal(singing.time, "6:30 PM");
  assert.equal(singing.endTime, null);
  assert.deepEqual(applyVerifiedEventFacts({
    ...ceremony, url: "https://www.saratoga.ca.us/m/calendar/event/detail/2705",
  }), ceremony);
  assert.deepEqual(applyVerifiedEventFacts({
    ...singing, url: "https://www.saratoga.ca.us/m/calendar/event/detail/2681",
  }), singing);
  assert.deepEqual(fuzzyDedupEvents(deduplicateEventSlots([ceremony, applyVerifiedEventFacts(plaza), singing])).kept,
    [ceremony, singing]);
  assert.equal(ceremony.description, verifiedCase.reviewed);
  assert.deepEqual(applyVerifiedEventFacts({ ...ceremony, description: verifiedCase.refreshed }), ceremony);
  assert.deepEqual(applyVerifiedEventFacts(ceremony), ceremony);
  assert.deepEqual(applyVerifiedEventFacts(singing), singing);
});

test("Saratoga's January meeting and disaster talk link to the city notice with the correct signup terms", () => {
  const url = "https://www.saratoga.ca.us/CivicSend/ViewMessage/message/308839";
  const mayor = {
    source: "City Newsletter", city: "saratoga", date: "2027-01-09", time: "10:00 AM", endTime: "12:00 PM",
    title: "Join the Mayor", venue: "Saratoga Farmers' Market", url: "https://www.cafarmersmkts.com/saratoga-farmers-market",
  };
  assert.deepEqual(applyVerifiedEventFacts(mayor), { ...mayor, url });
  const address = "Saratoga Farmers' Market, West Valley Community College, Saratoga";
  const located = { ...mayor, url, address: "West Valley College, Lot 3, Fruitvale Ave & Career Way, Saratoga, CA 95070" };
  assert.deepEqual(applyVerifiedEventFacts({ ...mayor, address }), located);
  assert.deepEqual(applyVerifiedEventFacts({ ...mayor, address, url }), located);
  assert.deepEqual(applyVerifiedEventFacts(located), located);
  const moved = { ...mayor, url, address: "A different lot" };
  assert.deepEqual(applyVerifiedEventFacts(moved), moved);
  const market = { ...mayor, title: "Saratoga Farmers Market", time: "9:00 AM", endTime: "1:00 PM" };
  assert.deepEqual(applyVerifiedEventFacts(market), market);
  const talk = {
    source: "City Newsletter", city: "saratoga", date: "2027-01-19", time: "7:00 PM", endTime: "8:30 PM",
    title: "CADRE Presentation: Stories That Prepare Us", venue: "Online (Zoom)", virtual: true, url: "", cost: null,
  };
  const corrected = applyVerifiedEventFacts(talk);
  assert.deepEqual(corrected, { ...talk, url, cost: "free", registration: "required" });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  assert.equal(applyVerifiedEventFacts({ ...talk, registration: "closed" }).registration, "closed");
  assert.equal(applyVerifiedEventFacts({
    ...talk, blurb: "Join on Zoom to hear CADRE volunteers share stories from the 1989 earthquake.",
  }).blurb, "Join on Zoom to hear stories from the 1989 earthquake.");
  for (const event of [mayor, talk]) {
    const differentDate = { ...event, date: "2027-01-23" };
    assert.deepEqual(applyVerifiedEventFacts(differentDate), differentDate);
    const direct = { ...event, url: "https://example.org/event" };
    assert.equal(applyVerifiedEventFacts(direct).url, direct.url);
  }
});

test("The Tech's holiday sock rink carries its own admission and parent requirements", () => {
  const rink = {
    source: "The Tech Interactive", venue: "The Tech Interactive", title: "Sock Skating Rink Now Open",
    url: "https://tickets.thetech.org/", date: "2026-12-18", cost: "paid", category: "community",
  };
  for (const date of ["2026-12-18", "2027-01-03"]) {
    const event = { ...rink, date };
    const verified = applyVerifiedEventFacts(event);
    assert.deepEqual(verified, {
      ...event, category: "family",
      attendanceNote: "Skating is included with museum admission. A parent must accompany children under 12.",
    });
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  }
  for (const event of [{ ...rink, date: "2027-01-04" }, { ...rink, source: "Children's Discovery Museum" },
    { ...rink, title: "Member-Only Hour" }]) {
    assert.deepEqual(applyVerifiedEventFacts(event), event);
  }
});

test("Saratoga mayoral office hours keep the city's dated calendar permalink", () => {
  const event = {
    date: "2026-12-05", city: "saratoga", source: "City Newsletter",
    title: "Join the Mayor", venue: "Saratoga Farmers' Market",
    url: "https://www.cafarmersmkts.com/saratoga-farmers-market",
  };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(verified.url, "https://www.saratoga.ca.us/Calendar.aspx?EID=2548");
  assert.deepEqual(applyVerifiedEventFacts({
    ...verified, url: "https://www.saratoga.ca.us/m/calendar/event/detail/2548",
  }), verified);
});

test("the church bulletin links Blue Christmas and both Christmas Eve services", () => {
  const blue = {
    title: "Blue Christmas Service", date: "2026-12-09", time: "7:00 PM", category: "music",
    city: "los-gatos", source: "City Newsletter", venue: "Sanctuary",
  };
  const verified = applyVerifiedEventFacts(blue);
  assert.equal(verified.venue, "Presbyterian Church of Los Gatos");
  assert.equal(verified.category, "community");
  assert.equal(verified.url, "https://www.pclg.org/this-week/2026-11-25.pdf");
  const services = ["4", "10"].map(hour => applyVerifiedEventFacts({
    ...blue, date: "2026-12-24", venue: verified.venue,
    title: `Christmas Eve Service (${hour}:00 p.m.)`, time: `${hour}:00 PM`,
  }));
  assert.ok(services.every(event => event.url === verified.url));
  assert.deepEqual(deduplicateEventSlots(services), services);
});

test("ongoing Stanford and King Library exhibits show verified Thanksgiving closures", () => {
  const exhibit = {
    date: "2026-11-24", ongoing: true, time: null,
    source: "Stanford Events", venue: "Cantor Arts Center",
    url: "https://events.stanford.edu/event/in-focus-asian-american-art-from-the-collection",
    attendanceNote: "Regular Thursday hours are 11 AM–8 PM.",
  };
  const fixed = applyVerifiedEventFacts(exhibit);
  const regularNote = "Regular Thursday hours are 11 AM–8 PM. The exhibit runs through February 22, 2027.";
  assert.equal(fixed.attendanceNote, `${regularNote} The museum is closed Thursday, November 26, for Thanksgiving.`);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const tour = { ...exhibit, ongoing: false, time: "2:00 PM" };
  assert.equal(applyVerifiedEventFacts(tour), tour);
  const nextDay = { ...exhibit, date: "2026-11-27" };
  assert.equal(applyVerifiedEventFacts(nextDay).attendanceNote, regularNote);

  const library = {
    date: "2026-11-27", ongoing: true, source: "SJSU Events", venue: "King Library, DiNapoli Gallery",
    url: "https://events.sjsu.edu/event/renewal",
  };
  assert.match(applyVerifiedEventFacts(library).attendanceNote, /closed November 26 and 27/);
  const reopened = { ...library, date: "2026-11-28" };
  const openExhibit = applyVerifiedEventFacts(reopened);
  assert.equal(openExhibit.startDate, "2026-11-09");
  assert.equal(openExhibit.endDate, "2026-12-31");
  assert.doesNotMatch(openExhibit.attendanceNote, /closed November/);
});

test("King Library's exhibit schedule supplies run dates without an invented start time", () => {
  const exhibits = [
    ["renewal", "2026-11-09", "2026-12-31", "December 31"],
    ["this-room-holds-the-world", "2026-10-15", "2027-01-15", "January 15, 2027"],
    ["something-sensational", "2026-09-15", "2026-12-15", "December 15"],
  ];
  for (const [slug, startDate, endDate, lastDay] of exhibits) {
    const exhibit = {
      date: "2026-12-01", ongoing: true, time: null, endTime: null,
      source: "SJSU Events", url: `https://events.sjsu.edu/event/${slug}`,
    };
    const verified = applyVerifiedEventFacts(exhibit);
    assert.deepEqual(
      [verified.date, verified.startDate, verified.endDate, verified.time, verified.endTime],
      [exhibit.date, startDate, endDate, null, null],
    );
    assert.ok(verified.attendanceNote.includes(lastDay));
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);
    const talk = { ...exhibit, ongoing: false, time: "1:00 PM" };
    assert.equal(applyVerifiedEventFacts(talk), talk);
  }
});

test("Thanksgiving closures follow the library or gallery's own hours", () => {
  const rows = [
    ["https://events.stanford.edu/event/text-machines-scarlet-thread-of-the-digital-order-1883-2026",
      "2026-11-27", "Green Library is closed November 26 and 27 for Thanksgiving."],
    ["https://sjpl.bibliocommons.com/events/6ac02d7dde300e004517d401",
      "2026-11-27", "Almaden Library is closed November 26 and 27 for Thanksgiving."],
    ["https://events.sjsu.edu/event/copy-of-natalie-and-james-thompson-gallery-common-ground",
      "2026-11-27", "Thompson Gallery is closed November 25 through 27.", true],
  ];
  for (const [url, date, note, includeRegularHours] of rows) {
    const event = { url, date, ongoing: true, attendanceNote: "Check visiting hours." };
    const fixed = applyVerifiedEventFacts(event);
    const later = { ...event, date: "2026-11-30" };
    const laterNote = applyVerifiedEventFacts(later).attendanceNote;
    const regularNote = includeRegularHours ? laterNote : event.attendanceNote;
    assert.equal(fixed.attendanceNote, `${regularNote} ${note}`);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    assert.ok(laterNote.startsWith(event.attendanceNote));
    assert.ok(!laterNote.includes(note));
    const online = { ...event, virtual: true };
    assert.equal(applyVerifiedEventFacts(online).attendanceNote, event.attendanceNote);
  }
});

test("ongoing Stanford exhibits use the first verified visiting date after Thanksgiving closures", () => {
  const exhibits = [
    ["touch-me-not-12th-annual-undergraduate-juried-exhibition", "2026-11-23", /Stanford Art Gallery is closed/],
    ["electric-contrasts-the-art-of-the-detail-7315", "2026-11-26", /Bowes Art & Architecture Library is closed November/],
    ["branner-library-book-map-exhibit-water", "2026-11-26", /Branner Library is closed/],
  ];

  for (const [slug, closedFrom, closedNote] of exhibits) {
    const event = {
      url: new URL(slug, "https://events.stanford.edu/event/").href,
      source: "Stanford Events", date: closedFrom, ongoing: true, time: null,
    };

    for (const date of [closedFrom, "2026-11-27", "2026-11-29"]) {
      const fixed = applyVerifiedEventFacts({ ...event, date });
      assert.equal(fixed.date, "2026-11-30");
      assert.equal(fixed.displayDate, "Mon, Nov 30");
      assert.match(fixed.attendanceNote, closedNote);
      assert.match(fixed.attendanceNote, /Visits resume Monday, November 30/);
      assert.equal(fixed.time, null);
      assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    }

    for (const other of [
      { ...event, date: "2026-11-22" },
      { ...event, date: "2026-12-01" },
      { ...event, time: "2:00 PM" },
      { ...event, virtual: true },
    ]) {
      const fixed = applyVerifiedEventFacts(other);
      assert.equal(fixed.date, other.date);
      assert.doesNotMatch(fixed.attendanceNote || "", /Visits resume/);
    }
  }
});

test("Rumsey drop-ins follow the listed sessions, including the short December 16 visit", () => {
  const exhibit = {
    source: "Stanford Events", url: "https://events.stanford.edu/event/emergent-properties",
    startDate: "2026-09-09", endDate: "2027-03-05", ongoing: true, time: null,
  };
  for (const [day, key, hours] of [
    ["2026-12-16", "wed", "1:00 PM-4:00 PM"], ["2026-12-17", "thu", "1:00 PM-5:00 PM"],
    ["2026-12-18", "fri", "9:30 AM-5:00 PM"], ["2027-01-06", "wed", "1:00 PM-5:00 PM"],
  ]) {
    assert.equal(verifiedExhibitSchedule(exhibit, day).hours[key], hours);
    assert.equal(applyVerifiedEventFacts({ ...exhibit, date: day }).date, day);
  }
  assert.equal(verifiedExhibitSchedule(exhibit, "2027-01-07"), null);
  assert.equal(verifiedExhibitSchedule({ ...exhibit, endDate: "2026-12-13" }, "2026-12-12").nextVisit, null);
  for (const other of [{ time: "2:00 PM" }, { virtual: true }, { ongoing: false }, { source: "Other" }]) {
    assert.equal(verifiedExhibitSchedule({ ...exhibit, ...other }, "2026-12-12"), null);
  }
});

test("King Library notices cover only the holidays within each exhibit's run", () => {
  const exhibit = { source: "SJSU Events", date: "2026-12-12", ongoing: true, time: null };
  const renewal = applyVerifiedEventFacts({ ...exhibit, url: "https://events.sjsu.edu/event/renewal" });
  assert.match(renewal.attendanceNote, /December 24 and 25/);
  assert.doesNotMatch(renewal.attendanceNote, /January/);
  assert.equal(verifiedExhibitSchedule(renewal, "2027-01-01"), null);
  const prints = applyVerifiedEventFacts({ ...exhibit, url: "https://events.sjsu.edu/event/this-room-holds-the-world" });
  assert.match(prints.attendanceNote, /December 24–25 and January 1/);
  assert.equal(verifiedExhibitSchedule(prints, "2026-12-31").hours, undefined);
});

test("Stanford museum exhibits respect weekly and holiday closures without moving timed tours", () => {
  for (const [venue, slug, saturday] of [
    ["Cantor Arts Center", "in-focus-asian-american-art-from-the-collection", "10:00 AM-5:00 PM"],
    ["Anderson Collection", "patty-chang-surfacing", "11:00 AM-5:00 PM"],
  ]) {
    const event = {
      source: "Stanford Events", url: "https://events.stanford.edu/event/" + slug,
      date: "2026-12-12", endDate: "2027-02-08", ongoing: true, time: null, venue,
      attendanceNote: "Check in at the desk.",
    };
    const published = applyVerifiedEventFacts(event);
    assert.equal(published.date, event.date);
    assert.match(published.attendanceNote, /^Check in at the desk\..*December 24–25 and December 31–January 1/);
    assert.deepEqual(applyVerifiedEventFacts(published), published);
    assert.equal(verifiedExhibitSchedule(published).hours.sat, saturday);
    for (const [dates, next, label] of [
      [["2026-12-15", "2026-12-16"], "2026-12-17", "Thu, Dec 17"],
      [["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"], "2026-12-26", "Sat, Dec 26"],
      [["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"], "2027-01-02", "Sat, Jan 2"],
    ]) {
      for (const date of dates) {
        const corrected = applyVerifiedEventFacts({ ...event, date });
        assert.equal(corrected.date, next);
        assert.equal(corrected.displayDate, label);
        assert.deepEqual(verifiedExhibitSchedule(corrected, date).hours, {});
        assert.equal(verifiedExhibitSchedule(corrected, next).hours.sat, saturday);
        assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
      }
    }
    for (const other of [
      { time: "2:00 PM" }, { virtual: true }, { ongoing: false }, { source: "Another calendar" },
      { venue: "Other gallery" }, { date: "2027-12-24" }, { startDate: "2026-12-27" },
    ]) assert.equal(verifiedExhibitSchedule({ ...event, date: "2026-12-24", ...other }), null);
    assert.equal(verifiedExhibitSchedule({ ...event, date: "2026-12-24", endDate: "2026-12-25" }).nextVisit, null);
  }
});

test("the museum's Thanksgiving closure supersedes its weekly toddler storytime", () => {
  const storytime = {
    date: "2026-11-26", time: "11:30 AM", title: "Toddler Storytime",
    city: "san-jose", venue: "Children's Discovery Museum", source: "Children's Discovery Museum",
    url: "https://www.cdm.org/calendar/",
  };
  const corrected = applyVerifiedEventFacts(storytime);
  assert.equal(isEventPublishable(corrected), false);
  assert.equal(isEventPublishable(applyVerifiedEventFacts({ ...storytime, date: "2026-11-27" })), true);
  const ledger = retireSlugs({}, [storytime], [], "2026-11-26");
  const { orphans } = resolveRetired(ledger, [], [], "2026-11-27");
  assert.equal(orphans.length, 1);
  assert.equal(orphans[0].event.time, undefined);
  assert.match(orphans[0].event.description, /closed for Thanksgiving.*no storytime/);
});

test("East Asia Library exhibit identifies both visitor entry and Thanksgiving closure", () => {
  const exhibit = {
    date: "2026-11-24", ongoing: true, time: null,
    url: "https://events.stanford.edu/event/korean-indigenous-futures",
  };
  const access = "Visitors without Stanford library access must register in person with a physical government-issued photo ID.";
  const closure = "East Asia Library is closed November 26 through 29.";
  const reviewed = applyVerifiedEventFacts(exhibit);
  assert.equal(reviewed.attendanceNote, `${access} ${closure}`);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const reopened = applyVerifiedEventFacts({ ...exhibit, date: "2026-11-29" });
  assert.equal(reopened.date, "2026-11-30");
  assert.equal(reopened.displayDate, "Mon, Nov 30");
  assert.equal(reopened.attendanceNote, `${access} ${closure} Visits resume Monday, November 30.`);
  assert.deepEqual(applyVerifiedEventFacts(reopened), reopened);
  assert.equal(applyVerifiedEventFacts({ ...exhibit, date: "2026-12-01" }).attendanceNote, access);
  for (const other of [{ ...exhibit, virtual: true }, { ...exhibit, date: "2026-12-12" }]) {
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("library exhibits skip Thanksgiving weekend when their rooms are closed", () => {
  const exhibits = [
    [
      "https://events.sjsu.edu/event/something-sensational", "2026-11-30", "Mon, Nov 30",
      "The Special Collections reading room is open to the public Monday through Wednesday, noon to 5 PM, and by appointment. The exhibit runs through December 15.",
      "The Special Collections reading room has no drop-in hours November 26 through 29.",
      "There are no drop-in hours November 26 through 29.",
      "Visits resume Monday, November 30.",
    ],
    [
      "https://events.stanford.edu/event/emergent-properties", "2026-12-02", "Wed, Dec 2",
      "The Map Center's drop-in hours are usually Wednesday through Friday and vary by week. Visitors need a government-issued photo ID to register at Green Library.",
      "The Map Center's next drop-in hours are December 2 from 1 to 5 PM.",
      "The next drop-in hours are December 2 from 1 to 5 PM.",
    ],
  ];
  for (const [url, date, displayDate, regularHours, previousNote, note, resumption] of exhibits) {
    const event = { url, date: "2026-11-28", ongoing: true, time: null };
    const fixed = applyVerifiedEventFacts(event);
    const expectedNote = [regularHours, note, resumption].filter(Boolean).join(" ");
    assert.equal(fixed.date, date);
    assert.equal(fixed.displayDate, displayDate);
    assert.equal(fixed.attendanceNote, expectedNote);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const retainedNote = [regularHours, previousNote, resumption].filter(Boolean).join(" ");
    assert.deepEqual(applyVerifiedEventFacts({ ...fixed, attendanceNote: retainedNote }), fixed);
  }
});

test("Winter Wonderland keeps family eligibility and fees on both venue and city calendar listings", () => {
  const performances = [
    ["2026-12-12", "19-00", 4022],
    ["2026-12-13", "15-00", 4023],
  ];
  for (const [date, time, calendarId] of performances) {
    const listings = [
      `https://www.heritagetheatre.org/events/academy-of-classical-ballet-ca-a-winter-wonderland-${date}-${time}`,
      `https://www.campbellca.gov/Calendar.aspx?EID=${calendarId}`,
    ];
    for (const url of listings) {
      const event = { date, url, cost: null, kidFriendly: false };
      const fixed = applyVerifiedEventFacts(event);
      assert.deepEqual(fixed, {
        ...event,
        cost: "paid",
        costNote: "$45 listed by the academy",
        kidFriendly: true,
        attendanceNote: "The box office lists a $4 facility fee and a $5 online processing fee.",
      });
      assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);

      const oldPrice = { ...event, cost: "paid", costNote: "$45 + $5 online fee" };
      assert.deepEqual(applyVerifiedEventFacts(oldPrice), fixed);
      const livePrice = { ...event, cost: "paid", costNote: "From $49" };
      assert.deepEqual(applyVerifiedEventFacts(livePrice), { ...fixed, costNote: livePrice.costNote });

      const other = { ...event, date: "2026-12-14" };
      assert.deepEqual(applyVerifiedEventFacts(other), other);
    }
  }
});

test("Bascom Library's adult AI workshop stays out of children's picks", () => {
  const event = {
    date: "2026-12-11",
    url: "https://sjpl.bibliocommons.com/v2/events/6b049338682b471c94d11457",
    sourceAudiences: ["Kids, ages 5-10", "Pre-Teens, ages 10-12"],
    kidFriendly: true,
    audienceAge: "kids",
    registration: "required",
    registrationClosesBy: "2026-12-12T00:15:00.000Z",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.deepEqual(corrected, { ...event, sourceAudiences: ["Adults", "Seniors"], kidFriendly: false, audienceAge: "adult" });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const other = { ...event, date: "2026-12-18" };
  assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("Stanford's December 11 map tour shows the advance signup deadline", () => {
  const event = {
    date: "2026-12-11",
    url: "https://events.stanford.edu/event/david-rumsey-map-center-tour",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.cost, "free");
  assert.equal(requiresAdvanceRegistration(corrected), true);
  assert.equal(corrected.registrationClosesBy, "2026-12-11T00:00:00.000Z");
  assert.match(corrected.attendanceNote, /Drop-in visitors can explore the center on their own/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "full" }).registration, "full");
  const nextTour = { ...event, date: "2027-01-08" };
  assert.deepEqual(applyVerifiedEventFacts(nextTour), nextTour);
});

test("History Park's winter listing gives the organizer's open days and address", () => {
  const event = {
    date: "2026-12-21",
    source: "History San Jose",
    title: "Welcome in Winter",
    venue: "History Park",
    url: "https://historysanjose.org/programs-events/",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.match(corrected.description, /December 21–23 and 28–31/);
  assert.match(corrected.description, /O'Brien's Ice Cream Parlor and G&A's Gift Shop/);
  assert.match(corrected.blurb, /History Park's historic buildings/);
  assert.equal(corrected.address, "635 Phelan Ave., San Jose, CA 95112");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const other = { ...event, title: "Another History Park listing" };
  assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("California Current and Patty Chang use the museums' free admission and Cantor supplies the run dates", () => {
  const californiaCurrent = {
    date: "2026-11-24", ongoing: true, source: "Stanford Events",
    url: "https://events.stanford.edu/event/california-current-art-and-histories-from-the-bay-area-6587",
    startDate: "2026-11-09", endDate: "2028-10-23",
    cost: null, venue: "Stanford University", address: "",
  };
  const fixed = applyVerifiedEventFacts(californiaCurrent);
  assert.equal(fixed.cost, "free");
  assert.equal(fixed.venue, "Cantor Arts Center");
  assert.equal(fixed.address, "328 Lomita Drive, Stanford, CA 94305");
  assert.equal(fixed.startDate, "2026-10-29");
  assert.equal(fixed.endDate, "2028-10-23");
  assert.match(fixed.attendanceNote, /closed Thursday, November 26/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);

  const pattyChang = {
    ...californiaCurrent, date: "2026-11-27", venue: "Anderson Collection",
    url: "https://events.stanford.edu/event/patty-chang-surfacing",
  };
  assert.deepEqual(applyVerifiedEventFacts(pattyChang), { ...pattyChang, cost: "free" });
});

test("Maples Pavilion uses the campus guide's street number", () => {
  const event = {
    venue: "Maples Pavilion",
    address: "Maples Pavilion, Stanford University, 641 Campus Drive, Stanford, CA 94305",
  };
  assert.equal(applyVerifiedEventFacts(event).address, "655 Campus Drive, Stanford, CA 94305");
  const neighbor = { ...event, venue: "Another Stanford facility" };
  assert.equal(applyVerifiedEventFacts(neighbor), neighbor);
});

test("Cardinal Kids Day copies resolve to the one paid 1 PM game", () => {
  const newsletter = {
    date: "2026-12-06", source: "City Newsletter", venue: "Maples Pavilion",
    title: "Cardinal Kids Day at Stanford vs. Pacific Men's Basketball",
    time: "12:00 PM", category: "sports",
    url: "https://tickets.gostanford.com/events/6aa42f3d18db9fde45dc7752/6aecd0d65c621b96be40ac4b",
  };
  const localist = {
    ...newsletter, source: "Stanford Events", title: "Cardinal Kids Day at Men's Basketball",
    url: "https://events.stanford.edu/event/cardinal-kids-day-at-mens-basketball",
    time: "1:00 PM", category: "family", cost: "free", attendanceNote: "Check ticket availability.",
  };
  const corrected = [newsletter, localist].map(event => applyVerifiedEventFacts(event));
  assert.equal(deduplicateEventSlots(corrected).length, 1);
  for (const event of corrected) {
    assert.equal(event.url, newsletter.url);
    assert.equal(event.time, "1:00 PM");
    assert.equal(event.category, "sports");
    assert.equal(event.cost, "paid");
    assert.match(event.costNote, /eighth grade or younger/);
    assert.deepEqual(applyVerifiedEventFacts(event), event);
  }
  assert.match(corrected[1].attendanceNote, /Check ticket availability\./);
  const cancelled = { ...localist, title: "Cancelled: Cardinal Kids Day at Men's Basketball" };
  assert.equal(isEventPublishable(applyVerifiedEventFacts(cancelled)), false);
});

test("each Vasona Fantasy of Lights night keeps its arrival and ticket instructions", () => {
  const newsletter = {
    source: "City Newsletter", title: "Fantasy of Lights Walk-Thru", venue: "Vasona Lake County Park",
    url: "", cost: null, registration: "full", audienceAge: "kids",
    description: "Each person, including children under 3, needs a ticket.",
    attendanceNote: "Check the county's ticket page for availability.",
  };
  const dates = ["2026-12-05", "2026-12-06", "2026-12-12", "2026-12-13"];
  const corrected = dates.map(date => applyVerifiedEventFacts({ ...newsletter, date }));
  assert.equal(deduplicateEventSlots(corrected).length, dates.length);
  for (const event of corrected) {
    assert.equal(event.url, "https://santaclaracountyparks.ticketspice.com/fantasy-of-lights-2026-walk-thru");
    assert.equal(event.cost, "paid");
    assert.equal(event.audienceAge, "all");
    assert.equal(event.registration, "full");
    assert.match(event.description, /ages 3 and under/);
    assert.equal(event.address, "333 Blossom Hill Road, Los Gatos, CA 95032");
    assert.match(event.attendanceNote, /Check the county's ticket page for availability/);
    assert.match(event.attendanceNote, /Park at Netflix, 121 Albright Way, for the free shuttle/);
    assert.match(event.attendanceNote, /last shuttle to Vasona leaves at 8:15 PM/);
    assert.match(event.attendanceNote, /Last entry is at 8:30 PM/);
    assert.deepEqual(applyVerifiedEventFacts(event), event);
  }
  const otherDate = { ...newsletter, date: "2026-12-07" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the dated Korean smartphone help listing keeps the library's booking instructions", () => {
  const event = {
    source: "City Newsletter", city: "santa-clara", date: "2026-12-07",
    title: "Tech Help Class: 1-on-1 Smartphone Help in Korean", url: "",
    venue: "Technology Center", cost: null,
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.venue, "Central Park Library");
  assert.equal(new URL(corrected.url).hostname, "bookings.cloud.microsoft");
  assert.equal(corrected.cost, "free");
  assert.equal(corrected.registration, REGISTRATION_APPOINTMENT);
  assert.match(corrected.attendanceNote, /15-minute appointment/);
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "full" }).registration, "full");
  const otherDate = { ...event, date: "2026-12-08" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the county flag raising links to its dated flyer when the newsletter URL is empty", () => {
  const event = {
    source: "City Newsletter", city: "san-jose", date: "2026-12-10",
    title: "Human Rights Day Flag Raising Ceremony", url: "",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), {
    ...event, url: "https://assets.unlayer.com/projects/126416/1795110608252-981110.png",
  });
  const linked = { ...event, url: "https://example.org/ceremony" };
  assert.deepEqual(applyVerifiedEventFacts(linked), linked);
  const nextYear = { ...event, date: "2027-12-10" };
  assert.deepEqual(applyVerifiedEventFacts(nextYear), nextYear);
});

test("the Saratoga Thanksgiving service links to the city's confirmed 10 AM listing", () => {
  const event = {
    date: "2026-11-26", title: "61st Annual Community Interfaith Thanksgiving Service",
    venue: "Sacred Heart Parish", time: "10:00 AM", endTime: null, url: "",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.deepEqual(fixed, { ...event, url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2710" });
  const updated = { ...fixed, attendanceStatus: "needs-confirmation", attendanceNote: "Check the parish for a weather update." };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
});

test("the November 28 reading session uses the library's resolved signup window", () => {
  const staleCopy = "You may register for a 10-minute session online beginning two days before the event.";
  const event = {
    date: "2026-11-28", registration: "required", registrationClosesBy: "2026-11-28T22:30:00.000Z",
    url: "https://sccl.bibliocommons.com/v2/events/6a80ab1bb2047800299313ca",
    description: `${staleCopy} Reserve spots only for children who will participate.`,
    attendanceNote: "Only 10 spots. " + staleCopy,
  };
  const fixed = applyVerifiedEventFacts(event);
  const verifiedCopy = "Online registration for 10-minute sessions opens Wednesday, November 25 at 8:00 AM.";
  assert.deepEqual(fixed, {
    ...event,
    description: `${verifiedCopy} Reserve spots only for children who will participate.`,
    attendanceNote: "Only 10 spots. " + verifiedCopy,
  });
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const laterOccurrence = { ...event, date: "2026-12-05" };
  assert.deepEqual(applyVerifiedEventFacts(laterOccurrence), laterOccurrence);
});

test("the November 29 Los Altos parade carries the organizer's weather notice", () => {
  const event = {
    title: "50th Festival of Lights Parade",
    date: "2026-11-29",
    url: "https://downtownlosaltos.org/event/festival-of-lights-parade/",
    description: "On Sunday, November 29, 2026, the parade starts at 6:00 p.m. in downtown Los Altos, California.",
  };

  const reviewed = applyVerifiedEventFacts(event);
  assert.equal(reviewed.url, "https://www.losaltosparade.org/");
  assert.match(reviewed.attendanceNote, /Rain could cancel the parade.*noon Sunday, November 29/);
  assert.match(reviewed.description, /scheduled for 6:00 PM.*weather permitting/);
  assert.match(reviewed.blurb, /weather permitting/);
  assert.equal(requiresAttendanceConfirmation(reviewed), true);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);

  const sourceDescription = "Date: Sunday, November 29th, 2026; Time: 6:00 p.m.; Place: Downtown Los Altos, California";
  assert.deepEqual(applyVerifiedEventFacts({ ...event, description: sourceDescription }), reviewed);

  const nextYear = { ...event, date: "2027-11-28" };
  assert.equal(applyVerifiedEventFacts(nextYear), nextYear);
  const otherListing = { ...event, url: reviewed.url, title: "Parade Documentary" };
  assert.equal(applyVerifiedEventFacts(otherListing), otherListing);
});

test("the Los Altos tree celebration uses the plaza and verified free admission", () => {
  const event = {
    date: "2026-12-04", venue: "Downtown Los Altos", cost: null, kidFriendly: false,
    url: "https://downtownlosaltos.org/event/holiday-tree-celebration/",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.deepEqual(fixed, { ...event, venue: "Veterans Community Plaza", cost: "free", kidFriendly: true });
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const updatedListing = { ...event, venue: "Main Street", cost: "paid" };
  assert.deepEqual(applyVerifiedEventFacts(updatedListing), { ...updatedListing, kidFriendly: true });
});

test("Santana Row's December 6 Hanukkah celebration points to the park and free tickets", () => {
  const event = {
    date: "2026-12-06", title: "Hanukkah Celebration", venue: "Santana Row",
    url: "https://santanarow.com/event/hanukkah-celebration/",
    cost: null,
    occurrenceEvidence: {
      kind: "first-party-calendar", date: "2026-12-06",
      sourceUrl: "https://www.santanarow.com/events/",
    },
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.deepEqual(corrected, {
    ...event, venue: "Park Valencia, Santana Row", cost: "free",
    url: "https://www.siliconchanukah.com/#tickets",
    attendanceNote: "Reserve a free ticket through Chabad's event page. Donations are optional.",
  });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const otherDate = { ...event, date: "2026-12-07" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Santa Paws uses the organizer's park and photo donation for the dated event", () => {
  const event = {
    date: "2026-12-12", title: "Santa Paws hosted by Humane Society Silicon Valley",
    venue: "Santana Row", city: "san-jose", cost: null, source: "Santana Row",
    url: "https://santanarow.com/event/santa-paws/",
    description: "Bring your pet to Park Valencia. Photos are a minimum donation of $10! Registration begins at 9:30am.",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.deepEqual(corrected, {
    ...event, venue: "Park Valencia, Santana Row", cost: "low",
    costNote: "$10 minimum donation for a photo",
  });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const reviewedCopy = { ...event, description: "Bring your pet to Park Valencia. Photos require a donation of at least $10." };
  assert.equal(applyVerifiedEventFacts(reviewedCopy).cost, "low");
  for (const donation of ["$15", "$10.50"]) {
    const revisedPrice = { ...event, description: "Bring your pet to Park Valencia. Photos are a minimum donation of " + donation + "." };
    assert.equal(applyVerifiedEventFacts(revisedPrice).cost, null);
  }
  const publisherPrice = { ...event, cost: "paid", costNote: "From $30" };
  assert.equal(applyVerifiedEventFacts(publisherPrice).costNote, "From $30");
  const differentDate = { ...event, date: "2027-12-12" };
  assert.deepEqual(applyVerifiedEventFacts(differentDate), differentDate);
});

test("the verified Earthquakes Playoff Game 1 is paid without assuming a price", () => {
  const event = {
    date: "2026-11-24",
    cost: null,
    url: "https://www.tixr.com/groups/sjearthquakes/events/audi-mls-cup-playoffs-round-1-game-1-212863",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.deepEqual(fixed, { ...event, cost: "paid" });
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const otherDate = { ...event, date: "2026-12-02" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
  const explicitPrice = { ...event, cost: "low", costNote: "$20" };
  assert.deepEqual(applyVerifiedEventFacts(explicitPrice), explicitPrice);
});

test("the December 3 Candlelight listing points to paid music tickets and preserves closures", () => {
  const event = {
    id: "sjsu-192b4de184cb13b2", date: "2026-12-03", title: "Candlelight - 90s Unplugged",
    time: "8:45 PM", endTime: "9:45 PM", cost: null, category: "arts",
    city: "san-jose", venue: "Hammer Theatre Center, Sobrato Auditorium",
    url: "https://events.sjsu.edu/event/candlelight-90s-unplugged",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(fixed.url, "https://feverup.com/m/356802");
  assert.equal(fixed.cost, "paid");
  assert.equal(fixed.category, "music");
  assert.equal(fixed.registration, "required");
  assert.match(fixed.attendanceNote, /Ages 8 and up/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "closed" }).registration, "closed");
  const otherDate = { ...event, date: "2026-12-04" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
  const retired = {
    ...event, id: "hammertheatre-9d6ddc1d809b8b31", title: "Fever presents Candlelight: 90s Unplugged",
    venue: "Hammer Theatre Center", url: fixed.url,
  };
  const ledger = retireSlugs({}, [retired], [fixed], "2026-11-23");
  const { redirects } = resolveRetired(ledger, [fixed], [], "2026-11-23");
  assert.equal(redirects.get("2026-12-03-fever-presents-candlelight-90s-unplugged"), "2026-12-03-candlelight-90s-unplugged");
});

test("the December Candlelight shows keep their own ticket link, time and access status", () => {
  for (const [date, slug, ticketId, time] of [
    ["2026-12-04", "candlelight-coldplay-imagine-dragons-2895", "262152", "6:30 PM"],
    ["2026-12-04", "candlelight-the-best-of-joe-hisaishi-7754", "353164", "8:45 PM"],
    ["2026-12-05", "candlelight-christmas-carols-on-strings", "254574", "7:45 PM"],
  ]) {
    const listing = {
      date, time, url: `https://events.sjsu.edu/event/${slug}`,
      category: "education", cost: null, registration: "closed",
    };
    const fixed = applyVerifiedEventFacts(listing);
    assert.equal(fixed.url, `https://feverup.com/m/${ticketId}`);
    assert.equal(fixed.time, time);
    assert.equal(fixed.cost, "paid");
    assert.equal(fixed.category, "music");
    assert.equal(fixed.registration, "closed");
    assert.match(fixed.attendanceNote, /Ages 8 and up/);
    assert.equal(applyVerifiedEventFacts({ ...listing, registration: undefined }).registration, "required");
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const otherDate = { ...listing, date: "2027-01-21" };
    assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
    const otherTime = { ...listing, time: "10:00 AM" };
    assert.deepEqual(applyVerifiedEventFacts(otherTime), otherTime);
  }
});

test("Calabazas game club exposes conflicting signup instructions without inventing a deadline", () => {
  const listing = {
    date: "2026-12-01", url: "https://sjpl.bibliocommons.com/v2/events/6abef32c377296003a4913be",
    category: "education", registration: "required", registrationClosesBy: "2026-11-30T08:00:00.000Z",
    description: "Try games with your neighbors. No registration is required—just drop in and play!",
  };
  for (const registration of ["required", "full", "closed"]) {
    const fixed = applyVerifiedEventFacts({ ...listing, registration });
    assert.equal(fixed.category, "community");
    assert.equal(fixed.registration, null);
    assert.equal(fixed.registrationClosesBy, null);
    assert.equal(fixed.attendanceStatus, "needs-confirmation");
    assert.equal(fixed.description, "Try games with your neighbors.");
    assert.match(fixed.attendanceNote, /Confirm with Calabazas Library/);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
  const resolved = {
    ...listing, registration: "closed",
    description: "Try games with your neighbors. Sign up to reserve a seat.",
  };
  assert.deepEqual(applyVerifiedEventFacts(resolved), resolved);
});

test("the January Calabazas Game Club flags conflicting signup in fresh and edited listings", () => {
  const event = {
    date: "2027-01-05",
    url: "https://sjpl.bibliocommons.com/events/6abef32c377296003a4913bf",
    source: "San Jose Public Library",
    category: "community",
    registration: "required",
    registrationClosesBy: "2027-01-04T08:00:00.000Z",
  };
  const program = "Calabazas Library's Game Club meets on the first Tuesday of every month.";
  for (const signup of ["No registration is required—just drop in and play!", "Drop in without registering."]) {
    const fixed = applyVerifiedEventFacts({ ...event, description: program + " " + signup });
    assert.deepEqual(fixed, {
      ...event,
      registration: null,
      registrationClosesBy: null,
      description: program,
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The signup panel and description disagree about registration. Confirm with Calabazas Library before attending.",
    });
    assert.deepEqual(polishReviewedEventCopy(fixed), fixed);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
  const updated = { ...event, description: program + " Register to reserve a seat." };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  const otherDate = { ...event, date: "2027-02-02", description: program + " Drop in without registering." };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("verified IMAX film ratings follow new showtimes in the same run", () => {
  for (const [date, title, ticketId] of [
    ["2026-11-29", "Hunger Games: Sunrise on the Reaping", "01a0f8a9-e4e2-59f2-90c5-8daebe40da6e"],
    ["2026-12-17", "Dune: Part Three", "3a7103f8-b895-1016-ff22-236b306b04af"],
  ]) {
    const event = {
      date, title, time: "5:30 PM", category: "community", kidFriendly: true,
      source: "The Tech Interactive", venue: "The Tech Interactive",
      url: `https://tickets.thetech.org/events/${ticketId}`,
    };
    const fixed = applyVerifiedEventFacts(event);
    assert.deepEqual(fixed, {
      ...event, category: "arts", kidFriendly: false, attendanceNote: "Film rated PG-13.",
    });
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const unrelated = { ...event, title: "Girl Scout Program" };
    assert.deepEqual(applyVerifiedEventFacts(unrelated), unrelated);
  }
});

test("TeenHQ uses the linked poster dimensions on raw and normalized studio copy", () => {
  const event = {
    source: "San Jose Public Library",
    title: "TeenHQ MakerSpace Studio",
  };
  const prefix = "Poster Printing: All prints must be assembled on a ";
  const suffix = " canvas and printed as a PNG file. One poster per teen per day.";
  for (const size of ['2"x3"', "2”x3”"]) {
    const raw = { ...event, description: prefix + size + suffix };
    const fixed = { ...event, description: prefix + "24 × 36-inch" + suffix };
    assert.deepEqual(applyVerifiedEventFacts(raw), fixed);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const unrelated = { ...raw, title: "Miniature Art Workshop" };
    assert.deepEqual(applyVerifiedEventFacts(unrelated), unrelated);
  }
});

test("TeenHQ preserves the confirmed November 25 in-person signup and replaces stale series instructions", () => {
  const event = {
    source: "San Jose Public Library",
    title: "TeenHQ MakerSpace Studio",
    date: "2026-11-25",
    url: "https://sjpl.bibliocommons.com/v2/events/6927797a0886c5530056c25b",
    attendanceNote: "Advance registration is recommended. Walk-ins can take unclaimed spots at 4:30 PM.",
  };
  for (const arrival of [
    "If not all claimed registration spots have arrived by 4:30PM, they will be given to those waiting.",
    "If registered participants have not arrived by 4:30 PM, their spots will be given to those waiting.",
  ]) {
    const raw = {
      ...event,
      description: [
        "Up to 5 teens can use the equipment.",
        "Pre-registration is recommended to reserve your spot.",
        arrival,
        "The program is free for grades 6–12.",
        "Pre-registration will start 1 week before the start of the program.",
        "Registration closes 1 hour before the start of the program.",
        "Drop-ins will be accepted if not all registration slots are filled and if not all registered individuals arrive by 4:30 PM.",
        "The area is wheelchair accessible from the Children's Room elevator.",
      ].join(" "),
    };
    const fixed = applyVerifiedEventFacts(raw);
    assert.equal(fixed.description, "Up to 5 teens can use the equipment. The program is free for grades 6–12. The area is wheelchair accessible from the Children's Room elevator.");
    assert.equal(fixed.attendanceNote, "In-person sign-up opens at 3:45 PM. The first five teens get a spot.");
    assert.equal(requiresAttendanceConfirmation(fixed), false);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const later = { ...raw, date: "2026-12-02" };
    assert.deepEqual(applyVerifiedEventFacts(later), later);
    for (const registration of ["required", "full", "closed"]) {
      const booking = { ...raw, registration };
      assert.deepEqual(applyVerifiedEventFacts(booking), booking);
    }
  }

  const carried = {
    ...event,
    description: "In-person sign-up starts at 3:45 p.m. on the day of the event. The first five teens are guaranteed a spot.",
    attendanceStatus: "needs-confirmation",
    attendanceNote: "The event page has no signup link. Space is limited to five teens. Check with TeenHQ for availability.",
  };
  const fixed = applyVerifiedEventFacts(carried);
  assert.equal(fixed.description, carried.description);
  assert.equal(fixed.attendanceNote, "In-person sign-up opens at 3:45 PM. The first five teens get a spot.");
  assert.equal(requiresAttendanceConfirmation(fixed), false);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
});

test("Hillview's Saturday Fun stays open to all ages when the library says so", () => {
  const event = {
    title: "Saturday Fun: Arts, Crafts, and More", source: "San Jose Public Library",
    venue: "Hillview Library", sourceAudiences: ["Kids, ages 5-10"], audienceAge: "kids",
    description: "All supplies will be provided. All ages are welcome and no registration is required.",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), { ...event, audienceAge: "all" });
  const childProgram = { ...event, description: "A craft program for children ages 5–10." };
  assert.deepEqual(applyVerifiedEventFacts(childProgram), childProgram);
});

test("Give Thanks marks Friday sold out and preserves Saturday VIP as an option", () => {
  const friday = {
    date: "2026-11-27", id: "tm-Z7r9jZ1AAA_jS", source: "Ticketmaster",
    attendanceNote: "Friday single-day and two-day passes are sold out. Check the official ticket guide for three-day passes. General admission is 18+ and VIP is 21+.",
  };
  const soldOut = applyVerifiedEventFacts(friday);
  assert.equal(soldOut.registration, "full");
  assert.match(soldOut.attendanceNote, /all passes for Friday were sold out/);
  assert.doesNotMatch(soldOut.attendanceNote, /three-day/);
  assert.deepEqual(applyVerifiedEventFacts(soldOut), soldOut);
  assert.equal(applyVerifiedEventFacts({ ...friday, registration: "closed" }).registration, "closed");

  const saturday = applyVerifiedEventFacts({
    ...friday, date: "2026-11-28", id: "tm-Z7r9jZ1AAAb0x",
    attendanceNote: "General admission is 18+ and VIP is 21+. Check the official ticket guide for current availability.",
  });
  assert.equal(saturday.registration, undefined);
  assert.match(saturday.attendanceNote, /Saturday general admission and multiday passes were sold out/);
  assert.match(saturday.attendanceNote, /Saturday VIP/);
  assert.doesNotMatch(saturday.attendanceNote, /three-day/);
  assert.equal(saturday.attendanceNote.match(/General admission is 18\+/g).length, 1);
  assert.deepEqual(applyVerifiedEventFacts(saturday), saturday);
  const fullSaturday = applyVerifiedEventFacts({
    ...saturday, registration: "full", attendanceNote: "Tickets are sold out according to the ticket seller.",
  });
  assert.equal(fullSaturday.registration, "full");
  assert.match(fullSaturday.attendanceNote, /Tickets are sold out according to the ticket seller/);
});

test("Easy Tech Seniors retains conditional walk-ins without reopening a full class", () => {
  const program = {
    date: "2026-11-28",
    url: "https://sjpl.bibliocommons.com/v2/events/68fc0358c313c23700ded895",
    description: "Free. Class limited to 10 attendees. Registration Recommended. Walk-Ins welcome if space is available.",
    registration: "required", registrationClosesBy: "2026-11-28T18:30:00.000Z",
  };
  const fixed = applyVerifiedEventFacts(program);
  assert.equal(requiresAdvanceRegistration(fixed), false);
  assert.equal(fixed.registrationClosesBy, null);
  assert.match(fixed.attendanceNote, /walk-ins are welcome if space is available/i);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const full = { ...program, registration: "full" };
  assert.deepEqual(applyVerifiedEventFacts(full), full);
});

test("Books Inc.'s November 24 author event uses the published book title and RSVP details", () => {
  const incoming = {
    date: "2026-11-24",
    title: "KIMBERLY BEA with THE CURSE OF THE FEATHERS",
    time: "7:00 PM",
    endTime: null,
    cost: null,
    venue: "Books Inc. Mountain View",
    url: "https://www.booksinc.com/pages/events",
    source: "Books Inc",
  };
  const fixed = applyVerifiedEventFacts(incoming);
  assert.equal(fixed.title, "Kimberly Bea with The Curse of Feathers");
  assert.equal(fixed.endTime, "8:00 PM");
  assert.equal(fixed.cost, "free");
  assert.match(fixed.url, /eventbrite\.com\/e\/.*-1999730803665$/);
  assert.match(fixed.attendanceNote, /RSVP for free/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const anotherDate = { ...incoming, date: "2026-12-01" };
  assert.deepEqual(applyVerifiedEventFacts(anotherDate), anotherDate);
});

test("Books Inc.'s January 11 midnight release links to the required paid tickets", () => {
  const listing = {
    date: "2027-01-11", title: "Midnight Release Party: A Court of Forgotten Melody",
    venue: "Books Inc. Palo Alto", time: "10:00 PM", cost: null,
    source: "Books Inc", url: "https://www.booksinc.com/pages/events",
  };
  const corrected = applyVerifiedEventFacts(listing);
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.registration, "required");
  assert.match(corrected.url, /^https:\/\/www\.eventbrite\.com\/e\/.*-2006345906616$/);
  assert.match(corrected.attendanceNote, /copy of the book, handed out at midnight/);
  assert.deepEqual(applyVerifiedEventFacts({ ...listing, url: corrected.url }), corrected);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const otherDate = { ...listing, date: "2027-01-12" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  assert.equal(applyVerifiedEventFacts({ ...listing, registration: "full" }).registration, "full");
});

test("Saratoga holiday dates retain the city's hours and direct occurrence links", () => {
  const appearances = [
    {
      eid: 2686, title: "Candy Cane Village", time: "3:00 PM", venue: "Historic Saratoga Village",
      verified: {
        endTime: "5:00 PM", venue: "Saratoga Chamber of Commerce",
        address: "14460 Big Basin Way, Saratoga, CA 95070", cost: "free", kidFriendly: true,
      },
    },
    {
      eid: 2698, title: "Annual Holiday Tree Lighting", time: "5:30 PM", venue: "Blaney Plaza",
      verified: { endTime: "6:30 PM" },
    },
  ];

  for (const { eid, title, time, venue, verified } of appearances) {
    const url = `https://www.saratoga.ca.us/Calendar.aspx?EID=${eid}`;
    const event = {
      date: "2026-11-27", title, time, venue, endTime: null, cost: null,
      url: `${url}&month=11&year=2026&day=5&calType=0`,
    };
    const corrected = applyVerifiedEventFacts(event);
    assert.deepEqual(corrected, { ...event, ...verified, url });
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    const otherDate = { ...event, date: "2026-11-28" };
    assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
  }
});

test("SCU home games with official ticket pages retain their paid admission on refresh", () => {
  for (const [date, calendarPath, ticketPath, time, endTime] of [
    ["2026-11-23", "486885-santa-clara-university-womens-volleyball-vs-san", "santa-clara-volleyball-vs-san-diego-1tnrm0"],
    ["2026-12-21", "525249-santa-clara-university-womens-basketball-vs", "santa-clara-womens-basketball-vs-montana-state-xrymg5", "1:00 PM", "3:00 PM"],
    ["2026-12-28", "525248-santa-clara-university-womens-basketball-vs", "santa-clara-womens-basketball-vs-dominican-zfrudb", "7:00 PM", "9:00 PM"],
    ["2026-12-29", "525206-santa-clara-university-mens-basketball-vs", "santa-clara-mens-basketball-vs-dominican-pt2v0v", "5:00 PM", "7:00 PM"],
    ["2027-01-02", "525246-santa-clara-university-womens-basketball-vs", "santa-clara-womens-basketball-vs-portland-yb3ids", "1:00 PM", "3:00 PM"],
    ["2027-01-09", "525244-santa-clara-university-womens-basketball-vs-lmu-", "santa-clara-womens-basketball-vs-lmu-fngftj", "1:00 PM", "3:00 PM"],
  ]) {
    const incoming = {
      date,
      url: `https://events.scu.edu/bronco-athletics/event/${calendarPath}`,
      cost: "",
      address: "",
    };
    const fixed = {
      ...incoming,
      url: `https://scubroncos.scu.edu/events/${ticketPath}`,
      cost: "paid",
      address: "500 El Camino Real, Santa Clara",
    };
    assert.deepEqual(applyVerifiedEventFacts(incoming), fixed);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    if (time) {
      for (const listing of [incoming, fixed]) {
        assert.deepEqual(applyVerifiedEventFacts({ ...listing, time, endTime }), { ...fixed, time, endTime: null });
      }
      for (const revised of [{ ...fixed, time, endTime: "8:15 PM" }, { ...fixed, time: "4:00 PM", endTime }]) {
        assert.deepEqual(applyVerifiedEventFacts(revised), revised);
      }
    }
    const newSourceFacts = { ...incoming, cost: "low", costNote: "$10", address: "Verified venue entrance" };
    assert.deepEqual(applyVerifiedEventFacts(newSourceFacts), { ...newSourceFacts, url: fixed.url });
    const otherDate = { ...incoming, date: "2026-11-24" };
    assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
  }
});

test("Stanford's December 7 photography book talk keeps the verified category, venue, and admission", () => {
  const event = {
    date: "2026-12-07",
    url: "https://events.stanford.edu/event/the-poetic-and-the-photographic-a-conversation-between-jason-francisco-and-alexander-nemerov",
    category: "education",
    venue: "McMurtry Building",
    cost: null,
  };
  const corrected = { ...event, category: "arts", venue: "McMurtry Building, Oshman Hall", cost: "free" };
  assert.deepEqual(applyVerifiedEventFacts(event), corrected);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const relocated = { ...event, venue: "Another Building", cost: "paid" };
  assert.deepEqual(applyVerifiedEventFacts(relocated), { ...relocated, category: "arts" });
});

test("Milpitas homework help shows the caregiver rule when the library publishes it", () => {
  const event = {
    date: "2026-12-08",
    title: "Homework Help for Grades K-6",
    source: "Santa Clara County Library",
    venue: "Milpitas Library",
    description: "As a parent or caregiver, it is mandatory to stay in the Courtyard or Children's Room while your child participates.",
  };
  const corrected = {
    ...event,
    attendanceNote: "A parent or caregiver must stay in the Courtyard or Children's Room during the program.",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), corrected);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  for (const description of [
    "As a parent or caregiver, you must stay in the Courtyard or Children's Room while your child participates.",
    "Parents and caregivers must stay in the Courtyard or Children's Room while their children participate.",
  ]) {
    const polished = { ...event, description };
    assert.deepEqual(applyVerifiedEventFacts(polished), { ...polished, attendanceNote: corrected.attendanceNote });
  }
  const noRule = { ...event, description: "Parents are welcome to stay." };
  assert.deepEqual(applyVerifiedEventFacts(noRule), noRule);
});

test("Los Altos homework help shows the library's request for caregivers to stay nearby", () => {
  for (const description of [
    "As a parent or caregiver, please stay\u00a0near the Conference Room while your child participates.",
    "Parents and caregivers should stay near the Conference Room while their children participate.",
  ]) {
    const event = {
      title: "Homework Help for Grades K-6",
      source: "Santa Clara County Library",
      venue: "Los Altos Library",
      description,
    };
    const corrected = {
      ...event,
      attendanceNote: "Parents and caregivers should stay near the Conference Room while their children participate.",
    };
    assert.deepEqual(applyVerifiedEventFacts(event), corrected);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    const otherBranch = { ...event, venue: "Milpitas Library" };
    assert.deepEqual(applyVerifiedEventFacts(otherBranch), otherBranch);
  }
});

test("Stanford's November 30 Gunn Rotunda talk has the institute's street address", () => {
  const event = {
    date: "2026-11-30",
    url: "https://events.stanford.edu/event/juan-gallego",
    venue: "Stanford Neurosciences Building | Gunn Rotunda (E241)",
    address: "",
  };
  const corrected = { ...event, address: "290 Jane Stanford Way, Stanford, CA 94305" };

  assert.deepEqual(applyVerifiedEventFacts(event), corrected);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  for (const changed of [
    { ...event, date: "2026-12-01" },
    { ...event, virtual: true },
    { ...event, venue: "Another room" },
    { ...event, address: "Updated location from Stanford" },
  ]) assert.deepEqual(applyVerifiedEventFacts(changed), changed);
});

test("the Los Altos museum housing-policy talk preserves both ways to attend", () => {
  const incoming = {
    title: "A Local History of Housing",
    date: "2027-01-20",
    url: "https://www.losaltoshistory.org/events/a-local-history-of-housing/",
    source: "Los Altos History Museum",
    category: "arts",
    venue: null,
    address: "",
    registration: "required",
  };

  const corrected = applyVerifiedEventFacts(incoming);
  assert.equal(corrected.category, "education");
  assert.equal(corrected.venue, "Los Altos History Museum");
  assert.equal(corrected.address, "51 S. San Antonio Road, Los Altos, CA 94022");
  assert.equal(corrected.onlineUrl, "https://wl.donorperfect.net/weblink/weblink.aspx?id=187&name=E349121");
  assert.equal(corrected.attendanceNote, "The Zoom session runs from 6 to 7 PM.");
  assert.equal(corrected.registration, "required");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const onlineOnly = applyVerifiedEventFacts({
    ...incoming, virtual: true, onlineUrl: "https://example.com/updated-zoom",
  });
  assert.equal(onlineOnly.venue, null);
  assert.equal(onlineOnly.address, "");
  assert.equal(onlineOnly.onlineUrl, "https://example.com/updated-zoom");

  const relocated = applyVerifiedEventFacts({ ...incoming, venue: "New venue", address: "New address" });
  assert.equal(relocated.venue, "New venue");
  assert.equal(relocated.address, "New address");

  const exhibit = { ...incoming, title: "The Road I Call Home", url: "https://www.losaltoshistory.org/exhibit/the-road-i-call-home/" };
  assert.deepEqual(applyVerifiedEventFacts(exhibit), exhibit);
});

test("the rescheduled Alviso Math Festival keeps the library's full title", () => {
  const incoming = {
    id: "sjpl-6b048c2795b0491ca004827b",
    date: "2026-11-29",
    title: "Math Festival",
    url: "https://sjpl.bibliocommons.com/events/6b048c2795b0491ca004827b",
  };

  const corrected = { ...incoming, title: "Math Festival at Alviso" };
  assert.deepEqual(applyVerifiedEventFacts(incoming), corrected);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const otherFestival = { ...incoming, id: "different-library-festival" };
  assert.deepEqual(applyVerifiedEventFacts(otherFestival), otherFestival);
});

test("Almaden STEaM keeps this session's ticket pickup and leaves its topic open", () => {
  const event = {
    date: "2026-11-24",
    url: "https://sjpl.bibliocommons.com/v2/events/6a73854af213992f00c9cfe7",
    time: "4:30 PM", endTime: "5:30 PM",
    description: "Oct 20 - Properties of Water. Nov 24 - TBA; Dec 1 - Let's Build Parachutes.",
    attendanceNote: "Tickets will be distributed starting 60 minutes before the program. Children younger than age 9 must be accompanied by an adult caregiver during this program.",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.match(fixed.description, /Program Room.*November 24 topic/);
  assert.doesNotMatch(fixed.description, /Properties of Water|Parachutes/);
  assert.match(fixed.attendanceNote, /60 minutes.*Check with Almaden Library for caregiver requirements/);
  assert.equal(fixed.time, event.time);
  assert.equal(fixed.endTime, event.endTime);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const announced = { ...event, description: "Nov 24 - Simple Machines." };
  assert.deepEqual(applyVerifiedEventFacts(announced), announced);
});

test("Campbell's November Cinema Sunday uses its dated listing and address", () => {
  const event = {
    date: "2026-11-29", time: "2:00 PM", endTime: "5:30 PM",
    url: "https://sccl.bibliocommons.com/events/6ada6cfffee2d21deb2520e8",
    venue: "Campbell Library", address: "",
    description: "No registration is required. Cinema Sundays take place on the fourth Sunday of every month. Free snacks will be provided while supplies last.",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.deepEqual(fixed, {
    ...event,
    address: "77 Harrison Ave, Campbell, CA 95008",
    description: "No registration is required. Free snacks will be provided while supplies last.",
  });
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const moved = { ...event, venue: "Off-site venue" };
  assert.deepEqual(applyVerifiedEventFacts(moved), moved);
});

test("the November 28 Elf Squad workday welcomes volunteers of all ages", () => {
  const url = "https://www.pclg.org/this-week/2026-11-18.pdf";
  const incoming = {
    date: "2026-11-28",
    title: "PCLG Elf Squad Holiday Decorating",
    venue: "Presbyterian Church of Los Gatos",
    time: "9:00 AM",
    category: "outdoor",
    kidFriendly: false,
  };
  const expected = { ...incoming, url, category: "community", kidFriendly: true, audienceAge: "all" };
  assert.deepEqual(applyVerifiedEventFacts(incoming), expected);
  assert.deepEqual(applyVerifiedEventFacts({ ...incoming, url }), expected);
  assert.deepEqual(applyVerifiedEventFacts(expected), expected);

  const nextYear = { ...incoming, date: "2027-11-27" };
  assert.equal(applyVerifiedEventFacts(nextYear), nextYear);
});

test("Campbell's December pool workshop uses the community category and a confirmed start", () => {
  const event = {
    date: "2026-12-05", title: "Campbell Aquatics Center Public Workshop", city: "campbell",
    url: "https://www.campbellca.gov/1581/Aquatics", venue: "Roosevelt Redwood Room (Q80)",
    address: "Roosevelt Redwood Room (Q80), Campbell Community Center",
    category: "education", time: "10:00 AM", endTime: "11:00 AM",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.deepEqual(fixed, {
    ...event, address: "1 W. Campbell Ave., Campbell, CA 95008", category: "community", endTime: null,
  });
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const anotherDate = { ...event, date: "2027-01-09" };
  assert.deepEqual(applyVerifiedEventFacts(anotherDate), anotherDate);
});

test("dated Montalvo concerts agree across the newsletter and box office", () => {
  for (const [date, title, ticketPath, programSlug] of [
    ["2026-12-10", "Irish Christmas in America", "3113/3157", "irish-christmas-2"],
    ["2027-01-21", "Five for Fighting with String Quartet", "3114/3159", "five-for-fighting"],
    ["2027-01-29", "Kings Return", "2693/2710", "kings-return"],
    ["2027-02-04", "Daniel Lanois", "3119/3162", "daniel-lanois"],
  ]) {
    const newsletter = {
      date, title, time: "7:30 PM", city: "saratoga", category: "arts", venue: "Carriage House",
      source: "City Newsletter", url: `https://montalvoarts.org/experience/carriage-house-concerts/${programSlug}/?promo=`,
      blurb: 'Hear "Superman" and "100 Years" as part of the show.',
    };
    const ticketUrl = `https://my.montalvoarts.org/${ticketPath}`;
    const direct = { ...newsletter, source: "Montalvo Arts Center", url: ticketUrl, venue: "Montalvo Arts Center", cost: "paid" };
    const fixed = applyVerifiedEventFacts(newsletter);
    assert.deepEqual(fixed, applyVerifiedEventFacts(direct));
    if (title === "Kings Return") {
      const calendarTicketUrl = "https://my.montalvoarts.org/3209/2710";
      assert.deepEqual(fixed, applyVerifiedEventFacts({ ...direct, url: calendarTicketUrl }));
    }
    assert.deepEqual(fixed, applyVerifiedEventFacts(fixed));
    assert.equal(fixed.url, ticketUrl);
    assert.equal(fixed.source, "Montalvo Arts Center");
    assert.deepEqual(fixed.occurrenceEvidence, {
      kind: "first-party-occurrence-page", sourceUrl: ticketUrl, date, time: "7:30 PM",
    });
    const liveEvidence = { ...fixed.occurrenceEvidence, checkedAt: "2026-12-04T13:33:17.961Z" };
    assert.equal(applyVerifiedEventFacts({ ...direct, occurrenceEvidence: liveEvidence }).occurrenceEvidence, liveEvidence);
    assert.equal(fixed.venue, "Carriage House Theatre");
    assert.equal(fixed.cost, "paid");
    assert.equal(fixed.category, "music");
    assert.doesNotMatch(fixed.blurb, /Superman|100 Years/);
    const differentTime = applyVerifiedEventFacts({ ...newsletter, time: "8:00 PM" });
    assert.equal(differentTime.time, "8:00 PM");
    assert.equal(differentTime.occurrenceEvidence, undefined);
    const anotherDate = { ...newsletter, date: "2027-12-10" };
    assert.deepEqual(applyVerifiedEventFacts(anotherDate), anotherDate);
  }
});

test("David Benoit's Montalvo concert uses the theatre and music category without changing the waitlist", () => {
  const date = "2026-12-11";
  const url = "https://my.montalvoarts.org/3112/3156";
  const sparse = {
    date, title: "David Benoit Christmas Tribute to Charlie Brown",
    url: "https://montalvoarts.org/experience/carriage-house-concerts/david-benoit/",
    venue: "Montalvo Arts Center", category: "arts", time: null,
  };
  const fixed = applyVerifiedEventFacts(sparse);
  assert.deepEqual(fixed, {
    ...sparse, url, venue: "Carriage House Theatre",
    address: "15400 Montalvo Rd, Saratoga, CA 95070", category: "music", time: "7:30 PM",
  });
  const boxOffice = {
    ...sparse, url, time: "7:30 PM", cost: null, registration: "full",
    attendanceNote: "Sold out. The organizer offers a waitlist.",
    occurrenceEvidence: { kind: "first-party-occurrence-page", sourceUrl: url, date },
  };
  assert.deepEqual(applyVerifiedEventFacts(boxOffice), {
    ...boxOffice, venue: fixed.venue, address: fixed.address, category: fixed.category,
  });
  const otherDate = { ...sparse, date: "2027-12-11" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("the Mt. Pleasant volunteer listing keeps signup uncertainty visible", () => {
  const event = {
    id: "sjpl-6ae233d229c3d60033331a04", date: "2026-11-25",
    description: "Drop in to work off library fines. To register, please call 408-808-3088.",
    blurb: "Drop in to help at Mt. Pleasant Library.",
    attendanceNote: "Volunteers under 15 must attend with a parent or guardian.",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(requiresAttendanceConfirmation(fixed), true);
  assert.match(fixed.attendanceNote, /parent or guardian.*Call 408-808-3088 to confirm signup/);
  assert.doesNotMatch(fixed.blurb, /drop in/i);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const clarified = { ...event, description: "Drop in to work off library fines. No registration required." };
  assert.deepEqual(applyVerifiedEventFacts(clarified), clarified);
});

test("the Guadalupe volunteer series drops stale PlayGarden access without changing attendance facts", () => {
  const roseTitle = "Volunteer in the Heritage Rose Garden!";
  const orchardTitle = "Volunteer in the Historic Orchard with UC Master Gardeners!";
  const shifts = [
    ["20f169faf651", "2026-11-21", roseTitle, "Rose Garden Shed", "8:30 AM",
      "Restrooms are available at the Rotary PlayGarden starting at 10AM. We highly recommend using the restrooms prior to volunteering."],
    ["fc11ad3b983b", "2026-11-28", roseTitle, "Rose Garden Shed", "8:30 AM",
      "Restrooms are available at the Rotary Play Garden starting at 10 AM. We highly recommend using the restrooms prior to volunteering."],
    ["40073c1e84f7", "2026-11-25", orchardTitle, "Historic Orchard", "9:30 AM",
      "Restrooms are available at the Rotary PlayGarden and will require staff assistance."],
  ];

  for (const [id, date, title, venue, time, staleCopy] of shifts) {
    const instructions = "Chaperones are required for those age 15 and younger.";
    const meeting = "Meet at the site shown on the registration form.";
    const event = {
      id, date, title, venue, time, endTime: "11:30 AM", registration: "required",
      source: "Guadalupe River Park Conservancy", url: "https://grpg.org/calendar/events/",
      description: [instructions, staleCopy, meeting].join(" "),
      attendanceNote: [staleCopy, meeting].join(" "),
    };
    const expected = { ...event, description: [instructions, meeting].join(" "), attendanceNote: meeting };
    assert.deepEqual(applyVerifiedEventFacts(event), expected);
    assert.deepEqual(applyVerifiedEventFacts(expected), expected);
    const beforeClosure = { ...event, date: "2026-10-31" };
    assert.deepEqual(applyVerifiedEventFacts(beforeClosure), beforeClosure);
    const otherSeries = { ...event, title: "Guadalupe Gardens Workday" };
    assert.deepEqual(applyVerifiedEventFacts(otherSeries), otherSeries);
    const futureShift = { ...event, date: "2026-12-02" };
    assert.deepEqual(applyVerifiedEventFacts(futureShift), { ...expected, date: futureShift.date });
  }
});

test("the Milpitas Qi Gong series keeps accessibility and current notices when 2025 exceptions are dropped", () => {
  const staleCopy = "Please note that there is no class on the following dates in 2025: August 29, September 12, November 28, and December 5.";
  const introduction = "Classes meet in the auditorium.";
  const accessibility = "For accessibility accommodations, use the form at sccld.org/accessibility.";
  const currentNotice = "There is no class on December 25, 2026.";
  for (const [sourceId, date] of [
    ["65baeaeff664ce330023eafa", "2026-12-04"],
    ["65baeaeff664ce330023eafb", "2026-12-11"],
    ["65baeaeff664ce330023eafc", "2026-12-18"],
    ["new-occurrence-id", "2027-01-08"],
  ]) {
    const event = {
      id: "sccl-" + sourceId, date, time: "1:00 PM", endTime: "3:00 PM",
      title: "Qi Gong Meditation & Exercise Class", venue: "Milpitas Library",
      source: "Santa Clara County Library", url: "https://sccl.bibliocommons.com/events/" + sourceId,
      description: [introduction, staleCopy, accessibility, currentNotice].join(" "),
    };
    const expected = { ...event, description: [introduction, accessibility, currentNotice].join(" ") };
    assert.deepEqual(applyVerifiedEventFacts(event), expected);
    assert.deepEqual(applyVerifiedEventFacts(expected), expected);
    const sourceTitle = { ...event, title: event.title + " at Milpitas Library" };
    assert.deepEqual(applyVerifiedEventFacts(sourceTitle), { ...expected, title: sourceTitle.title });
    const otherVenue = { ...event, venue: "Saratoga Library" };
    const otherProgram = { ...event, title: "Meditation for Beginners" };
    const oldOccurrence = { ...event, date: "2025-12-12" };
    for (const unchanged of [otherVenue, otherProgram, oldOccurrence]) {
      assert.deepEqual(applyVerifiedEventFacts(unchanged), unchanged);
    }
  }
});

test("Friday Family Game Zone drops the September room change from later occurrences", () => {
  const event = {
    id: "sjpl-6ae1403afee2d21deb263712",
    date: "2026-12-04",
    title: "Friday Family Game Zone",
    venue: "Biblioteca Latinoamericana Branch Library",
    source: "San Jose Public Library",
    url: "https://sjpl.bibliocommons.com/events/6ae1403afee2d21deb263712",
    description: "Most events will take place in the Community Room. The Friday, September 18 event will take place in the Teen Room. La mayoría de los eventos se llevarán a cabo en la Sala Comunitaria. El evento del viernes 18 de septiembre tendrá lugar en la Sala para Adolescentes.",
  };
  const expected = {
    ...event,
    description: "Most events will take place in the Community Room. La mayoría de los eventos se llevarán a cabo en la Sala Comunitaria.",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), expected);
  assert.deepEqual(applyVerifiedEventFacts(expected), expected);
  const september = { ...event, date: "2026-09-18" };
  assert.deepEqual(applyVerifiedEventFacts(september), september);
  const otherBranch = { ...event, venue: "West Valley Library" };
  assert.deepEqual(applyVerifiedEventFacts(otherBranch), otherBranch);
});

test("Natalia Jiménez uses the box-office showtime and retains the listing identity", () => {
  const event = {
    id: "sanjosetheaters-d4ced2bfe1529bde",
    date: "2027-02-14", time: "8:00 PM", endTime: null, venue: "San Jose Civic",
    title: "Natalia Jiménez — La Jiménez", source: "San Jose Theaters",
    url: "https://www.sanjose.org/theaters/events/natalia-jimenez-la-jimenez",
  };
  event.occurrenceEvidence = {
    kind: "first-party-occurrence-page", date: event.date, time: event.time, sourceUrl: event.url,
  };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(verified.time, "7:00 PM");
  assert.equal(verified.endTime, null);
  assert.equal(verified.id, event.id);
  assert.equal(verified.title, event.title);
  assert.equal(verified.url, event.url);
  assert.equal(verified.occurrenceEvidence.sourceUrl, event.url);
  assert.equal(verified.occurrenceEvidence.time, verified.time);
  assert.equal(verified.occurrenceEvidence.timeSourceUrl, "https://www.ticketmaster.com/event/1C006566BE13D9B4");
  const updated = applyVerifiedEventFacts({ ...event, id: "updated-source-id", time: "7:00 PM" });
  assert.deepEqual(updated, verified);
  const differentTime = { ...event, time: "4:00 PM" };
  assert.deepEqual(applyVerifiedEventFacts(differentTime), differentTime);
});

test("Samara Joy uses the presenter's showtime and booking link", () => {
  const event = {
    id: "sanjosetheaters-772d4cb1aae5f2fe",
    date: "2027-04-17", title: "An Evening with Samara Joy",
    time: "7:00 PM", venue: "California Theatre", source: "San Jose Theaters",
    url: "https://www.sanjose.org/theaters/events/evening-samara-joy-0",
  };
  event.occurrenceEvidence = {
    kind: "first-party-occurrence-page", date: event.date, time: event.time, sourceUrl: event.url,
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.deepEqual(fixed, {
    ...event,
    category: "music",
    cost: "paid",
    costNote: "$59–$98 including fees.",
    time: "7:30 PM",
    url: "https://sanjosejazz.org/events/an-evening-with-samara-joy/",
    occurrenceEvidence: {
      ...event.occurrenceEvidence,
      time: "7:30 PM",
      timeSourceUrl: "https://tickets.sanjosejazz.org/events/sanjosejazz/2541801",
    },
    attendanceNote: "Tickets are $59–$98 including fees. Lobby doors open at 6:30 PM.",
  });
  const retained = { ...fixed, attendanceNote: "Waitlist only. Tickets are $59–$98 including fees. Public sales open December 8 at noon Pacific. Lobby doors open at 6:30 PM." };
  assert.deepEqual(applyVerifiedEventFacts(retained), { ...fixed, attendanceNote: "Waitlist only. " + fixed.attendanceNote });
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const futureUpdate = { ...event, time: "8:00 PM" };
  const revised = applyVerifiedEventFacts(futureUpdate);
  assert.equal(revised.time, futureUpdate.time);
  assert.equal(revised.url, futureUpdate.url);
  const otherDate = { ...event, date: "2027-04-18" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Les Misérables uses its production rating without changing the showtimes", () => {
  const event = {
    title: "Les Misérables", date: "2027-05-09", time: "6:00 PM",
    venue: "Montgomery Theater", source: "San Jose Theaters",
    url: "https://www.sanjose.org/theaters/events/les-miserables",
    category: "family", kidFriendly: true, attendanceNote: "Tickets sold out.",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.deepEqual(corrected, {
    ...event,
    category: "arts",
    kidFriendly: false,
    attendanceNote: "Tickets sold out. Children's Musical Theater rates this production for ages 12 and up in its student matinee guide.",
  });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const otherRun = { ...event, date: "2028-05-09" };
  assert.deepEqual(applyVerifiedEventFacts(otherRun), otherRun);
});

test("Come From Away uses CMT's age guidance only for the Montgomery Theater run", () => {
  const event = {
    title: "Come from Away", date: "2026-12-13", time: "1:00 PM",
    venue: "Montgomery Theater", source: "San Jose Theaters",
    url: "https://www.sanjose.org/theaters/events/come-away",
    category: "family", kidFriendly: true,
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.deepEqual(corrected, {
    ...event,
    category: "arts",
    kidFriendly: false,
    attendanceNote: "Children's Musical Theater rates this production for ages 10 and up in its student matinee guide.",
  });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const otherProduction = {
    ...event, source: "South Bay Musical Theatre", venue: "Saratoga Civic Theater",
    url: "https://southbaymt.com/shows/ticket-sales/come-from-away/",
  };
  assert.deepEqual(applyVerifiedEventFacts(otherProduction), otherProduction);
  const otherRun = { ...event, date: "2026-12-14" };
  assert.deepEqual(applyVerifiedEventFacts(otherRun), otherRun);
});

test("Come From Away uses the Saratoga producer's own parental advisory", () => {
  const event = {
    title: "Come From Away", date: "2027-02-13", time: "2:30 PM",
    source: "South Bay Musical Theatre", venue: "Saratoga Civic Theater",
    url: "https://southbaymt.com/shows/ticket-sales/come-from-away/",
    category: "arts", kidFriendly: true, attendanceNote: "Tickets sold out.",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.deepEqual(corrected, {
    ...event,
    kidFriendly: false,
    attendanceNote: "Tickets sold out. South Bay Musical Theatre advises parental discretion for younger children. The show deals with the September 11 attacks and includes occasional strong language.",
  });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const otherRun = { ...event, date: "2028-02-13" };
  assert.equal(applyVerifiedEventFacts(otherRun), otherRun);
});

test("the dated Neighborhood Hands cleanup keeps the organizer's program times", () => {
  const event = {
    id: "94b3de5fed7c", date: "2026-11-28",
    title: "Neighborhood Hands Bi-monthly Cleanup",
    time: "7:45 AM", endTime: "10:30 AM", venue: "Guadalupe Gardens",
    source: "Guadalupe River Park Conservancy", url: "https://grpg.org/calendar/events/",
    description: "Cleanup until approximately 9:15 a.m. and a resource fair until 10:30 a.m.",
  };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(verified.time, event.time);
  assert.equal(verified.endTime, "10:15 AM");
  assert.equal(verified.id, event.id);
  assert.equal(verified.url, event.url);
  assert.match(verified.description, /Weather permitting, volunteers clean the park until about 9:10 a\.m\./);
  assert.match(verified.description, /resource fair ends around 10:15 a\.m\./);
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  const otherDay = { ...event, date: "2026-12-12" };
  assert.deepEqual(applyVerifiedEventFacts(otherDay), otherDay);
});

test("West Valley art series preserves walk-ins after its online cutoff", () => {
  const event = {
    date: "2026-11-25", registration: "closed", registrationClosesBy: "2026-11-23T18:00:00.000Z",
    url: "https://sjpl.bibliocommons.com/v2/events/6abc19e7035faf0033d92bf1",
    description: "Registration recommended. Registered participants have priority, followed by walk-ins.",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(fixed.registration, "none");
  assert.equal(fixed.registrationClosesBy, null);
  assert.match(fixed.attendanceNote, /walk-ins if space remains/);
  assert.equal(applyVerifiedEventFacts({ ...event, registrationClosesBy: null }).registration, "closed");
  assert.equal(applyVerifiedEventFacts({ ...event, date: "2026-11-26" }).registration, "closed");
});

test("Edenvale STEM sessions keep the day's activity and mandatory sign-in", () => {
  const sessions = [
    ["2026-11-23", "6ac02726e06996003a80e844", "Buzz Off"],
    ["2026-11-24", "6ac02726e06996003a80e845", "hovercrafts"],
    ["2026-11-25", "6ac02726e06996003a80e846", "stop-motion animation"],
  ];
  for (const [date, id, activity] of sessions) {
    const event = {
      date,
      url: `https://sjpl.bibliocommons.com/v2/events/${id}`,
      blurb: "Drop in for Buzz Off, hovercrafts, and stop-motion animation.",
    };
    const fixed = applyVerifiedEventFacts(event);
    assert.deepEqual(sessions.map(([, , name]) => fixed.blurb.includes(name)),
      sessions.map(([, , name]) => name === activity));
    assert.match(fixed.attendanceNote, /Space is limited\. Everyone must sign in at the information desk starting 30 minutes before/);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    assert.equal(applyVerifiedEventFacts({ ...event, date: "2026-11-26" }).blurb, event.blurb);
  }
});

test("the Cupertino library listing preserves in-person signup", () => {
  const reading = applyVerifiedEventFacts({
    date: "2026-12-14", registration: "required",
    url: "https://sccl.bibliocommons.com/v2/events/693b7d1394297d36009f8651",
  });
  assert.equal(reading.registration, "required");
  assert.match(reading.attendanceNote, /in person at the Children's Reference Desk/);
  assert.match(reading.attendanceNote, /408-446-1677 ext\. 3320/);
});

test("the Montalvo newsletter alias retains Charo's ticketed occurrence and official title", () => {
  const event = {
    date: "2026-12-05", title: "Christmas with Charo", cost: null,
    url: "https://my.montalvoarts.org/3111/3155?promo=",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(fixed.title, "Charo: Have Yourself a Cuchi Little Christmas");
  assert.equal(fixed.url, "https://my.montalvoarts.org/3111/3155");
  assert.equal(fixed.time, "7:30 PM");
  assert.equal(fixed.cost, "paid");
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  assert.equal(applyVerifiedEventFacts({ ...event, date: "2026-12-06" }).cost, null);
});

test("Los Altos book club pickup instructions survive the event blurb and a full registration window", () => {
  const event = {
    date: "2026-11-24", registration: "full",
    url: "https://sccl.bibliocommons.com/v2/events/6adfe9fa9d27a00045538d73",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.match(fixed.blurb, /grades 6–8 discuss Stargirl/);
  assert.match(fixed.attendanceNote, /Los Altos or Woodland Library/);
  assert.equal(fixed.registration, "full");
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
});

test("visiting hours stay with an ongoing university exhibition as its date rolls", () => {
  const branner = {
    url: "https://events.stanford.edu/event/branner-library-book-map-exhibit-water",
    date: "2026-11-21", ongoing: true,
    attendanceNote: "Visitors must present a valid, physical government-issued photo ID.",
  };
  const first = applyVerifiedEventFacts(branner);
  assert.match(first.attendanceNote, /government-issued photo ID/);
  assert.match(first.attendanceNote, /Monday through Friday/);
  assert.deepEqual(applyVerifiedEventFacts(first), first);
  assert.match(applyVerifiedEventFacts({ ...branner, date: "2026-11-22" }).attendanceNote, /Monday through Friday/);
  assert.equal(applyVerifiedEventFacts({ ...branner, ongoing: false }).attendanceNote, branner.attendanceNote);
  assert.equal(applyVerifiedEventFacts({ ...branner, date: "2026-12-19" }).attendanceNote, branner.attendanceNote);
});

test("the Beethoven Center's December 3 concert uses the verified program and admission", () => {
  const concert = {
    url: "https://events.sjsu.edu/event/noontime-concerts-at-the-beethoven-center-series-december-3",
    date: "2026-12-03", cost: null,
    description: "Performers: Elizabeth Dorman (fortepiano) and Dorian Bandy (violin) Program: Mozart: Violin Sonata in C major, K.",
  };
  const reviewed = applyVerifiedEventFacts(concert);
  assert.equal(reviewed.cost, "free");
  assert.match(reviewed.description, /two Mozart sonatas and Beethoven's variations/);
  assert.match(reviewed.description, /coffee reception and open house/);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  assert.equal(applyVerifiedEventFacts({ ...concert, cost: "paid" }).cost, "paid");
  const differentDate = { ...concert, date: "2026-12-04" };
  assert.equal(applyVerifiedEventFacts(differentDate), differentDate);
});

test("December 12 SJSU listings retain the verified venue and admission details", () => {
  const game = {
    source: "SJSU Events", city: "san-jose", date: "2026-12-12", time: "12:00 PM",
    url: "https://events.sjsu.edu/event/womens-basketball-san-jose-state-vs-southern-utah",
    venue: null, address: "", cost: null,
  };
  const correctedGame = applyVerifiedEventFacts(game);
  assert.equal(correctedGame.venue, "Provident Credit Union Event Center");
  assert.match(correctedGame.address, /^290 S\. 7th St/);
  assert.equal(correctedGame.cost, "paid");
  assert.deepEqual(applyVerifiedEventFacts({ ...game, time: "6:00 PM" }), { ...game, time: "6:00 PM" });
  const listedVenue = applyVerifiedEventFacts({ ...game, venue: "Another Arena", address: "Venue address", cost: "free" });
  assert.equal(listedVenue.venue, "Another Arena");
  assert.equal(listedVenue.cost, "free");

  const birthday = {
    date: "2026-12-12", time: "1:00 PM",
    url: "https://events.sjsu.edu/event/beethoven-birthday-bash-1456",
  };
  const correctedBirthday = applyVerifiedEventFacts(birthday);
  assert.equal(correctedBirthday.cost, "free");
  assert.equal(correctedBirthday.time, "1:00 PM");
  assert.match(correctedBirthday.attendanceNote, /2 PM performance.*first-come, first-served/);

  const choir = {
    date: "2026-12-12", registration: "full",
    url: "https://events.sjsu.edu/event/home-for-the-holidays-concert",
  };
  const correctedChoir = applyVerifiedEventFacts(choir);
  assert.equal(correctedChoir.cost, "paid");
  assert.match(correctedChoir.costNote, /\$21 general admission.*\$33 premium.*\$10 students/);
  assert.equal(correctedChoir.attendanceNote, correctedChoir.costNote);
  assert.equal(correctedChoir.registration, "full");
  assert.deepEqual(applyVerifiedEventFacts(correctedChoir), correctedChoir);
});

test("Jurassic Quest follows the organizer's family format and daily hours", () => {
  const event = {
    source: "Ticketmaster",
    venue: "Santa Clara County Fairgrounds",
    url: "https://www.universe.com/events/jurassic-quest-san-jose-ca-santa-clara-county-fairgrounds-tickets-XGBKF2?ref=ticketmaster",
    category: "community",
  };
  for (const [date, endTime] of [["2027-01-22", "6:00 PM"], ["2027-01-23", "8:00 PM"], ["2027-01-24", "5:00 PM"]]) {
    const corrected = applyVerifiedEventFacts({ ...event, date });
    assert.equal(corrected.category, "family");
    assert.equal(corrected.kidFriendly, true);
    assert.equal(corrected.endTime, endTime);
    assert.equal(Boolean(corrected.attendanceNote), date === "2027-01-23");
    assert.equal(corrected.blurb, corrected.description);
    assert.match(corrected.blurb, /Choose an entry time when buying tickets\.$/);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
  const otherDate = { ...event, date: "2027-01-25" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("The Ritz showtime conflict stays visible and out of recommendations", () => {
  const event = { id: "tm-rZ7HnEZ1AfGJZ0", date: "2026-11-20", time: "9:00 PM", attendanceNote: "Ages 18+." };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(fixed.time, "8:00 PM");
  assert(requiresAttendanceConfirmation(fixed));
  assert.match(fixed.attendanceNote, /^Ages 18\+\. TicketWeb.*8 PM.*Ticketmaster.*9 PM/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const previous = { ...event, time: "8:00 PM", attendanceNote: "Ages 18+. Ticketmaster lists 8 PM. Check the organizer's ticket link for current entry rules and schedule." };
  assert.deepEqual(applyVerifiedEventFacts(previous), fixed);
  const agreeingSource = { ...event, time: "8:00 PM" };
  assert.deepEqual(applyVerifiedEventFacts(agreeingSource), agreeingSource);
});

test("House of Heavy describes the organizer's DJ format with no unverified price", () => {
  const event = { id: "tm-rZ7HnEZ1Afu84f", date: "2026-12-05", cost: "paid", costNote: "From $263", blurb: "Catch heavy music acts." };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(fixed.cost, "paid");
  assert.equal(fixed.costNote, null);
  assert.match(fixed.description, /^DJs play .*18 and up with valid ID/);
  assert.match(fixed.blurb, /DJ night/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
});

test("dated library events follow the organizer's program type and audience", () => {
  const game = {
    date: "2026-11-22",
    url: "https://sjpl.bibliocommons.com/events/6aa4453c65abe8002a78720c",
    title: "Game On at the Library",
    venue: "Joyce Ellington Library",
    source: "San Jose Public Library",
    category: "education",
    description: "Play board games at the Joyce Ellington Branch every Sunday at 1:00 p.m.",
  };
  const storytime = {
    date: "2026-12-09",
    url: "https://sccl.bibliocommons.com/v2/events/6afe848404009d003389998f",
    source: "Santa Clara County Library",
    audienceAge: "all",
    sourceAudiences: ["Kids: Family Events", "Kids: Preschoolers"],
    description: "For children ages 0-5. Seating is limited.",
  };
  const craftFair = {
    date: "2026-11-21",
    url: "https://sjpl.bibliocommons.com/v2/events/6ab6f84dda318a10e636d249",
    category: "arts",
  };
  const nextGame = { ...game, date: "2026-11-29", url: "https://sjpl.bibliocommons.com/v2/events/6aa4453c65abe8002a78720d" };
  for (const event of [game, nextGame]) {
    assert.deepEqual(applyVerifiedEventFacts(event), { ...event, category: "family" });
  }
  const december = { ...game, title: "Game on at the Library", date: "2026-12-13",
    url: "https://sjpl.bibliocommons.com/events/6aa4453c65abe8002a78720f" };
  assert.deepEqual(applyVerifiedEventFacts(december), { ...december, category: "family" });
  const otherBranch = { ...nextGame, venue: "Hillview Library" };
  assert.deepEqual(applyVerifiedEventFacts(otherBranch), otherBranch);
  const cafe = {
    date: "2026-11-29", url: "https://sjpl.bibliocommons.com/events/6ad13dbcfee2d21deb239013",
    category: "education",
  };
  assert.deepEqual(applyVerifiedEventFacts(cafe), { ...cafe, category: "community" });
  assert.deepEqual(applyVerifiedEventFacts(storytime), { ...storytime, audienceAge: "kids" });
  assert.deepEqual(applyVerifiedEventFacts(craftFair), { ...craftFair, category: "market" });
  const newProgram = { ...game, description: "Learn to design your own video game." };
  assert.deepEqual(applyVerifiedEventFacts(newProgram), newProgram);
  const newAudience = { ...storytime, description: "Open to all ages." };
  assert.deepEqual(applyVerifiedEventFacts(newAudience), newAudience);
});

test("the Chorale and museum ticket corrections keep dates and current availability", () => {
  const concert = {
    date: "2026-12-13", time: "4:00 PM",
    url: "https://events.scu.edu/center-for-spirituality-and-faith/event/517221-santa-clara-chorale-concert",
  };
  const fixed = applyVerifiedEventFacts(concert);
  assert.deepEqual(fixed, {
    ...concert, url: "https://www.scc.org/december-peace-on-earth.html",
    cost: "paid", costNote: "Adult tickets from $30", registration: "required",
  });
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  assert.equal(applyVerifiedEventFacts({ ...concert, registration: "full" }).registration, "full");
  const unrelatedDate = { ...concert, date: "2026-12-14" };
  assert.deepEqual(applyVerifiedEventFacts(unrelatedDate), unrelatedDate);

  const tasting = { date: "2026-12-05", url: "https://www.jamsj.org/upcoming-events/kampai2026" };
  const ticketedTasting = applyVerifiedEventFacts(tasting);
  assert.equal(ticketedTasting.cost, "paid");
  assert.equal(ticketedTasting.costNote, "$115 general; $100 for JAMsj or Yu-Ai Kai members");
  assert.equal(ticketedTasting.registration, "required");
  assert.equal(applyVerifiedEventFacts({ ...tasting, registration: "closed" }).registration, "closed");
});

test("the December 12 Peninsula Women's Chorus concert keeps the published finish and box office", () => {
  const concert = {
    date: "2026-12-12",
    time: "1:00 PM",
    url: "https://events.scu.edu/center-for-spirituality-and-faith/event/517224-peninsula-womens-chorus-concert",
    cost: "",
  };
  const fixed = {
    ...concert,
    url: "https://pwchorus.ticketspice.com/pwc-2026-2027-season",
    endTime: "3:00 PM",
    cost: "paid",
    costNote: "$39 general, $59 premium, $10 young audience",
    registration: "required",
    attendanceNote: "The pre-concert talk starts 30 minutes before the performance.",
  };
  assert.deepEqual(applyVerifiedEventFacts(concert), fixed);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const retained = { ...fixed, attendanceNote: "Doors open early. Single-concert ticket sales open November 23." };
  assert.equal(applyVerifiedEventFacts(retained).attendanceNote, "Doors open early. " + fixed.attendanceNote);
  assert.equal(applyVerifiedEventFacts({ ...concert, registration: "full" }).registration, "full");
  const otherPerformance = { ...concert, date: "2026-12-11", url: fixed.url };
  assert.deepEqual(applyVerifiedEventFacts(otherPerformance), otherPerformance);
});

test("conflicting SJPL signup instructions are disclosed without a reservation badge", () => {
  const source = "https://sjpl.bibliocommons.com";
  for (const [date, path, description, venue] of [
    ["2026-11-22", "events/6a3f10cc4407827f8aa7ada2", "Free. Registration requested, but not required.", "Alum Rock Library"],
    ["2026-11-22", "v2/events/6a88a8afb2047800299484a3", "Free. Registration requested, but not required.", "Alum Rock Library"],
    ["2026-11-22", "events/6ac6a0e7fee2d21deb21c21a", "Free. Registration recommended but not required.", "Bascom Library"],
    ["2026-12-13", "v2/events/6ac6a10829c3d600332e5407", "Free. Registration recommended but not required.", "Bascom Library"],
    ["2026-12-13", "events/6a3f10cc4407827f8aa7ada5", "Free. Registration requested, but not required.", "Alum Rock Library"],
    ["2026-12-13", "v2/events/6a88a8afb2047800299484a6", "Free. Registration requested, but not required.", "Alum Rock Library"],
  ]) {
    const event = { date, url: `${source}/${path}`, description,
      registration: "required", registrationClosesBy: `${date}T22:00:00.000Z` };
    const fixed = applyVerifiedEventFacts(event);
    assert.equal(requiresAdvanceRegistration(fixed), false);
    assert.equal(requiresAttendanceConfirmation(fixed), true);
    assert.equal(fixed.registrationClosesBy, null);
    assert.equal(fixed.description, "Free.");
    assert.match(fixed.attendanceNote, /signup panel says registration is required.*description says it is optional/);
    assert(fixed.attendanceNote.includes(venue));
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    for (const changed of [
      { ...event, date: "2026-12-20" },
      { ...event, registration: "closed" },
      { ...event, description: "Registration required." },
    ]) assert.deepEqual(applyVerifiedEventFacts(changed), changed);
  }
});

test("the December 13 flashlight workshop keeps the walk-in terms when advance registration is full", () => {
  const event = {
    date: "2026-12-13",
    url: "https://sjpl.bibliocommons.com/v2/events/6b0cc404d1d542002cca2b68",
    registration: "full",
    description: "Registration required: if you register, please arrive on time. Registrants who are more than 15 minutes late may lose their registered spot to a walk-in participant.",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(fixed.registration, "full");
  assert.equal(fixed.attendanceNote, "Walk-ins may take spots released by registrants who are more than 15 minutes late.");
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const updated = { ...event, description: "Registration is required." };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
});

test("the December 13 Cambrian 3D printing workshop describes the demonstration and giveaway", () => {
  const event = {
    date: "2026-12-13",
    url: "https://sjpl.bibliocommons.com/events/6a060f20748daf857d58a480",
    registration: "full",
    blurb: "Design a piece in Tinkercad and watch a live demonstration of a 3D printer bringing it to life.",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.deepEqual(fixed, {
    ...event,
    blurb: "Learn the basics of Tinkercad and watch a 3D printer demonstration. Participants may receive a 3D-printed giveaway.",
  });
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
});

test("Alviso's November 24 reading keeps the library's story-language wording on refresh", async () => {
  const event = {
    date: "2026-11-24",
    title: "Reading to Children",
    venue: "Alviso Library",
    url: "https://sjpl.bibliocommons.com/events/6ab40cd2da318a10e6363672",
    description: "Our wonderful volunteer, Ning, will read stories in Mandarin or English to children and their families.",
    blurb: "Listen to volunteer Ning read stories in Mandarin and English to children and families.",
  };
  const refreshed = [
    { ...event },
    { ...event, url: event.url.replace("/events/", "/v2/events/"), blurb: undefined },
  ];
  await resolveEventBlurbs(refreshed, { enabled: false });
  for (const item of refreshed) {
    assert.deepEqual(item, { ...event, url: item.url, blurb: event.blurb.replace("and English", "or English") });
  }
  for (const changed of [
    { ...event, date: "2026-12-01" },
    { ...event, url: "https://sjpl.bibliocommons.com/events/other-event" },
    { ...event, description: "Volunteer Ning will read stories in Mandarin and English." },
  ]) assert.deepEqual(applyVerifiedEventFacts(changed), changed);
});

test("Tully's ESL 502 listing gives the verified placement step and removes the conflicting branch directions", () => {
  const help = "We will assist you with the application and registration processes in person at the Educational Park Branch Library.";
  const steps = "Complete and pass the Self-Guided Computer Assessment. This is not a test—it's simply an assessment to help us place you in the most appropriate ESL class based on your current English level.";
  for (const [path, intro] of [["events", "To Enroll, You Must:"], ["v2/events", "To enroll,"]]) {
    const event = {
      date: "2026-11-24", venue: "Tully Library", registration: "full",
      url: `https://sjpl.bibliocommons.com/${path}/6a46be4a48c98c3600a3fbb3`,
      description: `${intro} ${steps} Submit the registration form. ${help} Space is limited.`,
      attendanceNote: `${help} Space is limited.`,
    };
    const fixed = applyVerifiedEventFacts(event);
    assert.equal(fixed.description, "Complete Guided Self-Placement before enrolling so the college can help you choose the right ESL level. Submit the registration form. Space is limited.");
    assert.equal(fixed.attendanceNote, "Space is limited.");
    assert.equal(fixed.venue, "Tully Library");
    assert.equal(fixed.registration, "full");
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const other = { ...event, url: event.url.replace(/6a46be4a48c98c3600a3fbb3$/, "different-section") };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("Edenvale's full ESL 501 session keeps its dated hours without obsolete enrollment directions", () => {
  const event = {
    date: "2026-11-24",
    url: "https://sjpl.bibliocommons.com/events/6a07b602c6a1dc3d00d40851",
    registration: "full",
    attendanceNote: "Space is limited.",
    time: "10:30 AM",
    endTime: "12:30 PM",
  };
  const raw = "Course Information: Starts: August 25, 2026; Ends: December 10, 2026; Meeting Days: Tuesday, Wednesday, and Thursday; Time: 10:30 AM - 12:30 PM; Instructor: Michelle N. Henninger. Before the classes start, you must complete a Guided Self-Placement (GSP). This is not a test—it's simply an assessment to help us place you in the most appropriate ESL class based on your current English level. We will assist you with the application and registration process in person at the Edenvale Branch Library. Space is limited.";
  const edited = "The course runs from August 25, 2026, through December 10, 2026. Classes meet Tuesday, Wednesday, and Thursday from 10:30 AM to 12:30 PM. The instructor is Michelle N. Henninger. Complete the Guided Self-Placement assessment before classes start. It helps the college place you in a class for your English level. Get help applying and registering in person at Edenvale Branch Library. Space is limited.";
  for (const [path, copy] of [["/events/", raw], ["/v2/events/", edited]]) {
    const row = {
      ...event,
      url: event.url.replace("/events/", path),
      description: `Free noncredit class. ${copy.replace(/ (We will assist you|Get help applying)/, " The class meets in the Community Room. $1")}`,
    };
    const fixed = applyVerifiedEventFacts(row);
    assert.deepEqual(fixed, {
      ...row,
      attendanceNote: undefined,
      description: "Free noncredit class. The instructor is Michelle N. Henninger. The class meets in the Community Room.",
    });
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const next = {
      ...row,
      date: "2026-11-25",
      url: row.url.replace(/6a07b602c6a1dc3d00d40851$/, "6a07b602c6a1dc3d00d40852"),
    };
    assert.deepEqual(applyVerifiedEventFacts(next), { ...fixed, date: next.date, url: next.url });
    for (const changed of [
      { ...row, registration: "required" },
      { ...row, date: "2026-11-25" },
      { ...row, url: row.url.replace(/6a07b602c6a1dc3d00d40851$/, "other-section") },
    ]) assert.deepEqual(applyVerifiedEventFacts(changed), changed);
  }
});

test("the full Educational Park class keeps its bilingual overview and session hours", () => {
  const row = {
    date: "2026-11-24",
    url: "https://sjpl.bibliocommons.com/events/69f1138fdefec6489cc0d968",
    time: "5:15 PM",
    endTime: "6:45 PM",
    registration: "full",
    description: "Submit the registration form. Completar el formulario de inscripción.",
    attendanceNote: "Space is limited.",
  };
  const fixed = applyVerifiedEventFacts(row);
  assert.match(fixed.description, /noncredit listening and speaking class.*Curso gratuito/);
  assert.doesNotMatch(fixed.description, /registration form|formulario de inscripción/);
  assert.equal(fixed.attendanceNote, undefined);
  assert.equal(fixed.time, row.time);
  assert.equal(fixed.endTime, row.endTime);
  assert.equal(fixed.registration, row.registration);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const other of [{ ...row, date: "2026-11-25" }, { ...row, registration: "required" }]) {
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("Thanksgiving corrections keep exact occurrences and later registration notices", () => {
  const row = {
    source: "City Newsletter",
    city: "san-jose",
    date: "2026-11-26",
    title: "Thanksgiving Feast Gathering with Our Lady of Refuge",
    address: "2165 Lucretia Avenue, San Jose",
    url: "",
    time: "11:30 AM",
    endTime: "2:00 PM",
  };
  const fixed = applyVerifiedEventFacts(row);
  assert.equal(fixed.url, "https://www.eventbrite.com/e/thanksgiving-feast-gathering-tickets-2004205079344");
  assert.equal(fixed.venue, "Our Lady of Refuge");
  assert.equal(fixed.registration, "full");
  assert.match(fixed.attendanceNote, /sold out on November 23/);
  assert.doesNotMatch(fixed.blurb, /register/i);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const previousListing = {
    ...fixed,
    registration: "required",
    attendanceNote: "Seating is limited to registered guests and available on a first-come, first-served basis.",
    blurb: "Register for a Thanksgiving meal at Our Lady of Refuge in San Jose.",
  };
  assert.deepEqual(applyVerifiedEventFacts(previousListing), fixed);
  const closed = applyVerifiedEventFacts({ ...row, registration: "closed", attendanceNote: "Registration closed." });
  assert.equal(closed.registration, "closed");
  assert.match(closed.attendanceNote, /^Registration closed\./);
  for (const other of [
    { ...row, date: "2027-11-25" },
    { ...row, address: "2200 Lucretia Avenue, San Jose" },
    { ...row, url: "https://example.com/a-new-organizer-notice" },
  ]) assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("Cars and Croissants uses Santana Row's explicit spectator admission and drops its ranking claim", () => {
  const event = {
    date: "2026-12-13",
    url: "https://santanarow.com/event/cars-croissants-on-the-row/",
    time: "9:00 AM",
    endTime: "12:00 PM",
    cost: null,
    description: "Experience one of the world’s premier exotic car gatherings, featuring an impressive display of supercars, luxury vehicles, and exotic marques from renowned manufacturers. This event is FREE to attend. Reserve a display space to show your car.",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.deepEqual(fixed, {
    ...event,
    cost: "free",
    description: "The show features supercars, luxury vehicles, and exotic marques. This event is FREE to attend. Reserve a display space to show your car.",
  });
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const differentDate = { ...event, date: "2026-12-20" };
  assert.deepEqual(applyVerifiedEventFacts(differentDate), differentDate);
  assert.equal(applyVerifiedEventFacts({ ...event, description: "Reserve a display space to show your car." }).cost, null);
  assert.equal(applyVerifiedEventFacts({ ...event, cost: "paid", costNote: "$5 spectator admission" }).cost, "paid");
});

test("Milpitas winter book sale distinguishes preview admission and Bargain Day prices", () => {
  const source = "https://sccl.bibliocommons.com";
  const preview = { date: "2026-12-03", cost: "free", category: "education",
    url: `${source}/events/6aece6bc30b4d5b2f42beee1` };
  const fixed = applyVerifiedEventFacts(preview);
  assert.equal(fixed.cost, "low");
  assert.equal(fixed.category, "market");
  assert.match(fixed.attendanceNote, /Members-only preview.*\$5 individually or \$10 per family.*rear/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const publicSale = { ...preview, date: "2026-12-04", url: `${source}/v2/events/6aece6bc30b4d5b2f42beee2` };
  assert.deepEqual(applyVerifiedEventFacts(publicSale), { ...publicSale, category: "market" });

  const sunday = {
    ...publicSale,
    date: "2026-12-06",
    url: source + "/events/6aece6bc30b4d5b2f42beee4",
    description: "Books: $1.50 per inch. Bargain Day Sales: $5 per paper grocery bag.",
    blurb: "Browse books priced by the inch.",
  };
  const bargainDay = applyVerifiedEventFacts(sunday);
  assert.match(bargainDay.description, /Bargain Day.*bag with books and media for \$5/);
  assert.match(bargainDay.blurb, /paper grocery bag with books and media for \$5/);
  assert.equal(bargainDay.cost, "free");
  assert.equal(bargainDay.url, sunday.url);
  assert.deepEqual(applyVerifiedEventFacts(bargainDay), bargainDay);

  const saturday = { ...sunday, date: "2026-12-05", url: source + "/events/6aece6bc30b4d5b2f42beee3" };
  assert.deepEqual(applyVerifiedEventFacts(saturday), { ...saturday, category: "market" });
});

test("Cupertino's Big Bunny calendar distinguishes the race start from same-day registration", () => {
  const event = {
    date: "2027-03-06",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Big-Bunny-5K/Big-Bunny-5K-Event",
    audienceAge: "kids",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(fixed.audienceAge, "all");
  assert.equal(fixed.cost, "paid");
  assert.match(fixed.attendanceNote, /5K starts at 8:30 AM on Torre Avenue in front of Cupertino City Hall/);
  assert.match(fixed.attendanceNote, /kids' run starts at 9:30 AM on Library Field for ages 7 and under/);
  assert.match(fixed.attendanceNote, /Same-day registration is available from 7 to 8:15 AM at Cupertino Community Hall if spots remain/);
  assert(!requiresAdvanceRegistration(fixed));
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const saved = { ...fixed, attendanceNote: "The 5K starts at 8:30 AM by Community Hall." };
  assert.deepEqual(applyVerifiedEventFacts(saved), fixed);
});

test("Cupertino's Hop 'n' Hunt calendar retains the published venue and admission", () => {
  const event = {
    date: "2027-03-27",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Hop-n-Hunt/Hop-n-Hunt",
    venue: null,
    address: "",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(fixed.venue, "Quinlan Community Center");
  assert.match(fixed.address, /^10185 North Stelling Road/);
  assert.equal(fixed.cost, "paid");
  assert.match(fixed.costNote, /\$10 for ages 13\+.*\$20 for ages 2–12/);
  assert.match(fixed.attendanceNote, /February 9.*children under 2/);
  assert(requiresAdvanceRegistration(fixed));
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "full" }).registration, "full");
  const anotherDate = { ...event, date: "2028-03-27" };
  assert.deepEqual(applyVerifiedEventFacts(anotherDate), anotherDate);
});

test("Hack Cupertino preserves the youth eligibility and discloses the conflicting start", () => {
  const event = {
    date: "2027-04-10",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Hack-Cupertino/Hack-Cupertino",
    time: "6:30 PM",
    endTime: null,
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.equal(fixed.audienceAge, "kids");
  assert.equal(fixed.endTime, null);
  assert.match(fixed.description, /ages 13–18.*18 must be in high school/);
  assert.match(fixed.attendanceNote, /6 PM opening.*6:30 PM start.*10:30 AM Sunday finish/);
  assert(requiresAttendanceConfirmation(fixed));
  assert(!requiresAttendanceConfirmation(applyVerifiedEventFacts({ ...event, time: "6:00 PM" })));
});

test("the November 21 library corrections preserve actual booking limits", () => {
  const day = { date: "2026-11-21", source: "San Jose Public Library" };
  const url = id => `https://sjpl.bibliocommons.com/events/${id}`;
  const tech = {
    ...day, url: url("6920f111c313c23700e355aa"), registration: "required",
    description: "Appointments are highly encouraged, though drop-ins can be taken if times are available.",
  };
  assert(!requiresAdvanceRegistration(applyVerifiedEventFacts(tech)));
  assert.equal(applyVerifiedEventFacts({ ...tech, registration: "full" }).registration, "full");
  assert.equal(applyVerifiedEventFacts({ ...tech, description: "All appointments must be booked in advance." }).registration, "required");

  const cozy = applyVerifiedEventFacts({
    ...day, url: url("6a7a247486ec588db26fbf06"), registration: "required",
    description: "Join this volunteer drop-in event.", blurb: "Drop in to make toys.",
  });
  assert(requiresAdvanceRegistration(cozy));
  assert.doesNotMatch(cozy.description + cozy.blurb, /drop[ -]in/i);
  assert.match(cozy.attendanceNote, /under 15.*parent or guardian/);

  const english = applyVerifiedEventFacts({
    ...day, url: url("6946ebdd2c65973d00139ebb"), registration: "full",
    description: "Free. No registration required. Gratis. No es necesario registrarse.",
  });
  assert.equal(english.registration, "full");
  assert.equal(english.description, "Free. Gratis.");
  assert.match(english.attendanceNote, /Confirm availability/);
  assert.deepEqual(applyVerifiedEventFacts(english), english);
});

test("confirmed optional library signups preserve new booking limits and unrelated occurrences", () => {
  const rows = [
    ["2026-11-21", "6a3f10c0f56bd86e00b95e6d", "Registration requested but not required."],
    ["2026-11-21", "6ad91a2e29c3d60033318752", "Registration is recommended. Drop-ins are also welcome."],
    ["2026-12-01", "6a83713669166f088b92df7d", "Registration is recommended but not required."],
    ["2026-12-03", "6a83721e4cb69d003e216ef5", "Registration encouraged but not required."],
    ["2026-11-19", "6a83721e4cb69d003e216ef4", "Registration encouraged but not required."],
  ];
  for (const [date, id, description] of rows) {
    const event = { date, url: `https://sjpl.bibliocommons.com/events/${id}`, description,
      registration: "required", registrationClosesBy: `${date}T18:00:00Z` };
    const fixed = applyVerifiedEventFacts(event);
    assert(!requiresAdvanceRegistration(fixed));
    assert.match(fixed.attendanceNote, /welcome/);
    assert.equal(fixed.registrationClosesBy, null);
    assert.equal(applyVerifiedEventFacts({ ...event, registration: "full" }).registration, "full");
    assert.equal(applyVerifiedEventFacts({ ...event, registration: "closed" }).registration, "closed");
    assert.equal(applyVerifiedEventFacts({ ...event, date: "2026-11-20" }).registration, "required");
    assert.equal(applyVerifiedEventFacts({ ...event, description: description + " All guests must register." }).registration, "required");
  }
});

test("Palo Alto Art Center workshops keep the organizer's prices and public booking links", () => {
  for (const [title, costNote, search] of [
    ["Two-Day Clay Gingerbread House Workshop", "$120", "Family Workshop: Mini Clay Gingerbread Houses"],
    ["Two-Day Family Jewelry Making Workshop", "$90", "50453"],
  ]) {
    const event = { title, date: "2026-12-05", city: "palo-alto", venue: "Palo Alto Art Center",
      source: "City Newsletter", url: "", cost: null };
    const fixed = applyVerifiedEventFacts(event);
    const link = new URL(fixed.url);
    assert.equal(link.hostname, "ca-paloalto.civicrec.com");
    assert.equal(decodeURIComponent(atob(link.searchParams.get("filter"))), "search=" + search);
    assert.equal(fixed.cost, "paid");
    assert.equal(fixed.costNote, costNote);
    assert.equal(fixed.registration, "required");
    assert.match(fixed.attendanceNote, /every participant.*at least one adult/);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    assert.equal(applyVerifiedEventFacts({ ...event, registration: "full" }).registration, "full");
    const differentDate = { ...event, date: "2026-12-06" };
    assert.deepEqual(applyVerifiedEventFacts(differentDate), differentDate);
  }
});

const lost = { id: "tm-Z7r9jZ1A7x78x", date: "2026-09-05", title: "Lost 80s Live", venue: "Mountain Winery", description: "", blurb: "Sing along to a lineup of 80s cover bands." };
const duelo = { id: "sanjosetheaters-eb92ddeb3f824327", date: "2026-09-05", title: "Grupo Duelo – Gravedad Tour 2026", venue: "San Jose Civic" };

test("the dated Downtown Throwdown listing preserves admission terms on refresh", () => {
  const event = {
    date: "2026-11-18", source: "City Newsletter", venue: "Three Sisters Whiskey Bar",
    url: "https://www.eventbrite.com/e/downtown-throwdown-san-pedro-squares-best-bartending-competition-tickets-2003843757621?aff=ebdssbdestsearch",
    description: "Six San Pedro Square bars compete in a friendly cocktail contest. Tickets are available.",
    blurb: "Taste cocktails from six San Pedro Square bars competing in a friendly contest, held at Three Sisters Whiskey Bar.",
    cost: null,
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.cost, "low");
  assert.equal(corrected.costNote, "From $15 ($30 VIP)");
  assert.equal(corrected.audienceAge, "adult");
  assert.equal(corrected.kidFriendly, false);
  assert.match(corrected.attendanceNote, /21\+ with valid ID.*VIP admission includes samples/);
  assert.doesNotMatch(corrected.description, /Tickets are available/);
  assert.equal(corrected.blurb, "Watch bartenders from six San Pedro Square bars compete at Three Sisters Whiskey Bar.");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const refreshed = {
    ...event,
    blurb: "Taste entries from six San Pedro Square bars competing in a friendly cocktail contest, starting at Three Sisters Whiskey Bar.",
  };
  assert.equal(applyVerifiedEventFacts(refreshed).blurb, corrected.blurb);

  const updated = applyVerifiedEventFacts({ ...event, cost: "paid", costNote: "From $30", registration: "full" });
  assert.equal(updated.costNote, "From $30");
  assert.equal(updated.registration, "full");
  const differentDate = { ...event, date: "2026-11-19" };
  assert.deepEqual(applyVerifiedEventFacts(differentDate), differentDate);
});

test("Wang Leehom's SAP Center listing keeps its tour subtitle and music category", () => {
  const event = {
    title: "Wang Leehom", category: "community", date: "2026-12-19", time: "8:00 PM",
    url: "https://www.sapcenter.com/events/detail/wang-leehom",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), {
    ...event, title: "Wang Leehom: The Best Place II World Tour", category: "music",
  });
  const differentDate = { ...event, date: "2026-12-20" };
  assert.deepEqual(applyVerifiedEventFacts(differentDate), differentDate);
});

test("Trevor Wallace's New Year's Eve listings keep the verified admission terms and address", () => {
  const venueAddress = "62 South 2nd Street, San Jose, CA 95113";
  const event = {
    date: "2026-12-31",
    time: "7:00 PM",
    venue: "San Jose Improv",
    address: "San Jose Improv",
    cost: null,
    audienceAge: "all",
    attendanceNote: "Check current ticket availability.",
    url: "https://improv.com/sanjose/comic/trevor+wallace/",
  };
  const ticketUrl = (id) => `https://www.ticketweb.com/event/trevor-wallace-san-jose-improv-tickets/${id}`;
  const early = { ...event, address: null, url: ticketUrl("14335724") };
  const late = { ...event, time: "10:30 PM", address: "62 S Second St, San Jose, CA 95113", url: ticketUrl("14335734") };
  for (const [listing, address] of [[event, venueAddress], [early, venueAddress], [late, late.address]]) {
    const reviewed = applyVerifiedEventFacts(listing);
    assert.deepEqual(reviewed, {
      ...listing, address, cost: "paid", audienceAge: "adult", kidFriendly: false,
      attendanceNote: "Check current ticket availability. Ages 21+. Valid ID required. Two-item minimum purchase per person.",
    });
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  const otherDate = { ...event, date: "2027-01-01" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("December Improv waitlists apply only to the verified performances", () => {
  const show = {
    date: "2026-12-19",
    time: "9:30 PM",
    venue: "San Jose Improv",
    cost: "paid",
    costNote: "From $42.50",
    attendanceNote: "Ages 21+. Valid ID required. Two-item minimum purchase per person.",
    url: "https://www.ticketweb.com/event/jason-cheny-san-jose-improv-tickets/14861623?pl=sanjoseimprov&REFID=sanjoseWP",
  };
  const saturday = {
    ...show,
    date: "2026-12-12",
    time: "7:00 PM",
    costNote: "From $49.22",
    url: "https://www.ticketweb.com/event/zoltan-kaszas-worldwideish-tour-san-jose-improv-tickets/14884653",
  };
  for (const event of [show, saturday]) {
    const reviewed = applyVerifiedEventFacts(event);
    assert.equal(reviewed.registration, "full");
    assert.equal(reviewed.costNote, null);
    assert.equal(reviewed.cost, "paid");
    assert.match(reviewed.attendanceNote, /Ages 21\+.*minimum.*sold out with a waitlist on December 10/);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
  const differentTime = { ...show, time: "8:00 PM" };
  assert.equal(applyVerifiedEventFacts(differentTime), differentTime);
  const availableLateShow = { ...saturday, time: "9:30 PM", url: saturday.url.replace("14884653", "14884633") };
  assert.equal(applyVerifiedEventFacts(availableLateShow), availableLateShow);
});

test("only the exact Improv show times get the verified availability notes", () => {
  const ticketUrl = (id) => `https://www.ticketweb.com/event/gianmarco-soresi-san-jose-improv-tickets/${id}`;
  const show = { title: "Gianmarco Soresi", venue: "San Jose Improv", date: "2026-11-21",
    time: "7:00 PM", url: ticketUrl("14735723"), cost: "paid", costNote: "From $31" };
  const waitlisted = applyVerifiedEventFacts(show);
  assert.equal(waitlisted.registration, "full");
  assert.equal(waitlisted.costNote, null);
  assert.match(waitlisted.attendanceNote, /waitlist.*21\+.*Two-item minimum/);
  assert.deepEqual(applyVerifiedEventFacts(waitlisted), waitlisted);
  const sunday = applyVerifiedEventFacts({ ...show, date: "2026-11-22", time: "6:00 PM", url: ticketUrl("14735693") });
  assert.equal(sunday.registration, "full");
  const late = { ...show, time: "9:30 PM", url: ticketUrl("14735713") };
  const venueWaitlist = applyVerifiedEventFacts(late);
  assert.match(venueWaitlist.attendanceNote, /Improv offers a waitlist/);
  assert.equal(venueWaitlist.registration, "full");
  const thursdayLate = applyVerifiedEventFacts({ ...show, date: "2026-11-19", time: "9:45 PM", url: ticketUrl("14740623") });
  assert.equal(thursdayLate.registration, "full");
  const thursdayEarly = applyVerifiedEventFacts({ ...show, date: "2026-11-19", time: "7:30 PM", url: ticketUrl("14153314") });
  assert.equal(thursdayEarly.registration, "full");
  assert.equal(thursdayEarly.costNote, null);
  const anotherTime = { ...show, date: "2026-11-19", time: "8:30 PM", url: ticketUrl("14153314") };
  assert.deepEqual(applyVerifiedEventFacts(anotherTime), anotherTime);

  const wednesday = applyVerifiedEventFacts({ ...show, date: "2026-11-18", time: "7:30 PM", url: ticketUrl("14984583") });
  assert.equal(requiresAttendanceConfirmation(wednesday), true);
  assert.equal(wednesday.registration, undefined);
  assert.equal(wednesday.costNote, "From $31");
});

test("the City Lights opening-night correction only supplies missing performance details", () => {
  const event = {
    date: "2026-11-19", time: "7:30 PM", source: "City Newsletter", title: "The 1940s Radio Hour",
    url: "https://cltc.org/event/radio-hour/", address: "City Lights Theater Company", endTime: null,
  };
  assert.deepEqual(applyVerifiedEventFacts(event), {
    ...event, address: "529 S 2nd St, San Jose, CA 95112", endTime: "9:30 PM",
  });
  const updated = { ...event, address: "Another venue address", endTime: "10:00 PM" };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  const differentDate = { ...event, date: "2026-11-20" };
  assert.deepEqual(applyVerifiedEventFacts(differentDate), differentDate);
});

test("only the conflicting Mitchell Park study session requires start confirmation", () => {
  const event = {
    date: "2026-12-09", time: "4:30 PM", endTime: "8:45 PM",
    title: "Locked in: Teen Finals Study Space!",
    source: "Palo Alto City Library", venue: "Mitchell Park Library",
    url: "https://paloalto.bibliocommons.com/v2/events/6afcaa4c22b92c0041aa768f",
    description: "Tuesday 12/8- 4:30 PM-8:45 PM Wednesday 12/9- 4:00 PM-8:45 PM Thursday 12/10 - not available",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.time, event.time);
  assert.equal(corrected.endTime, event.endTime);
  assert.equal(requiresAttendanceConfirmation(corrected), true);
  assert.match(corrected.attendanceNote, /4:30 PM.*4:00 PM/);
  assert.match(corrected.description, /Tuesday 12\/8- 4:30 PM-8:45 PM Wednesday, December 9: Confirm the start time with Mitchell Park Library\. Thursday 12\/10 - not available/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const sibling = { ...event, date: "2026-12-08", url: event.url.replace(/f$/, "e") };
  const siblingCorrected = applyVerifiedEventFacts(sibling);
  assert.equal(siblingCorrected.description, corrected.description);
  assert.equal(requiresAttendanceConfirmation(siblingCorrected), false);

  const updated = { ...event, description: event.description.replace("4:00 PM", "4:30 PM") };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);

  const longDates = "Tuesday, December 8: 4:30-8:45 pm; Wednesday, December 9: 4:00-8:45 pm; Thursday, December 10: unavailable.";
  const longDateCorrected = applyVerifiedEventFacts({ ...event, description: longDates });
  assert.equal(requiresAttendanceConfirmation(longDateCorrected), true);
  assert.equal(longDateCorrected.description, "Tuesday, December 8: 4:30-8:45 pm; Wednesday, December 9: Confirm the start time with Mitchell Park Library; Thursday, December 10: unavailable.");
  assert.equal(requiresAttendanceConfirmation(applyVerifiedEventFacts({ ...sibling, description: longDates })), false);
  const matchingLongDates = { ...event, description: longDates.replace("9: 4:00", "9: 4:30") };
  assert.deepEqual(applyVerifiedEventFacts(matchingLongDates), matchingLongDates);
});

test("Mitchell Park's surviving study listings drop the withdrawn Sunday's old hours", () => {
  const event = {
    date: "2026-12-09", time: "4:30 PM", endTime: "8:45 PM",
    title: "Locked in: Teen Finals Study Space!",
    source: "Palo Alto City Library", venue: "Mitchell Park Library",
    url: "https://paloalto.bibliocommons.com/events/6afcaa4c22b92c0041aa768f",
    description: "Wednesday, December 9: Confirm the start time with Mitchell Park Library. Sunday, December 13: 3:30–5:45 PM. Monday, December 14: 4:00–8:45 PM.",
    attendanceStatus: "needs-confirmation",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.description, "Wednesday, December 9: Confirm the start time with Mitchell Park Library. Monday, December 14: 4:00–8:45 PM.");
  assert.equal(requiresAttendanceConfirmation(corrected), true);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const sunday = { ...event, date: "2026-12-13", url: event.url.replace(/8f$/, "91") };
  assert.deepEqual(applyVerifiedEventFacts(sunday), sunday);
  const otherBranch = { ...event, venue: "Rinconada Library" };
  assert.deepEqual(applyVerifiedEventFacts(otherBranch), otherBranch);
});

test("Rose Garden tech help keeps conditional drop-in access for the November 19 occurrence", () => {
  const event = {
    date: "2026-11-19", title: "1 on 1 Tech Assistance / Asistencia tecnológica",
    source: "San Jose Public Library", venue: "Rose Garden Library",
    url: "https://sjpl.bibliocommons.com/events/6920f0bad6833e76917eb5ea",
    registration: "required", registrationClosesBy: "2026-11-20T01:00:00Z",
    description: "Appointments are highly encouraged, though drop-ins can be taken if times are available.",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), { ...event, registration: "none", registrationClosesBy: null });

  const sourceCopy = "Sessions are 30 minutes and appointments are highly encouraged, though drop-ins can be taken on a first-come, first-served basis if times are available.";
  const publishedCopy = "Sessions last 30 minutes, and appointments are strongly recommended. Drop-ins are welcome on a first-come, first-served basis when slots are available.";
  const source = { ...event, description: sourceCopy, attendanceNote: sourceCopy };
  const polished = { ...event, description: publishedCopy, attendanceNote: publishedCopy };
  const corrected = { ...polished, registration: "none", registrationClosesBy: null };
  assert.deepEqual(applyVerifiedEventFacts(source), corrected);
  assert.deepEqual(applyVerifiedEventFacts(polished), corrected);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const closed = { ...event, registration: "closed" };
  assert.deepEqual(applyVerifiedEventFacts(closed), closed);
  const noWalkIns = { ...event, description: "Registration is required. No drop-ins." };
  assert.deepEqual(applyVerifiedEventFacts(noWalkIns), noWalkIns);
});

test("Rose Garden tech help allows walk-ins when slots are available", () => {
  const descriptions = [
    "Sessions are 30 minutes and appointments are highly encouraged, though drop-ins can be taken on a first-come, first-served basis if times are available.",
    "Sessions last 30 minutes. Appointments are strongly encouraged. Drop-ins are welcome on a first-come, first-served basis when slots are available.",
  ];
  for (const [date, title, path] of [
    ["2026-12-03", "1 on 1 Tech Assistance / Asistencia tecnológica", "events/6920f0bad6833e76917eb5ec"],
    ["2026-12-10", "1 on 1 Tech Assistance / Asistencia tecnológica", "v2/events/6920f0bad6833e76917eb5ed"],
    ["2026-12-10", "1-on-1 Tech Assistance / Asistencia tecnológica", "events/6920f0bad6833e76917eb5ed"],
    ["2026-12-12", "1 on 1 Tech Assistance (In-Person)", "v2/events/6920f111c313c23700e355ad"],
    ["2026-12-12", "1-on-1 Tech Assistance (In-Person)", "events/6920f111c313c23700e355ad"],
    ["2026-12-17", "1 on 1 Tech Assistance / Asistencia tecnológica", "v2/events/6920f0bad6833e76917eb5ee"],
    ["2026-12-17", "1-on-1 Tech Assistance / Asistencia tecnológica", "events/6920f0bad6833e76917eb5ee"],
    ["2026-12-26", "1 on 1 Tech Assistance (In-Person)", "v2/events/6920f111c313c23700e355af"],
    ["2026-12-26", "1-on-1 Tech Assistance (In-Person)", "events/6920f111c313c23700e355af"],
    ["2027-01-02", "1-on-1 Tech Assistance (In-Person)", "events/6ae3965e29c3d600333362c0"],
  ]) {
    const event = {
      date, title, source: "San Jose Public Library", venue: "Rose Garden Library",
      url: `https://sjpl.bibliocommons.com/${path}`,
      registration: "required", registrationClosesBy: `${date}T20:00:00Z`,
    };
    for (const description of descriptions) {
      const listing = { ...event, description };
      const corrected = { ...listing, registration: "none", registrationClosesBy: null };
      assert.deepEqual(applyVerifiedEventFacts(listing), corrected);
      assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
      for (const change of [
        { date: "2026-12-24" },
        { url: "https://sjpl.bibliocommons.com/events/another-session" },
        { attendanceNote: "No drop-ins. Book an appointment." },
        { description: description + " Appointments are now required." },
      ]) {
        const revised = { ...listing, ...change };
        assert.deepEqual(applyVerifiedEventFacts(revised), revised);
      }
      for (const registration of ["closed", "full", "appointment-only"]) {
        const unavailable = { ...listing, registration };
        assert.deepEqual(applyVerifiedEventFacts(unavailable), unavailable);
      }
    }
    const updated = { ...event, description: "Registration is required. No drop-ins." };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
});

test("the December 12 robotics listing uses the current date in both translated headings", () => {
  const event = {
    date: "2026-12-12", registration: "required", registrationClosesBy: "2026-12-11T20:00:00.000Z",
    url: "https://sjpl.bibliocommons.com/v2/events/6ac3c7f7ebad2200454330e1",
    description: "Sábado, 5 de Diciembre de 2026. La sesión del 12 de diciembre repite la clase del 5 de diciembre. Thứ Bảy, ngày 5 tháng 12 năm 2026.",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.deepEqual(corrected, {
    ...event,
    description: "Sábado, 12 de Diciembre de 2026. La sesión del 12 de diciembre repite la clase del 5 de diciembre. Thứ Bảy, ngày 12 tháng 12 năm 2026.",
  });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const priorClass = { ...event, date: "2026-12-05" };
  assert.deepEqual(applyVerifiedEventFacts(priorClass), priorClass);
  for (const description of [
    "Registration closes at 12pm the day before class. However, if seats are still available, students in grades 4-8 can walk in on Saturday if they arrive before 3pm to sign in.",
    "If seats are still available, students in grades 4–8 can walk in and sign in before 3 PM on Saturday.",
  ]) {
    for (const registration of ["required", "full", "closed"]) {
      const listing = { ...event, registration, description };
      const withNote = {
        ...listing,
        attendanceNote: "Students in grades 4–8 can walk in and sign in before 3 PM if seats are available.",
      };
      assert.deepEqual(applyVerifiedEventFacts(listing), withNote);
      assert.deepEqual(applyVerifiedEventFacts(withNote), withNote);
    }
  }
});

test("Almaden tech help keeps current resources and appointment terms", () => {
  const event = {
    date: "2026-11-19", title: "Digital Skills: One-On-One Tech Help for Seniors",
    source: "San Jose Public Library", venue: "Almaden Library", registration: "closed",
    url: "https://sjpl.bibliocommons.com/events/69f10f4bfb87a3c2e2ac6fee",
    description: "Learning to use Libby (formerly Overdrive) to read ebooks and listen to e-audiobooks; Accessing non-Overdrive e-books and audiobooks from Boundless, Cloud Library, and Enki; Using Hoopla to read, listen and watch; Checking out a 7-day pass to access Great Courses from Libby or Hoopla; By appointment only.",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.description, "Learning to use Libby from OverDrive to read ebooks and listen to e-audiobooks; Finding e-books from Enki; Checking out a 7-day pass to access Great Courses from Libby; By appointment only.");
  assert.equal(corrected.registration, "closed");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const otherLibrary = { ...event, venue: "Another Library" };
  assert.deepEqual(applyVerifiedEventFacts(otherLibrary), otherLibrary);
});

test("Almaden's November 24 and 25 tech help replaces retired services for each exact occurrence", () => {
  for (const [date, id, time, registrationClosesBy] of [
    ["2026-11-24", "69f10f4bfb87a3c2e2ac6fef", "12:00 PM", "2026-11-17T08:00:00.000Z"],
    ["2026-11-25", "69f10f4bfb87a3c2e2ac6ff0", "11:00 AM", "2026-11-18T08:00:00.000Z"],
  ]) {
    const event = {
      id: `sjpl-${id}`, date, time, endTime: "4:00 PM",
      title: "Digital Skills: One-On-One Tech Help for Seniors",
      source: "San Jose Public Library", venue: "Almaden Library",
      url: `https://sjpl.bibliocommons.com/events/${id}`,
      registration: "closed", registrationClosesBy,
      attendanceNote: "By appointment only. One appointment per week per person.",
      description: "Learning to use Libby (formerly OverDrive) to read ebooks and listen to e-audiobooks; Accessing non-OverDrive e-books and audiobooks from Boundless, Cloud Library, and Enki; Using Hoopla to read, listen and watch; Checking out a 7-day pass to access Great Courses from Libby or Hoopla; By appointment only.",
    };
    const corrected = {
      ...event,
      attendanceNote: date === "2026-11-25" ? "By appointment only." : event.attendanceNote,
      description: "Learning to use Libby from OverDrive to read ebooks and listen to e-audiobooks; Finding e-books from Enki; Checking out a 7-day pass to access Great Courses from Libby; By appointment only.",
    };
    assert.deepEqual(applyVerifiedEventFacts(event), corrected);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    const rescheduled = { ...event, date: "2026-11-26" };
    assert.deepEqual(applyVerifiedEventFacts(rescheduled), rescheduled);
    const unverified = {
      ...event,
      id: "sjpl-69f10f4bfb87a3c2e2ac6ff1",
      url: "https://sjpl.bibliocommons.com/events/69f10f4bfb87a3c2e2ac6ff1",
    };
    assert.deepEqual(applyVerifiedEventFacts(unverified), unverified);
  }
});

test("Almaden's December 1 tech help keeps the shared booking instructions and current resources", () => {
  const event = {
    id: "sjpl-69f10f4bfb87a3c2e2ac6ff2",
    date: "2026-12-01",
    url: "https://sjpl.bibliocommons.com/v2/events/69f10f4bfb87a3c2e2ac6ff2",
    venue: "Almaden Library",
    time: "12:00 PM",
    registration: "required",
    description: "Book a 30-minute session for help with Boundless, Cloud Library, Hoopla, and Consumer Reports.",
    blurb: "Book an appointment to learn how to use Hoopla.",
  };
  for (const attendanceNote of [
    "Appointments are required. Each person can book one appointment per week by phone or email.",
    "Please call or stop by the Almaden Branch Library to book a 15- or 30-minute session with our staff. Only one appointment per day, please.",
  ]) {
    const corrected = applyVerifiedEventFacts({ ...event, attendanceNote });
    assert.match(corrected.description, /Libby/);
    assert.doesNotMatch(corrected.description + corrected.blurb, /Boundless|Cloud Library|Hoopla|Consumer Reports|30-minute/);
    assert.equal(corrected.attendanceNote, "Appointments are required. Call Almaden Library at (408) 808-3040 to book.");
    assert.equal(corrected.registration, "appointment-only");
    assert.equal(corrected.time, event.time);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }

  const full = { ...event, registration: "full", attendanceNote: "All appointments are booked." };
  const correctedFull = applyVerifiedEventFacts(full);
  assert.equal(correctedFull.registration, full.registration);
  assert.equal(correctedFull.attendanceNote, full.attendanceNote);

  const later = { ...event, date: "2026-12-02" };
  assert.deepEqual(applyVerifiedEventFacts(later), later);
});

test("Almaden's November 25 tech help keeps booking contacts when the source gives conflicting terms", () => {
  const event = {
    date: "2026-11-25",
    id: "sjpl-69f10f4bfb87a3c2e2ac6ff0",
    source: "San Jose Public Library",
    url: "https://sjpl.bibliocommons.com/v2/events/69f10f4bfb87a3c2e2ac6ff0",
    registration: "appointment-only",
  };
  const book = "For questions or to book, call (408) 808-3040 or email ab.sjpl@sjlibrary.org.";
  const published = {
    ...event,
    description: "The Almaden Branch offers 30-minute tech help appointments.",
    attendanceNote: `Appointments are required. Each person can book one appointment per week. ${book}`,
  };
  assert.deepEqual(applyVerifiedEventFacts(published), {
    ...event,
    description: "The Almaden Branch offers one-on-one tech help by appointment.",
    attendanceNote: `Appointments are required. ${book}`,
  });

  const refreshed = {
    ...event,
    description: "At the Almaden Branch you can make a 30-minute appointment to assist you with: learning new technology.",
    attendanceNote: "Please call or stop by the Almaden Branch Library to book a 15- or 30-minute session with our staff. Only one appointment per day, please.",
  };
  const corrected = {
    ...event,
    description: "At the Almaden Branch, you can make an appointment to assist you with: learning new technology.",
    attendanceNote: "Please call or stop by the Almaden Branch Library to book an appointment.",
  };
  assert.deepEqual(applyVerifiedEventFacts(refreshed), corrected);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
});

test("Milpitas Winter Reading Bingo keeps its all-ages invitation through the last reading day", () => {
  const event = {
    date: "2026-12-01", id: "sccl-6b05d51e3377ce00332d53ce",
    title: "Winter Reading Bingo", source: "Santa Clara County Library",
    description: "This free program invites readers of all ages to explore new stories.",
    sourceAudiences: ["Kids: Grades 5-8", "Kids: Preschoolers"],
    audienceAge: "kids", kidFriendly: true,
  };
  const reviewed = {
    ...event, ongoing: true, startDate: "2026-12-01", endDate: "2026-12-31",
    description: "The Winter Reading program runs December 1–31, 2026. Pick up your prize January 2–10, 2027.",
    blurb: "Readers of all ages can play Winter Reading Bingo for free at Milpitas Library and earn a prize.",
  };
  for (const date of ["2026-12-01", "2026-12-17", "2026-12-31"]) {
    for (const input of [event, reviewed]) {
      const result = applyVerifiedEventFacts({ ...input, date });
      assert.deepEqual(result, { ...input, date, audienceAge: "all" });
      assert.deepEqual(applyVerifiedEventFacts(result), result);
    }
  }
  for (const date of ["2026-11-30", "2027-01-02"]) {
    const outside = { ...reviewed, date };
    assert.deepEqual(applyVerifiedEventFacts(outside), outside);
  }
  const restricted = { ...reviewed, date: "2026-12-18", description: "This program is for readers in grades 5-8." };
  assert.deepEqual(applyVerifiedEventFacts(restricted), restricted);
  const differentBranch = { ...event, id: "sccl-other-bingo" };
  assert.deepEqual(applyVerifiedEventFacts(differentBranch), differentBranch);
});

test("Montalvo's sold-out wreath workshop keeps its waitlist and any explicit price", () => {
  const event = {
    date: "2026-12-02", time: "6:00 PM", source: "Montalvo Arts Center",
    url: "https://my.montalvoarts.org/3275/3278",
    cost: null, registration: "full", attendanceNote: "Sold out. The organizer offers a waitlist.",
  };
  assert.deepEqual(applyVerifiedEventFacts(event), { ...event, cost: "paid" });
  const updated = { ...event, cost: "free" };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
});

test("Stanford's free online book talk retains the advance Zoom signup and later closures", async () => {
  const event = {
    id: "stanford-54294456348609-2026-11-18", source: "Stanford Events", date: "2026-11-18",
    title: "Book Talk: Good Girls and Alpha Males: How Conservative Media is Targeting Gen Z",
    url: "https://events.stanford.edu/event/book-talk-good-girls-and-alpha-males",
    virtual: true, venue: "Stanford University", time: "12:00 PM", endTime: "1:00 PM", cost: null,
    description: "Gen Z is coming of age in a world that feels stacked against them. That's exactly why conservative media is targeting them.",
  };
  for (const registration of [undefined, "full", "closed"]) {
    const row = { ...event, registration };
    await resolveEventBlurbs([row], { enabled: false });
    assert.equal(row.cost, "free");
    assert.equal(row.venue, "Online (Zoom)");
    assert.equal(row.registration, registration || "required");
    assert.match(row.attendanceNote, /Register through Stanford's event page/);
    assert.deepEqual(applyVerifiedEventFacts(row), row);
  }
  const revised = { ...event, cost: "paid" };
  assert.deepEqual(applyVerifiedEventFacts(revised), revised);
});

test("dated Veterans Day source links survive newsletter reingestion without changing other occurrences", async () => {
  const { normalizeInboundEventPresentation } = await import("../../../scripts/lib/inbound-event-normalize.mjs");
  const cases = [
    {
      title: "Campbell Veterans Day Memorial", venue: "Campbell City Hall", city: "campbell",
      facts: { url: "https://www.campbellveteransmemorial.com/post/cvmf-newsletter-september-2026" },
    },
    {
      title: "Milpitas Veterans Day Event", venue: "Between Milpitas City Hall and the Community Center", city: "milpitas",
      facts: {
        url: "https://www.milpitas.gov/1326/11084/Veterans-Day",
        venue: "Veterans Plaza", address: "457 E. Calaveras Blvd., Milpitas",
      },
    },
    {
      title: "MOAA Silicon Valley Veterans Day Parade & Ceremony", venue: "Downtown San Jose", city: "san-jose",
      facts: {
        url: "https://svcmoaa-events.com/san-jose-veterans-day-parade",
        description: "Veterans Day parade and ceremony in downtown San Jose, listed in Supervisor Otto Lee's community newsletter.",
        blurb: "Attend the MOAA Silicon Valley Veterans Day parade and ceremony in downtown San Jose.",
      },
    },
  ];
  for (const { facts, ...identity } of cases) {
    const raw = {
      ...identity, date: "2026-11-11", url: "", address: identity.venue,
      time: identity.city === "san-jose" ? "12:00 PM" : "9:00 AM",
      cost: null, registration: "closed", description: "Original newsletter excerpt.",
    };
    const fixed = applyVerifiedEventFacts(raw);
    assert.deepEqual(fixed, { ...raw, ...facts });
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const intake = {
      title: raw.title, location: raw.venue, sourceUrl: "",
      startsAt: `2026-11-11T${identity.city === "san-jose" ? "12" : "09"}:00:00-08:00`,
    };
    const normalized = normalizeInboundEventPresentation(intake);
    assert.equal(normalized.url, facts.url);
    assert.equal(normalized.time, raw.time);
    assert.equal(normalized.venue ?? raw.venue, facts.venue ?? raw.venue);
    assert.deepEqual(intake.sourceUrl, "", "leave the received source record unchanged");
    for (const other of [
      { ...raw, date: "2027-11-11" },
      { ...raw, city: "another-city" },
      { ...raw, venue: "Another venue" },
      { ...raw, url: "https://example.org/new-organizer-notice" },
    ]) assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("Mountain View's dated bag sale keeps its 2 PM finish through newsletter and blurb refresh", async () => {
  const capture = JSON.parse(readFileSync(new URL("../../../scripts/lib/fixtures/mountain-view-book-sale-2026-11-08.json", import.meta.url)));
  const { normalizeInboundEventPresentation } = await import("../../../scripts/lib/inbound-event-normalize.mjs");
  const presentation = normalizeInboundEventPresentation(capture.intake);
  assert.equal(presentation.time, "11:00 AM");
  assert.equal(presentation.endTime, "2:00 PM", "the 2–4 PM bulk sale is separate from the bag sale");
  assert.equal(presentation.url, capture.sourceUrl);
  assert.match(capture.intake.endsAt, /T16:00:00-08:00$/, "keep the received source record unchanged");

  const raw = capture.publishedBefore;
  const fixed = applyVerifiedEventFacts(structuredClone(raw));
  assert.equal(fixed.endTime, presentation.endTime);
  assert.equal(fixed.url, capture.sourceUrl);
  assert.match(fixed.attendanceNote, /separate bulk sale runs 2–4 PM at \$1 per foot length/);
  for (const field of Object.keys(raw).filter(key => !["endTime", "url"].includes(key))) {
    assert.deepEqual(fixed[field], raw[field], field);
  }
  const events = [structuredClone(raw)];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].endTime, "2:00 PM");
  assert.equal(events[0].url, capture.sourceUrl);
  assert.equal(events[0].attendanceNote, fixed.attendanceNote);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const other of [
    { ...raw, date: "2026-11-07", title: "Friends of the Library Book Sale (General Public Sale)" },
    { ...raw, date: "2027-11-08" },
    { ...raw, city: "san-jose" },
    { ...raw, venue: "Another Library" },
  ]) assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("the dated Stanford film retains the filmmaker's complete credit through cached blurb refresh", async () => {
  const raw = {
    date: "2026-11-05", url: "https://events.stanford.edu/event/no-ideas-but-in-things",
    title: "No Ideas But in Things", venue: "Clark Center", time: "4:30 PM", endTime: "6:00 PM",
    description: "No Ideas But in Things. Filmed and directed by Lan A.",
    blurb: "Watch the film No Ideas But in Things, filmed and directed by Lan A., at the Clark Center.",
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.match(fixed.description, /Lan A\. Li/);
  assert.match(fixed.blurb, /Lan A\. Li/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const events = [structuredClone(raw)];
  await resolveEventBlurbs(events, { enabled: false });
  assert.match(events[0].blurb, /Lan A\. Li/);
  for (const key of ["date", "url", "title", "venue", "time", "endTime"]) assert.equal(fixed[key], raw[key]);
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2026-11-12" }), { ...raw, date: "2026-11-12" });
});

test("the Stanford collections visit discloses conflicting wings without guessing a meeting point", async () => {
  const raw = {
    date: "2026-11-05", url: "https://events.stanford.edu/event/critical-carceral-studies-special-collections-coffee",
    title: "Critical Carceral Studies | Special Collections & Coffee", venue: "Green Library, Bing Wing",
    address: "459 Lasuen Mall, Stanford, CA 94305", time: "1:00 PM", endTime: "2:30 PM",
    description: "Please join us and archivist Benjamin Stone for a viewing of various items in the Stanford Special Collections.",
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.equal(fixed.venue, "Green Library");
  assert.equal(fixed.address, "", "do not retain the disputed wing's address as an exact meeting point");
  assert.equal(requiresAttendanceConfirmation(fixed), true);
  assert.match(fixed.attendanceNote, /IC Classroom \(East Wing\)/);
  assert.match(fixed.attendanceNote, /header names Bing Wing/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const key of ["date", "url", "title", "time", "endTime", "description"]) assert.equal(fixed[key], raw[key], key);
  const events = [structuredClone(raw)];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].venue, "Green Library");
  assert.equal(requiresAttendanceConfirmation(events[0]), true);
  for (const other of [{ ...raw, date: "2026-11-12" }, { ...raw, url: "https://example.org/another-event" }]) assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("Santa Paws keeps the winery's ticket link and child admission terms through refresh", async () => {
  const capture = JSON.parse(readFileSync(new URL("../../../scripts/lib/fixtures/mountain-winery-santa-paws-2026-12-05.json", import.meta.url)));
  const { scrapeMountainWinery, normalizePlaywrightEvent } = await import("../../../scripts/playwright-scrapers.mjs");
  const page = {
    setExtraHTTPHeaders: async () => {}, goto: async () => {}, waitForTimeout: async () => {},
    evaluate: async () => [capture.card],
  };
  const [raw] = await scrapeMountainWinery(page, { today: "2026-11-04" });
  const normalized = normalizePlaywrightEvent(raw);
  const stale = {
    ...normalized, url: capture.sourceUrl, category: "music", endTime: null, kidFriendly: false,
  };
  delete stale.attendanceNote;
  const fixed = applyVerifiedEventFacts(stale);
  assert.equal(fixed.url, "https://www.axs.com/events/1683714/puppies-pinot-santa-paws-edition-tickets?skin=mountainwinery");
  assert.equal(fixed.attendanceNote, "Children ages 3 and up need a ticket. Children under 3 enter without one.");
  assert.equal(fixed.category, "community", "an adoption event must not inherit the concert calendar's music default");
  assert.equal(fixed.endTime, "3:00 PM");
  assert.equal(fixed.kidFriendly, true);
  assert.equal(fixed.cost, "paid", "zero-valued price placeholders do not verify free admission");
  assert.deepEqual(normalized, fixed);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const aliasUrl = capture.sourceUrl.replace("/detail?", "/detail/?");
  assert.deepEqual(applyVerifiedEventFacts({ ...stale, url: aliasUrl }), fixed);
  const events = [structuredClone(stale)];
  await resolveEventBlurbs(events, { enabled: false });
  for (const key of ["url", "attendanceNote", "category", "endTime", "kidFriendly"]) {
    assert.equal(events[0][key], fixed[key], key);
  }
  for (const other of [
    { ...stale, date: "2027-12-05" },
    { ...stale, url: "https://www.mountainwinery.com/events/detail?event_id=1350103" },
    { ...stale, url: "https://example.org/unrelated" },
  ]) assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("December Dreamscape keeps paid admission when the venue calendar omits its ticket offer", () => {
  const raw = {
    date: "2026-12-06",
    url: "https://www.heritagetheatre.org/events/december-dreamscape-a-video-game-and-film-concert",
    cost: null,
  };
  assert.deepEqual(applyVerifiedEventFacts(raw), { ...raw, cost: "paid" });
  const otherDate = { ...raw, date: "2026-12-07" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Heritage Theatre ticket rules retain explicit offers and distinguish advice from age limits", () => {
  for (const [date, path, advisory] of [
    ["2027-01-30", "martin-media-presents-rob-schneider", /recommends.*18 and up/],
    ["2027-01-30", "rob-schneider-presented-by-martin-media", /recommends.*18 and up/],
    ["2027-02-06", "whose-live-anyway-presented-by-martin-media", /All ages.*PG-13/],
    ["2027-02-11", "whose-live-anyway-presented-by-martin-media-2", /All ages.*PG-13/],
    ["2027-02-19", "journey-usa-the-hits-of-journey"],
    ["2027-03-20", "the-grand-lavari-show"],
  ]) {
    const raw = { date, url: `https://www.heritagetheatre.org/events/${path}`, cost: null,
      audienceAge: "all", attendanceNote: "Doors open at 7." };
    const event = applyVerifiedEventFacts(raw);
    assert.equal(event.cost, "paid");
    assert.equal(event.audienceAge, "all");
    assert.ok(event.attendanceNote.startsWith(raw.attendanceNote));
    if (advisory) assert.match(event.attendanceNote, advisory);
    if (path.startsWith("journey-")) assert.equal(event.category, "music");
    assert.deepEqual(applyVerifiedEventFacts(event), event);
    assert.equal(applyVerifiedEventFacts({ ...raw, cost: "free" }).cost, "free");
    assert.equal(applyVerifiedEventFacts({ ...raw, costNote: "Check with the box office." }).cost, null);
    const other = { ...raw, date: "2027-06-07" };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("Peninsula Symphony credits the concerto soloists in retained Heritage Theatre blurbs", () => {
  for (const [date, path, blurb, credit] of [
    ["2027-01-09", "transformations",
      "Hear the Peninsula Symphony Orchestra play music from Kiki's Delivery Service, with soloist Julia Schilz, the 2025 International Klein Competition winner.",
      /Julia Schilz plays Bruch's Violin Concerto No\. 1/],
    ["2027-03-13", "the-planets",
      "Hear Peninsula Symphony Orchestra perform Holst's The Planets with Seattle Symphony cellist Nathan Chan as featured guest.",
      /Nathan Chan plays Elgar's Cello Concerto/],
  ]) {
    const raw = { date, url: `https://www.heritagetheatre.org/events/peninsula-symphony-orchestra-${path}`, blurb };
    const event = applyVerifiedEventFacts(raw);
    assert.equal(event.cost, "paid");
    assert.match(event.blurb, credit);
    assert.deepEqual(applyVerifiedEventFacts(event), event);
    assert.equal(applyVerifiedEventFacts({ ...raw, blurb: "Updated program." }).blurb, "Updated program.");
  }
});

test("the dated financial-literacy listing drops unsupported economic records across raw and refreshed copy", async () => {
  const { polishDescription } = await import("../../../scripts/generate-events.mjs");
  const prefix = "Young adults today in the US are facing social pressures that can compromise their financial well-being. ";
  const details = "Come learn money matters with Teens Who Invest as they present on how to make good financial choices as teens and adults. Join us every 1st and 3rd Saturday of the month. Recommended for youth ages 10-18 years old. This program is free.";
  const claims = [
    "There are record lows in savings, record high in spending, and stepping into adulthood without the foundational education in Personal Finance. ",
    "There are record lows in savings and record highs in spending, and young adults are stepping into adulthood without foundational education in personal finance. ",
  ];
  for (const claim of claims) {
    const raw = {
      date: "2026-11-07", url: "https://sjpl.bibliocommons.com/events/6a3d7a8b6db61d280097f448",
      title: "Financial Literacy with Teens Who Invest", venue: "Pearl Avenue Library", city: "san-jose",
      time: "2:30 PM", endTime: "3:30 PM", cost: "free", sourceAudiences: ["Pre-Teens, ages 10-12", "Teens, ages 12-18"],
      description: prefix + claim + details, blurb: "Learn personal finance basics from Teens Who Invest.",
    };
    const fixed = applyVerifiedEventFacts(raw);
    assert.equal(fixed.description, prefix + details);
    for (const field of Object.keys(raw).filter(key => key !== "description")) assert.deepEqual(fixed[field], raw[field], field);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    assert.equal(applyVerifiedEventFacts({ ...raw, description: polishDescription(raw.description) }).description, prefix + details);
    const events = [structuredClone(raw)];
    await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].description, fixed.description, "refresh normalization preserves the correction");
    assert.match(raw.description, /record lows/, "source records remain intact");
    for (const other of [
      { ...raw, date: "2027-11-07" },
      { ...raw, url: "https://example.org/another-event" },
      { ...raw, description: "A dated study reported household saving rates; learn personal finance basics." },
    ]) assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("Tully's Thursday LEGO occurrence omits contradictory Tuesday boilerplate without inventing a cadence", async () => {
  const capture = JSON.parse(readFileSync(new URL("../../../scripts/lib/fixtures/tully-lego-2026-11-05.json", import.meta.url)));
  const { libraryEventDetails, biblioEventOccurrence } = await import("../../../scripts/lib/library-event-details.mjs");
  const raw = {
    id: `sjpl-${capture.event.id}`, title: "LEGO Fun", venue: "Tully Library", cost: "free",
    url: capture.url, ...libraryEventDetails(capture.event),
    ...biblioEventOccurrence(capture.event, new Date("2026-11-01T12:00:00-08:00")).fields,
  };
  assert.equal(raw.date, "2026-11-05");
  assert.equal(raw.time, "4:00 PM");
  assert.match(raw.description, /every Tuesday/);
  const fixed = applyVerifiedEventFacts(raw);
  assert.doesNotMatch(fixed.description, /every (?:Tuesday|Thursday)/);
  assert.match(fixed.description, /Tully library for LEGO/);
  assert.match(fixed.description, /Children under 5 must be accompanied by their parents/);
  assert.match(fixed.description, /No registration required/);
  for (const field of Object.keys(raw).filter((key) => key !== "description")) assert.deepEqual(fixed[field], raw[field], field);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].description, fixed.description, "refresh normalization keeps the verified correction");
  assert.match(capture.event.definition.description, /every Tuesday/, "source capture stays intact");
});

test("the Tully LEGO correction is limited to the verified dated source", () => {
  const raw = { date: "2026-11-05", url: "https://sjpl.bibliocommons.com/events/6a4bcf2d4407827f8aa9a6cb",
    description: "Join us at Tully Library every Tuesday for LEGO fun. No registration required." };
  assert.equal(applyVerifiedEventFacts(raw).description, "Join us at Tully Library for LEGO fun. No registration required.");
  for (const other of [
    { ...raw, date: "2026-11-12" },
    { ...raw, url: "https://example.org/unrelated" },
    { ...raw, url: "https://sjpl.bibliocommons.com/events/another-event" },
  ]) assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("Zoe Caron's November reception retains the city's required RSVP across newsletter copies", async () => {
  // October 29 city newsletter: free to all, RSVP required; the linked ticket
  // page is https://tickets.mvcpa.com/eventperformances.asp?evt=802.
  const raw = {
    title: "Artist Reception & Gallery Talk with Zoe Caron", date: "2026-11-04",
    venue: "MVCPA SecondStage", url: "", cost: null,
    time: "5:30 PM", endTime: "7:30 PM",
    description: "A free artist reception and gallery talk featuring Zoe Caron.",
    blurb: "Meet artist Zoe Caron at the gallery talk.",
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.equal(fixed.registration, "required");
  assert.equal(fixed.cost, "free");
  assert.equal(fixed.url, "https://tickets.mvcpa.com/eventperformances.asp?evt=802");
  assert.match(fixed.attendanceNote, /RSVP is required/);
  assert.match(fixed.attendanceNote, /Doors open at 5:00 PM.*talk begins at 6:00 PM/);
  assert.equal(fixed.registrationClosesBy, undefined, "the city supplies no booking deadline");
  assert.equal(requiresAdvanceRegistration(fixed), true);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const field of ["title", "date", "time", "endTime", "venue", "description", "blurb"]) {
    assert.equal(fixed[field], raw[field], field);
  }
  for (const title of ["Zoe Caron Artist Reception & Gallery Talk", "Artist Reception & Gallery Talk featuring Zoe Caron"]) {
    const copy = applyVerifiedEventFacts({ ...raw, title, venue: "Mountain View Center for the Performing Arts, SecondStage, 500 Castro Street, Mountain View, CA" });
    assert.equal(copy.registration, "required", title);
    assert.equal(copy.url, fixed.url, title);
  }
  for (const registration of ["full", "closed", "appointment-only"]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  for (const other of [{ ...raw, date: "2027-11-04" }, { ...raw, venue: "Another gallery" }, { ...raw, title: "Another artist reception" }]) {
    assert.equal(applyVerifiedEventFacts(other), other);
  }
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].registration, "required");
  assert.equal(events[0].url, fixed.url);
});

test("dated Lowrider and SJSU celebrations retain RSVP notices without inventing mandatory registration", async () => {
  const cases = [
    { url: "https://my.montalvoarts.org/3248/3250", title: "4th Lowrider Art Showcase", venue: "Montalvo Arts Center", time: "1:00 PM", endTime: null },
    { url: "https://events.sjsu.edu/event/mariachi-band-performance-dia-de-los-angelitos", title: "SJSU CommUniverCity Community Event: Día de los Muertos Celebration", venue: "Student Union Theater", time: "3:00 PM", endTime: "5:00 PM" },
  ];
  for (const example of cases) {
    const raw = { ...example, date: "2026-11-01", cost: "free", description: "", blurb: "Join the community celebration." };
    const fixed = applyVerifiedEventFacts(raw);
    assert.match(fixed.attendanceNote, /RSVP/);
    assert.doesNotMatch(fixed.attendanceNote, /required|must register|no walk-ins/i);
    assert.equal(fixed.registration, undefined, "an RSVP invitation does not establish a mandatory gate");
    if (example.venue === "Montalvo Arts Center") assert.match(fixed.attendanceNote, /No parking at Montalvo.*West Valley College/);
    for (const field of ["date", "url", "title", "venue", "time", "endTime", "cost"]) assert.equal(fixed[field], raw[field], field);
    for (const registration of ["full", "closed", "appointment-only"]) {
      assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
    }
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    for (const other of [{ ...raw, date: "2027-11-01" }, { ...raw, url: "https://example.com/unrelated" }]) {
      assert.equal(applyVerifiedEventFacts(other), other);
    }
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.match(events[0].attendanceNote, /RSVP/);
    assert.equal(events[0].registration, undefined);
  }
});

test("Campbell's dated newsletter events retain organizer fees, RSVP requests and corrected catering name", async () => {
  const luncheon = {
    date: "2026-11-18", url: "https://business.campbellchamber.net/events/details/monthly-luncheon-16558",
    time: "11:30 AM", endTime: "1:00 PM", venue: "Nordahl Hall", cost: null,
    description: "Lunch by Table & Terrance.", blurb: "Hear a city update over lunch by Table & Terrance.",
  };
  const fixed = applyVerifiedEventFacts(luncheon);
  assert.equal(fixed.cost, "paid");
  assert.match(fixed.costNote, /\$35.*members.*\$40.*guests.*walk-ins/i);
  assert.match(fixed.attendanceNote, /\$35.*members.*\$40.*guests.*walk-ins/i);
  assert.match(fixed.description, /Table & Terrace/);
  assert.match(fixed.blurb, /Table & Terrace/);
  assert.equal(fixed.registration, undefined, "the organizer explicitly allows walk-ins");
  const workshop = {
    date: "2026-10-30", url: "https://business.campbellchamber.net/events/details/lunch-learn-communicating-for-results-16553",
    time: "12:00 PM", endTime: "1:00 PM", cost: null, registration: "closed",
  };
  const reserved = applyVerifiedEventFacts(workshop);
  assert.equal(reserved.cost, "free");
  assert.equal(reserved.registration, "closed", "a sourced RSVP request cannot reopen signup");
  assert.equal(applyVerifiedEventFacts({ ...workshop, registration: undefined }).registration, "required");
  assert.match(reserved.attendanceNote, /RSVP.*Bring your own lunch/);
  const gala = {
    date: "2026-11-14", url: "https://buy.stripe.com/cNi6oH5XSbIJ4ECarc3oA08", cost: null,
    time: "10:30 AM", endTime: "1:00 PM",
  };
  const ticketed = applyVerifiedEventFacts(gala);
  assert.equal(ticketed.registration, "required");
  assert.equal(ticketed.cost, null, "the original newsletter does not establish a ticket price");
  assert.equal(ticketed.costNote, undefined);
  for (const raw of [luncheon, workshop, gala]) {
    const corrected = applyVerifiedEventFacts(raw);
    for (const field of ["date", "url", "time", "endTime", "venue"]) assert.equal(corrected[field], raw[field]);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    const anotherYear = { ...raw, date: raw.date.replace("2026", "2027") };
    assert.equal(applyVerifiedEventFacts(anotherYear), anotherYear);
    const anotherUrl = { ...raw, url: "https://example.com/unrelated" };
    assert.equal(applyVerifiedEventFacts(anotherUrl), anotherUrl);
  }
  const events = [{ ...luncheon }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.match(events[0].blurb, /Table & Terrace/);
});

test("three dated Stanford basketball ticket pages retain their actual Maples address and ticket gate", () => {
  const games = [
    ["2026-11-02", "eastern-washington-0jbp1f"],
    ["2026-11-06", "oakland-6av258"],
    ["2026-11-09", "rice-vtjdko"],
  ];
  for (const [date, opponent] of games) {
    const raw = { date, url: `https://tickets.gostanford.com/events/mens-basketball-vs-${opponent}`,
      address: "Maples Pavilion, Stanford University, 641 Campus Drive, Stanford, CA 94305",
      venue: "Maples Pavilion", time: "7:00 PM", endTime: null, cost: null };
    const fixed = applyVerifiedEventFacts(raw);
    assert.equal(fixed.address, "655 Campus Drive, Stanford, CA 94305");
    assert.equal(fixed.cost, "paid");
    assert.equal(fixed.registration, "required");
    for (const status of ["full", "closed"]) {
      assert.equal(applyVerifiedEventFacts({ ...raw, registration: status }).registration, status);
    }
    for (const field of ["date", "url", "venue", "time", "endTime"]) assert.equal(fixed[field], raw[field]);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
    const anotherYear = { ...raw, date: date.replace("2026", "2027") };
    assert.deepEqual(applyVerifiedEventFacts(anotherYear), { ...anotherYear, address: fixed.address });
    const anotherUrl = { ...raw, url: "https://tickets.gostanford.com/events/unrelated" };
    assert.deepEqual(applyVerifiedEventFacts(anotherUrl), { ...anotherUrl, address: fixed.address });
  }
});

test("the dated Linden Tree book club preserves its age and email RSVP without inventing a price", async () => {
  const raw = { date: "2026-11-29", title: "Middle Grade Book Club: The Wish Ring Cipher", venue: "Linden Tree Books",
    url: "https://www.lindentreebooks.com/events-calendar/", cost: "free", kidFriendly: false, audienceAge: "all", time: "4:00 PM" };
  const fixed = applyVerifiedEventFacts(raw);
  assert.equal(fixed.cost, null);
  assert.equal(fixed.registration, "required");
  assert.equal(fixed.kidFriendly, true);
  assert.equal(fixed.audienceAge, "kids");
  assert.match(fixed.attendanceNote, /ages 9.*Email.*RSVP/);
  assert.equal(fixed.time, raw.time);
  for (const registration of ["full", "closed"]) assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  for (const other of [{ ...raw, date: "2027-11-29" }, { ...raw, title: "Another book club" }, { ...raw, venue: "Another bookstore" }]) {
    assert.equal(applyVerifiedEventFacts(other), other);
  }
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].registration, "required");
  assert.equal(events[0].audienceAge, "kids");
});

test("Linden Tree's moved book club survives a stale snapshot with matching occurrence evidence", async () => {
  // Both the organizer's summary and event heading now say Sunday, December 6
  // at 4pm. Evidence: docs/qa/2026-10-28-2307-fact-check.md.
  const raw = {
    id: "9038118f4459", title: "Middle Grade Book Club: The Wish Ring Cipher",
    date: "2026-11-29", displayDate: "Sun, Nov 29", time: "4:00 PM", endTime: null,
    venue: "Linden Tree Books", city: "los-altos", source: "Linden Tree Books",
    url: "https://www.lindentreebooks.com/events-calendar/", cost: null,
    registration: "required", description: "A book club for ages 9+. Email the bookstore to RSVP.",
    blurb: "Discuss The Wish Ring Cipher with fellow readers ages 9 and up.",
    occurrenceEvidence: { kind: "first-party-occurrence-page", date: "2026-11-29",
      sourceUrl: "https://www.lindentreebooks.com/events-calendar/" },
  };
  const before = structuredClone(raw);
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  const [fixed] = events;
  assert.equal(fixed.date, "2026-12-06");
  assert.equal(fixed.displayDate, "Sun, Dec 6");
  assert.equal(fixed.occurrenceEvidence.date, fixed.date);
  assert.equal(isEventPublishable(fixed), true, "moving the date must retain valid first-party proof");
  assert.equal(fixed.registration, "required");
  assert.equal(fixed.audienceAge, "kids");
  assert.equal(fixed.cost, null);
  for (const field of ["id", "title", "time", "endTime", "venue", "city", "url", "description", "blurb"]) {
    assert.equal(fixed[field], raw[field], field);
  }
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  assert.deepEqual(raw, before);
  const fresh = applyVerifiedEventFacts({ ...raw, date: "2026-12-06", displayDate: "Sun, Dec 6",
    occurrenceEvidence: { ...raw.occurrenceEvidence, date: "2026-12-06", checkedAt: "2026-10-29T08:00:00Z" } });
  assert.equal(fresh.occurrenceEvidence.checkedAt, "2026-10-29T08:00:00Z", "fresh provider evidence keeps its own timestamp");
  for (const registration of ["full", "closed", "appointment-only"]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  for (const other of [
    { ...raw, date: "2027-11-29" }, { ...raw, date: "2027-12-06" },
    { ...raw, date: "2026-12-13" }, { ...raw, title: "Another book club" },
    { ...raw, venue: "Another bookstore" }, { ...raw, url: "https://example.com/another-calendar" },
  ]) assert.equal(applyVerifiedEventFacts(other), other, "unrelated occurrences retain their own facts");
});

test("three dated Triton events retain their previously verified booking gates and distinct admission", () => {
  const cases = [
    ["2026-10-29", "Impressionism: The Beautiful Revolution – Lecture 4", "paid"],
    ["2026-11-07", "Harry Clewans Artist Talk", "free"],
    ["2026-11-08", "The Monuments Men: Reception and Art History Presentation", "free"],
  ];
  for (const [date, title, cost] of cases) {
    const raw = { date, title, venue: "Triton Museum of Art", cost: null, time: "1:00 PM" };
    const fixed = applyVerifiedEventFacts(raw);
    assert.equal(fixed.cost, cost);
    assert.equal(fixed.registration, "required");
    assert.equal(fixed.time, raw.time);
    if (cost === "paid") assert.match(fixed.costNote, /\$25.*individual lecture/);
    for (const registration of ["full", "closed"]) assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
    for (const other of [{ ...raw, date: date.replace("2026", "2027") }, { ...raw, venue: "Another museum" }]) assert.equal(applyVerifiedEventFacts(other), other);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
});

test("ICA exhibition blurbs describe the displayed work without inventing newness or inherited objects", async () => {
  const cases = [
    { url: "https://www.icasanjose.org/current-exhibitions/wearecaliforniaartists/", end: "2026-11-14", pattern: /sculptures by Wanxin Zhang.*Diane Ding/, bad: /new work/i },
    { url: "https://www.icasanjose.org/current-exhibitions/gregito-togiveandtake/", end: "2027-02-21", pattern: /paintings, sculptures, and video installation about family, sacrifice, and inheritance/, bad: /inherited objects/i },
  ];
  for (const example of cases) {
    for (const date of ["2026-10-26", example.end]) {
      const raw = { date, url: example.url, ongoing: true, time: null, cost: "free", blurb: "See new work and inherited objects." };
      const corrected = applyVerifiedEventFacts(raw);
      assert.match(corrected.blurb, example.pattern);
      assert.doesNotMatch(corrected.blurb, example.bad);
      for (const field of ["date", "url", "ongoing", "time", "cost"]) assert.equal(corrected[field], raw[field], field);
      assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
      const events = [{ ...raw }];
      await resolveEventBlurbs(events, { enabled: false });
      assert.match(events[0].blurb, example.pattern);
    }
    const expired = { date: "2027-02-22", url: example.url, blurb: "A different exhibition." };
    assert.equal(applyVerifiedEventFacts(expired), expired);
  }
});

test("Montalvo's dated free showcase and student performance survive sparse refreshes and cached copy", async () => {
  const showcase = {
    date: "2026-11-01", url: "https://my.montalvoarts.org/3248/3250",
    title: "4th Lowrider Art Showcase", cost: "paid", kidFriendly: false,
    time: "1:00 PM", endTime: null, registration: "full",
  };
  const free = applyVerifiedEventFacts(showcase);
  assert.equal(free.cost, "free");
  assert.equal(free.kidFriendly, true);
  assert.match(free.attendanceNote, /No parking at Montalvo.*West Valley College/);
  assert.equal(free.registration, "full");
  assert.equal(free.time, showcase.time);
  const performance = {
    date: "2026-11-04", url: "https://my.montalvoarts.org/overview/3066",
    title: "Mosaic America (Grade K-8)", description: "Mosaic America",
    blurb: "Make mosaic art at Montalvo.", kidFriendly: false,
    time: "9:30 AM", endTime: null, cost: null, registration: "closed",
  };
  const corrected = applyVerifiedEventFacts(performance);
  assert.equal(corrected.cost, "paid", "the exact student ticket page charges admission");
  assert.equal(corrected.kidFriendly, true);
  assert.match(corrected.description, /music, dance and storytelling/);
  assert.match(corrected.blurb, /Mosaic America perform/);
  assert.doesNotMatch(corrected.blurb, /make mosaic/i);
  for (const field of ["date", "url", "time", "endTime", "registration"]) {
    assert.equal(corrected[field], performance[field], field);
  }
  for (const raw of [showcase, performance]) {
    const otherYear = { ...raw, date: raw.date.replace("2026", "2027") };
    assert.equal(applyVerifiedEventFacts(otherYear), otherYear);
    const otherUrl = { ...raw, url: "https://my.montalvoarts.org/overview/other" };
    assert.equal(applyVerifiedEventFacts(otherUrl), otherUrl);
    assert.deepEqual(applyVerifiedEventFacts(applyVerifiedEventFacts(raw)), applyVerifiedEventFacts(raw));
  }
  const events = [{ ...performance }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.match(events[0].blurb, /Mosaic America perform/);
  assert.equal(events[0].registration, "closed");
});

test("dated Meetup attendance terms retain RSVPs, deadlines, contributions and full states", async () => {
  const cases = [
    { date: "2026-11-13", url: "https://www.meetup.com/bhajanclubbingjamming/events/316961984/", note: /Confirm attendance.*Meetup/ },
    { date: "2026-12-03", url: "https://www.meetup.com/baypiggies/events/317138013/", note: /RSVP.*Wednesday, December 2/ },
    { date: "2026-10-31", url: "https://www.meetup.com/bay-area-hiking-walking-wellness-club/events/316656187/", note: /\$5–\$20.*non-contributors/ },
  ];
  for (const example of cases) {
    const raw = { date: example.date, url: example.url, time: "7:00 PM", cost: null, registration: "none", registrationClosesBy: "2026-12-03T07:59:00.000Z" };
    const corrected = applyVerifiedEventFacts(raw);
    assert.equal(requiresAdvanceRegistration(corrected), true);
    assert.match(corrected.attendanceNote, example.note);
    assert.equal(corrected.time, raw.time);
    assert.equal(corrected.registrationClosesBy, raw.registrationClosesBy);
    if (example.date === "2026-10-31") assert.equal(corrected.cost, "paid");
    else assert.equal(corrected.cost, null);
    for (const registration of ["full", "closed", REGISTRATION_APPOINTMENT]) {
      assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
    }
    const other = { ...raw, date: raw.date.replace("2026", "2027") };
    assert.equal(applyVerifiedEventFacts(other), other);
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].registration, "required");
    assert.match(events[0].attendanceNote, example.note);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
});

test("Sunnyvale's October newsletter retains three explicit registration requirements", () => {
  for (const [date, sourceId] of [["2026-10-26", "17153875"], ["2026-10-27", "17731808"], ["2026-10-28", "17178520"]]) {
    const raw = { date, url: `https://sunnyvale.libcal.com/event/${sourceId}`, time: "6:30 PM" };
    const corrected = applyVerifiedEventFacts(raw);
    assert.equal(requiresAdvanceRegistration(corrected), true);
    assert.equal(corrected.time, raw.time);
    assert.match(corrected.attendanceNote, /Registration is required/);
    assert.equal(applyVerifiedEventFacts({ ...raw, registration: "full" }).registration, "full");
    const otherDate = { ...raw, date: "2027-10-26" };
    assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  }
  const dropIn = { date: "2026-11-01", url: "https://sunnyvale.libcal.com/event/17715593" };
  assert.equal(applyVerifiedEventFacts(dropIn), dropIn);
});

test("dated Meetup fees preserve availability and distinguish watching from participating", async () => {
  const cases = [
    { date: "2026-10-29", url: "https://www.meetup.com/downtowners20-40s/events/317104221/", note: /\$5 cover for dancing/, cost: "low" },
    { date: "2026-10-27", url: "https://www.meetup.com/southbayimprovfun/events/317056442/", note: /Watching is free.*\$12.*\$15.*Nobody is turned away/ },
    { date: "2026-11-07", url: "https://www.meetup.com/bay-area-hiking-walking-wellness-club/events/316788593/", note: /approval.*do not walk in.*\$5–\$20.*non-contributors/, cost: "paid" },
  ];
  for (const fixture of cases) {
    const raw = { date: fixture.date, url: fixture.url, title: "Source title", registration: "full", cost: null, time: "6:00 PM" };
    const corrected = applyVerifiedEventFacts(raw);
    assert.equal(corrected.registration, "full", "fees never reopen a full occurrence");
    assert.equal(corrected.time, raw.time);
    assert.match(corrected.attendanceNote, fixture.note);
    if (fixture.cost) assert.equal(corrected.cost, fixture.cost);
    else assert.equal(corrected.cost, null, "mixed watching/participation terms do not establish one ticket price");
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    assert.equal(applyVerifiedEventFacts({ ...raw, date: "2027-11-07" }).attendanceNote, undefined);
  }
});

test("Mantra Room cached copy retains the verified timing uncertainty", async () => {
  const event = { date: "2026-11-03", url: "https://www.meetup.com/san-jose-diet-meetup-group/events/316989193/",
    title: "Yoga of Sound", venue: "Mantra Room", time: "6:00 PM", endTime: "7:15 PM",
    attendanceStatus: "needs-confirmation", attendanceNote: "Header: 6–7:15 PM; description: 7–8:30 PM.",
    blurb: "Join a confirmed Tuesday session." };
  const events = [event];
  await resolveEventBlurbs(events, { enabled: false });
  assert.match(events[0].blurb, /confirm the conflicting session times/i);
  assert.equal(requiresAttendanceConfirmation(events[0]), true);
  const resolved = { ...event, attendanceStatus: undefined, attendanceNote: undefined };
  assert.equal(applyVerifiedEventFacts(resolved), resolved);
});

test("Klara movie outing keeps its tentative screening and ticket requirement through publication", async () => {
  const raw = {
    id: "meetup-a0a5d96a2e845f6d", date: "2026-11-08",
    title: "Book & Movie: Klara and the Sun - Nov 8, 2026", source: "Meetup",
    url: "https://www.meetup.com/interrobang/events/316773298/",
    time: "3:00 PM", endTime: "4:30 PM", venue: "AMC Mercado 20",
    address: "3111 Mission College Blvd, Santa Clara, CA 95054, USA", city: "santa-clara",
    cost: null, registration: "none",
    blurb: "Meet the book club at AMC Mercado 20 on Sunday afternoon.",
  };
  const original = structuredClone(raw);
  const corrected = applyVerifiedEventFacts(raw);
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.registration, "required");
  assert.equal(requiresAttendanceConfirmation(corrected), true);
  assert.match(corrected.attendanceNote, /time and cinema are tentative/i);
  assert.match(corrected.attendanceNote, /RSVP.*pay.*ticket/i);
  assert.match(corrected.costNote, /price.*not published/i);
  assert.match(corrected.blurb, /tentative/i);
  for (const field of ["date", "time", "endTime", "venue", "address", "city", "url"]) {
    assert.equal(corrected[field], raw[field], field);
  }
  assert.deepEqual(raw, original);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  for (const registration of ["full", "closed", REGISTRATION_APPOINTMENT]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  for (const other of [
    { ...raw, date: "2027-11-08" },
    { ...raw, url: raw.url.replace("316773298", "316773299") },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].registration, "required");
  assert.equal(requiresAttendanceConfirmation(events[0]), true);
  assert.match(events[0].blurb, /tentative/i);
});

test("Pumpkin, Pasta & Prosecco retains its dated advance-payment requirement", async () => {
  const raw = {
    id: "meetup-343d8f816cdc482b", date: "2026-10-25",
    title: "Pumpkin, Pasta & Prosecco", source: "Meetup",
    url: "https://www.meetup.com/silicon-valley-women-social-circle-45/events/316877918/",
    time: "2:00 PM", endTime: "5:00 PM", venue: "Santa Teresa & Lean",
    address: "San Jose, CA 95123, USA", city: "san-jose",
    cost: null, registration: "none",
    blurb: "Meet fellow Silicon Valley Women's Social Club members for pasta, pumpkin treats, and prosecco.",
  };
  const original = structuredClone(raw);
  const corrected = applyVerifiedEventFacts(raw);
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.costNote, "$45 per person");
  assert.equal(corrected.registration, "required");
  assert.match(corrected.attendanceNote, /payment.*confirm.*spot/i);
  assert.match(corrected.attendanceNote, /\$45 per person/);
  assert.match(corrected.attendanceNote, /exact location/i);
  assert.equal(requiresAdvanceRegistration(corrected), true);
  for (const field of ["date", "time", "endTime", "venue", "address", "city", "url", "blurb"]) {
    assert.equal(corrected[field], raw[field], field);
  }
  assert.deepEqual(raw, original, "do not mutate source records");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  for (const registration of ["full", "closed", REGISTRATION_APPOINTMENT]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  for (const other of [
    { ...raw, date: "2027-10-25" },
    { ...raw, url: raw.url.replace("316877918", "316877919") },
  ]) assert.equal(applyVerifiedEventFacts(other), other, "terms belong only to this occurrence");
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].registration, "required", "publication retains the payment gate");
  assert.equal(events[0].costNote, "$45 per person");
});

test("Picchetti spelling requires the verified venue identity and survives cached copy", async (t) => {
  const raw = {
    id: "meetup-2da20825a6089915", date: "2026-10-31",
    title: "Pichetti Ranch with Dish N Dash & Ice cream @ Icicles",
    venue: "Pichetti Ranch & Winery", address: "13100 Montebello Road, Cupertino",
    city: "cupertino", time: "9:30 AM", endTime: "12:00 PM",
    registration: "full", cost: null, description: "Meetup event by South Bay 50+ Social Hikers.",
    blurb: "Hike at Pichetti Ranch & Winery.",
  };
  const original = structuredClone(raw);
  const corrected = applyVerifiedEventFacts(raw);
  assert.deepEqual(corrected, {
    ...raw, title: raw.title.replace("Pichetti", "Picchetti"),
    venue: "Picchetti Ranch & Winery", blurb: "Hike at Picchetti Ranch & Winery.",
  });
  assert.deepEqual(raw, original);
  assert.equal(applyVerifiedEventFacts(corrected), corrected);
  for (const other of [
    { ...raw, city: "san-jose" }, { ...raw, address: "13101 Montebello Road, Cupertino" },
    { ...raw, address: "" }, { ...raw, venue: "Another Ranch" }, { ...raw, virtual: true },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
  const cache = { byKey: { [eventBlurbCacheKey(corrected)]: { blurb: raw.blurb } } };
  const originalRead = fs.readFileSync;
  t.mock.method(fs, "readFileSync", (path, ...args) =>
    String(path).endsWith("event-blurb-cache.json") ? JSON.stringify(cache) : originalRead(path, ...args));
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
  const events = [{ ...corrected, blurb: undefined }];
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.equal(stats.cache_hits, 1);
  assert.equal(events[0].blurb, "Hike at Picchetti Ranch & Winery.");
  assert.equal(events[0].registration, "full");
});

test("Sunnyvale pub listings retain the operator's Fibbar MaGees spelling and attendance facts", () => {
  const raw = {
    date: "2026-10-26", title: "Bate Papo at Fibbar Magee's",
    venue: "Fibbar Magee's", city: "sunnyvale", address: "156 S Murphy Ave, Sunnyvale",
    url: "https://www.meetup.com/example/events/317000000/",
    time: "6:00 PM", endTime: "9:00 PM", cost: null, registration: "full",
    description: "Meet for conversation at Fibbar Magee’s.",
    blurb: "Practice Brazilian Portuguese conversation at Fibbar Magee's.",
  };
  const original = structuredClone(raw);
  const expected = {
    ...raw, title: "Bate Papo at Fibbar MaGees", venue: "Fibbar MaGees",
    description: "Meet for conversation at Fibbar MaGees.",
    blurb: "Practice Brazilian Portuguese conversation at Fibbar MaGees.",
  };
  assert.deepEqual(applyVerifiedEventFacts(raw), expected);
  assert.deepEqual(raw, original, "the source object remains untouched");
  assert.equal(applyVerifiedEventFacts(expected), expected, "the canonical spelling is stable");
  for (const other of [
    { ...raw, city: "san-jose" },
    { ...raw, address: "157 S Murphy Ave, Sunnyvale" },
    { ...raw, address: "" },
    { ...raw, venue: "Another Pub" },
    { ...raw, venue: "Fibbar Magee's Annex" },
    { ...raw, virtual: true },
  ]) assert.equal(applyVerifiedEventFacts(other), other, "a venue name alone cannot establish the business identity");
});

test("a cached pub blurb cannot restore the misspelled venue name after publication", async (t) => {
  const raw = {
    id: "fibbar-cache-regression", date: "2026-10-26", title: "Language Conversation",
    venue: "Fibbar MaGees", city: "sunnyvale", address: "156 S Murphy Ave, Sunnyvale",
    time: "6:00 PM", endTime: "9:00 PM", cost: null, registration: "required",
    description: "Meet for language conversation.", url: "https://example.org/conversation",
  };
  const key = eventBlurbCacheKey(raw);
  const cache = { byKey: { [key]: { blurb: "Practice conversation at Fibbar Magee's." } } };
  const originalRead = fs.readFileSync;
  t.mock.method(fs, "readFileSync", (path, ...args) =>
    String(path).endsWith("event-blurb-cache.json") ? JSON.stringify(cache) : originalRead(path, ...args));
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
  const events = [{ ...raw }];
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.equal(stats.cache_hits, 1);
  assert.equal(stats.generated, 0);
  assert.deepEqual(events[0], { ...raw, blurb: "Practice conversation at Fibbar MaGees." });
});

test("Cupertino open-house occurrences disclose the city's conflicting winter hours", async () => {
  const raw = {
    title: "Environmental Education Center Open House", venue: "McClellan Ranch Preserve",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/McClellan-Events/Environmental-Education-Center-Open-House",
    time: "12:00 PM", endTime: "4:00 PM", cost: "free",
    description: "Drop by the Environmental Education Center (EEC) at McClellan Ranch Preserve every Saturday from 11 a.m. to 3 p.m. for family fun and discovery.",
    blurb: "Meet animal ambassadors and try nature-focused hands-on activities alongside park rangers.",
  };
  for (const date of ["2026-11-07", "2026-11-14", "2026-11-21", "2026-11-28", "2026-12-05", "2026-12-12", "2026-12-19"]) {
    const input = { ...raw, date };
    const corrected = applyVerifiedEventFacts(input);
    assert.equal(corrected.attendanceStatus, "needs-confirmation");
    assert.match(corrected.attendanceNote, /noon–4 PM/);
    assert.match(corrected.attendanceNote, /11 AM–3 PM/);
    assert.match(corrected.attendanceNote, /confirm.*hours/i);
    assert.equal(requiresAttendanceConfirmation(corrected), true);
    for (const field of Object.keys(input)) assert.deepEqual(corrected[field], input[field], field);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    const events = [{ ...input }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].attendanceStatus, "needs-confirmation", "the publication path retains the conflict");
  }
  for (const other of [
    { ...raw, date: "2026-10-31" },
    { ...raw, date: "2027-11-07" },
    { ...raw, date: "2026-11-08" },
    { ...raw, date: "2026-11-07", url: "https://www.cupertino.gov/another-event" },
    { ...raw, date: "2026-11-07", time: "11:00 AM", endTime: "3:00 PM" },
    { ...raw, date: "2026-11-07", description: "Drop by every Saturday from noon to 4 p.m." },
    { ...raw, date: "2026-11-07", description: "Drop by every Saturday for family fun and discovery." },
  ]) assert.equal(applyVerifiedEventFacts(other), other, "resolved or unrelated records do not acquire a warning");
});

test("the Saratoga dinner title uses its verified La Fondue venue name without reopening attendance", () => {
  const raw = {
    date: "2026-11-13", title: "Fine Dining & Conversation in La Foundue, Saratoga",
    venue: "La Fondue", registration: "full", time: "6:00 PM", endTime: "8:00 PM",
    url: "https://www.meetup.com/i-wanna-do-it-but-not-alone/events/316965375/",
  };
  const corrected = applyVerifiedEventFacts(raw);
  assert.equal(corrected.title, "Fine Dining & Conversation in La Fondue, Saratoga");
  assert.equal(corrected.registration, "full");
  for (const field of ["date", "venue", "registration", "time", "endTime", "url"]) assert.equal(corrected[field], raw[field]);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  for (const other of [
    { ...raw, date: "2027-11-13" },
    { ...raw, venue: "Another Restaurant" },
    { ...raw, url: "https://www.meetup.com/another-event/" },
    { ...raw, title: "An unrelated event in Saratoga" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("Monster Mash discloses conflicting city prices and retains mandatory child registration", () => {
  const event = {
    date: "2026-10-24", title: "Monster Mash", venue: "Quinlan Community Center",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Monster-Mash/Monster-Mash-Event",
    time: "5:00 PM", endTime: "8:00 PM", cost: "low", costNote: "From $17",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.registration, "required");
  assert.equal(corrected.attendanceStatus, "needs-confirmation");
  assert.doesNotMatch(corrected.costNote, /\$\s*\d/, "conflicting figures cannot become a JSON-LD price floor");
  assert.match(corrected.attendanceNote, /\$22.*\$26.*\$23.*\$28/);
  assert.match(corrected.attendanceNote, /confirm.*pricing/i);
  assert.match(corrected.attendanceNote, /children must register/i);
  assert.match(corrected.attendanceNote, /adults do not.*register/i);
  for (const field of ["date", "title", "venue", "url", "time", "endTime", "cost"]) {
    assert.equal(corrected[field], event[field]);
  }
  assert.equal(applyVerifiedEventFacts({ ...event, date: "2027-10-24" }).costNote, "From $17");
  for (const registration of ["full", "closed", "appointment-only"]) {
    assert.equal(applyVerifiedEventFacts({ ...event, registration }).registration, registration);
  }
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
});

test("Cupertino's Signing Santa keeps separate adult and child booking fees", async () => {
  const raw = {
    id: "a2b447b7251a", date: "2026-12-12", title: "Signing Santa",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Signing-Santa/Signing-Santa-Event",
    venue: "Quinlan Community Center", time: "10:00 AM", endTime: "12:00 PM", cost: null,
    description: "Meet a Santa who understands sign language. Registration opens in late July.",
    blurb: "Meet a sign-language-fluent Santa with an on-site interpreter.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].cost, "low");
  assert.equal(events[0].costNote, "Adults $5.23 resident / $7.32 nonresident. Children $10.45 resident / $13.59 nonresident.");
  assert.equal(events[0].registration, "required");
  assert.match(events[0].attendanceNote, /register adults and children separately/i);
  assert.match(events[0].attendanceNote, /every attending child and adult/i);
  assert.equal(events[0].description, "Meet a Santa who understands sign language.");
  const updated = { ...raw, description: "Registration closes December 10." };
  assert.equal(applyVerifiedEventFacts(updated).description, updated.description);
  for (const field of ["id", "title", "date", "time", "endTime", "venue", "url", "blurb"]) {
    assert.equal(events[0][field], raw[field]);
  }
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const registration of ["full", "closed", "appointment-only"]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  for (const other of [
    { ...raw, date: "2027-12-12" },
    { ...raw, url: "https://www.cupertino.gov/Parks-Recreation/Events/another-event" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("Cupertino winter events keep signup rules through calendar refresh and copy editing", () => {
  for (const [date, slug, cost, prices, requirement] of [
    ["2027-01-23", "Cupertino-Spelling-Bee", "low", ["$5.23", "$6.53", "$20.90"],
      /Spectators must register in advance.*No signup at the door.*live in Cupertino/],
    ["2027-02-13", "Sweetheart-Social", "paid", ["$5.23", "$7.32", "$15.68", "$19.86"],
      /Adults and children must register separately and attend together.*under 2.*registered child/],
  ]) {
    const url = "https://www.cupertino.gov/Parks-Recreation/Events/" + slug;
    const source = { date, url: url + "/" + slug + "-Event", source: "City of Cupertino", cost: null };
    const refresh = event => polishReviewedEventCopy(applyVerifiedEventFacts(event));
    for (const prompt of ["Register Registration will open with winter activity registration.",
      "Registration will open with winter activity registration.", "Sign up when winter activity registration opens."]) {
      const raw = { ...source, description: "Join us. " + prompt, attendanceNote: "Bring your confirmation." };
      const fixed = refresh(raw);
      assert.equal(fixed.description, "Join us.");
      assert.equal(fixed.registration, "required");
      assert.equal(fixed.cost, cost);
      assert.match(fixed.attendanceNote, /^Bring your confirmation\./);
      assert.match(fixed.attendanceNote, requirement);
      assert.deepEqual(fixed.attendanceNote.match(/\$[\d.]+\d/g), prices);
      assert.deepEqual(refresh(fixed), fixed);
      assert.deepEqual(refresh({ ...raw, url }), { ...fixed, url });
      for (const registration of ["closed", "full", "appointment-only"]) {
        assert.equal(refresh({ ...raw, registration }).registration, registration);
      }
      for (const other of [{ ...raw, date: "2028-01-23" }, { ...raw, url: url + "/unrelated" }]) {
        assert.deepEqual(applyVerifiedEventFacts(other), other);
      }
    }
    const revised = { ...source, description: "Registration closes on Friday.", cost: "paid", costNote: "$25" };
    const updated = refresh(revised);
    assert.equal(updated.description, revised.description);
    assert.equal(updated.cost, revised.cost);
    assert.equal(updated.costNote, revised.costNote);
    assert.doesNotMatch(updated.attendanceNote, /\$/);
  }
});

test("the spelling bee uses the national competition's name on fresh and retained listings", () => {
  const event = {
    date: "2027-01-23", source: "City of Cupertino",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Cupertino-Spelling-Bee/Cupertino-Spelling-Bee-Event",
  };
  const original = "The Cupertino Spelling Bee is an annual contest for Cupertino students in grades 2-5, and is organized by the Cupertino Parks and Recreation Department and the Cupertino Youth Activity Board. Please note: The Cupertino Spelling Bee is not affiliated with the National Scripps Spelling Bee and we cannot sponsor or send winners to the National Spelling Bee.";
  const fresh = polishReviewedEventCopy(applyVerifiedEventFacts({ ...event, description: original }));
  assert.match(fresh.description, /organize this annual contest.*Scripps National Spelling Bee/);
  const retained = { ...fresh, description: fresh.description.replace("Scripps National", "National Scripps") };
  assert.deepEqual(applyVerifiedEventFacts(retained), fresh);
});

test("Midpen's sold-out hike only changes the December 13 occurrence", () => {
  const hike = {
    date: "2026-12-13",
    title: "Tails & Twilight Trails",
    source: "Midpen Open Space",
    url: "https://www.openspace.org/events/guided-activities/tails-twilight-trails-4",
    registration: "required",
  };
  const reviewed = applyVerifiedEventFacts(hike);
  assert.equal(reviewed.registration, "full");
  assert.match(reviewed.attendanceNote, /sold out/i);
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  const later = { ...hike, date: "2027-02-21", url: hike.url.replace(/-4$/, "-5") };
  assert.equal(applyVerifiedEventFacts(later), later);
});

test("History Park's Halloween Haunt cannot acquire unverified program details from cached copy", async () => {
  const raw = {
    id: "cd1a5ce49cb4", date: "2026-10-24", title: "Children's Halloween Haunt 2026",
    url: "https://historysanjose.org/event/childrens-halloween-haunt/",
    venue: "History Park", time: "2:00 PM", endTime: "6:30 PM", cost: null, description: "",
    blurb: "Trick-or-treat through a kid-friendly haunted experience with costumed characters and interactive scares.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].blurb, "Visit History Park for Children's Halloween Haunt.");
  for (const field of ["id", "title", "date", "time", "endTime", "venue", "url", "description", "cost"]) {
    assert.equal(events[0][field], raw[field]);
  }
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  assert.equal(applyVerifiedEventFacts({
    ...raw, url: "https://fareharbor.com/embeds/book/historysanjose/items/314582/?full-items=yes&flow=583745",
  }).blurb, events[0].blurb);
  for (const other of [
    { ...raw, date: "2027-10-24" },
    { ...raw, url: "https://historysanjose.org/event/another-haunt/" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("NUMU's Reawakening Community Day retains free admission and required registration after refresh", async () => {
  const raw = {
    id: "inbound-ca3dae2b2f8933c8", date: "2026-11-07",
    title: "Reawakening Community Day at NUMU", venue: "New Museum Los Gatos",
    url: "https://www.numulosgatos.org/events/reawakening",
    time: "12:00 PM", endTime: "4:00 PM", cost: null,
    description: "Family-friendly celebration of the museum's Reawakening exhibitions on Muwekma Ohlone culture.",
    blurb: "Join families at NUMU for activities inspired by the Reawakening exhibitions.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].cost, "free");
  assert.equal(events[0].registration, "required");
  assert.match(events[0].attendanceNote, /free with registration/i);
  for (const field of ["id", "title", "date", "time", "endTime", "venue", "url", "description", "blurb"]) {
    assert.equal(events[0][field], raw[field]);
  }
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const registration of ["full", "closed", "appointment-only"]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  for (const other of [
    { ...raw, date: "2027-11-07" },
    { ...raw, url: "https://www.numulosgatos.org/events/another-community-day" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("Alviso's Math Festival discloses the source's conflicting duration until it is resolved", async () => {
  const raw = {
    date: "2026-10-25", title: "Math Festival", venue: "Alviso Library",
    url: "https://sjpl.bibliocommons.com/events/69c19013e2a2952aed0a154b",
    time: "3:00 PM", endTime: "4:00 PM", cost: "free",
    description: "The festival will be open for 1.5 hours, during which time kids can explore at their own pace.",
    blurb: "Solve hands-on math puzzles and games at the Julia Robinson Math Festival.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(requiresAttendanceConfirmation(events[0]), true);
  assert.match(events[0].attendanceNote, /3–4 PM.*1\.5 hours.*Confirm the end time/i);
  for (const field of Object.keys(raw)) assert.equal(events[0][field], raw[field]);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const revised of [
    { ...raw, date: "2026-11-01" },
    { ...raw, url: "https://sjpl.bibliocommons.com/events/another-festival" },
    { ...raw, endTime: "4:30 PM" },
    { ...raw, time: "2:30 PM" },
    { ...raw, description: "The festival will be open for 1 hour." },
  ]) assert.deepEqual(applyVerifiedEventFacts(revised), revised);
});

test("Stanford's Muslim on Campus panel retains free admission and required signup", async () => {
  const raw = {
    date: "2026-10-26", title: "Being Muslim on Campus", venue: "Raikes Building",
    url: "https://events.stanford.edu/event/being-muslim-on-campus",
    time: "4:00 PM", endTime: "6:00 PM", cost: null, blurb: "Hear a panel discuss Abiya Ahmed's book.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].cost, "free");
  assert.equal(requiresAdvanceRegistration(events[0].registration), true);
  assert.match(events[0].attendanceNote, /register.*Stanford/i);
  for (const field of ["date", "time", "endTime", "venue", "blurb"]) assert.equal(events[0][field], raw[field]);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const other of [{ ...raw, date: "2026-11-02" }, { ...raw, url: "https://example.test/other" }]) {
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("the dated Matthieu Rey lecture preserves free admission without inferring a signup requirement", () => {
  const raw = {
    date: "2026-10-26", title: "The Golden Age | Matthieu Rey", cost: null,
    url: "https://events.stanford.edu/event/the-golden-age-or-the-dark-time-of-the-plots",
    time: "4:00 PM", endTime: "5:30 PM", venue: "Encina Commons",
  };
  assert.deepEqual(applyVerifiedEventFacts(raw), { ...raw, cost: "free" });
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2026-11-02" }), { ...raw, date: "2026-11-02" });
});

test("SCU's Child Studies summit keeps its source-published 5 PM end and family category", () => {
  const raw = {
    date: "2026-10-24", title: "Child Studies Legislative Summit", category: "family", kidFriendly: true,
    url: "https://events.scu.edu/arts-and-sciences/event/521019-child-studies-legislative-summit",
    time: "2:00 PM", endTime: null, venue: "Alumni Science Hall", cost: "",
  };
  assert.deepEqual(applyVerifiedEventFacts(raw), { ...raw, endTime: "5:00 PM" });
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2026-10-25" }), { ...raw, date: "2026-10-25" });
});

test("the sugar-skull workshop keeps making and decorating on their separate dates", async () => {
  const raw = {
    date: "2026-10-25", title: "Make & Decorate Sugar Skulls",
    url: "https://sjpl.bibliocommons.com/events/6ad39fc229c3d60033309963",
    venue: "Biblioteca Latinoamericana Library", time: "11:00 AM", endTime: "12:30 PM",
    cost: "free",
    description: "Participants will not be able to finish their skulls in one session and should plan to return for the second session to decorate skulls. Session 1: Sunday, October 25, 11:00 AM - 12:30 PM; Session 2: Sunday, November 1, 11:00 AM - 12:30 PM.",
    blurb: "Make and decorate your own sugar skull for Dia de los Muertos Sunday morning.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.match(events[0].blurb, /Begin making a sugar skull.*return November 1 to decorate it/);
  for (const field of ["date", "time", "endTime", "venue", "cost", "description"]) {
    assert.equal(events[0][field], raw[field]);
  }
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const other of [
    { ...raw, date: "2026-11-01" },
    { ...raw, url: "https://sjpl.bibliocommons.com/events/another-workshop" },
    { ...raw, description: "Make and decorate a sugar skull in this single-session workshop." },
  ]) assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("SJSU's November mariachi celebration retains its published admission and end time", async () => {
  const raw = {
    date: "2026-11-01", title: "SJSU CommUniverCity Community Event: Día de los Muertos Celebration",
    url: "https://events.sjsu.edu/event/mariachi-band-performance-dia-de-los-angelitos",
    venue: "Student Union Theater", time: "3:00 PM", endTime: null, category: "arts", cost: null,
    blurb: "Learn about the history, culture and art form of Mariachi music at SJSU's Día de los Muertos celebration in the Student Union Theater.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].category, "music");
  assert.equal(events[0].endTime, "5:00 PM");
  assert.equal(events[0].cost, "free");
  for (const field of ["date", "time", "venue", "blurb"]) assert.equal(events[0][field], raw[field]);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  const anotherDate = { ...raw, date: "2027-11-01" };
  assert.deepEqual(applyVerifiedEventFacts(anotherDate), anotherDate);
});

test("SJSU's dated Candlelight concert retains its music category and published end", async () => {
  const raw = {
    date: "2026-10-30", title: "Candlelight - A Haunted Evening of Halloween Classics",
    url: "https://events.sjsu.edu/event/candlelight-a-haunted-evening-of-halloween-classics",
    venue: "Hammer Theatre Center", time: "6:30 PM", endTime: null, category: "arts",
    blurb: "Hear Halloween classics at the Hammer Theatre Center.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].category, "music");
  assert.equal(events[0].endTime, "7:30 PM");
  for (const field of ["date", "time", "venue", "blurb"]) assert.equal(events[0][field], raw[field]);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  const anotherDate = { ...raw, date: "2027-10-30" };
  assert.deepEqual(applyVerifiedEventFacts(anotherDate), anotherDate);
});

test("the Halloween meal volunteer occurrence discloses its conflicting source schedules", async () => {
  const raw = {
    date: "2026-10-31", title: "Halloween: Cook & Share a Vegan Meal with Someone in Need",
    url: "https://www.meetup.com/san-jose-diet-meetup-group/events/316878539/",
    venue: "Mantra Room", time: "3:00 PM", endTime: "6:30 PM", registration: "none",
    blurb: "Cook and share a vegan meal at the Mantra Room on a Saturday afternoon.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(requiresAttendanceConfirmation(events[0]), true);
  assert.match(events[0].attendanceNote, /cooking begins at 5 PM.*6:30–8 PM.*conflicts with the event header/);
  assert.doesNotMatch(events[0].attendanceNote, /header lists 3–7 PM/);
  assert.match(events[0].blurb, /confirm the volunteer schedule/i);
  for (const field of ["date", "time", "endTime", "venue", "registration"]) assert.equal(events[0][field], raw[field]);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  const anotherDate = { ...raw, date: "2026-11-07" };
  assert.deepEqual(applyVerifiedEventFacts(anotherDate), anotherDate);
});

test("a warned drum-circle occurrence cannot regain a definite park through cached copy", async () => {
  const raw = {
    date: "2026-11-14", title: "Community Drum Circle",
    url: "https://www.meetup.com/connected-through-music/events/317105031/",
    venue: "John D. Morgan Park", address: "540 West Rincon Avenue, Campbell",
    time: "3:30 PM", endTime: "5:00 PM", attendanceStatus: "needs-confirmation",
    attendanceNote: "The organizer's venue field lists John D. Morgan Park in Campbell, while its description refers to Baylands Park. Confirm the meeting location with the organizer before going.",
    blurb: "Join a community drum circle at John D. Morgan Park on a Saturday afternoon.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.match(events[0].blurb, /confirm the meeting location/i);
  assert.doesNotMatch(events[0].blurb, /John D\. Morgan|Baylands/);
  for (const field of ["venue", "address", "time", "endTime", "attendanceNote"]) assert.equal(events[0][field], raw[field]);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  const consistent = { ...raw };
  delete consistent.attendanceStatus;
  delete consistent.attendanceNote;
  assert.deepEqual(applyVerifiedEventFacts(consistent), consistent);
});

test("the running group's Alameda meeting point uses Voyager's current branch name", async () => {
  const raw = {
    date: "2026-10-31", title: "Run+Walk Meet-up - All Speeds Welcome!",
    venue: "Mission City Coffee Roasting Co", address: "2221 The Alameda, Santa Clara",
    url: "https://www.meetup.com/santa-clara-running-group/events/316904074/",
    time: "9:00 AM", blurb: "Meet other runners and walkers at Mission City Coffee Roasting Co.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].venue, "Voyager Craft Coffee");
  assert.match(events[0].blurb, /Voyager Craft Coffee/);
  assert.doesNotMatch(events[0].blurb, /Mission City/);
  assert.equal(events[0].address, raw.address);
  assert.equal(events[0].time, raw.time);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const other of [{ ...raw, date: "2026-11-07" }, { ...raw, address: "Another branch" }]) {
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

for (const occurrence of [
  { date: "2027-04-03", title: "Jack West: Guitars on Life", venue: "The Studio", time: "7:00 PM",
    url: "https://live.stanford.edu/events/26-27season/studio/jack-west-guitars-on-life/", category: "community" },
  { date: "2027-04-16", title: "Peter Asher: Songs and Stories", venue: "Carriage House", time: "7:30 PM",
    url: "https://montalvoarts.org/experience/carriage-house-concerts/peter-asher-songs-and-stories/", category: "arts" },
]) {
  test(`${occurrence.title} retains its organizer-verified concert category`, async () => {
    const raw = { ...occurrence, description: "", blurb: "See the performance." };
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].category, "music");
    assert.equal(events[0].date, raw.date);
    assert.equal(events[0].time, raw.time);
    assert.equal(events[0].blurb, raw.blurb);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2028-04-03" }), { ...raw, date: "2028-04-03" });
    const other = { ...raw, title: "An unrelated concert", venue: "Another theatre", url: "https://example.test/other" };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  });
}

test("dated concert details survive the sparse newsletter listings", () => {
  const stanford = {
    id: "inbound-46189d1f46f2ac9d", date: "2027-04-03", title: "Jack West: Guitars on Life",
    venue: "The Studio", time: "7:00 PM", url: "https://stanfordlive.stanford.edu",
    description: "Jack West performs Guitars On Life.",
  };
  const stanfordResult = applyVerifiedEventFacts(stanford);
  assert.equal(stanfordResult.time, "7:00 PM");
  assert.match(stanfordResult.description, /James Nash.*7 PM and 9 PM/);
  assert.equal(applyVerifiedEventFacts({ ...stanford, date: "2027-04-04" }).description, stanford.description);

  const montalvo = {
    date: "2027-04-18", title: "Saint Michael Trio: Saint Mike Has a Problem",
    url: "https://my.montalvoarts.org/3291/3293?promo=", time: null,
    description: "The newsletter gives no start time.",
  };
  const montalvoResult = applyVerifiedEventFacts(montalvo);
  assert.equal(montalvoResult.time, "3:00 PM");
  assert.equal(montalvoResult.cost, "paid");
  assert.equal(montalvoResult.category, "music");
  assert.equal(montalvoResult.venue, "Historic Villa at Montalvo Arts Center");
  assert.equal(montalvoResult.url, "https://my.montalvoarts.org/3291/3293");
  assert.doesNotMatch(montalvoResult.description, /newsletter|no start time/);
  assert.deepEqual(applyVerifiedEventFacts(montalvoResult), montalvoResult);
  const nextDay = { ...montalvo, date: "2027-04-19" };
  assert.deepEqual(applyVerifiedEventFacts(nextDay), nextDay);
});

test("Witchy Walk-A-Bout keeps the chamber's dated source and explicit free admission", () => {
  const raw = {
    id: "inbound-7183ea81af4fa0f4", date: "2026-10-31", title: "Witchy Walk-A-Bout",
    venue: "Saratoga Historic Village", city: "saratoga", url: "", cost: null,
    address: "Saratoga Historic Village, Saratoga, CA", time: "2:00 PM", endTime: "4:00 PM",
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.equal(fixed.url, "https://members.saratogachamber.org/events/details/witchy-walk-a-bout-10852");
  assert.equal(fixed.cost, "free");
  assert.equal(fixed.address, "Big Basin Way, Saratoga, CA");
  assert.equal(fixed.id, raw.id);
  assert.equal(fixed.time, raw.time);
  assert.equal(fixed.endTime, raw.endTime);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const other of [{ ...raw, date: "2027-10-31" }, { ...raw, city: "san-jose" },
    { ...raw, title: "Another Halloween Event" }]) {
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("SMASH's city-calendar survivor retains the organizer's STEM program through cached copy", async () => {
  const raw = {
    date: "2026-11-01", title: "SMASH Maker Fair 2026",
    url: "https://www.saratoga.ca.us/calendar.aspx?EID=2690",
    venue: "Saratoga High School courtyard", address: "", city: "saratoga",
    time: "2:00 PM", endTime: "5:00 PM", category: "market", cost: "free",
    description: "", blurb: "Browse maker booths and handmade goods at the Smash Maker Fair.",
  };
  const original = structuredClone(raw);
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  const fixed = events[0];
  assert.equal(fixed.title, "SMASH Maker Fair");
  assert.equal(fixed.url, "https://saratogasmash.web.app/");
  assert.equal(fixed.category, "community");
  assert.equal(fixed.address, "20300 Herriman Avenue, Saratoga, CA 95070");
  assert.equal(fixed.kidFriendly, true);
  assert.match(fixed.blurb, /pumpkin.*smash|smash.*pumpkin/i);
  assert.doesNotMatch(fixed.blurb, /handmade goods/i);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  assert.deepEqual(raw, original);
  for (const other of [
    { ...raw, date: "2027-11-01" },
    { ...raw, url: "https://www.saratoga.ca.us/calendar.aspx?EID=2691" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("Kepler's rescheduled holiday party retains its actual locality and current program", async () => {
  const raw = {
    date: "2026-12-13", title: "Kepler's Annual Holiday Party",
    url: "https://www.keplers.org/upcoming-events-internal/holiday-party-2026",
    venue: "Kepler's", city: "palo-alto", address: "1010 El Camino Real #100, Menlo Park",
    time: "2:00 PM", endTime: "5:00 PM", cost: null,
    description: "Enjoy cookies and a cocktail. Literary Circle members receive 10% off.",
    blurb: "Sip a cocktail and nibble cookies at Kepler's annual holiday party.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  const fixed = events[0];
  assert.equal(fixed.venue, "Kepler's Books");
  assert.equal(fixed.locality, "Menlo Park");
  assert.equal(fixed.city, "palo-alto", "retain the approved border coverage bucket");
  assert.equal(fixed.date, "2026-12-13");
  assert.equal(fixed.cost, "free", "the organizer's dated ticket listing confirms free admission");
  assert.match(fixed.description, /active members/i);
  assert.doesNotMatch(fixed.description + fixed.blurb, /Literary Circle|cocktail|cookies/i);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const other = { ...raw, date: "2027-12-13" };
  assert.equal(applyVerifiedEventFacts(other), other);
});

test("Montalvo's Solas concert is music despite its sparse booking record", async () => {
  const raw = {
    date: "2026-11-06", title: "Solas", time: "7:30 PM",
    url: "https://my.montalvoarts.org/3107/3150", venue: "Montalvo Arts Center",
    category: "arts", description: "", blurb: "Catch Solas for an arts performance.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].category, "music");
  assert.match(events[0].blurb, /Irish traditional and Celtic folk music/);
  assert.equal(events[0].time, raw.time);
  const other = { ...raw, date: "2027-11-06" };
  assert.equal(applyVerifiedEventFacts(other), other);
});

test("Willow Glen's conflicting pickup instructions require confirmation instead of a guessed time", async () => {
  const raw = {
    date: "2026-10-27", title: "Family Storytime", venue: "Willow Glen Library",
    url: "https://sjpl.bibliocommons.com/events/691fb8c1dff9d93e00d10dc4",
    description: "A limited number of tickets will be distributed at the Information Desk 60 minutes prior to the start of Storytime.",
    attendanceNote: "A limited number of tickets will be distributed at the Information Desk 30 minutes prior to the start of Storytime.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(requiresAttendanceConfirmation(events[0]), true);
  assert.match(events[0].attendanceNote, /60 minutes.*30 minutes.*Confirm/i);
  assert.doesNotMatch(events[0].description, /will be distributed at.*60 minutes/);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const other of [
    { ...raw, description: raw.description.replace("60 minutes", "30 minutes") },
    { ...raw, attendanceNote: raw.attendanceNote.replace("30 minutes", "60 minutes") },
  ]) assert.equal(applyVerifiedEventFacts(other), other, "a consistent revised source keeps its own terms");
});

test("Berryessa's read-to-children program cannot reverse the volunteer's role", async () => {
  const raw = {
    date: "2026-10-28", title: "Reading to Children", venue: "Berryessa Library",
    url: "https://sjpl.bibliocommons.com/events/6a5e86410e562e28009b31f5",
    description: "Children will enjoy a small group interaction with our volunteer in the Children's Area.",
    blurb: "Watch kids read to a volunteer in a small group under the Read to Children sign at Berryessa Library.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.doesNotMatch(events[0].blurb, /kids read to a volunteer/i);
  assert.match(events[0].blurb, /small-group reading session.*Children's Area/);
  assert.equal(events[0].description, raw.description);
  const other = { ...raw, date: "2027-10-28" };
  assert.equal(applyVerifiedEventFacts(other), other);
});

test("the LinkedIn meetup keeps its sourced venue and date conflict through sparse refreshes", async () => {
  const raw = {
    id: "meetup-07326879c22c127a", date: "2026-12-08",
    title: "[In-Person + Online] Stream Processing with Apache Kafka and Flink",
    url: "https://www.meetup.com/stream-processing-meetup-linkedin/events/317066673/",
    time: "5:00 PM", endTime: "8:00 PM", source: "Meetup", city: "sunnyvale",
    venue: "Stream Processing with Apache Kafka, Samza, and Flink",
    address: "950 W Maude Ave, Sunnyvale, CA 94085, USA", cost: null,
    description: "Meetup event by Stream Processing with Apache Kafka, Samza, and Flink.",
    blurb: "Join this Sunnyvale meetup to hear discussion on stream processing with Apache Kafka, Samza, and Flink.",
  };
  const original = structuredClone(raw);
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  const corrected = events[0];
  assert.equal(corrected.venue, "LinkedIn HQ");
  assert.match(corrected.description, /Apache Kafka, Apache Flink, and Change Data Capture/);
  assert.doesNotMatch(corrected.description + corrected.blurb, /Samza/);
  assert.match(corrected.attendanceNote, /Tuesday, December 8.*Thursday/);
  assert.equal(requiresAttendanceConfirmation(corrected), true);
  for (const field of ["id", "date", "title", "url", "time", "endTime", "city", "address", "cost"]) {
    assert.deepEqual(corrected[field], raw[field], field);
  }
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  assert.deepEqual(raw, original, "the source record is preserved");
  for (const updated of [
    { ...raw, date: "2026-12-10" },
    { ...raw, time: "5:30 PM" },
    { ...raw, description: "Revised organizer details confirm Tuesday, December 8." },
    { ...raw, url: raw.url.replace("317066673", "317066674") },
  ]) assert.equal(applyVerifiedEventFacts(updated), updated, "new source evidence keeps its own facts");
});

test("Hillview's Halloween conflict stays explicit through refresh without inventing a storytime meridiem", async () => {
  const raw = JSON.parse(readFileSync(new URL("../../../scripts/lib/fixtures/hillview-halloween-storytime-2026.json", import.meta.url)));
  const original = structuredClone(raw);
  for (const url of [raw.url, raw.url.replace("/events/", "/v2/events/")]) {
    for (const description of [raw.description, "Storytime 12:30 - 1:00 am Stay & Play 1:00 - 1:30 pm. Free. No registration required."]) {
      const events = [{ ...raw, url, description }];
      await resolveEventBlurbs(events, { enabled: false });
      const corrected = events[0];
      assert.match(corrected.description, /12:30–1:30 PM.*conflicting AM label/);
      assert.match(corrected.description, /Confirm the session timing with Hillview Library/);
      assert.doesNotMatch(corrected.description, /Storytime:?\s+12:30\s*[-–—]\s*1:00\s+[ap]m/i);
      assert.match(corrected.description, /Free\. No registration required\./);
      assert.equal(requiresAttendanceConfirmation(corrected), true);
      const { description: _description, attendanceNote, attendanceStatus, ...facts } = corrected;
      const { description: _sourceDescription, ...sourceFacts } = { ...raw, url };
      assert.deepEqual(facts, sourceFacts, "all other current event content and facts survive");
      assert.match(attendanceNote, /conflicting AM label/);
      assert.deepEqual(applyVerifiedEventFacts(corrected), corrected, "repeated refreshes do not duplicate the note");
    }
  }
  for (const other of [
    { ...raw, date: "2026-11-01" },
    { ...raw, url: "https://sjpl.bibliocommons.com/events/another-storytime" },
    { ...raw, time: "2:30 PM", endTime: "3:30 PM" },
    { ...raw, description: "New reviewed source copy. Storytime: 12:30 - 1:00 pm; Stay & Play: 1:00 - 1:30 pm. Free." },
    { ...raw, description: "New shorter reviewed source description. Free. No registration required." },
  ]) assert.equal(applyVerifiedEventFacts(other), other, "newer source content and other occurrences remain unchanged");
  assert.deepEqual(raw, original);
});

test("December listings preserve the parent workshop audience and free Denning House admission", () => {
  const workshop = {
    date: "2026-12-13",
    url: "https://sccl.bibliocommons.com/v2/events/6b18acbe46eae020a0a30147",
    category: "family", audienceAge: "all", kidFriendly: true,
    sourceAudiences: ["Kids: Family Events"],
  };
  assert.deepEqual(applyVerifiedEventFacts(workshop), {
    ...workshop, category: "education", audienceAge: "adult", kidFriendly: false,
  });

  const tour = {
    date: "2026-12-10",
    url: "https://events.stanford.edu/event/copy-of-fulltour-denning-house-home-to-knight-hennessy-scholars-8294",
    cost: null, registration: "full",
    attendanceNote: "Registration is required to attend a tour of Denning House.",
  };
  const verifiedTour = applyVerifiedEventFacts(tour);
  assert.deepEqual(verifiedTour, {
    ...tour, cost: "free",
    attendanceNote: "Registration is required to attend a tour of Denning House. Tour size is limited.",
  });
  assert.deepEqual(applyVerifiedEventFacts(verifiedTour), verifiedTour);
  const otherDate = { ...tour, date: "2026-12-11" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("Stanford's full tour and location-by-RSVP talk retain their dated attendance terms", async () => {
  const rows = [
    {
      date: "2026-10-22", title: "Full—Tour Denning House, home to Knight-Hennessy Scholars",
      url: "https://events.stanford.edu/event/copy-of-tour-denning-house-home-to-knight-hennessy-scholars-8021",
      cost: null, blurb: "Tour Denning House Thursday afternoon.",
      expected: { registration: "full", cost: "free" },
    },
    {
      date: "2026-10-22", title: 'Universal Human Psychology, "Bani Adam," and Our Omnicultural Future',
      url: "https://events.stanford.edu/event/bani-adam-universal-human-psychology-and-our-omnicultural-future",
      expected: { registration: "required" },
    },
  ];
  for (const { expected, ...raw } of rows) {
    const original = structuredClone(raw);
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    const corrected = events[0];
    for (const [key, value] of Object.entries(expected)) assert.equal(corrected[key], value);
    assert.match(corrected.attendanceNote, /[Rr]egistration|RSVP/);
    assert.equal(requiresAdvanceRegistration(corrected), true);
    if (expected.registration === "full") {
      assert.match(corrected.blurb, /tour is full/);
      assert.match(corrected.attendanceNote, /full capacity/);
    } else {
      assert.match(corrected.attendanceNote, /RSVP to receive the location/);
    }
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    assert.deepEqual(raw, original);
    assert.equal(applyVerifiedEventFacts({ ...raw, registration: "closed" }).registration, "closed");
    assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2026-11-22" }), { ...raw, date: "2026-11-22" });
    assert.deepEqual(applyVerifiedEventFacts({ ...raw, url: "https://events.stanford.edu/event/another-event" }), { ...raw, url: "https://events.stanford.edu/event/another-event" });
  }
});

test("the sold-out Monte Sereno CPR class retains its age limit and ticket terms through refresh", async () => {
  const urls = [
    "https://Oct2026handsonlycprmontesereno.eventbrite.com",
    "https://oct2026handsonlycprmontesereno.eventbrite.com",
    "https://www.eventbrite.com/e/hands-only-cpr-and-aed-class-15-monte-sereno-15-hrs-2026-tickets-1998436176400",
  ];
  for (const url of urls) {
    const raw = {
      date: "2026-10-22", url, title: "Hands-Only CPR/AED & Choking Relief Training",
      venue: "Monte Sereno City Hall", address: "Monte Sereno City Hall",
      city: "monte-sereno", time: "10:00 AM", endTime: "11:30 AM",
      category: "family", kidFriendly: true, cost: null,
      description: "CPR techniques for adults, children, and infants.",
      blurb: "Learn CPR for all ages at Monte Sereno City Hall.",
    };
    const original = structuredClone(raw);
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    const corrected = events[0];
    assert.equal(corrected.registration, "full");
    assert.equal(requiresAdvanceRegistration(corrected), true);
    assert.equal(corrected.kidFriendly, false);
    assert.equal(corrected.category, "education");
    assert.equal(corrected.cost, "low");
    assert.equal(corrected.costNote, "From $17.85");
    assert.equal(corrected.address, "18041 Saratoga-Los Gatos Road, Monte Sereno, CA 95030");
    assert.match(corrected.description, /age 13 and older/);
    assert.match(corrected.description, /does not provide certification/);
    assert.match(corrected.blurb, /ages 13\+/);
    assert.doesNotMatch(corrected.blurb, /all ages/);
    assert.match(corrected.attendanceNote, /Sold out;.*waitlist/);
    assert.match(corrected.attendanceNote, /under 18.*waiver/);
    for (const field of ["date", "url", "title", "venue", "city", "time", "endTime"]) {
      assert.equal(corrected[field], raw[field], field);
    }
    assert.deepEqual(raw, original);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    assert.equal(applyVerifiedEventFacts({ ...raw, registration: "closed" }).registration, "closed");
    for (const other of [
      { ...raw, date: "2026-11-22" },
      { ...raw, url: "https://www.eventbrite.com/e/a-different-cpr-class" },
    ]) assert.equal(applyVerifiedEventFacts(other), other, "other CPR occurrences keep their own terms");
  }
});

test("Pearl Avenue Storytime qualifies pickup and keeps the confirmed ticket policy on both dates", () => {
  const policy = "Free, with limited capacity of 50 participants. Tickets are required to enter. Seating for Storytime is available on a first-come, first-served basis.";
  const pickupAtOpening = "A limited number of tickets will be distributed at the Information Desk when the Library opens. Try to arrive early to get your tickets.";
  const pickupBeforeStart = "A limited number of tickets will be distributed at the Information Desk 30 minutes prior to the start of Storytime.";
  for (const [date, id] of [["2026-11-25", "695477f8cba30d92b60b3b7e"], ["2026-12-02", "695477f8cba30d92b60b3b7f"]]) {
    const raw = {
      id: `sjpl-${id}`, date, time: "11:00 AM", cost: "free",
      title: "Indoor Family Storytime", venue: "Pearl Avenue Library",
      url: `https://sjpl.bibliocommons.com/v2/events/${id}`,
      description: policy + " " + pickupAtOpening,
      attendanceNote: [policy, pickupAtOpening, pickupBeforeStart].join(" "),
    };
    const corrected = applyVerifiedEventFacts(raw);
    assert(requiresAttendanceConfirmation(corrected));
    assert.equal(corrected.cost, "free");
    assert.equal(corrected.time, "11:00 AM");
    for (const field of ["description", "attendanceNote"]) {
      assert(corrected[field].startsWith(policy));
      assert.match(corrected[field], /opens.*30 minutes before storytime.*Confirm the pickup time with Pearl Avenue Library/);
      assert.doesNotMatch(corrected[field], /try to arrive early|tickets will be distributed/i);
    }
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    const agreeing = { ...raw, attendanceNote: raw.description };
    assert.equal(applyVerifiedEventFacts(agreeing), agreeing);
    const otherDate = { ...raw, date: "2026-12-09" };
    assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  }
});

test("December 15 Almaden tech help reconciles the booking panel and both versions of the resource list", () => {
  const { cases } = JSON.parse(readFileSync(new URL(
    "../../../scripts/lib/fixtures/reviewed-event-copy-2026-12-11-library-tech-and-activities.json", import.meta.url,
  )));
  const listing = cases.find(row => row.events[0].id === "sjpl-69f10f4bfb87a3c2e2ac6ff8");
  const occurrence = { ...listing.events[0], source: listing.source };
  const panel = "Please call or stop by the Almaden Branch Library to book a 15- or 30-minute session with our staff. Only one appointment per day, please.";
  for (const event of [
    { ...occurrence, description: listing.refreshed },
    { ...occurrence, description: listing.reviewed },
    { ...occurrence, url: occurrence.url.replace("/events/", "/v2/events/"), description: listing.refreshed, attendanceNote: panel },
  ]) {
    const fixed = polishReviewedEventCopy(applyVerifiedEventFacts(event));
    assert.match(fixed.description, /Libby from OverDrive.*Enki.*7-day pass.*Great Courses through Libby/);
    assert.match(fixed.description, /808-3040.*ab\.sjpl@sjlibrary\.org/);
    assert.doesNotMatch(fixed.description + fixed.attendanceNote, /formerly|Boundless|Cloud\s*Library|Hoopla|Consumer Reports|\d+-minute|per (day|week)/i);
    assert.match(fixed.attendanceNote, /Confirm session length and how often you can book/);
    assert.equal(fixed.registration, "appointment-only");
    assert.deepEqual({ ...fixed, description: event.description, attendanceNote: event.attendanceNote }, event);
    assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(fixed)), fixed);
  }
  for (const registration of ["full", "closed"]) {
    const event = { ...occurrence, description: listing.reviewed, registration, attendanceNote: "No openings." };
    const fixed = applyVerifiedEventFacts(event);
    assert.equal(fixed.registration, registration);
    assert.match(fixed.attendanceNote, /^No openings\./);
  }
  const later = { ...occurrence, date: "2026-12-16", description: listing.refreshed };
  const cleaned = applyVerifiedEventFacts(later);
  assert.doesNotMatch(cleaned.description, /Boundless|Cloud\s*Library|Hoopla/);
  assert.match(cleaned.description, /30-minute/);
  assert.equal(cleaned.attendanceNote, later.attendanceNote);
  const elsewhere = { ...later, venue: "Another Library" };
  assert.deepEqual(applyVerifiedEventFacts(elsewhere), elsewhere);
});

test("December 16 Almaden tech help keeps the contact and drops conflicting limits and the unavailable database", () => {
  const event = {
    date: "2026-12-16", url: "https://sjpl.bibliocommons.com/events/69f10f4bfb87a3c2e2ac6ff9",
    registration: "appointment-only", source: "San Jose Public Library", venue: "Almaden Library",
    attendanceNote: "Appointments are required. Each person can book one appointment per week. Call (408) 808-3040.",
  };
  for (const description of [
    "At the Almaden Branch you can make a 30-minute appointment to assist you with: reading online; Accessing and searching Consumer Reports; Learning a new language with Mango.",
    "The Almaden Branch offers 30-minute tech help appointments. Get help with ebooks, reading the New York Times and the San Jose Mercury News online, or accessing and searching Consumer Reports.",
  ]) {
    const fixed = polishReviewedEventCopy(applyVerifiedEventFacts({ ...event, description }));
    assert.doesNotMatch(fixed.description + fixed.attendanceNote, /Consumer Reports|30-minute|per week/i);
    assert.match(fixed.description, /Mango|Mercury News/);
    assert.match(fixed.attendanceNote, /808-3040.*Confirm session length/);
    assert.equal(fixed.registration, "appointment-only");
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
});

test("New Year's Eve newsletter listings keep organizer hours, categories, and venue links", () => {
  const date = "2026-12-31";
  const pressroom = {
    id: "inbound-cf34ccdb2a017c8f",
    date,
    source: "City Newsletter",
    title: "New Year's Eve",
    venue: "The Pressroom",
    category: "community",
  };
  const dinner = polishReviewedEventCopy(applyVerifiedEventFacts(pressroom));
  assert.equal(dinner.title, "New Year's Eve Dinner at The Pressroom");
  assert.equal(dinner.category, "food");
  assert.equal(dinner.url, "https://pressroomsj.com/holidays");
  assert.equal(dinner.address, "189 W. Santa Clara St., San Jose, CA 95113");
  assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(dinner)), dinner);

  const scotts = { id: "inbound-b131040560d74392", date, endTime: "9:00 PM" };
  const seafood = applyVerifiedEventFacts(scotts);
  assert.equal(seafood.endTime, "9:30 PM");
  assert.match(seafood.description, /limited à la carte menu/);

  const laserShow = {
    date,
    venue: "The Tech Interactive",
    category: "education",
    kidFriendly: false,
    attendanceNote: "Tickets are sold out.",
    url: "https://tickets.thetech.org/events/01a05ef4-a3d9-ba3f-8022-c47d72a80ea6",
  };
  const correctedShow = applyVerifiedEventFacts(laserShow);
  assert.deepEqual(correctedShow, {
    ...laserShow,
    endTime: "2:00 PM",
    address: "201 S Market St, San Jose, CA 95113",
    category: "arts",
    cost: "paid",
    kidFriendly: true,
    attendanceNote: "Tickets are sold out. The IMAX Dome show requires a separate laser-show ticket.",
  });
  assert.deepEqual(applyVerifiedEventFacts(correctedShow), correctedShow);
  const otherDate = { ...laserShow, date: "2027-01-01" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("snow globe sessions keep the museum's booking facts in the education filter", () => {
  const workshop = {
    source: "The Tech Interactive", title: "DIY Snow Globes (Winter Wonderlab)", category: "community",
    url: "https://tickets.thetech.org/events/01a1bdd1-4d1f-1c8c-9ed0-69944820e7c4",
    date: "2026-12-19", registration: "full", cost: "paid", kidFriendly: true,
  };
  for (const date of ["2026-12-19", "2026-12-20", "2026-12-22", "2026-12-26"]) {
    const event = { ...workshop, date };
    assert.deepEqual(applyVerifiedEventFacts(event), { ...event, category: "education" });
  }
  for (const change of [{ date: "2026-12-27" }, { url: "https://www.thetech.org/" }, { category: "family" }]) {
    const other = { ...workshop, ...change };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("Pearl Avenue writing workshop drops the unsourced draft request and respects the booking state", () => {
  const event = {
    date: "2026-12-15", url: "https://sjpl.bibliocommons.com/events/69caccbe66c3387a9d054713",
    registration: "full",
    description: "Are you a budding creative writer? Whether you've written for years or started yesterday, register for fresh inspiration to make your story shine! Young writers in 2nd through 5th grade (ages 7-11) are invited.",
    blurb: "Bring your work in progress and get fresh inspiration to sharpen your storytelling.",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.match(fixed.blurb, /characters.*plot/);
  assert.match(fixed.description, /^Young writers/);
  assert.equal(fixed.registration, "full");
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const revised = { ...event, registration: "required", blurb: "Learn about plot." };
  assert.deepEqual(applyVerifiedEventFacts(revised), revised);
  const other = { ...event, date: "2026-12-16" };
  assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("December 2 and 3 Almaden tech help keep verified booking contacts and current resources", () => {
  for (const [date, id] of [
    ["2026-12-02", "69f10f4bfb87a3c2e2ac6ff3"],
    ["2026-12-03", "69f10f4bfb87a3c2e2ac6ff4"],
  ]) {
    const event = {
      date,
      time: "12:00 PM",
      registration: "appointment-only",
      url: `https://sjpl.bibliocommons.com/v2/events/${id}`,
      description: "At the Almaden Branch, you can make a 30-minute appointment for assistance with: Accessing non-OverDrive e-books and audiobooks from Boundless, Cloud Library, and Enki; Using Hoopla to read, listen and watch; Connecting to Wi-Fi.",
      attendanceNote: "Appointments are required. Each person can book one appointment per week. Call (408) 808-3040 or email ab.sjpl@sjlibrary.org.",
    };
    const corrected = applyVerifiedEventFacts(event);
    assert.equal(corrected.registration, event.registration);
    assert.equal(corrected.time, event.time);
    assert.match(corrected.description, /make an appointment.*Enki.*Wi-Fi/);
    assert.doesNotMatch(corrected.description, /30-minute|Boundless|Cloud Library|Hoopla/);
    assert.match(corrected.attendanceNote, /808-3040.*Confirm session length and how often you can book/);
    assert.doesNotMatch(corrected.attendanceNote, /once per|one appointment per/);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

    const otherDate = { ...event, date: "2026-12-04" };
    assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  }
});

test("recurring SJPL Mahjong clubs omit the repeated health claim and keep the actual booking state", () => {
  const event = {
    title: "Mahjong Club", source: "San Jose Public Library", venue: "Seven Trees Library",
    url: "https://sjpl.bibliocommons.com/events/6a3dafd3c52cdc3600eceb7a",
    date: "2026-12-17", registration: "full",
    description: "Play Mahjong. Playing Mahjong improves cognitive function, helps reduce stress, and creates a sense of community. Drop-ins are welcome if space is available.",
  };
  for (const row of [event, { ...event, url: event.url + "b", date: "2027-01-07", registration: "required" }]) {
    const fixed = applyVerifiedEventFacts(row);
    assert.equal(fixed.description, "Play Mahjong. Drop-ins are welcome if space is available.");
    assert.equal(fixed.registration, row.registration);
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
  const other = { ...event, title: "Evaluating Medical Claims" };
  assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("the dated Mahjong listings retain game and signup details without health claims", () => {
  for (const [date, id, claim, signup, registration] of [
    ["2026-12-01", "699ca8673cc3e0c9ecbb1798", "Did you know? Playing Mahjong helps improve", "No registration needed.", undefined],
    ["2026-12-03", "6a3dafd3c52cdc3600eceb78", "Playing Mahjong improves", "Registration required. Drop-ins welcome depending on space.", "full"],
    ["2026-12-15", "699ca8673cc3e0c9ecbb179a", "Did you know? Playing Mahjong helps improve", "No registration needed.", undefined],
  ]) {
    const event = {
      date,
      url: `https://sjpl.bibliocommons.com/v2/events/${id}`,
      description: `Practice mahjong with other players. ${claim} cognitive function, helps reduce stress, and creates a sense of community. ${signup}`,
      registration,
    };
    const corrected = {
      ...event,
      description: `Practice mahjong with other players. ${signup}`,
    };
    assert.deepEqual(applyVerifiedEventFacts(event), corrected);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    const otherDate = { ...event, date: "2026-12-04" };
    assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  }
});

test("Rinconada concert and January yoga retain both sides of the signup conflict through refresh", async () => {
  for (const [date, id, reminder, edited, oldNote] of [
    ["2026-12-19", "6ad7a697295d793e2d1803ec",
      "No need to register, but registering means you will receive a reminder email the day before.",
      "Registration is optional. Sign up to get a reminder email the day before.",
      "Registration is not required. Optional signup provides a reminder email the day before."],
    ["2027-01-02", "6ab8557e607483003829d148",
      "Registration isn't needed but means you will receive an email reminder.",
      "Registration is optional. If you register, you'll receive an email reminder.",
      "Registration is not required. Optional signup provides an email reminder."],
  ]) {
    const raw = { date, url: "https://paloalto.bibliocommons.com/events/" + id, description: "Join us. " + reminder };
    const retained = { ...raw, url: raw.url.replace("/events/", "/v2/events/"), description: "Join us. " + edited,
      registration: "none", attendanceNote: oldNote + " Doors open early." };
    const rows = [{ ...raw }, retained, { ...raw, registration: "full" }, { ...raw, registration: "closed" }];
    await resolveEventBlurbs(rows, { enabled: false });
    assert.deepEqual(rows.map(row => row.registration), [undefined, null, "full", "closed"]);
    assert.match(rows[1].attendanceNote, /^Doors open early\./);
    for (const row of rows) {
      assert.equal(row.description, "Join us.");
      assert.ok(requiresAttendanceConfirmation(row));
      assert.match(row.attendanceNote, /registration is required.*signup is optional.*Confirm registration with Rinconada Library/);
      assert.doesNotMatch(row.attendanceNote, /not required|two-hour/);
      assert.deepEqual(applyVerifiedEventFacts(row), row);
    }
    const sparse = applyVerifiedEventFacts({ ...raw, description: "", registration: "required" });
    assert.equal(sparse.registration, null);
    assert.ok(requiresAttendanceConfirmation(sparse));
    for (const other of [
      { ...raw, date: "2027-05-01" },
      { ...raw, url: raw.url + "a" },
      { ...raw, description: "Registration is required.", registration: "required" },
    ]) assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("March 6 Rinconada Chair Yoga qualifies conflicting signup instructions", () => {
  const raw = {
    id: "paloalto-6ab8557e607483003829d149",
    date: "2027-03-06", time: "11:00 AM", cost: "free",
    title: "Chair Yoga with Patricia Becker", venue: "Rinconada Library",
    url: "https://paloalto.bibliocommons.com/events/6ab8557e607483003829d149",
    description: "Join Patricia Becker for seated exercises. Registration isn't needed but means you will receive an email reminder. Here are the dates for 2027: January 2; March 6.",
  };
  for (const registration of [undefined, "required", "full", "closed"]) {
    const input = { ...raw, registration };
    if (registration === "required") input.registrationClosesBy = "2027-03-06T19:00:00Z";
    const corrected = applyVerifiedEventFacts(input);
    assert(requiresAttendanceConfirmation(corrected));
    assert.equal(corrected.registration, registration === "required" ? null : registration);
    assert.equal(corrected.registrationClosesBy, registration === "required" ? null : undefined);
    assert.match(corrected.attendanceNote, /registration is required.*signup is optional.*Confirm registration with Rinconada Library/);
    assert.equal(corrected.description, "Join Patricia Becker for seated exercises. Here are the dates for 2027: January 2; March 6.");
    assert.equal(corrected.cost, "free");
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
  const agreeing = { ...raw, registration: "required", description: "Registration is required." };
  assert.equal(applyVerifiedEventFacts(agreeing), agreeing);
  const otherDate = { ...raw, date: "2027-05-01" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("dated festival, off-site workshop and admission repairs survive sparse blurb resolution", async () => {
  const rows = [
    { date: "2026-10-31", url: "https://www.aztecadancers.com/dia-de-muertos", time: "10:00 PM", expected: { time: "2:00 PM", endTime: "10:00 PM", cost: "free", kidFriendly: true } },
    { date: "2026-11-01", url: "https://www.aztecadancers.com/dia-de-muertos", time: "10:00 PM", expected: { time: "10:00 AM", endTime: "6:00 PM" } },
    { date: "2026-10-25", url: "https://events.scu.edu/live/events/511268-encore-markey-center-on-the-road-with-fr-bill", city: "santa-clara", expected: { city: "santa-cruz", venue: "Villa Maria Del Mar", address: "21918 E Cliff Dr, Santa Cruz, CA 95062", endTime: "4:30 PM" } },
    { date: "2027-01-02", url: "https://paloalto.bibliocommons.com/events/6ab8557e607483003829d148", registration: "required", registrationClosesBy: "2026-11-06T19:00:00Z", expected: { registration: null, registrationClosesBy: null, attendanceStatus: "needs-confirmation" } },
    { date: "2026-12-06", url: "https://www.keplers.org/upcoming-events-internal/holiday-party-2026", venue: "Kepler's", cost: "paid", expected: { venue: "Kepler's Books", cost: null } },
    { date: "2026-12-31", url: "https://paloalto.bibliocommons.com/events/6a750a3788e9bf28003613ac", category: "arts", expected: { category: "family" } },
  ];
  for (const { expected, ...raw } of rows) {
    const original = structuredClone(raw);
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    for (const [field, value] of Object.entries(expected)) assert.deepEqual(events[0][field], value, `${raw.url}: ${field}`);
    assert.deepEqual(raw, original);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    assert.equal(applyVerifiedEventFacts({ ...raw, date: "2028-01-01" }).url, raw.url);
    assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2028-01-01" }), { ...raw, date: "2028-01-01" });
  }
});

test("the herbalism workshop retains Stanford's explicit barn entrance through sparse blurb resolution", async () => {
  const raw = {
    id: "stanford-54178302622575-2026-10-21", date: "2026-10-21",
    title: "10/21: A Thyme to Gather at the Farm: An Herbalism Workshop",
    url: "https://events.stanford.edu/event/rescheduled-to-1021-a-thyme-to-gather-at-the-farm-a-herbalism-workshop",
    venue: "O'Donohue Educational Farm", address: "175 Electioneer Rd, Stanford, CA 94305",
    time: "5:00 PM", endTime: "6:30 PM", cost: "free", description: "",
    blurb: "Gather at O'Donohue Educational Farm for a hands-on herbalism workshop.",
  };
  const original = structuredClone(raw);
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].venue, "Huffington Barn at O'Donohue Educational Farm");
  assert.equal(events[0].address, "555 Fremont Rd, Stanford, CA 94305");
  assert.match(events[0].attendanceNote, /Use Huffington Barn at 555 Fremont Road/);
  for (const key of ["id", "date", "title", "url", "time", "endTime", "cost", "description", "blurb"]) {
    assert.equal(events[0][key], raw[key], key);
  }
  assert.deepEqual(raw, original);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const other of [
    { ...raw, date: "2026-10-22" },
    { ...raw, url: "https://events.stanford.edu/event/another-farm-workshop" },
  ]) assert.equal(applyVerifiedEventFacts(other), other, "the farm's other programs keep their own entrance");
});

test("verified optional library signups stay ungated in retained snapshots without changing other occurrences", async () => {
  for (const [date, library, sourceId] of [
    ["2026-10-24", "sjpl", "6ab19c4ba5dbde002aa64a61"],
    ["2026-11-15", "paloalto", "697a5067834cbb3dea29ea08"],
  ]) {
    const raw = {
      date, url: `https://${library}.bibliocommons.com/events/${sourceId}`,
      title: "Library program", time: "3:00 PM", registration: "required",
      registrationClosesBy: `${date}T23:00:00.000Z`,
    };
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.equal(requiresAdvanceRegistration(events[0]), false);
    assert.equal(isRegistrationClosedForDay(events[0], date), false);
    assert.equal(events[0].registrationClosesBy, null);
    assert.equal(events[0].time, raw.time);
    assert.match(events[0].attendanceNote, /Registration is (?:recommended|not required)\./);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    assert.deepEqual(applyVerifiedEventFacts({ ...raw, url: raw.url.replace("/events/", "/v2/events/") }).registration, "none");
    for (const other of [
      { ...raw, date: "2027-12-19" },
      { ...raw, url: `https://${library}.bibliocommons.com/events/another-program` },
    ]) assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("Guys & Dolls corrects the stale run opening without moving any ticketed performance", async () => {
  const raw = {
    title: "Guys & Dolls", url: "https://thepear.vbotickets.com/events?eid=193671",
    venue: "The Pear Theatre", time: "8:00 PM", endTime: null, cost: "paid",
    description: "Guys & Dolls by Frank Loesser. Feb 20 – March 7. Welcome to a vibrant New York City.",
    blurb: "Watch gamblers and missionaries collide in Guys & Dolls.",
  };
  for (const date of ["2027-02-19", "2027-02-27", "2027-03-07"]) {
    const events = [{ ...raw, date }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.match(events[0].description, /Feb 19 – March 7/);
    for (const key of ["date", "time", "endTime", "cost", "blurb", "url"]) {
      assert.equal(events[0][key], key === "date" ? date : raw[key], key);
    }
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  }
  for (const other of [
    { ...raw, date: "2027-02-18" },
    { ...raw, date: "2027-03-08" },
    { ...raw, date: "2027-02-19", url: "https://thepear.vbotickets.com/events?eid=193670" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("retained Los Gatos LibCal records use the verified library entrance without moving other venues", async () => {
  const raw = {
    date: "2026-10-24", title: "Girls Who Code", city: "los-gatos",
    venue: "Los Gatos Library", address: "110 E Main St, Los Gatos, CA 95030",
    url: "https://losgatosca.libcal.com/event/17444954", time: "10:00 AM", endTime: "12:00 PM",
    blurb: "Learn coding skills at Los Gatos Library.",
  };
  const original = structuredClone(raw);
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.deepEqual(events[0], { ...raw, address: "100 Villa Ave, Los Gatos, CA 95030" });
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  assert.deepEqual(raw, original);
  for (const address of ["110 E Main St, Los Gatos", "110 E. Main Street, Los Gatos, CA 95030"]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, address }).address, "100 Villa Ave, Los Gatos, CA 95030");
  }
  for (const other of [
    { ...raw, venue: "Los Gatos Civic Center Lawn" },
    { ...raw, venue: "NUMU" },
    { ...raw, virtual: true },
    { ...raw, city: "mountain-view" },
    { ...raw, url: "https://example.org/another-event" },
    { ...raw, address: "Another source address" },
  ]) assert.equal(applyVerifiedEventFacts(other), other, "unrelated locations remain unchanged");
});

test("the volunteer meal's conflicting header and body clocks require confirmation without inventing a schedule", async () => {
  const raw = {
    date: "2026-10-24", title: "Share a Meal with One in Need", venue: "Mantra Room",
    url: "https://www.meetup.com/san-jose-diet-meetup-group/events/316768949/",
    time: "3:00 PM", endTime: "7:00 PM", registration: "none", cost: null,
    blurb: "Cook and distribute vegan meals at Mantra Room.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  const { attendanceStatus, attendanceNote, ...preserved } = events[0];
  assert.deepEqual(preserved, raw);
  assert.equal(attendanceStatus, "needs-confirmation");
  assert.equal(requiresAttendanceConfirmation(events[0]), true);
  assert.match(attendanceNote, /header lists 3–7 PM/);
  assert.match(attendanceNote, /cooking begins at 5 PM.*6:30–8 PM/);
  assert.match(attendanceNote, /Confirm the volunteer schedule/);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const other of [
    { ...raw, date: "2026-11-07" },
    { ...raw, url: "https://www.meetup.com/san-jose-diet-meetup-group/events/another-session/" },
  ]) assert.equal(applyVerifiedEventFacts(other), other, "other occurrences keep their source schedule");
});

test("speed puzzling preserves paid competition signup and its separate free walk-in corner", async () => {
  const raw = {
    id: "meetup-52f12c160d54c2c9", date: "2026-11-07", title: "11/7 Team Speed Puzzling!",
    url: "https://www.meetup.com/social-speed-puzzling/events/315893663/",
    venue: "Empire Armadillo BBQ & Deli", time: "1:00 PM", endTime: "4:00 PM",
    cost: null, registration: "none",
  };
  const original = structuredClone(raw);
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  const [actual] = events;
  assert.equal(actual.cost, "paid");
  assert.equal(actual.registration, "required");
  assert.equal(requiresAdvanceRegistration(actual), true);
  assert.match(actual.costNote, /\$15.*casual puzzling is free/);
  assert.match(actual.attendanceNote, /\$15 per person and requires registration/);
  assert.match(actual.attendanceNote, /1:15 PM.*1:30 PM/);
  assert.match(actual.attendanceNote, /casual puzzling corner welcomes walk-ins without registration/);
  assert.equal(actual.time, raw.time);
  assert.equal(actual.endTime, raw.endTime);
  assert.deepEqual(applyVerifiedEventFacts(actual), actual);
  assert.deepEqual(raw, original);
  for (const registration of ["full", "closed", REGISTRATION_APPOINTMENT]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  assert.equal(applyVerifiedEventFacts({ ...raw, date: "2027-11-07" }).registration, "none");
  assert.equal(applyVerifiedEventFacts({ ...raw, url: "https://www.meetup.com/social-speed-puzzling/events/another-session/" }).registration, "none");
});

test("Danny the Dragon breakfast retains the organizer's all-ages welcome and ticket price", async () => {
  const raw = {
    date: "2026-12-06", title: "Holiday Breakfast with Danny the Dragon",
    url: "https://e.givesmart.com/events/P0d/i/_All/AS7u/?search=",
    venue: "Happy Hollow Park & Zoo", time: "9:00 AM", cost: null, kidFriendly: false,
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  const [actual] = events;
  assert.equal(actual.kidFriendly, true);
  assert.equal(actual.cost, "paid");
  assert.match(actual.costNote, /\$50.*all-day park admission/);
  assert.match(actual.attendanceNote, /All ages welcome/);
  assert.match(actual.attendanceNote, /\$50 ticket includes breakfast/);
  assert.equal(actual.time, raw.time);
  assert.equal(actual.registration, undefined, "a ticket-platform account is not an advance-registration requirement");
  assert.deepEqual(applyVerifiedEventFacts(actual), actual);
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2027-12-06" }), { ...raw, date: "2027-12-06" });
});

test("Solar Sunday's optional Meetup RSVP cannot become a public-admission gate", async () => {
  const raw = {
    id: "meetup-6b6657a0f25625c8", date: "2026-11-01", title: "Solar Sunday – See Our Sun Up Close",
    url: "https://www.meetup.com/sj-astronomy/events/312677419/", venue: "Houge Park",
    time: "1:30 PM", endTime: "3:30 PM", registration: "required", cost: null,
    registrationClosesBy: "2026-10-31T23:59:00Z",
  };
  const original = structuredClone(raw);
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  const [actual] = events;
  assert.equal(actual.cost, "free");
  assert.equal(actual.registration, "none");
  assert.equal(actual.registrationClosesBy, null);
  assert.equal(requiresAdvanceRegistration(actual), false);
  assert.match(actual.attendanceNote, /Walk-ins welcome.*RSVP is optional/);
  for (const key of ["id", "date", "title", "url", "venue", "time", "endTime"]) assert.equal(actual[key], raw[key]);
  assert.deepEqual(raw, original);
  assert.deepEqual(applyVerifiedEventFacts(actual), actual);
  for (const other of [{ ...raw, date: "2026-12-06" }, { ...raw, url: "https://www.meetup.com/sj-astronomy/events/another-session/" }]) {
    assert.equal(applyVerifiedEventFacts(other), other, "unverified occurrences keep their own access state");
  }
});

test("the museum's free Halloween admission survives sparse intake without affecting other dates", () => {
  const raw = {
    date: "2026-10-31", title: "Halloween Night at the Museum", cost: "paid",
    url: "https://www.moah.org/moahevents/halloween-night-at-the-museum-1",
  };
  assert.equal(applyVerifiedEventFacts(raw).cost, "free");
  const otherDate = { ...raw, date: "2027-10-31" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});

test("October's verified workshop topic, meeting cadence and family audience survive refresh", async () => {
  const workshop = {
    date: "2026-10-22", title: "ESL Workforce Development Workshop - Day 4: Interview Skills & Answering Questions",
    url: "https://sjpl.bibliocommons.com/events/6aa1bf97101eb7003f2ec8f1", venue: "Tully Library",
    time: "11:30 AM", description: "Learn workplace communication. Workshop Topic: Professional Introductions & My Skills. Registration is required. Tema del taller: Presentaciones Profesionales y Mis Habilidades. Es necesario registrarse.",
  };
  const correctedWorkshop = applyVerifiedEventFacts(workshop);
  assert.equal(correctedWorkshop.description, "Learn workplace communication. Registration is required. Es necesario registrarse.");
  assert.equal(correctedWorkshop.time, workshop.time);
  const correctedSource = { ...workshop, description: "Workshop Topic: Interview Skills & Answering Questions. Registration is required." };
  assert.deepEqual(applyVerifiedEventFacts(correctedSource), correctedSource);
  assert.equal(applyVerifiedEventFacts({ ...workshop, date: "2026-10-24" }).description, workshop.description);

  const meeting = { date: "2026-10-24", time: "4:00 PM", venue: "Calabazas Library",
    url: "https://sjpl.bibliocommons.com/events/6a3d7bfbed35742f00fe48cf",
    description: "Come join us the first Thursday of the month for our monthly Calabazas Teens Reach meeting. No registration required." };
  assert.equal(applyVerifiedEventFacts(meeting).description,
    "Come join us for our monthly Calabazas Teens Reach meeting. No registration required.");
  assert.equal(applyVerifiedEventFacts({ ...meeting, date: "2026-11-05" }).description, meeting.description);
  const novemberMeeting = { ...meeting, date: "2026-11-21",
    url: "https://sjpl.bibliocommons.com/v2/events/6a3d7bfbed35742f00fe48d0" };
  assert.equal(applyVerifiedEventFacts(novemberMeeting).description, applyVerifiedEventFacts(meeting).description);
  assert.equal(applyVerifiedEventFacts(novemberMeeting).time, novemberMeeting.time);
  assert.equal(applyVerifiedEventFacts({ ...novemberMeeting, venue: "Another Library" }).description, meeting.description);

  const summit = { date: "2026-10-24", title: "Child Studies Legislative Summit", time: "2:00 PM",
    url: "https://events.scu.edu/arts-and-sciences/event/521019-child-studies-legislative-summit",
    venue: "Alumni Science Hall", category: "education", kidFriendly: false, description: "Join an interactive afternoon focused on youth voice and civic engagement." };
  const events = [{ ...summit }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].category, "family");
  assert.equal(events[0].kidFriendly, true);
  assert.equal(events[0].description, summit.description);
  assert.equal(events[0].time, summit.time);
  const otherSummit = { ...summit, date: "2026-10-25" };
  assert.equal(applyVerifiedEventFacts(otherSummit), otherSummit);
});

test("Calabazas Teens Reach copy keeps the volunteer enrollment condition", async () => {
  const raw = {
    date: "2026-11-21", time: "4:00 PM", endTime: "5:00 PM", venue: "Calabazas Library",
    url: "https://sjpl.bibliocommons.com/events/6a3d7bfbed35742f00fe48d0",
    title: "Calabazas Teens Reach Meeting",
    description: "Come join us the first Thursday of the month for our monthly Calabazas Teens Reach meeting. You will need to be enrolled as a volunteer to log your hours. No registration required.",
    blurb: "Meet other teen volunteers, log volunteer hours, and work on projects at this monthly Reach meeting.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  const [actual] = events;
  assert.deepEqual(actual, {
    ...raw,
    description: raw.description.replace(" the first Thursday of the month", ""),
    blurb: "Meet other teen volunteers and work on projects. Only enrolled library volunteers can log hours.",
  });
  assert.deepEqual(applyVerifiedEventFacts(actual), actual);
  const changedTerms = { ...actual, description: "All participants can log hours.", blurb: "Log volunteer hours at the meeting." };
  assert.deepEqual(applyVerifiedEventFacts(changedTerms), changedTerms);
});

test("Stanford's ME218a showcase keeps its named meeting site and source-grounded blurb", async () => {
  const raw = {
    source: "Stanford Events", date: "2026-11-18", time: "7:00 PM", endTime: "9:00 PM",
    title: "ME218a Smart Product Design Fundamentals Project Presentations",
    url: "https://events.stanford.edu/event/me218a-smart-product-design-fundamentals-project-presentations-327",
    venue: "Building 550, Peterson Laboratory", address: "416 Escondido Mall, Stanford, CA 94305",
    blurb: "See the projects and talk with the students about their designs.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  const [actual] = events;
  assert.deepEqual(actual, {
    ...raw,
    venue: "Building 550, Peterson Laboratory, Grove",
    blurb: "See graduate mechanical engineering teams demonstrate their ME218a projects in an interactive mechatronics showcase.",
  });
  assert.deepEqual(applyVerifiedEventFacts(actual), actual);
  for (const other of [{ ...raw, date: "2026-11-19" }, { ...raw, venue: "Another Laboratory" }, { ...raw, virtual: true }]) {
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("Panama Deception drops obsolete current claims from source and polished descriptions", async () => {
  const { polishDescription } = await import("../../../scripts/generate-events.mjs");
  const event = {
    id: "paloalto-6a61028ecca66c2f00a54304", date: "2026-12-03",
    title: "Documentary: UNAFF presents the Panama Deception", city: "palo-alto",
    venue: "Rinconada Library", time: "6:00 PM", endTime: "7:45 PM",
    url: "https://paloalto.bibliocommons.com/events/6a61028ecca66c2f00a54304",
    blurb: "Watch the Academy Award-winning documentary The Panama Deception at the library.",
  };
  const lead = "The screening includes a discussion.";
  const history = "It was cablecast on Cinemax in the United States during October of that same year";
  const relocation = "EP has recently moved its offices out of New York and California. The new headquarters for all operations is now in Chapel Hill, North Carolina.";
  for (const description of [
    `${lead} ${relocation} ${history} and currently, Bravo-the Independent Film Channel retains the rights to cablecast the film. Funding includes the I. Roderick MacArthur Foundation.`,
    `${lead} ${relocation} ${history}. Currently, Bravo (the Independent Film Channel) retains the rights to cablecast the film. Funding includes the I. Roderick Mac Arthur Foundation.`,
  ]) {
    const raw = { ...event, description };
    const original = structuredClone(raw);
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].description, `${lead} ${history}. Funding includes the I. Roderick MacArthur Foundation.`);
    assert.equal(applyVerifiedEventFacts({ ...raw, description: polishDescription(description) }).description,
      events[0].description);
    for (const key of Object.keys(event)) assert.equal(events[0][key], event[key], key);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    assert.deepEqual(raw, original);
    for (const other of [
      { ...raw, date: "2026-12-04" },
      { ...raw, url: "https://paloalto.bibliocommons.com/events/another-film" },
    ]) assert.equal(applyVerifiedEventFacts(other), other);
  }
  const correctedSource = { ...event, description: "The screening includes a discussion. No television-rights claim is made." };
  assert.deepEqual(applyVerifiedEventFacts(correctedSource), correctedSource);
  const alias = { ...event, url: event.url.replace("/events/", "/v2/events/"), description: `${history} and currently, Bravo-the IndependentFilm Channel retains the rights to cablecast the film.` };
  assert.equal(applyVerifiedEventFacts(alias).description, `${history}.`);
});

test("Tangling the Digital keeps exhibition facts through sparse intake and carried blurbs", async () => {
  const raw = {
    id: "stanford-53948654465100-2026-10-21", date: "2026-10-21",
    title: "Tangling the Digital: Weaving, Printmaking, Computing",
    url: "https://events.stanford.edu/event/tangling-the-digital-weaving-printmaking-computing",
    venue: "McMurtry Building", city: "palo-alto", time: "1:00 PM", endTime: "5:00 PM",
    ongoing: false, category: "education", cost: null,
    description: "Digital objects are often seen as alien to craft, as though no hands had shaped them.",
    blurb: "See how weaving, printmaking, and computing intersect in this talk on digital craft.",
  };
  const original = structuredClone(raw);
  const events = [{ ...raw }];
  const stats = await resolveEventBlurbs(events, { enabled: false });
  const corrected = events[0];
  assert.equal(corrected.category, "arts");
  assert.equal(corrected.cost, "free");
  assert.match(corrected.description, /Coulter Art Gallery/);
  assert.match(corrected.description, /Monday–Friday, 1–5 PM; closed November 23–27/);
  assert.match(corrected.blurb, /free exhibition/);
  assert.doesNotMatch(corrected.blurb, /talk/);
  for (const key of ["id", "date", "title", "url", "venue", "city", "time", "endTime", "ongoing"]) {
    assert.equal(corrected[key], raw[key], key);
  }
  assert.equal(stats.generated, 0);
  assert.deepEqual(raw, original);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  for (const other of [
    { ...raw, date: "2026-09-28" },
    { ...raw, date: "2026-12-05" },
    { ...raw, url: "https://events.stanford.edu/event/a-separate-talk" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("homework blurbs cannot expand a program's published subject coverage", () => {
  const event = {
    title: "Homework Help for Grades K-6", venue: "Cupertino Library",
    description: "Free homework help with a trained tutor. No registration is required.",
  };
  for (const copy of [
    "Bring your homework and work with a trained tutor for free help in any subject.",
    "Get free homework help in all school subjects.",
    "Tutors can help with every academic subject.",
  ]) assert.equal(eventCopyFactConflict(copy, event), "unsupported tutoring subject coverage");
  assert.equal(eventCopyFactConflict("Bring your homework and work with a trained tutor for free.", event), null);
  assert.equal(eventCopyFactConflict(
    "Get homework help in any subject.",
    { ...event, description: "Get homework help in any subject with a live online tutor." },
  ), null);
  assert.equal(eventCopyFactConflict(
    "Explore any subject in a painting.", { title: "Open Art Studio", description: "Paint together." },
  ), null);
  assert.equal(eventCopyFactConflict(
    "Homework Help has free trained tutors. Open Art Studio lets you paint any subject.", event,
  ), null);
});

test("unsupported subject coverage is rejected from carried and cached homework blurbs", async (t) => {
  const event = {
    title: "Homework Help for Grades K-6", venue: "Cupertino Library",
    date: "2026-10-20", time: "4:30 PM",
    url: "https://sccl.bibliocommons.com/events/6a86814fdb86e4004d866f3f",
    description: "Free homework help with a trained tutor. No registration is required.",
    blurb: "Bring your homework and work with a trained tutor for free help in any subject.",
  };
  const cache = { byKey: { [eventBlurbCacheKey(event)]: { blurb: event.blurb } } };
  const cachePath = fileURLToPath(new URL("../../data/south-bay/event-blurb-cache.json", import.meta.url));
  const originalRead = fs.readFileSync;
  t.mock.method(fs, "readFileSync", (path, ...args) =>
    path === cachePath ? JSON.stringify(cache) : originalRead(path, ...args));
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
  const events = [{ ...event }];
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].blurb, undefined);
  assert.equal(stats.generated, 0);
  assert.equal(stats.cache_hits, 0);
  for (const field of ["title", "venue", "date", "time", "url", "description"]) {
    assert.equal(events[0][field], event[field]);
  }
  assert.match(event.blurb, /any subject/);
});

test("Stanford's Crossover uses the outdoor fan-fest site without claiming free admission", () => {
  const raw = {
    date: "2026-10-23", title: "The Crossover: Basketball Fan Fest",
    url: "https://gostanford.com/the-crossover-2026", venue: "Stanford Stadium",
    address: "Stanford Stadium, 625 Nelson Rd, Stanford, CA", kidFriendly: false,
    time: "5:30 PM", endTime: "6:30 PM", cost: null, category: "family",
    description: "A free outdoor preseason basketball event before the football game, featuring a shooting competition, kids' dunk contest, meet-and-greets with Stanford student-athletes, and free T-shirts.",
    blurb: "Watch a shooting competition and kids' dunk contest at this outdoor basketball fan fest.",
  };
  const corrected = applyVerifiedEventFacts(raw);
  assert.equal(corrected.venue, "Cobb Track and Angell Field — Hammer Throw area");
  assert.equal(corrected.address, "");
  assert.equal(corrected.kidFriendly, true);
  assert.match(corrected.description, /^An outdoor preseason/);
  assert.match(corrected.description, /free T-shirts/);
  for (const key of ["date", "time", "endTime", "cost", "category", "blurb"]) assert.equal(corrected[key], raw[key]);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const other = { ...raw, date: "2027-10-23" };
  assert.equal(applyVerifiedEventFacts(other), other);
});

test("Don Ross and Julie Malía link to tickets and show both advertised times", () => {
  const raw = {
    date: "2027-01-16",
    time: null,
    cost: null,
    url: "https://live.stanford.edu/news/discover-don-ross-and-julie-malia-german-precision-meets-canadian-groove",
  };
  const reviewed = applyVerifiedEventFacts(raw);
  assert.deepEqual(reviewed, {
    date: raw.date,
    time: "7:00 PM",
    cost: "paid",
    url: "https://live.stanford.edu/events/26-27season/studio/don-ross-and-julie-malia/",
    address: "327 Lasuen St, Stanford, CA 94305",
    attendanceNote: "Stanford Live lists performances at 7 PM and 9 PM.",
  });
  assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  assert.equal(applyVerifiedEventFacts({ ...reviewed, time: "9:00 PM" }).time, "9:00 PM");
  const anotherDate = { ...raw, date: "2027-01-17" };
  assert.deepEqual(applyVerifiedEventFacts(anotherDate), anotherDate);
});

test("Stanford's December 8 tabletop game night appears under Community", () => {
  const raw = {
    date: "2026-12-08",
    category: "arts",
    url: "https://events.stanford.edu/event/game-nights-green-timescape-charles-dickens-dilemma-2026",
    attendanceNote: "Room 118.",
  };
  assert.deepEqual(applyVerifiedEventFacts(raw), { ...raw, category: "community" });
  const anotherEvent = { ...raw, url: "https://events.stanford.edu/event/a-dickens-reading" };
  assert.deepEqual(applyVerifiedEventFacts(anotherEvent), anotherEvent);
});

test("the verified Stanford Live performances retain their music category", () => {
  for (const raw of [
    { date: "2026-10-23", time: "7:00 PM", url: "https://live.stanford.edu/events/26-27season/studio/jontavious-willis/", category: "community" },
    { date: "2026-10-23", time: "9:00 PM", url: "https://live.stanford.edu/events/26-27season/studio/jontavious-willis/", category: "community" },
    { date: "2026-11-11", time: "7:00 PM", url: "https://live.stanford.edu/events/26-27season/studio/bob-marley/", category: "education" },
  ]) {
    const corrected = applyVerifiedEventFacts(raw);
    assert.equal(corrected.category, "music");
    assert.equal(corrected.time, raw.time);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    const other = { ...raw, date: "2027-10-23" };
    assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("Cielo's opening night keeps its published hours and hotel address through stale intake", () => {
  const raw = {
    id: "replacement-cielo-id", date: "2026-11-27",
    title: "Cielo Hotel Valencia Rooftop Holiday Experience", city: "san-jose",
    time: "9:00 PM", endTime: null, venue: "Santana Row",
    address: "377 Santana Row, San Jose, CA 95128", cost: null,
    url: "https://santanarow.com/event/cielo-hotel-valencia-rooftop-holiday-experience/",
  };
  const original = structuredClone(raw);
  const corrected = applyVerifiedEventFacts(raw);
  assert.deepEqual(corrected, {
    ...raw, time: "5:00 PM", endTime: "9:00 PM",
    venue: "Cielo Rooftop at Hotel Valencia", address: "355 Santana Row, San Jose, CA 95128",
  });
  assert.deepEqual(raw, original);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  for (const other of [
    { ...raw, date: "2027-11-27" },
    { ...raw, url: "https://santanarow.com/event/another-event/" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("MACLA's October 23 concert keeps paid admission and the performance clock through sparse publication", async () => {
  const raw = {
    id: "replacement-macla-id", date: "2026-10-23",
    title: "MACLA Presents: Diana Gameros in Concert Ft. Magik*Magik",
    venue: "MACLA", city: "san-jose", time: "7:30 PM", endTime: "9:30 PM",
    cost: "free", url: "https://maclaarte.org/events/volveralaluz/",
    description: "Tickets on sale now!", blurb: "Hear Diana Gameros with Magik*Magik.",
  };
  const original = structuredClone(raw);
  const events = [{ ...raw }];
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].time, "8:00 PM");
  assert.equal(events[0].cost, "paid");
  assert.match(events[0].costNote, /General admission \$30/);
  assert.match(events[0].costNote, /\$10 student/);
  assert.match(events[0].attendanceNote, /Doors open at 7:30 PM/);
  for (const key of ["id", "title", "date", "endTime", "venue", "city", "url", "description", "blurb"]) {
    assert.equal(events[0][key], raw[key], key);
  }
  assert.equal(stats.generated, 0);
  assert.deepEqual(raw, original);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const registration of ["full", "closed", "appointment-only"]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  for (const other of [
    { ...raw, date: "2027-10-23" },
    { ...raw, url: "https://maclaarte.org/events/another-concert/" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("Linden Tree's replacement book club retains its signup and age restrictions", async () => {
  const raw = {
    id: "replacement-book-club-id", date: "2026-10-25", time: "4:00 PM",
    title: "Middle Grade Book Club: Brittle Magic", venue: "Linden Tree Books",
    url: "https://www.lindentreebooks.com/events-calendar/", cost: "free",
    kidFriendly: false, description: "",
    blurb: "Discuss Brittle Magic with fellow middle grade readers.",
  };
  const original = structuredClone(raw);
  const events = [{ ...raw }];
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].registration, "required");
  assert.equal(events[0].kidFriendly, true);
  assert.match(events[0].attendanceNote, /ages 9 and up/i);
  assert.match(events[0].attendanceNote, /RSVP by email/i);
  assert.match(events[0].attendanceNote, /Kate O'Shaughnessy will not attend/);
  for (const key of ["title", "date", "time", "venue", "url", "cost", "description", "blurb"]) {
    assert.equal(events[0][key], raw[key], key);
  }
  assert.equal(stats.generated, 0);
  assert.deepEqual(raw, original);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const registration of ["full", "closed", "appointment-only"]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  for (const other of [
    { ...raw, date: "2027-10-25" },
    { ...raw, title: "Storytime with Oliver Chin" },
    { ...raw, venue: "Another bookstore" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("the November 14 JAMsj dedication preserves free admission and required RSVP through publication", async () => {
  const raw = {
    id: "replacement-museum-id", date: "2026-11-14",
    title: "World War II Japanese American Veteran Monument: Dedication & Gathering",
    venue: "Japanese American Museum of San Jose", city: "san-jose",
    time: "9:30 AM", endTime: "11:30 AM", cost: "paid",
    url: "https://www.jamsj.org/upcoming-events/cgm-dedication",
    description: "A community gathering and monument dedication.",
    blurb: "Gather at the museum for a monument dedication.",
  };
  const original = structuredClone(raw);
  const expected = {
    ...raw, cost: "free", registration: "required",
    attendanceNote: "Free with RSVP. See the museum's event page for signup details.",
  };
  const events = [{ ...raw }];
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.deepEqual(events[0], expected);
  assert.equal(requiresAdvanceRegistration(events[0]), true);
  assert.equal(stats.generated, 0);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  assert.deepEqual(raw, original);
  for (const registration of ["full", "closed", "appointment-only"]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  for (const other of [
    { ...raw, date: "2027-11-14" },
    { ...raw, url: "https://www.jamsj.org/upcoming-events/another-dedication" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("Fall Family Day keeps the city's dated end time, free admission and source through intake", async () => {
  const { normalizeInboundEventPresentation } = await import("../../../scripts/lib/inbound-event-normalize.mjs");
  const url = "https://www.paloalto.gov/Events-Directory/Community-Services/2026-Fall-Family-Day";
  const intake = {
    title: "Fall Family Day", startsAt: "2026-10-18T14:00:00-07:00", endsAt: "2026-10-18T16:30:00-07:00",
    location: "Palo Alto Art Center, 1313 Newell Road, Palo Alto, CA 94303", sourceUrl: null,
  };
  const originalIntake = structuredClone(intake);
  const presentation = normalizeInboundEventPresentation(intake);
  assert.equal(presentation.time, "2:00 PM");
  assert.equal(presentation.endTime, "4:15 PM");
  assert.equal(presentation.url, url);
  const raw = {
    id: "replacement-newsletter-id", date: "2026-10-18", title: intake.title,
    venue: "Palo Alto Art Center", city: "palo-alto", address: intake.location,
    time: "2:00 PM", endTime: "4:30 PM", url: "", cost: null,
    description: "Family-friendly art activities inspired by the fall exhibition.",
    blurb: "Make art at the Palo Alto Art Center.",
  };
  const events = [{ ...raw }];
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.deepEqual(events[0], { ...raw, endTime: "4:15 PM", url, cost: "free" });
  assert.equal(stats.generated, 0);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  assert.deepEqual(intake, originalIntake);
  assert.equal(raw.endTime, "4:30 PM");
  for (const other of [
    { ...raw, date: "2027-10-18" },
    { ...raw, title: "Another Family Day" },
    { ...raw, venue: "Another Art Center" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("the dated Roots newsletter and organizer records converge before cross-source dedupe", async () => {
  const { normalizeInboundEventPresentation } = await import("../../../scripts/lib/inbound-event-normalize.mjs");
  const { fuzzyDedupEvents } = await import("./eventFuzzyDedup.mjs");
  const intake = {
    title: "San Jose Roots Festival", startsAt: "2026-11-07T12:00:00-08:00", endsAt: "2026-11-07T16:00:00-08:00",
    location: "San Pedro Square Market, W. St John Street, San Jose, CA", sourceUrl: null,
  };
  const presentation = normalizeInboundEventPresentation(intake);
  const raw = {
    id: "replacement-newsletter-id", date: "2026-11-07", city: "san-jose",
    title: intake.title, venue: "San Pedro Square Market", address: intake.location,
    time: presentation.time, endTime: presentation.endTime, url: presentation.url,
    category: "arts", source: "City Newsletter", description: "A free festival celebrating San Jose's history.",
    blurb: "Celebrate San Jose's history with the community.",
  };
  const organizer = {
    ...raw, id: "organizer-id", title: "San José Roots", venue: "History Park",
    source: "History San Jose", description: "", url: "https://historysanjose.org/event/san-jose-roots/",
  };
  const original = structuredClone([raw, organizer]);
  const events = [raw, organizer].map((event) => ({ ...event }));
  await resolveEventBlurbs(events, { enabled: false });
  const { kept, droppedCount } = fuzzyDedupEvents(events);
  assert.equal(droppedCount, 1);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].title, "San José Roots");
  assert.equal(kept[0].venue, "Gonzales/Peralta Adobe");
  assert.equal(kept[0].address, "87 N San Pedro St., San José");
  assert.equal(kept[0].cost, "free");
  assert.equal(presentation.url, organizer.url, "the raw newsletter also gets the verified link before dedupe");
  assert.equal(presentation.venue, "Gonzales/Peralta Adobe");
  assert.equal(kept[0].time, "12:00 PM");
  assert.equal(kept[0].endTime, "4:00 PM");
  assert.deepEqual([raw, organizer], original);
  assert.deepEqual(applyVerifiedEventFacts(kept[0]), kept[0]);
  for (const other of [{ ...raw, date: "2027-11-07" }, { ...raw, venue: "Another Library" }, { ...raw, title: "Another Roots Concert" }]) {
    assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("Evergreen's dated bilingual sessions keep their attendance facts without conflicting monthly claims", async () => {
  const { polishDescription } = await import("../../../scripts/generate-events.mjs");
  for (const [date, sourceId] of [
    ["2026-10-19", "6a555243dee4ff5300c93bf4"],
    ["2026-10-20", "6a5553c764ed854800a5510a"],
  ]) {
    const raw = {
      id: `sjpl-${sourceId}`, date,
      title: "Music and Movement in Vietnamese and English and Craft",
      venue: "Evergreen Library", address: "2635 Aborn Rd San Jose", city: "san-jose",
      time: "4:30 PM", endTime: "5:30 PM", cost: "free", registration: "none",
      url: `https://sjpl.bibliocommons.com/events/${sourceId}`,
      description: "We host Vietnamese Storytime and Craft every Friday, plus a special bilingual session on the fourth Tuesday of each month. Free, no registration is required. Thứ Sáu hằng tuần có hoạt động kể chuyện và thủ công tiếng Việt; riêng thứ Ba tuần thứ tư hằng tháng sẽ có chương trình kể chuyện song ngữ đặc biệt. Chương trình hoàn toàn miễn phí và không cần phải đăng ký trước.",
      blurb: "Sing songs and do movement activities in Vietnamese and English with the whole family at Evergreen Library.",
    };
    const expected = "We host Vietnamese Storytime and Craft every Friday. Free, no registration is required. Thứ Sáu hằng tuần có hoạt động kể chuyện và thủ công tiếng Việt. Chương trình hoàn toàn miễn phí và không cần phải đăng ký trước.";
    const original = structuredClone(raw);
    const events = [{ ...raw, description: polishDescription(raw.description) }];
    const stats = await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].description, expected);
    assert.deepEqual({ ...events[0], description: raw.description }, raw);
    assert.deepEqual(raw, original);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    assert.equal(stats.generated, 0);
    for (const other of [
      { ...raw, date: "2026-10-27" },
      { ...raw, url: "https://sjpl.bibliocommons.com/events/another-session" },
    ]) assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("stale BioBlitz snapshots retain the dated Milpitas entrance and required RSVP", async () => {
  const url = "https://www.eventbrite.com/e/coyote-creek-trail-bioblitz-tickets-1999128802062?aff=post";
  const raw = {
    id: "replacement-post-id", date: "2026-10-18", title: "Coyote Creek Trail BioBlitz",
    city: "san-jose", venue: "Coyote Creek", address: "", url,
    time: "9:00 AM", endTime: "11:30 AM", cost: "free", description: "",
    blurb: "Join a community survey of plants and wildlife along Coyote Creek Trail.",
  };
  for (const sourceUrl of [url, url.split("?")[0], "https://261018-bioblitz.eventbrite.com/"]) {
    const events = [{ ...raw, url: sourceUrl }];
    const stats = await resolveEventBlurbs(events, { enabled: false });
    const corrected = events[0];
    assert.equal(corrected.city, "milpitas");
    assert.equal(corrected.venue, "Coyote Creek Trail");
    assert.equal(corrected.address, "Ranch Dr. and Alviso Milpitas Rd, Milpitas, CA 95035");
    assert.equal(corrected.registration, "required");
    assert.equal(requiresAdvanceRegistration(corrected), true);
    assert.match(corrected.attendanceNote, /Ranch Drive entrance/);
    const { city, venue, address, registration, attendanceNote, ...preserved } = corrected;
    assert.deepEqual({ ...preserved, city: raw.city, venue: raw.venue, address: raw.address }, { ...raw, url: sourceUrl });
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    assert.equal(stats.generated, 0);
  }
  for (const registration of ["full", "closed", REGISTRATION_APPOINTMENT]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  for (const other of [
    { ...raw, date: "2026-10-25" },
    { ...raw, url: "https://example.org/another-bioblitz" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
  assert.equal(raw.city, "san-jose");
});

test("stale Edenvale tech-help copy retains the verified Chinese language option", async () => {
  const { polishDescription } = await import("../../../scripts/generate-events.mjs");
  const tail = "Would you like to find out more about computers? Learn at your own pace! No registration or appointment required.";
  for (const sentence of [
    "Offered in-person, in English or.",
    "Offered in person, in English.",
    "Offered in-person, in English.",
    "",
  ]) {
    const raw = {
      id: "sjpl-6a07b6ef278f7c2f008d79d9", date: "2026-10-20",
      title: "1:1 Tech Mentor", venue: "Edenvale Library", city: "san-jose",
      time: "3:30 PM", endTime: "5:30 PM", cost: "free",
      url: "https://sjpl.bibliocommons.com/events/6a07b6ef278f7c2f008d79d9",
      description: `Free. ${sentence} ${tail}`.replaceAll("  ", " "),
      blurb: "Get one-on-one help using your computer.",
    };
    const events = [{ ...raw, description: polishDescription(raw.description) }];
    const stats = await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].description,
      `Free. Offered in person, in English or Chinese. ${tail}`);
    assert.deepEqual({ ...events[0], description: raw.description }, raw);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    assert.equal(stats.generated, 0);
    assert.equal(raw.description, `Free. ${sentence} ${tail}`.replaceAll("  ", " "));
    for (const other of [
      { ...raw, date: "2026-10-27" },
      { ...raw, url: "https://sjpl.bibliocommons.com/events/another-tech-session" },
    ]) assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("the verified sold-out concert cannot return as an available stale ticket listing", async () => {
  const raw = {
    id: "replacement-ticket-id", date: "2026-11-12", time: "7:00 PM",
    title: "Tauren Wells: Air1 Worship Now Tour - San Jose, CA", venue: "Cathedral of Faith",
    url: "https://www.ticketweb.com/event/sold-out-tauren-wells-air1-cathedral-of-faith-tickets/14232924",
    description: "The Air1 Worship Now Tour returns this fall.",
    blurb: "Hear Tauren Wells at Cathedral of Faith.",
  };
  const events = [{ ...raw }];
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].registration, "full");
  assert.match(events[0].attendanceNote, /Tickets are sold out/);
  assert.equal(requiresAdvanceRegistration(events[0]), true);
  assert.equal(stats.generated, 0);
  const { registration, attendanceNote, ...preserved } = events[0];
  assert.deepEqual(preserved, raw);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  assert.equal(applyVerifiedEventFacts({ ...raw, registration: "closed" }).registration, "closed");
  assert.equal(raw.registration, undefined);
  for (const other of [
    { ...raw, date: "2027-11-12" },
    { ...raw, url: "https://www.ticketweb.com/event/a-different-show/14232925" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("older museum snapshots cannot turn a full in-person lecture into a walk-up recommendation", async () => {
  const raw = {
    id: "replacement-snapshot-id", date: "2026-10-21", time: "5:30 PM", endTime: "7:00 PM",
    title: "Not Quite Created Equal? Who Got Left Out of the Declaration of Independence",
    venue: "Los Altos History Museum", city: "los-altos", cost: null,
    url: "https://www.losaltoshistory.org/events/not-quite-created-equal-who-got-left-out-of-the-declaration-of-independence/",
    description: "Caroline Winterer discusses the Declaration of Independence.",
    blurb: "Hear Caroline Winterer discuss who the Declaration included.",
  };
  const events = [{ ...raw }];
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.equal(requiresAdvanceRegistration(events[0]), true);
  assert.equal(events[0].registration, "full");
  assert.match(events[0].attendanceNote, /In-person attendance is full/);
  assert.match(events[0].attendanceNote, /Register.*via Zoom/);
  const { registration, attendanceNote, ...preserved } = events[0];
  assert.deepEqual(preserved, raw);
  assert.equal(stats.generated, 0);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  assert.equal(applyVerifiedEventFacts({ ...raw, registration: "closed" }).registration, "closed");
  assert.equal(raw.registration, undefined);
  for (const other of [
    { ...raw, date: "2027-10-21" },
    { ...raw, url: "https://www.losaltoshistory.org/events/another-lecture/" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("Milpitas ESL preserves dated sessions while disclosing conflicting term and assessment information", async () => {
  const occurrences = [
    ["2026-10-19", "6a5992919943bdf31e9f816b"],
    ["2026-10-21", "6a5992919943bdf31e9f816c"],
    ["2026-10-26", "6a5992919943bdf31e9f816d"],
    ["2026-10-28", "6a5992919943bdf31e9f816e"],
    ["2026-11-02", "6a5992919943bdf31e9f816f"],
    ["2026-11-04", "6a5992919943bdf31e9f8170"],
  ];
  for (const [date, sourceId] of occurrences) {
    for (const [rangeWord, booking] of [
      ["to", "Please follow the link to make an appointment for your ESL assessment: https://outlook.office.com/boo..."],
      ["and", "Please make an appointment for your ESL assessment."],
    ]) {
      const raw = {
        id: `sccl-${sourceId}`, date, time: "6:00 PM", endTime: "8:00 PM",
        url: `https://sccl.bibliocommons.com/events/${sourceId}`,
        title: "Free Adult ESL Class", venue: "Milpitas Library", city: "milpitas", cost: "free",
        description: `The class meets from 6:00 PM to 8:00 PM at the Milpitas Library Program Room between February 9th ${rangeWord} May 20th. Regular attendance is required. ESL assessment dates: July 27th - August 19th. Class Dates: August 17th, 2025 - November 18, 2026, Mon & Weds 6:00 PM - 8:00 PM. ${booking}`,
        blurb: "Practice English speaking and listening skills at a beginner-to-intermediate level.",
      };
      const events = [{ ...raw }];
      const stats = await resolveEventBlurbs(events, { enabled: false });
      const corrected = events[0];
      assert.equal(requiresAttendanceConfirmation(corrected), true);
      assert.match(corrected.attendanceNote, /July 27–August 19 assessment dates and conflicting class date ranges/);
      assert.match(corrected.description, /Program Room\. Regular attendance is required\./);
      assert.match(corrected.description, /Confirm assessment and enrollment availability with Milpitas Library\./);
      assert.doesNotMatch(corrected.description, /February 9|Class Dates:|2025|ESL assessment dates:|outlook\.office/);
      assert.equal(corrected.registration, undefined, "uncertainty must not invent a closed or appointment-only class");
      for (const field of ["id", "date", "time", "endTime", "url", "title", "venue", "city", "cost", "blurb"]) {
        assert.equal(corrected[field], raw[field]);
      }
      assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
      assert.equal(stats.generated, 0);
      for (const other of [
        { ...raw, date: "2027-10-19" },
        { ...raw, date: "2026-10-20" },
        { ...raw, url: "https://sccl.bibliocommons.com/events/another-esl-class" },
        { ...raw, venue: "Cupertino Library" },
        { ...raw, city: "cupertino" },
        { ...raw, description: "Free adult English classes meet Mondays and Wednesdays, August 17–November 18, 2026. Contact Milpitas Library for enrollment." },
      ]) assert.equal(applyVerifiedEventFacts(other), other);
      for (const registration of ["required", "full", "closed", REGISTRATION_APPOINTMENT]) {
        assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
      }
      assert.equal(raw.attendanceStatus, undefined, "do not mutate the source record");
    }
  }
});

test("verified concert times and links survive newsletter refreshes and changed intake IDs", async () => {
  const rows = [
    ["2027-03-16", "Buena Vista Orchestra", "Carriage House", "8:00 PM", "", "7:30 PM",
      "https://montalvoarts.org/experience/carriage-house-concerts/the-buena-vista-orchestra/", "paid"],
    ["2027-04-16", "Peter Asher: Songs and Stories", "Carriage House", "8:00 PM", "", "7:30 PM",
      "https://montalvoarts.org/experience/carriage-house-concerts/peter-asher-songs-and-stories/"],
    ["2027-03-19", "The Spinners", "Heritage Theatre", "8:00 PM", "", "8:00 PM",
      "https://www.heritagetheatre.org/2026-2027-season-of-shows"],
    ["2027-03-13", "Stanley Clarke and Hiromi with the PUBLIQuartet", "Bing Concert Hall", "7:30 PM",
      "https://stanfordlive.stanford.edu", "7:30 PM",
      "https://live.stanford.edu/events/26-27season/bing-concert-hall/stanley-clarke-and-hiromi-with-the-publiquartet/"],
    ["2027-04-03", "Jack West: Guitars on Life", "The Studio", "7:00 PM", "https://stanfordlive.stanford.edu", "7:00 PM",
      "https://live.stanford.edu/events/26-27season/studio/jack-west-guitars-on-life/"],
  ];
  for (const [date, title, venue, time, url, expectedTime, expectedUrl, expectedCost = null] of rows) {
    const raw = {
      id: "replacement-newsletter-id", date, title, venue, time, url,
      address: "Source address", cost: null, description: "A live concert.",
      blurb: "Hear a live concert.",
    };
    const events = [{ ...raw }];
    const stats = await resolveEventBlurbs(events, { enabled: false });
    const category = /^(?:Peter Asher|Jack West)/.test(title) ? { category: "music" } : {};
    assert.deepEqual(events[0], { ...raw, time: expectedTime, url: expectedUrl, cost: expectedCost, ...category });
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    assert.equal(stats.generated, 0);
    assert.equal(raw.time, time);
    for (const other of [
      { ...raw, date: "2028-04-16" },
      { ...raw, title: "An unrelated concert", venue: "Another theatre" },
    ]) assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("the ST Lee lecture retains required signup and never reopens a full or closed session", async () => {
  for (const registration of [undefined, "none", "required", "full", "closed", REGISTRATION_APPOINTMENT]) {
    const raw = {
      date: "2026-10-19", time: "4:00 PM", endTime: "5:00 PM", venue: "Encina Hall",
      title: "ST Lee Lecture featuring Former Congressman and Ambassador to Turkey Jeff Flake",
      url: "https://events.stanford.edu/event/st-lee-lecture-featuring-former-congressman-and-ambassador-to-turkey-jeff-flake",
      description: "Join Stanford's Freeman Spogli Institute for the ST Lee Lecture.",
      blurb: "Hear Stanford's St Lee Lecture.", registration,
    };
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    const expected = ["full", "closed", REGISTRATION_APPOINTMENT].includes(registration) ? registration : "required";
    assert.equal(events[0].registration, expected);
    assert.equal(requiresAdvanceRegistration(events[0]), true);
    assert.match(events[0].attendanceNote, /Registration is required/);
    assert.equal(events[0].blurb, "Hear Stanford's ST Lee Lecture.");
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    for (const field of ["date", "time", "endTime", "venue", "description", "url"]) {
      assert.equal(events[0][field], raw[field]);
    }
    for (const other of [
      { ...raw, date: "2027-10-19" },
      { ...raw, url: "https://events.stanford.edu/event/another-lecture" },
    ]) assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("late cache hits cannot restore incorrect university initials", async (t) => {
  const events = [
    {
      date: "2026-10-19", venue: "Encina Hall", time: "4:00 PM",
      title: "ST Lee Lecture featuring Former Congressman and Ambassador to Turkey Jeff Flake",
      url: "https://events.stanford.edu/event/st-lee-lecture-featuring-former-congressman-and-ambassador-to-turkey-jeff-flake",
    },
    {
      date: "2026-10-23", venue: "Lucas 106", time: "12:00 PM",
      title: "ISA Research Seminar: Vahid Akbari (University of Nottingham)",
      url: "https://events.scu.edu/leavey-school-of-business/event/518247-isa-research-seminar-vahid-akbari-university-of",
    },
  ];
  const cache = { byKey: {
    [eventBlurbCacheKey(events[0])]: { blurb: "Hear Stanford's St Lee Lecture." },
    [eventBlurbCacheKey(events[1])]: { blurb: "Hear the Isa Research Seminar." },
  } };
  const original = structuredClone(cache);
  const cachePath = fileURLToPath(new URL("../../data/south-bay/event-blurb-cache.json", import.meta.url));
  const originalRead = fs.readFileSync;
  t.mock.method(fs, "readFileSync", (path, ...args) =>
    path === cachePath ? JSON.stringify(cache) : originalRead(path, ...args));
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.equal(stats.cache_hits, 2, "exercise actual late cache assignment with no carried blurb");
  assert.equal(stats.generated, 0);
  assert.equal(events[0].blurb, "Hear Stanford's ST Lee Lecture.");
  assert.equal(events[1].blurb, "Hear the ISA Research Seminar.");
  for (const event of events) assert.deepEqual(applyVerifiedEventFacts(event), event);
  assert.deepEqual(cache, original, "dated repairs must not rewrite copy shared with other occurrences");
});

test("the Cupertino kite occurrence keeps its spelling across source notes and blurb refreshes", async () => {
  const raw = {
    date: "2026-10-26", url: "https://sccl.bibliocommons.com/events/6ab70960d6cf1f1a037de276",
    title: "Saranggola (Kite) Craft for Kids", venue: "Cupertino Library",
    time: "4:00 PM", endTime: "4:30 PM", cost: "free",
    description: "Make a sarrangola kite in room 101. Space is limited.",
    attendanceNote: "Make a sarrangola kite in room 101. Space is limited.",
    blurb: "Make a simple Filipino sarrangola kite.",
  };
  for (const blurb of [raw.blurb, undefined]) {
    const events = [{ ...raw, blurb }];
    const stats = await resolveEventBlurbs(events, { enabled: false });
    assert.match(events[0].blurb, /Filipino saranggola kite/);
    assert.equal(events[0].description, "Make a saranggola kite in room 101. Space is limited.");
    assert.equal(events[0].attendanceNote, events[0].description);
    for (const field of ["date", "url", "title", "venue", "time", "endTime", "cost"]) {
      assert.equal(events[0][field], raw[field]);
    }
    assert.equal(stats.generated, 0);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  }
  assert.match(raw.attendanceNote, /sarrangola/);
  for (const other of [
    { ...raw, date: "2027-10-26" },
    { ...raw, url: "https://sccl.bibliocommons.com/events/another-kite-craft" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("the Los Gatos gratitude class discloses conflicting rooms without selecting one on refresh", async () => {
  const raw = {
    date: "2026-11-03", url: "https://losgatosca.libcal.com/event/17036748",
    title: "Kids Mindful Art: Gratitude Trees (Ages 7-12)", venue: "Los Gatos Library",
    address: "100 Villa Ave, Los Gatos, CA 95030", time: "4:00 PM", endTime: "5:00 PM",
    registration: "required", cost: "free",
    description: "Make a gratitude tree with Makiko Niwa. This class will take place in the Technology Lab on the 2nd floor.",
    blurb: "Make a gratitude tree in the second-floor Technology Lab.",
  };
  for (const blurb of [raw.blurb, undefined]) {
    const events = [{ ...raw, blurb }];
    const stats = await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].description, "Make a gratitude tree with Makiko Niwa.");
    assert.doesNotMatch(events[0].blurb, /Technology Lab|Conference Room/);
    assert.match(events[0].attendanceNote, /location field says Conference Room/);
    assert.match(events[0].attendanceNote, /description says the second-floor Technology Lab/);
    for (const field of ["date", "url", "title", "venue", "address", "time", "endTime", "registration", "cost"]) {
      assert.equal(events[0][field], raw[field]);
    }
    assert.equal(stats.generated, 0);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  }
  assert.match(raw.blurb, /second-floor Technology Lab/);
  for (const other of [
    { ...raw, date: "2027-11-03" },
    { ...raw, url: "https://losgatosca.libcal.com/event/another-art-class" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("online library sessions cannot acquire a physical attendance claim from carried or cached copy", async () => {
  const blurb = "Practice everyday English conversation with fellow adult learners in a relaxed weekly session at the library.";
  const event = {
    title: "English Language Learners' (ELL) Conversation Club (via Pearl and Cambrian)",
    date: "2026-10-20", time: "11:00 AM", venue: "San Jose Public Library", virtual: true,
    url: "https://sjpl.bibliocommons.com/events/6938708d1e64afd01e4e250f",
    description: "We meet online on Tuesdays, 11 AM–12 PM. Register to receive the Zoom meeting link.",
    registration: "required", blurb,
  };
  assert.equal(eventCopyFactConflict(blurb, event), "physical library attendance for online event");
  for (const virtual of [false, undefined]) {
    assert.equal(eventCopyFactConflict(blurb, { ...event, virtual }), null);
  }
  for (const copy of [
    "Practice English conversation in a relaxed weekly online session.",
    "Discuss short stories with fellow readers at this virtual book club.",
    "Collect a book at the library before joining the online discussion.",
  ]) assert.equal(eventCopyFactConflict(copy, event), null);

  const events = [{ ...event }];
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].blurb, undefined);
  assert.equal(stats.generated, 0);
  assert.equal(stats.skipped, 1);
  for (const field of ["title", "date", "time", "venue", "virtual", "url", "description", "registration"]) {
    assert.equal(events[0][field], event[field]);
  }
  assert.equal(event.blurb, blurb);
});

test("Quilling Craft Club keeps its required signup when newsletter intake omits it", async () => {
  const raw = {
    date: "2026-11-04", url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/114375/",
    title: "Quilling Craft Club", venue: "Central Park Library - Heritage Pavilion",
    time: "11:00 AM", endTime: "12:00 PM", blurb: "Learn paper quilling at the library.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].registration, "required");
  assert.match(events[0].attendanceNote, /Registration is required; space is limited/);
  assert.equal(requiresAdvanceRegistration(events[0]), true);
  for (const [key, value] of Object.entries(raw)) assert.equal(events[0][key], value);
  for (const registration of ["full", "closed", "appointment-only"]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, registration }).registration, registration);
  }
  for (const other of [
    { ...raw, date: "2026-12-04" },
    { ...raw, url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/other/" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("Saratoga's verified winter clocks also repair stale retained occurrences", async () => {
  for (const [date, sourceId, time, endTime] of [
    ["2026-11-01", "2690", "2:00 PM", "5:00 PM"],
    ["2026-11-27", "2686", "3:00 PM", "5:00 PM"],
    ["2026-12-05", "2681", "6:30 PM", null],
    ["2026-11-27", "2687", "6:00 PM", "9:00 PM"],
    ["2026-11-27", "2698", "5:30 PM", "6:30 PM"],
    ["2026-11-14", "2696", "9:00 AM", "12:00 PM"],
    ["2026-12-12", "2697", "9:00 AM", "12:00 PM"],
  ]) {
    const raw = {
      date, url: `https://www.saratoga.ca.us/calendar.aspx?EID=${sourceId}`,
      title: "City event", time: "8:00 AM", endTime: "11:00 AM", venue: "Source venue",
    };
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.deepEqual(events[0], { ...raw, time, endTime });
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    for (const other of [
      { ...raw, date: "2027-11-14" },
      { ...raw, url: "https://www.saratoga.ca.us/calendar.aspx?EID=9999" },
    ]) assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("verified library walk-ins survive optional form deadlines without losing capacity terms", async () => {
  for (const [date, sourceId, title, condition] of [
    ["2026-10-24", "6a3f10c0f56bd86e00b95e69", "Language and Culture Swap", /requested but not required/],
    ["2026-10-24", "6a87354c46e4c80031cbd152", "Teen Entrepreneurs & Small Business Skills", /20 participants; preregistered teens receive priority/],
    ["2026-10-24", "68fc0358c313c23700ded894", "Easy Tech Seniors", /if space is available;.*10 attendees/],
    ["2026-10-22", "6a83721e4cb69d003e216ef0", "Chess Club for Kids", /encouraged but not required/],
    ["2026-11-24", "6a83713669166f088b92df7c", "Origami for Kids", /Advance signup is optional\. The library recommends it\./],
    ["2026-11-28", "6a3f10c0f56bd86e00b95e6e", "Language and Culture Swap", /Advance signup is optional\./],
    ["2026-11-29", "6a88a8afb2047800299484a4", "Basic English Level 0", /Advance signup is optional\./],
    ["2026-11-29", "6a3f10cc4407827f8aa7ada3", "Basic English Level 1", /Advance signup is optional\./],
  ]) {
    for (const registration of ["required", "full", "closed"]) {
      const raw = {
        date, url: `https://sjpl.bibliocommons.com/events/${sourceId}`,
        title, venue: "Source library", time: "2:00 PM", cost: "free",
        description: "The library's full participation terms.", registration,
        registrationClosesBy: "2026-09-24T18:00:00.000Z",
        blurb: "Join the library program.",
      };
      const original = structuredClone(raw);
      const events = [{ ...raw }];
      const stats = await resolveEventBlurbs(events, { enabled: false });
      assert.equal(events[0].registration, "none");
      assert.equal(events[0].registrationClosesBy, null);
      assert.equal(requiresAdvanceRegistration(events[0]), false);
      assert.equal(isRegistrationClosedForDay(events[0], date), false);
      assert.match(events[0].attendanceNote, condition);
      for (const field of ["title", "venue", "date", "time", "url", "cost", "description", "blurb"]) {
        assert.equal(events[0][field], raw[field]);
      }
      assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
      assert.deepEqual(raw, original);
      assert.equal(stats.generated, 0);
      assert.equal(applyVerifiedEventFacts({ ...raw, url: raw.url.replace("/events/", "/v2/events/") }).registration, "none");
      for (const other of [
        { ...raw, date: "2027-10-24" },
        { ...raw, url: "https://sjpl.bibliocommons.com/events/another-session" },
      ]) assert.equal(applyVerifiedEventFacts(other), other);
    }
  }
});

test("the St. Joseph's Hill hike retains its verified destination on sparse refresh", async () => {
  const raw = {
    date: "2026-10-31", url: "https://www.meetup.com/bay-area-hiking-walking-wellness-club/events/317070276/",
    title: "Green Excises Wellness Hike St.", venue: "Los Gatos Library", registration: "required",
    blurb: "Walk a group wellness hike.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].title, "Green Exercise Wellness Hike St. Joseph's Hill Preserve Rain or Shine");
  assert.deepEqual({ ...events[0], title: raw.title }, raw);
  for (const other of [
    { ...raw, date: "2026-11-01" },
    { ...raw, url: "https://www.meetup.com/another-group/events/123/" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("Bascom's optional craft signups do not become admission gates on refresh", async () => {
  for (const [date, sourceId, title, time] of [
    ["2026-10-18", "6a85eaec69166f088b934e2d", "LEGO Fun!", "2:00 PM"],
    ["2026-10-20", "6a83713669166f088b92df77", "Origami for Kids", "3:15 PM"],
    ["2026-10-27", "6a83713669166f088b92df78", "Origami for Kids", "3:15 PM"],
    ["2026-11-03", "6a83713669166f088b92df79", "Origami for Kids", "3:15 PM"],
  ]) {
    for (const registration of ["required", "full", "closed"]) {
      const raw = {
        date, url: `https://sjpl.bibliocommons.com/events/${sourceId}`,
        title, time, venue: "Bascom Library", cost: "free",
        description: "Registration recommended but not required.",
        blurb: "Make something at the library.", registration,
        registrationClosesBy: `${date}T21:00:00.000Z`,
      };
      const events = [{ ...raw }];
      const stats = await resolveEventBlurbs(events, { enabled: false });
      assert.equal(events[0].registration, "none");
      assert.equal(events[0].registrationClosesBy, null);
      assert.equal(requiresAdvanceRegistration(events[0]), false);
      assert.equal(isRegistrationClosedForDay(events[0], date), false);
      assert.equal(events[0].attendanceNote, "Registration is recommended but not required.");
      for (const field of ["title", "time", "date", "url", "venue", "cost", "description", "blurb"]) {
        assert.equal(events[0][field], raw[field]);
      }
      assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
      assert.equal(stats.generated, 0);
      assert.equal(raw.registration, registration);
      for (const other of [
        { ...raw, date: "2027-10-18" },
        { ...raw, url: "https://sjpl.bibliocommons.com/events/another-craft" },
      ]) assert.equal(applyVerifiedEventFacts(other), other);
    }
  }
});

test("Saratoga's enrolled ESL semester cannot become a walk-up on refresh", async () => {
  for (const [date, sourceId] of [
    ["2026-10-14", "6a5a9d66f4e5db3d00c27e15"],
    ["2026-10-19", "6a5a9d66f4e5db3d00c27e16"],
    ["2026-10-21", "6a5a9d66f4e5db3d00c27e17"],
    ["2026-10-26", "6a5a9d66f4e5db3d00c27e18"],
    ["2026-10-28", "6a5a9d66f4e5db3d00c27e19"],
    ["2026-11-02", "6a5a9d66f4e5db3d00c27e1a"],
  ]) {
    const raw = {
      id: `sccl-${sourceId}`, date, url: `https://sccl.bibliocommons.com/events/${sourceId}`,
      title: "Multi-Level ESL Class Session", venue: "Saratoga Library",
      time: "10:00 AM", endTime: "12:00 PM", registration: null,
      description: "Registration is now closed. Classes run August 31st to November 4th.",
      blurb: "Build your English speaking and listening skills with professional instructors.",
    };
    const events = [{ ...raw }];
    const stats = await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].registration, "closed");
    assert.equal(isRegistrationClosedForDay(events[0], date), true);
    assert.equal(requiresAdvanceRegistration(events[0]), true);
    assert.match(events[0].attendanceNote, /Registration is closed/);
    for (const field of ["title", "date", "url", "venue", "time", "endTime", "description", "blurb"]) {
      assert.equal(events[0][field], raw[field]);
    }
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    assert.equal(stats.generated, 0);
    assert.equal(raw.registration, null);
    for (const other of [
      { ...raw, date: "2027-10-19" },
      { ...raw, url: "https://sccl.bibliocommons.com/events/another-esl-class" },
    ]) assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("university source initials survive old cached title and blurb casing", async () => {
  for (const [date, url, title, blurb, expectedTitle, expectedBlurb] of [
    ["2026-10-19", "https://events.stanford.edu/event/ese-seminar-ines-azevedo-what-is-the-stanford-woods-institute-for-the-environment-a-journey-into-the-worlds-most-pressing-environmental-problems",
      "Ese Seminar - Inês Azevedo", "Hear the Ese Seminar.", "ESE Seminar - Inês Azevedo", "Hear the ESE Seminar."],
    ["2026-10-23", "https://events.scu.edu/leavey-school-of-business/event/518247-isa-research-seminar-vahid-akbari-university-of",
      "Isa Research Seminar: Vahid Akbari (University of Nottingham)", "Hear the Isa Research Seminar.",
      "ISA Research Seminar: Vahid Akbari (University of Nottingham)", "Hear the ISA Research Seminar."],
    ["2026-10-19", "https://events.stanford.edu/event/st-lee-lecture-featuring-former-congressman-and-ambassador-to-turkey-jeff-flake",
      "ST Lee Lecture featuring Former Congressman and Ambassador to Turkey Jeff Flake", "Hear Stanford's St Lee Lecture.",
      "ST Lee Lecture featuring Former Congressman and Ambassador to Turkey Jeff Flake", "Hear Stanford's ST Lee Lecture."],
  ]) {
    const raw = { date, url, title, blurb, venue: "University campus", time: "12:00 PM" };
    const events = [{ ...raw }];
    const stats = await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].title, expectedTitle);
    assert.equal(events[0].blurb, expectedBlurb);
    assert.equal(events[0].time, raw.time);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    assert.equal(stats.generated, 0);
    for (const other of [
      { ...raw, date: "2027-10-19" },
      { ...raw, url: "https://example.edu/another-seminar" },
    ]) assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("Bike to the Bay retains the county's all-ages classification and primary URL on refresh", async () => {
  const raw = {
    id: "inbound-5a0ec185106f165a", date: "2026-10-17", title: "Bike to the Bay Ride",
    url: "https://go.sparkpostmail.com/f/a/newsletter-tracking-link",
    venue: "W Hedding St to Alviso Marina County Park", time: "9:00 AM", endTime: null,
    cost: null, kidFriendly: false, audienceAge: "all",
    description: "A group bike ride from the County building at 70 W Hedding to Alviso Marina County Park.",
    blurb: "Ride with the group from the County building on Hedding Street to Alviso Marina County Park.",
  };
  const events = [{ ...raw }];
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.deepEqual(events[0], {
    ...raw, kidFriendly: true, url: "https://d3.santaclaracounty.gov/dayonthebay2026",
  });
  assert.equal(stats.generated, 0);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  assert.equal(raw.kidFriendly, false);
  for (const other of [
    { ...raw, date: "2027-10-17" },
    { ...raw, id: "another-ride", venue: "A different starting point" },
    { ...raw, id: "another-event", title: "A different event" },
    { ...raw, id: "another-ride", venue: "A different starting point", url: "https://d3.santaclaracounty.gov/dayonthebay2026" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("NeuroSphere does not choose between the library's conflicting grade ranges", async () => {
  for (const [date, sourceId] of [
    ["2026-10-18", "6a384108c134422d50e9a7b1"],
    ["2026-11-15", "6a384108c134422d50e9a7b2"],
    ["2026-12-20", "6a384108c134422d50e9a7b3"],
  ]) {
    for (const gradeSentence of [
      "NeuroSphere is a community for curious 2nd-7th graders about medicine!",
      "NeuroSphere is a community for 2nd-7th graders curious about medicine!",
    ]) {
      const raw = {
        id: `paloalto-${sourceId}`, date, url: `https://paloalto.bibliocommons.com/events/${sourceId}`,
        title: "Neurosphere: Neuroscience and More! Grades 3-8",
        venue: "Mitchell Park Library", time: "11:00 AM", endTime: "12:00 PM",
        cost: "free", registration: "required", kidFriendly: true, audienceAge: "kids",
        description: `Come join teen-led group NeuroSphere! ${gradeSentence} Explore brain function with hands-on activities. This program is open for 2nd-7th graders only.`,
        blurb: "Join a neuroscience workshop for students in grades 3-8.",
      };
      const events = [{ ...raw }];
      const stats = await resolveEventBlurbs(events, { enabled: false });
      const corrected = events[0];
      assert.equal(corrected.title, "NeuroSphere: Neuroscience and More!");
      assert.equal(corrected.description, "Come join teen-led group NeuroSphere! Explore brain function with hands-on activities.");
      assert.doesNotMatch(corrected.title + corrected.description + corrected.blurb, /graders|grades|2nd|3-8/i);
      assert.match(corrected.attendanceNote, /title lists grades 3–8.*description says grades 2–7 only/);
      assert.match(corrected.attendanceNote, /Confirm eligibility with Mitchell Park Library/);
      for (const field of ["id", "date", "url", "venue", "time", "endTime", "cost", "registration", "kidFriendly", "audienceAge"]) {
        assert.equal(corrected[field], raw[field]);
      }
      assert.equal(stats.generated, 0);
      assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
      assert.match(raw.description, /2nd-7th/);
      for (const other of [
        { ...raw, date: "2027-10-18" },
        { ...raw, url: "https://paloalto.bibliocommons.com/events/another-workshop" },
      ]) assert.equal(applyVerifiedEventFacts(other), other);
    }
  }
});

test("NeuroSphere follows the revised description and leaves resolved eligibility alone", () => {
  for (const [date, sourceId] of [
    ["2026-12-20", "6a384108c134422d50e9a7b3"],
    ["2027-01-10", "6b203be4c3c08a00336bfe8a"],
    ["2027-02-07", "6b203be4c3c08a00336bfe8b"],
    ["2027-03-07", "6b203be4c3c08a00336bfe8c"],
    ["2027-04-11", "6b203be4c3c08a00336bfe8d"],
  ]) {
    const raw = {
      date, url: "https://paloalto.bibliocommons.com/events/" + sourceId,
      title: "Neurosphere: Neuroscience and More! Grades 3-8", registration: "required",
      description: "NeuroSphere is a community for curious 2nd-8th graders about medicine! Explore brain function. This program is open for 2nd-8th graders only.",
      attendanceNote: "Bring a friend.",
    };
    const checked = applyVerifiedEventFacts(raw);
    assert.equal(checked.title, "NeuroSphere: Neuroscience and More!");
    assert.equal(checked.description, "Explore brain function.");
    assert.match(checked.attendanceNote, /^Bring a friend\..*grades 3–8.*grades 2–8 only/);
    assert.equal(checked.registration, "required");
    assert.deepEqual(applyVerifiedEventFacts(checked), checked);
    const stale = { ...checked, description: raw.description, attendanceNote: checked.attendanceNote.replace("2–8", "2–7") };
    assert.deepEqual(applyVerifiedEventFacts(stale), checked);
    for (const agreed of [
      { ...raw, title: "NeuroSphere: Neuroscience and More! Grades 2-8" },
      { ...raw, description: "This program is open for 3rd-8th graders only." },
    ]) assert.deepEqual(applyVerifiedEventFacts(agreed), agreed);
  }
});

test("Pageturners cannot restore a misspelled author or an unsupported Booker winner claim", async () => {
  for (const [date, sourceId] of [
    ["2026-11-12", "6759fea0da3a5e3d00ca4d1a"],
    ["2026-12-10", "6759fea0da3a5e3d00ca4d1b"],
  ]) {
    const raw = {
      date, url: `https://paloalto.bibliocommons.com/events/${sourceId}`,
      title: "Pageturners", time: "6:30 PM", endTime: "7:45 PM", venue: "Rinconada Library",
      description: "My Friends by Fredrik Bachman; visiting International Booker Prize winner Andrey Kurkov (Diary of an Invasion).",
      blurb: "Discuss books by Fredrik Bachman and International Booker Prize winner Andrey Kurkov.",
    };
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    for (const field of ["description", "blurb"]) {
      assert.match(events[0][field], /Fredrik Backman/);
      assert.match(events[0][field], /Andrey Kurkov/);
      assert.doesNotMatch(events[0][field], /Bachman|Booker Prize winner/);
    }
    for (const field of ["date", "url", "title", "time", "endTime", "venue"]) {
      assert.equal(events[0][field], raw[field]);
    }
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    for (const other of [
      { ...raw, date: "2027-11-12" },
      { ...raw, url: "https://paloalto.bibliocommons.com/events/another-book-club" },
    ]) assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("Hillview's October 18 storytime cannot inherit the source body's AM typo", async () => {
  const raw = {
    date: "2026-10-18", title: "Family Storytime", venue: "Hillview Library",
    url: "https://sjpl.bibliocommons.com/events/6aa86a287825b4006406d77d",
    time: "12:30 PM", endTime: "1:30 PM",
    blurb: "Join stories, songs, and movement activities with the whole family.",
  };
  for (const description of [
    "Storytime 12:30 - 1:00 am Stay & Play 1:00 - 1:30 pm. Free.",
    "Storytime: 12:30 - 1:00 am; Stay & Play: 1:00 - 1:30 pm. Free.",
  ]) {
    const events = [{ ...raw, description }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.match(events[0].description, /Storytime: 12:30 - 1:00 pm/);
    assert.doesNotMatch(events[0].description, /1:00 am/);
    assert.match(events[0].description, /Stay & Play:? 1:00 - 1:30 pm\. Free\./);
    assert.equal(events[0].time, raw.time);
    assert.equal(events[0].endTime, raw.endTime);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    for (const other of [
      { ...raw, description, date: "2027-10-18" },
      { ...raw, description, url: "https://sjpl.bibliocommons.com/events/another-storytime" },
    ]) assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("Halloween Candlelight cannot inherit the VBO card's unrelated ABBA program", async () => {
  const raw = {
    id: "hammertheatre-f4a357599047b1d0", date: "2026-10-30", time: "8:45 PM",
    title: "Fever presents Candlelight: A Haunted Evening of Halloween Classics",
    venue: "Hammer Theatre Center", url: "https://feverup.com/m/140936",
    description: "Fever presents Candlelight: Tribute to ABBA & More",
    blurb: "Watch a candlelit tribute performance of ABBA and other Halloween-season favorites at Hammer Theatre.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.match(events[0].description, /string quartet.*Halloween-inspired music/i);
  assert.match(events[0].blurb, /Halloween-inspired music/);
  assert.doesNotMatch(events[0].description + events[0].blurb, /ABBA/i);
  assert.equal(events[0].title, raw.title);
  assert.equal(events[0].time, raw.time);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const other of [
    { ...raw, date: "2027-10-30" },
    { ...raw, url: "https://feverup.com/m/another-concert" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("Queen vs. ABBA keeps both acts on the verified November and January concerts", async () => {
  const raw = {
    id: "hammertheatre-e0001fa8bc4f7aa4", date: "2027-01-31", time: "7:45 PM",
    title: "Fever presents Candlelight: Tribute to ABBA & More",
    venue: "Hammer Theatre Center", url: "https://feverup.com/m/415717",
    description: "", blurb: "Watch string musicians perform ABBA hits and other pop favorites by candlelight.",
  };
  for (const date of ["2026-11-29", "2027-01-31"]) {
    const events = [{ ...raw, date }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].title, "Fever presents Candlelight: Queen vs. ABBA");
    assert.match(events[0].description, /Queen and ABBA/);
    assert.match(events[0].blurb, /Queen and ABBA/);
    assert.equal(events[0].time, raw.time);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  }
  for (const other of [
    { ...raw, date: "2028-01-31" },
    { ...raw, url: "https://feverup.com/m/another-concert" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
  const corrected = applyVerifiedEventFacts(raw);
  const { retireSlugs, resolveRetired } = await import("./eventSlugLedger.mjs");
  const ledger = retireSlugs({ entries: [] }, [raw], [corrected], "2026-10-16");
  const { redirects, orphans } = resolveRetired(ledger, [corrected], [], "2026-10-16");
  assert.equal(
    redirects.get("2027-01-31-fever-presents-candlelight-tribute-to-abba-and-more"),
    "2027-01-31-fever-presents-candlelight-queen-vs-abba",
  );
  assert.deepEqual(orphans, []);
});

test("NUMU exhibitions use the visitor address when intake extracted the mailing box", () => {
  const raw = {
    date: "2027-01-22", venue: "New Museum Los Gatos",
    address: "New Museum Los Gatos, PO Box 1904, Los Gatos, CA 95031",
    url: "https://www.numulosgatos.org/exhibitions-2/belle-yang",
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.equal(fixed.address, "106 E. Main Street, Los Gatos, CA 95030");
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  assert.equal(applyVerifiedEventFacts({ ...raw, date: "2027-02-01" }).address, fixed.address,
    "an ongoing exhibition's daily date must not restore the mailing address");
  for (const other of [
    { ...raw, url: "https://example.org/exhibitions-2/belle-yang" },
    { ...raw, url: "https://www.numulosgatos.org/events/offsite-program" },
    { ...raw, venue: "Another Museum" },
    { ...raw, virtual: true },
    { ...raw, address: "A different published street address" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("the ongoing Ofrenda exhibit cannot invite visitors to its past reception", async () => {
  const raw = {
    date: "2026-10-16", ongoing: true, title: "Art of Remembrance Ofrenda Exhibit",
    venue: "King Library", url: "https://events.sjsu.edu/event/art-of-remembrance-ofrenda-exhibit-2026",
    description: "Explore vibrant ofrendas created by local artists. Enjoy live performances, artist presentations, hot chocolate,…",
    blurb: "See vibrant ofrendas made by local artists and catch live performances and artist presentations at King Library.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.doesNotMatch(events[0].description + events[0].blurb, /performances|presentations|reception|chocolate/);
  assert.match(events[0].blurb, /ofrendas.*local artists.*King Library/);
  for (const date of ["2026-10-09", "2026-11-05"]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, date }).blurb, events[0].blurb);
  }
  for (const other of [
    { ...raw, date: "2026-10-08" },
    { ...raw, date: "2026-11-06" },
    { ...raw, url: "https://events.sjsu.edu/event/another-exhibit" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("Masala Mic's rescheduled November event retains required signup and age conditions", () => {
  const raw = {
    date: "2026-11-01", title: "Masala Mic Monthly November 1, 2026",
    url: "https://www.meetup.com/masalamic/events/316730245/",
    city: "milpitas", venue: "India Community Center (ICC)",
    time: "5:00 PM", endTime: "9:00 PM", registration: "none", cost: null,
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.equal(fixed.registration, "required");
  assert.equal(requiresAdvanceRegistration(fixed), true);
  assert.match(fixed.attendanceNote, /signup and payment.*no children under 10/i);
  assert.equal(fixed.time, raw.time);
  assert.equal(fixed.endTime, raw.endTime);
  assert.equal(fixed.city, raw.city);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  assert.equal(applyVerifiedEventFacts({ ...raw, date: "2026-12-01" }).registration, "none");
});

test("Stanford's field trip keeps its departure bucket and the museum's real postal locality", () => {
  const raw = {
    date: "2026-10-16", city: "palo-alto", venue: "San Jose Musuem of Art",
    address: "110 S Market Street, San José, CA 95113",
    url: "https://events.stanford.edu/event/environmental-humanities-project-field-trip-reimagining-our-waterways-climate-and-art-symposium",
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.equal(fixed.city, "palo-alto");
  assert.equal(fixed.venue, "San José Museum of Art");
  assert.equal(fixed.locality, "San José");
  assert.equal(fixed.address, raw.address);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const other of [{ ...raw, date: "2027-10-16" }, { ...raw, url: "https://events.stanford.edu/event/another-trip" }]) {
    assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("MOAH's verified free repair session keeps its check-in deadline and item limit", () => {
  const raw = {
    date: "2026-11-08", url: "https://www.moah.org/moahevents/repair-cafe-of-silicon-valley-2",
    title: "Repair Cafe of Silicon Valley", cost: "paid", time: "11:00 AM", endTime: "3:00 PM",
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.equal(fixed.cost, "free");
  assert.match(fixed.attendanceNote, /two items.*2:30 PM.*earlier if capacity/);
  assert.equal(fixed.endTime, "3:00 PM", "the check-in deadline is not the event's closing time");
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  for (const other of [{ ...raw, date: "2027-11-08" }, { ...raw, url: "https://www.moah.org/another-event" }]) {
    assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("Gamble Garden's 2026 holiday marketplace pass covers both dates and kids 12 and under are free", () => {
  const admission = "$10 admission covers both days. Free for children ages 12 and under.";
  for (const date of ["2026-12-04", "2026-12-05"]) {
    const event = {
      date, url: `https://www.gamblegarden.org/event/holiday-marketplace/${date}/`,
      cost: null, kidFriendly: false,
    };
    const reviewed = applyVerifiedEventFacts(event);
    assert.deepEqual(reviewed, {
      ...event, cost: "low", costNote: admission, attendanceNote: admission,
      kidFriendly: true, audienceAge: "all",
    });
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
    const reticketed = {
      ...reviewed, cost: "paid", costNote: "Updated organizer pricing", attendanceNote: "Updated organizer pricing",
    };
    assert.deepEqual(applyVerifiedEventFacts(reticketed), reticketed);
    const nextYear = { ...event, date: date.replace("2026", "2027") };
    assert.equal(applyVerifiedEventFacts(nextYear), nextYear);
  }
});

test("Gamble Garden separates adults-only opening-night admission from family-night admission", () => {
  const opening = { date: "2026-12-03", url: "https://www.gamblegarden.org/event/opening-party/", cost: null };
  const familyNight = { date: "2026-12-04", url: "https://www.gamblegarden.org/event/once-upon-a-garden/", cost: null };
  const openingPrice = "$100 general admission. $80 for Gamble Garden members.";
  const familyPrice = "$45 general admission. $36 for Gamble Garden members. Free for children under 12 months.";
  assert.deepEqual(applyVerifiedEventFacts(opening), {
    ...opening, cost: "paid", costNote: openingPrice,
    audienceAge: "adult", kidFriendly: false, attendanceNote: `${openingPrice} Adults only.`,
  });
  assert.deepEqual(applyVerifiedEventFacts(familyNight), {
    ...familyNight, cost: "paid", costNote: familyPrice, attendanceNote: familyPrice,
  });
});

test("Gamble Garden's Holiday Tea ticket status follows the exact seating", () => {
  const raw = {
    date: "2026-12-04", title: "Holiday Tea", source: "Gamble Garden", cost: null,
    url: "https://www.gamblegarden.org/event/holiday-tea/2026-12-04/1/",
  };
  const costNote = "$85 general admission. $68 for Gamble Garden members.";
  for (const [date, seating, registration, notice] of [
    ["2026-12-04", "1", "required", ""],
    ["2026-12-05", "1", "required", ""],
    ["2026-12-04", "3", "full", "The 1 PM seating is sold out."],
    ["2026-12-05", "3", "closed", "Ticket sales for the 1 PM seating closed December 2 at 11:55 PM Pacific."],
  ]) {
    const event = { ...raw, date, url: `https://www.gamblegarden.org/event/holiday-tea/${date}/${seating}/` };
    const verified = applyVerifiedEventFacts(event);
    assert.deepEqual(verified, {
      ...event, cost: "paid", costNote, attendanceNote: [costNote, notice].filter(Boolean).join(" "), registration,
    });
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  }
  const closed = { ...raw, registration: "closed", attendanceNote: "Booking window closed." };
  assert.deepEqual(applyVerifiedEventFacts(closed), {
    ...closed, cost: "paid", costNote, attendanceNote: `Booking window closed. ${costNote}`,
  });
  for (const other of [
    { ...raw, date: "2027-12-04", url: raw.url.replace("2026", "2027") },
    { ...raw, url: "https://www.gamblegarden.org/event/another-tea/" },
  ]) {
    assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("Gamble Garden holiday luncheons retain the ticket status of each date", () => {
  const urlFor = day => `https://www.gamblegarden.org/event/holiday-luncheon-${day}/`;
  for (const [date, day, registration] of [
    ["2026-12-09", "wednesday", "closed"],
    ["2026-12-10", "thursday", "closed"],
    ["2026-12-11", "friday", "full"],
    ["2026-12-12", "saturday", "closed"],
  ]) {
    const event = { date, url: urlFor(day), registration: "required", cost: null };
    const corrected = applyVerifiedEventFacts(event);
    assert.equal(corrected.registration, registration);
    assert.equal(corrected.costNote, "$75 general admission. $60 for Gamble Garden members.");
    if (registration === "closed") {
      assert.equal(corrected.registrationClosesBy, "2026-12-07T17:00:00.000Z");
    } else {
      assert.match(corrected.attendanceNote, /offers a waitlist/);
      assert.equal(corrected.registrationClosesBy, undefined);
    }
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
  const sameUrlNextYear = { date: "2027-12-11", url: urlFor("friday"), registration: "required" };
  assert.equal(applyVerifiedEventFacts(sameUrlNextYear), sameUrlNextYear);
});

test("the January Los Gatos Cookbook Club discusses recipes without requiring a potluck", () => {
  const event = {
    id: "inbound-de17c00c33839abe", source: "City Newsletter", venue: "Los Gatos Library",
    date: "2027-01-27", title: "Cookbook Club: Quick and/or Easy", url: "",
    blurb: "Bring a quick-and-easy dish, from fast cooking to ready-made components, and swap cooking ideas at the monthly cookbook club meeting.",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.url, "https://www.losgatosca.gov/2338/Book-Clubs");
  assert.match(corrected.blurb, /what you made and the book you used/);
  assert.doesNotMatch(corrected.blurb, /bring/i);
  assert.deepEqual(applyVerifiedEventFacts({ ...event, blurb: undefined }), corrected);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  for (const changes of [{ date: "2027-02-24" }, { id: "another" }, { url: "https://example.org/club", blurb: "New instructions." }]) {
    const other = { ...event, ...changes };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("February 6 floral design has paid tickets and a January 31 registration deadline", () => {
  const event = {
    date: "2027-02-06", url: "https://www.gamblegarden.org/event/valentines-florals/", cost: null,
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.registration, "required");
  assert.match(corrected.costNote, /\$185.*\$148 for Gamble Garden members/);
  assert.match(corrected.attendanceNote, /January 31.*floral clippers/);
  assert.equal(isRegistrationClosedForDay(corrected, "2027-01-30"), false);
  assert.equal(isRegistrationClosedForDay(corrected, "2027-02-01"), true);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "full" }).registration, "full");
  const updated = { ...event, cost: "paid", costNote: "New price", registration: "closed", registrationClosesBy: "2027-01-24T08:00:00.000Z" };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  const other = { ...event, date: "2027-02-07" };
  assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("Gamble Garden workshops and the guided tour keep their verified admission terms", () => {
  for (const [date, slug, registration, price, admissionNote] of [
    ["2026-12-10", "wreath-making-workshop-thursday", "closed", "$185", /adults and teens/],
    ["2026-12-12", "wreath-making-workshop-saturday", "closed", "$185", /adults and teens/],
    ["2026-12-12", "rose-pruning-workshop", "required", "$40", /\$32 for Gamble Garden members/],
    ["2026-12-15", "watercolor", "full", "$90", /Ages 13 and up/],
    ["2026-12-15", "decembertour", "required", "$15", /Ages 10 and up/],
  ]) {
    const event = { date, url: `https://www.gamblegarden.org/event/${slug}/`, cost: null };
    const corrected = applyVerifiedEventFacts(event);
    assert.equal(corrected.cost, "paid");
    assert.ok(corrected.costNote.startsWith(price));
    assert.equal(corrected.registration, registration);
    assert.match(corrected.attendanceNote, admissionNote);
    if (slug === "decembertour") assert.equal(corrected.venue, "Gamble Garden, Main House Front Steps");
    if (slug.startsWith("wreath-making") || slug === "watercolor") assert.equal(corrected.kidFriendly, false);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
});

test("History Park tea uses both verified seatings, the current booking calendar, and inclusive prices", () => {
  const raw = {
    date: "2026-12-05", title: "History Park Heritage Holiday Tea", venue: "History Park", category: "outdoor",
    endTime: "3:30 PM",
    url: "https://fareharbor.com/embeds/book/historysanjose/items/314593/calendar/2024/12/?full-items=yes",
    blurb: "Taste holiday tea service and sweets outdoors at History Park's Heritage Holiday Tea.",
    image: "https://historysanjose.org/wp-content/uploads/2022/07/ComingOut_About.jpg",
  };
  const fixed = applyVerifiedEventFacts(raw);
  assert.equal(fixed.url, "https://fareharbor.com/embeds/book/historysanjose/items/314593/calendar/2026/12/?flow=583745&full-items=yes");
  assert.equal(fixed.endTime, "4:00 PM");
  assert.equal(fixed.category, "community");
  assert.equal(fixed.blurb, "Choose the 11 AM–1 PM or 2–4 PM seating at the Empire Fire House.");
  assert.equal(fixed.attendanceNote, "Tickets are $58.30 for general admission and $53 for History San José members, including fees.");
  assert.match(fixed.image, /^https:\/\/www\.sanjose\.org\/.*\/holiday-tea-square_.*\.webp\?/);
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const retiredSlug = "2026-12-10-history-park-heritage-holiday-tea";
  const ledger = { entries: [{
    slug: retiredSlug,
    event: { ...raw, id: "historysj-f6db24f857516c7b", date: "2026-12-10", time: "11:00 AM" },
  }] };
  const published = { ...fixed, id: "historysj-0a92bee231b10266", time: "11:00 AM", venue: "History Park, Empire Fire House" };
  const { redirects, orphans } = resolveRetired(ledger, [published], [], "2026-11-24");
  assert.equal(redirects.get(retiredSlug), "2026-12-05-history-park-heritage-holiday-tea");
  assert.deepEqual(orphans, []);
  for (const other of [{ ...raw, date: "2026-12-10" }, { ...raw, title: "Another Tea" }, { ...raw, venue: "Other Park" }]) {
    assert.equal(applyVerifiedEventFacts(other), other);
  }
});

test("Kepler's Community Reads uses the bookstore's verified Menlo Park address", async () => {
  const raw = {
    date: "2026-10-24", time: "2:00 PM", endTime: "4:00 PM",
    title: "Community Reads: Her Right Foot by Dave Eggers and Shawn Harris",
    venue: "Kepler's Books", city: "palo-alto",
    address: "1010 El Camino Real, Palo Alto, CA, 94301", locality: "Palo Alto",
    url: "https://www.keplers.org/upcoming-events-internal/community-reads",
    description: "Illustrator Shawn Harris will lead an interactive collage workshop.",
    blurb: "Join an all-ages collage workshop with illustrator Shawn Harris.",
    kidFriendly: true,
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.deepEqual(events[0], {
    ...raw, address: "1010 El Camino Real, Menlo Park, CA 94025", locality: "Menlo Park",
  });
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const other of [
    { ...raw, date: "2027-10-24" },
    { ...raw, url: "https://www.keplers.org/upcoming-events-internal/another-event" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("NUMU's Cassady talk keeps its Thursday label, closing time, and registration requirement", async () => {
  const raw = {
    id: "inbound-d897162cdf670c51", date: "2026-11-19", displayDate: "Wed, Nov 18",
    title: "Talk of the Town: Neal Cassady & the Beats", venue: "New Museum Los Gatos (NUMU)",
    time: "11:00 AM", endTime: null, cost: null, url: "https://www.numulosgatos.org/events/cassady",
    description: "A free public history talk featuring Los Gatan publisher Dan Pulcano discussing Neal Cassady and the Beat Generation's ties to Los Gatos.",
    blurb: "Hear publisher Dan Pulcano discuss Neal Cassady's ties to the Beat Generation in Los Gatos.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  const [corrected] = events;
  assert.equal(corrected.date, raw.date);
  assert.equal(corrected.displayDate, "Thu, Nov 19");
  assert.equal(corrected.time, "11:00 AM");
  assert.equal(corrected.endTime, "11:45 AM");
  assert.equal(corrected.cost, "free");
  assert.equal(corrected.registration, "required");
  assert.match(corrected.attendanceNote, /free with registration/i);
  assert.equal(requiresAdvanceRegistration(corrected), true);
  assert.equal(corrected.description, raw.description.replace("Dan Pulcano", "Dan Pulcrano"));
  assert.equal(corrected.blurb, raw.blurb.replace("Dan Pulcano", "Dan Pulcrano"));
  const withoutBlurb = { ...raw };
  delete withoutBlurb.blurb;
  const sparse = [withoutBlurb];
  await resolveEventBlurbs(sparse, { enabled: false });
  assert.match(sparse[0].blurb, /Dan Pulcrano/);
  assert.doesNotMatch(sparse[0].blurb, /Dan Pulcano/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  for (const other of [
    { ...raw, date: "2027-11-19" },
    { ...raw, url: "https://www.numulosgatos.org/events/another-talk" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("NUMU's Canneries talk requires registration even with sparse newsletter attendance fields", async () => {
  const raw = {
    id: "inbound-6e0c73154efef76b", date: "2026-10-15", displayDate: "Thu, Oct 15",
    title: "Talk of the Town: Canneries & Agriculture", venue: "New Museum Los Gatos (NUMU)",
    time: "11:00 AM", endTime: null, cost: null, url: "https://www.numulosgatos.org/events/canneries",
    description: "A free public history talk exploring the role of canneries and agriculture in Los Gatos's early economy.",
    blurb: "Hear historians unpack how canneries and farming shaped early Los Gatos in this free talk at NUMU.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(requiresAdvanceRegistration(events[0]), true);
  assert.deepEqual(events[0], {
    ...raw, endTime: "11:45 AM", cost: "free", registration: "required", attendanceNote: "Free with registration.",
  });
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const other of [
    { ...raw, date: "2027-10-15" },
    { ...raw, url: "https://www.numulosgatos.org/events/another-talk" },
  ]) assert.equal(applyVerifiedEventFacts(other), other);
});

test("FOPAL's organizer schedule corrects the library's November Sunday occurrence", async () => {
  const raw = {
    id: "paloalto-69667a0394297d3600a4e8a0", date: "2026-11-08", displayDate: "Sun, Nov 8",
    time: "1:00 PM", endTime: "4:00 PM", venue: "Cubberley Community Center", city: "palo-alto",
    title: "FOPAL Book Sale", url: "https://paloalto.bibliocommons.com/events/69667a0394297d3600a4e8a0",
    description: "Browse three rooms. Sunday hours: all rooms, 1 PM – 4 PM.",
    blurb: "Browse used books at the Friends of the Palo Alto Library sale.", cost: "free",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.deepEqual(events[0], {
    ...raw, date: "2026-11-15", displayDate: "Sun, Nov 15", url: "https://www.fopal.org/2026-book-sale-dates",
  });
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2026-12-13" }), { ...raw, date: "2026-12-13" });
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, id: "different", url: "https://example.org/another-sale" }), { ...raw, id: "different", url: "https://example.org/another-sale" });
  const { retireSlugs, resolveRetired } = await import("./eventSlugLedger.mjs");
  const ledger = retireSlugs({ entries: [] }, [raw], events, "2026-10-15");
  const { redirects, orphans } = resolveRetired(ledger, events, [], "2026-10-15");
  assert.equal(redirects.get("2026-11-08-fopal-book-sale"), "2026-11-15-fopal-book-sale");
  assert.deepEqual(orphans, []);
});

test("Los Altos astronomy talk distinguishes Kepler discoveries from planet candidates", async () => {
  const raw = {
    date: "2026-10-15", time: "7:00 PM", endTime: "8:30 PM",
    url: "https://sccl.bibliocommons.com/events/6aa329f860748300382614b2",
    title: "Why Are Exoplanetary Systems Unlike the Solar System?", venue: "Los Altos Library",
    description: "NASA's Kepler mission discovered over 4,400 transiting planets around other stars, including over 700 systems with multiple planets. Speaker Daniel Jontof-Hutter studies planetary dynamics.",
    blurb: "Hear how Kepler-discovered exoplanet systems compare to our own solar system's planetary layout.",
    cost: "free", sourceAudiences: ["Adults", "Older Adults", "Teens"],
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].description, "NASA's Kepler mission identified thousands of planets and planet candidates around other stars, including multi-planet systems. Speaker Daniel Jontof-Hutter studies planetary dynamics.");
  assert.deepEqual({ ...events[0], description: raw.description }, raw);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2027-10-15" }), { ...raw, date: "2027-10-15" });
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, url: "https://example.org/another-astronomy-talk" }), { ...raw, url: "https://example.org/another-astronomy-talk" });
});

test("Willow Glen tech assistance preserves the source's tutor role through blurb resolution", async () => {
  for (const [date, sourceId, time] of [
    ["2026-10-15", "68df10f9023ff328007ce8c8", "11:00 AM"],
    ["2026-10-17", "68df10f9023ff328007ce8c9", "10:00 AM"],
    ["2026-10-24", "68df10f9023ff328007ce8cc", "10:00 AM"],
  ]) {
    const raw = {
      date, time, url: `https://sjpl.bibliocommons.com/events/${sourceId}`,
      title: "1 on 1 Tech Assistance", venue: "Willow Glen Library", cost: "free",
      description: "Our experienced and dedicated tech tutors can help with Word, Excel, and online forms. Participants are encouraged to pre-register; however, drop-ins are also considered.",
      blurb: "Get one-on-one help with Word, Excel, PowerPoint, or online forms from a librarian at Willow Glen Library.",
      registration: "required",
    };
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].blurb, "Get one-on-one help with Word, Excel, PowerPoint, or online forms from a tech tutor at Willow Glen Library.");
    assert.deepEqual({ ...events[0], blurb: raw.blurb }, raw);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2027-10-15" }), { ...raw, date: "2027-10-15" });
    assert.deepEqual(applyVerifiedEventFacts({ ...raw, url: "https://example.org/another-tech-session" }), { ...raw, url: "https://example.org/another-tech-session" });
    const staffClaim = { ...raw, blurb: "Sit down one-on-one with library staff to get help sharpening your computer skills." };
    assert.equal(applyVerifiedEventFacts(staffClaim).blurb,
      "Sit down one-on-one with a tech tutor to get help sharpening your computer skills.");
  }
});

test("Stanford's open gaming evening is community recreation", () => {
  const session = { date: "2026-12-15", url: "https://events.stanford.edu/event/game-nights-green-open-gaming",
    venue: "Hohbach Hall", attendanceNote: "Room 118.", category: "arts" };
  assert.deepEqual(applyVerifiedEventFacts(session), { ...session, category: "community" });
  const other = { ...session, date: "2027-01-12" };
  assert.deepEqual(applyVerifiedEventFacts(other), other);
});

test("Mend with Friends admits children with caregivers despite the broad library labels", () => {
  const event = { title: "Mend with Friends", source: "Santa Clara County Library", venue: "Milpitas Library",
    sourceAudiences: ["Adults", "Older Adults", "Teens"], kidFriendly: false };
  for (const description of [
    "Children are welcome to accompany their caregiver and learn alongside them.",
    "Children are welcome to attend and learn with their caregivers.",
  ]) {
    const corrected = applyVerifiedEventFacts({ ...event, description });
    assert.deepEqual(corrected, { ...event, description, kidFriendly: true });
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
  assert.equal(applyVerifiedEventFacts({ ...event, description: "Bring a stuffed animal to mend." }).kidFriendly, false);
});

test("Edenvale removes a conflicting fourth-Sunday claim from new sessions and cached copy only when needed", () => {
  const event = { date: "2026-12-13", time: "12:00 PM", endTime: "4:00 PM",
    url: "https://sjpl.bibliocommons.com/v2/events/6aecc7e4f4d1423e2ce5c79f",
    title: "Nameless Anime Club", venue: "Edenvale Library",
    description: "Watch anime every fourth Sunday of the month! Drop in anytime.",
    blurb: "Meet other fans every fourth Sunday of the month." };
  const corrected = applyVerifiedEventFacts(event);
  assert.deepEqual(corrected, { ...event, description: "Watch anime! Drop in anytime.", blurb: "Meet other fans." });
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  for (const change of [{ date: "2026-12-27" }, { venue: "Another Library" }, { title: "Other Club" }]) {
    const other = { ...event, ...change };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("October Nameless Anime Club retains its dated Sunday without a conflicting fourth-Sunday claim", async () => {
  const raw = {
    date: "2026-10-18", time: "12:00 PM", endTime: "4:00 PM",
    url: "https://sjpl.bibliocommons.com/events/6a02128243b41b3d0065b38d",
    title: "Nameless Anime Club", venue: "Edenvale Library", cost: "free",
    description: "Do you enjoy anime and manga? Join Edenvale Branch Library's Nameless Anime Club every fourth Sunday of the month! Participants are welcome to drop in anytime during our program. Free. No registration required.",
    blurb: "Drop in to watch anime and meet other fans at Edenvale Library.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].description, "Do you enjoy anime and manga? Join Edenvale Branch Library's Nameless Anime Club! Participants are welcome to drop in anytime during our program. Free. No registration required.");
  assert.deepEqual({ ...events[0], description: raw.description }, raw);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2027-10-18" }), { ...raw, date: "2027-10-18" });
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, url: "https://example.org/another-anime-club" }), { ...raw, url: "https://example.org/another-anime-club" });
});

test("Milpitas Little Learners keeps its explicit dates and signup without repeating a conflicting cadence", async () => {
  const description = "Join us at Milpitas for our Little Learners STEAM series. Registration is required. Parents must participate with their child aged 3-5. September 15; October 20; November 17; December 8.";
  const blurb = "Join your 3-to-5-year-old for hands-on STEAM activities at Milpitas Library, with parents participating alongside their child.";
  for (const [date, sourceId, deadline] of [
    ["2026-10-20", "6a68e7ccf4e5db3d00c4dc6a", undefined],
    ["2026-12-08", "6a68e7ccf4e5db3d00c4dc6c", "2026-12-07T08:00:00.000Z"],
  ]) {
    const raw = {
      date, time: "3:30 PM", endTime: "4:15 PM", registration: "required", registrationClosesBy: deadline,
      url: `https://sccl.bibliocommons.com/events/${sourceId}`,
      title: "Little Learners STEAM for Ages 3-5", venue: "Milpitas Library", cost: "free",
      description: description.replace("Join us at", "Join us every second Tuesday of the month* at"),
      blurb: blurb.replace(/\.$/, " on second Tuesdays."),
    };
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.deepEqual(events[0], { ...raw, description, blurb });
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    const otherDate = { ...raw, date: "2027-10-20" };
    assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
    const otherUrl = { ...raw, url: "https://example.org/another-preschool-class" };
    assert.deepEqual(applyVerifiedEventFacts(otherUrl), otherUrl);
  }
});

test("October Milpitas book discussions retain dated sessions without contradictory monthly boilerplate", async () => {
  const cadence = "The Milpitas Library Book Discussion Group meets on the 4th Wednesday morning and 4th Thursday evening of each month with the exception of November and December, when we will reschedule to accommodate holiday schedules.";
  for (const [date, sourceId, time] of [
    ["2026-10-21", "6a4c9f94541102b7fa8aea8d", "11:00 AM"],
    ["2026-10-22", "6a4c9f94541102b7fa8aea8e", "7:30 PM"],
  ]) {
    const raw = {
      date, time, url: `https://sccl.bibliocommons.com/events/${sourceId}`,
      title: "Milpitas Adult Book Discussion Group - Treasure Island by Robert Louis Stevenson",
      venue: "Milpitas Library", cost: "free",
      description: `Read Treasure Island. October 21st at 11:00 AM; October 22nd at 7:30 PM. ${cadence} For adults, ages 18+.`,
      blurb: "Discuss Treasure Island at Milpitas Library.",
    };
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].description, "Read Treasure Island. October 21st at 11:00 AM; October 22nd at 7:30 PM. For adults, ages 18+.");
    assert.deepEqual({ ...events[0], description: raw.description }, raw);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2027-10-21" }), { ...raw, date: "2027-10-21" });
    assert.deepEqual(applyVerifiedEventFacts({ ...raw, url: "https://example.org/another-book-club" }), { ...raw, url: "https://example.org/another-book-club" });
  }
});

test("the January Milpitas stitch-in keeps its calendar hours and drops the conflicting end time in prose", () => {
  const event = {
    date: "2027-01-11", time: "10:00 AM", endTime: "1:00 PM",
    url: "https://sccl.bibliocommons.com/events/6b11f54aad4af600f899ba74",
    title: "The South Bay Needlepointers (SBN) Stitch-In", venue: "Milpitas Library",
  };
  for (const description of [
    "Come join us from 10 am to 2 pm in the conference room; there are always extra seats!",
    "Stop by the conference room from 10 AM to 2 PM. Extra seats are always available.",
  ]) {
    const published = applyVerifiedEventFacts({ ...event, description });
    assert.deepEqual(published, { ...event, description: "Stop by the conference room. Extra seats are always available." });
    assert.deepEqual(applyVerifiedEventFacts(published), published);
    const anotherDate = { ...event, date: "2027-01-25", description };
    assert.deepEqual(applyVerifiedEventFacts(anotherDate), anotherDate);
  }
});

test("October Cafecito omits conflicting English and Spanish cadence and room directions", async () => {
  for (const spanishClock of ["a.m.", "a. m."]) {
    const raw = {
      date: "2026-10-15", time: "10:00 AM", endTime: "11:00 AM",
      url: "https://losgatosca.libcal.com/event/16035613", title: "Cafecito Book Club",
      venue: "Los Gatos Library", cost: "free",
      description: `This book club reads exclusively Spanish books and meets on the 2nd Thursday of every month from 10-11 AM in the library's conference room (1st Floor). Este club de lectura lee libros exclusivamente en español y se reúne el segundo jueves de cada mes de 10 a 11 ${spanishClock} en la sala de conferencias de la biblioteca (primer piso).`,
      blurb: "Talk through a Spanish-language book with other readers in the library's first-floor conference room.",
    };
    const events = [{ ...raw }];
    await resolveEventBlurbs(events, { enabled: false });
    assert.equal(events[0].description, "This book club reads exclusively Spanish books. Este club de lectura lee libros exclusivamente en español.");
    assert.equal(events[0].blurb, "Talk through a Spanish-language book with other readers at Los Gatos Library.");
    assert.deepEqual({ ...events[0], description: raw.description, blurb: raw.blurb }, raw);
    assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
    assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2026-11-12" }), { ...raw, date: "2026-11-12" });
    assert.deepEqual(applyVerifiedEventFacts({ ...raw, url: "https://example.org/another-book-club" }), { ...raw, url: "https://example.org/another-book-club" });
  }
});

test("Palo Alto's Halloween skate retains the linked provider's actual name across refreshes", async () => {
  const raw = {
    date: "2026-10-24", time: "2:00 PM", endTime: "5:00 PM", registration: "required",
    url: "https://paloalto.bibliocommons.com/events/6a873b1560ccaf01c01fb300",
    title: "Teen Halloween Roller Derby!", venue: "Mitchell Park (Mitchell Park Bowl)",
    description: "Two skating sessions from 2-3:30 PM and 3:30-5 PM with Open Skate Spaces. All attendees must fill out a waiver.",
    blurb: "Skate and craft at Mitchell Park Bowl.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].description, "Two skating sessions from 2-3:30 PM and 3:30-5 PM with Skate Open Spaces. All attendees must fill out a waiver.");
  assert.deepEqual({ ...events[0], description: raw.description }, raw);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  assert.equal(applyVerifiedEventFacts({ ...raw, date: "2027-10-24" }).description, raw.description);
  assert.equal(applyVerifiedEventFacts({ ...raw, url: "https://example.org/another-skate" }).description, raw.description);
});

test("King Library's October 18 replacement program survives a shared storytime blurb", async () => {
  const raw = {
    date: "2026-10-18", title: "Indoor Family Storytime + Stay & Play",
    url: "https://sjpl.bibliocommons.com/events/69fb8818703c33630025ded4",
    venue: "King Library", time: "4:00 PM", endTime: "5:00 PM",
    description: "**10/18 We will offer the special program For Goodness Snakes in lieu of our regular storytime! ** Best for children ages 0-8 with their caregivers; all families welcome! Storytime is designed to accommodate a mix of ages.",
    blurb: "Join families at King Library for stories, songs, and playtime designed for kids of all ages.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].blurb, "For Goodness Snakes replaces the regular storytime at King Library; recommended for ages 0–8 with caregivers.");
  assert.deepEqual({ ...events[0], blurb: raw.blurb }, raw);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  assert.equal(applyVerifiedEventFacts({ ...raw, date: "2026-10-25" }).blurb, raw.blurb);
  assert.equal(applyVerifiedEventFacts({ ...raw, url: "https://example.org/another-storytime" }).blurb, raw.blurb);
});

test("October Milpitas ESL occurrences omit contradictory term dates across refreshes", async () => {
  const occurrences = [
    ["2026-10-19", "6a5992919943bdf31e9f816b"],
    ["2026-10-21", "6a5992919943bdf31e9f816c"],
    ["2026-10-26", "6a5992919943bdf31e9f816d"],
    ["2026-10-28", "6a5992919943bdf31e9f816e"],
  ];
  for (const [date, id] of occurrences) {
    for (const springPhrase of ["between February 9th to May 20th", "from February 9th to May 20th"]) {
      const raw = {
        date, url: `https://sccl.bibliocommons.com/events/${id}`,
        title: "Free Adult ESL Class", time: "6:00 PM", endTime: "8:00 PM",
        venue: "Milpitas Library", cost: "free", audienceAge: "adult",
        description: `The class meets twice a week on Mondays and Wednesdays, from 6:00 PM to 8:00 PM at the Milpitas Library Program Room ${springPhrase}. Regular attendance is required. Class Dates: August 17th, 2025 - November 18, 2026, Mon & Weds 6:00pm - 8:00pm. Please follow the link to make an appointment for your ESL assessment.`,
        blurb: "Build your English skills in a free adult ESL class at Milpitas Library.",
      };
      const events = [{ ...raw }];
      await resolveEventBlurbs(events, { enabled: false });
      assert.equal(events[0].description, "The class meets twice a week on Mondays and Wednesdays, from 6:00 PM to 8:00 PM at the Milpitas Library Program Room. Regular attendance is required. Confirm assessment and enrollment availability with Milpitas Library.");
      const { attendanceNote, attendanceStatus, ...preserved } = events[0];
      assert.equal(attendanceStatus, "needs-confirmation");
      assert.match(attendanceNote, /Confirm class and enrollment details with Milpitas Library/);
      assert.deepEqual({ ...preserved, description: raw.description }, raw);
      assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
      assert.equal(applyVerifiedEventFacts({ ...raw, date: "2027-10-19" }).description, raw.description);
      assert.equal(applyVerifiedEventFacts({ ...raw, url: "https://example.org/another-class" }).description, raw.description);
    }
  }
});

test("the Tully Day 3 workshop does not repeat Day 1's topic in either language", async () => {
  const raw = {
    date: "2026-10-15", time: "11:30 AM", registration: "required",
    url: "https://sjpl.bibliocommons.com/events/6aa1bf97101eb7003f2ec8f0",
    title: "ESL Workforce Development Workshop - Day 3: Professional Communication & Workplace Expectations",
    description: "Practice workplace communication. Workshop Topic: Professional Introductions & My Skills This is a Free program. Tema del taller: Presentaciones Profesionales y Mis Habilidades Este programa es Gratuito. Es necesario registrarse.",
  };
  const corrected = applyVerifiedEventFacts(raw);
  assert.equal(corrected.description, "Practice workplace communication. This is a Free program. Este programa es Gratuito. Es necesario registrarse.");
  assert.equal(corrected.title, raw.title);
  assert.equal(corrected.registration, raw.registration);
  assert.equal(corrected.time, raw.time);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2027-10-15" }), { ...raw, date: "2027-10-15" });
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.deepEqual(events[0], corrected);
});

test("interview workshop copy omits an unsupported hiring percentage and discloses conflicting signup instructions", () => {
  const raw = {
    date: "2026-10-15", time: "12:00 PM", registration: "required",
    url: "https://sjpl.bibliocommons.com/events/6a99d8351c197d11325d14f4",
    description: "Prepare for interviews. When it comes to job searching, 80% of the US population gets their job through someone they know. This workshop will discuss networking. No Registration Required.",
  };
  const corrected = applyVerifiedEventFacts(raw);
  assert.doesNotMatch(corrected.description, /80%|No Registration Required/);
  assert.match(corrected.description, /This workshop will discuss networking/);
  assert.match(corrected.description, /description and signup instructions conflict/);
  assert.equal(corrected.registration, raw.registration);
  assert.equal(corrected.time, raw.time);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, url: "https://example.org/other" }), { ...raw, url: "https://example.org/other" });
  const source = { ...raw, description: raw.description.replace("know. This", "know, this") };
  assert.match(applyVerifiedEventFacts(source).description, /interviews\. This workshop/);
});

test("line dancing's translated pickup clock does not become a waiver headcount", () => {
  for (const [date, sourceId] of [["2026-10-15", "6aa49028101eb7003f2f6dfd"], ["2026-10-22", "6aa49028101eb7003f2f6dfe"], ["2026-10-29", "6aa49028101eb7003f2f6dff"], ["2026-12-17", "future-series-occurrence"]]) {
    const raw = {
      date, time: "1:30 PM", url: `https://sjpl.bibliocommons.com/events/${sourceId}`,
      title: "Line Dancing for Beginners / Improvers", venue: "Calabazas Library",
      description: "Tickets will be available 30 minutes in advance. 30 First-time participants will need to sign a waiver form.",
    };
    const corrected = applyVerifiedEventFacts(raw);
    assert.equal(corrected.description, "Tickets will be available 30 minutes in advance. First-time participants will need to sign a waiver form.");
    assert.equal(corrected.time, raw.time);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    assert.equal(applyVerifiedEventFacts({ ...raw, url: raw.url.replace("/events/", "/v2/events/") }).description, corrected.description);
    assert.equal(applyVerifiedEventFacts({ ...raw, date: "2027-10-15" }).description, raw.description);
    const otherVenue = { ...raw, venue: "Another Library" };
    assert.equal(applyVerifiedEventFacts(otherVenue), otherVenue);
    const actualLimit = { ...raw, description: raw.description.replace(". 30 First-time", ". Only 30 first-time") };
    assert.deepEqual(applyVerifiedEventFacts(actualLimit), actualLimit, "preserve an explicitly stated participant limit");
  }
});

test("the Frida screening corrects Diego Rivera without changing a different listing", async () => {
  const raw = {
    date: "2026-10-17", time: "2:30 PM",
    url: "https://sjpl.bibliocommons.com/events/6a945850be148200298b2c83",
    description: "Frida Kahlo's marriage to Diego River, and her growth as an artist.",
    blurb: "Watch Frida at Joyce Ellington Library.",
  };
  const corrected = applyVerifiedEventFacts(raw);
  assert.equal(corrected.description, raw.description.replace("Diego River,", "Diego Rivera,"));
  assert.equal(corrected.time, raw.time);
  assert.equal(corrected.blurb, raw.blurb);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  assert.equal(applyVerifiedEventFacts({ ...raw, url: "https://example.org/other" }).description, raw.description);
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.deepEqual(events[0], corrected);
});

test("Judi Oyama's opening retains the companion Halloween event's explicit family admission", () => {
  const opening = { date: "2026-10-31", url: "https://www.jamsj.org/upcoming-events/judi-oyama", kidFriendly: false };
  assert.equal(applyVerifiedEventFacts(opening).kidFriendly, true);
  assert.equal(applyVerifiedEventFacts({ ...opening, date: "2027-10-31" }).kidFriendly, false);
});

test("dated Montalvo source facts preserve paid family admission and remove an unsupported stage claim", async () => {
  const matinees = [
    { date: "2026-10-15", url: "https://my.montalvoarts.org/overview/3064" },
    { date: "2026-10-22", url: "https://my.montalvoarts.org/overview/3065", blurb: "Mariachi on an outdoor stage." },
  ];
  for (const event of matinees) {
    const corrected = applyVerifiedEventFacts({ ...event, kidFriendly: false, cost: "paid" });
    assert.equal(corrected.kidFriendly, true);
    assert.equal(corrected.cost, "paid");
    if (event.blurb) {
      assert.match(corrected.blurb, /Angeles Danzantes/);
      assert.doesNotMatch(corrected.blurb, /outdoor/);
    }
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    assert.equal(applyVerifiedEventFacts({ ...event, date: "2027-10-22", kidFriendly: false }).kidFriendly, false);
  }
  const family = { date: "2026-10-25", url: "https://my.montalvoarts.org/3257/3258", cost: "free", kidFriendly: false };
  const events = [{ ...family }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].cost, "paid");
  assert.equal(events[0].kidFriendly, true);
  assert.equal(applyVerifiedEventFacts({ ...family, url: "https://example.org/other" }).cost, "free");
});

test("SCU roundtable copy uses the official 2026 Election Day without changing the event date", () => {
  const raw = {
    date: "2026-10-20", time: "2:15 PM",
    url: "https://events.scu.edu/arts-and-sciences/event/517594-whats-on-silicon-valleys-ballot-a-roundtable-on",
    description: "Early voting has begun, and elections will close on November 2nd. All are welcome!",
    blurb: "Discuss local ballot issues.",
  };
  const corrected = applyVerifiedEventFacts(raw);
  assert.match(corrected.description, /Election Day is November 3, 2026/);
  assert.match(corrected.description, /All are welcome/);
  assert.equal(corrected.date, raw.date);
  assert.equal(corrected.time, raw.time);
  assert.equal(corrected.blurb, raw.blurb);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  assert.equal(applyVerifiedEventFacts({ ...raw, date: "2027-10-20" }).description, raw.description);
});

test("SCU's sparse job-search row remains online despite empty platform mode metadata", async () => {
  const raw = {
    date: "2026-10-15", time: "12:00 PM", venue: "Santa Clara University",
    url: "https://events.scu.edu/leavey-school-of-business/event/509849-job-search-series-2-resume-linkedin-and-practical",
    description: "", blurb: "Learn practical tips on resumes and networking.",
  };
  const corrected = applyVerifiedEventFacts(raw);
  assert.equal(corrected.venue, "Online");
  assert.equal(corrected.virtual, true);
  assert.match(corrected.description, /Register to receive the Zoom link/);
  assert.equal(corrected.time, raw.time);
  assert.equal(corrected.blurb, raw.blurb);
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.deepEqual(events[0], corrected);
  assert.equal(applyVerifiedEventFacts({ ...raw, date: "2027-10-15" }).venue, raw.venue);
});

test("public virtual Drupallers sessions retain online attendance across sparse refreshes", async () => {
  const raw = {
    title: "Drupallers Drop-in Web Help", date: "2026-10-15", category: "community",
    url: "https://events.stanford.edu/event/drupallers-drop-in-web-help-q1-fy2027",
    venue: "Stanford University", address: "", virtual: true,
    blurb: "Drop in at Stanford University for help with Drupal.",
  };
  const corrected = applyVerifiedEventFacts(raw);
  assert.equal(corrected.venue, "Online");
  assert.equal(corrected.address, "");
  assert.equal(corrected.virtual, true);
  assert.equal(corrected.cost, "free");
  assert.equal(corrected.category, "education");
  assert.match(corrected.description, /personal or Stanford Zoom login/);
  assert.match(corrected.blurb, /online/);
  assert.doesNotMatch(corrected.blurb, /at Stanford/);
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.deepEqual(events[0], corrected);
  for (const date of ["2026-11-19", "2026-12-17"]) {
    assert.equal(applyVerifiedEventFacts({ ...raw, date }).venue, "Online");
  }
  assert.equal(applyVerifiedEventFacts({ ...raw, date: "2027-10-15" }).venue, raw.venue);
  assert.equal(applyVerifiedEventFacts({ ...raw, url: "https://example.org/other" }).venue, raw.venue);
});

test("musical dynasties cannot become royalty in Delphian copy", async () => {
  const event = {
    title: "Delphian Lectures: Meet the Instruments & Meet the Dynasties",
    venue: "Willow Glen Library", date: "2026-10-16",
    description: "Meet the Strings; Meet the Bach Family; Meet the Mozart Family.",
  };
  const wrong = "Hear a Delphian lecture about musical instruments and royal dynasties.";
  assert.equal(eventCopyFactConflict(wrong, event), "unsupported royal-dynasty topic");
  assert.equal(eventCopyFactConflict("Learn about royal families.", event), "unsupported royal-dynasty topic");
  assert.equal(eventCopyFactConflict("Hear a lecture about instruments and composer families.", event), null);
  assert.equal(eventCopyFactConflict(wrong, { ...event, title: "European Royal Dynasties" }), null);
  assert.equal(eventCopyFactConflict(wrong, { ...event, description: "Music of the Bach Family and royal dynasties." }), null);
  assert.equal(eventCopyFactConflict(
    "The Delphian Lectures explore the Bach Family. A separate history lecture explores royal dynasties.", event,
  ), null);
  const carried = { ...event, blurb: wrong };
  await resolveEventBlurbs([carried], { enabled: false });
  assert.notEqual(carried.blurb, wrong);
});

test("dated concert identities survive sparse refreshes without changing another show", async () => {
  const events = [
    { id: "heritage-1e9b8b39407d8f09", date: "2027-02-19", title: "Journey USA - The Hits of Journey", venue: "Heritage Theatre", blurb: "Vocalists who toured with the real lineup." },
    { date: "2026-11-27", title: "Hammer Presents Merry-Achi Christmas 2026", venue: "Hammer Theatre Center", description: "", url: "https://plugin.vbotickets.com/new-session", blurb: "Grammy-nominated group Merry-Achi Christmas." },
    { date: "2026-11-28", title: "Hammer Presents Merry-Achi Christmas 2026", venue: "Hammer Theatre Center", description: "", blurb: "Grammy-nominated group Merry-Achi Christmas." },
  ];
  await resolveEventBlurbs(events, { enabled: false });
  assert.doesNotMatch(events[0].blurb, /toured|real lineup/);
  assert.match(events[0].blurb, /Journey USA.*hits of Journey/);
  for (const event of events.slice(1)) {
    assert.match(event.description, /José Hernández and Mariachi Sol de México/);
    assert.match(event.blurb, /José Hernández and Mariachi Sol de México/);
    assert.doesNotMatch(event.blurb, /group Merry-Achi/);
    assert.deepEqual(applyVerifiedEventFacts(event), event);
  }
  const nextYear = { ...events[1], date: "2027-11-27", description: "A new lineup", blurb: "A new program" };
  assert.equal(applyVerifiedEventFacts(nextYear), nextYear);
  const elsewhere = { ...events[1], venue: "Another Hall", description: "A different production" };
  assert.equal(applyVerifiedEventFacts(elsewhere), elsewhere);
});

test("the SJSU ticketed-music correction retains the verified Merry-Achi copy", () => {
  for (const [date, time, id] of [
    ["2026-11-27", "7:30 PM", "sjsu-45c5e8749a93e5e5"],
    ["2026-11-28", "2:00 PM", "sjsu-0d2083d9c2184167"],
  ]) {
    const event = {
      id, date, time, source: "SJSU Events",
      title: "Hammer Presents Merry-Achi Christmas 2026",
      venue: "Hammer Theatre Center", category: "music", cost: "paid",
      url: "https://events.sjsu.edu/event/hammer-presents-merry-achi-christmas-2026",
      description: "Mariachi Master Jóse Hernàndez and his Sol de Mexico have a history as rich and colorful as mariachi music itself.",
    };
    const reviewed = {
      ...event,
      description: "José Hernández and Mariachi Sol de México present a holiday mariachi concert at Hammer Theatre.",
      blurb: "Hear José Hernández and Mariachi Sol de México perform Merry-Achi Christmas at Hammer Theatre.",
    };
    assert.deepEqual(applyVerifiedEventFacts(event), reviewed);
    assert.deepEqual(applyVerifiedEventFacts(reviewed), reviewed);
  }
});

test("Ticketmaster artist typos are scoped to the verified show without freezing its lineup", () => {
  const raw = {
    date: "2026-11-20",
    url: "https://www.ticketmaster.com/who-want-the-smoke-san-jose-california-11-20-2026/event/1C006522E52E3A76",
    description: "Shorline Mafia, Kamayiah, and a newly added guest. Linup subject to change.",
    blurb: "Hear Kamayiah with Shorline Mafia.",
  };
  const corrected = applyVerifiedEventFacts(raw);
  assert.match(corrected.description, /Shoreline Mafia, Kamaiyah, and a newly added guest/);
  assert.match(corrected.description, /Lineup subject to change/);
  assert.match(corrected.blurb, /Kamaiyah with Shoreline Mafia/);
  assert.equal(raw.description.includes("Kamayiah"), true);
  assert.equal(applyVerifiedEventFacts({ ...raw, date: "2027-11-20" }).description, raw.description);
  assert.equal(applyVerifiedEventFacts({ ...raw, url: "https://example.org/unrelated" }).description, raw.description);
  assert.equal(applyVerifiedEventFacts(corrected).description, corrected.description);
});

test("October first-party links and registration conditions survive sparse newsletter input", () => {
  const workshop = applyVerifiedEventFacts({
    title: "Preparing Your Fruit Trees for Winter Workshop", date: "2026-10-03",
    venue: "Saratoga Heritage Orchard", url: "",
  });
  assert.equal(workshop.cost, "free");
  assert.equal(workshop.registration, "required");
  assert.match(workshop.url, /\/message\/301201$/);
  const market = applyVerifiedEventFacts({
    title: "Downtown Palo Alto Farmers' Market", date: "2026-10-03",
    venue: "Gilman Street between Hamilton and Forest", url: "",
  });
  assert.equal(market.url, "https://www.pafarmersmarket.org/home");
  assert.equal(applyVerifiedEventFacts({ ...workshop, date: "2027-10-03", url: "" }).url, "");
});

test("both Stanford newsletter links use the verified Florida State promotion", () => {
  const tickets = "https://tickets.gostanford.com/events/mens-basketball-vs-florida-state-hi4lxi";
  const promotions = "https://gostanford.com/promotions/mens-basketball-promotions";
  const listing = {
    date: "2027-01-09", time: "2:30 PM", source: "City Newsletter", venue: "Maples Pavilion",
    title: "Nerdball Night: Stanford Men's Basketball vs. Florida State",
    description: "",
    blurb: "Stanford hosts Florida State at Maples Pavilion for Nerdball Night.",
  };
  for (const url of [tickets, promotions]) {
    const verified = applyVerifiedEventFacts({ ...listing, url });
    assert.equal(verified.url, tickets);
    assert.equal(verified.title, "Nerdball Day: Stanford Men's Basketball vs. Florida State");
    assert.equal(verified.description, "Arrive early for a free Nerdball hat while supplies last.");
    assert.equal(verified.blurb, "Stanford hosts Florida State at Maples Pavilion for Nerdball Day.");
    assert.equal(verified.address, "655 Campus Drive, Stanford, CA 94305");
    assert.equal(verified.cost, "paid");
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);
    assert.deepEqual(polishReviewedEventCopy(verified), verified);
  }
  const otherGame = { ...listing, url: promotions, title: "Stanford Men's Basketball vs. NC State" };
  assert.deepEqual(applyVerifiedEventFacts(otherGame), otherGame);
});

test("the Downtown Palo Alto Farmers' Market keeps an operator link across newsletter dates", () => {
  const listing = {
    source: "City Newsletter", city: "palo-alto", url: "",
    title: "Downtown Palo Alto Farmers' Market",
    venue: "Gilman Street between Hamilton and Forest",
    address: "Gilman Street between Hamilton and Forest, Palo Alto",
  };
  const venue = "Downtown Palo Alto Farmers' Market";
  for (const date of ["2026-11-21", "2026-11-28", "2026-12-05", "2026-12-19"]) {
    const event = { ...listing, date, title: date === "2026-12-19" ? venue + " with Santa" : venue };
    const corrected = applyVerifiedEventFacts(event);
    assert.deepEqual(corrected, { ...event, venue, url: "https://www.pafarmersmarket.org/" });
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
  const volunteerPage = { ...listing, url: "https://www.pafarmersmarket.org/volunteers" };
  assert.equal(applyVerifiedEventFacts(volunteerPage).url, "https://www.pafarmersmarket.org/");
  const linked = { ...listing, url: "https://www.pafarmersmarket.org/home" };
  assert.deepEqual(applyVerifiedEventFacts(linked), linked);
  const named = { ...listing, venue: "Volunteer table" };
  assert.equal(applyVerifiedEventFacts(named).venue, named.venue);
  const otherMarket = { ...listing, address: "California Avenue, Palo Alto" };
  assert.deepEqual(applyVerifiedEventFacts(otherMarket), otherMarket);
});

test("the December gingerbread workshop keeps its dated booking link and event image", () => {
  const event = {
    date: "2026-12-11", title: "Gingerbread Village Workshop", source: "History San Jose",
    venue: "History Park, Empire Firehouse", time: "7:00 PM", endTime: "9:00 PM",
    url: "https://historysanjose.org/programs-events/",
    image: "https://historysanjose.org/wp-content/uploads/2022/07/ComingOut_About.jpg",
  };
  const verified = applyVerifiedEventFacts(event);
  assert.match(verified.url, /fareharbor\.com\/embeds\/book\/historysanjose\/items\/375330\/calendar\/2026\/12\//);
  assert.match(verified.image, /^https:\/\/www\.sanjose\.org\/.*\/gingerbread-square_/);
  assert.match(verified.blurb, /supplies included/);
  assert.equal(verified.time, event.time);
  assert.equal(verified.endTime, event.endTime);
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
});

test("History Park Heritage Holiday restores its in-person facts and gate admission", () => {
  const event = {
    date: "2026-12-19", title: "History Park Heritage Holiday", source: "History San Jose",
    venue: "History Park", time: "2:00 PM", endTime: "6:00 PM",
    url: "https://fareharbor.com/embeds/book/historysanjose/items/314585/calendar/2024/12/?full-items=yes",
  };
  const stale = {
    ...event,
    id: "historysj-15dab78f24f4b614",
    venue: "Online tickets are closed, tickets are available at the gate",
    address: "",
    virtual: true,
  };
  for (const listing of [event, stale]) {
    const verified = applyVerifiedEventFacts(listing);
    assert.equal(verified.id, listing.id);
    assert.equal(verified.url, "https://historysanjose.org/programs-events/");
    assert.equal(verified.venue, "History Park");
    assert.equal(verified.address, "635 Phelan Ave., San José");
    assert.equal(verified.virtual, false);
    assert.equal(verified.cost, "paid");
    assert.equal(verified.costNote, "$5–$10");
    assert.equal(verified.attendanceNote, "Online sales have closed. Tickets are $5–$10 at the gate.");
    assert.equal(verified.kidFriendly, true);
    assert.match(verified.description, /Santa visits from 2:30 to 5 PM/);
    assert.equal(verified.time, "2:00 PM");
    assert.equal(verified.endTime, "6:00 PM");
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  }
  const differentDate = { ...event, date: "2027-12-19" };
  assert.equal(applyVerifiedEventFacts(differentDate), differentDate);
  const differentSource = { ...stale, source: "Another calendar" };
  assert.equal(applyVerifiedEventFacts(differentSource), differentSource);
  const online = { ...event, venue: "Online (Zoom)", virtual: true };
  assert.equal(applyVerifiedEventFacts(online), online);
});

test("verified artist identity and performance copy survive sparse ingest and blurb resolution", async () => {
  const events = [
    { title: "Rihab Chaieb: Nomad—the Eternal Wanderer", date: "2027-02-24", venue: "Bing Concert Hall", description: "Tunisian violinist Rihab Chaieb", blurb: "Hear violinist Rihab Chaieb." },
    { title: "300 Paintings by Sam Kissajukian", date: "2027-03-03", venue: "The Studio", blurb: "Walk through 300 paintings." },
    { title: "Renée Qin and Ania Filochowka: The World We Speak Into Being", date: "2027-02-04", venue: "The Studio" },
  ];
  await resolveEventBlurbs(events, { enabled: false });
  assert.match(events[0].description, /mezzo-soprano/i);
  assert.doesNotMatch(events[0].blurb, /violinist/i);
  assert.match(events[0].url, /rihab-chaieb-nomad-the-eternal-wanderer\/$/);
  assert.match(events[1].blurb, /Watch.*perform/);
  assert.doesNotMatch(events[1].blurb, /walk through/i);
  assert.match(events[2].title, /Ania Filochowska:/);
  const later = { ...events[0], date: "2028-02-24", description: "A different program" };
  assert.equal(applyVerifiedEventFacts(later), later);
  const elsewhere = { ...events[0], venue: "Other Hall", description: "A different program" };
  assert.equal(applyVerifiedEventFacts(elsewhere), elsewhere);
});

test("a sold-out organizer workshop stays unavailable on its verified date", () => {
  const raw = {
    id: "inbound-b451c136762c2e2c", date: "2026-10-17", time: "1:00 PM", cost: null,
    url: "https://bagi.org/products/diy-alebrije-dia-de-los-muertos-edition",
  };
  const event = applyVerifiedEventFacts(raw);
  assert.equal(event.registration, "full");
  assert.equal(event.endTime, "3:30 PM");
  assert.equal(event.cost, null);
  assert.equal(applyVerifiedEventFacts({ ...raw, date: "2027-10-17" }).registration, undefined);
});

test("SJMA's date-only snapshot recovers a free family event without requiring advance booking", async () => {
  const { normalizePlaywrightEvent } = await import("../../../scripts/playwright-scrapers.mjs");
  const raw = {
    title: "Community Day: Día de Los Muertos", date: "2026-10-24",
    time: "Saturday, October 24, 2026", cost: "paid", kidFriendly: false,
    venue: "San Jose Museum of Art", city: "san-jose", source: "San Jose Museum of Art",
    url: "https://sjmusart.org/community-day-dia-de-los-muertos",
  };
  const event = normalizePlaywrightEvent(raw);
  assert.equal(event.time, "11:00 AM");
  assert.equal(event.endTime, "4:00 PM");
  assert.equal(event.cost, "free");
  assert.equal(event.kidFriendly, true);
  assert.match(event.url, /programs-at-sjma\/community-days\/dia-de-los-muertos$/);
  assert.match(event.attendanceNote, /walk-ins are welcome.*separate ticket/i);
  assert.equal(requiresAdvanceRegistration(event), false);
  assert.equal(applyVerifiedEventFacts({ ...raw, date: "2027-10-24" }).time, raw.time);
  assert.equal(applyVerifiedEventFacts({ ...raw, url: "https://example.org/unrelated" }).time, raw.time);
});

test("SJMA facts preserve evening starts, offsite directions, and admission conditions", () => {
  const firstFriday = applyVerifiedEventFacts({ id: "0fd141a7f257", date: "2026-10-02", time: "12:00 PM", cost: "paid" });
  assert.equal(firstFriday.time, "6:00 PM");
  assert.equal(firstFriday.endTime, "9:00 PM");
  assert.equal(firstFriday.cost, "free");
  assert.match(firstFriday.attendanceNote, /7:25 PM.*first come/i);

  const lecture = applyVerifiedEventFacts({ id: "91accca935ec", date: "2026-10-27", photoRef: "museum-photo" });
  assert.match(lecture.venue, /State University.*ART 133/);
  assert.match(lecture.address, /One Washington Square/);
  assert.equal(lecture.photoRef, null);

  const walk = applyVerifiedEventFacts({ date: "2026-11-18", url: "https://sjmusart.org/programs-at-sjma/walk-with-a-naturalist" });
  assert.equal(walk.time, "12:30 PM");
  assert.equal(walk.cost, "paid", "free with admission must not become free admission");
  assert.match(walk.costNote, /museum admission/);

  const december = applyVerifiedEventFacts({ date: "2026-12-04", url: "https://sjmusart.org/event/first-fridays-december-2026" });
  assert.equal(december.title, "First Fridays: Celebrate the Holidays with Pride");
  assert.match(december.url, /celebrate-holidays-pride$/);

  const docent = applyVerifiedEventFacts({
    date: "2026-11-20", time: "6:00 PM", endTime: "7:30 PM", city: "san-jose", cost: null,
    url: "https://52102.blackbaudhosting.com/52102/tickets?tab=2&txobjid=d99e8482-8ff9-40b8-9855-85e4224a9ff8",
  });
  assert.equal(docent.cost, "free");
  assert(requiresAdvanceRegistration(docent));

  const anahita = {
    date: "2026-11-21", time: "2:00 PM", city: "san-jose", cost: null,
    url: "https://52102.blackbaudhosting.com/52102/tickets?tab=2&txobjid=0bbeb4b0-5969-4bce-9821-0ba84d9f867a",
  };
  const performance = applyVerifiedEventFacts(anahita);
  assert.equal(performance.cost, "low");
  assert.match(performance.costNote, /museum admission/);
  assert.equal(performance.endTime, "2:40 PM");
  assert(requiresAdvanceRegistration(performance));
  assert.equal(applyVerifiedEventFacts({ ...anahita, registration: "full" }).registration, "full");
  const otherShow = { ...anahita, time: "3:15 PM" };
  assert.deepEqual(applyVerifiedEventFacts(otherShow), otherShow);
});

test("SJMA scraper rejects challenges and leaves unverified times and prices unknown", async () => {
  const { scrapeSJMuseumOfArt } = await import("../../../scripts/playwright-scrapers.mjs");
  await assert.rejects(scrapeSJMuseumOfArt({
    goto: async () => ({ ok: () => false, status: () => 403 }),
  }), /HTTP 403/);

  const rows = await scrapeSJMuseumOfArt({
    goto: async (_url, options) => {
      assert.equal(options.waitUntil, "domcontentloaded");
      return { ok: () => true };
    },
    waitForSelector: async () => {},
    evaluate: async () => [{ title: "An unverified future program", date: "2027-02-01", time: "Monday, February 1, 2027", link: "https://sjmusart.org/event/unverified" }],
  });
  assert.equal(rows[0].time, null);
  assert.equal(rows[0].cost, null);
});

test("September 6 library facts survive a sparse refresh and blurb resolution", async () => {
  const events = [
    { id: "sjpl-6a7bc1324cb69d003e203e28", title: "STEM: Balloon Car Derby", venue: "Berryessa Library", date: "2026-09-06", audienceAge: "all", kidFriendly: false },
    { id: "cbdd438d7fbe", title: "Narcan Training at the Library", venue: "Los Gatos Library", date: "2026-09-06", audienceAge: "all" },
  ];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].audienceAge, "kids");
  assert.equal(events[0].kidFriendly, true);
  assert.equal(events[0].time, "2:00 PM");
  assert.match(events[0].attendanceNote, /12 first-come.*confirm pickup timing/);
  assert.equal(events[0].attendanceStatus, "needs-confirmation");
  assert.equal(events[1].audienceAge, "adult");
  for (const event of events) {
    const next = { id: "different", title: event.title, venue: event.venue, date: "2026-09-13" };
    assert.equal(applyVerifiedEventFacts(next), next, "the hold and exact attendance note cannot leak to later occurrences");
  }
});

test("source corrections survive fresh sparse ingest without leaking into other occurrences", async () => {
  const events = [{ ...lost }, { ...duelo }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.match(events[0].description, /original vocalists or members/);
  assert.match(events[0].url, /^https:\/\/lost80slive.com\/event\/mwc09052026\//);
  assert.equal(events[0].time, "6:00 PM");
  assert.doesNotMatch(events[0].blurb, /cover bands/);
  assert.match(events[1].blurb, /norteño/);
  const nextYear = { ...lost, date: "2027-09-05" };
  assert.equal(applyVerifiedEventFacts(nextYear), nextYear);
  const unrelated = { id: "other", date: lost.date, title: "Other concert", venue: lost.venue };
  assert.equal(applyVerifiedEventFacts(unrelated), unrelated);
});

test("missing descriptions never support invented band identity; sourced tribute shows remain valid", () => {
  assert.ok(eventCopyFactConflict(lost.blurb, lost));
  assert.ok(eventCopyFactConflict("Hear the original members perform.", lost));
  assert.equal(eventCopyFactConflict("Hear Lost 80s Live at Mountain Winery.", lost), null);
  assert.equal(eventCopyFactConflict("Hear a tribute band.", { title: "ABBA tribute", description: "" }), null);
  assert.ok(eventCopyFactConflict("Hear Grupo Duelo play banda hits.", applyVerifiedEventFacts(duelo)));
  assert.equal(eventCopyFactConflict("Hear Banda MS.", { title: "Banda MS" }), null);
});

test("corrected feed/cache copies agree and Town Cats keeps in-person ticket pickup ungated", () => {
  const feed = JSON.parse(readFileSync(new URL("../../data/south-bay/upcoming-events.json", import.meta.url)));
  const cache = JSON.parse(readFileSync(new URL("../../data/south-bay/event-blurb-cache.json", import.meta.url)));
  for (const id of [lost.id, duelo.id, "sjpl-6a5280ebe564853d00fd6ea4", "sjpl-6a7bc1324cb69d003e203e28", "cbdd438d7fbe"]) {
    const event = feed.events.find((e) => e.id === id);
    if (!event) continue; // The occurrence legitimately ages out of the live feed.
    assert.equal(event.blurb, applyVerifiedEventFacts(event).blurb);
    assert.equal(cache.byKey[eventBlurbCacheKey(event)]?.blurb, event.blurb);
    assert.equal(eventCopyFactConflict(event.blurb, event), null);
    if (id === "sjpl-6a5280ebe564853d00fd6ea4") {
      assert.equal(requiresAdvanceRegistration(event), false);
      assert.match(event.blurb, /Information Desk.*1 PM/);
    }
  }
  assert.doesNotMatch(cache.byKey["fp:lost 80s live|mountain winery|d:"]?.blurb || "", /cover bands/i);
  assert.doesNotMatch(cache.byKey["fp:grupo duelo – gravedad tour 2026|san jose civic|d:af517bd503d6"]?.blurb || "", /banda/i);
});

test("every LibCal appointment occurrence is gated, not just the corrected one", () => {
  // The Sept 8 defect was systemic: only `d610aa488850` got a hand correction,
  // while its seven sibling occurrences — same service, same appointment-only
  // page — stayed walk-ups because nothing on the LibCal ingest path set
  // `registration`. registrationFromLibCal now derives it for all of them, so
  // the correction is a floor and the feed is the mechanism.
  const feed = JSON.parse(readFileSync(new URL("../../data/south-bay/upcoming-events.json", import.meta.url)));
  const byId = new Map(feed.events.map((e) => [e.id, e]));

  const scanning = [
    "d610aa488850", "beafbf0a38b7", "b7c1ea7f055a", "22a65f59e0b7",
    "a0b6ae3454e6", "dbf05ae12f85", "c5f16f14946d", "f61d141f208b",
  ];
  // These dated occurrences can all age out. Stable LibCal parsing fixtures
  // in scripts/newsletter/lib.test.mjs cover the appointment rule year-round.
  for (const id of scanning) {
    const event = byId.get(id);
    if (!event) continue; // The occurrence legitimately ages out of the live feed.
    assert.equal(event.registration, "appointment-only", id);
    assert.equal(requiresAdvanceRegistration(event), true, id);
  }

  // Mountain View's "Landscape Design for Beginners" opens "Registration is
  // required. Seats and materials are limited." — a seat, not a slot.
  const landscape = byId.get("ecadbadee33e");
  if (landscape) assert.equal(landscape.registration, "required");

  // And the guard did not swing the other way. Every LibCal event whose own
  // copy promises walk-up access must stay ungated, or a false positive
  // silently removes a good event from the plan.
  const libcalWalkUps = feed.events.filter(
    (e) => /libcal\.com/.test(e.url || "") && /\bno registration required\b|\bfirst come\b/i.test(e.description || ""),
  );
  for (const event of libcalWalkUps) {
    assert.equal(requiresAdvanceRegistration(event), false, `${event.id} ${event.title}`);
  }
});

// ---------------------------------------------------------------------------
// 2026-09-09 issue. The "Also on the calendar" intro referred to the Seven
// Trees playdate by venue and head noun rather than by its registration title
// ("Playdates for Children and Their Caregivers"), so no title path matched
// and repairNewsletterEventFacts' unsupported() closure skipped the event
// entirely — with it, every guard that hangs off copyMentionsEvent.
//
// The sentence itself was CORRECT and must survive: SJPL publishes the whole
// rotation on every occurrence ("2nd Wednesday: Superhero Obstacle Course
// (ages 3-8)"), September 2026's Wednesdays are 2/9/16/23/30, and Sept 9 is
// the 2nd. A guard that blanks a true sentence is the more expensive bug.
// ---------------------------------------------------------------------------
const playdate = {
  id: "sjpl-6a347d087550c8bf9f5e649a",
  date: "2026-09-09",
  title: "Playdates for Children and Their Caregivers",
  venue: "Seven Trees Library",
  sourceAudiences: ["Young Children, ages 0-5"],
  description: "Join us every Wednesday for weekly playdates. Kids get to practice early social skills like sharing, taking turns, imitation of play, and joint attention while caregivers get a chance to connect. 1st Wednesday: Cars 2nd Wednesday: Superhero Obstacle Course (ages 3-8) 3rd Wednesday: LEGO Duplo Blocks 4th Wednesday: Cars 5th Wednesday: LEGO Duplo Blocks Recommended for children ages 2 – 6 years old.",
};
const SHIPPED_INTRO = "Only the Palo Alto opera preview asks for advance registration; the downtown market and the Seven Trees playdate run every Wednesday, and this week's playdate is the superhero obstacle course for ages 3 to 8.";

test("a venue-plus-head-noun reference binds to the event the title match misses", () => {
  assert.equal(copyMentionsEvent(SHIPPED_INTRO, playdate), true);
  assert.equal(copyMentionsEvent("Bring the kids to the Seven Trees playdates.", playdate), true);
  // Both halves are required. A venue alone sweeps in every event at that
  // address; a head noun alone sweeps in every playdate in the county.
  assert.equal(copyMentionsEvent("Seven Trees Library also runs a bilingual storytime.", playdate), false);
  assert.equal(copyMentionsEvent("There is a playdate at Berryessa Library.", playdate), false);
  assert.equal(copyMentionsEvent("The downtown farmers market runs every Wednesday.", playdate), false);
});

test("the shipped Sept 9 intro is source-grounded and must not be blanked", () => {
  assert.equal(rotationActivityForOccurrence(playdate), "Superhero Obstacle Course");
  assert.equal(eventCopyFactConflict(SHIPPED_INTRO, playdate), null);
  // The age gate is the rotation entry's own parenthetical, wider than the
  // BiblioCommons audience tag; quoting it is not an invention.
  assert.equal(eventCopyFactConflict("This week's playdate is the superhero obstacle course for ages 3 to 8.", playdate), null);
  assert.equal(eventCopyFactConflict("Head to the Seven Trees playdate for the Superhero Obstacle Course.", playdate), null);
  // Listing the whole published rotation is not a wrong-week claim either.
  assert.equal(eventCopyFactConflict("The Seven Trees playdate rotates: Cars, Superhero Obstacle Course, LEGO Duplo Blocks.", playdate), null);
});

test("an invented age range is caught; a sourced one is not", () => {
  assert.ok(eventCopyFactConflict(SHIPPED_INTRO.replace("ages 3 to 8", "ages 9 to 14"), playdate));
  assert.ok(eventCopyFactConflict("This week's playdate is the superhero obstacle course for ages 3 and up.", playdate));
  // Sourced spans, in any of the shapes SJPL publishes them.
  assert.equal(eventCopyFactConflict("A playdate at Seven Trees for ages 0-5.", playdate), null);
  assert.equal(eventCopyFactConflict("A playdate at Seven Trees for ages 2 – 6.", playdate), null);
  // No age data anywhere in the source is not permission to assert one.
  const bare = { title: "Open Play", venue: "Rose Garden Library", description: "Drop by and play." };
  assert.ok(eventCopyFactConflict("Open Play at the Rose Garden is for ages 3 to 8.", bare));
});

test("adjacent listed ages support a range without filling gaps between ages", () => {
  const event = {
    title: "Toddler Storytime", venue: "Los Altos Library",
    description: "Children's librarians lead storytime for early walkers and children ages 1 and 2.",
  };
  assert.equal(eventCopyFactConflict("Toddler Storytime is for children ages 1–2.", event), null);
  assert.equal(eventCopyFactConflict("Toddler Storytime is for children ages 1–3.", event), "unsupported age range");
  const splitAges = { ...event, description: "The program is for children ages 1 and 3." };
  assert.equal(eventCopyFactConflict("Toddler Storytime is for children ages 1–3.", splitAges), "unsupported age range");
});

test("naming another session's rotation activity is caught in both schedule shapes", () => {
  // Ordinal-weekday shape: LEGO Duplo Blocks is the 3rd and 5th Wednesday.
  assert.ok(eventCopyFactConflict("The Seven Trees playdate runs every Wednesday; this week it is LEGO Duplo Blocks.", playdate));
  assert.ok(eventCopyFactConflict("Head to the Seven Trees playdate for LEGO Duplo Blocks.", playdate));
  assert.ok(eventCopyFactConflict(SHIPPED_INTRO.replace("the superhero obstacle course for ages 3 to 8", "a puppet parade"), playdate));

  // Calendar-date shape. This is the Craft Tuesdays & Thursdays failure the
  // CORRECTIONS table carries by hand: washi tape bookmarks were Sept 8, bug
  // headbands Sept 10. The guard now derives that from the source, so the
  // wrong-week class no longer needs a hand-entry per occurrence.
  const craft = {
    id: "sjpl-6a945a62be148200298b2cfc",
    date: "2026-09-10",
    title: "Craft Tuesdays & Thursdays",
    venue: "Educational Park Library",
    description: "Join us for a limited series of crafts on Tuesdays and Thursdays! Tuesday, September 1: Cactus characters Thursday, September 3: beaded insects Tuesday September 8: Washi tape bookmarks Thursday, September 10: Bug headbands Tuesday, September 15: Decorated masks Thursday, September 17: Acorn craft Free. Supplies are limited, first come, first serve.",
  };
  assert.equal(rotationActivityForOccurrence(craft), "Bug headbands");
  assert.equal(eventCopyFactConflict("Make bug headbands at this week's drop-in craft session; supplies are limited.", craft), null);
  assert.ok(eventCopyFactConflict("Make washi tape bookmarks at this week's drop-in craft session.", craft));
  assert.ok(eventCopyFactConflict("This week's craft is decorated masks.", craft));

  // A rotation keyed to a weekday the occurrence is not on is not guessed at.
  assert.equal(rotationActivityForOccurrence({ ...playdate, date: "2026-09-10" }), "");
});

test("editorial voice is not mistaken for a session-activity claim", () => {
  // "this week's <subject> is …" only asserts a fact when the subject is the
  // event's own head noun. Otherwise it is the editor talking.
  assert.equal(eventCopyFactConflict("This week's plan is a quiet one near Seven Trees playdates.", playdate), null);
  assert.equal(eventCopyFactConflict("This week's highlight is a trip to the coast.", playdate), null);
});

test("the online SCU grad fair retains its actual organizer through cached blurbs", async () => {
  const raw = {
    date: "2026-10-28", title: "UC Santa Cruz Grad Fair",
    url: "https://events.scu.edu/school-of-education-and-counseling/event/517795-uc-santa-cruz-grad-fair",
    time: "11:00 AM", endTime: null, city: "los-gatos", venue: "University of California Santa Cruz",
    virtual: true, description: "Curious to learn more about the School of Education and Counseling Psychology? Come meet our Admissions team!",
    blurb: "Meet UC Santa Cruz's Education admissions team online and learn about the School of Education and Counseling Psychology.",
  };
  const events = [{ ...raw }];
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].venue, "Online");
  assert.equal(events[0].city, "santa-clara");
  assert.equal(events[0].virtual, true);
  assert.match(events[0].blurb, /Santa Clara University's School of Education and Counseling Psychology admissions team/);
  assert.equal(events[0].time, raw.time);
  assert.equal(events[0].description, raw.description);
  assert.deepEqual(applyVerifiedEventFacts(events[0]), events[0]);
  for (const other of [{ ...raw, date: "2026-11-28" }, { ...raw, url: "https://events.scu.edu/event/another-fair" }]) {
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});

test("Stanford's Big Swap remains a community giveaway despite incidental music", () => {
  const raw = {
    date: "2026-10-23", title: "Big Swap: Game Day Edition",
    url: "https://events.stanford.edu/event/big-swap-game-day-edition-177",
    category: "music", description: "Sustainable Stanford will be giving away new Stanford gear at the football game on 10/23!",
  };
  assert.equal(applyVerifiedEventFacts(raw).category, "community");
  assert.deepEqual(applyVerifiedEventFacts({ ...raw, date: "2026-11-23" }), { ...raw, date: "2026-11-23" });
});

test("sparse Meetup blurbs cannot invent attendee roles or a performance format", () => {
  const sparse = { source: "Meetup", title: "AI Night with AWS, Anthropic, Temporal", description: "Meetup event by Silicon Valley Startup Incubation And Acceleration." };
  assert.ok(eventCopyFactConflict("Meet founders and engineers from AWS, Anthropic, and Temporal.", sparse));
  assert.ok(eventCopyFactConflict("Hear engineers explain Meta's AI infrastructure.", { ...sparse, title: "A Priority Queue Became the Backbone of Meta's AI Infrastructure" }));
  assert.ok(eventCopyFactConflict("Watch local improvisers build scenes from audience suggestions.", { ...sparse, title: "South Bay Improv" }));
  assert.ok(eventCopyFactConflict("Watch local improvisers perform.", { ...sparse, title: "South Bay Improv" }));
  assert.equal(eventCopyFactConflict("Join an AI night with AWS, Anthropic, and Temporal.", sparse), null);
  assert.equal(eventCopyFactConflict("Meet founders and engineers.", { ...sparse, title: "Founders and Engineers Meetup" }), null);
  assert.equal(eventCopyFactConflict("Watch improvisers perform using audience suggestions.", { ...sparse, title: "Improv performance with audience suggestions" }), null);
  assert.equal(eventCopyFactConflict("Watch improvisers perform using audience suggestions.", { ...sparse, description: "Watch our improvisers perform using audience suggestions." }), null);
});

test("sparse Meetup listings cannot acquire unsourced refreshments or live models", () => {
  const sparse = {
    source: "Meetup", title: "Property, Construction and Technology Mixer",
    description: "Meetup event by Bay Area Real Estate & Tech Talk.",
  };
  assert.ok(eventCopyFactConflict("Network with professionals over drinks at State Street Market.", sparse));
  assert.ok(eventCopyFactConflict("Swap ideas over coffee at Panera Bread.", { ...sparse, title: "Generative AI Social" }));
  assert.ok(eventCopyFactConflict("Draw from a live model.", { ...sparse, title: "Wednesday Morning Figure Drawing" }));
  assert.equal(eventCopyFactConflict("Network with professionals at State Street Market.", sparse), null);
  assert.equal(eventCopyFactConflict("Swap ideas over coffee.", { ...sparse, title: "Coffee and AI" }), null);
  assert.ok(eventCopyFactConflict("Swap ideas over coffee.", { ...sparse, title: "Beer and AI" }));
  assert.equal(eventCopyFactConflict("Draw from a live model.", { ...sparse, title: "Figure Drawing with a Live Model" }), null);
  assert.equal(eventCopyFactConflict("Draw from a live model.", { ...sparse, description: "The organizer provides a live model." }), null);
});

test("course level claims cannot choose between conflicting English and Spanish source levels", () => {
  // Fresh exact library record: its heading says Nivel 1; the body says cero.
  // https://sjpl.bibliocommons.com/events/6a8e2033b204780029958a7b
  const event = {
    title: "Clases de inglés para Hispanos - Nivel 1",
    description: "Te invitamos a una clase de Inglés nivel cero con una voluntaria.",
  };
  for (const claim of ["Practice English in a level-one class.", "Join a level 0 English class.",
    "Practica inglés en una clase de nivel uno.", "Clase de nivel cero."]) {
    assert.equal(eventCopyFactConflict(claim, event), "conflicting source course levels");
  }
  assert.equal(eventCopyFactConflict("Practice English vocabulary and grammar with a volunteer.", event), null);
  assert.equal(eventCopyFactConflict("An English class meets today. A different level-one class meets tomorrow.", event), null);
});

test("course level checks preserve consistent sources, ranges and unrelated uses of level", () => {
  const event = { title: "English Class - Level 1", description: "Practice English in a level one class." };
  assert.equal(eventCopyFactConflict("Practice English in a level-one class.", event), null);
  for (const description of ["English classes at levels 0–1.", "English classes at levels zero through one.",
    "English classes at level 0 and level 1.", "English classes for levels 0/1."]) {
    assert.equal(eventCopyFactConflict("Practice English in a level-one class.", { ...event, description }), null);
  }
  assert.equal(eventCopyFactConflict("Meet on level one.", { title: "Building Tour - Level 1", description: "Start on level zero." }), null);
  assert.equal(eventCopyFactConflict("Join a level-one class.", { ...event, description: "Practice English with a volunteer." }), null);
});

test("course level conflicts reject both carried and cached blurbs before generation", async (t) => {
  const event = {
    title: "Clases de inglés para Hispanos - Nivel 1", venue: "Library",
    description: "Clase de Inglés nivel cero con una voluntaria.",
  };
  const misleading = "Practice English in a level-one class.";
  const cachePath = fileURLToPath(new URL("../../data/south-bay/event-blurb-cache.json", import.meta.url));
  const originalRead = fs.readFileSync;
  const cache = { byKey: { [eventBlurbCacheKey(event)]: { blurb: misleading } } };
  t.mock.method(fs, "readFileSync", (path, ...args) =>
    String(path) === cachePath ? JSON.stringify(cache) : originalRead(path, ...args));
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
  const events = [{ ...event, blurb: misleading }, { ...event }];
  const before = structuredClone(events);
  const stats = await resolveEventBlurbs(events, { enabled: false });
  assert.equal(stats.cache_hits, 0);
  assert.equal(stats.skipped, 2);
  for (const [index, actual] of events.entries()) {
    assert.equal(actual.blurb, undefined);
    assert.deepEqual(actual, Object.fromEntries(Object.entries(before[index]).filter(([key]) => key !== "blurb")));
  }
});

test("Sunnyvale museum trip copy qualifies the base prices once", () => {
  const event = { date: "2027-02-18", id: "inbound-0028783cdc4c1bce", cost: "paid" };
  const basePrices = "The trip costs $97 for residents and $121 for nonresidents";
  const feeAfter = basePrices + " before processing fees.";
  const feeBefore = "Before processing fees, the trip costs $97 for residents and $121 for nonresidents.";

  assert.equal(applyVerifiedEventFacts({ ...event, description: basePrices + "." }).description, feeAfter);
  for (const description of [feeBefore, feeAfter]) {
    assert.equal(applyVerifiedEventFacts({ ...event, description }).description, description);
  }
});

test("the live feed retains verified source facts and passes the copy guards", () => {
  // A false positive blanks legitimate copy, so the whole feed is the fixture.
  const feed = JSON.parse(readFileSync(new URL("../../data/south-bay/upcoming-events.json", import.meta.url)));
  const drift = feed.events.flatMap((event) => {
    const corrected = applyVerifiedEventFacts(event);
    const fields = Object.keys(corrected).filter((field) =>
      JSON.stringify(corrected[field]) !== JSON.stringify(event[field]));
    return fields.length ? [`${event.id}: ${fields.join(", ")}`] : [];
  });
  assert.deepEqual(drift, [], "direct data edits must preserve verified source corrections");
  const flagged = feed.events
    .filter((event) => event.blurb && eventCopyFactConflict(event.blurb, event))
    .map((event) => `${event.id} ${event.title}: ${eventCopyFactConflict(event.blurb, event)}`);
  assert.deepEqual(flagged, []);
});

test("dated SJSU home-game details fill sparse calendar rows", () => {
  const rows = [
    ["2026-11-18", "11:00 AM", "womens-basketball-san-jose-state-vs-california-baptist", "Provident Credit Union Event Center", "free"],
    ["2026-11-21", "11:00 AM", "womens-basketball-san-jose-state-vs-long-beach-state", "Provident Credit Union Event Center", "free"],
    ["2026-11-19", "3:00 PM", "womens-volleyball-san-jose-state-vs-unlv-7924", "Spartan Gym", null],
    ["2026-12-02", "7:00 PM", "womens-basketball-san-jose-state-vs-pepperdine", "Provident Credit Union Event Center", "paid"],
    ["2027-01-13", "8:00 PM", "mens-basketball-san-jose-state-vs-grand-canyon-7050", "Provident Credit Union Event Center", "paid"],
    ["2027-01-16", "2:00 PM", "womens-basketball-san-jose-state-vs-air-force-7809", "Provident Credit Union Event Center", "paid"],
    ["2027-01-20", "7:00 PM", "womens-basketball-san-jose-state-vs-new-mexico-713", "Provident Credit Union Event Center", "paid"],
    ["2027-02-13", "1:00 PM", "mens-basketball-san-jose-state-vs-air-force-3234", "Provident Credit Union Event Center", "paid"],
  ];
  for (const [date, time, slug, venue, cost] of rows) {
    const raw = {
      date, time, source: "SJSU Events", city: "san-jose", venue: null, address: "", cost: null,
      url: `https://events.sjsu.edu/event/${slug}`,
    };
    const corrected = applyVerifiedEventFacts(raw);
    assert.equal(corrected.venue, venue);
    assert.match(corrected.address, /San Jose, CA 95112$/);
    assert.equal(corrected.cost, cost);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

    const revised = { ...raw, venue: "New venue", address: "New address", cost: "paid" };
    assert.deepEqual(applyVerifiedEventFacts(revised), revised);

    if (slug.endsWith("-pepperdine")) {
      const retained = { ...raw, venue: corrected.venue, address: corrected.address };
      assert.equal(applyVerifiedEventFacts(retained).cost, "paid");
      assert.match(applyVerifiedEventFacts(retained).attendanceNote, /SJSU Athletics or at the arena box office/);
      const freeAdmission = { ...retained, cost: "free", attendanceNote: "Free community day." };
      assert.deepEqual(applyVerifiedEventFacts(freeAdmission), freeAdmission);
      const soldOut = { ...retained, registration: "full", attendanceNote: "Sold out." };
      assert.deepEqual(applyVerifiedEventFacts(soldOut), { ...soldOut, cost: "paid" });
    }
  }
});

test("the Cool Yule opener deduplicates to the full concert and its old link redirects", () => {
  const opener = {
    id: "6c03b8c73442", title: "Cool Yule: HSAS Full Ensemble & Vocal Ensemble",
    date: "2026-12-01", time: "7:30 PM", venue: "Hammer Theatre Center", city: "san-jose",
    url: "https://sanjosejazz.org/events/cool-yule-hsas/",
  };
  const hostListing = {
    ...opener, id: "sjsu-b633beb6f4439b5a", title: "Hammer Presents Cool Yule 2026",
    endTime: "9:00 PM", category: "arts",
    url: "https://events.sjsu.edu/event/hammer-presents-cool-yule-2026",
  };
  const concert = applyVerifiedEventFacts(hostListing);
  assert.equal(concert.category, "music");
  assert.match(concert.description, /Jazz Orchestra.*opening set.*High School All Stars/);
  assert.match(concert.attendanceNote, /ticketed performance.*Hammer Theatre box office/);
  assert.match(concert.blurb, /Check ticket availability with the Hammer Theatre box office/);
  assert.equal(applyVerifiedEventFacts(concert).attendanceNote, concert.attendanceNote);
  assert.deepEqual(deduplicateEventSlots([concert, applyVerifiedEventFacts(opener)]), [concert]);

  const today = "2026-11-20";
  const ledger = retireSlugs({ entries: [] }, [opener], [concert], today);
  const { redirects } = resolveRetired(ledger, [concert], [], today);
  assert.equal(redirects.get("2026-12-01-cool-yule-hsas-full-ensemble-and-vocal-ensemble"), "2026-12-01-hammer-presents-cool-yule-2026");

  const nextDay = { ...opener, date: "2026-12-02" };
  assert.equal(applyVerifiedEventFacts(nextDay), nextDay);
});

test("the King Library open lab keeps its card requirement in short plan copy", () => {
  const event = {
    url: "https://events.sjsu.edu/event/open-lab-ai-center",
    time: "9:00 AM",
    blurb: "Drop in to explore and create at the AI Center for Civic and Social Good in King Library.",
  };
  assert.equal(applyVerifiedEventFacts(event).blurb, event.blurb);
  const corrected = applyVerifiedEventFacts(event, { forDayPlan: true });
  assert.match(corrected.blurb, /Bring a valid SJSU Tower Card or SJPL library card/);
  assert.equal(corrected.time, event.time);
  assert.deepEqual(applyVerifiedEventFacts(corrected, { forDayPlan: true }), corrected);
});

test("verified exhibition visiting hours stay separate from timed event starts", () => {
  const stanford = {
    url: "https://events.stanford.edu/event/touch-me-not-12th-annual-undergraduate-juried-exhibition",
    date: "2026-11-30", ongoing: true, time: null,
  };
  const almaden = {
    url: "https://sjpl.bibliocommons.com/v2/events/6ac02d7dde300e004517d401",
    date: "2026-11-30", ongoing: true, time: null,
  };
  const closed = { ...stanford, date: "2026-11-26" };
  assert.equal(verifiedExhibitSchedule(closed), null);
  assert.equal(applyVerifiedEventFacts(closed).date, "2026-11-30");
  for (const [event, monday, lastDay, note] of [
    [stanford, "1:00 PM-5:00 PM", "2026-12-04", /1 to 5 PM/],
    [almaden, "2:00 PM-6:00 PM", "2026-12-05", /2–6 PM Monday/],
  ]) {
    const published = applyVerifiedEventFacts(event);
    assert.equal(published.time, null);
    assert.match(published.attendanceNote, note);
    assert.deepEqual(applyVerifiedEventFacts(published), published);
    assert.equal(verifiedExhibitSchedule(event, lastDay).hours.mon, monday);
    assert.equal(verifiedExhibitSchedule(event, "2026-12-06"), null);
    assert.equal(verifiedExhibitSchedule({ ...event, time: "4:00 PM" }), null);
  }
});

test("the verified Common Ground and Rodin admission terms apply within their published runs", () => {
  const exhibit = {
    date: "2026-11-24", ongoing: true,
    url: "https://events.sjsu.edu/event/copy-of-natalie-and-james-thompson-gallery-common-ground",
  };
  const verified = applyVerifiedEventFacts(exhibit);
  assert.equal(verified.cost, "free");
  assert.equal(verified.startDate, "2026-11-03");
  assert.equal(verified.endDate, "2026-12-04");
  assert.match(verified.attendanceNote, /closes Friday, December 4/);
  assert.match(verified.attendanceNote, /Tuesday from noon to 7 PM.*Wednesday from 10 AM to 4 PM.*Thursday from 10 AM to 1 PM/);
  assert.match(verified.attendanceNote, /24 hours ahead for a weekday appointment/);
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  const reception = applyVerifiedEventFacts({
    date: "2026-11-03", time: "6:00 PM", endTime: "7:30 PM",
    url: "https://events.sjsu.edu/event/natalie-and-james-thompson-gallery-common-ground",
  });
  assert.equal(reception.cost, "free");
  assert.equal(reception.time, "6:00 PM");
  assert.equal(reception.attendanceNote, undefined);
  const afterExhibit = { ...exhibit, date: "2026-12-05" };
  assert.equal(applyVerifiedEventFacts(afterExhibit), afterExhibit);

  const tour = {
    date: "2026-11-21", cost: null,
    url: "https://events.stanford.edu/event/copy-of-cancelled-public-tour-auguste-rodin-565",
  };
  const corrected = applyVerifiedEventFacts(tour);
  assert.equal(corrected.cost, "free");
  assert.equal(corrected.registration, "none");
  assert.match(corrected.attendanceNote, /first come, first served/);
  assert.equal(applyVerifiedEventFacts({ ...tour, registration: "closed" }).registration, "closed");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
});

test("Cantor's In Focus closing date takes precedence over its last listed calendar date", () => {
  const event = {
    date: "2026-12-01", ongoing: true, time: null,
    startDate: "2026-08-27", endDate: "2027-02-21",
    url: "https://events.stanford.edu/event/in-focus-asian-american-art-from-the-collection",
  };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(verified.startDate, event.startDate);
  assert.equal(verified.endDate, "2027-02-22");
  assert.match(verified.attendanceNote, /February 22, 2027/);
  assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  const tour = { ...event, ongoing: false, time: "1:00 PM" };
  assert.equal(applyVerifiedEventFacts(tour), tour);
});

test("both A Closer Look tour listings use the arts filter and Cantor's walk-in terms", () => {
  for (const [slug, time] of [["public-tour-a-closer-look", "1:00 PM"], ["copy-of-public-tour-a-closer-look", "3:00 PM"]]) {
    const tour = {
      date: "2026-11-21", time, category: "community", cost: "free",
      url: `https://events.stanford.edu/event/${slug}`,
    };
    const corrected = applyVerifiedEventFacts(tour);
    assert.deepEqual(corrected, {
      ...tour, category: "arts", registration: "none", attendanceNote: "Tours are first come, first served.",
    });
    for (const date of ["2027-01-02", "2027-08-29"]) {
      assert.deepEqual(applyVerifiedEventFacts({ ...tour, date }), { ...corrected, date });
    }
    const later = { ...tour, date: "2027-08-30" };
    assert.equal(applyVerifiedEventFacts(later), later);
    assert.equal(applyVerifiedEventFacts({ ...tour, registration: "closed" }).registration, "closed");
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
});

test("Stanford farm shifts retain advance signup and waiver requirements", () => {
  for (const [date, slug] of [
    ["2026-11-21", "copy-of-volunteering-at-the-stanford-educational-farm"],
    ["2026-12-02", "volunteering-at-stanford-educational-farm-weekday"],
  ]) {
    const event = {
      date,
      url: `https://events.stanford.edu/event/${slug}`,
      attendanceNote: "Ages 10 to 14 must volunteer alongside an adult guardian. All volunteers must complete a safety waiver on arrival.",
    };
    const corrected = applyVerifiedEventFacts(event);
    assert(requiresAdvanceRegistration(corrected));
    assert.equal(corrected.attendanceNote, "Ages 10 to 14 must volunteer alongside an adult guardian. All volunteers must register in advance and complete a safety waiver.");
    assert.equal(applyVerifiedEventFacts({ ...event, registration: "full" }).registration, "full");
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
});

test("Stanford's anime and manga reception uses its announced hours and library entry policy", () => {
  const event = {
    date: "2026-12-02", time: "10:30 AM", endTime: null, description: "",
    venue: "East Asia Library", attendanceNote: "Room 224.",
    url: "https://events.stanford.edu/event/exhibit-of-student-posters-on-religion-in-anime-and-manga",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.endTime, "11:30 AM");
  assert.equal(corrected.description,
    "The opening reception introduces a student poster exhibit about religion in anime and manga. The exhibit runs through February 14.");
  assert.match(corrected.attendanceNote, /^Room 224\. Visitors .*physical government-issued photo ID\.$/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const exhibitRun = { ...event, ongoing: true, time: null };
  assert.equal(applyVerifiedEventFacts(exhibitRun), exhibitRun);
});

test("the dated Triton paint workshop uses the museum's paid enrollment details", () => {
  const event = {
    date: "2026-12-04", venue: "Inside the Triton Museum of Art", cost: null,
    description: "Check-in is at 6:00 PM and painting starts at 6:30 PM. Tickets are $40-$50 and sales end December 3 or when sold out.",
    url: "https://www.eventbrite.com/e/create-with-the-curator-paint-night-at-the-triton-tickets-2004685415041?aff=oddtdtcreator",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.venue, "Triton Museum of Art");
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.costNote, "$40 members · $50 nonmembers after Nov 27");
  assert.equal(corrected.description, "Check-in is at 6:00 PM and painting starts at 6:30 PM. Starting November 28, tickets cost $40 for museum members and $50 for nonmembers. Sales end December 3 or when tickets sell out.");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  assert.equal(corrected.registration, "required");
  assert.match(corrected.url, /^https:\/\/www\.tritonmuseum\.org\/courses\//);
  const differentDate = { ...event, date: "2026-12-05" };
  assert.deepEqual(applyVerifiedEventFacts(differentDate), differentDate);
});

test("Black Mountain's November 24 listing shows the verified signup closure", () => {
  const event = {
    title: "Full Moon on Black Mountain", date: "2026-11-24", registration: "required",
    url: "https://www.openspace.org/events/guided-activities/full-moon-black-mountain-4",
    registrationClosesBy: "2026-11-23T22:00:00.000Z",
    attendanceNote: "Reservations close November 23 at 2 PM PT.",
  };
  const fixed = applyVerifiedEventFacts(event);
  assert.deepEqual(fixed, {
    ...event, registration: "closed", attendanceNote: "Reservations closed November 23 at 2 PM PT.",
  });
  assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  const rescheduledSignup = { ...event, registrationClosesBy: "2026-11-24T20:00:00.000Z" };
  assert.deepEqual(applyVerifiedEventFacts(rescheduledSignup), rescheduledSignup);
  const laterHike = { ...event, date: "2027-02-20" };
  assert.deepEqual(applyVerifiedEventFacts(laterHike), laterHike);
});

test("the official Stanford basketball ticket page supplies admission and address", () => {
  const event = {
    date: "2026-11-29", venue: "Maples Pavilion", cost: null,
    url: "https://tickets.gostanford.com/events/mens-basketball-vs-portland-pzvvw2",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.address, "655 Campus Drive, Stanford, CA 94305");
});

test("the County Fire CPR courses carry their dated class hours and attendance requirements", () => {
  const classes = [
    {
      date: "2027-02-24", endTime: "7:30 PM",
      url: "https://www.eventbrite.com/e/hands-only-cpr-and-aed-class-15-campbell-90-min-2027-tickets-2004667229648",
      venue: "Santa Clara County Fire Department Administrative Headquarters",
    },
    {
      date: "2027-06-23", endTime: "12:30 PM",
      url: "https://www.eventbrite.com/e/hands-only-cpr-and-aed-class-15-saratoga-90-min-2027-tickets-2004821230268",
      venue: "Saratoga Friendship Hall",
    },
  ];
  for (const { endTime, ...occurrence } of classes) {
    const event = { ...occurrence, category: "community", title: "Hands-Only CPR and AED Class" };
    const corrected = applyVerifiedEventFacts(event);
    assert.equal(corrected.category, "education");
    assert.equal(corrected.endTime, endTime);
    assert.equal(corrected.registration, "required");
    assert.match(corrected.attendanceNote, /Ages 13\+.*signed liability release.*live or work/);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
    assert.equal(applyVerifiedEventFacts({ ...event, title: "Open House" }).category, "community");
    assert.equal(applyVerifiedEventFacts({ ...event, date: "2027-06-24" }).endTime, undefined);
  }
});

test("SCU's online program information session links its official signup form", () => {
  const event = {
    date: "2026-12-18", virtual: true, category: "community",
    url: "https://events.scu.edu/school-of-education-and-counseling/event/521799-new-ma-in-social-impact-leadership-informational-sess",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.registration, "required");
  assert.equal(corrected.category, "education");
  assert.equal(applyVerifiedEventFacts({ ...corrected, category: "community" }).category, "education");
  assert.equal(corrected.url, "https://slate.scu.edu/register/?id=199100ed-053c-4778-bade-bfb6f771e217");
  assert.equal(corrected.virtual, true);
  assert.equal(applyVerifiedEventFacts({ ...event, registration: "closed" }).registration, "closed");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
});
test("keeps Improv entry rules when a newsletter supplies the event link", () => {
  const event = {
    date: "2026-12-03",
    title: "Wally Baram",
    url: "https://improv.com/sanjose/comic/wally+baram/",
    source: "City Newsletter",
    cost: null,
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.audienceAge, "adult");
  assert.match(corrected.attendanceNote, /21\+.*Two-item minimum/);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
});

test("attaches the dated ArtWalk program and free admission to the newsletter listing", () => {
  const event = {
    date: "2026-12-04",
    title: "South First Fridays #ArtwalkSJ",
    url: "https://www.southfirstfridays.com/",
    source: "City Newsletter",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.match(corrected.url, /december-4-2026-south-first-fridays-artwalksj/);
  assert.equal(corrected.endTime, "9:00 PM");
  assert.equal(corrected.cost, "free");
  assert.equal(corrected.kidFriendly, true);
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
});

test("uses the Santa Clara library bulletin's December signup links instead of its March images", () => {
  const series = applyVerifiedEventFacts({
    date: "2026-12-14",
    url: "https://www.sclibrary.org/Home/Components/Calendar/Event/111428/7956?curm=3&cury=2026",
    source: "City Newsletter",
  });
  assert.equal(series.url, "https://www.techexchange.org/interestform");
  assert.equal(series.registration, "required");
  assert.match(series.attendanceNote, /Redwood Room.*Choose San Jose/);

  const computerClass = applyVerifiedEventFacts({
    date: "2026-12-10",
    url: "https://www.sclibrary.org/Home/Components/Calendar/Event/111426/7956?curm=3&cury=2026",
    source: "City Newsletter",
  });
  assert.match(computerClass.url, /^https:\/\/www\.eventbrite\.com\/e\/.*-2005726792830$/);
  assert.equal(computerClass.cost, "free");
  assert.equal(computerClass.registration, "required");
  assert.deepEqual(applyVerifiedEventFacts(computerClass), computerClass);
});

test("December and January home basketball listings carry the official arena and admission", () => {
  const event = {
    date: "2026-12-29",
    city: "san-jose",
    source: "SJSU Events",
    url: "https://events.sjsu.edu/event/mens-basketball-san-jose-state-vs-lincoln-1859",
    time: "4:30 PM",
    venue: "San Jose, Calif.",
    address: "",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.venue, "Provident Credit Union Event Center");
  assert.equal(corrected.address, "290 S. 7th St., San Jose, CA 95112");
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.time, event.time);
  const moved = { ...event, venue: "Alternate arena", address: "123 Event Way", cost: "free" };
  assert.deepEqual(applyVerifiedEventFacts(moved), moved);
  const differentDate = { ...event, date: "2026-12-15" };
  assert.deepEqual(applyVerifiedEventFacts(differentDate), differentDate);
});

test("SCORE's December 7 workshop shows free registration without reopening a closed session", () => {
  const event = {
    date: "2026-12-07",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/115270/",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.equal(corrected.registration, "required");
  assert.equal(corrected.cost, "free");
  assert.equal(corrected.venue, "Central Park Library, Margie Edinger Community Room");
  assert.match(corrected.attendanceNote, /confirmation email/);
  const closed = applyVerifiedEventFacts({ ...event, registration: "closed" });
  assert.equal(closed.registration, "closed");
});

test("the Special Collections exhibit uses reading-room hours through December 15", () => {
  const event = {
    ongoing: true,
    date: "2026-12-06",
    url: "https://events.sjsu.edu/event/something-sensational",
  };
  const schedule = verifiedExhibitSchedule(event);
  assert.deepEqual(Object.keys(schedule.hours), ["mon", "tue", "wed"]);
  assert.equal(schedule.hours.mon, "12:00 PM-5:00 PM");
  assert.equal(verifiedExhibitSchedule(event, "2026-12-16"), null);
});

test("the 2027 Cupertino composting listings keep signup out of the address field", () => {
  const event = {
    source: "City of Cupertino",
    city: "cupertino",
    title: "Free Home Composting Education Workshop",
    date: "2027-06-26",
    address: "Location varies per date. Please visit link.ucanr.edu/signup for up-to-date information",
    url: "https://www.cupertino.gov/Events-directory/Free-Home-Composting-Education-Workshop",
    description: "The Uc Cooperative Extension offers this workshop. Please note: Composting Basics Workshop scheduled for April 11 is canceled due to rain. Time and location change for the September 26 date.",
  };
  const listing = applyVerifiedEventFacts(event);
  assert.equal(listing.address, "");
  assert.equal(listing.description, "The UC Cooperative Extension offers this workshop.");
  assert.equal(listing.registration, "none");
  assert.match(listing.attendanceNote, /Walk-ins are welcome if space remains/);
  assert.deepEqual(applyVerifiedEventFacts(listing), listing);
  assert.deepEqual(applyVerifiedEventFacts({
    ...event,
    registration: "required",
    attendanceNote: "Register in advance through the city's event page or call 408-918-4640. Confirm the location when you register.",
  }), listing);

  const full = applyVerifiedEventFacts({ ...event, registration: "full", attendanceNote: "This workshop is full." });
  assert.equal(full.registration, "full");
  assert.equal(full.attendanceNote, "This workshop is full.");

  const laterSession = { ...event, date: "2027-07-31", address: "10800 Torre Avenue" };
  assert.equal(applyVerifiedEventFacts(laterSession).registration, "required");
  const updated = applyVerifiedEventFacts({ ...laterSession, registration: "full" });
  assert.equal(updated.address, "10800 Torre Avenue");
  assert.equal(updated.registration, "full");
});

test("the March Mountain View lifeguard course uses the city's full schedule and registration page", () => {
  const event = {
    id: "inbound-4e17c14b8fa1b6b8",
    source: "City Newsletter",
    date: "2027-03-19",
    time: "8:30 AM",
    description: "American Red Cross lifeguarding course, March 19-20 from 8:30 a.m. to 4:30 p.m.",
    registration: "full",
  };
  const corrected = applyVerifiedEventFacts(event);
  assert.match(corrected.url, /\/activity\/search\/detail\/19472\?/);
  assert.equal(corrected.venue, "Rengstorff Park Aquatics Center");
  assert.equal(corrected.endTime, "4:30 PM");
  assert.match(corrected.description, /March 19–21/);
  assert.deepEqual(corrected.sourceAudiences, ["Ages 15+"]);
  assert.equal(corrected.registration, "full");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  const otherDate = { ...event, date: "2027-03-20" };
  assert.deepEqual(applyVerifiedEventFacts(otherDate), otherDate);
});
