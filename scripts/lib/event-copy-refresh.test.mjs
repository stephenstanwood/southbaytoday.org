import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";
import { cleanTitle, isPublicEvent, polishAttendanceNote, polishDescription, registrationAtPublication } from "../generate-events.mjs";
import { isTitleOnlyDescription, polishReviewedEventCopy } from "../../src/lib/south-bay/eventCopyEdits.mjs";
import { registrationFromBiblioCommons, registrationFromInstructions, walkUpSupportedByEventText } from "../../src/lib/south-bay/eventFilters.mjs";
import { classifyAudienceAge } from "../../src/lib/south-bay/audienceAge.mjs";
import { eventBlurbCacheKey } from "../../src/lib/south-bay/eventBlurbs.mjs";
import { eventSlugBase } from "../../src/lib/south-bay/eventSlug.ts";
import { applyVerifiedEventFacts, eventCopyFactConflict } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { correctSccLibraryAccessibilityContact, libraryEventDetails } from "./library-event-details.mjs";

test("Dancing Boots Rave retains the reviewed preview on a cache miss with matching facts", () => {
  const event = {
    source: "Ticketmaster",
    title: "Dancing Boots Rave - Botas Bailando Rave",
    venue: "San Jose Civic",
    description: "Banda Maguey performs with EDM DJs Ella and GEO at San Jose Civic.",
  };
  const blurb = "Dance to Banda Maguey's quebradita as the band shares the stage with EDM DJs Ella and GEO.";
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, blurb });
  const changed = { ...event, description: "Banda Maguey and a new DJ lineup perform at San Jose Civic." };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);
  const newPreview = { ...event, blurb: "Banda Maguey and guest DJs appear at San Jose Civic." };
  assert.deepEqual(polishReviewedEventCopy(newPreview), newPreview);
});

test("keep New Year's Eve titles and venue names through calendar refreshes", () => {
  const source = "City Newsletter";
  for (const [rawTitle, title] of [
    ["Nye Lasers: K-pop Demon Hunters", "NYE Lasers: K-pop Demon Hunters"],
    ["Grandball Nye 2027", "Grandball NYE 2027"],
    ["All White Nye 2027", "All White NYE 2027"],
  ]) {
    assert.equal(polishReviewedEventCopy({ source, title: rawTitle }).title, title);
    assert.equal(polishReviewedEventCopy({ source: "Ticketmaster", title: rawTitle }).title, rawTitle);
    assert.equal(eventSlugBase({ title: rawTitle, date: "2026-12-31" }), eventSlugBase({ title, date: "2026-12-31" }));
  }

  const grandball = {
    source,
    title: "Grandball Nye 2027",
    venue: "The GlassHouse",
    description: "A New Year's Eve event at The Glass House.",
    blurb: "Ring in 2027 with a late-night celebration as the old year winds down.",
  };
  const reviewed = {
    ...grandball,
    title: "Grandball NYE 2027",
    description: "",
    blurb: "Welcome 2027 with a late-night party at The GlassHouse.",
  };
  assert.deepEqual(polishReviewedEventCopy(grandball), reviewed);
  assert.deepEqual(polishReviewedEventCopy({ ...reviewed, blurb: grandball.blurb }), reviewed);
  const expanded = { ...reviewed, description: "A New Year's Eve event at The GlassHouse. The party includes a midnight toast." };
  assert.deepEqual(polishReviewedEventCopy(expanded), expanded);

  const otherListing = { ...grandball, title: "New Year's Eve Party", venue: "Another location", description: "A New Year's Eve event." };
  assert.deepEqual(polishReviewedEventCopy(otherListing), otherListing);
});

test("shorten the Pearl Avenue volunteer listing without rewriting earlier sessions", () => {
  const event = {
    id: "sjpl-6b05cd2545248f0033af92e5",
    source: "San Jose Public Library",
    description: "Join your community to help beautify your Pearl Avenue Branch Library! Sign up to volunteer. The library credits $20 toward your fines for each hour you volunteer. This is a perfect opportunity for anyone interested in volunteering away their library fines, gaining service hours for school or work, or just giving back to the community." + " Arrive on time to sign in at the information desk.",
  };
  assert.equal(
    polishReviewedEventCopy(event).description,
    "Sign up to help care for Pearl Avenue Library. You can earn service hours for school or work, and the library credits $20 toward your fines for each hour you volunteer." + " Arrive on time to sign in at the information desk.",
  );
  const earlier = { ...event, id: "sjpl-69fb8a1af56bd86e00adf8cd" };
  assert.deepEqual(polishReviewedEventCopy(earlier), earlier);
});

test("keep reviewed library signup copy and bingo capitalization through refresh", () => {
  const source = "San Jose Public Library";
  const taiChi = {
    source,
    title: "Tai Chi with Roy Wong - New Season Signup",
    date: "2027-01-06",
    registration: "full",
    description: "The Tai Chi with Roy Wong class at the Berryessa Library welcomes everyone who has an interest in learning Tai Chi. "
      + "The new season of classes begins on Wednesday, January 6, 2027. "
      + "Registration is required in order to attend the first session and to be guaranteed a spot for the new season. "
      + "Space is very limited. Those on the registration list will receive an email confirmation the day before the first session.",
  };
  const reviewed = {
    ...taiChi,
    description: "Roy Wong teaches tai chi at Berryessa Library. The new season of classes begins on Wednesday, January 6, 2027. "
      + "Registration is required to attend the first session and secure a spot for the season. "
      + "Space is very limited. The library will email registered participants a confirmation the day before the first session.",
  };
  assert.deepEqual(polishReviewedEventCopy(taiChi), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  assert.equal(registrationFromInstructions(reviewed.description), registrationFromInstructions(taiChi.description));

  const updated = {
    ...taiChi,
    description: "The library moved the first session to January 13. Drop-ins are welcome.",
    registration: "none",
  };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
  assert.equal(polishReviewedEventCopy({
    source,
    description: "If you are new to volunteering with the San Jose Public Library, please visit the Teens Reach: Community Service webpage for more information and be sure to create your online volunteer account.",
  }).description, "If you're new to volunteering with the San José Public Library, visit the Teens Reach community service page for details and create an online volunteer account.");
  assert.equal(polishReviewedEventCopy({
    source,
    blurb: "Play Bingo for a variety of prizes at this free game for adults 18 and older.",
  }).blurb, "Play bingo for a variety of prizes at this free game for adults 18 and older.");
});

test("clarify the archived Tehran protest records after a blurb cache hit", () => {
  const event = {
    source: "Stanford Events",
    title: "Undying Dissent in Tehran: Updated Archive of Protests in Tehran",
    blurb: "Hear findings from newly archived Tehran protests spanning 2024 into 2026, part of a continuing documentation project.",
  };
  const reviewed = {
    ...event,
    blurb: "Hear findings from newly archived records of Tehran protests spanning 2024 into 2026. The talk is part of a continuing documentation project.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const updated = { ...event, blurb: event.blurb.replace("2024 into 2026", "2025 into 2026") };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

test("clarify the curator tour and Spanish conversation listing descriptions through refresh", () => {
  const tour = {
    source: "Stanford Events",
    title: "Lunchtime Curator Talk | Solid Pictures",
    venue: "Cantor Arts Center",
    description: "Join Patrick R. Crowley, Associate Curator of European Art, on this special highlights tour of Solid Pictures. Before 3D printing, there was photosculpture.",
  };
  const spanishClub = {
    source: "San Jose Public Library",
    title: "Spanish Conversation Club for Spanish Language Learners",
    venue: "Edenvale Library",
    date: "2027-01-06",
    time: "10:30 AM",
    endTime: "11:30 AM",
    url: "https://sjpl.bibliocommons.com/events/6ac51e299dbc2b002c8caecb",
    description: "Spanish language learners are welcome to practice conversation. The club meets every Wednesday at the Edenvale Library Branch.",
    blurb: "Practice conversational Spanish with other learners at Edenvale Library's club, which meets every Wednesday.",
  };
  for (const [event, description] of [
    [tour, 'Join Patrick R. Crowley, associate curator of European art, for a tour of highlights from "Solid Pictures." Before 3D printing, there was photosculpture.'],
    [spanishClub, "Practice conversational Spanish with other learners every Wednesday at Edenvale Library."],
  ]) {
    const reviewed = { ...event, description };
    assert.deepEqual(polishReviewedEventCopy(event), reviewed);
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  }
  const updated = {
    ...spanishClub,
    description: spanishClub.description.replace("Wednesday", "Thursday"),
  };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

// https://sccl.bibliocommons.com/v2/events/6a68e77fcca66c2f00a69569
test("Los Altos baby storytime keeps the walking eligibility with a cached preview", () => {
  const event = {
    source: "Santa Clara County Library",
    venue: "Los Altos Library",
    title: "Baby Storytime & Stay and Play",
    blurb: "Babies who aren't walking yet and their caregivers can join storytime and stay to play.",
    description: "The 20-minute storytime for babies ages 0–1 includes songs, rhymes, gentle movement, baby sign language, and short books. "
      + "Afterward, babies can explore age-appropriate toys during Stay & Play.",
  };
  const reviewed = polishReviewedEventCopy(event);
  assert.ok(reviewed.description.startsWith("Babies ages 0–1 who aren't walking yet can join storytime with their caregivers."));
  assert.ok(reviewed.description.endsWith("Afterward, babies can explore age-appropriate toys during Stay & Play."));
  assert.equal(reviewed.blurb, event.blurb);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
});

const libraryDirections = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-library-instructions.json", import.meta.url)));
const december18Sessions = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-library-sessions.json", import.meta.url)));
const libraryNamesAndRooms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-library-names-and-rooms.json", import.meta.url)));
const libraryAndGardenInstructions = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-library-and-garden-instructions.json", import.meta.url)));
const sanJoseLibraryDetails = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-san-jose-library-details.json", import.meta.url)));
const librarySuppliesAndAdmission = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-library-supplies-and-admission.json", import.meta.url)));
const countyLibraryDetails = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-county-library-details.json", import.meta.url)));
const printingAndWorkshops = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-library-printing-and-workshops.json", import.meta.url)));
const publicListings = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-20-public-listings.json", import.meta.url)));
const libraryCopy = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-20-library-copy.json", import.meta.url)));
const eveningCalendar = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-24-evening-calendar.json", import.meta.url)));
const holidayEvening = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-24-holiday-evening.json", import.meta.url)));
const december25LibraryCopy = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-25-library-listings.json", import.meta.url)));
const december25EveningCopy = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-25-evening-calendar.json", import.meta.url)));
const december26Copy = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-26-library-and-concert.json", import.meta.url)));
const december26WorkshopCopy = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-26-workshops-and-reading.json", import.meta.url)));
const december27Review = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-27-full-review.json", import.meta.url)));
const december29CalendarCopy = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-29-calendar-copy.json", import.meta.url)));
const december29MiddayCalendar = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-29-midday-calendar.json", import.meta.url)));
const endOfYearLibraryCopy = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-31-book-club-and-yoga.json", import.meta.url)));
const libraryPhrases = [
  libraryDirections, december18Sessions, libraryNamesAndRooms, libraryAndGardenInstructions, sanJoseLibraryDetails,
  librarySuppliesAndAdmission, countyLibraryDetails, printingAndWorkshops, publicListings, libraryCopy,
  eveningCalendar, holidayEvening, december25LibraryCopy, december25EveningCopy, december26Copy, december26WorkshopCopy,
  december29CalendarCopy, december29MiddayCalendar, endOfYearLibraryCopy,
].flatMap(audit => audit.priorPhraseEdits).concat(december27Review.priorPhraseEdits.filter(({ field }) => field === "description"));
const copyMatchesOccurrence = (event, match) => Object.entries(match ?? {}).every(([key, value]) => event[key] === value);
// These description edits are independent of the preview and booking state.
// Keep checking every other word when a change prevents a preview match.
function withLibraryDirections(event) {
  let { description } = event;
  if (!description) return event;
  for (const { source, before, after, atStart, match } of libraryPhrases) {
    if (source !== event.source || !copyMatchesOccurrence(event, match)) continue;
    if (!atStart) description = description.replaceAll(before, after);
    else if (description.startsWith(before)) description = after + description.slice(before.length);
  }
  return { ...event, description };
}

function withReviewedPreview(event) {
  const revision = december27Review.cases.find(({ source, field, refreshed }) =>
    source === event.source && field === "blurb" && refreshed === event.blurb);
  return revision ? { ...event, blurb: revision.reviewed } : event;
}

const decemberWorkshops = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-wrapping-and-workshops.json", import.meta.url)));
const libraryAndCampus = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-library-and-campus.json", import.meta.url)));
const workshopsAndPerformances = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-workshops-and-performances.json", import.meta.url)));
const libraryPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-library-programs.json", import.meta.url)));
const december17Sessions = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-library-sessions.json", import.meta.url)));
const outingsAndPerformances = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-outings-and-performances.json", import.meta.url)));
const marketsAndPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-markets-and-programs.json", import.meta.url)));
const talksAndFamilyPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-talks-and-family-programs.json", import.meta.url)));
const classesAndShows = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-classes-and-shows.json", import.meta.url)));
const clubsConcertsAndGames = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-clubs-concerts-and-games.json", import.meta.url)));
const libraryAndOutings = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-library-and-outings.json", import.meta.url)));
const afternoonPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-afternoon-programs.json", import.meta.url)));
const listingDetails = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-listing-details.json", import.meta.url)));
const readingAndFamilyPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-reading-and-family-programs.json", import.meta.url)));
const storytimesAndShows = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-storytimes-and-shows.json", import.meta.url)));
const workshopDetails = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-library-and-workshop-details.json", import.meta.url)));
const eveningPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-evening.json", import.meta.url)));
const libraryProjects = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-library-projects.json", import.meta.url)));
// These earlier sessions have the same copy, but each has its own listing and signup details.
const earlierSessions = [
  ["LEGO Club", "2027-01-07", "6aebb7a6fb96d55bb888d366"],
  ["Knit-Alongs", "2027-01-08", "6afded7de4f7a1002c08c06f"],
  ["Knit-Alongs", "2027-01-15", "6afded7de4f7a1002c08c070"],
  ["Guided Meditation & Yoga for Wellness and Stress Relief", "2026-12-19", "6b174c2c821b6e002c10b8c0"],
  ["English Language Learner (ELL) Conversation Club - Hillview", "2026-12-19", "6ad13411fee2d21deb238d8a", "2026-12-19T19:00:00.000Z"],
].map(([title, date, id, registrationClosesBy]) => {
  const sample = workshopDetails.find(row => row.event.title === title);
  const event = { ...sample.event, date, id: sample.event.id.replace(/[a-f0-9]+$/, id), url: sample.event.url.replace(/[^/]+$/, id) };
  if (registrationClosesBy) event.registrationClosesBy = registrationClosesBy;
  return { ...sample, event };
});
const classesAndBookGroups = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-classes-and-book-groups.json", import.meta.url)))
  .flatMap(({ sessions = [], ...sample }) => [sample, ...sessions.map(session => ({ ...sample, event: { ...sample.event, ...session } }))]);
const paloAltoReadingLists = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-palo-alto-reading-lists.json", import.meta.url)));
const afternoonRefreshListings = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-afternoon-listings.json", import.meta.url)));
const eveningListings = [...workshopDetails, ...eveningPrograms, ...earlierSessions, ...libraryProjects, ...classesAndBookGroups];
const december17Listings = [...libraryAndCampus, ...workshopsAndPerformances, ...libraryPrograms, ...december17Sessions, ...outingsAndPerformances, ...marketsAndPrograms, ...talksAndFamilyPrograms, ...classesAndShows, ...clubsConcertsAndGames, ...libraryAndOutings];
const visitsAndTickets = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-19-visits-and-tickets.json", import.meta.url)));
const classesAndTalks = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-19-classes-and-talks.json", import.meta.url)));
const december19LibraryPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-19-library-programs-and-book-fair.json", import.meta.url)));
const jazzAndReading = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-22-jazz-and-reading.json", import.meta.url)));
const workshopsAndReading = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-19-workshops-and-reading.json", import.meta.url)));
const lateListings = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-late-listings.json", import.meta.url)))
  .flatMap(({ sessions = [], ...sample }) => [sample, ...sessions.map(session => ({ ...sample, event: { ...sample.event, ...session } }))]);
const nightListings = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-night-listings.json", import.meta.url)));
const eveningRefreshListings = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-evening-listings.json", import.meta.url)));
// These sessions repeat the same copy as the previous week with a separate library URL for each date.
const followingWeek = [
  ["2026-12-22", "2026-12-29", "Hillview Library", "1-on-1 Tech Help / Asistencia Tecnológica", "6ad13d3afee2d21deb238fec"],
  ["2026-12-22", "2026-12-29", "Rose Garden Library", "Las Madres Playgroup", "6920f0c7dff9d93e00d12ee9"],
  ["2026-12-22", "2026-12-29", "Bascom Library", "English Language Learner (ELL) Conversation Club", "69ea847eb6c4ac1fedce5919"],
  ["2026-12-21", "2026-12-28", "Mt. Pleasant Library", "Music and Movement", "6aa1bad556fe62004a2f2bc1"],
  ["2026-12-22", "2026-12-29", "Vineland Library", "Knit & Crochet Club", "6aca74f02b40e729fed20239"],
  ["2026-12-21", "2026-12-28", "Joyce Ellington Library", "Tech Mentor: One-on-One Computer Help", "69e68861defec6489cbf1912"],
  ["2026-12-22", "2026-12-29", "Santa Teresa Library", "ELL (English Language Learner) Conversation Club", "6a0f682dc7d3cd58005abe44"],
  ["2026-12-21", "2026-12-28", "Hillview Library", "Game Zone", "6a67cb469943bdf31ea20300"],
  ["2026-12-22", "2026-12-29", "Tully Library", "Mahjong Club", "699ca8673cc3e0c9ecbb179c"],
  ["2026-12-21", "2026-12-28", "Willow Glen Library", "Chess Club for Kids", "6931d4246f9261360009395d"],
  ["2026-12-21", "2026-12-28", "Bascom Library", "Coloring for Adults", "6a8371874cb69d003e216eb3"],
].map(([lastDate, date, venue, title, id]) => {
  const sample = [...libraryAndOutings, ...afternoonPrograms, ...listingDetails, ...readingAndFamilyPrograms, ...afternoonRefreshListings]
    .find(({ event }) => event.date === lastDate && event.venue === venue && event.title === title);
  const event = { ...sample.event, date, url: "https://sjpl.bibliocommons.com/events/" + id };
  if (event.id) event.id = "sjpl-" + id;
  return { ...sample, event };
});
for (const { event, reviewed, cached = event.blurb, sourceCopy } of [
  ...decemberWorkshops, ...december17Listings, ...afternoonPrograms, ...listingDetails,
  ...readingAndFamilyPrograms, ...storytimesAndShows, ...eveningListings, ...paloAltoReadingLists,
  ...afternoonRefreshListings, ...followingWeek, ...eveningRefreshListings, ...nightListings,
  ...lateListings, ...classesAndTalks, ...visitsAndTickets, ...workshopsAndReading, ...december19LibraryPrograms, ...jazzAndReading,
]) {
  test("preserve attendance and visible details after refresh for " + event.title + (event.time ? " at " + event.time : ""), () => {
    const expected = withReviewedPreview(withLibraryDirections({ ...event, ...reviewed }));
    // Some dated listings supply their copy directly in the verified source pass.
    const publish = input => polishReviewedEventCopy(sourceCopy ? applyVerifiedEventFacts(input) : input);
    const result = publish(Object.freeze(event));
    assert.deepEqual(result, expected);
    assert.deepEqual(polishReviewedEventCopy(result), expected);
    for (const input of [event, result]) {
      const refreshed = { ...input, description: polishDescription(input.description) };
      if (cached !== undefined) refreshed.blurb = cached;
      assert.deepEqual(publish(refreshed), expected);
    }
    assert.equal(eventSlugBase(result), eventSlugBase({ ...event, title: expected.title }));
    assert.equal(eventCopyFactConflict(result.blurb, result), null);
    assert.equal(walkUpSupportedByEventText(result), walkUpSupportedByEventText(event));
    assert.equal(registrationFromInstructions(result.description), registrationFromInstructions(event.description));
    // The detail page hides the description when its opening matches the preview.
    if (result.blurb?.startsWith(result.description.slice(0, 40))) {
      assert.ok(result.blurb.startsWith(result.description.replace(/\.$/, "")));
    }
  });
}

test("new durations, participation rules and books take precedence in reviewed library copy", () => {
  const yoga = workshopsAndReading.find(({ event }) => event.title === "Silicon Valley Reads: Community Yoga & Meditation");
  const changedSession = text => text.replace(/75[- ](?:to )?90/, "60–75").replace("35 min", "30 min").replace("25 min", "20 min");
  const event = { ...yoga.event, description: changedSession(yoga.event.description) };
  const updated = polishReviewedEventCopy(event);
  const reviewed = withLibraryDirections({ ...yoga.event, ...yoga.reviewed });
  assert.equal(updated.description, changedSession(reviewed.description).replace("60–75", "60 to 75"));
  const allParticipants = { ...event, description: event.description.replace("all new participants", "all participants") };
  assert.equal(polishReviewedEventCopy(allParticipants).description,
    updated.description.replace(
      "New participants must sign an SJPL exercise waiver. The library provides it on site.",
      "Everyone must sign San José Public Library's exercise waiver. The library provides the form on site.",
    ));

  const dance = workshopsAndReading.find(({ event }) => event.title === "Bollywood Dance");
  const signupRequired = { ...dance.event, registration: "required" };
  assert.deepEqual(polishReviewedEventCopy(signupRequired), signupRequired);

  const slime = workshopsAndReading.find(({ event }) => event.title === "Science of Slime");
  const adults = { ...slime.event, description: slime.event.description.replace("For ages 5+ and a caregiver.", "This program is for adults.") };
  assert.deepEqual(polishReviewedEventCopy(adults), adults);

  const meeting = workshopsAndReading.find(({ event }) => event.title === "Pageturners: Etna by Paul Yoon");
  const newBook = { ...meeting.event, description: meeting.event.description.replace("This month's title: Etna", "This month's title: Another Book") };
  assert.deepEqual(polishReviewedEventCopy(newBook), newBook);

  const craft = workshopsAndReading.find(({ event }) => event.title === "Wacky Wednesdays: Penguin craft");
  const moved = text => text.replace("December 30", "January 6");
  const movedCraft = { ...craft.event, date: "2027-01-06", description: moved(craft.event.description) };
  assert.deepEqual(polishReviewedEventCopy(movedCraft),
    { ...movedCraft, ...craft.reviewed, description: moved(craft.reviewed.description) });
});

test("changed hours, signup instructions and refund terms take precedence over earlier copy", () => {
  for (const { event, reviewed } of visitsAndTickets) {
    const current = { ...event, ...reviewed };
    assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(current)), current);
    const description = "The organizer has updated the program.";
    const changed = { ...event, description };
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
    assert.deepEqual(polishReviewedEventCopy({ ...event, source: "Another organizer" }), { ...event, source: "Another organizer" });
    if (event.source === "Ticketmaster") {
      const newTerms = { ...event, description: "Contact the box office for refund options." };
      assert.deepEqual(polishReviewedEventCopy(newTerms), newTerms);
      assert.equal(current.description, event.blurb);
      assert.equal(current.blurb, current.description);
      assert.equal(current.blurb.match(/full refund/gi)?.length, 1);
    }
  }
  const { event } = visitsAndTickets.find(row => row.event.venue === "Willow Glen Library");
  const revised = { ...event, attendanceNote: "The library cannot take drop-ins." };
  assert.deepEqual(polishReviewedEventCopy(revised), revised);
});

test("repeated workshop details stay visible when the library or museum changes its instructions", () => {
  const { event, reviewed } = eveningRefreshListings.find(row => row.event.url.endsWith("/bookmaking"));
  const retained = {
    ...event, blurb: reviewed.blurb,
    description: "The workshop is open to people of all abilities. Ages 10+. Participants under 15 must come with a ticketed adult. $75 general, $65 members.",
  };
  assert.deepEqual(polishReviewedEventCopy(retained), { ...event, ...reviewed });
  const changed = { ...retained, attendanceNote: "Advance registration required." };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);
  const club = clubsConcertsAndGames.find(row => row.event.title === "Teen Rubik's Cube Club");
  const previous = { ...club.event, ...club.reviewed, blurb: "Cubers ages 12 and up can meet other players and learn new solving techniques." };
  assert.deepEqual(polishReviewedEventCopy(previous), { ...club.event, ...club.reviewed });
  const newAges = { ...previous, description: previous.description.replace("12 and up", "14 and up") };
  assert.deepEqual(polishReviewedEventCopy(newAges), newAges);
});

test("the December talks and classes keep revised details and attendance instructions", () => {
  for (const { event } of classesAndTalks) {
    const description = "The program has changed. Registration now closes at noon.";
    const updated = polishReviewedEventCopy({ ...event, description });
    assert.equal(updated.description, description);
    assert.equal(updated.blurb, event.blurb);
    if (event.attendanceNote) {
      const changedRoom = { ...event, attendanceNote: "Meet at the front desk." };
      assert.deepEqual(polishReviewedEventCopy(changedRoom), changedRoom);
    }
  }
});

test("late listings keep revised sessions, signup rules and program copy", () => {
  for (const { event } of lateListings) {
    for (const change of [
      { date: "2027-02-26" }, { time: "7:15 AM" }, { venue: "New room" },
      { registration: "full" }, { blurb: "The organizers changed the program." },
      { description: "The organizers changed the program." },
    ]) {
      const updated = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated), event.title);
    }
  }
});

test("revised library and garden directions survive shorter introductions", () => {
  for (const [title, from, to] of [
    ["Teen Dungeons and Dragons Social Club", "at least 7 days", "at least 10 days"],
    ["Volunteer in the Heritage Rose Garden!", "Park at 438 Coleman Ave.", "Use the north entrance."],
    ["Volunteer in the Historic Orchard with UC Master Gardeners!", "volunteer@grpg.org", "garden@example.org"],
  ]) {
    const { event, reviewed } = lateListings.find(row => row.event.title === title);
    const update = copy => ({ ...copy, description: copy.description.replace(from, to) });
    assert.ok(event.description.includes(from) && reviewed.description.includes(from));
    assert.deepEqual(polishReviewedEventCopy(update(event)), update({ ...event, ...reviewed }));
  }
});

test("updated workshop speakers and access instructions survive a copy refresh", () => {
  const { event, reviewed } = nightListings.find(row => row.event.title.startsWith("Growing Asian Vegetables"));
  const newDeadline = text => text.replace("at least 7 days", "at least 10 days");
  assert.deepEqual(polishReviewedEventCopy({ ...event, description: newDeadline(event.description) }),
    { ...event, ...reviewed, description: newDeadline(reviewed.description) });
  const changedSpeaker = { ...event, description: event.description.replace("Emily Maslyn", "Lee") };
  assert.deepEqual(polishReviewedEventCopy(changedSpeaker),
    { ...changedSpeaker, description: changedSpeaker.description.replace("Uc Master Gardener", "UC Master Gardener") });
});

test("holiday and campus edits leave changed schedules, program details and registration intact", () => {
  const { event, reviewed } = nightListings.find(row => row.event.title === "Snowfall on the Circle");
  const later = { ...event, date: "2027-01-03" };
  assert.deepEqual(polishReviewedEventCopy(later), { ...later, ...reviewed });
  for (const change of [{ endDate: "2027-01-04" }, { time: "5:30 PM" }, { ongoing: false },
    { description: event.description.replace("30 minutes", "45 minutes") }]) {
    const update = { ...event, ...change };
    assert.deepEqual(polishReviewedEventCopy(update), update);
  }
  for (const { event } of nightListings.filter(row => ["City Newsletter", "Santa Clara University"].includes(row.event.source))) {
    for (const change of [{ registration: "full" }, { description: "The program has changed." }, { blurb: "A new lineup was announced." }]) {
      const update = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(update), update);
    }
  }
});

test("retained author and bookmaking previews keep the speaker's spelling and avoid a disputed count", () => {
  const talk = eveningRefreshListings.find(row => row.event.venue === "Rinconada Library" && row.event.title.includes("Archambault"));
  const oldTalk = { ...talk.event, description: talk.reviewed.description.replace("Danièle", "Daniele") };
  assert.deepEqual(polishReviewedEventCopy({ ...oldTalk, blurb: oldTalk.description }), { ...talk.event, ...talk.reviewed });
  const workshop = eveningRefreshListings.find(row => row.event.url.endsWith("/bookmaking"));
  const published = { ...workshop.event, ...workshop.reviewed };
  const oldWorkshop = { ...published, blurb: "Fold, glue, and sew three book structures with exhibiting artist Maia Scott." };
  assert.deepEqual(polishReviewedEventCopy(oldWorkshop), published);
  for (const event of [oldTalk, oldWorkshop]) {
    const changed = { ...event, date: "2027-04-01" };
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
});

test("the Milpitas holiday crafts newsletter fallback respects later source updates", () => {
  const { event, reviewed } = eveningRefreshListings.find(row => row.event.id === "inbound-7aff79bdc4420937");
  assert.deepEqual(applyVerifiedEventFacts({ ...event, ...reviewed }), { ...event, ...reviewed });
  for (const change of [{ id: "different" }, { date: "2026-12-25" }, { endTime: "5:00 PM" },
    { registration: "none" }, { description: "Drop in any time." }, { url: reviewed.url }]) {
    const updated = { ...event, ...change };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
});

test("December 29 cooking edits leave both sets of signup instructions together at publication", () => {
  const { event, reviewed } = eveningRefreshListings.find(row => row.event.title === "Family Cooking: Banana Bread");
  const arrival = "Please arrive early, before the event starts. FIRST-COME, FIRST-SERVED BASIS. LIMITED TO 12 PARTICIPANTS.";
  const fresh = { ...event, attendanceNote: arrival, description: event.description.replace(event.attendanceNote, arrival) };
  const published = registrationAtPublication(polishReviewedEventCopy(fresh), Date.parse("2026-12-19T01:48:18Z"));
  assert.deepEqual(published, { ...event, ...reviewed });
  assert.equal(published.description.split(event.attendanceNote).length, 2);
  assert.equal(walkUpSupportedByEventText(published), false);
  const update = { ...fresh, description: fresh.description.replace("12 PARTICIPANTS", "8 PARTICIPANTS") };
  assert.ok(polishReviewedEventCopy(update).description.includes("8 PARTICIPANTS"));
});

test("December workshop edits preserve revised translations, prices and attendance requirements", () => {
  const { event, reviewed } = eveningRefreshListings.find(row => row.event.title.includes("Sensory Bottles"));
  const updated = "Para niños y niñas de 6 a 10 años.";
  const translate = text => text.replace("Para niños y niñas de 5 a 12 años.", updated);
  const result = polishReviewedEventCopy({ ...event, description: translate(event.description) });
  assert.equal(result.description, translate(reviewed.description));
  assert.ok(result.description.includes(updated));
  assert.deepEqual(polishReviewedEventCopy({ ...event, date: "2027-01-05" }), { ...event, date: "2027-01-05" });

  for (const { event } of eveningRefreshListings.filter(row => row.event.venue === "New Museum Los Gatos (NUMU)")) {
    for (const change of [
      { registration: "full" }, { attendanceNote: "Updated registration details." },
      { description: event.description.replace(/\$\d+ general/, "$125 general") },
    ]) {
      const current = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(current), current);
    }
  }
});

test("a new date or changed booking terms leave the publisher's current weekly library copy in place", () => {
  for (const { event } of followingWeek) {
    for (const change of [{ date: "2027-01-04" }, { registration: "required" }, { description: "New term begins today." }]) {
      const current = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(current), withLibraryDirections(current), event.title);
    }
  }
});

test("Mitchell Park keeps instructions for missing the first class when the series fills", () => {
  const { event, reviewed } = marketsAndPrograms.find(row => row.event.title === "Learn English: Beyond the Basics");
  const full = { ...event, registration: "full" };
  const expected = { ...full, ...reviewed, description: reviewed.description.replace(
    "Register once for the full series and double-check your email address.",
    "One registration covers the full series. If you're enrolled, double-check your email address.",
  ) };
  const cached = "Practice English grammar, pronunciation, and idioms in an in-person 8-week class at Mitchell Park Library on Friday afternoons.";
  for (const input of [full, expected, { ...full, blurb: cached }, { ...expected, blurb: cached }]) {
    assert.deepEqual(polishReviewedEventCopy(input), expected);
  }
  const changed = { ...full, description: full.description.replace("3rd week", "2nd week") };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, ...reviewed });
});

test("King Library's verified signup closure replaces the warning but keeps the walk-in rule once", () => {
  const { event, reviewed, cached } = libraryPrograms.find(row => row.event.title.endsWith("Winter Holidays Vision Board"));
  const id = "sjpl-6ac40913de300e0045186d96";
  const cutoff = Date.parse(event.registrationClosesBy);
  const warning = "Check the library's event page to see whether you can still register or join the waitlist.";
  const note = warning + " " + event.attendanceNote;
  const expected = { ...event, id, ...reviewed, attendanceStatus: "needs-confirmation", attendanceNote: note,
    description: reviewed.description.replace(event.attendanceNote, note) };
  const closed = { ...event, id, ...reviewed, registration: "closed",
    attendanceNote: "Advance registration closed at noon on December 18. " + event.attendanceNote,
    description: reviewed.description.replace("Registration is recommended. ", "")
      .replace("Registration closes at 12 PM the day before class.", "Advance registration closed at noon on December 18.") };
  for (const attendanceNote of [warning, note]) {
    const current = { ...event, id, attendanceStatus: "needs-confirmation", attendanceNote, blurb: cached };
    const polished = polishReviewedEventCopy(current);
    assert.deepEqual(registrationAtPublication(polished, cutoff - 1), expected);
    assert.deepEqual(registrationAtPublication(polished, cutoff), closed);
  }
  for (const retained of [expected, closed, { ...event, id, ...reviewed }]) {
    assert.deepEqual(registrationAtPublication(polishReviewedEventCopy(retained), cutoff + 1), closed);
  }
  for (const changes of [
    { id: "another" }, { date: "2026-12-26" }, { time: "3:30 PM" }, { registration: "full" },
    { registrationClosesBy: "2026-12-18T19:00:00.000Z" }, { attendanceNote: "Call for help. " + note },
    { description: expected.description + " Registration has reopened." },
    { description: expected.description.replace("before 3 PM", "before 2 PM"),
      attendanceNote: note.replace("before 3 PM", "before 2 PM") },
  ]) {
    const revised = { ...expected, ...changes };
    assert.deepEqual(registrationAtPublication(revised, cutoff + 1), revised);
  }
  const changed = { ...expected, blurb: cached, description: event.description.replace("before 3 PM", "before 2 PM") };
  assert.deepEqual(polishReviewedEventCopy(changed),
    { ...changed, ...reviewed, description: reviewed.description.replace("before 3 PM", "before 2 PM") });
});

test("King Library's Spanish and Vietnamese signup notices follow the published cutoff and keep walk-ins", () => {
  const { event, reviewed } = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-king-library-signup.json", import.meta.url)));
  const expected = { ...event, ...reviewed };
  const cutoff = Date.parse(event.registrationClosesBy);
  const walkIn = "If space remains, students in grades 3–6 can walk in on Saturday and sign in before 3 PM.";
  const open = { ...event, registration: "required", attendanceNote: walkIn,
    description: event.description.replace("This series is taught in English only. " + event.attendanceNote,
      "Registration is recommended. This series is taught in English only. Registration closes at 12 PM the day before class. " + walkIn) };
  const publish = now => polishReviewedEventCopy(registrationAtPublication(open, now));
  assert.deepEqual(publish(cutoff - 1), open);
  assert.deepEqual(publish(cutoff), expected);
  // The refresh polishes copy before the final signup pass, even after a
  // failed waitlist lookup. Both languages must follow the new deadline.
  for (const registration of ["required", "closed"]) {
    const fresh = polishReviewedEventCopy({ ...open, registration });
    const result = registrationAtPublication(fresh, cutoff);
    assert.deepEqual(result, expected);
    assert.deepEqual(registrationAtPublication(result, cutoff + 1), expected);
  }
  for (const input of [event, expected, { ...event, description: event.description.normalize("NFC") }]) {
    assert.deepEqual(polishReviewedEventCopy({ ...input, description: polishDescription(input.description) }), expected);
  }
  for (const change of [
    { registration: "required" }, { attendanceNote: "Contact the library." },
    { registrationClosesBy: "2026-12-18T21:00:00.000Z" }, { date: "2026-12-26" },
    { description: event.description.replace("12 p.m.", "1 p.m.").replace("12 giờ trưa", "1 giờ chiều") },
  ]) {
    const updated = { ...event, ...change };
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("afternoon listings preserve new instructions, translated copy and accessibility contacts", () => {
  for (const { event, reviewed } of afternoonRefreshListings) {
    assert.equal(classifyAudienceAge({ ...event, ...reviewed }), classifyAudienceAge(event), event.title);
    const suffix = event.description.match(/ (?:¡|To request accommodations ).+$/)?.[0];
    if (!suffix) continue;
    const body = reviewed.description ?? event.description;
    assert.ok(body.endsWith(suffix), event.title);
    const revised = text => text.replace(suffix, " Consulte el nuevo horario en la biblioteca.");
    assert.deepEqual(polishReviewedEventCopy({ ...event, description: revised(event.description) }),
      withLibraryDirections({ ...event, ...reviewed, description: revised(body) }));
  }
  for (const [title, before, after] of [
    ["Coloring for Adults", "6:30 p.m.", "4:30 p.m."],
    ["Wii Gaming for Tweens and Teens", "4 players", "2 players"],
    ["Join the Mayor", "1:00 p.m.", "2:00 p.m."],
    ["Downtown Palo Alto Farmers' Market with Santa", "Highway to Pluto", "a new band"],
  ]) {
    const { event } = afternoonRefreshListings.find(row => row.event.title === title);
    const updated = { ...event, description: event.description.replace(before, after) };
    assert.notEqual(updated.description, event.description);
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("library directions preserve other publishers, new links and the documentary quotation", () => {
  for (const { source, before, after, match } of libraryPhrases) {
    const link = before.endsWith(" ") ? "https://example.org/updated" : "";
    const event = { ...match, source, description: before + link };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: after + link });
    const other = { ...event, source: "Another library" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
    if (match) {
      const outsideScope = { source, description: before + link };
      assert.deepEqual(polishReviewedEventCopy(outsideScope), outsideScope);
    }
  }
  const { event, reviewed } = libraryAndOutings.find(row => row.event.title.includes("Zora Neale Hurston"));
  const quote = event.description.match(/From the producer: ".+?"/)[0];
  assert.ok(reviewed.description.includes(quote));
  const updated = { ...event, description: event.description.replace("Thursday", "Friday") };
  assert.ok(polishReviewedEventCopy(updated).description.endsWith('the Friday following the screening to discuss her short story "Sweat."'));
});

test("library supplies and admission edits preserve changed requirements, limits and sponsors", () => {
  for (const [original, update] of [
    ["yoga blocks (optional)", "two yoga blocks (required)"],
    ["One poster per teen per day.", "Two posters per teen per week."],
    ["No registration required.", "Registration required."],
    ["the Friends of the Los Altos Library", "the local arts council"],
  ]) {
    const { source, before } = librarySuppliesAndAdmission.priorPhraseEdits.find(edit => edit.before.includes(original));
    const changed = { source, description: before.replace(original, update) };
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
});

test("tech tutoring keeps new hours and only groups sessions that still share a room", () => {
  const { source, refreshed, reviewed } = sanJoseLibraryDetails.cases.find(row => row.events[0].venue === "Willow Glen Library");
  const reschedule = text => text.replace("4:00 PM", "3:15 PM").replace("11 AM", "9:30 AM").replace("10 AM", "11:15 AM");
  const input = { source, description: reschedule(refreshed) };
  assert.deepEqual(polishReviewedEventCopy(input), { ...input, description: reschedule(reviewed) });
  for (const change of [
    ["10 AM in the Group Study Room", "10 AM in the Community Room"],
    ["English or Mandarin Chinese", "English or Spanish"],
  ]) {
    const updated = { source, description: refreshed.replace(...change) };
    assert.notEqual(updated.description, refreshed);
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("workshop instructions preserve new ages, supplies, deadlines and registration terms", () => {
  const find = title => libraryAndGardenInstructions.cases.find(row => row.events[0].title === title);
  const slime = find("Sunday STEAM");
  const revise = text => text.replace("4 and up", "5 and up").replace("8 and up", "9 and up").replace("30–40", "20–25");
  const input = { source: slime.source, description: revise(slime.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(input), { ...input, description: revise(slime.reviewed) });
  const signup = { ...input, description: input.description.replace("No registration required.", "Register by Saturday.") };
  assert.deepEqual(polishReviewedEventCopy(signup), signup);

  const movie = find("Everyone Can Create: Beginning Stop-Motion Animation");
  const change = text => text.replace("December 20", "December 21").replace("Free. Registration required.", "Sign up by Friday.");
  const updated = { source: movie.source, description: change(movie.refreshed) };
  const last = libraryAndGardenInstructions.priorPhraseEdits.find(edit => edit.before.startsWith("Children will complete"));
  assert.deepEqual(polishReviewedEventCopy(updated), {
    ...updated, description: change(movie.reviewed.replace(last.after, last.before)),
  });
});

test("Knit-Alongs listings keep revised hours and room exceptions on refresh", () => {
  const row = libraryNamesAndRooms.cases.find(sample => sample.events[0].title === "Knit-Alongs");
  const move = text => text.replace("2:30 PM", "1:15 PM").replace("4:00 PM", "3:45 PM")
    .replace("201A", "301C").replace("201B", "302D");
  const event = { ...row.events[0], source: row.source, description: move(row.refreshed) };
  const expected = { ...event, description: move(row.reviewed) };
  assert.deepEqual(polishReviewedEventCopy(event), expected);
  assert.deepEqual(polishReviewedEventCopy(expected), expected);
  const updated = { ...event, description: event.description.replace("first Friday", "second Saturday") };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

test("library sessions keep revised class lengths and new app instructions", () => {
  for (const { source, refreshed, reviewed, events: [occurrence] } of december18Sessions.cases) {
    const revise = text => text.replace("35 minutes", "40 minutes").replace("25 minutes", "20 minutes")
      .replace("5 minutes to change", "7 minutes to change").replace("the new PACL app", "the updated library app");
    const event = { ...occurrence, source, description: revise(refreshed) };
    assert.notEqual(event.description, refreshed);
    const expected = source === "Palo Alto City Library" ? event.description : revise(reviewed);
    assert.deepEqual(polishReviewedEventCopy(event), withLibraryDirections({ ...event, description: expected }));
  }
});

test("Cambrian's yoga schedule keeps the reviewed activities and waiver through publication", () => {
  const { event, reviewed } = classesAndBookGroups.find(row => row.event.title === "Community Yoga and Heartfulness Meditation");
  const raw = november10AfternoonFixture.cases.find(row => row.refreshed.includes("The program structure is 75 minutes"));
  const publish = input => registrationAtPublication(polishReviewedEventCopy(input), 0);
  const expected = { ...event, ...reviewed };
  const fresh = { ...event, description: polishDescription(raw.refreshed) };
  assert.deepEqual(publish(fresh), expected);
  assert.deepEqual(publish(expected), expected);

  const retained = { ...expected, description: reviewed.description.replace("The program is designed", "The program lasts 75 minutes and is designed") };
  assert.deepEqual(publish(retained), expected);
  for (const change of [
    { venue: "Another Library" },
    { description: retained.description.replace("75 minutes", "70 minutes") },
    { description: retained.description.replace("25 minutes", "30 minutes") },
  ]) {
    const updated = { ...retained, ...change };
    assert.deepEqual(publish(updated), updated);
  }
});

test("the Palo Alto book sale lists a shared closing time only when all three rooms agree", () => {
  const { event, reviewed } = libraryAndOutings.find(row => row.event.title === "FOPAL Book Sale");
  const hours = text => text.replace("9:30 AM", "9:45 AM").replaceAll("4 PM", "4:30 PM").replace("1 PM to", "2 PM to") + " Bring a bag.";
  const expected = { ...event, ...reviewed, description: hours(reviewed.description) };
  const retained = {
    ...event, ...reviewed,
    description: reviewed.description.split("On Saturday,")[0] + event.description.slice(event.description.indexOf("Please visit")),
  };
  for (const input of [event, retained]) {
    assert.deepEqual(polishReviewedEventCopy({ ...input, description: hours(input.description) }), expected);
  }
  const staggered = event.description.replace("10 AM to 4 PM", "10 AM to 3 PM");
  const result = polishReviewedEventCopy({ ...event, description: staggered });
  assert.ok(result.description.endsWith(staggered.slice(staggered.indexOf("On Saturday,"))));
  assert.deepEqual(polishReviewedEventCopy(result), result);
});

test("TeenHQ copy follows the current signup time, print limits and paper instructions", () => {
  const { event, reviewed } = workshopDetails.find(row => row.event.title === "TeenHQ MakerSpace Studio");
  const revise = text => text.replace("3:45", "3:30").replaceAll("6.5 hours", "4.5 hours").replace('1.25"', '1.5"');
  const changed = { ...event, description: revise(event.description) };
  const expected = withLibraryDirections({ ...event, ...reviewed, description: revise(reviewed.description) });
  assert.deepEqual(polishReviewedEventCopy(changed), expected);
  const paper = libraryDirections.priorPhraseEdits.find(edit => edit.before.startsWith("Button Press:"));
  const replacement = "Button Press: Ask staff for the new paper requirements.";
  const input = { ...changed, description: changed.description.replace(paper.before, replacement) };
  assert.deepEqual(polishReviewedEventCopy(input), { ...expected, description: expected.description.replace(paper.after, replacement) });
});

test("December 18 refresh keeps the latest booking details when workshops fill or close", () => {
  for (const [samples, title, update, preview] of [
    [marketsAndPrograms, "DIY Snow Globes (Winter Wonderlab)", { registration: "full", date: "2026-12-22" }],
    [marketsAndPrograms, "Bear Creek Redwoods Preserve - Trail Maintenance: Lower Pete Siemens Trail & Cookie Exchange", { registration: "closed" }],
    [classesAndShows, "3D Printing One-on-One Appointment", { registration: "closed" }],
    [libraryAndOutings, "Mindful Movement: Yoga for Kids", { registration: "closed" }],
    [libraryProjects, "Robotics Workshop: Presented by Power Beans Foundation", { registration: "closed" }, "Teams will build VEX V5RC robots and program them with VEXcode."],
  ]) {
    const { event, cached, reviewed } = samples.find(row => row.event.title === title);
    const current = { ...event, ...update };
    if (event.venue === "West Valley Library") delete current.attendanceNote;
    if (event.venue === "Bear Creek Redwoods Preserve") {
      current.attendanceNote = current.attendanceNote.replace(" The registration deadline is Dec 18, 2026. Check the project page for waitlist options.", "");
    }
    const expected = withLibraryDirections({ ...current, ...reviewed, blurb: preview ?? reviewed.blurb });
    assert.deepEqual(polishReviewedEventCopy(current), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
    assert.deepEqual(polishReviewedEventCopy({ ...expected, blurb: cached ?? event.blurb }), expected);
    assert.equal(registrationFromInstructions(expected.description), registrationFromInstructions(event.description));
    assert.equal(walkUpSupportedByEventText(expected), walkUpSupportedByEventText(event));
    for (const change of [
      { description: "Updated program details." }, { blurb: "New preview." }, { attendanceStatus: "needs-confirmation" },
    ]) {
      const updated = { ...current, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated));
    }
  }
});

test("the robot maze retains its one-hour signup cutoff after the December 18 copy edit", () => {
  const { event } = talksAndFamilyPrograms.find(row => row.event.title === "Everyone Can Code: Sphero Robot Maze");
  const { registrationClosesBy, attendanceNote, ...feed } = event;
  const copy = polishReviewedEventCopy(feed);
  assert.match(copy.description, /Registration is required\.$/);
  const deadline = Date.parse(registrationClosesBy);
  const open = { ...copy, registrationClosesBy, attendanceNote };
  const closed = { ...open, registration: "closed", attendanceNote: "Registration closed at 2 PM on December 19." };
  for (const row of [copy, open]) {
    assert.deepEqual(registrationAtPublication(row, deadline - 1), open);
    assert.deepEqual(registrationAtPublication(row, deadline), closed);
  }
  assert.deepEqual(registrationAtPublication(closed, deadline + 1), closed);
});

test("Alviso retains the signed waiver when copy editing moves it entirely into the signup note", () => {
  const { event, cached } = libraryProjects.find(row => row.event.title.startsWith("Robotics Workshop:"));
  const cutoff = Date.parse(event.registrationClosesBy);
  const copy = polishReviewedEventCopy({ ...event, registration: "closed" });
  assert.doesNotMatch(copy.description, /Participants need a signed waiver/);
  const closed = { ...copy, attendanceNote: "Registration closed at midnight between December 17 and 18. Participants need a signed waiver before taking part." };
  for (const row of [copy, { ...copy, registration: "required" }, closed]) {
    assert.deepEqual(registrationAtPublication(row, cutoff), closed);
  }
  assert.deepEqual(polishReviewedEventCopy({ ...closed, blurb: cached }), closed);
  const stale = { ...copy, blurb: cached, registration: "required", registrationClosesBy: "2026-12-19T01:00:00.000Z",
    attendanceStatus: "needs-confirmation",
    attendanceNote: "Check the library's event page to see whether you can still register or join the waitlist. Participants need a signed waiver before taking part." };
  const later = Date.parse(stale.registrationClosesBy);
  assert.deepEqual(registrationAtPublication(stale, later), closed);
  assert.deepEqual(registrationAtPublication(stale, later - 1), stale);
  for (const change of [{ attendanceNote: "Ask the library about new seats." }, { registrationClosesBy: event.registrationClosesBy }]) {
    const updated = { ...stale, ...change };
    assert.deepEqual(registrationAtPublication(updated, later), updated);
  }
  for (const change of [
    { attendanceNote: copy.attendanceNote + " Ask about the waitlist." },
    { registrationClosesBy: "2026-12-18T20:00:00.000Z" },
    { description: copy.description + " Registration has reopened." },
  ]) {
    const changed = { ...copy, ...change };
    assert.deepEqual(registrationAtPublication(changed, cutoff), changed);
  }
});

test("Snowfall on the Circle keeps its nightly schedule only within the reviewed run", () => {
  const { event, reviewed } = listingDetails.find(row => row.event.title === "Snowfall on the Circle");
  for (const date of [event.startDate, "2026-12-18", event.endDate]) {
    const current = { ...event, date, occurrenceEvidence: { ...event.occurrenceEvidence, date } };
    assert.deepEqual(polishReviewedEventCopy(current), { ...current, ...reviewed });
  }
  for (const change of [
    { ongoing: false }, { date: "2026-11-26" }, { date: "2027-01-04" }, { time: "7:00 PM" },
    { startDate: "2026-12-01" }, { endDate: "2027-01-04" }, { description: event.description.replace("30 minutes", "45 minutes") },
  ]) {
    const updated = { ...event, ...change };
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("San José State previews avoid repeating the audience or exhibition themes", () => {
  const founders = "Meet early-stage founders and others interested in startups.";
  for (const [listing, reviewed] of [
    [{
      title: "SpartUp Incubator Founder Fiesta", venue: "BBT 032", date: "2027-02-11", time: "4:00 PM",
      blurb: "Meet fellow early-stage startup founders and others curious about the startup world at the SpartUp Incubator Founder Fiesta.",
      description: "Are you an early-stage startup founder or just interested in the startup world?",
    }, { blurb: founders, description: founders }],
    [{
      title: "Renewal", venue: "King Library, Jennifer & Philip DiNapoli Gallery, 2nd Floor",
      blurb: "See Halabi's personal artworks on Holocaust remembrance, loss, and resilience in the DiNapoli Gallery on the second floor of King Library.",
      description: "Through powerful and deeply personal works of art, Halabi explores Holocaust remembrance, the tragedy of October 7, loss, resilience, and the enduring bonds of our shared humanity.",
    }, { blurb: "See Halabi's exhibition in King Library's second-floor DiNapoli Gallery." }],
  ]) {
    const event = { source: "SJSU Events", ...listing };
    const expected = { ...event, ...reviewed };
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy({ ...expected, blurb: event.blurb }), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
    const revised = { ...event, description: "New program details." };
    assert.equal(polishReviewedEventCopy(revised).description, revised.description);
  }
});

test("Palo Alto's reading list preserves the book formats on refresh and in retained copy", () => {
  const { event } = paloAltoReadingLists.find(row => row.event.venue === "Mitchell Park Library");
  const stewart = "It's Not What You Thought It Would Be";
  const wickey = "More Weight: A Salem Story";
  for (const [book, author, original, retained, corrected] of [
    [stewart, "Lizzy Stewart",
      "(2021, 168 pages). Fiction. Coming-of-age story of young women. Stewart grew up in Plymouth.",
      "(2021, 168 pages). This novel follows young women as they come of age. Stewart grew up in Plymouth.",
      "(2021, 168 pages). These short stories follow young women as they come of age. Stewart grew up in Plymouth."],
    [wickey, "Ben Wickey",
      "(2025, 532 pages). Historical nonfiction. The book explores the infamous Salem witch trials and the long shadows they cast more than 300 years later. USA.",
      "(2025, 532 pages, historical nonfiction, USA). The book explores the Salem witch trials and their impact more than 300 years later.",
      "(2025, 532 pages, historical graphic novel, USA). The book explores the Salem witch trials and their impact more than 300 years later."],
  ]) {
    for (const [title, text] of [[book, original], ['"' + book + '"', retained]]) {
      const prefix = title + " by " + author + " ";
      const input = { ...event, description: prefix + text };
      const expected = { ...input, description: prefix + corrected };
      assert.deepEqual(polishReviewedEventCopy(input), expected);
      assert.deepEqual(polishReviewedEventCopy(expected), expected);
      for (const token of [book, author]) {
        const changed = { ...input, description: input.description.replace(token, "New selection") };
        assert.deepEqual(polishReviewedEventCopy(changed), changed);
      }
    }
  }
});

test("Palo Alto's monthly selections follow the current reading list and room", () => {
  const january = libraryAndOutings.find(row => row.event.title === "Graphic Novel Book Club");
  const february = paloAltoReadingLists.find(row => row.event.date === "2027-02-11" && row.event.title === january.event.title);
  // A shared season description and cached preview must still yield different books.
  const shared = { ...january.event, date: february.event.date, url: february.event.url };
  assert.deepEqual(polishReviewedEventCopy(shared), withLibraryDirections({ ...shared, ...february.reviewed }));
  const newBook = { ...february.event, description: february.event.description.replace("Illegal: A Graphic Novel", "New selection") };
  assert.deepEqual(polishReviewedEventCopy(newBook), withLibraryDirections(newBook));
  const rescheduled = { ...february.event, date: "2027-02-18" };
  assert.deepEqual(polishReviewedEventCopy(rescheduled), withLibraryDirections(rescheduled));
  for (const { event } of paloAltoReadingLists) {
    const updates = event.venue === "Mitchell Park Library"
      ? [["Midtown Room", "Community Room"], [event.date === "2027-02-11" ? "February 11" : "March 11", "April 1"]]
      : [["Embarcadero Room", "Community Room"], ["This month, the group will discuss", "Next month, the group will discuss"]];
    for (const [before, after] of updates) {
      const changed = { ...event, description: event.description.replace(before, after) };
      assert.notEqual(changed.description, event.description);
      assert.deepEqual(polishReviewedEventCopy(changed), withLibraryDirections(changed));
    }
    const replacement = { ...event, blurb: "The library has announced a different selection." };
    assert.deepEqual(polishReviewedEventCopy(replacement), withLibraryDirections(replacement));
  }
});

test("Evergreen and Rose Garden copy preserves updated booking details", () => {
  const source = "San Jose Public Library";
  const gifts = "Register in person or call 408-808-3060. Each 15-minute slot covers up to five gifts. Book multiple slots for more than five gifts.";
  const wrap = { source, title: "Holiday Wrapping", venue: "Evergreen Library", registration: "required",
    attendanceNote: gifts, description: "The library provides wrapping paper, ribbons, and bows for free while supplies last. " + gifts,
    blurb: "Bring your gifts to the library and have them wrapped with paper, ribbons, and bows, all provided free of charge." };
  const preview = "Bring your holiday gifts to the library for free wrapping.";
  assert.deepEqual(polishReviewedEventCopy(wrap), { ...wrap, blurb: preview });
  const changed = { ...wrap, blurb: wrap.blurb.replace("free of charge", "for a fee") };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);

  const note = "Sessions last 30 minutes. Appointments are strongly encouraged. Drop-ins are welcome on a first-come, first-served basis when slots are available.";
  const contact = "call the Rose Garden Branch Library at 408-555-0100 or visit during library hours.";
  const help = { source, title: "1-on-1 Tech Assistance (In-Person)", venue: "Rose Garden Library", cost: "free", registration: "none",
    attendanceNote: note, description: note + " To make an appointment, " + contact + " Free." };
  const result = polishReviewedEventCopy(help);
  assert.deepEqual(result, { ...help, description: note + " To book a free session, " + contact });
  assert.deepEqual(polishReviewedEventCopy(result), result);
  assert.equal(registrationFromInstructions(result.description), registrationFromInstructions(help.description));
  for (const updated of [
    { ...help, description: help.description.replace(" Free.", " Ask about fees.") },
    { ...help, cost: "paid" }, { ...help, registration: "full" },
  ]) assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

test("holiday gift limits, workshop translations and changed schedules survive copy review", () => {
  const entry = title => decemberWorkshops.find(row => row.event.title === title).event;
  const wrap = entry("Holiday Wrapping");
  const revised = wrap.description.replace("5 gifts per 15", "3 gifts per 10").replace("5+ gifts", "4+ gifts")
    .replace("more than 5 minutes", "more than 7 minutes");
  const output = polishReviewedEventCopy({ ...wrap, description: revised }).description;
  assert.match(output, /10-minute slot covers up to 3 gifts.*4 or more gifts.*more than 7 minutes late/);
  const beads = entry("Fuse Bead Crafternoon");
  const translation = "Se requiere inscripción. Consulte los horarios en la biblioteca.";
  const updated = beads.description.split(" Tarde de manualidades")[0] + " " + translation;
  assert.ok(polishReviewedEventCopy({ ...beads, description: updated }).description.endsWith(" " + translation));
  const coloring = entry("Coloring for Adults");
  const changedTime = { ...coloring, description: coloring.description.replace("6:30 PM", "4:00 PM") };
  assert.deepEqual(polishReviewedEventCopy(changedTime), changedTime);
  const coding = entry("Everyone Can Code: Intro to Swift Playgrounds");
  const change = { ...coding, description: coding.description.replace("aged 6-12", "aged 8-12") };
  assert.deepEqual(polishReviewedEventCopy(change), change);
});

test("Bascom's retitled crossword and Evergreen's full craft session keep their December details", () => {
  const tea = decemberWorkshops.find(row => row.event.title === "Tea Time & Crossword Puzzle");
  const craft = afternoonPrograms.find(row => row.event.title === "Arts & Crafts for Adults");
  const retitled = {
    ...tea.event, title: "Tea Time and Crossword Puzzle", time: "4:00 PM",
    blurb: "Sip hot or iced tea, listen to music and work a crossword together in Study Room 2 on the third Monday of the month.",
  };
  const full = { ...craft.event, registration: "full" };
  for (const [event, reviewed] of [
    [retitled, tea.reviewed],
    [full, { ...craft.reviewed, blurb: "The December 23 project is winter-themed diamond painting." }],
  ]) {
    const result = polishReviewedEventCopy(event);
    assert.deepEqual(result, { ...event, ...reviewed });
    assert.deepEqual(polishReviewedEventCopy({ ...result, blurb: event.blurb }), result);
    const changed = { ...event, description: "The program has changed." };
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
  const rescheduled = { ...retitled, date: "2027-04-19" };
  assert.deepEqual(polishReviewedEventCopy(rescheduled), rescheduled);
  assert.equal(polishReviewedEventCopy(full).registration, "full");
});

test("December 17 previews follow current program details and booking notes", () => {
  for (const { event, reviewed, alternateRegistration } of december17Listings) {
    const expected = withLibraryDirections({ ...event, ...reviewed });
    const refreshed = polishReviewedEventCopy(applyVerifiedEventFacts(event));
    assert.deepEqual(registrationAtPublication(refreshed, Date.parse("2026-12-17T09:01:00Z")), expected);
    for (const change of [
      { description: "The program has changed. " + event.description },
      { blurb: "Updated preview." }, { registration: alternateRegistration ?? (event.registration === "required" ? "closed" : "required") },
      ...(event.virtual ? [{ virtual: false }] : []),
      ...(event.attendanceStatus ? [{ attendanceStatus: null }] : []),
    ]) {
      const updated = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated));
    }
  }
});

test("trimmed introductions preserve audience cues in the description on the next refresh", () => {
  for (const { event, reviewed } of [...talksAndFamilyPrograms, ...classesAndShows, ...clubsConcertsAndGames, ...libraryAndOutings, ...afternoonPrograms, ...listingDetails, ...readingAndFamilyPrograms, ...storytimesAndShows, ...eveningListings]) {
    assert.equal(classifyAudienceAge({ ...event, ...reviewed }), classifyAudienceAge(event), event.title);
  }
});

test("afternoon programs keep the latest booking details, access instructions and translations", () => {
  for (const { event, reviewed, verified, published } of [...afternoonPrograms, ...listingDetails]) {
    const copy = withReviewedPreview(withLibraryDirections({ ...event, ...reviewed }));
    const expected = { ...copy, ...verified };
    const refreshed = polishReviewedEventCopy(applyVerifiedEventFacts(event));
    assert.deepEqual(refreshed, expected);
    const result = registrationAtPublication(refreshed, Date.parse("2026-12-17T21:08:22Z"));
    assert.deepEqual(result, { ...expected, ...published });
    assert.deepEqual(registrationAtPublication(result, Date.parse("2026-12-17T21:08:22Z")), result);
    assert.deepEqual(applyVerifiedEventFacts(expected), expected);
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
    if (event.attendanceNote && event.description.includes(event.attendanceNote)) {
      // The detail page folds the note only when the full text matches, including closures.
      assert.ok(expected.description.includes(expected.attendanceNote), event.title);
      assert.ok(expected.attendanceNote.startsWith(copy.attendanceNote), event.title);
      assert.equal(polishAttendanceNote(expected.attendanceNote), expected.attendanceNote);
    }
    const suffix = event.description.match(/ (?:To request accommodations |Desarrolla tus habilidades |LEGO is a trademark ).+$/u)?.[0];
    if (suffix) {
      const reviewedSuffix = withLibraryDirections({ ...event, description: suffix }).description;
      assert.ok(expected.description.endsWith(reviewedSuffix), event.title);
      const update = (row, ending) => ({ ...row, description: row.description.replace(ending, " Updated instructions.") });
      assert.deepEqual(polishReviewedEventCopy(update(event, suffix)), update(expected, reviewedSuffix));
    }
    for (const change of [
      { description: "Updated program details." },
      { blurb: "Updated preview." },
      { registration: event.registration === "required" ? "closed" : "required" },
    ]) {
      const updated = { ...event, ...change };
      const result = polishReviewedEventCopy(updated);
      assert.equal(result.blurb, updated.blurb, event.title);
      if (change.description) assert.equal(result.description, updated.description, event.title);
    }
  }
});

test("Berryessa hockey kit pickup appears once with or without the holiday notice", () => {
  const { event, reviewed, verified } = listingDetails.find(row => row.event.title === "STEM: Explore the Science of Hockey Kits");
  const source = libraryWorkshopsAndCupertino.cases.filter(row => row.events[0].url === event.url);
  const raw = Object.fromEntries(source.map(row => [row.field, row.refreshed]));
  for (const date of ["2026-12-18", "2026-12-24", "2026-12-27"]) {
    const current = applyVerifiedEventFacts({ ...event, date });
    const note = date === "2026-12-27" ? event.attendanceNote : verified.attendanceNote;
    assert.equal(current.attendanceNote, note);
    // The library's own note has no final period before the calendar appends the closure.
    const fresh = applyVerifiedEventFacts({
      ...event, date, description: polishDescription(raw.description), attendanceNote: polishAttendanceNote(raw.attendanceNote),
    });
    assert.deepEqual(polishReviewedEventCopy(fresh), { ...current, description: note });
    for (const description of [event.description, reviewed.description, verified.description]) {
      const result = polishReviewedEventCopy({ ...current, description });
      assert.deepEqual(result, { ...current, description: note });
      assert.ok(!result.blurb.startsWith(note.slice(0, 40)));
      assert.deepEqual(polishReviewedEventCopy(result), result);
    }
  }
  const current = applyVerifiedEventFacts(event);
  for (const field of ["description", "attendanceNote"]) {
    const changed = { ...current, [field]: current[field].replace("50 kits", "35 kits") };
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
});

test("Dec 23 Carnegie computer help keeps walk-ins and the current contact with either saved preview", () => {
  const { event, reviewed } = afternoonPrograms.find(({ event }) => event.venue === "East SJ Carnegie Library"
    && event.title === "Tech Mentor: One-on-One Computer Help");
  const raw = { ...event, registration: "required", registrationClosesBy: "2026-12-23T23:00:00.000Z" };
  delete raw.attendanceNote;
  const publish = input => polishReviewedEventCopy(applyVerifiedEventFacts(input));
  const expected = { ...event, ...reviewed };
  for (const blurb of [event.blurb, reviewed.blurb]) {
    assert.deepEqual(publish({ ...raw, blurb }), expected);
    const changed = publish({ ...raw, blurb, description: raw.description.replace("808-3075", "555-0123") });
    assert.equal(changed.description, reviewed.description.replace("808-3075", "555-0123"));
  }
  for (const registration of ["closed", "full"]) {
    assert.equal(publish({ ...raw, registration }).registration, registration);
  }
});

test("reading and family programs keep published signup instructions through the full copy pass", () => {
  for (const { event, reviewed, verified, published, alternateRegistration } of [...readingAndFamilyPrograms, ...storytimesAndShows, ...eveningListings]) {
    const expected = withLibraryDirections({ ...event, ...reviewed, ...verified, ...published });
    // The general cleaner hyphenates "first come, first served" before the
    // library copy pass restores the wording for seating and session order.
    const cleaned = { ...event, description: polishDescription(event.description) };
    if (event.attendanceNote) cleaned.attendanceNote = polishAttendanceNote(event.attendanceNote);
    const refreshed = polishReviewedEventCopy(applyVerifiedEventFacts(cleaned));
    assert.deepEqual(registrationAtPublication(refreshed, Date.parse("2026-12-17T21:08:22Z")), expected);
    assert.deepEqual(applyVerifiedEventFacts(expected), expected);
    if (event.attendanceNote && event.description.includes(event.attendanceNote)) {
      assert.ok(expected.description.includes(event.attendanceNote), event.title);
    }
    for (const change of [
      { source: "Another publisher" }, { blurb: "New preview." }, { description: "New program details." },
      { registration: alternateRegistration ?? (event.registration === "required" ? "closed" : "required") },
      ...(event.attendanceNote ? [{ attendanceNote: "New instructions." }] : []),
    ]) {
      const updated = { ...event, ...change };
      const result = polishReviewedEventCopy(updated);
      assert.equal(result.blurb, updated.blurb, event.title);
      const expectedDescription = latestReviewedField("description", withLibraryDirections(updated).description, updated.source);
      assert.equal(result.description, expectedDescription, event.title);
    }
  }
});

test("later library dates use the same reviewed introductions and keep changed program details", () => {
  for (const [sample, date, id] of [
    [libraryAndOutings.find(row => row.event.title.endsWith("கணினி உதவி")), "2026-12-26", "6b076acbdf15b4003a4452a6"],
    [workshopDetails.find(row => row.event.title === "Dungeons & Dragons"), "2027-01-23", "6b247ddb4d82b54a16184c90"],
  ]) {
    const event = { ...sample.event, date, url: sample.event.url.replace(/[^/]+$/, id) };
    if (event.id) event.id = event.id.replace(/[a-f0-9]+$/, id);
    const expected = { ...event, ...sample.reviewed };
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy({ ...expected, blurb: event.blurb }), expected);
    for (const change of [
      { date: "2027-01-30" }, { time: "5:00 PM" }, { registration: "required" },
      { description: event.description.replace(/13\+|email account/, "updated details") },
    ]) {
      const updated = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  }
});

test("reading sessions and volunteer shifts preserve updated access instructions, durations and credits", () => {
  for (const [venue, suffix, before, after] of [
    ["Milpitas Library", " To request accommodations", "20 minutes", "15 minutes"],
    ["Tully Library", " Other tasks may include", "$20", "$25"],
  ]) {
    const { event, reviewed } = eveningPrograms.find(row => row.event.venue === venue);
    const tail = event.description.slice(event.description.indexOf(suffix));
    assert.ok(reviewed.description.endsWith(tail));
    const update = row => ({ ...row, description: row.description.replace(tail, " Updated instructions.") });
    assert.deepEqual(polishReviewedEventCopy(update(event)), update({ ...event, ...reviewed }));
    const changed = { ...event, description: event.description.replace(before, after) };
    assert.notEqual(changed.description, event.description);
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
});

test("Willow Glen's December open mic uses the dated lineup and discloses the disputed finish", () => {
  const { event, reviewed, verified, published } = readingAndFamilyPrograms.find(row => row.event.venue === "Willow Glen Library"
    && row.event.title.startsWith("Third Thursdays"));
  const raw = libraryProgramsAndServices.cases.find(row => row.refreshed.includes("Featured Poet: TBD"));
  const expected = { ...event, ...verified };
  for (const input of [
    { ...event, description: raw.refreshed, blurb: undefined },
    event,
    { ...event, ...reviewed },
    { ...event, ...reviewed, blurb: event.blurb },
    { ...expected, endTime: event.endTime, blurb: event.blurb },
  ]) {
    const result = polishReviewedEventCopy(applyVerifiedEventFacts(input));
    assert.deepEqual(result, { ...expected, ...published });
    assert.deepEqual(applyVerifiedEventFacts(result), result);
    assert.equal(eventCopyFactConflict(result.blurb, result), null);
  }
  assert.deepEqual(polishReviewedEventCopy(expected), { ...expected, ...published });
  const updated = { ...expected, description: expected.description.replace("6:30 PM", "6:45 PM") };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
  const revised = { ...event, description: "A different poet will read tonight.", blurb: "New lineup." };
  assert.deepEqual(applyVerifiedEventFacts(revised), { ...expected, description: revised.description, blurb: revised.blurb });
  for (const change of [
    { date: "2027-01-21" }, { url: event.url + "a" }, { time: "6:00 PM" },
    { endTime: "9:30 PM", description: "The library has announced a different lineup.", blurb: "Updated lineup." },
  ]) {
    const updated = { ...event, ...change };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
});

test("revised workshop introductions retain updated instructions and respect changed limits", () => {
  const entry = title => workshopDetails.find(row => row.event.title === title);
  for (const [title, start] of [
    ["TeenHQ MakerSpace Studio", " In-person sign-up"],
    ["Preschool Storytime for Ages 3–5", " To request accommodations"],
    ["English Language Learner (ELL) Conversation Club - Hillview", " On the library's event page"],
  ]) {
    const { event, reviewed } = entry(title);
    const offset = event.description.indexOf(start);
    assert.ok(offset > 0, title);
    const tail = withLibraryDirections(event).description.slice(offset);
    assert.ok(withLibraryDirections({ ...event, ...reviewed }).description.endsWith(tail), title);
    const updated = row => ({ ...row, description: row.description.slice(0, row.description.indexOf(start)) + " Updated instructions." });
    assert.deepEqual(polishReviewedEventCopy(updated(event)), updated({ ...event, ...reviewed }));
  }
  const { event } = entry("Dungeons & Dragons");
  const changed = { ...event, description: event.description.replace("13+", "16+") };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);
});

test("storytime edits keep current translations, access details and ticket limits", () => {
  const entry = title => storytimesAndShows.find(row => row.event.title === title);
  for (const [title, start] of [
    ["Spring of Play: Bilingual Family Storytime", " La señorita Juliana"],
    ["Music & Movement Storytime", " To borrow ear defenders"],
    ["Knit & Crochet Circle @ Saratoga Library", " To request accommodations"],
  ]) {
    const { event, reviewed } = entry(title);
    const offset = event.description.indexOf(start);
    assert.ok(offset > 0, title);
    const tail = event.description.slice(offset);
    assert.ok(reviewed.description.endsWith(tail), title);
    const update = row => ({ ...row, description: row.description.replace(tail, " Updated instructions.") });
    assert.deepEqual(polishReviewedEventCopy(update(event)), withLibraryDirections(update({ ...event, ...reviewed })));
  }
  const { event } = entry("Play & Learn with Dash Bots");
  const revised = { ...event, attendanceNote: event.attendanceNote.replace("Fifteen", "Ten") };
  revised.description = event.description.replace(event.attendanceNote, revised.attendanceNote);
  assert.deepEqual(polishReviewedEventCopy(revised), revised);
});

test("updated library limits, translations and meeting instructions survive shorter introductions", () => {
  const entry = title => readingAndFamilyPrograms.find(row => row.event.title === title);
  for (const [title, start] of [
    ["Mini Makers", " To request accommodations"],
    ["Low-Intermediate English (ELL) / Inglés de nivel intermedio bajo (ELL)", " Un docente"],
    ["Everyone Can Create: Beginning Stop-Motion Animation", " All four December classes"],
    ["Discuss Use of the Space at the Former Blue Pheasant Restaurant", " If you can't attend"],
  ]) {
    const { event, reviewed } = entry(title);
    const offset = event.description.indexOf(start);
    assert.ok(offset > 0, title);
    const suffix = event.description.slice(offset);
    assert.ok(reviewed.description.endsWith(suffix), title);
    const change = row => ({ ...row, description: row.description.replace(suffix, " Updated details.") });
    assert.deepEqual(polishReviewedEventCopy(change(event)), change({ ...event, ...reviewed }));
  }
  const { event, cached } = entry("Mini Makers");
  const fewer = { ...event, blurb: cached, description: event.description.replace("30 children", "24 children") };
  const result = polishReviewedEventCopy(fewer);
  assert.equal(result.description, fewer.description);
  assert.match(result.blurb, /Up to 24 children/);
  const trivia = entry("Family Trivia Day").event;
  const changed = { ...trivia, description: trivia.description.replace("2–6 people", "2–4 people") };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);
});

test("shortened previews preserve updated translations, pickup details and session times", () => {
  const entry = title => listingDetails.find(row => row.event.title === title);
  for (const [title, start] of [
    ["Basic Computer Course for Beginners / Computación Básica para Principiantes", " Este curso"],
    ["1-on-1 Tech Help - Trợ Giúp Kỹ Năng Máy Tính Bằng Tiếng Việt", " Drop-ins are accepted"],
    ["Friendship Bracelets", " ¡Ven a"],
    ["Celebrating Yalda Night", " برای"],
    ["Junior STEAM Club", ' Try "Shapes"'],
    ["Campbell Book Club: A Far-Flung Life", " Place the book"],
  ]) {
    const { event, reviewed } = entry(title);
    const offset = event.description.indexOf(start);
    assert.ok(offset > 0, title);
    const suffix = event.description.slice(offset);
    assert.ok(reviewed.description.endsWith(suffix), title);
    const update = row => ({ ...row, description: row.description.replace(suffix, " New instructions.") });
    assert.deepEqual(polishReviewedEventCopy(update(event)), update({ ...event, ...reviewed }), title);
  }
  for (const [title, oldLimit, newLimit] of [
    ["Saturday STEM: Brain Games - Memory!", "15 participants", "12 participants"],
    ["STEM: Explore the Science of Hockey Kits", "50 kits", "35 kits"],
  ]) {
    const { event, reviewed } = entry(title);
    assert.equal(reviewed.description, event.attendanceNote);
    for (const field of ["description", "attendanceNote"]) {
      const changed = { ...event, [field]: event[field].replace(oldLimit, newLimit) };
      assert.notEqual(changed[field], event[field]);
      assert.deepEqual(polishReviewedEventCopy(changed), changed);
    }
  }
});

test("edits follow changes to class size, age guidance, rooms and dates", () => {
  for (const [title, before, after] of [
    ["Family Cooking: Cinnamon Twist", "10 participants", "8 participants"],
    ["The Art of Fake Food: Decoden Hot Chocolate", "ages 8+", "ages 10+"],
    ["Baby Storytime & Stay and Play", "Orchard Room", "Community Room"],
    ["Arts & Crafts for Adults", "December 23", "December 30"],
  ]) {
    const { event } = afternoonPrograms.find(row => row.event.title === title);
    const changed = { ...event, description: event.description.replace(before, after) };
    if (event.attendanceNote) changed.attendanceNote = event.attendanceNote.replace(before, after);
    const result = polishReviewedEventCopy(changed);
    assert.ok(result.description.includes(after) && !result.description.includes(before), title);
    if (changed.attendanceNote) assert.ok(result.attendanceNote.includes(after), title);
    if (title === "Arts & Crafts for Adults") assert.equal(result.blurb, event.blurb);
  }
});

test("Books Inc keeps the series acronym in the discussion title without changing the URL", () => {
  const event = { source: "Books Inc", title: "Acotar Discussion / Party", date: "2027-01-26" };
  const reviewed = polishReviewedEventCopy(event);
  assert.deepEqual(reviewed, { ...event, title: "ACOTAR Discussion / Party" });
  assert.equal(eventSlugBase(reviewed), eventSlugBase(event));
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
});

test("club, concert and game details survive updates to schedules and access instructions", () => {
  for (const { event, reviewed } of clubsConcertsAndGames) {
    const retained = { ...event, ...reviewed };
    assert.deepEqual(applyVerifiedEventFacts(retained), retained, event.title);
    const access = event.description.match(/ To request accommodations .+$/)?.[0];
    if (access) {
      assert.ok(reviewed.description.endsWith(access), event.title);
      const updated = " Contact library staff at least 10 days in advance for assistance.";
      const changeContact = entry => ({ ...entry, description: entry.description.replace(access, updated) });
      assert.deepEqual(polishReviewedEventCopy(changeContact(event)), changeContact(retained));
    }
    if (event.attendanceNote && event.description.includes(event.attendanceNote)) {
      assert.ok(reviewed.description.includes(event.attendanceNote), event.title);
      const change = { ...event, attendanceNote: "Check the latest signup instructions." };
      assert.deepEqual(polishReviewedEventCopy(change), change);
    }
  }
  for (const [title, before, after] of [
    ["Campbell Valentine Fun Run", "9:15 AM", "9:30 AM"],
    ["Teen Rubik's Cube Club", "ages 12 and up", "ages 14 and up"],
    ["Winter Holiday Movie: Home Alone", "Room 101", "Room 102"],
    ["Board Game Night for Adults", "6 to 8 p.m.", "6 to 7 p.m."],
  ]) {
    const { event } = clubsConcertsAndGames.find(row => row.event.title === title);
    const change = { ...event, description: event.description.replace(before, after) };
    assert.notEqual(change.description, event.description);
    assert.deepEqual(polishReviewedEventCopy(change), change);
  }
});

test("library previews leave current translations, access instructions and session details intact", () => {
  for (const { event, reviewed } of libraryAndOutings) {
    const retained = withLibraryDirections({ ...event, ...reviewed });
    assert.deepEqual(applyVerifiedEventFacts(retained), retained, event.title);
    const suffix = event.description.match(/ (?:To request accommodations |கணினியைப் |Obtén apoyo gratuito |From the producer: ).+$/u)?.[0];
    if (suffix) {
      const edited = withLibraryDirections({ ...event, description: suffix }).description;
      assert.ok(retained.description.endsWith(edited), event.title);
      const update = (row, tail) => ({ ...row, description: row.description.replace(tail, " Updated program details.") });
      assert.deepEqual(polishReviewedEventCopy(update(event, suffix)), update(retained, edited), event.title);
    }
    if (event.attendanceNote && event.description.includes(event.attendanceNote)) {
      assert.ok(reviewed.description.includes(event.attendanceNote), event.title);
      const changed = { ...event, attendanceNote: "Check the latest attendance instructions." };
      assert.deepEqual(polishReviewedEventCopy(changed), withLibraryDirections(changed), event.title);
    }
  }
  for (const [title, before, after] of [
    ["Movie Night at Cupertino Library: True Grit", "Room 201", "Room 208"],
    ["Level Up Readers", "20 minutes", "15 minutes"],
    ["Branch Buddy Volunteering for Families", "$20", "$25"],
    ["Graphic Novel Book Club", "ages 16 and up", "ages 18 and up"],
  ]) {
    const { event } = libraryAndOutings.find(row => row.event.title === title);
    const changed = { ...event, description: event.description.replace(before, after) };
    assert.notEqual(changed.description, event.description);
    assert.deepEqual(polishReviewedEventCopy(changed), withLibraryDirections(changed), title);
  }
});

test("the Alum Rock printing club drops the signup invitation when full or closed", () => {
  const { event, reviewed } = libraryAndOutings.find(row => row.event.title === "Alum Rock 3D Printing Club");
  for (const registration of ["full", "closed"]) {
    for (const listing of [event, { ...event, ...reviewed }]) {
      const input = { ...listing, registration };
      const description = listing.description.replace(
        "Registration opens seven days before the program. The library recommends signing up early because space is limited.",
        "Space is limited.",
      );
      assert.notEqual(description, listing.description);
      assert.deepEqual(polishReviewedEventCopy(input), { ...input, description });
    }
  }
});

test("Santa Clara’s All Abilities Hangout keeps the library’s adult audience through refresh", () => {
  const { event, reviewed } = classesAndShows.find(row => row.event.title === "All Abilities Hangout");
  const original = { ...event, audienceAge: "all" };
  delete original.sourceAudiences;
  delete original.attendanceNote;
  for (const description of [
    "A monthly gathering for adults with disabilities featuring a short story and a hands-on activity.",
    original.description, reviewed.description,
  ]) {
    const result = applyVerifiedEventFacts({ ...original, description });
    assert.deepEqual(result, { ...event, description });
    assert.equal(classifyAudienceAge(result), "adult");
    assert.equal(result.attendanceNote, "Ages 18 and up.");
    assert.deepEqual(applyVerifiedEventFacts(result), result);
  }
  for (const change of [
    { date: "2027-02-05" }, { url: "https://www.santaclaraca.gov/" },
    { description: "A gathering for all ages." }, { sourceAudiences: ["Teens", "Adults"] },
    { description: reviewed.description + " Teens are also welcome." },
    { attendanceNote: "Open to ages 16 and older." },
  ]) {
    const updated = { ...original, ...change };
    assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  }
});

test("classes and shows keep revised fees, room details and access instructions", () => {
  for (const { event, reviewed } of classesAndShows) {
    const retained = withLibraryDirections({ ...event, ...reviewed });
    assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(retained)), retained);
  }
  // Both the card and the detail page show the attendance note. Use it
  // once, and leave new signup or admission instructions alone.
  for (const { event, reviewed } of classesAndShows.filter(({ event }) =>
    ["STEAM Lab Saturday: Diffusion Art!", "Getting Started with Genealogy - Genealogy Toolbox Class",
      "Tech at Nite: Snowed In Party"].includes(event.title))) {
    assert.ok(reviewed.description.includes(event.attendanceNote));
    assert.ok(!reviewed.blurb.includes(event.attendanceNote));
    for (const attendanceNote of [undefined, "Check the revised instructions before attending."]) {
      const changed = { ...event, attendanceNote };
      assert.deepEqual(polishReviewedEventCopy(changed), changed);
    }
  }
  for (const [title, before, after] of [
    ["Locked in: Teen Finals Study Space!", "first floor", "second floor"],
    ["3D Printing One-on-One Appointment", "first and third Saturdays", "second and fourth Saturdays"],
    ["Baking Demonstration: Brown Butter Chocolate Chip Cookies", "$5.15", "$7.25"],
    ["Drupallers Drop-in Web Help", "A personal or Stanford Zoom login", "A Stanford Zoom login"],
  ]) {
    const { event } = classesAndShows.find(row => row.event.title === title);
    const updated = { ...event, description: event.description.replace(before, after) };
    assert.notEqual(updated.description, event.description);
    assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated));
  }
});

test("the February 4 Beethoven program keeps the lecture without assigning it a time", () => {
  const { event, cached } = talksAndFamilyPrograms.find(row => row.event.venue === "Beethoven Center");
  const stale = event.description.replace("Nicholas Chong gives a lecture.", "A lecture by Nicholas Chong follows.");
  for (const blurb of [stale, cached]) {
    const retained = applyVerifiedEventFacts({ ...event, description: stale, blurb });
    const result = polishReviewedEventCopy(retained);
    assert.deepEqual(result, { ...event, blurb: event.description });
    assert.deepEqual(applyVerifiedEventFacts(result), result);
  }
  const later = { ...event, date: "2027-02-05", description: stale, blurb: stale };
  assert.deepEqual(applyVerifiedEventFacts(later), later);
});

test("Quarry Park keeps the age rules and deadline when registration closes", () => {
  const { event, cached, reviewed } = talksAndFamilyPrograms.find(row => row.event.venue === "Quarry Park");
  const fresh = applyVerifiedEventFacts({ ...event, blurb: cached, registration: "required" });
  const before = polishReviewedEventCopy(fresh);
  assert.deepEqual(before, { ...event, ...reviewed, registration: "required" });
  const published = registrationAtPublication(before, Date.parse("2026-12-17T09:01:00Z"));
  assert.deepEqual(published, { ...event, ...reviewed });
  assert.deepEqual(applyVerifiedEventFacts(published), published);
});

test("market and game previews preserve alternate venues, special dates and revised matchups", () => {
  const entries = marketsAndPrograms.filter(({ event }) => ["South Bay Signal", "NHL"].includes(event.source));
  for (const { event, reviewed } of entries) {
    const retained = { ...event, ...reviewed };
    assert.equal(retained.blurb, retained.description);
    assert.deepEqual(applyVerifiedEventFacts(retained), retained);
    for (const change of [
      { venue: "Alternate venue" }, { title: "Updated listing" }, { blurb: undefined },
      { description: event.description + " Check the new location for this date." },
    ]) {
      const updated = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  }
  const market = entries.find(({ event }) => event.title === "Mountain View Farmers Market").event;
  const relocated = {
    ...market, venue: "Hope Street",
    description: "Weekly open-air farmers market featuring local produce, artisan goods, and prepared foods. This date only, the market runs at Hope Street instead of its usual location.",
  };
  assert.match(polishReviewedEventCopy(relocated).description, /On this date only, the market is at Hope Street instead of its usual location/);
  const wild = entries.find(({ event }) => event.title === "Sharks vs. Wild").event;
  const rescheduled = { ...wild, date: "2027-04-10" };
  assert.deepEqual(polishReviewedEventCopy(rescheduled), rescheduled);
});

test("revised library openings retain the latest translated text, accessibility details and schedule exceptions", () => {
  for (const [title, tail] of [
    ["Bilingual Family Storytime", "Consulta el nuevo horario en la biblioteca."],
    ["Preschool Storytime", "Call the library for updated accessibility information."],
    ["Homework Help for Grades K-6", "There is no Homework Help on February 8."],
  ]) {
    const { event, reviewed } = marketsAndPrograms.find(row => row.event.title === title);
    const updated = { ...event, description: event.description + " " + tail };
    const expected = { ...event, ...reviewed, description: (reviewed.description ?? event.description) + " " + tail };
    assert.deepEqual(polishReviewedEventCopy(updated), expected);
    assert.deepEqual(polishReviewedEventCopy({ ...expected, blurb: event.blurb }), expected);
  }
});

test("the Beatty Homestead description stays edited when registration fills", () => {
  const { event, reviewed } = outingsAndPerformances.find(({ event }) => event.title === "Habitat Restoration: French Broom");
  const full = { ...event, registration: "full", attendanceNote: "Check the project page for waitlist options." };
  const expected = { ...full, description: reviewed.description };
  assert.deepEqual(polishReviewedEventCopy(full), expected);
  assert.deepEqual(polishReviewedEventCopy(expected), expected);
  const relocated = { ...full, venue: "A new location" };
  assert.deepEqual(polishReviewedEventCopy(relocated), relocated);
});

test("outings and performances keep revised routes, lineups and ticket instructions", () => {
  for (const { event, reviewed } of outingsAndPerformances) {
    const retained = { ...event, ...reviewed };
    assert.deepEqual(applyVerifiedEventFacts(retained), retained);
    for (const change of [
      { venue: "A new location" }, { source: "Another source" }, { blurb: undefined },
      { description: event.description + " Check the organizer's page for updates." },
    ]) {
      const updated = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  }
  for (const [title, from, to] of [
    ["Wonders of Cherry Springs", "Greg Azevedo", "a new guide"],
    ["Explorer Hike: Winter in Rancho", "Lower Meadow", "Upper Meadow"],
    ["International Guitar Night", "Jim Kimo West", "a guest guitarist"],
    ["A Chanticleer Christmas", "through the concert page", "at the door"],
    ["The Snow Queen (Bayer Ballet)", "6:00 p.m.", "5:30 p.m."],
  ]) {
    const { event } = outingsAndPerformances.find(row => row.event.title === title);
    const updated = { ...event, description: event.description.replace(from, to) };
    assert.notEqual(updated.description, event.description);
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("a different showtime never inherits a preview for a specific performance", () => {
  for (const { event } of outingsAndPerformances.filter(row =>
    row.event.title.startsWith("New Works Fest:") || row.event.title.startsWith("A Chanticleer Christmas")
    || row.event.title === "iSing's Holiday Concert" || row.event.title.startsWith("Whose Live Anyway?"))) {
    for (const change of [{ date: "2027-06-19" }, { time: "9:15 PM" }]) {
      const updated = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  }
});

test("Vintage Media Lab retains branch-specific booking details and the activity when the preview is missing", () => {
  for (const { event, reviewed } of december17Sessions.filter(row => row.event.title === "Vintage Media Lab")) {
    const branch = event.venue.replace(" Library", "");
    assert.equal(reviewed.description, event.description.slice("Digitize old photographs, home movies, records, and cassettes. ".length));
    assert.ok(reviewed.description.startsWith(event.attendanceNote));
    assert.ok(reviewed.description.includes(`"Book@${branch}"`));
    for (const change of [
      { blurb: undefined }, { venue: "Other branch" }, { attendanceNote: "Check with staff." },
      { description: event.description.replace("records", "slides") },
    ]) {
      const updated = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated));
    }
    const shorter = event.description.replace("one two-hour appointment", "one one-hour appointment");
    const expected = withLibraryDirections({ ...event, ...reviewed }).description;
    assert.equal(polishReviewedEventCopy({ ...event, description: shorter }).description,
      expected.replace("one two-hour session", "one one-hour session"));
    const changed = event.description.replace("first Monday", "second Tuesday").replace("per week", "per month");
    assert.equal(polishReviewedEventCopy({ ...event, description: changed }).description,
      changed.slice(changed.indexOf(event.attendanceNote)));
  }
});

test("revised library grades, times, languages and supervision requirements take priority", () => {
  for (const [title, from, to] of [
    ["Reading Buddies with Kristina", "K–5", "K–4"],
    ["STEAM Club", "4:00", "4:30"],
    ["Bilingual Family Storytime", "Mandarin Chinese", "Spanish"],
    ["Monday Meditation & Mindfulness", "20 minutes", "25 minutes"],
    ["LEGO Fun", "under 5", "under 6"],
  ]) {
    const { event } = december17Sessions.find(row => row.event.title === title);
    const updated = { ...event, description: event.description.replace(from, to) };
    assert.notEqual(updated.description, event.description);
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
  const { event, reviewed } = december17Sessions.find(row => row.event.title === "Tech Help for Seniors");
  const extra = " Vui lòng liên hệ thư viện.";
  assert.equal(polishReviewedEventCopy({ ...event, description: event.description + extra }).description,
    withLibraryDirections({ ...event, ...reviewed }).description + extra);
});

test("workshop and service copy retains new translations, times and registration instructions", () => {
  for (const { event, reviewed } of workshopsAndPerformances) {
    if (event.title.startsWith("One-on-One Tech Mentor")) {
      const extra = event.title.endsWith("Tecnológico") ? " Más información en la biblioteca." : " Hãy hỏi thư viện để biết thêm thông tin.";
      assert.deepEqual(polishReviewedEventCopy({ ...event, description: event.description + extra }), {
        ...event, ...reviewed, description: reviewed.description + extra,
      });
    } else if (event.title.startsWith("Christmas Eve Service")) {
      for (const change of [{ time: "8:00 PM" }, { description: event.description.replace(/\d+:00 p\.m\./, "8:00 p.m.") }]) {
        const updated = { ...event, ...change };
        assert.deepEqual(polishReviewedEventCopy(updated), updated);
      }
    } else if (event.registration === "required" || event.title === "Digital Skills: Google Drive") {
      const description = event.description.replace("Only children", "All participants").replace("4 to 5 p.m.", "3 to 4 p.m.");
      const updated = { ...event, description };
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  }
});

test("Los Altos separates the book instructions from the new reading preview without adding therapy claims", () => {
  const { event, reviewed } = libraryAndCampus.find(row => row.event.title === "Furry Friends Reading Buddies");
  const blurb = "Read aloud to a friendly dog or cat, using a book from home or one borrowed from the Children's Room.";
  const expected = { ...event, ...reviewed, blurb: "Practice reading aloud to a friendly dog or cat." };
  for (const description of [event.description, expected.blurb + " " + reviewed.description, reviewed.description]) {
    assert.deepEqual(polishReviewedEventCopy({ ...event, description, blurb }), expected);
  }
  assert.deepEqual(polishReviewedEventCopy(expected), expected);
  const changed = { ...event, blurb, description: event.description.replace("K–8", "K–5") };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);
});

test("library edits keep translations, schedule changes and reservation instructions", () => {
  const entry = title => libraryPrograms.find(row => row.event.title === title);
  const { event, reviewed } = entry("Everyone Can Create: Winter Holidays Vision Board");
  const extra = " Se proporcionará todo lo necesario. Mọi thứ cần thiết cho khóa học này sẽ được cung cấp.";
  assert.equal(polishReviewedEventCopy({ ...event, description: event.description + extra }).description, reviewed.description + extra);
  for (const [title, before, after] of [
    ["Bay Area Quiz Club", "5:45 PM", "4:30 PM"],
    ["Reading with Pets", "408-615-2916", "408-555-0112"],
    ["STEAM Lab Saturday: Let's Make Snow!", "Only children", "All participants"],
    ["Tutoring Kidz", "5–12", "7–12"],
  ]) {
    const { event } = entry(title);
    const changed = { ...event, description: event.description.replace(before, after) };
    assert.notEqual(changed.description, event.description);
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
});

test("Los Altos reading copy keeps the current signup window and grade range", () => {
  const { event, reviewed } = libraryAndCampus.find(row => row.event.title === "Furry Friends Reading Buddies");
  const note = event.attendanceNote.replace("8:00 AM", "1:30 PM");
  const updated = { ...event, attendanceNote: note, description: event.description.replace(event.attendanceNote, note) };
  assert.deepEqual(polishReviewedEventCopy(updated), {
    ...updated, ...reviewed, description: reviewed.description.replace(event.attendanceNote, note),
  });
  const newGrades = { ...event, description: event.description.replace("K–8", "K–5") };
  assert.deepEqual(polishReviewedEventCopy(newGrades), newGrades);
});

test("Los Altos keeps the activity in the description when the preview is missing", () => {
  const { event, reviewed } = libraryAndCampus.find(row => row.event.title === "Furry Friends Reading Buddies");
  const { blurb, ...unblurbed } = event;
  const expected = { ...unblurbed, description: "Practice reading aloud to a friendly dog or cat. " + reviewed.description };
  assert.deepEqual(polishReviewedEventCopy(unblurbed), expected);
  assert.deepEqual(polishReviewedEventCopy(expected), expected);
  assert.deepEqual(polishReviewedEventCopy({ ...expected, blurb }), { ...event, ...reviewed });
  const changed = { ...unblurbed, description: event.description.replace("K–8", "K–5") };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);
});

test("Bascom descriptions keep their copy edits with a new registration state or preview", () => {
  const fixture = new URL("./fixtures/reviewed-event-copy-2026-12-27-bascom-library.json", import.meta.url);
  const { cases } = JSON.parse(readFileSync(fixture));
  for (const { source, refreshed, reviewed, events: [listing] } of cases) {
    const event = { ...listing, source, description: refreshed };
    const expected = { ...event, description: reviewed };
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
    const updated = { ...event, blurb: "The library updated this preview.", description: refreshed + " Ask staff for details." };
    assert.deepEqual(polishReviewedEventCopy(updated), { ...updated, description: reviewed + " Ask staff for details." });
    const otherLibrary = { ...event, venue: "Another library" };
    assert.deepEqual(polishReviewedEventCopy(otherLibrary), otherLibrary);
  }

  const wii = cases.find(({ events: [listing] }) => listing.title === "Wii Gaming for Tweens and Teens");
  const event = { ...wii.events[0], source: wii.source, description: wii.refreshed.replace("4 players", "2 players") };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: wii.reviewed.replace("4 people", "2 people") });
});

test("the San Jose Civic preview only includes both shows while the source still lists two", () => {
  for (const { event } of workshopsAndPerformances.filter(row => row.event.title === "Mojo Brookzz: Outta Pocket Tour")) {
    const updated = { ...event, description: event.description.replace("two shows", "one show") };
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("Bascom's alternate origami preview preserves the book list and revised ages", () => {
  const { event, reviewed, otherPreview } = libraryAndCampus.find(row => row.event.title === "Origami for Kids");
  const retained = { ...event, blurb: otherPreview };
  assert.deepEqual(polishReviewedEventCopy(retained), { ...event, ...reviewed });
  const updated = { ...retained, description: retained.description.replace("6 to 12", "8 to 12") };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
  const extra = " Ask at the desk for more books.";
  assert.equal(polishReviewedEventCopy({ ...retained, description: retained.description + extra }).description, reviewed.description + extra);
});

const librarySignups = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-library-signups.json", import.meta.url)));
const craftsAndVisits = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-crafts-and-visits.json", import.meta.url)));
for (const { event, reviewed, cached = event.blurb, sourceDescription = event.description } of [...librarySignups, ...craftsAndVisits]) {
  test("preserve signup details through copy review for " + event.title, () => {
    const expected = withReviewedPreview(withLibraryDirections({ ...event, ...reviewed }));
    const result = polishReviewedEventCopy(Object.freeze(event));
    assert.deepEqual(result, expected);
    assert.deepEqual(polishReviewedEventCopy(result), expected);
    assert.deepEqual(polishReviewedEventCopy({ ...result, blurb: cached }), expected);
    assert.deepEqual(polishReviewedEventCopy({
      ...event, description: polishDescription(sourceDescription), blurb: cached,
    }), expected);
    assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(result)), expected);
    assert.equal(eventCopyFactConflict(result.blurb, result), null);
    assert.equal(walkUpSupportedByEventText(result), walkUpSupportedByEventText(event));
    assert.equal(registrationFromInstructions(result.description), registrationFromInstructions(event.description));
    assert.ok(result.blurb === result.description || !result.blurb.startsWith(result.description.slice(0, 40)));

    for (const change of [
      { source: "Other publisher" }, { title: "Another class" }, { venue: "Another library" },
      { description: "The program has changed." },
      { registration: event.title === "Holiday Crafts for Grades K-5" ? "required" : "closed" },
      ...(reviewed.blurb ? [{ blurb: "Updated preview." }] : []),
    ]) {
      const updated = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), withReviewedPreview(withLibraryDirections(updated)));
    }
  });
}

test("Milpitas holiday crafts keep the reviewed copy after registration closes", () => {
  const { event, reviewed, cached } = craftsAndVisits.find(row => row.event.title === "Holiday Crafts for Grades K-5");
  const closed = { ...event, registration: "closed" };
  const expected = { ...closed, ...reviewed };
  for (const input of [closed, expected, { ...closed, blurb: cached }, { ...expected, blurb: cached }]) {
    const result = polishReviewedEventCopy(input);
    assert.deepEqual(result, expected);
    assert.deepEqual(registrationAtPublication(result, Date.parse(event.registrationClosesBy) + 1), expected);
  }
});

test("retained event copy survives normalization, cached previews and final entry checks", () => {
  const now = Date.parse("2026-12-16T19:37:00-08:00");
  for (const { event, reviewed, cached = event.blurb } of craftsAndVisits) {
    const expected = withLibraryDirections({ ...event, ...reviewed });
    const retained = { ...event, ...reviewed, description: polishDescription(reviewed.description ?? event.description), blurb: cached };
    assert.deepEqual(registrationAtPublication(polishReviewedEventCopy(retained), now), expected);
  }
});

test("Mt. Pleasant keeps the current reservation methods and parent rule together", () => {
  const { event, cached, reviewed } = craftsAndVisits.find(row => row.event.title === "Crochet Together");
  const [reservation, guardian] = event.attendanceNote.split(/(?<=\.) /);
  // Before publication the library's booking panel and its age rule are separate.
  const fresh = { ...event, blurb: cached, attendanceNote: reservation, description: event.description.replace(reservation + " ", "") };
  const result = registrationAtPublication(polishReviewedEventCopy(fresh), Date.parse("2026-12-16T19:37:00-08:00"));
  assert.deepEqual(result, { ...event, ...reviewed });
  assert.equal(result.description.split(event.attendanceNote).length, 2);

  const newNote = "Register online. " + guardian;
  const updated = { ...event, attendanceNote: newNote, description: event.description.replace(event.attendanceNote, newNote) };
  assert.deepEqual(polishReviewedEventCopy(updated), {
    ...updated, ...reviewed, description: reviewed.description.replace(event.attendanceNote, newNote),
  });
});

test("craft previews preserve new access instructions and defer to changed programs", () => {
  const entry = title => craftsAndVisits.find(row => row.event.title === title).event;
  const origami = entry("Winter Origami for School-Age Kids");
  const steam = entry("Family STEAM");
  const tour = entry("Spring Tour");
  const golf = entry("FootGolf Tournament");
  const contact = origami.description.replace("ask@lib.sccgov.org", "access@example.org");
  const revised = polishReviewedEventCopy({ ...origami, description: contact });
  assert.notEqual(revised.blurb, origami.blurb);
  assert.ok(revised.description.endsWith("access@example.org."));
  for (const change of [
    { ...origami, description: origami.description.replace("3 origami", "4 origami") },
    { ...steam, description: steam.description.replace("Gingerbread Architecture", "Snowflakes") },
    { ...steam, date: "2026-12-12" },
    { ...tour, date: "2027-04-24" },
    { ...tour, description: tour.description.replace("23–24", "24–25") },
    { ...golf, description: golf.description.replace("4:30", "4:15") },
  ]) assert.deepEqual(polishReviewedEventCopy(change), change);
});

test("Alviso's desk instructions appear once only when both times agree", () => {
  const { event, sourceDescription } = librarySignups.find(row => row.event.title.startsWith("STEM Sundays"));
  const imported = applyVerifiedEventFacts({ ...event, attendanceNote: undefined, description: sourceDescription });
  const result = polishReviewedEventCopy(imported);
  assert.equal(result.attendanceNote, event.attendanceNote);
  assert.ok(result.description.includes(result.attendanceNote));
  assert.equal(result.description.match(/information desk/g).length, 1);
  for (const change of [
    { attendanceNote: undefined }, { attendanceNote: event.attendanceNote.replace("30", "15") },
    { description: event.description.replace("30 minutes", "15 minutes") }, { registrationClosesBy: "2026-12-19T21:00:00Z" },
  ]) {
    const updated = { ...event, ...change };
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("Alviso's public signup limit survives alongside the desk time and total capacity", () => {
  const { event, cached, sourceDescription } = librarySignups.find(row => row.event.title.startsWith("STEM Sundays"));
  const imported = (limit, provider = "EXTERNAL") => libraryEventDetails({ definition: {
    description: sourceDescription,
    registrationInfo: {
      provider, instructions: "<p>Registration opens 30 minutes before beginning of program at the information desk. 20 seats total.<br>" + limit + "<br></p>",
      instructionsToAttend: "9 seats per registration.",
    },
  } });
  for (const [limit, expected] of [["1 seat per registration", "one seat"], ["2 seats per registration.", "2 seats"]]) {
    const { description, attendanceNote } = imported(limit);
    const result = polishReviewedEventCopy(applyVerifiedEventFacts({
      ...event, blurb: cached, description: polishDescription(description), attendanceNote: polishAttendanceNote(attendanceNote),
    }));
    assert.equal(result.attendanceNote, "Each registration covers " + expected + ". " + event.attendanceNote);
    assert.ok(result.description.includes(result.attendanceNote));
    assert.equal(result.description.match(/information desk/g).length, 1);
    assert.match(result.description, /20 seats/);
    assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(result)), result);
  }
  assert.equal(imported("").attendanceNote, undefined);
  assert.equal(imported("1 seat per registration for another workshop.").attendanceNote, undefined);
  assert.equal(imported("1 seat per registration", "BIBLIO_EVENTS").attendanceNote, undefined);
});

test("Alum Rock's Level 0 instructor languages survive cleanup only when stated by the library", () => {
  const { event } = librarySignups.find(row => row.event.title === "Basic English Level 0");
  const fromSource = (statement, title = event.title) => {
    const { description } = libraryEventDetails({ definition: {
      title, description: "<p>Learn the basics of English in&nbsp;an inclusive and welcoming environment!</p>"
        + "<p>You will:<br>• Learn basic vocabulary<br>• Understand simple grammar<br>• Read simple texts and write basic sentences<br><br>"
        + statement + "<br>Free. Registration requested, but not required.</p>",
    } });
    return polishReviewedEventCopy(applyVerifiedEventFacts({
      ...event, title, description: polishDescription(description), registration: "required",
      attendanceStatus: undefined, attendanceNote: undefined,
    }));
  };
  const statement = "这门课将由一位精通英语和中文的老师授课。";
  const result = fromSource(statement);
  assert.match(result.description, /The teacher speaks English and Chinese\./);
  assert.equal(result.blurb, result.description);
  assert.equal(result.attendanceNote, event.attendanceNote);
  assert.equal(result.attendanceStatus, "needs-confirmation");
  assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(result)), result);
  for (const other of [fromSource(""), fromSource(statement.replace("中文", "法语")), fromSource(statement, "Basic English Level 1")]) {
    assert.doesNotMatch(other.description, /Chinese/);
  }
});

test("Vineland tech help leads with the appointment requirement and respects new booking instructions", () => {
  const { event } = librarySignups.find(row => row.event.title === "One-on-One Tech Help");
  const result = polishReviewedEventCopy(event);
  assert.ok(result.description.startsWith("Appointments are required. To book a 30-minute session, visit Vineland Library or call 408-808-3000."));
  assert.doesNotMatch(result.description, /stop by/i);
  for (const change of [
    { registration: "none" },
    { description: event.description.replace("30-minute", "45-minute") },
    { description: event.description.replace("408-808-3000", "the front desk") },
    { description: event.description.replace("Appointments are required.", "Appointments are optional.") },
  ]) {
    const updated = { ...event, ...change };
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("library previews defer to changed times, audiences and booking guidance", () => {
  const listing = title => librarySignups.find(row => row.event.title === title).event;
  const craft = listing("Winter Crafts");
  const classOne = listing("Basic English Level 1");
  const steam = listing("Little Learners STEAM for Ages 3–5");
  for (const updated of [
    { ...craft, time: "9:00 AM" }, { ...craft, date: "2026-12-19" },
    { ...craft, description: craft.description.replace("No registration is required.", "Registration is required.") },
    { ...classOne, attendanceStatus: undefined, attendanceNote: undefined },
    { ...classOne, description: classOne.description.replace("Anh-Việt", "Anh-Pháp") },
    { ...steam, description: steam.description.replace("Parents must", "Parents may") },
  ]) assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

const clubsAndGames = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-clubs-and-games.json", import.meta.url)));
for (const { event, reviewed, cached = event.blurb, sourceDescription = event.description } of clubsAndGames) {
  test("preserve visit details for " + event.title + " at " + event.venue + " on " + event.date, () => {
    const expected = withLibraryDirections({ ...event, ...reviewed });
    const result = polishReviewedEventCopy(Object.freeze(event));
    assert.deepEqual(result, expected);
    assert.deepEqual(polishReviewedEventCopy(result), expected);
    assert.deepEqual(polishReviewedEventCopy({ ...result, blurb: cached }), expected);
    assert.deepEqual(polishReviewedEventCopy({
      ...event, description: polishDescription(sourceDescription), blurb: cached,
    }), expected);
    assert.equal(walkUpSupportedByEventText(result), walkUpSupportedByEventText(event));
    assert.equal(registrationFromInstructions(result.description), registrationFromInstructions(event.description));
    // If the detail page folds the description, the preview must contain it in full.
    if (result.blurb.startsWith(result.description.slice(0, 40))) {
      assert.ok(result.blurb.startsWith(result.description.replace(/\.$/, "")));
    }
    for (const change of [
      { source: "Another source" }, { title: "Another event" }, { venue: "Another venue" },
      { description: "The organizer revised the program." }, { blurb: "A different preview." },
    ]) {
      const revised = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(revised), withLibraryDirections(revised));
    }
  });
}

test("game previews require matching opponents, ticket terms and complete descriptions", () => {
  const { event: game } = clubsAndGames.find(row => row.event.source === "G League");
  const { event: kids } = clubsAndGames.find(row => row.event.title.startsWith("Cardinal Kids Day"));
  for (const revised of [
    { ...game, title: game.title.replace("Vipers", "Spurs") },
    { ...game, blurb: game.blurb.replace("Vipers", "Spurs") },
    { ...game, blurb: game.blurb + " Doors open at 6 p.m." },
    { ...game, description: game.description + " Fans can meet the team afterward." },
    { ...kids, costNote: undefined },
    { ...kids, costNote: kids.costNote.replace("two", "three") },
    { ...kids, description: kids.description.replace("eighth", "sixth") },
    { ...kids, blurb: kids.blurb.replace("two", "three") },
  ]) assert.deepEqual(polishReviewedEventCopy(revised), revised);
});

test("keep revised library age guidance, walk-in limits and supplies", () => {
  for (const [title, from, to] of [
    ["LEGO Engineering Club", "ages 5", "ages 6"],
    ["Pokémon Club", "recommended for", "restricted to"],
    ["Homework Help for Grades K-6", "Walk-ins are welcome as space allows.", "No walk-ins."],
    ["Homework Help for Grades K-5", "Basic school supplies will be provided.", "Bring your own supplies."],
    ["Teen Craft & Connect", "12–18", "13–17"],
    ["Friday Crafternoons", "All supplies are provided.", "Bring your own supplies."],
    ["Friday Crafternoons", "All supplies are provided.", "Not all supplies are provided."],
  ]) {
    const { event } = clubsAndGames.find(row => row.event.title === title);
    const revised = { ...event, description: event.description.replace(from, to) };
    assert.notEqual(revised.description, event.description);
    assert.deepEqual(polishReviewedEventCopy(revised), revised);
  }
});

const eventDetails = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-event-details.json", import.meta.url)));
for (const { event, cached, sourceDescription, reviewed } of eventDetails) {
  test("show details once for " + event.title + " at " + event.venue, () => {
    const expected = { ...event, ...(reviewed ?? { blurb: event.description }) };
    const result = polishReviewedEventCopy(Object.freeze(event));
    assert.deepEqual(result, expected);
    assert.deepEqual(polishReviewedEventCopy(result), expected);
    assert.deepEqual(polishReviewedEventCopy({ ...result, blurb: cached }), expected);
    assert.deepEqual(polishReviewedEventCopy({
      ...event, blurb: cached, description: polishDescription(sourceDescription ?? event.description),
      ...(event.attendanceNote ? { attendanceNote: polishAttendanceNote(event.attendanceNote) } : {}),
    }), expected);
    assert.ok(result.blurb === result.description || !result.blurb.startsWith(result.description.slice(0, 40)));
    assert.equal(walkUpSupportedByEventText(result), walkUpSupportedByEventText(event));
    assert.equal(registrationFromInstructions(result.description), registrationFromInstructions(event.description));
    const changes = [{ source: "Another publisher" }, { venue: "Another venue" }, { title: "Another program" },
      { description: "The organizer has updated the program." }];
    if (event.title.startsWith("Robotics Workshop")) {
      assert.equal((result.description + " " + result.attendanceNote).split("Participants need a signed waiver before taking part.").length, 2);
      changes.push({ attendanceNote: undefined }, { attendanceNote: "Waivers are optional." });
    } else {
      changes.push({ blurb: "A new preview." });
    }
    if (event.title.startsWith("ESL ")) {
      changes.push({ registration: "required" }, { attendanceStatus: "needs-confirmation" });
    }
    for (const change of changes) {
      const updated = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  });
}

test("day trip keeps the age, both fares and lunch terms unless the note covers all three", () => {
  const { event } = eventDetails.find(({ event }) => event.title.startsWith("The Nutcracker:"));
  const trip = polishReviewedEventCopy(event);
  assert.equal(trip.description, trip.blurb);
  assert.match(trip.attendanceNote, /For ages 50 and older\. \$111 for residents or \$139 for nonresidents\. Lunch is not included\./);
  for (const change of [
    { registration: undefined }, { attendanceNote: undefined },
    { attendanceNote: event.attendanceNote.replace("50 and older", "55 and older") },
    { attendanceNote: event.attendanceNote.replace("$111", "$115") },
    { description: event.description.replace("$139", "$149") },
    { description: event.description.replace("Lunch is not included.", "Lunch is included.") },
    { blurb: event.blurb.replace("50 or older", "55 or older") },
  ]) {
    const updated = { ...event, ...change };
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("revised meeting languages, registration and programs take priority over earlier previews", () => {
  for (const [venue, before, after] of [
    ["Berryessa Community Center", "Spanish, Mandarin, and Vietnamese", "Spanish and Vietnamese"],
    ["Southside Community Center", "Spanish and Vietnamese", "Spanish, Mandarin, and Vietnamese"],
    ["Los Altos Library", "No registration is required.", "Registration is required."],
    ["Central Park Library - Sycamore Room", "monthly", "weekly"],
    ["California Theatre", "100th", "101st"],
    ["Rancho San Antonio Preserve", "Nancy Weintraub", "Another naturalist"],
  ]) {
    const { event } = eventDetails.find(row => row.event.venue === venue);
    const updated = { ...event, description: event.description.replace(before, after) };
    assert.notEqual(updated.description, event.description);
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

const basketballLegoAndMarket = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-04-basketball-lego-and-market.json", import.meta.url)));
const libraryPreviews = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-library-previews.json", import.meta.url)));
for (const { event, preview, details = event.description } of libraryPreviews) {
  test("library preview keeps instructions visible once for " + event.title, () => {
    const expected = withLibraryDirections({ ...event, blurb: preview, description: details });
    const result = polishReviewedEventCopy(Object.freeze(event));
    assert.deepEqual(result, expected);
    assert.deepEqual(polishReviewedEventCopy(result), expected);
    assert.deepEqual(polishReviewedEventCopy({
      ...result, blurb: event.blurb, description: polishDescription(event.description),
      ...(event.attendanceNote ? { attendanceNote: polishAttendanceNote(event.attendanceNote) } : {}),
    }), expected);
    // A shared lead suppresses the description on the event page.
    assert.ok(preview === expected.description || !preview.startsWith(expected.description.slice(0, 40)));
    if (expected.description !== event.description) {
      assert.deepEqual(polishReviewedEventCopy({ ...result, blurb: event.blurb }), expected);
      assert.equal(registrationFromInstructions(expected.description), registrationFromInstructions(event.description));
    }
    assert.equal(walkUpSupportedByEventText(result), walkUpSupportedByEventText(event));
    const changes = [
      { source: "Other library" }, { venue: "Other branch" },
      { description: "New program details." }, { blurb: "Updated preview." },
    ];
    if (event.attendanceNote) changes.push({ attendanceNote: undefined }, { attendanceNote: "New instructions." });
    for (const change of changes) {
      const updated = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated));
    }
  });
}

test("the Milpitas book club lists reading and pickup instructions once and keeps the current meeting details", () => {
  const { event, preview, details } = libraryPreviews.find(row => row.event.title.includes("A Psalm for the Wild-Built"));
  const prior = { ...event, blurb: "Read the book before the discussion in the Milpitas Library auditorium." };
  const revised = { ...prior, description: prior.description.replace("January 11 at 7 PM", "January 18 at 6 PM") };
  const result = polishReviewedEventCopy(revised);
  assert.equal(result.blurb, preview);
  assert.equal(result.description, details.replace("January 11 at 7 PM", "January 18 at 6 PM"));
  assert.equal(result.description.split(event.attendanceNote).length, 2);
  const moved = { ...prior, description: prior.description.replace("Milpitas Library auditorium", "library conference room") };
  assert.deepEqual(polishReviewedEventCopy(moved), moved);
});

test("Palo Alto LEGO sessions explain what stays at the library on fresh and retained listings", () => {
  for (const title of ["LEGO Fridays!", "LEGO Tuesdays!"]) {
    const { event, preview, details } = libraryPreviews.find(row => row.event.title === title);
    const raw = basketballLegoAndMarket.cases.filter(row => row.events.some(e => e.title === title));
    const fresh = Object.fromEntries(raw.map(row => [row.field, row.refreshed]));
    const retained = { ...event, blurb: preview, description: event.description.slice(event.description.indexOf("Take a photo")) };
    const expected = { ...event, blurb: preview, description: details };
    assert.deepEqual(polishReviewedEventCopy({ ...event, ...fresh }), expected);
    assert.deepEqual(polishReviewedEventCopy(retained), expected);
    const changed = { ...retained, description: "You can take your creation home." };
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
});

test("library previews defer to revised access, locations and session details", () => {
  for (const [title, before, after] of [
    ["Locked in: Teen Finals Study Space!", "first floor", "second floor"],
    ["Dungeons & Dragons: Winter Campaign", "ages 13 and up", "ages 16 and up"],
    ["Dungeons & Dragons: Winter Campaign", "No registration is required.", "Registration is required."],
    ["LEGO Fridays!", "Take a photo of your creation before you leave it at the library.", "You can take your creation home."],
    ["Family Fun Night: Bingo & Prizes", "No registration required.", "Registration required."],
    ["Meditation with Sara", "about 30 minutes", "about 45 minutes"],
  ]) {
    const { event } = libraryPreviews.find(row => row.event.title === title);
    const updated = { ...event, description: event.description.replace(before, after) };
    assert.notEqual(updated.description, event.description);
    assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated));
  }
  const { event } = libraryPreviews.find(row => row.event.title === "Family Fun Night: Bingo & Prizes");
  assert.match(polishReviewedEventCopy({ ...event, description: event.description.replace("30 seats", "24 seats") }).blurb, /24 seats/);
  for (const title of ["Family Fun Night: Bingo & Prizes", "Dungeons & Dragons: Winter Campaign"]) {
    const { event: session } = libraryPreviews.find(row => row.event.title === title);
    for (const change of [{ registration: "required" }, { attendanceStatus: "needs-confirmation" }, { attendanceNote: "Sign up at the desk." }]) {
      const updated = { ...session, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated));
    }
  }
});

const visitDetails = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-visit-details.json", import.meta.url)));
for (const { event, refreshed, reviewed } of visitDetails) {
  test("cards and event pages keep visit details for " + event.title, () => {
    const input = { ...event, ...refreshed };
    const expected = { ...input, ...reviewed };
    const result = polishReviewedEventCopy(Object.freeze(input));
    assert.deepEqual(result, expected);
    assert.deepEqual(polishReviewedEventCopy(result), expected);
    assert.deepEqual(polishReviewedEventCopy({ ...result, blurb: refreshed.blurb }), expected);
    assert.deepEqual(polishReviewedEventCopy({ ...input, description: polishDescription(input.description) }), expected);
    assert.equal(walkUpSupportedByEventText(result), walkUpSupportedByEventText(input));
    assert.equal(registrationFromInstructions(result.description), registrationFromInstructions(input.description));

    // The event page folds descriptions that open with the preview's first 40 characters.
    if (input.blurb.startsWith(input.description.slice(0, 40))) {
      assert.ok(result.blurb === result.description || !result.blurb.startsWith(result.description.slice(0, 40)));
      assert.equal(result.description, input.description);
    }
    if (reviewed.description) assert.equal(result.description.split(event.attendanceNote).length, 2);
    const changes = [{ source: "Elsewhere" }, { description: "New program details." }];
    if (reviewed.description || event.source === "Environmental Volunteers") {
      changes.push({ attendanceNote: undefined }, { attendanceNote: "New instructions." });
    } else {
      changes.push({ blurb: "New preview." });
    }
    for (const change of changes) {
      const updated = { ...input, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  });
}

test("later attendance limits, appointment contacts and booking instructions take precedence", () => {
  const listing = title => {
    const { event, refreshed } = visitDetails.find(row => row.event.title === title);
    return { ...event, ...refreshed };
  };
  const help = listing("Tech Mentor: One-on-One Computer Help");
  const contact = help.description.replace("408-808-3075", "408-555-0100").replace("sarah.kishler@sjlibrary.org", "tech@example.org");
  const updated = polishReviewedEventCopy({ ...help, description: contact });
  assert.match(updated.description, /tech@example\.org or call 408-555-0100/);
  assert.equal(updated.description.match(/4:30/g).length, 1);
  for (const [title, before, after] of [
    [help.title, "4:30 p.m.", "4:15 p.m."],
    ["Mahjong Club", "Drop-ins are welcome if space is available.", "No drop-ins."],
    ["CEEF & CUSD Run for Great Schools 5K + Kids Dash", "ages 5", "ages 6"],
    ["Mini Makers", "No registration is required.", "Registration is required."],
    ["Baby Bouncers Lapsit for Prewalkers", "12 months", "10 months"],
    ["Free Disposal Day", "Bring proof of residency", "No proof of residency is needed"],
  ]) {
    const entry = listing(title);
    const changed = { ...entry, description: entry.description.replace(before, after) };
    assert.notEqual(changed.description, entry.description);
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
  const makers = listing("Mini Makers");
  assert.match(polishReviewedEventCopy({ ...makers, description: makers.description.replace("30 children", "24 children") }).blurb, /Up to 24 children/);
});

test("library previews defer to new activity details and keep instructions when the separate note changes", () => {
  for (const [title, before, after] of [
    ["Winter Holiday Celebration", "Bring your camera", "The library provides a camera"],
    ["Elf on the Bookshelf", "in a new spot", "in the same spot"],
    ["Milpitas Children's Chess Club", "must be able to play independently", "can learn from a volunteer"],
  ]) {
    const { event, refreshed } = visitDetails.find(row => row.event.title === title);
    const input = { ...event, ...refreshed };
    const description = input.description.replace(before, after);
    assert.notEqual(description, input.description);
    const changes = [{ description }, { attendanceNote: undefined }, { attendanceNote: "New instructions." }, { venue: "Other branch" }];
    if (title === "Milpitas Children's Chess Club") changes.push({ registration: "required" }, { registration: "full" });
    for (const change of changes) {
      const updated = { ...input, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  }
});

test("the bookstore workshop preview leads with the age in the supplied copy", () => {
  const event = {
    source: "Linden Tree Books", title: "Dried Flower Ornament Workshop, ages 8+", registration: "required",
    blurb: "Make a dried flower ornament in a hands-on workshop for kids ages 8 and up at the bookstore.",
  };
  const reviewed = { ...event, blurb: "Kids ages 8 and up can make an ornament with dried flowers at the bookstore." };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const older = { ...event, title: event.title.replace("8+", "10+"), blurb: event.blurb.replace("ages 8", "ages 10") };
  assert.deepEqual(polishReviewedEventCopy(older), { ...older, blurb: reviewed.blurb.replace("ages 8", "ages 10") });
  for (const change of [{ source: "Other" }, { blurb: "Make an ornament at the bookstore." }]) {
    const updated = { ...event, ...change };
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("the family AI preview names the activity only while the library describes it", () => {
  const event = {
    source: "San Jose Public Library", title: "AI Tech Night for Families", registration: "required",
    description: "Families will explore how artificial intelligence (AI) works and how people use it in everyday tools. " +
      "Together, they'll train a simple machine learning (ML) model, look for algorithmic bias, and discuss datasets, " +
      "digital safety, and responsible technology use. No programming experience is needed. The program is free, " +
      "and all materials are provided. Registration closes at midnight between December 16 and 17.",
    attendanceNote: "Registration closes at midnight between December 16 and 17.",
    blurb: "Try hands-on activities that show how artificial intelligence works, including how it is trained and where it appears in daily life.",
  };
  const reviewed = { ...event, blurb: "Families can train a simple machine learning model and see how everyday tools use AI." };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  for (const change of [
    { source: "Other" }, { title: "AI for Teachers" }, { blurb: "Explore AI with your family." },
    { description: "A librarian will demonstrate how to train a simple machine learning (ML) model." },
  ]) {
    const updated = { ...event, ...change };
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("cached San José reading previews keep the library's choice of volunteer or staff member", () => {
  for (const session of [
    {
      title: "Reading Buddies", venue: "Rose Garden Library",
      description: "Students in grades TK–3 can practice reading one-on-one with a trained volunteer or staff member.",
      blurb: "Pair up with a trained volunteer to read one-on-one and build reading confidence.",
    },
    {
      title: "Reading to Children", venue: "Joyce Ellington Library",
      description: "In this 30-minute session, a trained volunteer or library staff member reads to children.",
      blurb: "Bring your kids to a 30-minute reading session led by a trained volunteer at Joyce Ellington Library.",
    },
  ]) {
    const event = { source: "San Jose Public Library", ...session };
    const reviewed = polishReviewedEventCopy(event);
    assert.match(reviewed.blurb, /trained volunteer or staff member/);
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
    for (const change of [{ source: "Other" }, { description: "A trained volunteer reads." }, { blurb: "Read together." }]) {
      const updated = { ...event, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  }
});

test("the Kwanzaa exhibit blurb uses King Library's published center name after a cache hit", () => {
  const event = {
    source: "SJSU Events", title: "Kwanzaa: A Celebration of Culture and Tradition",
    venue: "King Library, AAACNA Studies Center, 5th Floor",
    blurb: "See a Kwanzaa exhibit on culture and tradition, shown in the African American Center studies space on the library's fifth floor.",
  };
  const reviewed = polishReviewedEventCopy(event);
  assert.match(reviewed.blurb, /AAACNA Studies Center/);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const updated = { ...event, blurb: "The exhibit explores community, family and heritage." };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

test("the Civic's revised title keeps Natalia Jiménez's accents, year and permalink", () => {
  const event = {
    date: "2027-02-14", source: "San Jose Theaters", title: "Natalia Jimenez - LA Jimenez 2027",
    blurb: "See Natalia Jiménez perform live at the San Jose Civic as part of her LA Jimenez 2027 show.",
  };
  const corrected = polishReviewedEventCopy(event);
  assert.equal(corrected.title, "Natalia Jiménez — La Jiménez 2027");
  assert.match(corrected.blurb, /La Jiménez 2027/);
  assert.equal(eventSlugBase(corrected), eventSlugBase(event));
  assert.deepEqual(polishReviewedEventCopy(corrected), corrected);
});

// Full before/after copy from the reviewed feed, not expectations constructed
// from the repair table. The original audit and incremental evening/night reviews
// retain complete source copy, attendance conditions, numbers and identifiers.
const fixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-29.json", import.meta.url)));
const eveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-29-evening.json", import.meta.url)));
const nightFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-29-night.json", import.meta.url)));
const morningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-30.json", import.meta.url)));
const refreshFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-30-morning.json", import.meta.url)));
const middayFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-30-midday.json", import.meta.url)));
const eveningRefreshFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-30-evening.json", import.meta.url)));
const nightRefreshFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-30-night.json", import.meta.url)));
const postRefreshFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-30-post-refresh.json", import.meta.url)));
const october31Fixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-31.json", import.meta.url)));
const storytimeFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-31-storytime.json", import.meta.url)));
const activitiesFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-31-activities.json", import.meta.url)));
const afternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-31-afternoon.json", import.meta.url)));
const lateAfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-31-late-afternoon.json", import.meta.url)));
const october31EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-31-evening.json", import.meta.url)));
const stampClubFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-31-stamp-club.json", import.meta.url)));
const makerStudioFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-31-maker-studio.json", import.meta.url)));
const accessibilityFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-10-31-accessibility.json", import.meta.url)));
const november1Fixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-01.json", import.meta.url)));
const november1PostFactCheckFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-01-post-fact-check.json", import.meta.url)));
const attendanceFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-01-attendance.json", import.meta.url)));
const volunteersFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-01-volunteers.json", import.meta.url)));
const newsletterFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-01-newsletter.json", import.meta.url)));
const afternoonRefreshFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-01-afternoon.json", import.meta.url)));
const november1EveningRefreshFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-01-evening.json", import.meta.url)));
const november2Fixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-02.json", import.meta.url)));
const november2OvernightFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-02-overnight.json", import.meta.url)));
const november2MorningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-02-morning.json", import.meta.url)));
const november2AfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-02-afternoon.json", import.meta.url)));
const november2EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-02-evening.json", import.meta.url)));
const november2NightFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-02-night.json", import.meta.url)));
const november2LateFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-02-late.json", import.meta.url)));
const november3Fixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-03.json", import.meta.url)));
const philosophyFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-03-philosophy.json", import.meta.url)));
const november3AfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-03-afternoon.json", import.meta.url)));
const november4OvernightFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-04-overnight.json", import.meta.url)));
const november4MorningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-04-morning.json", import.meta.url)));
const november4AttendanceFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-04-attendance.json", import.meta.url)));
const november4MiddayFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-04-midday.json", import.meta.url)));
const november4ClockFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-04-clock.json", import.meta.url)));
const november4AfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-04-afternoon.json", import.meta.url)));
const november4EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-04-evening.json", import.meta.url)));
const november4NightFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-04-night.json", import.meta.url)));
const november5BrandTitlesFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-05-brand-titles.json", import.meta.url)));
const november5MorningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-05-morning.json", import.meta.url)));
const november5MiddayFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-05-midday.json", import.meta.url)));
const november5AfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-05-afternoon.json", import.meta.url)));
const november5EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-05-evening.json", import.meta.url)));
const november5NightFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-05-night.json", import.meta.url)));
const november5LateFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-05-late.json", import.meta.url)));
const november6MorningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-06-morning.json", import.meta.url)));
const november6CasingFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-06-casing.json", import.meta.url)));
const november6MiddayFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-06-midday.json", import.meta.url)));
const november6AfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-06-afternoon.json", import.meta.url)));
const november6EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-06-evening.json", import.meta.url)));
const november7AfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-07-afternoon.json", import.meta.url)));
const november7MarkupFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-07-markup.json", import.meta.url)));
const november7EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-07-evening.json", import.meta.url)));
const november7LateFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-07-late.json", import.meta.url)));
const november8OvernightFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-08-overnight.json", import.meta.url)));
const november8MorningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-08-morning.json", import.meta.url)));
const november8AfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-08-afternoon.json", import.meta.url)));
const november8LibraryClarityFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-08-library-clarity.json", import.meta.url)));
const november8EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-08-evening.json", import.meta.url)));
const november8NightFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-08-night.json", import.meta.url)));
const november9MorningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-09-morning.json", import.meta.url)));
const november9PostRefreshFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-09-post-refresh.json", import.meta.url)));
const november9BilingualFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-09-bilingual.json", import.meta.url)));
const november9LegoFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-09-lego.json", import.meta.url)));
const november9MiddayFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-09-midday.json", import.meta.url)));
const november9PuzzleFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-09-puzzle.json", import.meta.url)));
const november9AfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-09-afternoon.json", import.meta.url)));
const november9EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-09-evening.json", import.meta.url)));
const audits = [fixture, eveningFixture, nightFixture, morningFixture, refreshFixture, middayFixture, eveningRefreshFixture, nightRefreshFixture, postRefreshFixture, october31Fixture, storytimeFixture, activitiesFixture, afternoonFixture, lateAfternoonFixture, october31EveningFixture, stampClubFixture, makerStudioFixture, accessibilityFixture, november1Fixture, november1PostFactCheckFixture, attendanceFixture, volunteersFixture, newsletterFixture, afternoonRefreshFixture, november1EveningRefreshFixture, november2Fixture, november2OvernightFixture, november2MorningFixture, november2AfternoonFixture, november2EveningFixture, november2NightFixture, november2LateFixture, november3Fixture, philosophyFixture, november3AfternoonFixture, november4OvernightFixture, november4MorningFixture, november4AttendanceFixture, november4MiddayFixture];
audits.push(november4ClockFixture, november4AfternoonFixture, november4EveningFixture, november4NightFixture);
audits.push(november5BrandTitlesFixture);
audits.push(november5MorningFixture);
audits.push(november5MiddayFixture);
audits.push(november5AfternoonFixture);
audits.push(november5EveningFixture);
audits.push(november5NightFixture);
audits.push(november5LateFixture);
audits.push(november6MorningFixture);
audits.push(november6CasingFixture);
audits.push(november6MiddayFixture);
audits.push(november6AfternoonFixture);
audits.push(november6EveningFixture);
audits.push(november7AfternoonFixture);
audits.push(november7MarkupFixture);
audits.push(november7EveningFixture);
audits.push(november7LateFixture);
audits.push(november8OvernightFixture);
audits.push(november8MorningFixture);
audits.push(november8AfternoonFixture);
audits.push(november8LibraryClarityFixture);
audits.push(november8EveningFixture);
audits.push(november8NightFixture);
audits.push(november9MorningFixture);
audits.push(november9PostRefreshFixture);
audits.push(november9BilingualFixture);
audits.push(november9LegoFixture);
audits.push(november9MiddayFixture);
audits.push(november9PuzzleFixture);
audits.push(november9AfternoonFixture);
audits.push(november9EveningFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-10-brand.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-10-compounds.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-10-punctuation.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-10-reading.json", import.meta.url))));
const november10AfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-10-afternoon.json", import.meta.url)));
audits.push(november10AfternoonFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-10-evening.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-10-night.json", import.meta.url))));
const november10LateNightFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-10-late-night.json", import.meta.url)));
audits.push(november10LateNightFixture);
const november11AttendanceFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-11-attendance.json", import.meta.url)));
audits.push(november11AttendanceFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-11-post-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-11-balloon-inflators.json", import.meta.url))));
const november12AfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-12-afternoon.json", import.meta.url)));
audits.push(november12AfternoonFixture);
const november12PostRefreshFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-12-post-refresh.json", import.meta.url)));
audits.push(november12PostRefreshFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-12-night.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-12-late-night.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-12-2330-refresh.json", import.meta.url))));
const november13AfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-13-afternoon.json", import.meta.url)));
audits.push(november13AfternoonFixture);
const november13EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-13-evening.json", import.meta.url)));
audits.push(november13EveningFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-14-evening.json", import.meta.url))));
const hicapFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-14-hicap.json", import.meta.url)));
audits.push(hicapFixture);
const november14NightFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-14-night.json", import.meta.url)));
audits.push(november14NightFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-15-morning.json", import.meta.url))));
const november15EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-15-evening.json", import.meta.url)));
audits.push(november15EveningFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-15-night.json", import.meta.url))));
const november16EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-16-evening.json", import.meta.url)));
audits.push(november16EveningFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-17-morning.json", import.meta.url))));
const november17AfternoonFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-17-afternoon.json", import.meta.url)));
audits.push(november17AfternoonFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-17-grpg.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-17-late-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-17-post-fact-check.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-17-night.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-18-overnight.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-18-book-discussions.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-18-afternoon.json", import.meta.url))));
const november18EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-18-evening.json", import.meta.url)));
audits.push(november18EveningFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-18-late-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-19-overnight.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-19-morning.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-19-scu.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-19-post-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-19-late-morning.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-19-japanese-storytime.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-19-afternoon-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-19-evening-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-19-storytime-entry.json", import.meta.url))));
const november19NightRefreshFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-19-night-refresh.json", import.meta.url)));
audits.push(november19NightRefreshFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-19-late-scu.json", import.meta.url))));
const branchBuddyFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-19-branch-buddy.json", import.meta.url)));
audits.push(branchBuddyFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-20-branch-buddy-clarity.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-20-campus-events.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-20-screenings-and-crafts.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-20-basketball-venue.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-20-library-and-wayv.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-20-library-lists.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-20-afternoon-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-20-tully-esl.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-20-edenvale-milpitas-santana.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-20-library-evening.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-21-library-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-21-midday.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-21-library-logistics.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-21-performers.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-21-library-clarity.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-21-los-altos-storytime.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-library-and-steinbeck.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-library-attendance.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-market-and-coffee.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-alviso-and-hillview.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-library-lists.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-library-eligibility-and-links.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-graphic-novel-club.json", import.meta.url))));
const paloAltoLibraryFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-palo-alto-library.json", import.meta.url)));
audits.push(paloAltoLibraryFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-library-sentences.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-library-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-waiver-and-volunteers.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-library-participation.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-22-library-and-saxophone.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-23-saratoga-holidays.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-23-library-capacity-and-playgroup.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-23-library-crafts-and-stem.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-23-registration-and-hours.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-23-dates-and-blurbs.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-23-library-listings.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-23-library-and-nightlife.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-23-winter-workshops-and-storytime.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-23-human-rights-day.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-23-evening-library.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-23-educational-park-esl.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-24-library-and-latin-jazz.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-24-exhibits.json", import.meta.url))));
const november24LibraryFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-24-library-afternoon.json", import.meta.url)));
audits.push(november24LibraryFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-24-library-evening.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-24-teenhq-makerspace.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-24-night-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-24-published-delta.json", import.meta.url))));
const libraryAndMarketFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-25-library-and-market.json", import.meta.url)));
audits.push(libraryAndMarketFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-25-afternoon-calendar.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-25-evening-calendar.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-25-saratoga.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-25-admission-and-welcome.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-morning-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-library-parking-and-volunteering.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-storytime-seating.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-library-eligibility-and-prices.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-museum-and-storytime.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-library-readers-and-eligibility.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-playgroups-and-photography.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-afternoon-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-printing-and-storytime.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-library-hours.json", import.meta.url))));
const bilingualStorytimeFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-bilingual-and-knitting.json", import.meta.url)));
audits.push(bilingualStorytimeFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-reading-and-music.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-knitting-and-trivia-blurbs.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-library-schedules.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-26-storytime-and-volunteer-credit.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-27-musical-theatre.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-27-library-storytime-and-help.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-27-stanford-listings.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-27-library-caregivers.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-27-event-descriptions.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-27-library-and-event-wording.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-27-library-activity-copy.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-27-girl-scout-activities.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-27-doctor-atomic.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-27-market-and-ticketmaster.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-28-exhibit-and-performances.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-28-stanford-meditation.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-28-map-center-exhibit.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-28-library-and-museum.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-28-storytime-and-volunteer-credit.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-28-library-and-percussion.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-28-library-and-improv.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-29-library-activities.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-29-holiday-party-and-blacksmith.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-29-calendar-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-29-afternoon-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-29-bascom-coloring.json", import.meta.url))));
const november29LibraryPickupFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-29-library-pickup-and-studios.json", import.meta.url)));
audits.push(november29LibraryPickupFixture);
const november29EveningLibraryFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-29-evening-library.json", import.meta.url)));
audits.push(november29EveningLibraryFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-29-cambrian-storytime.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-29-night-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-opera-scenes.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-library-titles.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-morning-library.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-library-help-and-storytime.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-santa-swift-and-book-talk.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-afternoon-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-december-listings.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-teen-center.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-library-services.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-evening-libraries.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-library-and-game-night.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-card-making-and-esl.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-library-clarity.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-craft-and-storytime.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-11-30-tully-library-notice.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-almaden-and-mahjong.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-west-valley-teens-reach.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-library-and-park-volunteers.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-citizenship-class.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-library-exhibits-and-steam.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-stanford-and-santana-row.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-holiday-and-campus.json", import.meta.url))));
const holidayEventsFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-holiday-events.json", import.meta.url)));
audits.push(holidayEventsFixture);
const libraryAndCampusFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-library-and-campus-copy.json", import.meta.url)));
audits.push(libraryAndCampusFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-library-and-stanford.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-santa-and-studio.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-poetry-recitals-and-library.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-hanukkah-and-baylands.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-holiday-train.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-santana-and-digital-literacy.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-workshop-schedule.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-01-library-session-copy.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-library-and-ornament.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-evergreen-booking.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-library-concerts.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-stargazing.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-mountain-view.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-library-descriptions.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-sunday-crafternoon.json", import.meta.url))));
const printingAndGamesFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-library-printing-and-games.json", import.meta.url)));
audits.push(printingAndGamesFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-post-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-concert-and-talks.json", import.meta.url))));

const december2EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-evening-refresh.json", import.meta.url)));
audits.push(december2EveningFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-campus-concerts.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-library-and-montalvo.json", import.meta.url))));
const interviewCoachingFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-interview-coaching.json", import.meta.url)));
audits.push(interviewCoachingFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-dance-and-wellness.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-03-study-space-and-concerts.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-03-morning-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-03-library-copy.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-03-library-descriptions.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-03-midmorning-refresh.json", import.meta.url))));
const holidayAndLibraryFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-03-holiday-and-library.json", import.meta.url)));
audits.push(holidayAndLibraryFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-03-theater-and-commissioning.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-03-carnatic-and-childrens-collections.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-03-library-schedules-and-author-talk.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-03-evening-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-04-pictures-at-an-exhibition.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-04-morning-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-04-library-workshops.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-04-reading-and-wine.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-04-afternoon-listings.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-04-counseling-and-printing.json", import.meta.url))));
audits.push(basketballLegoAndMarket);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-04-reading-meditation-and-workshops.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-04-playdates-ai-and-lacrosse.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-05-palo-alto-book-clubs.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-05-san-jose-library.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-05-library-attendance.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-05-pearl-avenue.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-05-microblocks.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-05-afternoon-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-05-basketball-and-homework.json", import.meta.url))));
const december5EveningFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-05-evening-refresh.json", import.meta.url)));
audits.push(december5EveningFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-05-santa-storytime.json", import.meta.url))));
const libraryAndWorshipFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-06-library-and-worship.json", import.meta.url)));
audits.push(libraryAndWorshipFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-06-recital-workshop-and-talk.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-06-morning-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-06-midday-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-06-stanford-game-night.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-06-library-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-06-storytime-volunteers-and-workshops.json", import.meta.url))));
const evergreenStorytimeFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-06-evergreen-storytime.json", import.meta.url)));
audits.push(evergreenStorytimeFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-06-daft-punk-night.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-06-lab-theatre-and-volunteers.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-07-prep-basketball-and-symphony.json", import.meta.url))));
const saratogaWinterConcertsFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-07-saratoga-winter-concerts.json", import.meta.url)));
audits.push(saratogaWinterConcertsFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-07-cookbook-swap-and-trl.json", import.meta.url))));
const concertsAndBasketballFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-07-concerts-and-basketball.json", import.meta.url)));
audits.push(concertsAndBasketballFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-07-onewe.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-07-wto-and-ticketmaster.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-07-afternoon-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-07-keplers-leadership.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-07-evening-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-07-migration-seminar.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-08-stage-and-basketball.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-08-library-descriptions.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-08-library-participation.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-08-drop-in-and-cupertino.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-08-cherry-springs.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-08-library-programs.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-08-teens-reach.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-08-evening-library-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-08-genealogy-lab.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-08-language-and-culture-swap.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-08-breakaway-bay-and-snowfall.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-language-chess-and-hiring.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-ballet-hiring-and-quartet.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-library-and-map-tour.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-library-appointments.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-seven-trees-mahjong.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-afternoon-copy.json", import.meta.url))));
const libraryTimeRanges = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-library-time-ranges.json", import.meta.url)));
audits.push(libraryTimeRanges);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-books-math-and-volunteering.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-gamble-garden.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-library-workshops-and-notices.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-library-and-campus-listings.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-library-class-descriptions.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-09-library-english-and-lego.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-10-chess-stem-and-raptors.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-10-library-class-and-printing.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-10-museum-listings.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-10-library-description-clarity.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-10-library-refresh-and-book-titles.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-10-library-crafts-and-pageturners.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-10-study-hall-and-nutcracker.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-10-evening-calendar.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-10-art-walk-and-nutcracker.json", import.meta.url))));
const storytimesAndHolidayRaffleFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-10-storytimes-and-holiday-raffle.json", import.meta.url)));
audits.push(storytimesAndHolidayRaffleFixture);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-library-signup-and-waitlist.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-campbell-dungeons-and-dragons.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-campbell-and-evergreen.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-milpitas-and-seven-trees.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-calabazas-alum-rock-and-santa-clara.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-los-altos-and-palo-alto.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-holiday-and-library-workshops.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-tutoring-voiceover-and-palo-alto.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-reading-partners.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-library-tech-and-activities.json", import.meta.url))));
const titlesAndProgramsFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-titles-and-programs.json", import.meta.url)));
audits.push(titlesAndProgramsFixture);
const craftsAndVolunteersFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-library-crafts-and-volunteers.json", import.meta.url)));
audits.push(craftsAndVolunteersFixture);
const libraryAndVolunteerFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-library-and-volunteer-notices.json", import.meta.url)));
audits.push(libraryAndVolunteerFixture);
const storytimeAndSignupFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-storytime-and-library-signup.json", import.meta.url)));
audits.push(storytimeAndSignupFixture);
const eveningRefreshDec11 = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-evening-refresh.json", import.meta.url)));
audits.push(eveningRefreshDec11);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-orcaslicer.json", import.meta.url))));
const libraryAndCampusWorkshops = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-library-and-campus-workshops.json", import.meta.url)));
audits.push(libraryAndCampusWorkshops);
const bookPickupAndWorkshops = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-book-pickup-and-workshops.json", import.meta.url)));
audits.push(bookPickupAndWorkshops);
const gardenAndLibrary = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-garden-and-library.json", import.meta.url)));
audits.push(gardenAndLibrary);
const concertsAndTickets = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-11-concerts-and-library-tickets.json", import.meta.url)));
audits.push(concertsAndTickets);
const trailsAndRegistration = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-trails-and-registration.json", import.meta.url)));
audits.push(trailsAndRegistration);
const accessibilityAndStorytime = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-accessibility-and-storytime.json", import.meta.url)));
audits.push(accessibilityAndStorytime);
const workshopsAndMeetings = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-workshops-and-meetings.json", import.meta.url)));
audits.push(workshopsAndMeetings);
const readingListsAndClasses = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-reading-lists-and-classes.json", import.meta.url)));
audits.push(readingListsAndClasses);
const clubsAndClasses = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-clubs-and-classes.json", import.meta.url)));
audits.push(clubsAndClasses);
const readingAndTechHelp = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-reading-and-tech-help.json", import.meta.url)));
audits.push(readingAndTechHelp);
const readingAndWorkshops = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-reading-and-workshops.json", import.meta.url)));
audits.push(readingAndWorkshops);
const libraryProgramsAndBookFair = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-library-programs-and-book-fair.json", import.meta.url)));
audits.push(libraryProgramsAndBookFair);
const bookClubAndHolidayEvents = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-book-club-and-holiday-events.json", import.meta.url)));
audits.push(bookClubAndHolidayEvents);
const storytimeAndSignups = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-storytime-and-signups.json", import.meta.url)));
audits.push(storytimeAndSignups);
const cupertinoAndClasses = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-cupertino-and-classes.json", import.meta.url)));
audits.push(cupertinoAndClasses);
const stageBooksAndMass = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-stage-books-and-mass.json", import.meta.url)));
audits.push(stageBooksAndMass);
const libraryWorkshopsAndSocial = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-library-workshops-and-social.json", import.meta.url)));
audits.push(libraryWorkshopsAndSocial);
const libraryAdmissionAndActivities = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-library-admission-and-activities.json", import.meta.url)));
audits.push(libraryAdmissionAndActivities);
const libraryRangesAndTourDates = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-library-ranges-and-tour-dates.json", import.meta.url)));
audits.push(libraryRangesAndTourDates);
const techHelpAndReading = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-tech-help-and-reading.json", import.meta.url)));
audits.push(techHelpAndReading);
const workshopsAndVolunteering = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-library-workshops-and-volunteering.json", import.meta.url)));
audits.push(workshopsAndVolunteering);
const libraryAttendanceAndWorkshops = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-library-attendance-and-workshops.json", import.meta.url)));
audits.push(libraryAttendanceAndWorkshops);
const performancesWorkshopsAndHours = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-performances-workshops-and-hours.json", import.meta.url)));
audits.push(performancesWorkshopsAndHours);
const ticketsStorytimesAndExhibits = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-tickets-storytimes-and-exhibits.json", import.meta.url)));
audits.push(ticketsStorytimesAndExhibits);
const presenterClaims = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-presenter-claims.json", import.meta.url)));
audits.push(presenterClaims);
const readingGroupsAndAdmission = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-reading-groups-and-admission.json", import.meta.url)));
audits.push(readingGroupsAndAdmission);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-trust.json", import.meta.url))));
const studySpacesAndCityPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-12-study-spaces-and-city-programs.json", import.meta.url)));
audits.push(studySpacesAndCityPrograms);
const gamesAndPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-games-and-programs.json", import.meta.url)));
audits.push(gamesAndPrograms);
const marketsAndStorytime = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-markets-and-storytime.json", import.meta.url)));
audits.push(marketsAndStorytime);
const libraryBooksAndGames = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-library-books-and-games.json", import.meta.url)));
audits.push(libraryBooksAndGames);
const campbellLibrary = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-campbell-library.json", import.meta.url)));
audits.push(campbellLibrary);
const screeningConcertAndBasketball = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-screening-concert-and-basketball.json", import.meta.url)));
audits.push(screeningConcertAndBasketball);
const craftsAndGames = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-crafts-and-games.json", import.meta.url)));
audits.push(craftsAndGames);
const storytimesCraftsAndFunRun = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-storytimes-crafts-and-fun-run.json", import.meta.url)));
audits.push(storytimesCraftsAndFunRun);
const libraryAndCommunityEvents = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-library-and-community-events.json", import.meta.url)));
audits.push(libraryAndCommunityEvents);
const libraryAndTenantHelp = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-library-and-tenant-help.json", import.meta.url)));
audits.push(libraryAndTenantHelp);
const libraryActivitiesAndHike = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-library-activities-and-hike.json", import.meta.url)));
audits.push(libraryActivitiesAndHike);
const keplersAndLibraryPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-keplers-and-library-programs.json", import.meta.url)));
audits.push(keplersAndLibraryPrograms);
const libraryCraftsAndFestival = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-library-crafts-and-festival.json", import.meta.url)));
audits.push(libraryCraftsAndFestival);
const holidayAndLibraryPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-holiday-and-library-programs.json", import.meta.url)));
audits.push(holidayAndLibraryPrograms);
const libraryBookingAndStorytimes = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-library-booking-and-storytimes.json", import.meta.url)));
audits.push(libraryBookingAndStorytimes);
const libraryClubsAndAttendance = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-library-clubs-and-attendance.json", import.meta.url)));
audits.push(libraryClubsAndAttendance);
const storytimeStudyAndShows = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-storytime-study-and-shows.json", import.meta.url)));
audits.push(storytimeStudyAndShows);
const libraryProgramsAndServices = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-library-programs-and-services.json", import.meta.url)));
audits.push(libraryProgramsAndServices);
const libraryAndShowDetails = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-library-and-show-details.json", import.meta.url)));
audits.push(libraryAndShowDetails);
const tutoringAndPerformances = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-tutoring-and-performances.json", import.meta.url)));
audits.push(tutoringAndPerformances);
const libraryAndConcertPreviews = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-library-and-concert-previews.json", import.meta.url)));
audits.push(libraryAndConcertPreviews);
const communityAndStage = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-13-community-and-stage.json", import.meta.url)));
audits.push(communityAndStage);
const bookTitlesAndPreviews = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-book-titles-and-previews.json", import.meta.url)));
audits.push(bookTitlesAndPreviews);
const festivalAndPerformances = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-festival-and-performances.json", import.meta.url)));
audits.push(festivalAndPerformances);
const booksShowsAndTutoring = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-books-shows-and-tutoring.json", import.meta.url)));
audits.push(booksShowsAndTutoring);
const libraryInstructionsAndStageTitles = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-library-instructions-and-stage-titles.json", import.meta.url)));
audits.push(libraryInstructionsAndStageTitles);
const matchupsAndReading = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-matchups-and-reading.json", import.meta.url)));
audits.push(matchupsAndReading);
const concertsAndLibraryClubs = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-concerts-and-library-clubs.json", import.meta.url)));
audits.push(concertsAndLibraryClubs);
const readingListsAndPerformances = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-reading-lists-and-performances.json", import.meta.url)));
audits.push(readingListsAndPerformances);
const storytimesAndPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-storytimes-and-programs.json", import.meta.url)));
audits.push(storytimesAndPrograms);
const volunteersClassesAndConcerts = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-volunteers-classes-and-concerts.json", import.meta.url)));
audits.push(volunteersClassesAndConcerts);
const storytimePanelAndSymphony = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-storytime-panel-and-symphony.json", import.meta.url)));
audits.push(storytimePanelAndSymphony);
const campusAndCommunity = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-campus-and-community.json", import.meta.url)));
audits.push(campusAndCommunity);
const libraryCraftsAndMeditation = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-library-crafts-and-meditation.json", import.meta.url)));
audits.push(libraryCraftsAndMeditation);
const campusLibraryAndHikes = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-campus-library-and-hikes.json", import.meta.url)));
audits.push(campusLibraryAndHikes);
const concertsAndLibraryWorkshops = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-concerts-and-library-workshops.json", import.meta.url)));
audits.push(concertsAndLibraryWorkshops);
const techHelpTrailsAndShows = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-tech-help-trails-and-shows.json", import.meta.url)));
audits.push(techHelpTrailsAndShows);
const almadenBooking = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-almaden-booking.json", import.meta.url)));
audits.push(almadenBooking);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-bellarmine.json", import.meta.url))));
const libraryNotes = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-library-notes.json", import.meta.url)));
audits.push(libraryNotes);
const libraryWorkshopsAndCupertino = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-library-workshops-and-cupertino.json", import.meta.url)));
audits.push(libraryWorkshopsAndCupertino);
const libraryProgramsAndRibbonCutting = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-library-programs-and-ribbon-cutting.json", import.meta.url)));
audits.push(libraryProgramsAndRibbonCutting);
const december14Evening = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-library-programs-shows-and-city-events.json", import.meta.url)));
audits.push(december14Evening);
const lateLibrary = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-late-library.json", import.meta.url)));
audits.push(lateLibrary);
const workshopSignup = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-14-workshop-signup.json", import.meta.url)));
audits.push(workshopSignup);
const readingPartnersSpanish = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-reading-partners-spanish.json", import.meta.url)));
audits.push(readingPartnersSpanish);
const vietnameseLibrary = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-vietnamese-library.json", import.meta.url)));
audits.push(vietnameseLibrary);
const libraryAndSportsBlurbs = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-library-and-sports-blurbs.json", import.meta.url)));
audits.push(libraryAndSportsBlurbs);
const libraryClasses = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-library-classes.json", import.meta.url)));
audits.push(libraryClasses);
const mitchellPark = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-mitchell-park.json", import.meta.url)));
audits.push(mitchellPark);
const librarySessions = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-library-sessions.json", import.meta.url)));
audits.push(librarySessions);
const classesAndPerformances = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-classes-and-performances.json", import.meta.url)));
audits.push(classesAndPerformances);
const libraryAndAuthorTalks = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-library-and-author-talks.json", import.meta.url)));
audits.push(libraryAndAuthorTalks);
const stadiumReadingAndMusic = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-stadium-reading-and-music.json", import.meta.url)));
audits.push(stadiumReadingAndMusic);
const libraryAppointmentsAndCrafts = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-library-appointments-and-crafts.json", import.meta.url)));
audits.push(libraryAppointmentsAndCrafts);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-hillview-and-seven-trees.json", import.meta.url))));
const libraryAndHolidayListings = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-library-and-holiday-listings.json", import.meta.url)));
audits.push(libraryAndHolidayListings);
const libraryCleanupAndExpo = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-library-cleanup-and-expo.json", import.meta.url)));
audits.push(libraryCleanupAndExpo);
const libraryCraftsAndHolidays = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-library-crafts-and-holidays.json", import.meta.url)));
audits.push(libraryCraftsAndHolidays);
const libraryDatesAndShows = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-library-dates-and-shows.json", import.meta.url)));
audits.push(libraryDatesAndShows);
const studySchedulesAndMarket = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-study-schedules-and-market.json", import.meta.url)));
audits.push(studySchedulesAndMarket);
const robotAuthorAndStage = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-robot-author-and-stage.json", import.meta.url)));
audits.push(robotAuthorAndStage);
const civicComedy = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-civic-comedy.json", import.meta.url)));
audits.push(civicComedy);
const libraryAndHolidayEvents = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-library-and-holiday-events.json", import.meta.url)));
audits.push(libraryAndHolidayEvents);
const craftsAndHolidayShows = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-crafts-and-holiday-shows.json", import.meta.url)));
audits.push(craftsAndHolidayShows);
const libraryRegistrationAndRanges = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-library-registration-and-ranges.json", import.meta.url)));
audits.push(libraryRegistrationAndRanges);
const printingAndYarn = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-15-printing-and-yarn.json", import.meta.url)));
audits.push(printingAndYarn);
const bascomVolunteers = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-bascom-volunteers.json", import.meta.url)));
audits.push(bascomVolunteers);
const willowGlenReading = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-willow-glen-reading.json", import.meta.url)));
audits.push(willowGlenReading);
const attendanceNotes = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-attendance-notes.json", import.meta.url)));
audits.push(attendanceNotes);
const libraryInstructions = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-library-instructions.json", import.meta.url)));
audits.push(libraryInstructions);
const volunteersAndShows = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-volunteers-and-shows.json", import.meta.url)));
audits.push(volunteersAndShows);
const libraryAndRitz = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-library-and-ritz.json", import.meta.url)));
audits.push(libraryAndRitz);
const libraryCraftsAndBooks = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-library-crafts-and-books.json", import.meta.url)));
audits.push(libraryCraftsAndBooks);
const libraryAndHolidayPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-library-and-holiday-programs.json", import.meta.url)));
audits.push(libraryAndHolidayPrograms);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-16-winter-playdates.json", import.meta.url))));
const museumPrograms = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-17-museum-programs.json", import.meta.url)));
audits.push(museumPrograms);
audits.push(libraryDirections, december18Sessions, libraryNamesAndRooms, libraryAndGardenInstructions);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-library-materials.json", import.meta.url))));
audits.push(sanJoseLibraryDetails, librarySuppliesAndAdmission);
const hillviewWorkshop = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-hillview-workshop.json", import.meta.url)));
audits.push(hillviewWorkshop);
audits.push(countyLibraryDetails);
audits.push(printingAndWorkshops);
// Replay the new spelling separately for older captures of the same title.
audits.push({ cases: afternoonRefreshListings.filter(row => row.reviewed.title).map(({ event, reviewed }) => ({
  source: event.source, field: "title", refreshed: event.title, reviewed: reviewed.title,
  events: [{ id: event.id, title: event.title, url: event.url }],
})) });

test("library workshop copy follows new print limits, ages and signup instructions", () => {
  for (const [title, original, update] of [
    ["3D Printing One-on-One Appointment", "Registration is required.", "Registration is optional."],
    ["STEM Fun: Builders Club", "ages 5 and up", "ages 7 and up"],
    ["Everyone Can Code: Sphero Robot Maze", "Registration required.", "Registration opens next week."],
  ]) {
    const { source, events, refreshed } = printingAndWorkshops.cases.find(row => row.events[0].title === title);
    const changed = { ...events[0], source, description: refreshed.replace(original, update) };
    assert.notEqual(changed.description, refreshed);
    assert.deepEqual(polishReviewedEventCopy(changed), withLibraryDirections(changed));
  }
  const studio = printingAndWorkshops.cases.find(row => row.events[0].title === "TeenHQ MakerSpace Studio");
  const changeTotal = text => text.replace("exceed 6.5 hours", "exceed 8 hours");
  const event = { ...studio.events[0], source: studio.source, description: changeTotal(studio.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: changeTotal(studio.reviewed) });
});

test("county library edits keep revised accommodation deadlines, age guidance and sponsors", () => {
  const find = title => countyLibraryDetails.cases.find(row => row.events[0].title.startsWith(title));
  const campaign = find("Dungeons & Dragons");
  const original = audits.flatMap(audit => audit.cases).find(row => row.refreshed.startsWith("We're hosting a campaign!"));
  const updated = original.refreshed.replace("(e.g., ASL)", "(ex. ASL)").replace("7+ days", "10+ days");
  const input = { source: campaign.source, description: polishDescription(updated) };
  assert.deepEqual(polishReviewedEventCopy(input), { ...input, description: campaign.reviewed.replace("7 days", "10 days") });

  const storytime = find("Ride the Waves");
  const revise = text => text.replace("K–2 (ages 5–8)", "K–3 (ages 5–9)").replace("gal_and_the_ocean_waves", "new_book");
  const event = { source: storytime.source, description: revise(storytime.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(storytime.reviewed) });

  const club = find("Adult Book Discussion");
  const newSponsor = { source: club.source, description: club.refreshed.replace("The Friends of the Cupertino Library", "a local bookstore") };
  assert.deepEqual(polishReviewedEventCopy(newSponsor), newSponsor);
});

test("Village Square's sponsor credit follows the holiday wording change on the first pass", () => {
  const { source, events, refreshed, reviewed } = librarySuppliesAndAdmission.cases.find(row => row.events[0].venue === "Village Square Library");
  const description = refreshed.replace("the library's Winter Holidays and Christmas celebrations.", "our Winter Holidays and Christmas celebrations at the library.");
  const event = { ...events[0], source, description: polishDescription(description) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: reviewed });
});

test("Hillview's Word and Excel sessions keep new hours and signup instructions", () => {
  const [{ source, events, refreshed, reviewed }] = hillviewWorkshop.cases;
  const event = { ...events[0], source, description: refreshed };
  const other = { ...event, source: "Another library" };
  assert.deepEqual(polishReviewedEventCopy(other), other);
  assert.equal(walkUpSupportedByEventText(polishReviewedEventCopy(event)), true);
  const updated = text => text.replaceAll("4:00", "4:15");
  const changed = { ...event, description: updated(refreshed).split("No registration")[0] + "Registration required." };
  assert.deepEqual(polishReviewedEventCopy(changed), {
    ...changed, description: updated(reviewed).split("Both sessions")[0] + "Registration required.",
  });
});

// The admission tests replay one newsletter description per museum event.
// Exercise the title separately, using the same captured occurrence.
const jackFrost = museumPrograms.cases.find(row => row.events[0].title.includes("Here Comes Jack Frost"));
audits.push({ cases: [{
  source: jackFrost.source, events: jackFrost.events, field: "title",
  refreshed: jackFrost.events[0].title, reviewed: "All-Ages Storytime: Here Comes Jack Frost",
}] });

test("Gatorbotics credits Castilleja School and promises only the prototype the library describes", () => {
  const { event, reviewed } = storytimesAndShows.find(row => row.event.title.startsWith("Gatorbotics:"));
  const original = libraryAndHolidayPrograms.cases.filter(row => row.events.some(e => e.url === event.url));
  const raw = Object.fromEntries(original.map(row => [row.field, row.refreshed]));
  assert.match(raw.description, /Castilleja High School/);
  const result = polishReviewedEventCopy({ ...event, ...raw });
  assert.match(result.description, /Gatorbotics, Castilleja School's competitive robotics team/);
  assert.match(result.blurb, /build a prototype\./);
  assert.deepEqual(result, { ...event, ...reviewed });
  const retained = {
    ...result, description: result.description.replace("Castilleja School", "Castilleja High School"),
    blurb: result.blurb.replace("a prototype", "a robotics prototype"),
  };
  assert.deepEqual(polishReviewedEventCopy(retained), result);
});

test("library and holiday edits preserve signup instructions, URLs and other publishers' copy", () => {
  for (const { events, source, field, refreshed, reviewed, requiresText } of libraryAndHolidayPrograms.cases) {
    for (const occurrence of events) {
      const event = { ...occurrence, source, [field]: refreshed };
      const other = { ...event, source: "Another publisher" };
      assert.deepEqual(polishReviewedEventCopy(other), other);
      const next = polishReviewedEventCopy(event);
      assert.deepEqual(next, withLibraryDirections({ ...event, [field]: reviewed }));
      assert.equal(eventSlugBase(next), eventSlugBase(event));
      assert.equal(registrationFromInstructions(next.description), registrationFromInstructions(event.description));
      assert.equal(walkUpSupportedByEventText(next), walkUpSupportedByEventText(event));
      if (requiresText) {
        const changed = { ...event, [requiresText.field]: "The organizer will announce details on Friday." };
        assert.deepEqual(polishReviewedEventCopy(changed), changed);
      }
    }
  }
});

test("the gravity workshop retains revised signup times, capacity and phone numbers", () => {
  const row = libraryAndHolidayPrograms.cases.find(item => item.refreshed.includes("affects of gravity"));
  const revise = text => text.replace("30 minutes", "45 minutes").replace("20 seats", "18 seats")
    .replace("408-808-3052", "408-555-0167");
  const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(row.reviewed) });
});

test("copy edits stay with the publisher and preserve signup and ticket instructions", () => {
  for (const row of libraryCraftsAndBooks.cases) {
    const { source, field, refreshed, reviewed } = row;
    const event = { ...row.events[0], source, [field]: refreshed };
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
    const result = polishReviewedEventCopy(event);
    assert.equal(registrationFromInstructions(result.description), registrationFromInstructions(event.description));
    assert.equal(walkUpSupportedByEventText(result), walkUpSupportedByEventText(event));
    if (row.requiresText) {
      assert.equal(reviewed.split(event.attendanceNote).length, 2);
      for (const change of [
        { attendanceNote: undefined }, { attendanceNote: event.attendanceNote.replace("30 minutes", "15 minutes") },
        { description: refreshed.replace("30 minutes", "45 minutes") }, { venue: "Another branch" },
      ]) {
        const changed = { ...event, ...change };
        assert.deepEqual(polishReviewedEventCopy(changed), changed);
      }
    }
  }
});

test("library and bookstore descriptions follow revised ages, hours, quantities and enrollment terms", () => {
  for (const [title, revise] of [
    ["Volunteer Away Your Fines", text => text.replace("$20", "$25").replace("60-minute", "90-minute").replace("13", "14")],
    ["Santa and Mrs. Claus Visit the Library", text => text.replace("4 p.m.", "4:15 p.m.")
      .replace("Admission is free. No registration is required.", "Free. No registration required.")
      .replace("No registration required.", "Registration required.")],
    ["Dried Flower Ornament Workshop, ages 8+", text => text.replace("2–3", "3–4").replace("8+", "9+").replace("ages 8 and up", "ages 9 and up")],
    ["Family Storytime", text => text.replace("10:30 AM", "11:00 AM").replace("older than 2", "older than 3")],
    ["Play & Learn with Dash Bots", text => text.replace("6-12", "7-13").replace("6–12", "7–13")],
    ["Adult Craftivities", text => text.replace('6"x6"', '8"x8"').replace("6 by 6", "8 by 8")],
  ]) {
    const row = libraryCraftsAndBooks.cases.find(item => item.field === "description" && item.events[0].title === title);
    const changed = { ...row.events[0], source: row.source, description: revise(row.refreshed) };
    assert.notEqual(changed.description, row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(changed), { ...changed, description: revise(latestReviewedCopy(row)) });
  }
});

test("Milpitas Library's January 14 storytime uses the series preview without losing the end-time warning", () => {
  const { event, reviewed, verified, cached } = workshopDetails.find(row => row.event.title === "Preschool Storytime for Ages 3–5");
  const rows = eveningRefreshDec11.cases.filter(row => row.events[0].id === "sccl-6b05d52b614b8b0045f9f202");
  const session = { ...event, ...rows[0].events[0], title: event.title };
  const raw = { ...session, ...Object.fromEntries(rows.map(row => [row.field, row.refreshed])) };
  const expected = { ...session, ...verified, ...reviewed };
  const publish = input => polishReviewedEventCopy(applyVerifiedEventFacts(input));
  assert.deepEqual(publish({ ...raw, description: polishDescription(raw.description) }), expected);
  assert.deepEqual(publish(session), expected);
  assert.deepEqual(publish({ ...expected, blurb: cached }), expected);
  assert.deepEqual(publish(expected), expected);
  for (const change of [
    { date: "2027-01-28" }, { time: "5:30 PM" }, { registration: "required" },
    { description: session.description.replace("3, 4, and 5", "4 and 5") },
  ]) {
    const updated = { ...session, ...verified, ...change };
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("Spring of Play keeps the Tuesday storytime copy and April 6 time warning on refresh", () => {
  const { event, reviewed } = marketsAndPrograms.find(row => row.event.venue === "Children's Library"
    && row.event.title === "Family Storytime");
  const { refreshed } = libraryCraftsAndBooks.cases.find(row => row.field === "description"
    && row.events[0].title === event.title && row.source === event.source);
  const spring = {
    ...event, title: "Spring of Play: Family Storytime", date: "2027-04-06", timeNotice: "Check time",
    id: "paloalto-6b22e664d077fa5312412f8f", url: "https://paloalto.bibliocommons.com/events/6b22e664d077fa5312412f8f",
  };
  const expected = { ...spring, ...reviewed };
  const { attendanceNote, attendanceStatus, timeNotice, ...raw } = spring;
  assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts({ ...raw, description: refreshed })), expected);
  assert.deepEqual(polishReviewedEventCopy(spring), expected);
  assert.deepEqual(polishReviewedEventCopy({ ...expected, blurb: spring.blurb }), expected);
  for (const change of [
    { date: "2027-04-13" }, { time: "10:30 AM" }, { attendanceStatus: undefined },
    { description: spring.description.replace("older than 2", "older than 3") },
  ]) {
    const updated = { ...spring, ...change };
    assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated));
  }
});

test("Ritz previews leave matching age and ID rules in one place on cards and detail pages", () => {
  for (const { event, refreshed, reviewed } of libraryAndRitz.admission) {
    const input = { ...event, ...refreshed };
    const output = { ...event, ...reviewed };
    const original = structuredClone(input);
    const age = event.attendanceNote.match(/\d+/)[0];
    const changedAge = age === "18" ? "21" : "18";
    const raw = "You must be " + age + " or older and show valid ID that proves your age to get in.";
    assert.deepEqual(polishReviewedEventCopy({ ...input, description: polishDescription(raw) }), output);
    assert.deepEqual(polishReviewedEventCopy(input), output);
    assert.deepEqual(input, original);
    assert.deepEqual(polishReviewedEventCopy(output), output);
    assert.equal(output.description, event.attendanceNote);
    assert.doesNotMatch(output.blurb, /\b(?:18|21|ID)\b/);
    for (const change of [
      { source: "Another publisher" }, { venue: "Elsewhere" }, { attendanceNote: undefined },
      { attendanceNote: event.attendanceNote.replace(age, changedAge) },
      { attendanceNote: event.attendanceNote + " Bring a passport." },
      { description: refreshed.description.replace(age, changedAge) },
      { description: refreshed.description + " Doors open at 7 PM." },
      { blurb: refreshed.blurb.replace(age, changedAge) },
    ]) {
      const changed = { ...input, ...change };
      assert.deepEqual(polishReviewedEventCopy(changed), changed);
    }
  }
});

test("library copy keeps revised counseling and activity details", () => {
  const [counseling, family] = libraryAndRitz.cases;
  const revised = counseling.refreshed.replace("350-3288", "555-0101").replace("8 AM", "9 AM");
  const updated = polishReviewedEventCopy({ source: counseling.source, description: revised });
  assert.equal(updated.description, counseling.reviewed.replace("350-3288", "555-0101").replace("8 AM", "9 AM"));
  for (const [row, oldText, newText] of [
    [counseling, "explain your Medicare and Medi-Cal options", "explain the enrollment process"],
    [family, "ages 4 and up", "ages 5 and up"],
    [family, "ages 8 and up", "ages 9 and up"],
  ]) {
    const changed = { source: row.source, description: row.refreshed.replace(oldText, newText) };
    assert.notEqual(changed.description, row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
});

test("the shorter Max Amini announcement omits the old show count and keeps later ticket details", () => {
  const row = volunteersAndShows.cases.find(item => item.field === "description");
  const suffix = " Tickets cost $40.";
  const reviewed = polishReviewedEventCopy({ source: row.source, description: row.refreshed + suffix });
  assert.equal(reviewed.description, row.reviewed + suffix);
  assert.doesNotMatch(reviewed.description, /two shows/);
});

test("overlapping park and library directions are shortened only alongside the matching note", () => {
  for (const { source, events, refreshed, reviewed } of volunteersAndShows.paired) {
    for (const event of events) {
      const input = { source, ...event, ...refreshed };
      const output = withLibraryDirections({ source, ...event, ...reviewed });
      assert.deepEqual(polishReviewedEventCopy(input), output);
      assert.deepEqual(polishReviewedEventCopy(output), output);
      for (const change of [{ attendanceNote: undefined }, { source: "Elsewhere" },
        { attendanceNote: event.attendanceNote + " Check in early." }]) {
        const updated = { ...input, ...change };
        assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated));
      }
      if (source === "Guadalupe River Park Conservancy") {
        for (const text of ["age 15", event.venue + ". See the registration form"]) {
          const revised = { ...input, description: refreshed.description.replace(text, "updated") };
          assert.deepEqual(polishReviewedEventCopy(revised), withLibraryDirections(revised));
        }
        assert.match(output.description, /Park at 438 Coleman Ave\., San Jose, CA 95110\./);
        assert.ok(output.attendanceNote.includes("Meet at the " + event.venue + "."));
        assert.match(output.attendanceNote, /age 15 and younger/);
      }
    }
  }
});

test("library directions appear once on the detail page without replacing changed instructions", () => {
  for (const row of libraryInstructions.cases) {
    const event = { ...row.events[0], source: row.source, description: row.refreshed };
    const reviewed = polishReviewedEventCopy(event);
    assert.deepEqual(reviewed, withLibraryDirections({ ...event, description: row.reviewed }));
    assert.equal(reviewed.description.split(event.attendanceNote).length, 2);
    for (const attendanceNote of [undefined, "Meet upstairs.", event.attendanceNote + " Meet upstairs."]) {
      const changed = { ...event, attendanceNote };
      assert.deepEqual(polishReviewedEventCopy(changed), withLibraryDirections(changed));
    }
  }
});

test("Pearl Avenue and Almaden keep full pickup warnings and contacts even when the two fields differ", () => {
  for (const { event, refreshed, reviewed } of libraryInstructions.paired) {
    const before = { ...event, description: refreshed };
    const after = withLibraryDirections({ ...event, description: reviewed });
    assert.deepEqual(polishReviewedEventCopy(before), after);
    assert.deepEqual(polishReviewedEventCopy(after), after);
    const detail = after.description + " " + after.attendanceNote;
    if (event.venue === "Pearl Avenue Library") {
      assert.equal(detail.match(/50 participants/g).length, 1);
      assert.match(detail, /when the library opens.*30 minutes before storytime.*Confirm the pickup time/);
    } else {
      assert.equal(detail.match(/808-3040/g).length, 1);
      assert.equal(detail.match(/ab\.sjpl@sjlibrary\.org/g).length, 1);
      assert.match(detail, /by appointment only.*Confirm session length and how often/);
    }
    const changed = text => text?.replace("50 participants", "40 participants").replace("808-3040", "555-0100");
    for (const change of [{ attendanceNote: undefined }, { attendanceNote: changed(event.attendanceNote) },
      { description: changed(refreshed) }, { source: "Another library" }]) {
      const updated = { ...before, ...change };
      assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated));
    }
  }
});

test("Calabazas keeps the monthly print limit once and preserves the registration notice", () => {
  const row = attendanceNotes.cases.find(item => item.field === "description");
  const event = { ...row.events[0], source: row.source, description: row.refreshed };
  const reviewed = { ...event, description: row.reviewed };
  assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(event)), reviewed);
  assert.match(reviewed.attendanceNote, /^One appointment per month per person\. Registration closed on December 15\.$/);
  assert.doesNotMatch(reviewed.description, /appointment per month/);
  for (const change of [
    { attendanceNote: undefined },
    { attendanceNote: "One appointment per week per person." },
    { description: event.description.replace("one appointment", "two appointments") },
    { source: "Another publisher" },
  ]) {
    const updated = { ...event, ...change };
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("Calabazas ticket notes follow updated pickup times only when the instructions agree", () => {
  for (const row of attendanceNotes.cases.filter(item => item.field === "attendanceNote" && item.events[0].venue === "Calabazas Library")) {
    const later = text => text.replace("30 minutes", "15 minutes");
    const event = { ...row.events[0], source: row.source, attendanceNote: later(row.refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), event);
    const updated = { ...event, description: later(event.description) };
    assert.deepEqual(polishReviewedEventCopy(updated), { ...updated, attendanceNote: later(row.reviewed) });
    assert.ok(updated.description.includes(later(row.reviewed)));
  }
});

test("library class and book club instructions agree on cards and detail pages", () => {
  for (const { event, refreshed, reviewed } of attendanceNotes.paired) {
    const expected = withLibraryDirections({ ...event, ...reviewed });
    assert.ok(reviewed.description.includes(reviewed.attendanceNote));
    for (const copy of [refreshed, reviewed]) {
      const listing = { ...event, description: polishDescription(copy.description), attendanceNote: polishAttendanceNote(copy.attendanceNote) };
      assert.deepEqual(polishReviewedEventCopy(listing), expected);
    }
    const other = { ...event, ...refreshed, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
    const updated = { ...event, ...refreshed, attendanceNote: "Registration is optional. Pick up materials at the front desk." };
    assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated));
  }
});

test("Willow Glen reading copy consolidates matching grades and preserves the caregiver rule", () => {
  const [row] = willowGlenReading.cases;
  const event = { ...row.events[0], source: row.source, description: row.refreshed };
  const extra = " Please bring a book.";
  assert.deepEqual(polishReviewedEventCopy({ ...event, description: row.refreshed + extra }),
    { ...event, description: row.reviewed + extra });
  for (const change of [
    { description: row.refreshed.replace("K–3", "K–4") },
    { description: row.refreshed.replace("3rd grade", "2nd grade") },
    { source: "Other" },
  ]) {
    const updated = { ...event, ...change };
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("Bascom's volunteer credit keeps the current rate, age rule and any new instructions", () => {
  const [description, blurb] = bascomVolunteers.cases;
  const revise = text => text.replace("$20", "$12.50").replace("under 15", "under 16");
  const note = " Bring your library card.";
  const event = {
    ...description.events[0], source: description.source,
    description: polishDescription(revise(description.refreshed) + note), blurb: revise(blurb.refreshed),
  };
  const expected = { ...event, description: revise(description.reviewed) + note, blurb: revise(blurb.reviewed) };
  assert.deepEqual(polishReviewedEventCopy(event), expected);
  assert.deepEqual(polishReviewedEventCopy(expected), expected);
});

test("West Valley printing keeps revised hours, file deadlines and print limits when registration changes", () => {
  const row = printingAndYarn.cases.find(row => row.field === "description");
  const revise = text => text.replace("12:30", "1:15").replace("2:30", "3:15")
    .replace("Thursday", "Wednesday").replace("wvmail@", "newdesk@")
    .replace("30 min", "45 min").replace("60 grams", "70 grams");
  const event = { ...row.events[0], source: row.source, registration: "required", description: polishDescription(revise(row.refreshed)) };
  const expected = withLibraryDirections({ ...event, description: revise(row.reviewed) });
  assert.deepEqual(polishReviewedEventCopy(event), expected);
  assert.deepEqual(polishReviewedEventCopy(expected), expected);
});

test("library title punctuation preserves event links and registration details", () => {
  for (const row of libraryRegistrationAndRanges.cases.filter(row => row.field === "title")) {
    const event = { ...row.events[0], source: row.source, title: cleanTitle(row.refreshed) };
    const verified = applyVerifiedEventFacts(event);
    const edited = polishReviewedEventCopy(verified);
    assert.deepEqual(edited, { ...verified, title: row.reviewed });
    assert.equal(eventSlugBase(edited), eventSlugBase(event));
    assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(edited)), edited);
  }
});

test("library directions and ranges survive retained copy and keep later source details", () => {
  for (const { source, field, before, after } of libraryRegistrationAndRanges.priorPhraseEdits) {
    const revise = text => text.replace("5-17", "6-16").replace("5–17", "6–16")
      .replace("3-6", "4-7").replace("3–6", "4–7").replace("2 days", "3 days");
    const suffix = " Email staff@example.org by January 7.";
    const event = { source, [field]: revise(before) + suffix };
    const edited = { ...event, [field]: revise(after) + suffix };
    assert.deepEqual(polishReviewedEventCopy(event), edited);
    assert.deepEqual(polishReviewedEventCopy(edited), edited);
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
  }
});

test("the museum party keeps the newsletter's capitalization, permalink and admission details", () => {
  const row = craftsAndHolidayShows.cases.find(row => row.field === "title");
  const event = { ...row.events[0], source: row.source, city: "san-jose", title: cleanTitle(row.sourceText) };
  const verified = applyVerifiedEventFacts(event);
  const edited = polishReviewedEventCopy(verified);
  assert.equal(edited.title, row.sourceText);
  assert.equal(eventSlugBase(edited), eventSlugBase(event));
  assert.deepEqual(edited, { ...verified, title: row.reviewed });
  assert.deepEqual(applyVerifiedEventFacts({ ...event, title: edited.title }), edited);
});

test("library copy follows updated volunteer credit, session length and accommodation deadlines", () => {
  for (const [before, after] of [["$20", "$15"], ["30-minute", "45-minute"], ["7 days", "10 days"]]) {
    const row = craftsAndHolidayShows.cases.find(row => row.refreshed.includes(before));
    const updated = { source: row.source, [row.field]: row.refreshed.replace(before, after) };
    assert.deepEqual(polishReviewedEventCopy(updated), { ...updated, [row.field]: row.reviewed.replace(before, after) });
  }
});

test("chair yoga keeps the dates from each listing when a series introduction follows", () => {
  const schedules = libraryAndHolidayEvents.cases.filter(row => row.refreshed.includes("Here are the dates for"));
  assert.equal(schedules.length, 2);
  for (const row of schedules) {
    const revise = text => text.replace("November 6", "November 13").replace("150 free events", "175 free events");
    const original = { source: row.source, description: revise(row.refreshed) };
    assert.deepEqual(polishReviewedEventCopy(original), { ...original, description: revise(row.reviewed) });
  }
});

test("Family STEAM mentions pickup once and keeps the capacity warning when both fields agree", () => {
  const { event, reviewed } = libraryAndHolidayEvents.familyTickets;
  const ages = libraryAndRitz.priorPhraseEdits.find(edit => edit.before.startsWith("Recommended for ages"));
  const next = polishReviewedEventCopy({ ...event, description: polishDescription(event.description) });
  assert.equal(next.description, reviewed.replace(ages.before, ages.after));
  assert.ok(next.description.endsWith(next.attendanceNote));
  assert.equal(next.attendanceNote.match(/30 minutes/g)?.length, 1);
  assert.deepEqual(polishReviewedEventCopy(next), next);
  const changed = { ...event, attendanceNote: event.attendanceNote.replace("30 minutes in advance", "15 minutes in advance") };
  assert.deepEqual(polishReviewedEventCopy(changed), {
    ...changed, description: event.description.replace(ages.before, ages.after),
  });
  const other = { ...event, source: "Another publisher" };
  assert.deepEqual(polishReviewedEventCopy(other), other);
});

test("the citizenship group still accepts drop-ins and offers mock interviews only when available", () => {
  const row = libraryAndHolidayEvents.cases.find(row => row.refreshed.includes("What We Do: Outline"));
  const { description } = polishReviewedEventCopy({ source: row.source, description: row.refreshed });
  const definition = { registrationInfo: { provider: "BIBLIO_EVENTS" } };
  assert.equal(registrationFromBiblioCommons({ definition, description, isFull: true }), "none");
  assert.match(description, /Mock interviews may be available\./);
  const updated = { source: row.source, description: row.refreshed.replace("depending on availability", "by appointment") };
  assert.deepEqual(polishReviewedEventCopy(updated), withLibraryDirections(updated));
});

test("Civic comedy edits retain the verified surname, stage name and both showtimes", () => {
  const description = civicComedy.cases.find(row => row.refreshed.includes("2 shows"));
  const preview = civicComedy.cases.find(row => row.field === "blurb");
  for (const show of description.events) {
    const event = {
      ...show, source: description.source,
      description: description.refreshed.replace("Brooks", "Brookzz"),
      blurb: preview.refreshed.replace("Brooks", "Brookzz"),
    };
    const published = polishReviewedEventCopy(applyVerifiedEventFacts(event));
    assert.deepEqual(published, { ...event, description: description.reviewed, blurb: preview.reviewed });
    assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(published)), published);
  }
});

test("a revised show count supersedes the two-show announcements", () => {
  for (const row of civicComedy.cases.filter(row => row.field === "description")) {
    const description = row.refreshed.replace(/(?:2|two) shows/, "one show");
    assert.notEqual(description, row.refreshed);
    const event = { ...row.events[0], source: row.source, description };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("Sphero instructions leave revised signup wording and deadlines intact", () => {
  const workshop = robotAuthorAndStage.cases.find(row => row.source === "San Jose Public Library");
  const revised = text => text.replace("Registration required.", "Registration closes at 1:30 PM.");
  const event = {
    ...workshop.events[0], source: workshop.source, description: revised(workshop.refreshed),
    registrationClosesBy: "2026-12-19T21:30:00.000Z", attendanceNote: "Registration closes at 1:30 PM on December 19.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revised(workshop.reviewed) });
});

test("study schedules and market copy keep revised hours and publisher updates", () => {
  for (const { source, field, refreshed, reviewed } of studySchedulesAndMarket.cases) {
    const other = { source: "Another calendar", [field]: refreshed };
    assert.deepEqual(polishReviewedEventCopy(other), other);
    if (field !== "description") continue;
    const update = text => text.replace("16: 3:30–5:45 PM", "16: unavailable")
      .replace(/The city bulletin lists .+$/, "The market closes at 7 PM.");
    const event = { source, description: update(refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { source, description: update(reviewed) });
  }
});

test("Milpitas schedules follow revised ages, dates and breaks without reusing the old calendar", () => {
  for (const [title, revise] of [
    ["Little Learners", text => text.replace("3-5", "4-6").replace("3 to 5", "4 to 6").replace("January 12", "January 19").replace("May 11", "May 18")],
    ["Homework Help", text => text.replace("January 18", "January 25").replace(/February 15[-–]19/, "February 16–18")],
  ]) {
    const { source, refreshed, reviewed } = libraryDatesAndShows.cases.find(row =>
      row.field === "description" && row.events[0].title.startsWith(title));
    const event = { source, description: revise(refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { source, description: revise(reviewed) });
  }
  const { source, refreshed } = libraryDatesAndShows.cases.find(row => row.refreshed.includes("Siblings are welcomed."));
  const changed = { source, description: refreshed.replace("January 12 February 9 March 9 April 13 May 11", "Rescheduled. Check the library calendar.") };
  assert.ok(polishReviewedEventCopy(changed).description.endsWith("Rescheduled. Check the library calendar."));
});

test("STEAM Club ticket pickup uses the same current instructions in the description and note", () => {
  const { source, refreshed, reviewed } = libraryDatesAndShows.cases.find(row => row.field === "attendanceNote");
  const note = refreshed.replace("30 minutes", "15 minutes");
  const event = { source, description: "Free. " + note, attendanceNote: note };
  const expected = reviewed.replace("30 minutes", "15 minutes");
  assert.deepEqual(polishReviewedEventCopy(event), { source, description: "Free. " + expected, attendanceNote: expected });
  const updated = { source, attendanceNote: note.replace("at the Information Desk", "at the entrance") };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

test("LEGO clubs keep separate age limits, supervision rules and branch contacts", () => {
  for (const { source, refreshed, reviewed } of libraryCraftsAndHolidays.cases.filter(row => row.source === "Santa Clara County Library")) {
    const revise = text => text.replace("ages 5", "ages 6").replace("than 5", "than 4").replace("under 5", "under 4")
      .replace("under ten", "under 12").replace(/\(408\) \d{3}-\d{4}/, "(408) 555-0123");
    const updated = { source, description: revise(refreshed) };
    assert.deepEqual(polishReviewedEventCopy(updated), { source, description: revise(reviewed) });
    const changed = { source, description: refreshed.replace("must stay in the room", "must stay in the building") };
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
});

test("the library and expo keep distinct age guidance and combine only matching ages", () => {
  for (const [source, ages, revisedAges] of [
    ["Santa Clara County Library", "2–8", "3–9"],
    ["City of Cupertino", "50", "55"],
  ]) {
    const row = libraryCleanupAndExpo.cases.find(row => row.source === source);
    const { refreshed } = row;
    const changed = text => text.replaceAll(ages, revisedAges).replace("11:30 AM", "10:45 AM").replace("2027", "2028");
    const event = { source, description: changed(refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: changed(latestReviewedCopy(row)) });
    const differentAges = refreshed.replace(ages, revisedAges);
    const result = polishReviewedEventCopy({ source, description: differentAges });
    assert.deepEqual(numbers(result.description), numbers(differentAges));
  }
});

test("library, cleanup and expo copy keeps updated timing and instructions from the same source", () => {
  for (const row of libraryCleanupAndExpo.cases) {
    const { source, refreshed } = row;
    const revise = text => text.replace("7:45 a.m.", "8:15 a.m.").replace("9:15 a.m.", "10:15 a.m.")
      .replace("No registration required.", "Registration is required.") + " Check the event page for updates.";
    const event = { source, description: revise(refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { source, description: revise(latestReviewedCopy(row)) });
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
  }
});

test("holiday and library copy preserves revised times, signup instructions and other publishers' wording", () => {
  for (const { source, field, refreshed, reviewed, events } of libraryAndHolidayListings.cases) {
    const revise = text => text.replace("10 AM", "11:30 AM").replace("5 PM", "5:15 PM").replace("9 PM", "8:30 PM")
      .replace("Registration and a placement test are required.", "Registration is closed.") + " Check the event page for updates.";
    const event = { ...events[0], source, [field]: revise(refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [field]: revise(reviewed) });
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
  }
});

// These older standalone cases include the district footer outside the versioned audit rows.
const accommodationNotice = accessibilityAndStorytime.priorPhraseEdits.find(edit => edit.before.includes("7+ days prior"));
const withReviewedNotice = text => text.replace(accommodationNotice.before, accommodationNotice.after);
const cardinalAndLightsFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-04-cardinal-and-fantasy-of-lights.json", import.meta.url)));

test("Palo Alto's conflicting signup notices survive fresh and retained listings exactly once", () => {
  const reminders = {
    "Performance: Nathan's Fearless Five Returns!": "No need to register, but registering means you will receive a reminder email the day before.",
    "Chair Yoga with Patricia Becker": "Registration isn't needed but means you will receive an email reminder.",
    "Line Dancing with Sandy and Kent": "Registration is not required. If you register, you will get an email reminder for the program including a link to the class playlist to practice.",
    "Noon Year's Eve Celebration!": "Registration is not required, but recommended if you'd like to get an email reminder.",
  };
  for (const row of storytimeAndSignupFixture.cases.filter(r => r.field === "attendanceNote")) {
    for (const occurrence of row.events) {
      const event = { ...occurrence, source: row.source, registration: "required" };
      const descriptions = ["Join us. " + reminders[event.title]];
      if (event.venue === "Rinconada Library") descriptions.push("");
      for (const description of descriptions) {
        for (const note of ["", row.refreshed, row.reviewed]) {
          const input = { ...event, description, attendanceNote: ("Doors open early. " + note).trim() };
          const refreshed = applyVerifiedEventFacts(input);
          assert.equal(refreshed.attendanceNote, "Doors open early. " + row.reviewed, event.id);
          assert.equal(refreshed.attendanceStatus, "needs-confirmation");
          assert.equal(refreshed.registration, null);
          assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(refreshed)), refreshed);
        }
      }
    }
  }
});

test("Midpen copy keeps the current age, deadline, gate and any revised approval terms", () => {
  const row = libraryAndVolunteerFixture.cases.find(entry => entry.field === "attendanceNote" && entry.refreshed.includes("gate BC01"));
  const update = text => text.replace("Ages 14", "Ages 16").replace("Dec 18, 2026", "Jan 8, 2027").replace("BC01", "BC02");
  const event = { ...row.events[0], source: row.source, attendanceNote: update(row.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, attendanceNote: update(row.reviewed) });
  for (const other of [
    { ...event, source: "Another publisher" },
    { ...event, attendanceNote: event.attendanceNote.replace("parent/adult", "parent or legal guardian") },
  ]) assert.deepEqual(polishReviewedEventCopy(other), other);
});

test("the verified hiring notice uses a straight apostrophe on new and retained listings", () => {
  const row = craftsAndVolunteersFixture.cases.find(entry => entry.field === "attendanceNote");
  const listing = { ...row.events[0], source: row.source };
  for (const attendanceNote of [undefined, row.refreshed, row.reviewed]) {
    const verified = applyVerifiedEventFacts({ ...listing, attendanceNote });
    assert.equal(verified.attendanceNote, row.reviewed);
    assert.deepEqual(polishReviewedEventCopy(verified), { ...verified, title: "STACK Infrastructure Hiring Event" });
  }
});

test("library and park copy follows updated age limits and keeps new contact details", () => {
  for (const [source, original, reviewed] of [
    ["City Newsletter",
      "Volunteers must be 16 or older to participate independently, and ages 12–15 must be accompanied by an adult.",
      "Volunteers ages 16 and older can work independently. An adult must accompany volunteers ages 12–15."],
    ["San Jose Public Library",
      "Recommended ages 12+ Free. No registration required.",
      "Recommended for ages 12 and up. Free. No registration required."],
  ]) {
    const suffix = " For details, email info@example.org or visit https://example.org/program.";
    const event = { source, description: polishDescription(original + suffix) };
    const result = polishReviewedEventCopy(event);
    assert.deepEqual(result, { ...event, description: reviewed + suffix });
    assert.deepEqual(polishReviewedEventCopy(result), result);
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
  }
});

test("Saratoga concert blurbs use McAfee only when the listing confirms that venue", () => {
  const concertCases = [
    ...saratogaWinterConcertsFixture.cases,
    ...concertsAndBasketballFixture.cases.filter(({ source }) => source === "City Newsletter"),
  ];
  for (const { events, source, refreshed, reviewed } of concertCases) {
    const event = { ...events[0], source, blurb: refreshed };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, blurb: reviewed });
    for (const updated of [
      { ...event, venue: "Saratoga High School" },
      { ...event, url: "https://example.org/another-concert" },
      { ...event, blurb: "Hear the concert in the courtyard." },
    ]) {
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  }
});

test("Evergreen's volunteer copy follows the current rate, age limit and any additional conditions", () => {
  const row = eveningRefreshDec11.cases.find(r => r.field === "description" && r.refreshed.includes("as a Branch Buddy"));
  const revise = text => text.replace("$20", "$12.50").replace("15", "16") + " Bring your library card.";
  const event = { ...row.events[0], source: row.source, description: revise(row.refreshed.replace("school or work", "school/work")) };
  const reviewed = { ...event, description: revise(row.reviewed) };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const other = { ...event, source: "Another publisher" };
  assert.deepEqual(polishReviewedEventCopy(other), other);
});

test("interview coaching keeps the verified signup and document deadlines distinct", () => {
  const { events, sourceText, reviewed, source } = interviewCoachingFixture.cases[0];
  const event = { ...events[0], date: "2026-12-05", registrationClosesBy: "2026-12-03T08:00:00.000Z", source };
  for (const description of [sourceText, reviewed]) {
    const corrected = polishReviewedEventCopy({ ...event, description });
    assert.match(corrected.description, /Signup closes at midnight at the start of Thursday, December 3/);
    assert.match(corrected.description, /by 5 PM on the Thursday/);
    assert.deepEqual(polishReviewedEventCopy(corrected), corrected);
  }
  const rescheduled = polishReviewedEventCopy({ ...event, registrationClosesBy: "2026-12-04T01:00:00.000Z", description: reviewed });
  assert.equal(rescheduled.description, latestReviewedCopy(interviewCoachingFixture.cases[0]));
  assert.match(rescheduled.description, /Registration is required and closes the Thursday before the program\./);
  assert.match(rescheduled.description, /by 5 PM on the Thursday/);
});

test("December 12 Ukrainian English Storytime copy omits the disputed end time", () => {
  const event = {
    source: "City Newsletter",
    date: "2026-12-12",
    title: "Ukrainian English Storytime",
    venue: "Mission Branch Library",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/114648/",
    time: "10:30 AM",
    endTime: null,
    description: polishDescription("Bilingual Ukrainian and English storytime for children with stories, songs and rhymes, followed by stay-and-play time. The listing gives the time as 10:30 AM - 11:30 PM, so the end time is unclear."),
  };
  const reviewed = {
    ...event,
    title: "Ukrainian and English Storytime",
    description: "At this storytime, children hear stories, songs and rhymes in Ukrainian and English. Stay-and-play time follows.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const differentDate = { ...event, date: "2026-12-19" };
  assert.deepEqual(polishReviewedEventCopy(differentDate), { ...differentDate, title: reviewed.title });

  const correctedSource = {
    ...reviewed, endTime: "11:30 AM",
    description: reviewed.description + " The program ends at 11:30 AM.",
  };
  assert.deepEqual(polishReviewedEventCopy(correctedSource), correctedSource);
});

test("Faux Paws storytime copy keeps revised times and supply conditions", () => {
  const row = december2EveningFixture.cases.find(({ field, events }) =>
    field === "description" && events[0].title.includes("Faux Paws"));
  const laterTimes = text => text.replaceAll("4:30", "4:45").replaceAll("5:00 PM", "5:15 PM");
  const source = {
    ...row.events[0], source: row.source, description: polishDescription(laterTimes(row.refreshed)),
  };
  assert.deepEqual(polishReviewedEventCopy(source), { ...source, description: laterTimes(latestReviewedCopy(row)) });
  const otherPublisher = { ...source, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("Stanford worship descriptions retain details beyond the title", () => {
  const { events, refreshed, source } = libraryAndWorshipFixture.cases.find(row => row.source === "Stanford Events");
  const original = { ...events[0], source, description: refreshed };
  for (const event of [
    { ...original, description: refreshed + " A reception follows the service." },
    { ...original, source: "Different publisher" },
    { ...original, title: "University Public Worship: Sunday Service" },
  ]) {
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("Montalvo removes the concert shorthand only when it is the whole description", () => {
  const row = december2EveningFixture.cases.find(({ source }) => source === "Montalvo Arts Center");
  const event = { ...row.events[0], source: row.source, description: row.refreshed + ". Doors open early." };
  assert.deepEqual(polishReviewedEventCopy(event), event);
  const otherPublisher = { ...event, source: "Different publisher", description: row.refreshed };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("Stanford curator tour keeps the verified RSVP directions on refresh", () => {
  const fixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-02-stanford-curator-tour.json", import.meta.url)));
  const { attendanceNote, ...source } = fixture.event;
  const refreshed = { ...source, cost: null, description: polishDescription(source.description) };
  const withFacts = applyVerifiedEventFacts(refreshed);
  assert.deepEqual(withFacts, fixture.event);

  const reviewed = { ...withFacts, description: fixture.reviewed, blurb: fixture.reviewed };
  assert.deepEqual(polishReviewedEventCopy(withFacts), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  assert.equal(polishReviewedEventCopy(refreshed).description, refreshed.description);

  const expanded = { ...withFacts, description: "The tour includes a conversation in the gallery. " + withFacts.description };
  assert.equal(polishReviewedEventCopy(expanded).description, expanded.description);
  const otherSource = { ...withFacts, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherSource), otherSource);
});

test("Spanish game zone copy preserves a revised age range and other publishers", () => {
  const row = printingAndGamesFixture.cases.find(({ events }) => events[0].title === "Friday Family Game Zone");
  const event = { source: row.source, description: row.refreshed };
  const revisedRecommendation = "No se necesita inscribirse. Recomendado para edades de 6 a 17 años y familias/cuidadores.";
  const changedAges = {
    ...event,
    description: event.description.replace("edades de 4 a 17 años", "edades de 6 a 17 años"),
  };
  const changedGames = {
    ...changedAges,
    description: changedAges.description.replace("Super Mario Brothers Party", "Nintendo Switch Sports"),
  };
  const otherPublisher = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(changedAges), {
    ...changedAges,
    description: row.reviewed.replace("Gratis. La mayoría", `Gratis. ${revisedRecommendation} La mayoría`),
  });
  assert.deepEqual(polishReviewedEventCopy(changedGames), changedGames);
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("SOFIA copy keeps the verified mission names and altitude through a refresh", () => {
  const row = libraryAndCampusFixture.verifiedCase;
  const occurrence = row.events[0];
  const original = {
    ...occurrence, date: row.eventDate, source: row.source,
    title: cleanTitle(occurrence.title), description: polishDescription(row.sourceText),
  };
  const verified = applyVerifiedEventFacts(original);
  assert.deepEqual(verified, { ...original, title: occurrence.title, description: row.refreshed });
  const published = holidayAndLibraryFixture.verifiedCase;
  const current = titlesAndProgramsFixture.verifiedCase;
  assert.equal(current.refreshed, published.reviewed);
  assert.ok(row.reviewed.startsWith(current.refreshed));
  const footer = withReviewedNotice(row.reviewed.slice(current.refreshed.length));
  for (const [description, expected] of [
    [verified.description, current.reviewed + footer],
    [published.refreshed, current.reviewed],
    [current.refreshed, current.reviewed],
  ]) {
    const reviewed = polishReviewedEventCopy({ ...verified, description });
    assert.deepEqual(reviewed, { ...verified, description: expected });
    assert.deepEqual(numbers(expected), numbers(description));
    assert.deepEqual(identifiers(expected), identifiers(description));
    assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(reviewed)), reviewed);
  }
});

test("Christmas carol copy leaves other Candlelight programs and updated source descriptions intact", () => {
  const carols = holidayEventsFixture.cases.find(row => row.source === "SJSU Events" && row.field === "description");
  const otherConcert = { ...carols.events[0], source: carols.source, title: "Candlelight - Coldplay & Imagine Dragons", description: carols.refreshed };
  assert.deepEqual(polishReviewedEventCopy(otherConcert), otherConcert);
  const sourceUpdate = { ...carols.events[0], source: carols.source, description: `${carols.refreshed} Doors open 45 minutes early.` };
  assert.deepEqual(polishReviewedEventCopy(sourceUpdate), sourceUpdate);
});

test("library booking and ticket copy preserves revised timing and publisher scope", () => {
  const reviseTiming = text => text.replaceAll("30-minute", "45-minute")
    .replaceAll("30 minutes", "45 minutes")
    .replaceAll("11:30 a.m.", "11:45 a.m.")
    .replaceAll("11:00 a.m.", "11:15 a.m.");
  const suffix = " For information, call (408) 555-0199 or email access@example.org.";
  for (const row of november29EveningLibraryFixture.cases.filter(row =>
    row.field === "description" && row.source === "San Jose Public Library"
  )) {
    const refreshed = polishDescription(reviseTiming(row.sourceText ?? row.refreshed)) + suffix;
    const original = {
      source: row.source, title: latestReviewedField("title", row.events[0].title, row.source), description: refreshed,
    };
    const revised = polishReviewedEventCopy(original);
    assert.deepEqual(revised, { ...original, description: reviseTiming(latestReviewedCopy(row)) + suffix });
    const otherPublisher = { ...original, source: "Other Library" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("library copy repairs preserve revised contacts and publisher scope", () => {
  for (const row of november24LibraryFixture.cases) {
    const otherSource = { source: "Another publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(otherSource), otherSource);
  }

  const appointment = november24LibraryFixture.cases.find(row => row.field === "attendanceNote");
  const changeContacts = text => text.replace("(408) 808-3040", "(408) 808-3071")
    .replace("ab.sjpl@sjlibrary.org", "booking@sjlibrary.org");
  const event = { source: appointment.source, attendanceNote: changeContacts(appointment.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, attendanceNote: changeContacts(latestReviewedCopy(appointment)) });
});

test("the two theater listings use their published Come From Away capitalization", () => {
  const sanJose = {
    id: "sanjosetheaters-5da79e89d1c2c16c",
    source: "San Jose Theaters",
    title: "Come from Away",
    date: "2026-12-04",
    time: "7:00 PM",
    venue: "Montgomery Theater",
    url: "https://www.sanjose.org/theaters/events/come-away",
    blurb: "Watch the musical Come from Away unfold at Montgomery Theater.",
    attendanceNote: "Children's Musical Theater rates this production for ages 10 and up in its student matinee guide.",
  };
  const saratoga = {
    id: "southbaymt-8991fa0d34158301",
    source: "South Bay Musical Theatre",
    title: "Come from Away",
    date: "2027-01-23",
    time: "8:00 PM",
    venue: "Saratoga Civic Theater",
    url: "https://southbaymt.com/shows/ticket-sales/come-from-away/",
    blurb: "See the Broadway musical about a small Newfoundland town welcoming stranded flyers after 9/11.",
  };
  const cases = [
    [sanJose, "Watch the musical Come From Away unfold at Montgomery Theater."],
    [saratoga, saratoga.blurb],
  ];
  for (const [event, blurb] of cases) {
    const reviewed = { ...event, title: "Come From Away", blurb };
    assert.deepEqual(polishReviewedEventCopy(event), reviewed);
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  }
  const otherSource = { ...sanJose, source: "Another publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherSource), otherSource);
});

test("reviewed theater blurbs drop calendar boilerplate when restored from cache", () => {
  const cases = [
    [
      "San Jose Theaters",
      "See Les Misérables on stage at San Jose's Montgomery Theater, a production listed in the family category.",
      'See "Les Misérables" onstage at the Montgomery Theater in San José.',
    ],
    [
      "South Bay Musical Theatre",
      "See a staging of South Pacific at Saratoga Civic Theater, a live theater production in the arts lineup.",
      'See "South Pacific" on stage at Saratoga Civic Theater.',
    ],
    [
      "South Bay Musical Theatre",
      "Watch South Pacific performed live on stage at Saratoga Civic Theater as part of the local arts calendar.",
      'See "South Pacific" on stage at Saratoga Civic Theater.',
    ],
  ];
  for (const [source, cachedBlurb, blurb] of cases) {
    const event = { source, blurb: cachedBlurb };
    const reviewed = { ...event, blurb };
    assert.deepEqual(polishReviewedEventCopy(event), reviewed);
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
    const expanded = { ...event, blurb: cachedBlurb + " Tickets are available at the box office." };
    assert.deepEqual(polishReviewedEventCopy(expanded), expanded);
  }
});

test("SCU concert copy distinguishes the performances and removes the title echo", () => {
  const cases = [
    ["Santa Clara Chorale Concert", "Santa Clara Chorale's December Concert, Night One", "The Santa Clara Chorale gives the first performance of its December concert."],
    ["Santa Clara Chorale Concert", "Santa Clara Chorale's December Concert Night Two", "The Santa Clara Chorale gives the second performance of its December concert."],
    ["Peninsula Women's Chorus Concert", "Peninsula Women's Chorus's December Concert", ""],
    ["The Choral Project Concert", "The Choral Project's December Concert", ""],
  ];
  for (const [title, raw, description] of cases) {
    const event = { title, source: "Santa Clara University", description: polishDescription(raw) };
    const reviewed = { ...event, description };
    assert.deepEqual(polishReviewedEventCopy(event), reviewed);
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
    const expanded = { ...event, description: `${event.description}. The program features holiday music.` };
    assert.deepEqual(polishReviewedEventCopy(expanded), expanded);
  }
});

test("SCU library workshop copy survives refresh and preserves expanded source copy", () => {
  const description = "Learn how to use LibKey to access articles faster.";
  for (const toolName of ["Lib Key", "LibKey"]) {
    const sourceCopy = `Finding an article you need shouldn't feel like an endless loop. Enter: ${toolName}, a tool designed to connect you to articles more quickly.`;
    const event = { source: "Santa Clara University", description: polishDescription(sourceCopy) };
    const reviewed = { ...event, description };
    assert.deepEqual(polishReviewedEventCopy(event), reviewed);
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
    const expanded = { ...event, description: `${event.description} Bring a citation to practice with.` };
    assert.deepEqual(polishReviewedEventCopy(expanded), expanded);
  }
});

test("Ticketmaster's Love in the Club subtitle uses a plural decade", () => {
  const event = {
    source: "Ticketmaster",
    title: cleanTitle("Love in the Club: 2000’s Hip Hop & R&B Dance Party"),
  };
  const reviewed = { ...event, title: "Love in the Club: 2000s Hip Hop & R&B Dance Party" };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const otherSource = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherSource), otherSource);
});

test("the book sale's conflicting count stays out of refreshed descriptions and cached blurbs", () => {
  const [bookSale] = paloAltoLibraryFixture.cases;
  const event = {
    ...bookSale.events[0], source: bookSale.source,
    description: polishDescription(bookSale.refreshed),
    blurb: "Browse three rooms of over 70,000 used books, CDs, DVDs, and puzzles at Cubberley Community Center.",
  };
  const reviewed = polishReviewedEventCopy(applyVerifiedEventFacts(event));
  assert.deepEqual(reviewed, {
    ...event,
    description: latestReviewedCopy(bookSale).replace("over 70,000 ", ""),
    blurb: "Browse three rooms of used books, CDs, DVDs, and puzzles at Cubberley Community Center.",
  });
  assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(reviewed)), reviewed);
  const updated = { ...event, description: event.description.replace("70,000", "50,000"), blurb: undefined };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  const otherSale = { ...event, title: "Other Book Sale" };
  assert.deepEqual(applyVerifiedEventFacts(otherSale), otherSale);
});

test("book sale copy retains updated hours and later notes from the library", () => {
  const [bookSale] = paloAltoLibraryFixture.cases;
  const updateHours = (text) => text.replace("9:30 AM", "10:30 AM").replace("1 PM", "2 PM");
  const note = " Bring your own bags.";
  const event = {
    ...bookSale.events[0], source: bookSale.source,
    description: polishDescription(updateHours(bookSale.refreshed) + note),
  };
  const reviewed = polishReviewedEventCopy(event);
  assert.deepEqual(reviewed, { ...event, description: updateHours(latestReviewedCopy(bookSale)) + note });
  const otherPublisher = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("library sentence repairs survive the first source pass", () => {
  const cases = [
    [
      "San Jose Public Library",
      "Free. Registration not required. Please arrive on time.",
      "Free. No registration is required. Please arrive on time.",
    ],
    [
      "Santa Clara County Library",
      "Calling all non-walking babies ages 0-12 months for a special storytime featuring American Sign Language along with songs and stories and fun! Please bring a blanket for your baby. After storytime please stay or join us to play with age-appropriate toys! Enjoy this socialization for babies and their grownups.",
      "Non-walking babies ages 0-12 months can join a storytime with American Sign Language, songs, and stories. Please bring a blanket for your baby. Stay after storytime or join us for playtime with age-appropriate toys. Babies and their grownups can meet other families.",
    ],
    [
      "Santa Clara County Library",
      'Join us at Saratoga Library for "The North Pole Review," sharing the perfect way to get into the holiday spirit. All ages welcome.',
      'Celebrate the holidays at Saratoga Library with "The North Pole Review." All ages welcome.',
    ],
    [
      "Santa Clara County Library",
      "Learn how to help your child improve sentences and how to expand their idea development when writing. For parents and caregivers with children in third grade and above.",
      "Learn how to help your child write clearer sentences and develop their ideas. For parents and caregivers with children in third grade and above.",
    ],
  ];
  for (const [source, raw, description] of cases) {
    const event = { source, description: polishDescription(raw) };
    const reviewed = polishReviewedEventCopy(event);
    assert.deepEqual(reviewed, { ...event, description });
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
    const otherPublisher = { ...event, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }

  const limited = { source: "San Jose Public Library", description: "Registration not required for caregivers." };
  assert.deepEqual(polishReviewedEventCopy(limited), limited);
  const cached = {
    source: "Santa Clara County Library",
    blurb: "Grab your guitar, ukulele, or voice and perform for a welcoming crowd of fellow musicians.",
  };
  assert.deepEqual(polishReviewedEventCopy(cached), {
    ...cached,
    blurb: "Sing or play an instrument for a welcoming crowd of fellow musicians.",
  });
});

test("Palo Alto English classes replace signup instructions after registration closes", () => {
  const [, , series] = paloAltoLibraryFixture.cases;
  const event = {
    ...series.events[0], source: series.source, description: polishDescription(series.sourceText),
  };
  assert.equal(polishReviewedEventCopy({ ...event, registration: "required" }).description, latestReviewedCopy(series));
  const closed = { ...event, registration: "closed" };
  const reviewed = polishReviewedEventCopy(closed);
  assert.deepEqual(reviewed, {
    ...closed,
    description: latestReviewedCopy(series).replace(
      "Register once for the full 7-week series and double-check your email address. Registration closes in the 3rd week.",
      "Registration for this series is closed.",
    ),
  });
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
});

test("library signup advice follows availability and keeps waitlist instructions", () => {
  const { source, refreshed, reviewed } = branchBuddyFixture.cases.find(({ field }) => field === "attendanceNote");
  for (const registration of ["full", "closed"]) {
    assert.equal(polishReviewedEventCopy({ source, registration, attendanceNote: refreshed }).attendanceNote, undefined);
    const attendanceNote = `${refreshed} Ask the library about the waitlist.`;
    assert.equal(polishReviewedEventCopy({ source, registration, attendanceNote }).attendanceNote, "Ask the library about the waitlist.");
  }
  assert.equal(polishReviewedEventCopy({ source, registration: "required", attendanceNote: refreshed }).attendanceNote, reviewed);
});
test("Campbell's full Dungeons and Dragons session directs readers to future sessions", () => {
  const { event, copy } = JSON.parse(readFileSync(
    new URL("./fixtures/reviewed-tween-dungeons-and-dragons.json", import.meta.url),
  ));
  const refreshed = { ...event, description: polishDescription(event.description) };
  const reviewed = { ...refreshed, ...copy, description: withReviewedNotice(copy.description).replace("ages 9-12", "ages 9–12") };

  assert.deepEqual(polishReviewedEventCopy(refreshed), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);

  const reopened = { ...refreshed, registration: "required" };
  const otherPublisher = { ...refreshed, source: "Different publisher" };
  const newerCopy = {
    ...refreshed,
    description: "The library has posted new registration details for future sessions.",
    blurb: "The group plays Dungeons and Dragons at Campbell Library.",
    attendanceNote: "The library has closed the waitlist.",
  };
  assert.deepEqual(polishReviewedEventCopy(reopened), { ...reopened, description: withReviewedNotice(reopened.description) });
  for (const untouched of [otherPublisher, newerCopy]) {
    assert.deepEqual(polishReviewedEventCopy(untouched), untouched);
  }
  const newContact = text => text.replace("charlie.roos@lib.sccgov.org", "games@example.org") + " Include your preferred day.";
  assert.deepEqual(polishReviewedEventCopy({ ...refreshed, attendanceNote: newContact(event.attendanceNote) }),
    { ...reviewed, attendanceNote: newContact(copy.attendanceNote) });
});

test("garden and library edits preserve new tour times and appointment instructions", () => {
  const tour = gardenAndLibrary.cases.find(row => row.refreshed.includes("starting at 1:30 PM"));
  const reschedule = text => text.replace("1:30 PM", "11:45 AM");
  const event = { ...tour.events[0], time: "11:45 AM", source: tour.source, blurb: reschedule(tour.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, blurb: reschedule(tour.reviewed) });
  const lab = gardenAndLibrary.cases.find(row => row.field === "attendanceNote");
  const suffix = " Call the library if you need help booking.";
  const appointment = { ...lab.events[0], source: lab.source, attendanceNote: lab.refreshed + suffix };
  assert.deepEqual(polishReviewedEventCopy(appointment), { ...appointment, attendanceNote: lab.reviewed + suffix });
});

test("storytime removes the repeated pickup instruction only when the two times agree", () => {
  const row = concertsAndTickets.cases.find(entry => entry.tokenRepair);
  const event = { ...row.events[0], source: row.source };
  const suffix = " Each child needs a ticket.";
  for (const minutes of ["30", "45"]) {
    const note = row.refreshed.replaceAll("30 minutes", minutes + " minutes") + suffix;
    const same = polishReviewedEventCopy({ ...event, attendanceNote: note }).attendanceNote;
    assert.deepEqual(same.match(/\d+ minutes/g), [minutes + " minutes"]);
    assert.ok(same.endsWith(suffix));
    const conflict = note.replace(minutes + " minutes", "60 minutes");
    const distinct = polishReviewedEventCopy({ ...event, attendanceNote: conflict }).attendanceNote;
    assert.deepEqual(distinct.match(/\d+ minutes/g), ["60 minutes", minutes + " minutes"]);
    assert.ok(distinct.endsWith(suffix));
  }
});

test("ticket and concert copy follows the current capacity, second session and performance date", () => {
  for (const [phrase, modify] of [
    ["50-person maximum", text => text.replace("50", "65").replace("11:15", "11:45")],
    ["one night only", text => text.replace("March 6, 2027", "April 17, 2028")],
    ["first 15 households", text => text.replace("15 households", "12 households")],
  ]) {
    const row = concertsAndTickets.cases.find(entry => entry.refreshed.includes(phrase));
    const event = { ...row.events[0], source: row.source, [row.field]: modify(row.refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [row.field]: modify(row.reviewed) });
  }
});

// Replay the attendance note with the latest reviewed companion description.
function attendanceEvent(row) {
  const event = { ...row.events[0], source: row.source };
  if (event.description) event.description = latestReviewedField("description", event.description, row.source);
  return event;
}

test("verified attendance notes appear once after fresh and retained listings pass through copy editing", () => {
  for (const row of trailsAndRegistration.cases.filter(row => row.field === "attendanceNote")) {
    const original = attendanceEvent(row);
    const verified = applyVerifiedEventFacts(original);
    assert.equal(verified.attendanceNote, row.reviewed);
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);
    const retained = applyVerifiedEventFacts({ ...original, attendanceNote: row.refreshed });
    // The computer help description now includes the verified note verbatim.
    const companion = visitDetails.find(item => item.reviewed.description && item.event.source === verified.source
      && item.event.attendanceNote === verified.attendanceNote && item.refreshed.description === verified.description);
    const expected = companion ? { ...verified, description: companion.reviewed.description } : verified;
    assert.deepEqual(polishReviewedEventCopy(verified), expected);
    assert.deepEqual(polishReviewedEventCopy(retained), expected);
    assert.deepEqual(applyVerifiedEventFacts(expected), expected);
  }
});

test("retained registration copy keeps other notices and changed prices, times and conditions", () => {
  for (const [before, after] of [
    ["$20", "$25"], ["4:30 PM show", "7:00 PM show"], ["4:30 PM if space", "5:00 PM if space"],
    ["optional signup", "required signup"],
  ]) {
    const row = trailsAndRegistration.cases.find(r => r.field === "attendanceNote" && r.reviewed.includes(before));
    const update = " Check the calendar for updates.";
    const retained = { ...attendanceEvent(row), attendanceNote: row.refreshed + update };
    const rechecked = applyVerifiedEventFacts(retained);
    assert.equal(rechecked.attendanceNote, retained.attendanceNote + " " + row.reviewed);
    assert.equal(polishReviewedEventCopy(rechecked).attendanceNote, row.reviewed + update);
    const changed = { ...rechecked, attendanceNote: row.reviewed + update + " " + row.reviewed.replace(before, after) };
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
});

test("outdoor copy follows updated volunteer ages, distances and trail names", () => {
  for (const [before, after] of [["15", "16"], ["5.5", "6.25"], ["Bear Meadow", "Oak Ridge"]]) {
    const row = trailsAndRegistration.cases.find(r => r.refreshed.includes(before));
    const event = { ...row.events[0], source: row.source, [row.field]: row.refreshed.replace(before, after) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [row.field]: row.reviewed.replace(before, after) });
  }
});

test("county library accessibility notices keep the supplied lead time, form and contact", () => {
  for (const { source, before, after } of accessibilityAndStorytime.priorPhraseEdits.filter(edit => edit.before.includes("sccld.org/accessibility"))) {
    const suffix = " For help, call (650) 555-0188 or email help@example.org.";
    const event = { source, description: before.replace("7", "12") + suffix };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: after.replace("7", "12") + suffix });
    for (const description of [
      before.replace("ASL", "CART"), before.replace("days prior", "business days prior"),
      before.replace("sccld.org/accessibility", "example.org/new-form"),
    ]) {
      assert.equal(polishReviewedEventCopy({ source, description }).description, description);
    }
  }
});

test("reviewed copy keeps later prices, age limits, page counts and interpretation details", () => {
  for (const [field, phrase, before, after] of [
    ["description", "Holiday craft morning", "ages 6", "ages 7"],
    ["blurb", "charm bracelet", "ages 13", "ages 16"],
    ["description", "ink painting workshop", "ages 13", "ages 14"],
    ["blurb", "crab and pasta", "$85", "$92.50"],
    ["description", "Ginseng Roots", "448 pages", "464 pages"],
    ["description", "Chef Michele", "$5.15", "$8.25"],
    ["blurb", "Valentine Fun Run", "50th", "51st"],
  ]) {
    const row = workshopsAndMeetings.cases.find(r => r.field === field && r.refreshed.includes(phrase));
    const revise = text => text.replace(before, after) + " Check the organizer's page for updates.";
    const event = { ...row.events[0], source: row.source, [field]: revise(row.refreshed) };
    assert.ok(event[field].includes(after));
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [field]: revise(latestReviewedCopy(row)) });
  }

  const meeting = workshopsAndMeetings.cases.find(r => r.field === "blurb" && r.refreshed.includes("Mandarin"));
  const updated = {
    ...meeting.events[0], source: meeting.source,
    blurb: meeting.refreshed.replace("Spanish, Mandarin, and Vietnamese interpretation", "Cantonese interpretation on request"),
  };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

test("reading lists and classes keep later page counts, age limits, durations and signup terms", () => {
  for (const [field, phrase, before, after] of [
    ["description", "Ginseng Roots", "448 pages", "464 pages"],
    ["description", "Andrea Rosenberg", "128 pages", "132 pages"],
    ["description", "Salem witch trials", "300 years", "310 years"],
    ["description", "early learning", "0 to 5", "2 to 6"],
    ["blurb", "group-chosen", "16 and up", "18 and up"],
    ["blurb", "led by Sara", "30-minute", "45-minute"],
    ["blurb", "LEGO bricks", "under 5", "under 6"],
    ["blurb", "DUPLO pieces", "under 5", "under 7"],
  ]) {
    const row = readingListsAndClasses.cases.find(r => r.field === field && r.refreshed.includes(phrase));
    const revise = text => text.replace(before, after) + " Contact the library for details.";
    const event = { ...row.events[0], source: row.source, [field]: revise(row.refreshed) };
    assert.ok(event[field].includes(after));
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [field]: revise(latestReviewedCopy(row)) });
  }

  const course = readingListsAndClasses.cases.find(row => row.refreshed.includes("Overfelt Adult Education"));
  const updated = {
    ...course.events[0], source: course.source,
    blurb: course.refreshed.replace("a placement test and registration required", "no placement test required"),
  };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

test("club and class copy keeps revised ages, schedules, ticket windows and registration terms", () => {
  for (const [field, phrase, before, after] of [
    ["description", "free tickets", "30 minutes", "45 minutes"],
    ["description", "Hillview Branch", "Saturdays", "Wednesdays"],
    ["description", "Room 201A", "18 and older", "21 and older"],
    ["description", "Campbell Book Club", "7 PM", "6:30 PM"],
    ["blurb", "group-chosen", "16 and up", "18 and up"],
    ["blurb", "group-picked", "16 and up", "17 and up"],
    ["blurb", "brown butter", "50 and up", "55 and up"],
  ]) {
    const row = clubsAndClasses.cases.find(r => r.field === field && r.refreshed.includes(phrase));
    const revise = text => text.replace(before, after) + " Check with the organizer for details.";
    const event = { ...row.events[0], source: row.source, [field]: revise(row.refreshed) };
    assert.ok(event[field].includes(after));
    const reviewed = latestReviewedCopy(row);
    assert.ok(reviewed.includes(before));
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [field]: revise(reviewed) });
  }

  const row = clubsAndClasses.cases.find(r => r.field === "blurb" && r.refreshed.includes("walk-ins welcome as space allows"));
  const event = { ...row.events[0], source: row.source, blurb: row.refreshed.replace("no registration required", "advance registration required") };
  assert.deepEqual(polishReviewedEventCopy(event), event);
});

test("a full Tully class keeps its ages and signup method without sending families to register", () => {
  const row = clubsAndClasses.cases.find(r => r.events[0].title === "Vietnamese Class for Kids");
  const details = titlesAndProgramsFixture.cases.find(r => r.events[0].id === row.events[0].id);
  const event = { ...row.events[0], source: row.source, description: details.refreshed, blurb: row.refreshed };
  for (const registration of ["full", "closed"]) {
    for (const blurb of [row.refreshed, row.reviewed]) {
      const result = polishReviewedEventCopy({ ...event, registration, blurb });
      assert.equal(result.registration, registration);
      assert.match(result.blurb, /ages 5 to 12.*Vietnamese/);
      assert.doesNotMatch(result.blurb, /register|speaking/i);
      assert.match(result.description, /When space is available, registration is in person at Tully Library/);
      assert.deepEqual(polishReviewedEventCopy(result), result);
    }
  }
  assert.equal(polishReviewedEventCopy({ ...event, registration: "required" }).blurb, row.reviewed);
});

test("closed craft sessions lose only the stale signup prompt on fresh and retained copy", () => {
  const rows = [...libraryAndCampusWorkshops.cases, ...bookPickupAndWorkshops.cases].filter(row =>
    ["Alum Rock 3D Printing Club", "Make Your Own Seasonal Soaps"].includes(row.events[0].title)
    && ["description", "attendanceNote"].includes(row.field));
  assert.equal(rows.length, 3);
  for (const { events, field, source, refreshed, reviewed } of rows) {
    for (const occurrence of events) {
      const original = { ...occurrence, source, [field]: refreshed, registration: "required" };
      const open = polishReviewedEventCopy(original);
      assert.match(open[field], /signing up early|asks participants to register/);
      for (const registration of ["full", "closed"]) {
        for (const input of [original, open, { ...original, [field]: reviewed }]) {
          const result = polishReviewedEventCopy({ ...input, registration });
          assert.equal(result.registration, registration);
          assert.doesNotMatch(result[field], /registration opens|signing up early|asks participants to register/i);
          assert.match(result[field], /Space is limited\./);
          if (occurrence.venue === "Alum Rock Library") assert.match(result.description, /pickup.*waitlist/);
          assert.deepEqual(polishReviewedEventCopy(result), result);
        }
      }
      const updated = { ...original, registration: "full", [field]: "Register for the next meeting in person." };
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  }
});

test("the San Jose Theaters concert replaces an unsupported popularity claim only on the reviewed show", () => {
  const show = { source: "San Jose Theaters", title: "Love Actually in Concert",
    description: "Relive the magic of one of the world's most beloved festive films in a spectacular live-to-film concert experience." };
  const reviewed = polishReviewedEventCopy(show);
  assert.equal(reviewed.description, 'A live orchestra performs the score as "Love Actually" plays on screen.');
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const other = { ...show, title: "Another film" };
  assert.deepEqual(polishReviewedEventCopy(other), other);
});

test("full phone consultations keep call instructions without inviting new bookings", () => {
  const row = reviewedCases.find(r => r.field === "description" && r.events[0].title.startsWith("Lawyers in the Library:"));
  const event = { ...row.events[0], source: row.source, description: row.refreshed };
  const open = polishReviewedEventCopy({ ...event, registration: "required" });
  assert.match(open.description, /Use the online calendar to book an appointment/);
  for (const registration of ["full", "closed"]) {
    for (const listing of [event, open]) {
      const reviewed = polishReviewedEventCopy({ ...listing, registration });
      assert.equal(reviewed.registration, registration);
      assert.doesNotMatch(reviewed.description, /to book an appointment|Make an appointment|Provide a valid email/);
      assert.match(reviewed.description, /Registration is required.*Keep your phone nearby for the full 4–6 PM window/);
      assert.match(reviewed.description, /sjpl\.org\/law/);
      assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
    }
  }
  const revised = { ...event, registration: "full", description: "Use the online calendar to book an appointment for the next session." };
  assert.deepEqual(polishReviewedEventCopy(revised), revised);
});

test("closed San José coaching signup is distinct from the document deadline", () => {
  const row = eveningRefreshDec11.cases.find(r => r.events[0].id === "sjpl-69cd48c08089f23c6765fcc4");
  const event = { ...row.events[0], source: row.source, description: row.reviewed, registration: "closed" };
  const result = polishReviewedEventCopy(event);
  assert.match(result.description, /Registration closed the Thursday/);
  assert.match(result.description, /deadline to email documents to Jeff\.Tibayan@sjlibrary\.org is 5 PM/);
  assert.doesNotMatch(result.description, /please register|please email/i);
  assert.deepEqual(polishReviewedEventCopy(result), result);
  assert.equal(polishReviewedEventCopy({ ...event, registration: "required" }).description, latestReviewedCopy(row));
});

test("the closed robotics signup keeps the conditional walk-in terms in all three languages", () => {
  const row = libraryTimeRanges.cases.find(r => r.events[0].id === "sjpl-6ac3c7f7ebad2200454330e1");
  const event = { ...row.events[0], source: row.source, description: row.reviewed };
  const result = polishReviewedEventCopy({ ...event, registration: "closed" });
  const fresh = { ...event, registration: "closed", description: polishDescription(row.sourceText) };
  assert.deepEqual(polishReviewedEventCopy(fresh), result);
  assert.doesNotMatch(result.description, /Register in advance|Inscríbase con antelación|Vui lòng ghi danh trước/);
  assert.match(result.description, /closed at noon.*walk in.*before 3 PM/);
  assert.match(result.description, /Si quedan espacios disponibles.*antes de las 15:00/);
  assert.match(result.description, /Thời hạn ghi danh đã kết thúc lúc 12 giờ trưa/);
  assert.match(result.description, /nếu vẫn còn chỗ trống.*trước 3 giờ chiều/);
  assert.equal(result.attendanceNote, event.attendanceNote);
  assert.deepEqual(polishReviewedEventCopy(result), result);
  const open = polishReviewedEventCopy({ ...event, registration: "required" });
  assert.match(open.description, /Register in advance/);
  assert.doesNotMatch(open.description, /ghi danh đã kết thúc/);
});

test("Tully's Tai Chi listing keeps attendance details without the medical guarantees", () => {
  const event = {
    source: "San Jose Public Library", venue: "Tully Library", title: "Tai Chi for Seniors",
    description: "Join us at Tully Library every Thursday for an hour of Tai Chi exercises. Tai Chi improves strength, flexibility, aerobic conditioning, and balance. It's been proven to improve cardiovascular fitness, lower blood pressure, prevent falls, and help people who have arthritis. Free. No registration required.",
  };
  const fixed = polishReviewedEventCopy(event);
  assert.equal(fixed.description, "Join us at Tully Library every Thursday for an hour of tai chi exercises. Free. No registration required.");
  assert.deepEqual(polishReviewedEventCopy(fixed), fixed);
});

test("a full Midpen project keeps the gate and deadline without an invitation to register", () => {
  const row = libraryAndVolunteerFixture.cases.find(r => r.field === "attendanceNote" && r.refreshed.includes("gate BC01"));
  const event = { ...row.events[0], source: row.source, registration: "full", attendanceNote: row.refreshed };
  const result = polishReviewedEventCopy(event);
  assert.match(result.attendanceNote, /Ages 14.*deadline is Dec 18, 2026\..*waitlist.*gate BC01/);
  assert.doesNotMatch(result.attendanceNote, /Register by/);
  assert.deepEqual(polishReviewedEventCopy(result), result);
  for (const other of [{ registration: "required" }, { url: "https://www.openspace.org/events/guided-activities/walk" }]) {
    assert.equal(polishReviewedEventCopy({ ...event, ...other }).attendanceNote, row.reviewed);
  }
});

test("the museum's verified storytime room and age limit appear once on the page", () => {
  const row = marketsAndStorytime.cases.find(r => r.events[0].title === "Toddler Storytime");
  const event = { ...row.events[0], source: row.source, description: row.refreshed,
    blurb: "Bring children ages 4 and under to storytime in the Wonder Cabinet Forest." };
  const expected = { ...event, description: row.reviewed, blurb: row.reviewed };
  assert.deepEqual(applyVerifiedEventFacts(event), expected);
  assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(expected)), expected);
});

test("market and storytime edits keep revised locations, hours and age limits", () => {
  for (const [title, revise] of [
    ["Mountain View Farmers Market", text => text.replace(/Hope St\. Lots \(Lots 4 & 8\)|lots 4 and 8 on Hope Street/, "Lot 6")],
    ["Family Storytime", text => text.replace("10:30", "9:15").replace("10:55", "9:45")],
    ["Toddler Storytime", text => text.replace("4 and under", "3 and under")],
    ["The Nutcracker: San Francisco Ballet Day Trip", text => text.replace("50", "55")],
    ["On Golden Pond", text => text.replace("11", "18")],
  ]) {
    const row = marketsAndStorytime.cases.find(r => r.events[0].title === title);
    const event = { source: row.source, [row.field]: revise(row.refreshed) };
    assert.notEqual(event[row.field], row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [row.field]: revise(row.reviewed) });
  }
  const noon = { source: "San Jose Public Library", description: "Storytime: 11:45 AM - 12:15 PM." };
  assert.deepEqual(polishReviewedEventCopy(noon), noon);
});

test("library edits retain revised ages, session lengths, times, and volunteer credit", () => {
  for (const [phrase, before, after] of [
    ["interactive storytime with stories", "25", "20"],
    ["preschool storytime in the Orchard Room", "3:30", "2:45"],
    ["preschool storytime in the Orchard Room", "3–5", "4–6"],
    ["These 30-minute sessions", "30", "45"],
    ["This 30-minute storytime features movement", "30", "35"],
    ["Stories and songs for ages", "1 to 2", "2 to 3"],
    ["Help beautify the Edenvale library", "$20", "$15"],
  ]) {
    const row = libraryBooksAndGames.cases.find(r => r.refreshed.includes(phrase));
    const revise = text => text.replace(before, after) + " Check in at the desk.";
    const event = { source: row.source, [row.field]: revise(row.refreshed) };
    assert.ok(event[row.field].includes(after));
    const expected = { ...event, [row.field]: revise(row.reviewed) };
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
  }
});

test("verified descriptions for the laser show and hackathon agree with the reviewed listings", () => {
  for (const [source, title] of [
    ["The Tech Interactive", "Lasers: Kpop Demon Hunters"],
    ["City of Cupertino", "Hack Cupertino"],
  ]) {
    const row = libraryAndCommunityEvents.cases.find(entry => entry.source === source);
    const verified = applyVerifiedEventFacts({ ...row.events[0], source, title });
    assert.equal(verified.description, row.reviewed);
    const expected = { ...verified, title: row.events[0].title };
    for (const copy of storytimesAndPrograms.cases.filter(r => r.source === source)) {
      assert.equal(verified[copy.field], copy.refreshed);
      expected[copy.field] = copy.reviewed;
    }
    // The individual lines still need title punctuation. Together they
    // describe one laser show, so the complete preview is displayed once.
    if (source === "The Tech Interactive") expected.description = expected.blurb;
    assert.deepEqual(polishReviewedEventCopy(verified), expected);
    assert.deepEqual(applyVerifiedEventFacts(expected), expected);
  }
});

test("retained names keep their spacing, punctuation and capitalization after normalization", () => {
  for (const [source, field, reviewed] of [
    ["Santana Row", "description", "Performers include SheNova x Tingna K-pop Dance Group."],
    ["Santana Row", "description", "Visit Santana Row for the 100|OCT car show."],
    ["Santa Clara University", "description", "iSing gives the third performance of its December concert."],
    ["Santa Clara County Library", "title", "Back to Bach Presents The Berenstain Bears Meet Santa Bear"],
    ["City of Cupertino", "description", "Play a 9-hole round of FootGolf, a version of golf in which you kick a soccer ball toward the hole."],
    ["SJSU Events", "description", "STACK Infrastructure is recruiting for jobs in critical infrastructure and data center operations."],
    ["Ticketmaster", "description", "Korean rock band ONEWE returns to the United States on its 2027 'O! New E!volution VI' world tour."],
  ]) {
    const normalized = field === "title" ? cleanTitle(reviewed) : polishDescription(reviewed);
    const event = { source, [field]: normalized };
    assert.deepEqual(polishReviewedEventCopy(event), { source, [field]: reviewed });
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
  }
});

test("retained tour and parking notes survive verification once, with later instructions intact", () => {
  for (const [source, url, note] of [
    ["Stanford Events", "https://events.stanford.edu/event/public-tour-a-closer-look", "Tours are first come, first served."],
    ["Tech CU Arena", "https://www.techcuarena.com/events/detail/holly-jolly-holiday-ice-premier-featuring-alyssa-liu",
      "Arena parking is first come, first served. If the lot fills, use the SJSU South Campus Parking Garage across the street."],
  ]) {
    const original = { source, url, date: "2026-12-13", attendanceNote: note + " Check in at 1 PM." };
    const retained = { ...original, attendanceNote: polishAttendanceNote(original.attendanceNote) };
    const verified = applyVerifiedEventFacts(retained);
    assert.deepEqual(polishReviewedEventCopy(verified), { ...verified, attendanceNote: original.attendanceNote });
  }
});

test("Kepler's Janet Lansbury listing drops an unqualified podcast ranking before publication", () => {
  const row = keplersAndLibraryPrograms.cases.find(r => r.events[0].title === "Janet Lansbury with Ruth Whippman");
  const event = { ...row.events[0], source: row.source, description: polishDescription(row.beforeFacts) };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(verified.description, row.refreshed);
  const reviewed = polishReviewedEventCopy(verified);
  assert.equal(reviewed.description, row.reviewed);
  const retained = { ...reviewed, description: row.reviewed.replace("the podcast", "the #1 podcast") };
  assert.deepEqual(applyVerifiedEventFacts(retained), reviewed);
  const updated = { ...event, description: "Hear the host of Unruffled discuss episode #1." };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
});

test("the verified Kepler's holiday party keeps the reviewed discount and exclusions", () => {
  const row = keplersAndLibraryPrograms.cases.find(r => r.events[0].title === "Kepler's Annual Holiday Party");
  const verified = applyVerifiedEventFacts({ ...row.events[0], source: row.source, description: row.refreshed });
  assert.equal(verified.description, row.reviewed);
  assert.deepEqual(polishReviewedEventCopy(verified), verified);
});

test("bookstore and library copy keeps updated discounts, dates, age limits, and session lengths", () => {
  for (const [before, after] of [
    ["10% off", "15% off"],
    ["Thursday, January 14", "Friday, January 15"],
    ["Teens and adults only.", "Adults only."],
    ["1.5 hours", "2 hours"],
  ]) {
    const row = keplersAndLibraryPrograms.cases.find(r => r.refreshed.includes(before));
    const event = { ...row.events[0], source: row.source, description: row.refreshed.replace(before, after) };
    const reviewed = polishReviewedEventCopy(event);
    assert.ok(reviewed.description.includes(after));
    assert.ok(!reviewed.description.includes(before));
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  }
});

test("revised library signup and payment terms supersede the reviewed wording", () => {
  for (const [before, after] of [
    ["No registration or appointment is required.", "An appointment is required."],
    ["No registration required.", "Register in advance."],
    ["Cash only.", "Cash or card."],
  ]) {
    const rows = libraryAndAuthorTalks.cases.filter(row => row.refreshed.includes(before));
    assert.ok(rows.length, before);
    for (const { source, field, refreshed, events } of rows) {
      const event = { ...events[0], source, [field]: refreshed.replace(before, after) };
      assert.deepEqual(polishReviewedEventCopy(event), event);
    }
  }
});

test("updated book selections, class dates and speaker details survive the display edits", () => {
  for (const [before, after] of [
    ['"Book Scavenger" by Jennifer Chambliss Bertman', '"The Wild Robot" by Peter Brown'],
    ["1989", "1990"],
    ["2014", "2016"],
    ["Tuesday evening", "Wednesday morning"],
    ["Alvin E. Roth", "another guest"],
    ["Genny Rumancik", "a guest speaker"],
    ["Santa Cruz coast", "Monterey coast"],
  ]) {
    const row = libraryAndAuthorTalks.cases.find(row => row.refreshed.includes(before));
    assert.ok(row, before);
    const event = { ...row.events[0], source: row.source, [row.field]: row.refreshed.replace(before, after) };
    const copy = polishReviewedEventCopy(event)[row.field];
    assert.ok(copy.includes(after) && !copy.includes(before), copy);
  }
});

test("new library terms in either language supersede the reviewed class details", () => {
  for (const [before, after] of [
    ["Free. Bilingual.", "Materials cost $5. Bilingual."],
    ["Gratis. Bilingüe.", "El curso cuesta $5. Bilingüe."],
    ["Free. No registration required.", "Free. Registration required."],
    ["No registration is required. Bring your friends", "Register in advance. Bring your friends"],
  ]) {
    const rows = classesAndPerformances.cases.filter(row => row.refreshed.includes(before));
    assert.ok(rows.length, before);
    for (const row of rows) {
      const event = { ...row.events[0], source: row.source, description: row.refreshed.replace(before, after) };
      assert.deepEqual(polishReviewedEventCopy(event), event);
    }
  }
});

test("both Max Amini shows keep revised dates and ticket terms in descriptions and previews", () => {
  const revise = text => text.replace("2002", "2003") + " Tickets cost $45.";
  for (const row of classesAndPerformances.cases.filter(row => row.source === "Ticketmaster")) {
    for (const occurrence of row.events) {
      const event = { ...occurrence, source: row.source, [row.field]: revise(row.refreshed) };
      assert.deepEqual(polishReviewedEventCopy(event), { ...event, [row.field]: revise(row.reviewed) });
    }
  }
});

test("library session edits keep updated print limits, contacts and meditation times", () => {
  for (const row of librarySessions.cases) {
    const revise = text => text.replace("1 hour and 45 minutes", "2 hours and 15 minutes")
      .replace("cz.sjpl@sjlibrary.org", "contact@example.org").replace("8–14", "9–15")
      .replace("20 minutes", "25 minutes").replace("10 minutes", "5 minutes");
    const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) };
    const expected = { ...event, description: revise(latestReviewedCopy(row)) };
    assert.notEqual(event.description, row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
  }
});

test("earlier Calabazas copy keeps both print limits and the warning about their conflict", () => {
  const { published } = JSON.parse(readFileSync(new URL("./fixtures/fact-check-2026-11-07-afternoon.json", import.meta.url)));
  const verified = applyVerifiedEventFacts(published);
  const edited = polishReviewedEventCopy(verified);
  assert.match(edited.description, /no more than 1 hour and 45 minutes to print/);
  assert.match(edited.description, /print time of under 45 minutes/);
  assert.match(edited.attendanceNote, /conflicting print-time limits/);
  assert.equal(edited.attendanceNote, verified.attendanceNote);
});

test("the animation description reflects free admission after the December 15 signup closes", () => {
  const row = librarySessions.cases.find(item => item.refreshed.includes("Stop Motion Studio"));
  const original = craftsAndVolunteersFixture.cases.find(item => item.field === "description" && item.events[0].id === row.events[0].id);
  const refreshed = applyVerifiedEventFacts({
    ...row.events[0], source: row.source, description: polishDescription(original.refreshed),
    registration: "full", attendanceStatus: "needs-confirmation",
    attendanceNote: "Check the library's event page to see whether you can still register or join the waitlist.",
  });
  assert.deepEqual(polishReviewedEventCopy(refreshed), { ...row.events[0], source: row.source, description: row.reviewed });
});

test("stop-motion copy folds in the free admission line only when it stands alone at the end", () => {
  const row = librarySessions.cases.find(item => item.refreshed.includes("Stop Motion Studio"));
  for (const terms of ["Registration required.", "Free. Registration required.", "Free. Materials cost $5."]) {
    const event = { source: row.source, description: row.refreshed.replace(/Free\.$/, terms) };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("Mitchell Park edits preserve new contacts, presentation lengths and attendance instructions", () => {
  for (const row of mitchellPark.cases) {
    const update = text => text.replace(/\S+@gmail\.com/, "contact@example.org")
      .replace("5- to 10-minute", "8- to 12-minute").replace("5 to 10 minutes", "8 to 12 minutes")
      + " Check in at the front desk.";
    const event = { ...row.events[0], source: row.source, description: update(row.refreshed) };
    const expected = { ...event, description: update(row.reviewed) };
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
  }
});

test("the photography meetup keeps the organizer's current time range and email on the first pass", () => {
  const event = {
    source: "Palo Alto City Library",
    description: polishDescription("Ideas for 8-12 min topics, photo stories, or presentations can be emailed to photos@example.org. There will be time for a couple of ideas to be presented at each meeting."),
  };
  assert.equal(polishReviewedEventCopy(event).description,
    "Do you have a topic, photo story, or presentation you can share in 8 to 12 minutes? Email your idea to photos@example.org. There's time to present a couple of ideas at each meeting.");
});

test("NeuroSphere's reviewed preview survives the library grade conflict correction", () => {
  const row = tutoringAndPerformances.cases.find(item => item.events[0].title.startsWith("NeuroSphere:"));
  const event = {
    ...row.events[0], source: row.source, blurb: row.refreshed,
    title: "Neurosphere: Neuroscience and More! Grades 3-8",
    description: "Learn about the brain. This program is open for 2nd-7th graders only.",
  };
  const verified = applyVerifiedEventFacts(event);
  assert.equal(verified.blurb, row.reviewed);
  assert.match(verified.attendanceNote, /grades 3–8.*grades 2–7 only/);
  assert.deepEqual(polishReviewedEventCopy(verified), verified);
  assert.deepEqual(applyVerifiedEventFacts(polishReviewedEventCopy(event)), verified);
});

test("tutoring and volunteer copy follows changes to grades, ages, readers and branches", () => {
  for (const [field, title, update] of [
    ["description", "Reading Buddies", text => text.replace("K–3", "K–4")],
    ["blurb", "Reading Buddies with Grant", text => text.replace("Grant", "Jo").replace("King Library", "Alviso Library")],
    ["blurb", "Homework Help for Grades K-5", text => text.replace("K–5", "K–6")],
    ["description", "Willow Glen Teens Reach Meeting", text => text.replace("13 to 18", "14 to 17").replace("13 and 18", "14 and 17")],
    ["blurb", "Willow Glen Teens Reach Meeting", text => text.replace("13 to 18", "14 to 17")],
    ["blurb", "Reading to Children", text => text.replace("Ms. Jenny", "Ms. Ana").replace("West Valley Library", "Bascom Library")],
  ]) {
    const row = tutoringAndPerformances.cases.find(item => item.field === field && item.events[0].title === title);
    const input = { ...row.events[0], source: row.source, [field]: update(row.refreshed) };
    assert.notEqual(input[field], row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(input), { ...input, [field]: update(row.reviewed) });
  }
});

test("library and show copy follows revised contacts, levels, session lengths and showtimes", () => {
  for (const [field, title, update] of [
    ["description", "LEGO Club", text => text.replace("866-1991", "555-0119").replace("ask@lib.sccgov.org", "help@example.org")],
    ["description", "ELL Beginning English: The Basics", text => text.replaceAll("levels 2–4", "levels 3–5")],
    ["description", "Meditation with Sara", text => text.replace("Sara", "Ari").replace("30 minutes", "45 minutes")],
    ["description", "Winter Origami for School-Age Kids", text => text.replace("3 origami", "4 origami")],
    ["description", "Family Nature Walks", text => text.replace("ages 6", "ages 8")],
    ["blurb", "Jack West: Guitars on Life", text => text.replace("7 PM", "6:30 PM").replace("9 PM", "8:30 PM")],
  ]) {
    const row = libraryAndShowDetails.cases.find(item => item.field === field && item.events[0].title === title);
    const input = { ...row.events[0], source: row.source, [field]: update(row.refreshed) };
    assert.notEqual(input[field], row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(input), { ...input, [field]: update(latestReviewedCopy(row)) });
  }
});

test("library previews follow revised ages and the concert listing keeps revised VIP terms", () => {
  for (const row of libraryAndConcertPreviews.cases.filter(r => r.refreshed.includes("and up."))) {
    const revise = text => text.replace(/\d+ and up/, "10 and up");
    const event = { source: row.source, blurb: revise(row.refreshed) };
    assert.notEqual(event.blurb, row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, blurb: revise(row.reviewed) });
  }

  const vip = libraryAndConcertPreviews.cases.find(row => row.field === "description");
  for (const description of [
    vip.refreshed.replace("1 General Admission Ticket", "2 General Admission Tickets"),
    vip.refreshed.replace("Exclusive signed merch item", "Tour poster"),
  ]) {
    const event = { source: vip.source, description };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("community and stage edits follow revised ticket instructions and leave changed terms alone", () => {
  const game = communityAndStage.cases.find(row => row.field === "description");
  const update = text => text.replace("Tickets are available through Stanford Athletics.", "Tickets go on sale Friday at noon.");
  const event = { source: game.source, description: update(game.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: update(game.reviewed) });

  for (const [before, after] of [
    ["four-game homestand", "three-game homestand"],
    ["early entry and a reserved front section", "a souvenir poster"],
    ["Thursday morning", "Friday evening"],
  ]) {
    const row = communityAndStage.cases.find(entry => entry.refreshed.includes(before));
    const revised = { source: row.source, [row.field]: row.refreshed.replace(before, after) };
    assert.deepEqual(polishReviewedEventCopy(revised), revised);
  }
});

test("toy donations, workshop tickets and reading lists keep revised details", () => {
  for (const [original, replacement, reviewed = original] of [
    ["age 12 or younger", "age 10 or younger"],
    ["$10 for members", "$12 for members"],
    ["April - Etna by Paul Yoon", "April - A new selection", 'April — "Etna" by Paul Yoon'],
  ]) {
    const row = bookTitlesAndPreviews.cases.find(entry => entry.refreshed.includes(original));
    const event = { source: row.source, [row.field]: row.refreshed.replace(original, replacement) };
    const expected = latestReviewedCopy(row).replace(reviewed, replacement);
    assert.ok(expected.includes(replacement));
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [row.field]: expected });
  }
});

test("festival and hockey previews follow updated days and times without overriding new details", () => {
  const preview = source => festivalAndPerformances.cases.find(row => row.source === source && row.field === "blurb");
  for (const [row, revise] of [
    [preview("City of Cupertino"), text => text.replace("Saturday", "Sunday")],
    [preview("Ticketmaster"), text => text.replace("Friday", "Thursday").replace("7:00", "8:30")],
  ]) {
    const event = { source: row.source, blurb: revise(row.refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, blurb: revise(row.reviewed) });
  }
  const game = preview("Ticketmaster");
  const afternoon = { source: game.source, blurb: game.refreshed.replace("night", "afternoon") };
  assert.deepEqual(polishReviewedEventCopy(afternoon), afternoon);
});

test("book and show copy keeps changed selections, credits and extra instructions", () => {
  for (const [title, before, after] of [
    ["Pageturners: Etna by Paul Yoon", "Paul Yoon's Etna", "a new selection"],
    ["Love Actually in Concert", "Love Actually", "another film"],
    ["Disney on Ice presents Jump In!", "Jump In!", "Winter Wonders"],
  ]) {
    const row = booksShowsAndTutoring.cases.find(r => r.field === "blurb" && r.events[0].title === title);
    const event = { source: row.source, title, blurb: row.refreshed.replace(before, after) };
    assert.notEqual(event.blurb, row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
  const row = booksShowsAndTutoring.cases.find(r => r.refreshed.includes("Paul Yoon's Etna"));
  const revise = text => text.replace("Paul Yoon", "P. Yoon") + " Register by Friday.";
  const event = { source: row.source, blurb: revise(row.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, blurb: revise(row.reviewed) });
});

test("library directions and performance titles follow new source copy", () => {
  for (const [before, after] of [
    ["outside the Children's Room", "by the front desk"],
    ["Bring your charged devices and have any passwords you'll need.", "The library will provide a laptop."],
    ["The Bodyguard", "a different musical"],
    ["The San Jose Nutcracker", "another ballet"],
  ]) {
    const rows = libraryInstructionsAndStageTitles.cases.filter(r => r.refreshed.includes(before));
    assert.ok(rows.length, before);
    for (const row of rows) {
      const event = { source: row.source, [row.field]: row.refreshed.replace(before, after) };
      const result = polishReviewedEventCopy(event);
      assert.ok(result[row.field].includes(after));
      assert.deepEqual(result, withLibraryDirections(event));
    }
  }
  const row = libraryInstructionsAndStageTitles.cases.find(r => r.field === "blurb" && r.refreshed.includes("Patty Chang"));
  const updated = text => text.replace("Marci Kwon", "another curator") + " Meet in the lobby at 2 PM.";
  const event = { source: row.source, blurb: updated(row.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, blurb: updated(row.reviewed) });
});

test("toy drive, English club and concert copy keeps revised age, room, registration and season details", () => {
  for (const row of concertsAndLibraryClubs.cases) {
    const { source, field, refreshed, events } = row;
    const update = text => text.replace("7 PM PT", "8 PM PT").replace("12 or younger", "10 or younger")
      .replace("Community Room", "Study Room 2").replace("No registration required.", "Registration required.")
      .replace("25th", "26th");
    if (update(refreshed) === refreshed) continue;
    const event = { ...events[0], source, [field]: update(refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [field]: update(latestReviewedCopy(row)) });
  }
});

test("a new Pageturners selection stays with its author and does not bring back last month's book", () => {
  const { source, refreshed, reviewed } = concertsAndLibraryClubs.cases.find(row => row.source === "Palo Alto City Library");
  const newPick = "April - A Different Book by Another Author";
  const event = { source, description: refreshed.replace("April - Etna by Paul Yoon", newPick) };
  const expected = reviewed.replace('April — "Etna" by Paul Yoon', newPick);
  assert.ok(expected.includes(newPick));
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: expected });
});

test("the author panel keeps revised names, exhibit details and changes to the signing schedule", () => {
  const row = storytimePanelAndSymphony.cases.find(r => r.source === "City Newsletter");
  const retained = row.reviewed.replace(
    "at the Euphrat Museum of Art and buy books before the panel. The authors will sign books afterward.",
    "at the Euphrat Museum before the panel. Afterward, you can buy books and have them signed.",
  );
  const oldListing = { ...row.events[0], source: row.source, description: retained };
  assert.notEqual(retained, row.reviewed);
  assert.equal(polishReviewedEventCopy(oldListing).description, row.reviewed);
  const revise = text => text.replace("Sal Pizarro", "A new moderator").replace("Anna Johnston", "another author")
    .replace("Threads of Resilience", "A New Exhibit") + " Doors open at 6 PM.";
  const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(row.reviewed) });
  const rescheduled = { ...event, description: event.description.replace("signed after", "signed before") };
  assert.deepEqual(polishReviewedEventCopy(rescheduled), rescheduled);
  const unrelated = { ...event, url: "https://example.org/different-panel" };
  assert.deepEqual(polishReviewedEventCopy(unrelated), unrelated);
});

test("volunteer, library and concert copy follows updated dates, times, contacts and durations", () => {
  for (const [phrase, revise] of [
    ["The Historic Orchard is", text => text.replace("1994", "1995").replace("volunteer@grpg.org", "parks@example.org")],
    ["Lapsit Storytime: 11", text => text.replace("11 to", "10:45 to").replaceAll("11:30 a.m.", "11:20 a.m.")],
    ["Storytime A starts", text => text.replace("11:45 a.m.", "11:50 a.m.")],
    ["Lawyers in the Library connects", text => text.replace("20-minute", "30-minute")],
    ["San Jose Jazz presents", text => text.replace("100th", "101st").replace("250th", "251st")],
  ]) {
    const row = volunteersClassesAndConcerts.cases.find(r => r.field === "description" && r.refreshed.includes(phrase));
    const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) };
    assert.notEqual(event.description, row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(row.reviewed) });
  }
});

test("Stay & Play lists a matching end time once and preserves different librarian hours", () => {
  for (const row of storytimesAndPrograms.cases.filter(r => r.tokenRepair)) {
    const event = { ...row.events[0], source: row.source, description: row.refreshed };
    const revised = row.refreshed.replace(/until [\d:]+ PM/, "until 6:45 PM");
    const conflict = { ...event, description: revised };
    assert.deepEqual(polishReviewedEventCopy(conflict), conflict);
    const end = row.refreshed.match(/Stay & Play runs from [^.]+ to ([\d:]+ PM)\./)[1];
    const later = text => text.replace(" to " + end + ".", " to 6:45 PM.");
    const update = { ...event, description: later(revised) };
    assert.notEqual(update.description, conflict.description);
    assert.deepEqual(polishReviewedEventCopy(update), { ...update, description: later(row.reviewed) });
  }
});

test("new STEAM projects and schedule changes pass through the reviewed listing", () => {
  const row = storytimesAndPrograms.cases.find(r => r.events[0].title === "Junior STEAM Club");
  const event = { ...row.events[0], source: row.source, description: row.refreshed };
  const moved = text => text.replace("December 17", "December 18");
  assert.deepEqual(polishReviewedEventCopy({ ...event, description: moved(row.refreshed) }),
    { ...event, description: moved(row.reviewed) });
  const changed = { ...event, description: row.refreshed.replace("Gingerbread Architecture", "Snowflake Science") };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);
});

test("reading lists and recordings keep revised selections, credits and dates", () => {
  for (const [original, replacement, reviewed = original] of [
    ["October: The Tenant by Freida McFadden", "October: A Different Book by Another Author", 'October: "The Tenant" by Freida McFadden'],
    ["January 14 - Love Languages by James Albon", "January 21 - A New Pick by A. Reader", 'January 14 — "Love Languages" by James Albon'],
    ["by Emily A. Austin", "by Another Author"],
    ["October 2022", "February 2023"],
  ]) {
    const row = readingListsAndPerformances.cases.find(r => r.refreshed.includes(original));
    const description = row.refreshed.replace(original, replacement);
    const event = { ...row.events[0], source: row.source, description };
    const expected = latestReviewedCopy(row).replace(reviewed, replacement);
    assert.ok(expected.includes(replacement));
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: expected });
  }
});

const booksIncLaunch = storytimesAndShows.find(({ event }) => event.source === "Books Inc");

test("matchup and reading edits preserve event URLs and survive verified copy updates", () => {
  for (const row of matchupsAndReading.cases) {
    const { source, field, refreshed, events } = row;
    const reviewed = latestReviewedCopy(row);
    for (const occurrence of events) {
      const event = { ...occurrence, source, [field]: refreshed };
      const next = polishReviewedEventCopy(event);
      assert.equal(next[field], reviewed);
      const verified = applyVerifiedEventFacts(next);
      if (occurrence.title === "Noon Year's Eve") {
        // The museum's dated correction includes the venue and all three drops.
        const preview = matchupsAndReading.cases.find(entry =>
          entry.field === "blurb" && entry.events.some(item => item.url === occurrence.url));
        assert.equal(verified.blurb, latestReviewedCopy(preview));
        assert.equal(verified.description, verified.blurb);
      } else if (occurrence.url === booksIncLaunch.event.url) {
        // The dated launch now puts the speakers and book in the preview.
        assert.equal(reviewed, booksIncLaunch.event[field]);
        assert.deepEqual(verified, { ...next, ...booksIncLaunch.reviewed });
      } else {
        assert.equal(verified[field], reviewed);
      }
      if (field === "title" && event.date) {
        assert.ok(eventSlugBase(event));
        assert.equal(eventSlugBase(next), eventSlugBase(event));
      }
    }
  }
});

test("matchup punctuation follows new opponents and leaves other titles alone", () => {
  for (const [source, team] of [
    ["SAP Center", "Sharks"],
    ["SAP Center", "San Jose Sea Lions"],
    ["Santa Clara University", "Santa Clara University Women's Basketball"],
  ]) {
    const event = { source, title: team + " vs New Opponent — Family Day" };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, title: team + " vs. New Opponent — Family Day" });
    const other = { source, title: "Panel Discussion: Research vs Practice" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
  }
});

test("green screen workshops keep the app name in fresh and previously split copy", () => {
  const row = libraryProgramsAndServices.cases.find(r => r.refreshed.includes("free i Movie app"));
  for (const text of [row.refreshed, row.refreshed.replace("i Movie", "iMovie")]) {
    const event = { ...row.events[0], source: row.source, description: polishDescription(text) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: row.reviewed });
  }
});

test("library copy keeps new dates, age limits, volunteer names and the featured poet", () => {
  for (const [title, revise] of [
    ["Reading Partners One-on-One Reading Tutoring", text => text.replace("September 21", "September 28").replace("May 28", "June 4")],
    ["Everyone Can Create: Green Screen Effects", text => text.replace("ages 8", "ages 10")],
    ["Reading to Children", text => text.replace("Ning", "Lin")],
    ["Write a Letter to Santa", text => text.replace("6", "7").replace(/December 1(?:st)?/, "December 3")],
    ["Shiver, Shake, & Stories", text => text.replace("0 to 5", "2 to 6").replace("7 days", "10 days")],
  ]) {
    const row = libraryProgramsAndServices.cases.find(r => r.field === "description" && r.events[0].title === title);
    const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) };
    assert.notEqual(event.description, row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(latestReviewedCopy(row)) });
  }

  const poetry = libraryProgramsAndServices.cases.find(r => r.refreshed.includes("Featured Poet: TBD"));
  const named = "This month's featured poet is Alex Chen. An open mic follows the reading.";
  const revised = poetry.refreshed.replace("This month - Poetry Center San Jose Presents: Featured Poet: TBD Open mic to follow.", named);
  const event = { ...poetry.events[0], source: poetry.source, description: revised };
  assert.equal(polishReviewedEventCopy(event).description,
    poetry.reviewed.replace("This month's featured poet has yet to be announced. An open mic follows the reading.", named));
});

test("library copy follows revised breaks, attendance limits and club ages", () => {
  for (const [title, revise] of [
    ["Homework Help for Grades K-6", text => text.replace("November 11", "November 10").replace("January 4", "January 6")],
    ["Baby Storytime (0–12 Months) + Stay and Play", text => text.replace("30 babies", "24 babies").replace("2 adults", "3 adults")],
    ["Knitting / Crocheting / Tatting / Bobbin Lace Club", text => text.replace("7 or older", "9 or older").replace("7 and up", "9 and up")],
  ]) {
    const row = storytimeStudyAndShows.cases.find(r => r.events[0].title === title);
    const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) };
    assert.notEqual(event.description, row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(row.reviewed) });
  }
});

test("library clubs keep updated grade limits, session times, dates and contacts", () => {
  const revise = text => text.replaceAll("K–8", "K–6").replaceAll("15 minutes", "20 minutes")
    .replaceAll("Thursday, December 31", "Wednesday, December 30")
    .replaceAll("Laura.Pasternack@lib.sccgov.org", "books@example.org");
  for (const row of libraryClubsAndAttendance.cases) {
    const updated = revise(row.refreshed);
    if (updated === row.refreshed) continue;
    const event = { ...row.events[0], source: row.source, [row.field]: updated };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [row.field]: revise(latestReviewedCopy(row)) });
  }
});

test("the book club waitlist follows the current notice, including on a cached blurb", () => {
  const row = libraryClubsAndAttendance.cases.find(r => r.field === "description" && r.events[0].title === "Woodland Adult Book Discussion");
  const event = {
    ...row.events[0], source: row.source, description: row.refreshed,
    blurb: "Join the monthly book club discussion of a contemporary fiction or non-fiction title at Woodland Library.",
  };
  const reviewed = polishReviewedEventCopy(event);
  assert.equal(reviewed.description, row.reviewed);
  assert.match(reviewed.blurb, /Email the library to join the waitlist\./);
  const reopened = {
    ...event, registration: "required",
    description: row.refreshed.replace("Note: We are full at this time, but you can email to be on a waiting list.", "Registration has reopened."),
  };
  assert.deepEqual(polishReviewedEventCopy(reopened), reopened);
});

test("library copy keeps revised booking buttons, waitlist limits, session times and eligibility", () => {
  const update = text => text.replaceAll("Book@Mitchell Park", "Book@Rinconada").replace("two-hour", "one-hour")
    .replace("more than 5 minutes", "more than 10 minutes").replace("ages 0–5", "ages 2–6")
    .replaceAll("11:30", "11:45").replaceAll("11:00", "11:15").replace("30 minutes before storytime", "45 minutes before storytime")
    .replace("30 minutes prior to the start of Storytime", "45 minutes prior to the start of Storytime")
    .replaceAll("6:30 PM", "6:45 PM").replace("December 19", "December 22").replace("5:30 PM", "5:45 PM");
  for (const row of libraryBookingAndStorytimes.cases) {
    const revised = update(row.refreshed);
    if (revised === row.refreshed) continue;
    const event = { ...row.events[0], source: row.source, [row.field]: revised };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [row.field]: update(latestReviewedCopy(row)) });
  }
});

test("the library pickup note only asks readers to confirm while both instructions are present", () => {
  const row = libraryBookingAndStorytimes.cases.find(r => r.field === "attendanceNote" && r.events[0].title === "Family Storytime");
  const note = row.refreshed;
  const listing = { ...row.events[0], source: row.source, description: row.pairedDescription.refreshed };
  const reviewed = { ...listing, description: row.pairedDescription.reviewed, attendanceNote: row.reviewed };
  assert.ok(reviewed.description.includes(reviewed.attendanceNote));
  assert.deepEqual(polishReviewedEventCopy({ ...listing, attendanceNote: note }), reviewed);
  assert.deepEqual(polishReviewedEventCopy({
    ...reviewed, description: polishDescription(reviewed.description), attendanceNote: polishAttendanceNote(reviewed.attendanceNote),
  }), reviewed);
  const revised = { ...listing, description: listing.description.replace("11:30", "11:45"), attendanceNote: row.reviewed };
  assert.deepEqual(polishReviewedEventCopy(revised), revised);
  for (const attendanceNote of [
    note.replace(/A limited number of tickets .*?when the Library opens\. /, ""),
    note.replace(/ A limited number of tickets [^.]+ prior to the start of Storytime\.$/, ""),
  ]) {
    assert.notEqual(attendanceNote, note);
    const event = { ...listing, attendanceNote };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("library edits keep revised ticket times, hourly credits, age limits and winter schedules", () => {
  const update = text => text.replaceAll("30 minutes", "45 minutes").replaceAll("4:15 PM", "4:25 PM")
    .replaceAll("5:45 PM", "5:55 PM").replaceAll("$20", "$12.50").replaceAll("under 15", "under 16")
    .replaceAll("ages 5 and younger", "ages 4 and younger").replaceAll("Team 23222", "Team 43210")
    .replaceAll("December 17", "December 16").replaceAll("December 24", "December 23")
    .replaceAll("5:30 p.m.", "5:45 p.m.").replaceAll("ages 13 and up", "ages 16 and up");
  for (const row of holidayAndLibraryPrograms.cases) {
    const revised = update(row.refreshed);
    if (revised === row.refreshed) continue;
    const event = { ...row.events[0], source: row.source, [row.field]: revised };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [row.field]: update(latestReviewedCopy(row)) });
  }
  const winter = holidayAndLibraryPrograms.cases.find(row => row.events[0].title === "Junior STEAM Club");
  const changed = winter.refreshed.replace("Canceled for Winter Break", "Snowflake Science");
  const { description } = polishReviewedEventCopy({ source: winter.source, description: changed });
  assert.match(description, /December 24 & 31 - Snowflake Science/);
  assert.doesNotMatch(description, /winter break|no sessions/i);
});

test("library copy follows the current session length, age limit, and exhibitor policy", () => {
  const descriptionFor = title => libraryCraftsAndFestival.cases.find(row => row.events[0].title === title);
  const storytime = descriptionFor("Bilingual Mandarin Family Storytime");
  const timed = { source: storytime.source, description: storytime.refreshed.replace("These sessions", "These 25-minute sessions") };
  assert.equal(polishReviewedEventCopy(timed).description,
    storytime.reviewed.replace("Mandarin Chinese.", "Mandarin Chinese during these 25-minute sessions."));
  const collage = descriptionFor("Art Afternoon for Adults and Teens: 3D Collage");
  const older = { source: collage.source, description: collage.refreshed.replaceAll("13+", "16+") };
  assert.equal(polishReviewedEventCopy(older).description, collage.reviewed.replaceAll("13 and up", "16 and up"));
  const festival = descriptionFor("Earth and Arbor Day Festival");
  const updated = festival.refreshed.replace("by invitation only", "selected by lottery").replace("early April", "late March");
  const { description } = polishReviewedEventCopy({ source: festival.source, description: updated });
  assert.match(description, /selected by lottery/);
  assert.match(description, /late March/);
  assert.doesNotMatch(description, /only invited organizations|early April/);
});

test("library descriptions keep revised rooms, books, and registration requirements", () => {
  for (const [before, after] of [
    ["201B", "209A"], ["The Storm by Cynthia Rylant", "Stargirl by Jerry Spinelli"],
    ["No registration required. See you there!", "Registration required."],
  ]) {
    const row = libraryActivitiesAndHike.cases.find(r => r.refreshed.includes(before));
    const event = { ...row.events[0], source: row.source, description: row.refreshed.replace(before, after) };
    const reviewed = polishReviewedEventCopy(event);
    assert.ok(reviewed.description.includes(after));
    assert.ok(!reviewed.description.includes(before));
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  }
});

test("library date, time and hyphen repairs run before the screening and craft edits", () => {
  const movie = screeningConcertAndBasketball.cases.find(row => row.field === "description" && row.refreshed.includes("Home Alone"));
  const craft = craftsAndGames.cases.find(row => row.refreshed.includes("pom-pom photo frame"));
  for (const [row, text] of [
    [movie, movie.refreshed.replace("24, at 2:00 PM", "24 at 2.00 PM")],
    [craft, craft.refreshed.replaceAll("pom-pom", "pom pom")],
  ]) {
    assert.notEqual(text, row.refreshed);
    const event = { ...row.events[0], source: row.source, description: polishDescription(text) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: row.reviewed });
  }
});

test("library and tenant help descriptions keep revised schedules, ticket limits and instructions", () => {
  for (const row of libraryAndTenantHelp.cases) {
    const revise = text => text.replace("Thursday at 11:00 AM", "Tuesday at 10:15 AM")
      .replace("30 minutes", "20 minutes").replace("60 minutes", "45 minutes")
      .replace("11:15", "11:45").replace("50", "45").replace("April 17", "April 24")
      .replace("Registration required.", "Registration is optional.")
      .replace("No registration required.", "Registration required.")
      .replace("Community members can also join online.", "Please attend in person.");
    const description = revise(row.refreshed);
    assert.notEqual(description, row.refreshed);
    const event = { ...row.events[0], source: row.source, description };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(latestReviewedCopy(row)) });
  }
});

test("library and community events keep revised hours, age limits and signup details", () => {
  for (const [phrase, before, after] of [
    ["The Kids' Dash", "9:15 AM", "9:45 AM"],
    ["Late Christmas Eve worship", "4:00 p.m.", "3:30 p.m."],
    ["A second service", "10:00 p.m.", "9:30 p.m."],
    ["overnight Cupertino hackathon", "13–18", "14–18"],
    ["electrical circuit", "15 minutes", "10 minutes"],
    ["Almaden Branch", "ab.sjpl@sjlibrary.org", "desk@example.org"],
  ]) {
    const row = libraryAndCommunityEvents.cases.find(r => r.refreshed.includes(phrase));
    const revise = text => text.replace(before, after) + " Check in at the front desk.";
    const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) };
    assert.ok(event.description.includes(after));
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(latestReviewedCopy(row)) });
  }
  const sale = libraryAndCommunityEvents.cases.find(row => row.source === "Palo Alto City Library");
  const changed = { source: sale.source, description: sale.refreshed.replace("masks are suggested", "masks are required") };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);
});

test("storytimes, crafts and the fun run follow revised schedules, age limits and supply instructions", () => {
  for (const row of storytimesCraftsAndFunRun.cases) {
    const update = text => text.replaceAll("11:30", "11:40").replaceAll("30 minutes", "20 minutes")
      .replaceAll("30 minutos", "20 minutos").replaceAll("10:30", "10:15")
      .replace("12–18", "13–17").replace("7 and under", "8 and under").replace("3.1-mile", "3.2-mile")
      .replace("No registration required.", "Registration required.");
    const event = { ...row.events[0], source: row.source, description: update(row.refreshed) };
    if (row.refreshed.includes("Year of Letters")) {
      const changed = { ...event, description: row.refreshed.replace("We'll have all the supplies on hand", "Bring your own paper") };
      assert.deepEqual(polishReviewedEventCopy(changed), changed);
    } else {
      assert.notEqual(event.description, row.refreshed);
      assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: update(row.reviewed) });
    }
  }
});

test("craft listings follow current age limits, supply instructions and signup requirements", () => {
  for (const row of craftsAndGames.cases.filter(r => r.field === "description")) {
    const revise = text => text.replace("4–11", "5–12").replace("six", "eight").replace("under 5", "under 6")
      .replace("3-by-5-inch", "4-by-6-inch") + " Bring your library card.";
    const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(latestReviewedCopy(row)) });
  }
  const workshop = craftsAndGames.cases.find(r => r.refreshed.includes("No experience necessary!"));
  const revised = workshop.refreshed.replace("All supplies provided.", "Bring your own brushes.")
    .replace("No registration required.", "Registration required.");
  const next = polishReviewedEventCopy({ source: workshop.source, description: revised });
  assert.match(next.description, /Bring your own brushes\./);
  assert.match(next.description, /Registration required\./);
  assert.equal(walkUpSupportedByEventText(next), false);
});

test("Sharks previews follow a rescheduled puck drop and leave revised opponents alone", () => {
  for (const row of craftsAndGames.cases.filter(r => r.source === "Ticketmaster")) {
    const revise = text => text.replace(/Monday|Wednesday/, "Friday").replace("7 PM", "7:30 PM");
    const event = { ...row.events[0], source: row.source, blurb: revise(row.refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, blurb: revise(row.reviewed) });
    const changed = { ...event, blurb: event.blurb.replace(/Canadiens|Blue Jackets/, "Rangers") };
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
});

test("Cupertino screening edits keep the current schedule, room, running time and accessibility instructions", () => {
  const revise = text => text.replace("Thursday, December 24", "Monday, December 28")
    .replace("2:00 PM", "3:15 PM").replace("101", "204").replace("103", "105")
    .replace("7 days", "10 days").replace("ask@lib.sccgov.org", "help@example.org");
  for (const row of screeningConcertAndBasketball.cases.filter(r => r.source === "Santa Clara County Library")) {
    const event = { ...row.events[0], source: row.source, [row.field]: revise(row.refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [row.field]: revise(row.reviewed) });
    const changed = { ...event, [row.field]: event[row.field].replace("Home Alone", "Paddington") };
    assert.deepEqual(polishReviewedEventCopy(changed), changed);
  }
});

test("Campbell storytime keeps new stroller directions and the current accessibility contact", () => {
  const row = campbellLibrary.cases.find(r => r.events[0].title === "Music & Movement Storytime");
  const changeContact = text => text.replace("charlie.roos@lib.sccgov.org", "library@example.org");
  const event = { ...row.events[0], source: row.source, description: changeContact(row.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: changeContact(latestReviewedCopy(row)) });
  const revised = "Vehicle parking may be limited. Please park strollers in the Children's Room.";
  const updated = { ...event, description: revised };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

test("Campbell game descriptions only drop a repeated schedule and keep revised times", () => {
  const programs = campbellLibrary.cases.filter(row => row.events[0].title.includes("Dungeons and Dragons"));
  assert.equal(programs.length, 2);
  for (const row of programs) {
    const changeHours = text => text.replace("3:30 to 5:00", "4:15 to 5:45");
    const event = { ...row.events[0], source: row.source, description: changeHours(row.refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: changeHours(latestReviewedCopy(row)) });
    const description = event.description.replace("The group meets every other week from", "Meetings run from");
    const single = { ...event, description };
    assert.deepEqual(polishReviewedEventCopy(single), single);
  }
});

test("bookstore previews keep new author and branch details and leave longer announcements intact", () => {
  const row = libraryBooksAndGames.cases.find(r => r.refreshed.includes("Lilly Lu"));
  const revise = text => text.replace("Lilly Lu", "Renée O'Connor").replace("Mountain View", "Palo Alto");
  const event = { source: row.source, blurb: revise(row.refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, blurb: revise(row.reviewed) });
  for (const blurb of [
    event.blurb.replace("Death Wish.", "Death Wish and a Q&A."),
    event.blurb.replace("evening", "afternoon"),
    event.blurb.replace("Death Wish", "Another Book"),
  ]) {
    const update = { ...event, blurb };
    assert.deepEqual(polishReviewedEventCopy(update), update);
  }
});

test("home game descriptions follow the current opponent without replacing a revised venue or extra details", () => {
  for (const [source, home, opponent, arena] of [
    ["G League", "Santa Cruz Warriors", "South Bay Lakers", "Kaiser Permanente Arena"],
    ["NHL", "San Jose Sharks", "Oilers", "SAP Center"],
  ]) {
    const description = team => `${home} home game vs. ${team} at ${arena}.`;
    const original = { source, description: description(opponent) };
    assert.equal(polishReviewedEventCopy(original).description, `The ${home} host the ${opponent} at ${arena}.`);
    for (const changed of [
      description("Opponent"), description("The Visitors"),
      description(opponent).replace(arena, "another arena"),
      description(opponent) + " Check the new start time.",
    ]) {
      const updated = { source, description: changed };
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  }
});

const lapsitAndAcademies = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-18-lapsit-and-academies.json", import.meta.url)));
for (const { event, sessions = [], cached, reviewed } of lapsitAndAcademies) {
  for (const input of [event, ...sessions.map(session => ({ ...event, ...session }))]) {
    test("show one age limit or class schedule for " + input.title + " on " + input.date, () => {
      const expected = { ...input, ...reviewed };
      for (const row of [input, expected]) {
        assert.deepEqual(polishReviewedEventCopy(Object.freeze(row)), expected);
        const fresh = applyVerifiedEventFacts({ ...row, description: polishDescription(row.description) });
        assert.deepEqual(polishReviewedEventCopy(fresh), expected);
        if (cached) assert.deepEqual(polishReviewedEventCopy({ ...row, blurb: cached }), expected);
      }
      assert.equal(classifyAudienceAge(expected), classifyAudienceAge(input));
      assert.equal(registrationFromInstructions(expected.description), registrationFromInstructions(input.description));
      assert.equal(walkUpSupportedByEventText(expected), walkUpSupportedByEventText(input));
      assert.equal(eventCopyFactConflict(expected.blurb, expected), null);
      const changes = [{ venue: "Other venue" }, { blurb: "Revised preview." }, { registration: "closed" }];
      if (input.attendanceNote) {
        assert.equal(expected.description, input.attendanceNote);
        // Los Altos Hills lists the class hours before the dates in prose and after them in the note.
        assert.deepEqual(numbers(expected.description).sort(), numbers(input.description).sort());
        changes.push({ attendanceNote: undefined }, { attendanceNote: input.attendanceNote.replace("6–9 PM", "6–8 PM") },
          { description: input.description.replace("6 to 9 PM", "6 to 8 PM") });
      } else {
        assert.equal((expected.blurb + expected.description).match(/12 months/g)?.length, 1);
        const revise = text => text.replace("at least 7 days", "at least 10 days").replace("ask@lib.sccgov.org", "access@example.org");
        assert.equal(polishReviewedEventCopy({ ...input, description: revise(input.description) }).description, revise(expected.description));
        changes.push({ description: input.description.replace("12 months", "10 months") },
          { description: input.description.replace("15 to 20 minutes", "20 to 30 minutes") });
      }
      for (const change of changes) {
        const newer = { ...input, ...change };
        assert.deepEqual(polishReviewedEventCopy(newer), newer);
      }
    });
  }
}

test("Campbell academy copy keeps the verified schedule, price and eligibility on fresh and retained listings", () => {
  const { event, refreshed, reviewed } = clubsAndClasses.verifiedCase;
  const expected = { ...event, ...reviewed, description: latestReviewedField("description", reviewed.description, event.source) };
  const published = { ...expected, ...lapsitAndAcademies.find(row => row.event.id === event.id).reviewed };
  for (const input of [event, { ...event, ...refreshed }, expected, published]) {
    const verified = applyVerifiedEventFacts(input);
    assert.deepEqual(verified, published);
    assert.deepEqual(polishReviewedEventCopy(verified), published);
  }
  for (const field of ["description", "blurb"]) {
    assert.deepEqual(numbers(reviewed[field]), numbers(refreshed[field]));
  }
});

test("library copy follows revised grade ranges, class sizes, times and meeting days", () => {
  for (const [phrase, before, after, expected] of [
    ["Reading Buddies provides students", "grades K-3", "grades K-4", "grades K–4"],
    ["Stuck with a technology question", "Tuesday mornings", "Friday mornings", "Friday mornings"],
    ["Maximum class size", "Maximum class size is 15", "Maximum class size is 20", "limited to 20 students"],
    ["Maximum class size", "3 to 4:30 PM", "4 to 5:30 PM", "runs from 4 to 5:30 PM"],
    ["Si quedan espacios", "grado 4 a 8", "grado 5 a 9", "de 5.º a 9.º grado"],
    ["nếu vẫn còn chỗ trống", "lớp 4-8", "lớp 5-9", "từ lớp 5 đến lớp 9"],
  ]) {
    const row = readingAndTechHelp.cases.find(r => r.refreshed.includes(phrase));
    const description = row.refreshed.replace(before, after) + " Contact the library for details.";
    assert.ok(description.includes(after));
    const event = { ...row.events[0], source: row.source, description };
    const next = polishReviewedEventCopy(event);
    assert.ok(next.description.includes(expected), expected);
    assert.match(next.description, /Contact the library for details\.$/);
    assert.deepEqual(numbers(next.description), numbers(description));
    assert.deepEqual(next, { ...event, description: next.description });
    assert.deepEqual(polishReviewedEventCopy(next), next);
  }
});

test("library session instructions keep their punctuation in descriptions and attendance notes", () => {
  for (const [source, copy] of [
    ["San Jose Public Library", "Sessions are first come, first served."],
    ["San Jose Public Library", "Tutoring is first come, first served."],
    ["Palo Alto City Library", "Help is first come, first served. Bring your devices fully charged. Make sure you have any passwords you'll need."],
  ]) {
    const event = { source, description: polishDescription(copy), attendanceNote: polishAttendanceNote(copy) };
    assert.deepEqual(polishReviewedEventCopy(event), { source, description: copy, attendanceNote: copy });
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
  }
});

test("reading, class and fair edits follow the publisher's new names, dates and limits", () => {
  for (const [phrase, before, after, expected] of [
    ["practice with Pearl", "Pearl", "Luz", "Luz works one-on-one with children"],
    ["practice with Pearl", "Saturdays", "Tuesdays", "On Tuesdays, children in grades K–5 can practice reading with Pearl."],
    ["practice with Grant", "K–5", "K–4", "grades K–4"],
    ["Instruction on the week's concept", "15-20 minutes", "20-25 minutes", "first 20–25 minutes"],
    ["weekly drop-in program. For children", "grades 3-5", "grades 4-6", "only to children in grades 4–6"],
    ["Let's make a winter craft", "ages 5+", "ages 8+", "ages 8 and up"],
    ["Play chess and meet other kids", "grades K-8", "grades K-6", "grades K–6"],
    ["Makers Market's Local Artist Street Fair", "December 12, 2026", "January 9, 2027", "on January 9, 2027."],
    ["form will be posted here", "in January", "in March", "in March. Register to receive email updates."],
  ]) {
    const { source, field, refreshed } = readingAndWorkshops.cases.find(row => row.refreshed.includes(phrase));
    assert.ok(refreshed.includes(before));
    const text = refreshed.replaceAll(before, after) + " See the updated schedule.";
    const event = { source, [field]: text };
    const next = polishReviewedEventCopy(event);
    assert.ok(next[field].includes(expected), expected);
    assert.ok(next[field].endsWith(" See the updated schedule."));
    assert.deepEqual(numbers(next[field]), numbers(text));
    assert.deepEqual(polishReviewedEventCopy(next), next);
  }
});

test("revised library pickup and registration instructions supersede the old event page directions", () => {
  for (const [before, after] of [
    ["Or you can place a copy on hold here.", "The waitlist is closed."],
    ["The registration form will be posted here in January.", "Register by phone starting in March."],
  ]) {
    const { source, refreshed } = readingAndWorkshops.cases.find(row => row.refreshed.includes(before));
    const event = { source, description: refreshed.replace(before, after) };
    const next = polishReviewedEventCopy(event);
    assert.ok(next.description.includes(after));
    assert.doesNotMatch(next.description, /library's event page|on its event page/);
    assert.deepEqual(polishReviewedEventCopy(next), next);
  }
});

test("reviewed event descriptions preserve registration and walk-in signals", () => {
  for (const row of [
    ...libraryCleanupAndExpo.cases, ...libraryCraftsAndHolidays.cases, ...libraryDatesAndShows.cases, ...robotAuthorAndStage.cases,
    ...libraryProgramsAndBookFair.cases, ...cupertinoAndClasses.cases,
    ...stageBooksAndMass.cases, ...libraryWorkshopsAndSocial.cases,
    ...libraryAdmissionAndActivities.cases, ...libraryRangesAndTourDates.cases, ...techHelpAndReading.cases,
    ...workshopsAndVolunteering.cases, ...libraryAttendanceAndWorkshops.cases,
    ...performancesWorkshopsAndHours.cases, ...ticketsStorytimesAndExhibits.cases, ...presenterClaims.cases,
    ...readingGroupsAndAdmission.cases, ...studySpacesAndCityPrograms.cases, ...gamesAndPrograms.cases,
    ...marketsAndStorytime.cases, ...libraryBooksAndGames.cases, ...campbellLibrary.cases,
    ...screeningConcertAndBasketball.cases, ...craftsAndGames.cases, ...storytimesCraftsAndFunRun.cases,
    ...libraryAndCommunityEvents.cases, ...libraryAndTenantHelp.cases, ...libraryActivitiesAndHike.cases,
    ...keplersAndLibraryPrograms.cases, ...libraryCraftsAndFestival.cases, ...holidayAndLibraryPrograms.cases,
    ...libraryBookingAndStorytimes.cases, ...libraryClubsAndAttendance.cases, ...storytimeStudyAndShows.cases,
    ...libraryProgramsAndServices.cases, ...libraryAndShowDetails.cases, ...tutoringAndPerformances.cases,
    ...libraryAndConcertPreviews.cases, ...communityAndStage.cases, ...bookTitlesAndPreviews.cases,
    ...festivalAndPerformances.cases, ...booksShowsAndTutoring.cases, ...libraryInstructionsAndStageTitles.cases,
    ...matchupsAndReading.cases, ...concertsAndLibraryClubs.cases, ...readingListsAndPerformances.cases,
    ...storytimesAndPrograms.cases, ...volunteersClassesAndConcerts.cases, ...storytimePanelAndSymphony.cases,
    ...campusAndCommunity.cases, ...libraryCraftsAndMeditation.cases, ...campusLibraryAndHikes.cases,
    ...concertsAndLibraryWorkshops.cases, ...techHelpTrailsAndShows.cases, ...almadenBooking.cases, ...libraryNotes.cases,
    ...libraryWorkshopsAndCupertino.cases, ...libraryProgramsAndRibbonCutting.cases, ...december14Evening.cases,
    ...lateLibrary.cases, ...workshopSignup.cases, ...readingPartnersSpanish.cases, ...vietnameseLibrary.cases,
    ...libraryClasses.cases, ...classesAndPerformances.cases, ...libraryAndAuthorTalks.cases,
  ].filter(r => r.field === "description")) {
    for (const occurrence of row.events) {
      const event = { ...occurrence, source: row.source, description: row.refreshed };
      const reviewed = polishReviewedEventCopy(event);
      assert.equal(walkUpSupportedByEventText(reviewed), walkUpSupportedByEventText(event), event.title);
      assert.equal(registrationFromInstructions(reviewed.description), registrationFromInstructions(event.description), event.title);
    }
  }
});

test("library activities keep revised team sizes, age ranges and capacity limits", () => {
  for (const [title, revise] of [
    ["Family Trivia Day", text => text.replace(/2[-–]6 people/, "3–8 people")],
    ["Mini Makers", text => text.replaceAll(/ages 2[-–]5/g, "ages 3–6").replace("30 children", "24 children")],
  ]) {
    const row = libraryProgramsAndBookFair.cases.find(r => r.field === "description" && r.events[0].title === title);
    const updated = revise(row.refreshed) + " Bring a library card.";
    assert.notEqual(updated, row.refreshed + " Bring a library card.");
    const event = { ...row.events[0], source: row.source, description: polishDescription(updated) };
    const expected = revise(latestReviewedCopy(row)) + " Bring a library card.";
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: expected });
    assert.deepEqual(numbers(expected), numbers(updated));
  }
});

test("holiday and book club edits preserve new times, signup instructions and book selections", () => {
  const rows = bookClubAndHolidayEvents.cases.filter(row => row.field === "description");
  for (const [title, revise] of [
    ["Wee Explore the North Pole", text => text.replace("11 a.m.", "10 a.m.")],
    ["Changemakers Book Club for Grades 1 and 2", text => text.replace("December 1", "December 3")],
  ]) {
    const row = rows.find(r => r.events[0].title === title);
    const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) };
    assert.notEqual(event.description, row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(latestReviewedCopy(row)) });
  }
  const club = rows.find(row => row.events[0].title.startsWith("Changemakers Book Club"));
  const revised = club.refreshed.replace(/"Sarah Ponakey, [^"]+" by Sita MacMillan/, '"A Different Book" by A. Writer');
  const next = polishReviewedEventCopy({ source: club.source, description: revised });
  assert.match(next.description, /"A Different Book" by A\. Writer/);
  assert.doesNotMatch(next.description, /Sarah Ponakey|Sita MacMillan/);
});

test("concert blurbs follow revised age limits and leave different ID policies alone", () => {
  for (const row of bookClubAndHolidayEvents.cases.filter(row => row.source === "Ticketmaster")) {
    const event = { ...row.events[0], source: row.source, blurb: row.refreshed.replace("21", "18") };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, blurb: latestReviewedCopy(row).replace("21", "18") });
    const updated = { ...event, blurb: event.blurb.replace("valid ID", "a passport") };
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("library copy keeps updated workshop limits, closing times, and stroller directions", () => {
  const descriptions = storytimeAndSignups.cases.filter(row => row.field === "description");
  for (const [title, before, after] of [
    ["Medicare Mysteries Solved!", "10 people", "12 people"],
    ["Sunday CrafterNoon", "3:30 PM", "4:15 PM"],
    ["Family Storytime", /in the Children's [Rr]oom/, "outside the meeting room"],
  ]) {
    const row = descriptions.find(r => r.events[0].title === title);
    const event = { ...row.events[0], source: row.source, description: row.refreshed.replace(before, after) };
    assert.notEqual(event.description, row.refreshed);
    const expected = latestReviewedCopy(row).replace(before, after);
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: expected });
  }
});

test("fresh Cupertino and TheatreWorks listings keep reviewed copy and verified admission details", () => {
  for (const row of cupertinoAndClasses.cases.filter(r => r.beforeFacts)) {
    for (const occurrence of row.events) {
      const verified = applyVerifiedEventFacts({
        ...occurrence, source: row.source, description: polishDescription(row.beforeFacts),
      });
      const expected = { ...verified, description: latestReviewedCopy(row) };
      assert.deepEqual(polishReviewedEventCopy(verified), expected);
      assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(expected)), expected);
    }
  }
});

test("Cupertino and Palo Alto edits keep new grade limits, signup instructions, and rain locations", () => {
  const descriptions = cupertinoAndClasses.cases.filter(r => r.field === "description");
  const bee = descriptions.find(r => r.events[0].title === "Cupertino Spelling Bee");
  const update = { ...bee.events[0], source: bee.source, description: bee.refreshed.replace("2-5", "3-6") + " Register online." };
  assert.deepEqual(polishReviewedEventCopy(update), {
    ...update, description: latestReviewedCopy(bee).replace("2–5", "3–6") + " Register online.",
  });
  for (const [title, before, after] of [
    ["Line Dancing with Sandy and Kent", "the Midtown Room", "the Adobe Room"],
    ["Tai Chi with Nelson Ng", "You must sign in upon arrival.", "Please register in advance."],
  ]) {
    const row = descriptions.find(r => r.events[0].title === title);
    const description = row.refreshed.replace(before, after);
    assert.notEqual(description, row.refreshed);
    const result = polishReviewedEventCopy({ source: row.source, description });
    assert.ok(result.description.includes(after));
    assert.ok(!result.description.includes(before));
  }
});

test("the Books Inc calendar and retained launch copy agree on the speakers, event link and finish time", () => {
  const rows = stageBooksAndMass.cases.filter(row => row.source === "Books Inc");
  const listing = { ...rows[0].events[0], source: "Books Inc" };
  const expected = { ...listing, ...Object.fromEntries(rows.map(row => [row.field, latestReviewedCopy(row)])) };
  const raw = { ...listing, url: "https://www.booksinc.com/pages/events", endTime: null, description: "" };
  const retained = { ...listing, ...Object.fromEntries(rows.map(row => [row.field, row.refreshed])) };
  assert.equal(booksIncLaunch.event.url, expected.url);
  assert.equal(booksIncLaunch.event.blurb, expected.blurb);
  assert.equal(booksIncLaunch.event.description, expected.description);
  const published = { ...expected, ...booksIncLaunch.reviewed };
  for (const input of [raw, retained, expected, published]) {
    assert.deepEqual(applyVerifiedEventFacts(input), published);
    assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(input)), published);
  }
});

test("full-length San Jose Nutcracker blurbs distinguish the ballet company and orchestra", () => {
  const source = "San Jose Theaters";
  const expected = 'See New Ballet perform "The San Jose Nutcracker" in full at the California Theatre, with live music by Symphony San Jose.';
  for (const blurb of [
    "Watch Symphony San Jose's full production of The San Jose Nutcracker at the California Theatre.",
    "Watch Symphony San Jose's production of The San Jose Nutcracker at the California Theatre during their 25th Anniversary Season.",
    expected,
  ]) {
    assert.equal(polishReviewedEventCopy({ source, blurb }).blurb, expected);
    assert.equal(polishReviewedEventCopy({ source: "Another publisher", blurb }).blurb, blurb);
  }
  const short = "My Very First Nutcracker is a one-act performance.";
  assert.equal(polishReviewedEventCopy({ source, blurb: short }).blurb, short);
});

test("concert and Mass copy keeps revised times, runtime and any additional ticket details", () => {
  for (const [title, before, after] of [
    ["MusiComedy", "7:30 p.m.", "8:15 p.m."],
    ["Roy Orbison Returns", "90-minute", "105-minute"],
    ["Christmas Eve 5 PM Mass", "5 PM", "5:30 PM"],
    ["Student Candlelight Mass", "8 PM", "6:30 PM"],
  ]) {
    const rows = stageBooksAndMass.cases.filter(r => r.events[0].title === title);
    assert.ok(rows.length, title);
    for (const row of rows) {
      const update = text => text.replace(before, after) + " Tickets are available at the door.";
      const event = { source: row.source, [row.field]: update(row.refreshed) };
      assert.ok(event[row.field].includes(after));
      assert.deepEqual(polishReviewedEventCopy(event), { ...event, [row.field]: update(latestReviewedCopy(row)) });
    }
  }
});

test("library copy keeps revised ages, dates, credentials and room numbers", () => {
  for (const [title, field, before, after] of [
    ["Mindful Movement: Yoga for Kids", "description", /6[-–]10/, "8–12"],
    ["Mindful Movement: Yoga for Kids", "blurb", "6 to 10", "8 to 12"],
    ["Wacky Wednesdays: Polar Bear craft", "description", "December 16", "December 23"],
    ["BYOB (Bring Your Own Book) Book Club", "description", "January 28", "January 21"],
    ["Personal Finance Series", "description", "4021758", "7654321"],
    ["Personal Finance Series", "blurb", "Room 201", "Room 106"],
  ]) {
    const row = libraryWorkshopsAndSocial.cases.find(c => c.field === field && c.events[0].title.startsWith(title));
    const revise = text => text.replace(before, after) + " See the library calendar for updates.";
    const event = { ...row.events[0], source: row.source, [field]: revise(row.refreshed) };
    assert.ok(event[field].includes(after), title);
    const reviewedTitle = latestReviewedField("title", event.title, row.source);
    assert.deepEqual(polishReviewedEventCopy(event), {
      ...event, title: reviewedTitle, [field]: revise(latestReviewedCopy(row)),
    });
  }
});

test("library activity copy follows revised ages, ticket limits and signup instructions", () => {
  for (const [title, field, before, after] of [
    ["Indoor Family Storytime", "description", "50 participants", "35 participants"],
    ["Teen Craft & Connect", "description", "12–18", "13–17"],
    ["Math Olympiad Club", "description", /8[-–]11/, "9–12"],
    ["Math Olympiad Club", "blurb", /8[-–]11/, "9–12"],
    ["Everyone Can Code", "description", /8[-–]15/, "9–16"],
  ]) {
    const row = libraryAdmissionAndActivities.cases.find(c => c.field === field
      && c.events[0].title.startsWith(title) && c.refreshed.match(before));
    const revise = text => text.replace(before, after) + " See the updated calendar.";
    const event = { ...row.events[0], source: row.source, [field]: revise(row.refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [field]: revise(latestReviewedCopy(row)) });
  }
  const row = libraryAdmissionAndActivities.cases.find(c => c.events[0].title === "Teen Craft & Connect");
  const description = row.refreshed.replace("No registration—just show up and be ready to have fun!", "Registration is required.");
  const event = { ...row.events[0], source: row.source, description, registration: "required" };
  const reviewed = polishReviewedEventCopy(event);
  assert.match(reviewed.description, /Registration is required\.$/);
  assert.doesNotMatch(reviewed.description, /drop in|no registration/i);
  assert.equal(reviewed.registration, event.registration);
});

test("calendar edits follow revised dates, times, grades and ages without changing signup instructions", () => {
  for (const [title, field, before, after] of [
    ["Spring Tour", "description", /April 23[-–]24, 2027/g, "May 7–8, 2027"],
    ["Light the World Giving Machines Kickoff", "description", "6:00 PM", "5:45 PM"],
    ["Homework Help for Grades K-6", "description", /grades K[-–]6/g, "grades K–7"],
    ["Homework Help for Grades K-6", "blurb", "3 PM", "4:15 PM"],
    ["Tutoring Kidz", "description", /5[-–]12/g, "6–13"],
    ["Intermediate Dungeons and Dragons for Tweens", "description", "January 6", "January 8"],
    ["Introduction to Dungeons and Dragons for Tweens", "blurb", /8[-–]12/g, "9–13"],
  ]) {
    const row = libraryRangesAndTourDates.cases.find(c => c.events[0].title === title && c.field === field
      && c.refreshed.match(before));
    const revise = text => text.replaceAll(before, after)
      + " Contact the organizer at desk@example.org.";
    const event = { ...row.events[0], source: row.source, [field]: revise(row.refreshed) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [field]: revise(latestReviewedCopy(row)) });
  }
  const tutoring = libraryRangesAndTourDates.cases.find(c => c.events[0].title === "Tutoring Kidz");
  const description = tutoring.refreshed.replace("Free. No registration required.", "Registration is required.");
  const event = { ...tutoring.events[0], source: tutoring.source, description, registration: "required" };
  const revised = polishReviewedEventCopy(event);
  assert.match(revised.description, /Registration is required\.$/);
  assert.doesNotMatch(revised.description, /\bfree\b|no registration/i);
  assert.equal(revised.registration, "required");
});

test("library copy keeps revised grades, game hours, room deadlines and course lengths", () => {
  for (const [title, revise] of [
    ["Reading to Children", text => text.replace(/K(?: to |–)3/, "K–4")],
    ["Board Game Night for Adults", text => text.replace("6 to 8 p.m.", "5:30 to 7 p.m.")],
    ["Board Game Sunday!", text => text.replace("2:00 PM to 3:30 PM", "1:15 PM to 3:00 PM")
      .replace("closes at 3:30 PM", "closes at 3:15 PM")],
    ["Learn English: Beyond the Basics", text => text.replace("8-week", "10-week")],
  ]) {
    const row = techHelpAndReading.cases.find(candidate => candidate.events[0].title === title);
    const suffix = " Check in at the desk 10 minutes early.";
    const event = { ...row.events[0], source: row.source, [row.field]: revise(row.refreshed) + suffix };
    assert.notEqual(event[row.field], row.refreshed + suffix);
    const expected = { ...event, [row.field]: revise(latestReviewedCopy(row)) + suffix };
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
  }
});

test("Branner exhibit hours and end date appear once on new and retained listings", () => {
  const { event, reviewed } = performancesWorkshopsAndHours.brannerExhibit;
  const visitorInstructions = event.attendanceNote.split(" View Monday")[0];
  const expected = { ...event, attendanceNote: reviewed };
  for (const attendanceNote of [visitorInstructions, event.attendanceNote, reviewed]) {
    const verified = applyVerifiedEventFacts({ ...event, attendanceNote });
    assert.deepEqual(verified, expected);
    assert.deepEqual(polishReviewedEventCopy(verified), expected);
  }
  const revised = { ...event, date: "2026-12-19", attendanceNote: "See the library calendar for holiday hours." };
  assert.deepEqual(applyVerifiedEventFacts(revised), revised);
});

test("revised museum hours, check-in times and exhibit end dates survive copy editing", () => {
  for (const [phrase, before, after] of [
    ["Mon & Fri", "8 PM", "7:30 PM"],
    ["February 22", "February 22", "March 1"],
    ["two Welcome Tables", "10:30", "10:45"],
  ]) {
    const row = performancesWorkshopsAndHours.cases.find(r => r.field === "attendanceNote" && r.refreshed.includes(phrase));
    const revise = text => text.replace(before, after) + " Call the front desk for details.";
    const event = { ...row.events[0], source: row.source, attendanceNote: revise(row.refreshed) };
    assert.ok(event.attendanceNote.includes(after));
    const next = polishReviewedEventCopy(event);
    assert.deepEqual(next, { ...event, attendanceNote: revise(latestReviewedCopy(row)) });
    assert.equal(registrationFromInstructions(next.attendanceNote), registrationFromInstructions(event.attendanceNote));
    assert.deepEqual(polishReviewedEventCopy(next), next);
  }
});

test("new cast credits, set lists and workshop details take precedence over reviewed phrases", () => {
  for (const [field, before, after] of [
    ["description", "Aldo Billingslea", "a new cast member"],
    ["description", "You've Got a Friend", "So Far Away"],
    ["blurb", "Bea Byrne", "a guest artist"],
    ["attendanceNote", "Tues and Wed", "Wed only"],
    ["attendanceNote", "on a first-come, first-served basis", "by reservation only"],
  ]) {
    const row = performancesWorkshopsAndHours.cases.find(r => r.field === field && r.refreshed.includes(before));
    const event = { source: row.source, [field]: row.refreshed.replace(before, after) };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("library attendance notes retain new limits, pickup instructions and Zoom contacts", () => {
  for (const [title, revise] of [
    ["Indoor Family Storytime", text => text.replace("50 participants", "45 participants").replace("30 minutes", "20 minutes")],
    ["Milpitas Children's Chess Club", text => text.replace("K-8", "K-5").replace("K–8", "K–5")],
    ["Math Olympiad Club", text => text.replace("jessica.chung@sjlibrary.org", "math@example.org")],
  ]) {
    const row = libraryAttendanceAndWorkshops.cases.find(r => r.field === "attendanceNote" && r.events[0].title === title);
    const suffix = " Check with the library for updates.";
    const event = { ...row.events[0], source: row.source, attendanceNote: revise(row.refreshed) + suffix };
    assert.notEqual(event.attendanceNote, row.refreshed + suffix);
    const next = polishReviewedEventCopy(event);
    assert.deepEqual(next, { ...event, attendanceNote: revise(latestReviewedCopy(row)) + suffix });
    assert.equal(registrationFromInstructions(next.attendanceNote), registrationFromInstructions(event.attendanceNote));
    assert.equal(walkUpSupportedByEventText(next), walkUpSupportedByEventText(event));
    assert.deepEqual(polishReviewedEventCopy(next), next);
  }
});

test("library workshops and volunteering keep new times, ages, rates, rooms and contact details", () => {
  for (const [title, revise] of [
    ["Volunteer Away Your Fines", text => text.replace("$20", "$25").replace("first five", "first six")
      .replace("4:45 p.m.", "3:40 p.m.").replace("5:00 p.m.", "4:00 p.m.").replace("6:00 p.m.", "5:30 p.m.")
      .replace("18", "17").replace("15", "14").replace("808-3036", "555-0123")],
    ["Bilingual Family Storytime", text => text.replaceAll("11:30", "11:40").replace("30 minutes", "20 minutes")],
    ["Mindful Movement", text => text.replace(/6[-–]10/, "7–11")],
    ["Teen Story Workshop", text => text.replace("January 16", "January 23").replace("Room 201", "Room 305B")],
    ["Winter Greetings", text => text.replace("3×5", "4×6").replace("3-by-5", "4-by-6")],
    ["Afterschool Stories", text => text.replace("3rd Wednesday", "2nd Friday")],
  ]) {
    const row = workshopsAndVolunteering.cases.find(c => c.field === "description" && c.events[0].title.startsWith(title));
    const suffix = " Check the calendar for updates.";
    const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) + suffix };
    assert.notEqual(event.description, row.refreshed + suffix);
    const expected = { ...event, description: revise(latestReviewedCopy(row)) + suffix };
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
  }
});

test("Tully's cached tai chi preview follows the matching session only", () => {
  const row = workshopsAndVolunteering.cases.find(c => c.events[0].title === "Tai Chi for Seniors");
  const event = { ...row.events[0], source: row.source, blurb: row.refreshed };
  for (const changed of [
    { ...event, description: "This week's class lasts 45 minutes." },
    { ...event, blurb: "Practice tai chi in the library's community room." },
    { ...event, venue: "Another Library" },
  ]) assert.deepEqual(polishReviewedEventCopy(changed), withLibraryDirections(changed));
});

test("the line dancing introduction preserves the instructor's current experience guidance", () => {
  const row = techHelpAndReading.cases.find(c => c.field === "description" && c.events[0].title.startsWith("Line Dancing"));
  const note = " Some line dancing experience is preferred but not required.";
  const event = { ...row.events[0], source: row.source, description: row.refreshed.replace(note, "") };
  assert.equal(polishReviewedEventCopy(event).description, latestReviewedCopy(row).replace(note, ""));
  const changed = { ...event, description: row.refreshed.replace(note, " Prior experience is required.") };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);
});

test("West Valley workshop copy keeps eligibility and advance signup rules after registration ends", () => {
  for (const [title, audience, requirement] of [
    ["The Science of Viruses for Kids", /children ages 9–13/i, "Pre-registration is required."],
    ["AI Made Simple for Adults and Seniors", /adults and seniors/i, "Registration is required."],
  ]) {
    const row = reviewedCases.find(c => c.field === "description" && c.events[0].title === title
      && c.events[0].venue === "West Valley Library");
    const description = row.refreshed.replace("8-12", "9-13") + " Bring a library card.";
    const event = { ...row.events[0], source: row.source, description: polishDescription(description) };
    const open = polishReviewedEventCopy({ ...event, registration: "required" });
    assert.ok(open.description.includes(requirement));
    assert.equal(open.registration, "required");
    for (const registration of ["closed", "full"]) {
      const input = { ...event, registration };
      const reviewed = polishReviewedEventCopy(input);
      assert.doesNotMatch(reviewed.description, /can register|invited to register/i);
      assert.match(reviewed.description, audience);
      assert.ok(reviewed.description.includes(requirement));
      assert.match(reviewed.description, /Bring a library card\.$/);
      assert.deepEqual({ ...reviewed, description: input.description }, input);
      assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
    }
  }
});

test("West Valley can retain a previously edited science listing after signup closes", () => {
  const event = {
    source: "San Jose Public Library", venue: "West Valley Library", registration: "closed",
    description: "Children ages 8–12 can register for this STEM program. They'll explore viruses through interactive presentations and hands-on modeling. Free. Pre-registration is required.",
  };
  assert.equal(polishReviewedEventCopy(event).description,
    "In this STEM program, children ages 8–12 explore viruses through interactive presentations and hands-on modeling. Free. Pre-registration is required.");
  const revised = { ...event, registration: "required", description: "Children ages 8–12 can register for this STEM program by phone." };
  assert.deepEqual(polishReviewedEventCopy(revised), revised);
});

test("Bascom drops repeated membership ages only when the meeting has the same age range", () => {
  const row = libraryRangesAndTourDates.cases.find(c => c.events[0].title === "Bascom Teens Reach Meeting");
  const room = "The meeting takes place in Group Study Room 2.";
  for (const ages of ["13-18", "13–18", "14-18", "13-17"]) {
    const note = "The meeting is for ages " + ages + " and takes place in Group Study Room 2.";
    const event = { ...row.events[0], source: row.source, description: row.refreshed.replace(room, note) };
    const expected = ages === "13-18" || ages === "13–18" ? row.reviewed : row.reviewed.replace(room, note);
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: expected });
  }
});

test("reviewed listings retain revised contact details, age limits, hours and ticket instructions", () => {
  const descriptions = ticketsStorytimesAndExhibits.cases.filter(row => row.field === "description");
  for (const [title, revise] of [
    ["Tech Mentor: One-on-One Computer Help", text => text.replace("sarah.kishler@sjlibrary.org", "tech@example.org").replace("408-808-3075", "408-555-0100")],
    ["Merry Pixie Pages", text => text.replace("0 to 5", "1 to 6")],
    ["Earlybirds Club", text => text.replace("6 PM", "6:30 PM").replace("10 PM", "11 PM")],
  ]) {
    const row = descriptions.find(r => r.events[0].title === title);
    const suffix = " Check in at the front desk.";
    const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) + suffix };
    assert.notEqual(revise(row.refreshed), row.refreshed);
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(row.reviewed) + suffix });
  }
  const pickup = descriptions.find(r => r.events[0].title === "Taylor Tomlinson: Tries Out New Ideas");
  const changed = { ...pickup.events[0], source: pickup.source, description: pickup.refreshed.replace("box office", "will call window") };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);
});

test("admission and reading group edits preserve revised ages, deadlines and assigned pages", () => {
  for (const [title, revise] of [
    ["House of Funk", text => text.replace("21 or older", "19 or older")],
    ["Philosophy for Life", text => text.replace("6:00 PM", "4:30 PM").replace("Thursday", "Tuesday")
      .replace("241-251", "243-250").replace("241–251", "243–250")],
    ["Learn English: Beyond the Basics", text => text.replace("18 and older", "21 and older")],
    ["The Nutcracker: San Francisco Ballet Day Trip", text => text.replace("50 and up", "55 and up")
      .replace("$111", "$115")],
  ]) {
    const row = readingGroupsAndAdmission.cases.find(r => r.field === "description" && r.events[0].title === title);
    const suffix = " Check in at the front desk.";
    const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) + suffix };
    assert.notEqual(revise(row.refreshed), row.refreshed);
    const expected = { ...event, description: revise(latestReviewedCopy(row)) + suffix };
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
  }
  const newPolicy = { source: "Ticketmaster", description: "You must be 18 or older and show a valid passport to get in." };
  assert.deepEqual(polishReviewedEventCopy(newPolicy), newPolicy);
});

test("carried Cupertino open house copy keeps the listed hours without promising every Saturday", () => {
  const row = studySpacesAndCityPrograms.cases.find(r => r.field === "description" && r.events[0].title === "Environmental Education Center Open House");
  const carried = { ...row.events[0], source: row.source, description: row.reviewed.replace("Preserve from", "Preserve every Saturday from") };
  assert.doesNotMatch(row.reviewed, /every Saturday/);
  assert.deepEqual(polishReviewedEventCopy(carried), { ...carried, description: row.reviewed });
});

test("study space and city edits retain updated hours, eligibility, and contacts", () => {
  for (const [title, before, after] of [
    ["Locked in: Teen Finals Study Space!", "3:30–5:45 PM", "2:30–5:15 PM"],
    ["Environmental Education Center Open House", "11 a.m. to 3 p.m.", "10:30 a.m. to 2 p.m."],
    ["Baer Blacksmith Shop Demonstrations", "11 a.m. to 3 p.m.", "noon to 4 p.m."],
    ["Preschool Open House", "mariahg@cupertino.gov", "preschool@example.org"],
    ["The Mighty Organ – Symphony San Jose", "25th", "26th"],
  ]) {
    const row = studySpacesAndCityPrograms.cases.find(r => r.field === "description" && r.events[0].title === title);
    const revise = text => text.replace(before, after) + " Check in at the front desk.";
    const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) };
    assert.ok(event.description.includes(after));
    const expected = { ...event, description: revise(row.reviewed) };
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
  }
  for (const row of studySpacesAndCityPrograms.cases.filter(r => r.refreshed.includes("open to teens only"))) {
    const event = { source: row.source, description: row.refreshed.replace("open to teens only", "open to all students") };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("December 11–16 copy survives a second normalization pass and stays with its publisher", () => {
  const normalize = { title: cleanTitle, description: polishDescription, attendanceNote: polishAttendanceNote, blurb: text => text };
  for (const row of [
    ...libraryCleanupAndExpo.cases, ...libraryCraftsAndHolidays.cases, ...libraryDatesAndShows.cases, ...robotAuthorAndStage.cases, ...civicComedy.cases,
    ...volunteersAndShows.cases, ...libraryAndRitz.cases,
    ...libraryAndHolidayEvents.cases, ...craftsAndHolidayShows.cases, ...libraryRegistrationAndRanges.cases, ...printingAndYarn.cases, ...bascomVolunteers.cases,
    ...gardenAndLibrary.cases, ...concertsAndTickets.cases, ...trailsAndRegistration.cases,
    ...accessibilityAndStorytime.cases, ...workshopsAndMeetings.cases, ...readingListsAndClasses.cases,
    ...clubsAndClasses.cases, ...readingAndTechHelp.cases, ...readingAndWorkshops.cases,
    ...libraryProgramsAndBookFair.cases, ...bookClubAndHolidayEvents.cases, ...storytimeAndSignups.cases,
    ...cupertinoAndClasses.cases, ...stageBooksAndMass.cases, ...libraryWorkshopsAndSocial.cases,
    ...libraryAdmissionAndActivities.cases, ...libraryRangesAndTourDates.cases, ...techHelpAndReading.cases,
    ...workshopsAndVolunteering.cases, ...libraryAttendanceAndWorkshops.cases,
    ...performancesWorkshopsAndHours.cases, ...ticketsStorytimesAndExhibits.cases,
    ...readingGroupsAndAdmission.cases, ...studySpacesAndCityPrograms.cases, ...gamesAndPrograms.cases,
    ...marketsAndStorytime.cases, ...libraryBooksAndGames.cases, ...campbellLibrary.cases,
    ...screeningConcertAndBasketball.cases, ...craftsAndGames.cases, ...storytimesCraftsAndFunRun.cases,
    ...libraryAndCommunityEvents.cases, ...libraryAndTenantHelp.cases, ...libraryActivitiesAndHike.cases,
    ...keplersAndLibraryPrograms.cases, ...libraryCraftsAndFestival.cases, ...holidayAndLibraryPrograms.cases,
    ...libraryBookingAndStorytimes.cases, ...libraryClubsAndAttendance.cases, ...storytimeStudyAndShows.cases,
    ...libraryProgramsAndServices.cases, ...libraryAndShowDetails.cases, ...tutoringAndPerformances.cases,
    ...libraryAndConcertPreviews.cases, ...communityAndStage.cases, ...bookTitlesAndPreviews.cases,
    ...festivalAndPerformances.cases, ...booksShowsAndTutoring.cases, ...libraryInstructionsAndStageTitles.cases,
    ...matchupsAndReading.cases, ...concertsAndLibraryClubs.cases, ...readingListsAndPerformances.cases,
    ...storytimesAndPrograms.cases, ...volunteersClassesAndConcerts.cases, ...storytimePanelAndSymphony.cases,
    ...campusAndCommunity.cases, ...libraryCraftsAndMeditation.cases, ...campusLibraryAndHikes.cases,
    ...concertsAndLibraryWorkshops.cases, ...techHelpTrailsAndShows.cases, ...almadenBooking.cases, ...libraryNotes.cases,
    ...libraryWorkshopsAndCupertino.cases, ...libraryProgramsAndRibbonCutting.cases, ...december14Evening.cases,
    ...lateLibrary.cases, ...workshopSignup.cases, ...readingPartnersSpanish.cases, ...vietnameseLibrary.cases,
    ...libraryAndSportsBlurbs.cases, ...libraryClasses.cases, ...classesAndPerformances.cases, ...libraryAndAuthorTalks.cases,
  ]) {
    const other = { ...row.events[0], source: "Another publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(other), other);
    const reviewed = latestReviewedCopy(row);
    const retained = { ...row.events[0], source: row.source, [row.field]: normalize[row.field](reviewed) };
    // A later review can split a repeated introduction across both fields.
    // Only the full matching occurrence gets the paired wording on replay.
    const pair = listingDetails.find(({ event }) => event.source === retained.source
      && event.title === retained.title && event.venue === retained.venue
      && event.date === retained.date && event.time === retained.time
      && event.blurb === retained.blurb && withLibraryDirections(event).description === retained.description);
    if (pair) {
      assert.deepEqual(polishReviewedEventCopy(retained), withLibraryDirections({ ...retained, ...pair.reviewed }));
    } else {
      assert.equal(polishReviewedEventCopy(retained)[row.field], reviewed);
    }
  }
});

test("the citizenship group still accepts drop-ins when reminder signup fills or closes", () => {
  const row = libraryClasses.cases.find(r => r.field === "description" && r.events[0].title === "Citizenship Study Group");
  const { description } = polishReviewedEventCopy({ source: row.source, description: row.refreshed });
  const definition = { registrationInfo: { provider: "BIBLIO_EVENTS" } };
  for (const state of [{}, { isFull: true }, { registrationClosed: true }]) {
    assert.equal(registrationFromBiblioCommons({ definition, description, ...state }), "none");
  }
});

test("library classes keep updated requirements, contacts and language assistance", () => {
  for (const [venue, before, after] of [
    ["Willow Glen Library", "Registration required.", "Registration is optional."],
    ["Educational Park Library", "Previous assessment and registration are required.", "No assessment is required."],
    ["Educational Park Library", "Se requieren una evaluación y una inscripción previas.", "No se requiere evaluación."],
    ["Biblioteca Latinoamericana Branch Library", "(408) 294-1237", "(408) 555-0101"],
    ["Tully Library", "with Vietnamese assistance", "with Spanish assistance"],
  ]) {
    const row = libraryClasses.cases.find(r => r.field === "description" && r.events[0].venue === venue);
    const event = { ...row.events[0], source: row.source, description: row.refreshed.replace(before, after) };
    assert.notEqual(event.description, row.refreshed);
    const updated = polishReviewedEventCopy(event);
    assert.ok(updated.description.includes(after));
    assert.deepEqual(polishReviewedEventCopy(updated), updated);
  }
});

test("library and sports blurbs follow changes to session length, supplies, payment and game days", () => {
  for (const row of libraryAndSportsBlurbs.cases) {
    const event = { ...row.events[0], source: row.source };
    if (event.title === "Cricut Open Lab") {
      const longer = text => text.replace("45-minute", "60-minute");
      assert.equal(polishReviewedEventCopy({ ...event, blurb: longer(row.refreshed) }).blurb, longer(row.reviewed));
      continue;
    }
    const blurb = row.refreshed.replace("all materials", "some materials")
      .replace("cash only", "cash or card").replace("Saturday", "Sunday");
    assert.notEqual(blurb, row.refreshed);
    assert.deepEqual(polishReviewedEventCopy({ ...event, blurb }), { ...event, blurb });
  }
});

test("tech help, hikes and concerts keep updated contacts, guides and performance days", () => {
  for (const [before, after] of [
    ["jin.luong@sjlibrary.org", "help@example.org"],
    ["30-minute", "45-minute"],
    ["Nick Yatsko", "Alex Lee"],
    ["Saturday evening", "Friday evening"],
    ["Thursday evening", "Tuesday evening"],
  ]) {
    const rows = techHelpTrailsAndShows.cases.filter(row => row.refreshed.includes(before));
    assert.ok(rows.length, before);
    for (const row of rows) {
      const { source, field, refreshed } = row;
      const input = { source, [field]: refreshed.replace(before, after) };
      assert.deepEqual(polishReviewedEventCopy(input), { ...input, [field]: latestReviewedCopy(row).replace(before, after) });
    }
  }
});

test("changed service lists, guide initials and concert lineups keep the new wording", () => {
  for (const [before, after] of [
    ["Consumer Reports", "a new database"],
    ["Nick Yatsko", "Nick A. Yatsko"],
    ["Haunt Me", "Another band"],
  ]) {
    const rows = techHelpTrailsAndShows.cases.filter(row => row.refreshed.includes(before));
    assert.ok(rows.length, before);
    for (const { source, field, refreshed } of rows) {
      const input = { source, [field]: refreshed.replace(before, after) };
      // The contact sentence is independent of the changed service list.
      const expected = input[field].replace("For questions or to book, call ", "To book a session or ask a question, call ");
      assert.deepEqual(polishReviewedEventCopy(input), { ...input, [field]: expected });
    }
  }
});

test("bingo and ribbon cutting copy follows updated seat counts, registration terms and hours", () => {
  const descriptionFor = title => concertsAndLibraryWorkshops.cases.find(row =>
    row.field === "description" && row.events[0].title === title);
  const bingo = descriptionFor("Family Fun Night: Bingo & Prizes");
  const opening = descriptionFor("Savvy Bike Ribbon Cutting");
  for (const [row, update] of [
    [bingo, text => text.replace("30 seats", "45 seats")],
    [opening, text => text.replace("1 PM", "11:15 AM").replace("1:30 PM", "12 PM")],
  ]) {
    const description = update(row.refreshed);
    assert.notEqual(description, row.refreshed);
    const event = { source: row.source, description: polishDescription(description) };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: update(row.reviewed) });
  }
  const required = { source: bingo.source, description: bingo.refreshed.replace("No registration required - Only 30 seats available.", "Registration required.") };
  const revised = polishReviewedEventCopy(required);
  assert.match(revised.description, /Free\. Registration required\. Sponsored by/);
  assert.doesNotMatch(revised.description, /30 seats|No registration/);
});

test("Stanford copy keeps a new broadcast channel and leaves changed tournament results alone", () => {
  const game = campusLibraryAndHikes.cases.find(row => row.refreshed.includes("ESPN/2/U"));
  const lacrosse = campusLibraryAndHikes.cases.find(row => row.refreshed.includes("Stony Brook"));
  const broadcast = { source: game.source, description: game.refreshed.replace("ESPN/2/U", "ESPN2") };
  assert.deepEqual(polishReviewedEventCopy(broadcast), { ...broadcast, description: game.reviewed.replace("ESPN/2/U", "ESPN2") });
  const updated = { source: lacrosse.source, blurb: lacrosse.refreshed.replace("first appearance", "second appearance") };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

test("library previews keep revised meditation lengths and teen craft ages", () => {
  for (const [prefix, revise] of [
    ["Practice 20 minutes", text => text.replace("20 minutes", "25 minutes").replace("10 minutes", "15 minutes")],
    ["Make a craft and meet", text => text.replace("12 to 18", "13 to 17")],
  ]) {
    const rows = libraryCraftsAndMeditation.cases.filter(row => row.refreshed.startsWith(prefix));
    assert.ok(rows.length);
    for (const { source, refreshed, reviewed } of rows) {
      const event = { source, blurb: revise(refreshed) };
      assert.deepEqual(polishReviewedEventCopy(event), { ...event, blurb: revise(reviewed) });
    }
  }
});

const december21Listings = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-21-holiday-and-community-events.json", import.meta.url)));
const festivalAndCampusListings = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-21-festival-and-campus.json", import.meta.url)));
const december22Listings = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-22-library-and-events.json", import.meta.url)));
const libraryAndCommunityListings = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-22-library-and-community.json", import.meta.url)));
audits.push(publicListings, libraryCopy, december21Listings, festivalAndCampusListings, december22Listings, libraryAndCommunityListings);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-22-library-wording.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-22-math-tutoring.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-24-library-and-campus.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-24-library-previews.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-24-library-and-storytime.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-24-afternoon-calendar.json", import.meta.url))));
audits.push(eveningCalendar);
audits.push(holidayEvening);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-24-storytime-concert-and-lecture.json", import.meta.url))));
audits.push(december25LibraryCopy, december25EveningCopy, december26Copy, december26WorkshopCopy);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-26-full-review.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-26-evening-refresh.json", import.meta.url))));
audits.push(december27Review);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-27-library-programs.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-27-evening-listings.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-27-night-review.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-28-full-review.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-28-listing-punctuation.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-28-morning-calendar.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-28-afternoon-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-29-full-review.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-29-event-refresh.json", import.meta.url))));
const december29AfternoonCalendar = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-29-afternoon-calendar.json", import.meta.url)));
audits.push(december29CalendarCopy, december29MiddayCalendar, december29AfternoonCalendar);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-29-tech-mentor.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-30-evening-calendar.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-30-library-clarity.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-31-morning-calendar.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-31-library-and-city-listings.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-31-full-calendar.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-31-late-calendar.json", import.meta.url))));
audits.push(endOfYearLibraryCopy);
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2027-01-01-baseball-and-library.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2027-01-01-workshop-robotics-and-game-night.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2027-01-01-party-and-admission.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2027-01-01-art-and-library.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2027-01-01-calendar-and-admission.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2027-01-01-evening-refresh.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2027-01-01-late-evening.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2027-01-02-gentle-yoga.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2027-01-02-sharks.json", import.meta.url))));
audits.push(JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2027-01-02-calendar.json", import.meta.url))));
const reviewedCases = audits.flatMap((audit, auditIndex) => audit.cases.map(row => {
  // Use later captured copy for the same publisher and field. Some copy
  // changes also apply to earlier occurrences with different surrounding text.
  let reviewed = row.reviewed;
  let tokenRepair = row.tokenRepair;
  for (const later of audits.slice(auditIndex + 1)) {
    // A note and description can repeat a rule on one date but not another.
    // Only carry a paired edit back to captures containing the matching text.
    const revision = later.cases.find(candidate => candidate.source === row.source
      && candidate.field === row.field && candidate.refreshed === reviewed
      && (!candidate.requiresText || row.events.every(event =>
        event[candidate.requiresText.field]?.includes(candidate.requiresText.text))));
    if (revision) {
      reviewed = revision.reviewed;
      // A later review can remove a repeated phone number in an earlier capture.
      tokenRepair ??= revision.tokenRepair;
    }
    for (const phrase of later.priorPhraseEdits ?? []) {
      if (phrase.source !== row.source || phrase.field !== row.field
          || !row.events.every(event => copyMatchesOccurrence(event, phrase.match))) continue;
      if (!phrase.atStart) {
        reviewed = reviewed.replaceAll(phrase.before, phrase.after);
      } else if (reviewed.startsWith(phrase.before)) {
        reviewed = phrase.after + reviewed.slice(phrase.before.length);
      }
    }
  }
  // Both Dec 14 workshops were full in the captured source. Keep the
  // separate, later accessibility edits when replaying the previous copy.
  if (row.source === "Santa Clara County Library" && row.events.every(event =>
    event.title === "Make Your Own Seasonal Soaps" && event.registration === "full")) {
    reviewed = reviewed.replace("Space is limited, so the library asks participants to register.", "Space is limited.");
  }
  return { ...row, capturedReview: row.reviewed, reviewed, tokenRepair };
}));
const latestReviewedCopy = row => reviewedCases.find(candidate => candidate.source === row.source
  && candidate.field === row.field && candidate.refreshed === row.refreshed).reviewed;
// Companion fields in an older fixture may already contain its first reviewed version.
const latestReviewedField = (field, text, source) => reviewedCases.find(candidate => candidate.field === field
  && candidate.source === source && (candidate.refreshed === text || candidate.capturedReview === text))?.reviewed ?? text;
const numbers = (text) => text.match(/\d+/g);
const identifiers = (text) => (text.match(/https?:\/\/[^\s]+|\b[\w.%+-]+@[\w.-]+\.[a-z]{2,}/gi) || [])
  .map(value => value.replace(/[.,;!?]+$/, ""));

test("the King Library animation listing retains sign-in details in all three languages", () => {
  const { events: [occurrence], source, refreshed, reviewed, reviewedAttendanceNote } =
    december29AfternoonCalendar.multilingualAnimation;
  const original = { ...occurrence, source, description: refreshed };
  const expected = { ...original, description: reviewed, attendanceNote: reviewedAttendanceNote };
  const replay = event => polishReviewedEventCopy({ ...event, description: polishDescription(event.description) });
  assert.deepEqual(replay(original), expected);
  assert.deepEqual(replay(expected), expected);
  assert.ok(reviewed.includes(reviewedAttendanceNote));

  const sourceWithSingleGradeStatements = refreshed
    .replace("Open to everyone in grades 3-6. ", "")
    .replace("Esta clase está dirigida exclusivamente a estudiantes de 3.º a 6.º grado. ", "")
    .replace("Lớp học này dành cho tất cả học sinh từ lớp 3 đến lớp 6. ", "");
  assert.deepEqual(numbers(reviewed), numbers(sourceWithSingleGradeStatements));

  const changeSignIn = event => ({
    ...event,
    description: event.description.replaceAll("2:30", "2:15"),
    attendanceNote: event.attendanceNote.replace("2:30", "2:15"),
  });
  assert.deepEqual(replay(changeSignIn(original)), changeSignIn(expected));
});

test("Campbell screening copy survives refresh with the district's accessibility contact", () => {
  const event = {
    source: "Santa Clara County Library",
    description: "The film carries a R rating. No registration is required. Free snacks will be provided while supplies last. We hope you'll join us for an afternoon of great films and community! Vehicle parking may be limited. For accessibility accommodations (e.g., ASL), please fill out the online form at sccld.org/accessibility 7+ days prior to the event. If you need assistance with the form, speak with a staff member at your local library, call (408) 540-3945, or email us at ask@lib.sccgov.org.",
  };
  const reviewed = polishReviewedEventCopy({ ...event, description: polishDescription(event.description) });
  const published = correctSccLibraryAccessibilityContact(reviewed);
  assert.deepEqual(published, {
    ...event,
    description: "The film is rated R. No registration is required. Free snacks are available while supplies last. Parking may be limited. To request accessibility accommodations such as ASL interpretation, submit the form at sccld.org/accessibility at least 7 days before the screening. If you need assistance with the form, speak with a staff member at your local library, call (408) 540-3947, or email us at ask@lib.sccgov.org.",
  });
  assert.deepEqual(polishReviewedEventCopy(published), published);

  // The refresh sees the organizer's abbreviation before the display edits
  // expand it. The source also supplies the accommodation deadline.
  const updatedSource = {
    ...event,
    description: event.description.replace("(e.g., ASL)", "(ex. ASL)").replace("7+ days", "10+ days"),
  };
  const updated = correctSccLibraryAccessibilityContact(polishReviewedEventCopy({
    ...updatedSource,
    description: polishDescription(updatedSource.description),
  }));
  assert.deepEqual(updated, { ...published, description: published.description.replace("at least 7 days", "at least 10 days") });
});

test("restored Ticketmaster copy drops the clipped warning and keeps ticket details", () => {
  const { event, reviewed } = november18EveningFixture.restoredTicketmaster;
  const repaired = { ...event, description: reviewed };
  assert.deepEqual(polishReviewedEventCopy(event), repaired);
  assert.deepEqual(polishReviewedEventCopy(repaired), repaired);
  const updated = { ...event, description: event.description.replace("two days", "three days") };
  assert.deepEqual(polishReviewedEventCopy(updated), { ...updated, description: reviewed.replace("two days", "three days") });
  const complete = { ...event, description: event.description.replace("DO NOT…", "DO NOT purchase resale tickets.") };
  assert.deepEqual(polishReviewedEventCopy(complete), complete);
  const otherPublisher = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("Evergreen bilingual storytime keeps its reviewed copy after the refresh removes the conflicting schedule", () => {
  const listings = [bilingualStorytimeFixture.cases[0], evergreenStorytimeFixture.cases[0]];
  for (const listing of listings) {
    const description = listing.refreshed
      .replace("every Friday. Free. No registration is required.", "every Friday, plus a special bilingual session on the fourth Tuesday of each month. Free, no registration is required.")
      .replace("thủ công tiếng Việt.", "thủ công tiếng Việt; riêng thứ Ba tuần thứ tư hằng tháng sẽ có chương trình kể chuyện song ngữ đặc biệt.");
    for (const occurrence of listing.events) {
      const event = {
        date: "2026-12-01", ...occurrence, source: listing.source, description: polishDescription(description),
      };
      const verified = applyVerifiedEventFacts(event);
      assert.equal(verified.description, listing.refreshed.replace("Free. No registration is required.", "Free, no registration is required."));
      const reviewed = {
        ...verified, description: listing.reviewed,
        title: "Music and Movement in Vietnamese and English, Plus a Craft / Múa Hát Song Ngữ Anh-Việt và Thủ công",
      };
      assert.deepEqual(polishReviewedEventCopy(verified), reviewed);
      assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
      assert.deepEqual(applyVerifiedEventFacts({ ...event, title: reviewed.title }), { ...verified, title: reviewed.title });
    }
  }
});

test("Almaden's source facts and copy survive description normalization", () => {
  const row = november17AfternoonFixture.cases.find(
    row => row.beforeFacts && row.events[0].id === "sjpl-69f10f4bfb87a3c2e2ac6fec",
  );
  const { beforeFacts, refreshed, events } = row;
  const reviewed = latestReviewedCopy(row);
  for (const event of events) {
    const description = polishDescription(beforeFacts);
    const verified = applyVerifiedEventFacts({ ...event, description });
    const title = latestReviewedField("title", verified.title, verified.source);
    assert.equal(verified.description, refreshed);
    assert.deepEqual(applyVerifiedEventFacts({ ...event, title, description }), { ...verified, title });
    assert.deepEqual(polishReviewedEventCopy(verified), { ...verified, title, description: reviewed });
    assert.equal(verified.registration, event.registration);
  }
});

test("Almaden tech help reconciles the conflicting signup panel before it drops out of the feed", () => {
  const row = techHelpTrailsAndShows.cases.find(row => row.events[0].id === "sjpl-69f10f4bfb87a3c2e2ac6ffa");
  const listing = { ...row.events[0], source: row.source, registration: "appointment-only" };
  const panel = "Please call or stop by the Almaden Branch Library to book a 15- or&nbsp;30-minute session with our staff. Only one appointment per day, please.";
  const description = december5EveningFixture.cases[0].beforeFacts.replace(" Book an Appointment", "</p><p>Book an Appointment");
  const details = instructions => libraryEventDetails({ definition: {
    title: listing.title, description, registrationInfo: { instructions },
  } });
  const publish = event => polishReviewedEventCopy(applyVerifiedEventFacts(event));
  const fresh = details(panel);
  // New occurrence IDs must be covered only when both conflicting instructions recur.
  const future = { ...listing, date: "2027-01-07", id: "sjpl-new", url: "https://sjpl.bibliocommons.com/events/new" };
  const retained = "Appointments are required. Each person can book one appointment per week. For questions or to book, call (408) 808-3040 or email ab.sjpl@sjlibrary.org.";
  for (const event of [
    { ...future, description: polishDescription(fresh.description), attendanceNote: polishAttendanceNote(fresh.attendanceNote) },
    { ...listing, description: row.refreshed, attendanceNote: retained },
    { ...listing, url: listing.url.replace("/events/", "/v2/events/"), description: row.reviewed, attendanceNote: retained },
  ]) {
    const checked = publish(event);
    assert.doesNotMatch(checked.description + checked.attendanceNote, /per (day|week)|\d+-minute|Boundless|Hoopla/i);
    assert.match(checked.description, /Consumer Reports.*Digital Skill Building Pathways lesson/);
    assert.match(checked.attendanceNote, /Appointments are required.*808-3040.*ab\.sjpl@sjlibrary\.org.*Confirm session length/);
    assert.equal(checked.registration, "appointment-only");
    assert.deepEqual(publish(checked), checked);
  }
  const agreed = details("Book a 30-minute session. Limit to one appointment per week per person.");
  assert.match(agreed.description, /30-minute appointment.*one appointment per week/);
  assert.doesNotMatch(agreed.attendanceNote, /Confirm session length/);
  const revised = { ...future, description: row.refreshed, attendanceNote: retained, registration: "closed" };
  assert.deepEqual(applyVerifiedEventFacts(revised), revised);
});

test("Cupertino's discussion uses the publisher's book title without changing the event URL", () => {
  const row = december14Evening.cases.find(r => r.field === "description" && r.refreshed.includes("Raja the Gullible"));
  const event = { ...row.events[0], source: row.source, description: row.refreshed };
  const book = "The True True Story of Raja the Gullible (and His Mother)";
  const refreshed = polishReviewedEventCopy(event);
  assert.equal(refreshed.title, "Adult Book Discussion: " + book);
  assert.ok(refreshed.description.includes(book));
  assert.equal(eventSlugBase(refreshed), eventSlugBase(event));
  const previous = "The True True Story of Raja the Gullible and His Mother";
  const retained = {
    ...refreshed,
    title: refreshed.title.replace(book, previous),
    description: refreshed.description.replace(book, previous),
  };
  assert.deepEqual(polishReviewedEventCopy(retained), refreshed);
  assert.deepEqual(polishReviewedEventCopy(refreshed), refreshed);
});

test("workshop signup edits keep both languages, updated phone numbers and group limits on refresh", () => {
  for (const row of workshopSignup.cases) {
    const event = { ...row.events[0], source: row.source };
    const original = lateLibrary.cases.find(r => r.field === row.field && r.events[0].id === event.id);
    // Vineland's offline booking instructions now survive the initial cleanup.
    const fresh = original.refreshed.replace("Registration required. This program is generously sponsored",
      "Registration required. Call or stop by the Vineland Library to register in advance. This program is generously sponsored");
    const revise = text => text.replaceAll("294-1237", "555-0100").replace("3 people", "4 people");
    assert.notEqual(revise(row.reviewed), row.reviewed);
    for (const text of [fresh, row.refreshed, row.reviewed]) {
      const description = polishDescription(revise(text));
      const checked = applyVerifiedEventFacts({ ...event, description });
      assert.deepEqual(polishReviewedEventCopy(checked), withLibraryDirections({ ...event, description: revise(row.reviewed) }));
    }
  }
});

test("library edits keep updated playtimes, craft dates, contacts, and open lab limits", () => {
  for (const [phrase, revise] of [
    ["Lapsit Storytime", text => text.replaceAll("12:40", "12:45").replace("1:15", "1:30")],
    ["Biblioteca Latinoamericana", text => text.replaceAll("294-1237", "555-0100").replace("28/08/26", "21/08/26").replace("08/28/26", "08/21/26")],
    ["Cricut Open Lab", text => text.replace("45", "60").replace("3 people", "4 people")],
  ]) {
    const row = lateLibrary.cases.find(r => r.field === "description" && r.refreshed.includes(phrase));
    const event = { ...row.events[0], source: row.source, description: revise(row.refreshed) };
    const expected = withLibraryDirections({ ...event, description: revise(row.reviewed) });
    assert.notEqual(expected.description, row.reviewed);
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
  }
});

test("evening refresh keeps new appointment contacts, booking dates and discussion details", () => {
  for (const [phrase, revise] of [
    ["Rebecca Quan", text => text.replaceAll("(408) 808-3060", "(408) 555-0100").replaceAll(/rebecca\.quan@sjlibrary\.org/gi, "help@example.org")],
    ["Room 201B", text => text.replace("11 ", "10:30 ").replace("7 ", "6:30 ").replace("201B", "302A")],
    ["Proof of residency", text => text.replace("408-727-5365", "408-555-0123").replace("Dec. 28", "Dec. 29").replace("Jan. 8", "Jan. 6")],
  ]) {
    const row = december14Evening.cases.find(r => r.refreshed.includes(phrase));
    const title = latestReviewedField("title", row.events[0].title, row.source);
    const event = { ...row.events[0], title, source: row.source, description: revise(row.refreshed) };
    const latest = latestReviewedCopy(row);
    const reviewed = { ...event, description: revise(latest) };
    assert.notEqual(reviewed.description, latest);
    assert.deepEqual(polishReviewedEventCopy(event), reviewed);
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  }
});

test("library and ribbon-cutting copy respects revised program and opening details", () => {
  for (const [before, after] of [
    ["polar bears", "snow owls"],
    ["half an hour earlier", "an hour earlier"],
    ["Pigs in Heaven", "Demon Copperhead"],
    ["in both English and Spanish", "in both English and Vietnamese"],
  ]) {
    const rows = libraryProgramsAndRibbonCutting.cases.filter(row => row.refreshed.includes(before));
    assert.ok(rows.length, before);
    for (const { source, field, refreshed } of rows) {
      const changed = { source, [field]: refreshed.replace(before, after) };
      assert.deepEqual(polishReviewedEventCopy(changed), changed);
    }
  }
});

test("library and Cupertino copy keeps updated kit limits, booking contacts, and dates", () => {
  for (const [before, after] of [
    ["50", "35"], ["(408) 808-3033", "(408) 555-0123"], ["marlene.sanchez@sjlibrary.org", "help@example.org"],
    ["December 17, 2026", "January 21, 2027"], ["November 30, 2026", "December 31, 2026"],
    ["econdev@cupertino.gov", "meeting@example.org"],
  ]) {
    const rows = libraryWorkshopsAndCupertino.cases.filter(row => row.refreshed.includes(before));
    assert.ok(rows.length, before);
    for (const { source, field, refreshed, reviewed } of rows) {
      const update = text => text.replaceAll(before, after);
      const event = { source, [field]: update(refreshed) };
      assert.deepEqual(polishReviewedEventCopy(event), { ...event, [field]: update(reviewed) });
    }
  }
});

test("library pickup instructions stay in sync and leave new details intact", () => {
  const { cases } = libraryWorkshopsAndCupertino;
  for (const note of cases.filter(row => row.field === "attendanceNote")) {
    const detail = cases.find(row => row.field === "description" && row.events[0].id === note.events[0].id);
    const event = { source: note.source, description: detail.refreshed, attendanceNote: note.refreshed };
    const reviewed = polishReviewedEventCopy(event);
    assert.ok(reviewed.description.includes(reviewed.attendanceNote), note.events[0].title);
  }
  const book = cases.find(row => row.field === "attendanceNote" && row.refreshed.includes("Pee-Wee's Tale"));
  const changed = { source: book.source, attendanceNote: book.refreshed.replace("Woodland Library", "Milpitas Library") };
  assert.deepEqual(polishReviewedEventCopy(changed), changed);
  const kit = cases.find(row => row.field === "attendanceNote" && row.refreshed.includes("Inquire at the Information Desk"));
  const extended = { source: kit.source, attendanceNote: kit.refreshed + " after 3 PM." };
  assert.deepEqual(polishReviewedEventCopy(extended), extended);
});

test("library notes match their descriptions without overwriting different times or instructions", () => {
  for (const row of libraryNotes.cases.filter(row => row.field === "attendanceNote")) {
    const listing = row.events[0];
    const description = libraryNotes.cases.find(item => item.field === "description" && item.events[0].id === listing.id);
    const event = { ...listing, source: row.source, description: description?.refreshed ?? listing.description, attendanceNote: row.refreshed };
    const reviewed = polishReviewedEventCopy(event);
    assert.ok(reviewed.description.includes(reviewed.attendanceNote), listing.id);

    const update = text => text.replace("30 minutes", "20 minutes").replace("60 minutes", "45 minutes")
      .replace("50", "40").replace("11:15", "11:45").replace("Octavia Butler", "Octavia E. Butler")
      + " Check in upstairs.";
    const changed = { ...event, attendanceNote: update(event.attendanceNote) };
    const expected = { ...reviewed, attendanceNote: update(row.reviewed) };
    assert.deepEqual(polishReviewedEventCopy(changed), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
  }
});

test("Almaden booking edits preserve new contacts, pass lengths and additional instructions", () => {
  const note = almadenBooking.cases.find(row => row.field === "attendanceNote");
  const revise = text => text.replace("(408) 808-3040", "(408) 555-0142")
    .replace("ab.sjpl@sjlibrary.org", "booking@example.org").replace("7-day", "14-day") + " Check in upstairs.";
  const publish = input => polishReviewedEventCopy(applyVerifiedEventFacts(input));
  for (const row of almadenBooking.cases.filter(row => row.field === "description")) {
    for (const occurrence of row.events) {
      const event = { ...occurrence, source: row.source, description: revise(row.refreshed), attendanceNote: revise(note.refreshed) };
      const expected = { ...event, description: revise(latestReviewedCopy(row)), attendanceNote: revise(note.reviewed) };
      assert.deepEqual(publish(event), expected);
      assert.deepEqual(publish(expected), expected);
    }
  }
});

test("Almaden appointment copy states the requirement once and keeps the confirmed contacts", () => {
  const id = "sjpl-69f10f4bfb87a3c2e2ac6ff0";
  const listing = november24LibraryFixture.cases.find(row => row.field === "description" && row.events[0].id === id);
  const serviceList = november17AfternoonFixture.cases.find(row => row.beforeFacts && row.events[0].id === "sjpl-69f10f4bfb87a3c2e2ac6fec");
  const attendanceNote = "Appointments are required. For questions or to book, call (408) 808-3040 or email ab.sjpl@sjlibrary.org.";
  const event = {
    ...listing.events[0], source: listing.source, date: "2026-11-25",
    registration: "appointment-only", attendanceNote,
  };
  const sourceNotice = listing.refreshed.slice(listing.refreshed.indexOf("Book an Appointment"));
  const sourceDescription = serviceList.beforeFacts.replace(/By appointment only\. .*$/, sourceNotice);
  const expected = {
    ...event,
    title: latestReviewedField("title", event.title, event.source),
    attendanceNote: "Appointments are required. To book a session or ask a question, call (408) 808-3040 or email ab.sjpl@sjlibrary.org.",
    description: latestReviewedCopy(listing)
      .replace("offers 30-minute tech help appointments", "offers one-on-one tech help by appointment")
      .replace(" Appointments are required. Each person can book one appointment per week.", ""),
  };

  for (const description of [listing.reviewed, polishDescription(sourceDescription)]) {
    assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts({ ...event, description })), expected);
  }
  assert.deepEqual(polishReviewedEventCopy(expected), expected);
});

test("Almaden's reviewed description survives the first refresh and publication check", () => {
  const row = december5EveningFixture.cases[0];
  const { beforeFacts, events, source } = row;
  const reviewed = latestReviewedCopy(row);
  for (const occurrence of events) {
    const verified = applyVerifiedEventFacts({
      ...occurrence, source, description: polishDescription(beforeFacts),
    });
    const serialized = JSON.parse(JSON.stringify(polishReviewedEventCopy(verified)));
    assert.deepEqual(polishReviewedEventCopy(serialized), serialized, occurrence.id);
    assert.deepEqual(serialized, { ...verified, description: reviewed }, occurrence.id);
  }
});

test("Willow Glen storytime copy preserves the pickup conflict and capacity", () => {
  const { library, published } = JSON.parse(readFileSync(new URL("./fixtures/fact-check-2026-11-07-midday.json", import.meta.url)));
  const details = libraryEventDetails(library);
  const description = polishDescription([
    "Free, with limited capacity. As we navigate pandemic life, here are a few modifications to our Storytime:",
    details.description,
    "A second Storytime session will follow the first if the first session reaches the maximum capacity of 50 participants.",
  ].join(" "));
  const verified = applyVerifiedEventFacts({ ...published, ...details, description });
  const polished = polishReviewedEventCopy(verified);
  assert.equal(polished.description, [
    "Storytime is free, and space is limited. Seating is first come, first served.",
    "The library publishes conflicting ticket pickup instructions (60 or 30 minutes before storytime). Confirm pickup timing with Willow Glen Library.",
    "If the first session reaches 50 participants, the library will hold a second session.",
  ].join(" "));
  assert.equal(polished.attendanceStatus, "needs-confirmation");
  assert.match(polished.attendanceNote, /60 minutes.*30 minutes/);
  assert.deepEqual({ ...polished, description: verified.description }, {
    ...verified,
    attendanceNote: verified.attendanceNote.replace(
      "Seating for Storytime is available on a first-come, first-served basis.", "Seating is first come, first served.",
    ),
  });
});

test("November 16 library copy repairs preserve revised facts, conditions and publisher scope", () => {
  const revise = text => text.replaceAll("$20", "$25").replaceAll("age of 15", "age of 16").replaceAll("under 15", "under 16")
    .replaceAll("5 to 12", "6 to 13").replaceAll("8 AM", "9:30 AM").replaceAll("5 PM", "4:15 PM")
    .replaceAll("(408) 350-3239", "(650) 555-0123");
  for (const row of november16EveningFixture.cases) {
    const original = {
      ...row.events[0], source: row.source, title: latestReviewedField("title", row.events[0].title, row.source),
      [row.field]: revise(row.refreshed) + " Tickets $45. Register at https://example.org/updated.",
      date: "2027-01-20", time: "11:45 AM", endTime: "1:15 PM", registration: "required",
      venue: "Updated Venue", address: "500 Updated Avenue", city: "san-jose", category: "education",
      cost: "paid", costNote: "$45",
    };
    const untouched = structuredClone(original);
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: revise(latestReviewedCopy(row)) + " Tickets $45. Register at https://example.org/updated." });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    assert.deepEqual(original, untouched);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const replacement = { ...original, [row.field]: "Previous assessment and registration are required. Se requiere una evaluación y registración previa." };
    assert.deepEqual(polishReviewedEventCopy(replacement), replacement);
  }
});

test("November 15 evening copy repairs preserve source updates and publisher scope", () => {
  for (const row of november15EveningFixture.cases) {
    const revise = text => `Tickets $45. ${text.replaceAll("November", "December")}`;
    const original = {
      ...row.events[0], [row.field]: revise(row.refreshed),
      date: "2027-01-20", time: "11:45 AM", endTime: "1:15 PM", registration: "required",
      venue: "Updated Venue", address: "500 Updated Avenue", city: "san-jose", category: "education",
      cost: "paid", costNote: "$45", url: "https://example.org/new-event",
    };
    const untouched = structuredClone(original);
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: revise(latestReviewedCopy(row)) });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    assert.deepEqual(original, untouched);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const replacement = { ...original, [row.field]: "Updated program details. Registration required; tickets $50." };
    assert.deepEqual(polishReviewedEventCopy(replacement), replacement);
  }
});

test("Doctor Atomic drops its clipped preview sentence but preserves an expanded source", () => {
  const row = november15EveningFixture.cases.find(candidate => candidate.source === "Opera San José");
  const raw = november15EveningFixture.operaPreview;
  const reviewed = latestReviewedCopy(row);
  const publish = description => polishReviewedEventCopy({ source: row.source, description: polishDescription(description) }).description;
  assert.equal(publish(raw), reviewed);
  assert.equal(publish(row.refreshed), reviewed);
  const complete = raw.replace("unprecedented destructive […]", "unprecedented destructive power.");
  const normalized = polishDescription(complete);
  assert.match(normalized, /J\. Robert Oppenheimer and his team/);
  assert.equal(publish(complete), normalized.replace(row.reviewed, reviewed));
  const laterInstructions = `${row.refreshed} Tickets $45; register at https://example.org/updated.`;
  assert.equal(polishReviewedEventCopy({ source: row.source, description: laterInstructions }).description,
    laterInstructions.replace(row.reviewed, reviewed));
});

test("November 14 night copy repairs preserve revised source facts and publisher scope", () => {
  const revise = text => text.replaceAll("25 years", "30 years").replaceAll("17 years", "19 years")
    .replaceAll("13 years", "15 years").replaceAll("$20", "$25").replaceAll("1-hour", "2-hour")
    .replaceAll("age of 15", "age of 16").replaceAll("November 20th", "December 18th")
    .replaceAll("10:30 am", "11:45 am");
  const suffix = " Register at https://example.org/new-event; tickets cost $30.";
  for (const row of november14NightFixture.cases) {
    const original = {
      ...row.events[0], source: row.source, [row.field]: revise(row.refreshed) + suffix,
      date: "2027-01-20", time: "11:45 AM", endTime: "1:15 PM", registration: "required",
      venue: "Updated Venue", address: "500 Updated Avenue", city: "san-jose", category: "education",
      cost: "paid", costNote: "$30", url: "https://example.org/new-event",
    };
    const untouched = structuredClone(original);
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: revise(row.reviewed) + suffix });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    assert.deepEqual(original, untouched);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const replacement = { ...original, [row.field]: "Updated program details. Registration required; tickets $40." };
    assert.deepEqual(polishReviewedEventCopy(replacement), replacement);
  }
});

test("HICAP source refresh preserves reviewed hours grammar and revised appointment facts", () => {
  const row = hicapFixture.cases[0];
  const description = polishDescription(libraryEventDetails({ description: hicapFixture.rawDescription }).description);
  assert.equal(description, row.refreshed);
  const event = { ...row.events[0], description, date: "2026-11-18", time: "10:00 AM", endTime: "12:00 PM", registration: "appointment-only" };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: latestReviewedCopy(row) });

  const revise = text => text.replaceAll("8:00 AM", "9:30 AM").replaceAll("5:00 PM", "4:15 PM")
    .replaceAll("(408) 350-3288", "(650) 555-0123");
  const updated = { ...event, description: revise(description), date: "2027-01-20", time: "1:00 PM", endTime: "3:00 PM", registration: "required" };
  const repaired = polishReviewedEventCopy(updated);
  assert.deepEqual(repaired, { ...updated, description: revise(latestReviewedCopy(row)) });
  const reminder = " Call (650) 555-0123 to schedule an appointment.";
  assert.ok(updated.description.endsWith(reminder));
  assert.deepEqual(numbers(repaired.description), numbers(updated.description.slice(0, -reminder.length)));
  assert.deepEqual(polishReviewedEventCopy(repaired), repaired);
  const secondNumber = " Call (650) 555-0198 to schedule an appointment.";
  const distinct = { ...updated, description: updated.description.replace(reminder, secondNumber) };
  assert.deepEqual(polishReviewedEventCopy(distinct), { ...repaired, description: repaired.description + secondNumber });
  const newInstructions = { ...repaired, description: repaired.description + " Call (650) 555-0123 to reschedule." };
  assert.deepEqual(polishReviewedEventCopy(newInstructions), newInstructions);
  const otherPublisher = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  const unrelated = { ...event, description: "The event runs between 8:00 AM - 5:00 PM." };
  assert.deepEqual(polishReviewedEventCopy(unrelated), unrelated);
});

test("the SJPL team-player source repairs its sequence before companion-title punctuation", () => {
  // Normalized source wording from SJPL event 6ada82bbfee2d21deb252643, checked
  // November 14, 2026. The published feed already has the earlier typo repairs.
  const description = polishDescription("This programs is immediately proceeded by: Interviewing with confidence: Managing your emotions in the interview process In partnership with SJSU Department of Communication Studies Free.");
  const event = { source: "San Jose Public Library", description, date: "2026-11-18", time: "12:45 PM", endTime: "1:30 PM", registration: "none" };
  const reviewed = {
    ...event,
    description: 'This program is immediately preceded by "Interviewing with confidence: Managing your emotions in the interview process." In partnership with the SJSU Department of Communication Studies. Free.',
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
});

test("refresh excludes dissertation defenses while retaining advertised public lectures", () => {
  const title = "PhD Dissertation Defense: Danielle Klinger";
  for (const source of ["Stanford Events", "SJSU Events", "Santa Clara University"]) {
    assert.equal(isPublicEvent(title, source, "", "Clark Center"), false);
    assert.equal(isPublicEvent(title, source, "Open to everyone.", "Clark Center"), false);
    assert.equal(isPublicEvent(title, source, "A public lecture on current research.", "Clark Center"), true);
    assert.equal(isPublicEvent(`${title} — Public Lecture`, source, "", "Clark Center"), true);
    assert.equal(isPublicEvent("Public Lecture: Current Research", source, "", "Clark Center"), true);
  }
});

test("November 13 refresh repairs retain revised attendance facts and publisher scope", () => {
  const revise = text => text.replaceAll("November 14, 2026", "December 12, 2027")
    .replaceAll("11 AM-6 PM", "10 AM-4 PM").replaceAll("11 AM to 6 PM", "10 AM to 4 PM")
    .replaceAll("60+", "75+").replaceAll("100+", "120+")
    .replaceAll("2nd grade", "3rd grade").replaceAll("15 participants", "20 participants")
    .replaceAll("7+ days", "10+ days").replaceAll("at least 7 days", "at least 10 days").replaceAll("(408) 540-3945", "(650) 555-0123")
    .replaceAll("ask@lib.sccgov.org", "updated@example.org")
    .replaceAll("No registration is required", "Registration is now required")
    .replaceAll("Murray Low", "New Director");
  const suffix = " Register at https://example.org/new-event; tickets cost $25.";
  for (const row of november13AfternoonFixture.cases) {
    const original = {
      ...row.events[0], source: row.source, [row.field]: revise(row.refreshed) + suffix,
      date: "2027-02-14", time: "4:00 PM", endTime: "5:30 PM", registration: "required",
      venue: "Updated Venue", address: "500 Updated Avenue", city: "san-jose", category: "education",
      cost: "paid", costNote: "$25", url: "https://example.org/new-event",
    };
    const untouched = structuredClone(original);
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: revise(latestReviewedCopy(row)) + suffix });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    assert.deepEqual(original, untouched);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const replacement = { ...original, [row.field]: "New program details. Registration required; tickets $30." };
    assert.deepEqual(polishReviewedEventCopy(replacement), replacement);
  }
});

test("November 13 evening copy repairs preserve new source facts and publisher scope", () => {
  const revise = text => text.replaceAll("11 to 11:30 a.m.", "9 to 10:15 a.m.")
    .replaceAll("30 minutes", "45 minutes").replaceAll("8-week", "10-week")
    .replaceAll("3rd week", "4th week").replaceAll("2nd week", "3rd week")
    .replaceAll("5 registrants", "8 registrants").replaceAll("5 people to register", "8 people to register")
    .replaceAll("1 week", "2 weeks");
  const revisions = [
    ...november19NightRefreshFixture.cases,
    ...november29LibraryPickupFixture.cases,
    ...storytimesAndHolidayRaffleFixture.cases,
  ];
  const suffix = " New session: January 14, 2027; tickets $25. Register at https://example.org/new-session.";
  for (const row of november13EveningFixture.cases) {
    const occurrence = row.events[0];
    const reviewedTitle = november13EveningFixture.cases.find(candidate => candidate.field === "title"
      && candidate.source === row.source && candidate.refreshed === occurrence.title)?.reviewed
      ?? occurrence.title;
    const original = {
      ...occurrence, title: reviewedTitle, source: row.source, [row.field]: revise(row.refreshed) + suffix,
      date: "2027-01-14", time: "9:00 AM", endTime: "10:15 AM", registration: "required",
      venue: "New Venue", address: "500 New Avenue", city: "san-jose", category: "education",
      cost: "paid", costNote: "$25", attendanceNote: "Register at https://example.org/new-session.",
      url: "https://example.org/new-session",
    };
    const revision = revisions.find(candidate => candidate.source === row.source
      && candidate.field === row.field && candidate.refreshed === row.reviewed);
    const untouched = structuredClone(original);
    const next = polishReviewedEventCopy(original);
    // This variant has a new ticket time. Only carry forward the independent storytime phrases.
    let expected = revision?.reviewed ?? row.reviewed;
    for (const edit of [
      ...accessibilityAndStorytime.priorPhraseEdits, ...libraryAdmissionAndActivities.priorPhraseEdits,
      ...readingGroupsAndAdmission.priorPhraseEdits, ...libraryClubsAndAttendance.priorPhraseEdits,
      ...volunteersClassesAndConcerts.priorPhraseEdits,
    ]) {
      if (edit.source === row.source && edit.field === row.field) expected = expected.replaceAll(edit.before, edit.after);
    }
    assert.deepEqual(next, { ...original, [row.field]: revise(expected) + suffix });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    assert.deepEqual(original, untouched);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const updatedCopy = { ...original, [row.field]: "New program details. Registration required; tickets $30." };
    assert.deepEqual(polishReviewedEventCopy(updatedCopy), updatedCopy);
  }
});

test("November 12 post-refresh copy repairs retain updated facts and publisher scope", () => {
  const revise = text => text.replaceAll("3–12", "4–11").replaceAll("15 participants", "20 participants")
    .replaceAll("30 minutes", "45 minutes").replaceAll("5-12+", "7-14+")
    .replaceAll("408-808-3052", "650-555-0123").replaceAll("2026", "2027");
  const suffix = " Register by December 15 at https://example.org/register; tickets cost $25.";
  for (const row of november12PostRefreshFixture.cases) {
    const original = {
      source: row.source, [row.field]: revise(row.refreshed) + suffix,
      id: "updated-source-event", date: "2027-02-14", time: "4:00 PM", endTime: "5:30 PM",
      cost: "paid", costNote: "$25", registration: "required", attendanceNote: "Registration required; ages 9+.",
      venue: "Updated Venue", address: "500 Updated Avenue", city: "san-jose", category: "education",
      url: "https://example.org/updated",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: revise(latestReviewedCopy(row)) + suffix });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const replacement = { ...original, [row.field]: "New source wording; registration required by February 12. Tickets $30." };
    assert.deepEqual(polishReviewedEventCopy(replacement), replacement);
  }
});

test("November 12 copy repairs preserve revised source facts, attendance and publisher scope", () => {
  const revise = text => text.replaceAll("4 sessions", "6 sessions")
    .replaceAll("6-12", "8-14").replaceAll("ages 7", "ages 9")
    .replaceAll("8-10 days", "10-12 days").replaceAll("7+ days", "10+ days").replaceAll("at least 7 days", "at least 10 days")
    .replaceAll("(408) 540-3945", "(408) 555-0199")
    .replaceAll("ask@lib.sccgov.org", "updated@example.org");
  const suffix = " Register by December 15 at https://example.org/register; tickets cost $25.";
  for (const row of november12AfternoonFixture.cases) {
    const original = {
      source: row.source, description: revise(row.refreshed) + suffix,
      id: "updated-source-event", date: "2027-02-14", time: "4:00 PM", endTime: "5:30 PM",
      cost: "paid", costNote: "$25", attendanceNote: "Registration required; ages 9+.",
      venue: "Updated Branch Library", url: "https://example.org/updated",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, description: revise(latestReviewedCopy(row)) + suffix });
    assert.deepEqual(numbers(next.description), numbers(original.description));
    assert.deepEqual(identifiers(next.description), identifiers(original.description));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const replacement = { ...original, description: "New source wording: registration required by February 12. Tickets $30." };
    assert.deepEqual(polishReviewedEventCopy(replacement), replacement);
  }
});

test("attendance grammar repairs preserve changed limits, contact details and publisher scope", () => {
  const revise = text => text.replaceAll("30 participants", "42 participants")
    .replaceAll("25 participants", "22 participants").replaceAll("11 AM", "12 PM")
    .replaceAll("3:30", "2:30").replaceAll("4:45", "3:45").replaceAll("K-8", "K-6").replaceAll("K–8", "K–6");
  const suffix = " Register by December 15 at https://example.org/register or email access@example.org; tickets cost $25.";
  for (const row of november11AttendanceFixture.cases) {
    const original = {
      id: "updated-library-event", source: row.source,
      attendanceNote: revise(row.refreshed) + suffix,
      date: "2027-02-14", time: "4:00 PM", endTime: "5:30 PM", cost: "paid", costNote: "$25",
      venue: "Updated Branch Library", address: "500 Updated Avenue", city: "san-jose",
      category: "education", registration: "required", url: "https://example.org/updated",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, attendanceNote: revise(latestReviewedCopy(row)) + suffix });
    assert.deepEqual(numbers(next.attendanceNote), numbers(original.attendanceNote));
    assert.deepEqual(identifiers(next.attendanceNote), identifiers(original.attendanceNote));
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const replacement = { ...original, attendanceNote: "New source wording; registration required by February 12. Tickets $30." };
    assert.deepEqual(polishReviewedEventCopy(replacement), replacement);
  }
});

test("Tech description repairs preserve revised source facts, later instructions and publisher scope", () => {
  const suffix = " Register by December 15 at https://example.org/register; tickets cost $25.";
  const revise = text => text.replaceAll("50th", "51st").replaceAll("3-D", "4-D");
  for (const row of november10LateNightFixture.cases) {
    const original = {
      id: "updated-tech-event", source: row.source,
      description: revise(row.refreshed) + suffix,
      date: "2027-02-14", time: "4:00 PM", endTime: "5:30 PM",
      cost: "paid", costNote: "$25", venue: "Updated Venue",
      address: "500 Updated Avenue", city: "san-jose", category: "education",
      url: "https://example.org/updated",
    };
    const next = polishReviewedEventCopy(original);
    // Only the laser show still matches its later edits. The new dimension
    // and film ordinal must bypass the original 3-D and 50th Games wording.
    const revised = revise(row.reviewed);
    const expected = revised === row.reviewed ? latestReviewedCopy(row) : revised;
    assert.deepEqual(next, { ...original, description: expected + suffix });
    assert.deepEqual(numbers(next.description), numbers(original.description));
    assert.deepEqual(identifiers(next.description), identifiers(original.description));
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("November 10 afternoon copy repairs preserve publisher scope and revised source facts", () => {
  for (const row of november10AfternoonFixture.cases) {
    const revise = text => text.replaceAll("30 participants", "42 participants")
      .replaceAll("11 AM", "12 PM").replaceAll("25 participants", "22 participants")
      .replaceAll("5 min", "7 min").replaceAll("8-12", "9-14")
      .replaceAll("Yannina.Yang@sjlibrary.org", "Updated.Contact+help@example.org")
      .replaceAll("408-808-3045", "650-555-0123");
    const original = {
      id: "revised-source-event", source: row.source, [row.field]: revise(row.refreshed),
      date: "2027-02-14", time: "4:00 PM", endTime: "5:30 PM", cost: "paid", costNote: "$25",
      venue: "Updated Branch Library", address: "500 Updated Avenue", city: "san-jose",
      category: "education", registration: "required", url: "https://example.org/updated",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: revise(latestReviewedCopy(row)) });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const replacement = { ...original, [row.field]: "New source wording; registration required by February 12. Tickets $30." };
    assert.deepEqual(polishReviewedEventCopy(replacement), replacement);
  }
  const completed = {
    source: "City of Cupertino",
    description: "Schedule a tour with Updated.Contact@example.org. The Classroom tours last 30 minutes. Register at https://example.org/tours.",
  };
  assert.deepEqual(polishReviewedEventCopy(completed), completed, "a completed classroom sentence survives");
  const continued = { ...completed, description: "Schedule a tour. The Classroom is open from 9 AM." };
  assert.deepEqual(polishReviewedEventCopy(continued), continued);
});

test("evening library grammar and casing retain revised source details and publisher scope", () => {
  const revise = text => text.replaceAll("1-5", "2-7")
    .replaceAll("2nd Friday", "3rd Friday")
    .replaceAll("West Valley Branch Library", "Updated Branch Library")
    .replaceAll("Pearl Avenue Friends", "Updated Branch Friends");
  const suffix = " Registration required; ages 8+; tickets $15. Contact updated@example.org or https://example.org/new-program.";
  for (const row of november9EveningFixture.cases) {
    const original = {
      title: "Updated library program", source: row.source, [row.field]: revise(row.refreshed) + suffix,
      id: "revised-evening-event", date: "2027-01-15", time: "4:00 PM", endTime: "5:30 PM",
      venue: "Updated Branch Library", address: "500 Updated Avenue", city: "san-jose",
      registration: "required", cost: "paid", costNote: "$15", category: "education",
      url: "https://example.org/new-program",
    };
    const next = polishReviewedEventCopy(original);
    const reviewed = row.field === "description" ? latestReviewedCopy(row) : row.reviewed;
    assert.deepEqual(next, { ...original, [row.field]: revise(reviewed) + suffix });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const replacement = { ...original, [row.field]: "New program wording; please register by January 12. Tickets $30." };
    assert.deepEqual(polishReviewedEventCopy(replacement), replacement);
  }
});

test("afternoon acronyms and list punctuation preserve changed source facts and publisher scope", () => {
  const revise = text => text.replaceAll("November 26, 2026", "November 25, 2027")
    .replaceAll("Thursday, November 26", "Thursday, November 25")
    .replaceAll("$85", "$95").replaceAll("10:30 AM", "11:00 AM")
    .replaceAll("Castlevania", "Metroid").replaceAll("The Legend of Zelda", "Portal 2");
  const suffix = " Register at https://example.org/updated or contact updated@example.org. Ages 16+; tickets $25.";
  for (const row of november9AfternoonFixture.cases) {
    const before = revise(row.refreshed);
    const separator = row.field === "description" && !/[.!?]$/.test(before) ? "." : "";
    const original = {
      title: "Revised public program", source: row.source, [row.field]: before + separator + suffix,
      id: "revised-afternoon-event", date: "2027-11-25", time: "11:00 AM", endTime: "4:00 PM",
      registration: "required", cost: "paid", costNote: "$25", category: "education",
      address: "500 Updated Avenue", url: "https://example.org/updated",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: revise(row.reviewed) + suffix });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const replacement = { ...original, [row.field]: "New source wording and a new schedule: November 30; $40." };
    assert.deepEqual(polishReviewedEventCopy(replacement), replacement);
  }
});

test("midday sentence repairs preserve revised fees, attendance details and publisher scope", () => {
  const suffix = " Registration required; ages 8+; contact updated@example.org or https://example.org/revised.";
  for (const row of november9MiddayFixture.cases) {
    const original = {
      source: row.source, description: row.refreshed.replace("$30", "$45") + suffix,
      id: "revised-event", date: "2027-02-13", time: "4:30 PM", endTime: "6:00 PM",
      cost: "paid", costNote: "$45", registration: "required",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, description: latestReviewedCopy(row).replace("$30", "$45") + suffix });
    assert.deepEqual(numbers(next.description), numbers(original.description));
    assert.deepEqual(identifiers(next.description), identifiers(original.description));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const replacement = { ...original, description: "New workshop and ticket terms; registration closes February 10. Tickets $60." };
    assert.deepEqual(polishReviewedEventCopy(replacement), replacement);
  }
});

test("bilingual copy repairs preserve revised hours, contacts, attendance and publisher scope", () => {
  const revise = text => text.replaceAll("3:30 PM", "1:15 PM")
    .replaceAll("4:30 PM", "2:45 PM").replaceAll("5:30 PM", "4:00 PM")
    .replaceAll("(408) 294-1237", "(650) 321-9876").replaceAll("408-808-3070", "650-321-7654")
    .replaceAll("sizes from XS-XL", "sizes from S to L").replaceAll("sizes from XS to XL", "sizes from S to L");
  const suffix = " Registration required; ages 16+; tickets $12. Contact revised@example.org or https://example.org/revised.";
  for (const row of november9BilingualFixture.cases) {
    const event = {
      source: row.source, description: revise(row.refreshed) + suffix,
      id: "revised-bilingual-event", date: "2026-12-11", time: "1:15 PM", endTime: "4:00 PM",
      cost: "low", costNote: "$12", registration: "required",
    };
    const next = polishReviewedEventCopy({ ...event, description: polishDescription(event.description) });
    assert.deepEqual(next, { ...event, description: revise(latestReviewedCopy(row)) + suffix });
    assert.deepEqual(numbers(next.description), numbers(event.description));
    assert.deepEqual(identifiers(next.description), identifiers(event.description));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...event, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("SCU room spacing preserves changed venue details and publisher scope", () => {
  const original = {
    source: "Santa Clara University", venue: "St.Clare Room, Learning Commons, Floor 3",
    id: "revised-event", date: "2026-12-10", time: "4:15 PM", cost: "paid", costNote: "$25",
    address: "500 El Camino Real", url: "https://events.scu.edu/revised",
  };
  assert.deepEqual(polishReviewedEventCopy(original), {
    ...original, venue: "St. Clare Room, Learning Commons, Floor 3",
  });
  for (const venue of ["St.Clareton Room", "St.Clare Hall", "St. Clare Room, New Building"])
    assert.deepEqual(polishReviewedEventCopy({ ...original, venue }), { ...original, venue });
  const otherPublisher = { ...original, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("SCU's Idea Lab keeps the room number with the Forbes Family Conference Room", () => {
  const original = {
    source: "Santa Clara University", venue: "Lucas Hall, Forbes Family Conference Room,126",
    date: "2027-01-09", time: "10:00 AM", endTime: "3:00 PM",
  };
  const corrected = polishReviewedEventCopy(original);
  assert.deepEqual(corrected, { ...original, venue: "Lucas Hall, Forbes Family Conference Room 126" });
  assert.deepEqual(polishReviewedEventCopy(corrected), corrected);
  const moved = { ...original, venue: "Lucas Hall, Conference Room 125" };
  assert.deepEqual(polishReviewedEventCopy(moved), moved);
});

test("SCU venue and blurb use the mission's published spelling", () => {
  const event = {
    source: "Santa Clara University", title: "Student Candlelight Mass",
    venue: "Mission Santa Clara de Asis",
    blurb: "Attend Wednesday evening Student Candlelight Mass at Mission Santa Clara de Asis.",
    date: "2026-12-02", time: "8:00 PM",
    url: "https://events.scu.edu/center-for-spirituality-and-faith/event/454607-student-candlelight-mass",
  };
  assert.deepEqual(polishReviewedEventCopy(event), {
    ...event, venue: "Mission Santa Clara de Asís",
    blurb: "Attend Wednesday evening Student Candlelight Mass at Mission Santa Clara de Asís.",
  });
});

test("cached Luka Sulic title retains the band's spelling after normalization", () => {
  const title = "Luka Sulic (formerly of 2CELLOS)";
  const event = { source: "San Jose Theaters", title: cleanTitle(title) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, title });
});

test("afternoon copy repairs preserve revised facts, contacts, and publisher scope", () => {
  for (const row of november8AfternoonFixture.cases) {
    const suffix = " Ages 12+; tickets $25. Contact updated@example.org or visit https://example.org/revised.";
    const original = {
      source: row.source, [row.field]: row.refreshed + suffix,
      id: "revised-event", date: "2026-12-10", time: "4:15 PM", endTime: "5:30 PM",
      registration: "required", cost: "paid", costNote: "$25",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: latestReviewedCopy(row) + suffix });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
  const revisedSchedule = {
    source: "San Jose Public Library", description: "Note: No session on 4th Thursday of the month.",
  };
  assert.deepEqual(polishReviewedEventCopy(revisedSchedule), revisedSchedule);
});

test("bridge casing and STEM punctuation preserve revised facts and publisher scope", () => {
  for (const row of november8MorningFixture.cases) {
    const original = {
      source: row.source, description: row.refreshed + " Ages 12+; tickets $25. Register at https://example.org/revised or email updated@example.org.",
      date: "2026-12-10", time: "4:15 PM", endTime: "5:30 PM", registration: "required", cost: "paid",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, description: latestReviewedCopy(row) + " Ages 12+; tickets $25. Register at https://example.org/revised or email updated@example.org." });
    assert.deepEqual(numbers(next.description), numbers(original.description));
    assert.deepEqual(identifiers(next.description), identifiers(original.description));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
  const namedBridge = { source: "San Jose Public Library", description: "Learn about the Golden Gate Bridge. A guest named Bridge will speak." };
  assert.deepEqual(polishReviewedEventCopy(namedBridge), namedBridge);
});

test("ukulele capitalization preserves revised session details and publisher scope", () => {
  const row = november8OvernightFixture.cases[0];
  const revise = text => text.replaceAll("November 10", "December 8")
    .replaceAll("November 17", "December 15").replaceAll("1-hour", "2-hour")
    .replaceAll("ages 10", "ages 12");
  const suffix = " Contact updated@example.org. Register at https://example.org/new-session.";
  const original = { ...row.events[0], date: "2026-12-08", time: "4:00 PM",
    registration: "required", cost: "free", description: revise(row.refreshed) + suffix };
  const next = polishReviewedEventCopy(original);
  assert.deepEqual(next, { ...original, description: revise(row.reviewed) + suffix });
  assert.equal(next.description.toLowerCase(), original.description.toLowerCase());
  assert.deepEqual(polishReviewedEventCopy(next), next);
  const otherPublisher = { ...original, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("late library copy repairs preserve changed hours, lateness limits, contacts and publisher scope", () => {
  const revise = text => text.replaceAll("11:00 a.m.", "10:30 a.m.")
    .replaceAll("5:00 p.m.", "4:45 p.m.").replaceAll("15-minute", "25-minute")
    .replaceAll("10 minutes late", "5 minutes late")
    .replaceAll("10 minutes after the session starts", "5 minutes after the session starts").replaceAll("$20", "$30")
    .replaceAll("408-808-3043", "650-555-0199")
    .replaceAll("je.sjpl@sjlibrary.org", "updated@example.org");
  const suffix = " Registration required; ages 12+; tickets $25. See https://example.org/updated.";
  for (const row of november7LateFixture.cases) {
    const original = {
      source: row.source, [row.field]: revise(row.refreshed) + suffix,
      id: "revised-library-event", date: "2026-12-10", time: "10:30 AM",
      endTime: "4:45 PM", registration: "required", cost: "paid", costNote: "$25",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: revise(latestReviewedCopy(row)) + suffix });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("registration punctuation preserves a continuation and an existing sentence ending", () => {
  for (const description of [
    "To register, please call 650-555-0199 or email updated@example.org or register online.",
    "To register, please call 650-555-0199 or email updated@example.org.",
    "To register, please call 650-555-0199 or email updated@example.org. Registration is required.",
  ]) {
    const event = { source: "San Jose Public Library", description };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("library demo and reading repairs preserve revised limits, contacts and publisher scope", () => {
  const revise = text => text.replaceAll("20 minute", "35 minute").replaceAll("20-minute", "35-minute")
    .replaceAll("6-12", "8-14").replaceAll("6 a 12", "8 a 14")
    .replaceAll("ask@lib.sccgov.org", "updated@example.org")
    .replaceAll("(408) 540-3945", "(650) 555-0199");
  const suffix = " Registration required; tickets $25. See https://example.org/updated.";
  for (const row of november7EveningFixture.cases) {
    const original = {
      source: row.source, description: revise(row.refreshed) + suffix,
      id: "revised-library-event", date: "2026-12-10", time: "2:15 PM",
      endTime: "3:00 PM", registration: "required", cost: "paid", costNote: "$25",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, description: revise(withReviewedNotice(row.reviewed)) + suffix });
    assert.deepEqual(numbers(next.description), numbers(original.description));
    assert.deepEqual(identifiers(next.description), identifiers(original.description));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("markup repairs preserve revised appointments, contacts, notices and publisher scope", () => {
  // A changed notice must survive even when the old goal has a shorter reviewed version.
  const goal = holidayAndLibraryPrograms.priorPhraseEdits.find(edit => edit.before.startsWith("HICAP's goal"));
  const revisedGoal = goal.before.replace("HICAP's goal", "HICAP's updated goal");
  const revise = text => text.replaceAll("350-3239", "350-9876")
    .replaceAll("8 AM", "9 AM").replaceAll("5 PM", "4 PM").replaceAll("Room 201A", "Room 302B")
    .replaceAll(goal.before, revisedGoal).replaceAll(goal.after, revisedGoal);
  const suffix = " Registration required; ages 18+; contact updated@example.org. See https://example.org/new.";
  for (const row of november7MarkupFixture.cases) {
    const original = {
      source: row.source, description: revise(row.refreshed) + suffix,
      id: "revised-markup-event", date: "2026-12-04", time: "11:45 AM",
      endTime: "1:00 PM", registration: "appointment-only", cost: "free",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, description: revise(latestReviewedCopy(row)) + suffix });
    assert.deepEqual(numbers(next.description), numbers(original.description));
    assert.deepEqual(identifiers(next.description), identifiers(original.description));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("markup repairs preserve footnotes, literal names and incomplete emphasis", () => {
  const examples = [
    { source: "San Jose Public Library", description: "Free referrals*. *Disclaimer: No case management is provided. *Aviso: No se ofrece gestión de casos." },
    { source: "San Jose Public Library", description: "** HICAP Counselors have updated their notice." },
    { source: "Santa Clara County Library", description: "Meet every second Tuesday of the month*. Exceptions: November 17; December 8." },
    { source: "San Jose Theaters", description: "Ha*Ash performs on December 26. Tickets go on sale October 23." },
  ];
  for (const event of examples) assert.deepEqual(polishReviewedEventCopy(event), event);
});

test("November 7 grammar repairs preserve revised counts, schedules, contacts and publisher scope", () => {
  const revise = text => text.replaceAll("10 teams", "8 teams")
    .replaceAll("4 people", "3 people").replaceAll("500-piece", "300-piece")
    .replaceAll("2 hour mark", "3 hour mark").replaceAll("2-hour mark", "3-hour mark")
    .replaceAll("November 13th", "December 4th").replaceAll("10:30 am", "11:45 am");
  const suffix = " Registration required; ages 12+; tickets $25. Contact updated@example.org. See https://example.org/new.";
  for (const row of november7AfternoonFixture.cases) {
    const original = {
      source: row.source, description: revise(row.refreshed) + suffix,
      id: "revised-source-event", date: "2026-12-04", time: "11:45 AM",
      endTime: "1:00 PM", registration: "required", cost: "paid", costNote: "$25",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, description: revise(latestReviewedCopy(row)) + suffix });
    assert.deepEqual(numbers(next.description), numbers(original.description));
    assert.deepEqual(identifiers(next.description), identifiers(original.description));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("evening library copy repairs preserve new schedules, grade ranges and publisher scope", () => {
  const revise = text => text.replaceAll("2nd and 4th Tuesdays", "1st and 3rd Thursdays")
    .replaceAll("K-6", "K-8").replaceAll("K–6", "K–8").replaceAll("ages 5-12", "ages 6-14");
  const suffix = " Registration required; ages 12+; $25. Contact updated@example.org. See https://example.org/new.";
  for (const row of november6EveningFixture.cases) {
    const original = {
      source: row.source, [row.field]: revise(row.refreshed) + suffix,
      id: "revised-source-event", date: "2026-12-03", time: "10:45 AM",
      endTime: "12:00 PM", registration: "required", cost: "paid", costNote: "$25",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: revise(latestReviewedCopy(row)) + suffix });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("afternoon copy repairs preserve revised source facts and publisher scope", () => {
  for (const row of november6AfternoonFixture.cases) {
    const revise = text => text.replaceAll("first Friday", "second Saturday")
      .replaceAll("9:30 AM", "10:45 AM")
      .replaceAll("Kenneth Nacario Lee", "Dr. Updated Speaker");
    const suffix = row.field === "title" ? "" : " Registration required; ages 12+; $25. Contact updated@example.org. See https://example.org/new.";
    const original = {
      source: row.source, [row.field]: revise(row.refreshed) + suffix,
      id: "revised-source-event", date: "2026-12-12", time: "10:45 AM",
      endTime: "12:00 PM", registration: "required", cost: "paid", costNote: "$25",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: latestReviewedField(row.field, revise(row.reviewed), row.source) + suffix });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("screening grammar and workshop separators preserve revised facts and publisher scope", () => {
  const revise = text => text.replaceAll("November", "December")
    .replaceAll("6th", "4th").replaceAll("20th", "18th")
    .replaceAll("4:00 p.m.", "2:15 p.m.").replaceAll("5:00 p.m.", "3:45 p.m.")
    .replaceAll("December 1989", "December 1990");
  const suffix = " Ages 12+; tickets $25. Register by 12/1 at https://example.org/new or updated@example.org.";
  for (const row of november6MiddayFixture.cases) {
    const original = {
      source: row.source, description: revise(row.refreshed) + suffix,
      id: "revised-source-event", date: "2026-12-04", time: "2:15 PM",
      endTime: "3:45 PM", registration: "required", cost: "paid", costNote: "$25",
    };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, description: revise(row.reviewed) + suffix });
    assert.deepEqual(numbers(next.description), numbers(original.description));
    assert.deepEqual(identifiers(next.description), identifiers(original.description));
    assert.deepEqual(polishReviewedEventCopy(next), next);
    const otherPublisher = { ...original, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("the December 3 Panama Deception screening reports conflicting signup instructions", () => {
  const row = november6MiddayFixture.cases.find(({ events }) =>
    events.some(({ id }) => id === "paloalto-6a61028ecca66c2f00a54304"));
  const event = {
    ...row.events[0], source: row.source, date: "2026-12-03", venue: "Rinconada Library",
    time: "6:00 PM", endTime: "7:45 PM", cost: "free",
  };
  for (const input of [
    { ...event, description: row.refreshed },
    { ...event, description: row.reviewed, registration: "required", registrationClosesBy: "2026-12-04T02:00:00.000Z" },
  ]) {
    const corrected = polishReviewedEventCopy(applyVerifiedEventFacts(input));
    assert.match(corrected.description, /Barbara Trent's documentary.*December 1989 U\.S\. invasion of Panama/);
    assert.doesNotMatch(corrected.description, /Congressional mandate|registration is not required/i);
    assert.ok(corrected.description.endsWith(
      "The United Nations Association Film Festival screens documentaries on current issues. " +
      "Jasmina Bojic, a Stanford lecturer and the festival's founder and director, leads discussions with filmmakers and producers.",
    ));
    assert.equal(corrected.registration, null);
    assert.equal(corrected.registrationClosesBy, null);
    assert.equal(corrected.attendanceStatus, "needs-confirmation");
    assert.match(corrected.attendanceNote, /booking panel says registration is required.*description says signup is optional/);
    assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(corrected)), corrected);
    for (const key of ["id", "date", "time", "endTime", "venue", "cost", "url"]) {
      assert.equal(corrected[key], input[key], key);
    }
  }

  const closed = { ...event, description: row.refreshed, registration: "closed", attendanceNote: "Registration closed." };
  const correctedClosed = applyVerifiedEventFacts(closed);
  assert.equal(correctedClosed.registration, "closed");
  assert.equal(correctedClosed.attendanceNote, closed.attendanceNote);
  assert.equal(correctedClosed.attendanceStatus, undefined);

  const updated = { ...event, description: "Screening and discussion. Advance registration is required.", registration: "required" };
  assert.deepEqual(applyVerifiedEventFacts(updated), updated);
  const later = { ...event, date: "2026-12-04", description: row.refreshed };
  assert.deepEqual(applyVerifiedEventFacts(later), later);
});

test("supervision grammar preserves a revised strict age threshold and publisher scope", () => {
  const original = {
    source: "San Jose Public Library", date: "2026-12-12", registration: "required",
    description: "Parents must supervise children under 9 and younger. Ages 9+; $25. Contact updated@example.org.",
  };
  const next = polishReviewedEventCopy(original);
  assert.deepEqual(next, { ...original,
    description: "Parents must supervise children under 9. Ages 9+; $25. Contact updated@example.org.",
  });
  assert.deepEqual(numbers(next.description), numbers(original.description));
  assert.deepEqual(identifiers(next.description), identifiers(original.description));
  assert.deepEqual(polishReviewedEventCopy(next), next);
  const otherPublisher = { ...original, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  const revised = { ...original, description: "Parents must supervise children 9 and younger. Registration required." };
  assert.deepEqual(polishReviewedEventCopy(revised), revised);
});

test("residency punctuation preserves revised household limits and publisher scope", () => {
  const row = november5LateFixture.cases[0];
  const revise = text => text.replace("five bags", "eight bags").replace("3:00 p.m.", "4:30 p.m.");
  const suffix = " Registration required; ages 18+; $25. Contact updated@example.org.";
  const original = {
    source: row.source, description: revise(row.refreshed) + suffix,
    id: "revised-shredding-event", date: "2026-12-12", time: "9:00 AM", endTime: "4:30 PM",
    cost: "low", costNote: "$25",
  };
  const next = polishReviewedEventCopy(original);
  assert.deepEqual(next, { ...original, description: revise(row.reviewed) + suffix });
  assert.deepEqual(numbers(next.description), numbers(original.description));
  assert.deepEqual(identifiers(next.description), identifiers(original.description));
  assert.deepEqual(polishReviewedEventCopy(next), next);
  const otherPublisher = { ...original, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("evening copy repairs preserve revised source facts, new details and publisher scope", () => {
  const revise = text => text.replaceAll("$100", "$150")
    .replaceAll("November 22", "November 25").replaceAll("Noviembre 22", "Noviembre 25")
    .replaceAll("November 14", "November 21").replaceAll("10 to 11 a.m.", "9 to 10 a.m.")
    .replaceAll("10350 Torre Ave", "10360 Torre Ave").replaceAll("CA 95014", "CA 95015")
    .replaceAll("K to 5", "K to 6").replaceAll("Vyoma Bhanap", "Updated Dancer")
    .replaceAll("2:00 PM - 2:45 PM", "2:15 PM - 3:00 PM");
  const suffix = " Registration required; ages 12+; $25. Contact updated@example.org. See https://example.org/new.";
  for (const row of november5EveningFixture.cases) {
    const otherPublisher = { source: "Different publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const original = { source: row.source, [row.field]: revise(row.refreshed) + suffix,
      id: "revised-source-id", date: "2026-12-12", time: "4:00 PM", costNote: "$25" };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: revise(latestReviewedCopy(row)) + suffix });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
    assert.deepEqual(polishReviewedEventCopy(next), next);
  }
});

test("dance schedule separators survive dot-formatted source clocks on the first refresh", () => {
  const row = november5EveningFixture.cases.find(row => row.events.some(event => event.id === "sccl-6acea9ef9dbc2b002c8e679d"));
  const original = {
    ...row.events[0],
    date: "2026-11-07", time: "12:50 PM", endTime: "4:45 PM", cost: "free",
    description: row.refreshed.replaceAll(/(\d{1,2}):(\d{2})(?= [AP]M)/g, "$1.$2"),
  };
  const next = polishReviewedEventCopy({ ...original, description: polishDescription(original.description) });
  assert.deepEqual(next, { ...original, description: row.reviewed });
  assert.deepEqual(numbers(next.description), numbers(original.description));
  assert.deepEqual(polishReviewedEventCopy(next), next);
});

test("tech-help copy repairs preserve revised contacts and later attendance conditions", () => {
  const original = {
    source: "San Jose Public Library", id: "revised-tech-session",
    date: "2026-12-14", time: "4:15 PM", cost: "low", costNote: "$25",
    description: "BY Appointment Only Do you need help? Registration Required. Availibility IS NOT Guaranteed. For more information or to make an appointment, please call the branch at (650) 555-0123 or email Updated.Contact+help@example.org Registration required; ages 12+; $25. See https://example.org/new-session.",
  };
  const expected = {
    ...original,
    description: "By appointment only. Do you need help? Registration required. Availability is not guaranteed. For more information or to make an appointment, please call the branch at (650) 555-0123 or email Updated.Contact+help@example.org. Registration required; ages 12+; $25. See https://example.org/new-session.",
  };
  const next = polishReviewedEventCopy(original);
  assert.deepEqual(next, expected);
  assert.deepEqual(polishReviewedEventCopy(next), expected);
  assert.deepEqual(numbers(next.description), numbers(original.description));
  assert.deepEqual(identifiers(next.description), identifiers(original.description));
  const otherPublisher = { ...original, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  const revised = { ...original, description: "Appointments are no longer needed. Walk-ins welcome; call (650) 555-0199." };
  assert.deepEqual(polishReviewedEventCopy(revised), revised);
});

test("midday copy repairs preserve publisher scope and new source information", () => {
  for (const row of november5MiddayFixture.cases) {
    const otherPublisher = { source: "Different publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const revise = text => text.replace("Philadelphia Flyers", "Boston Bruins")
      .replace("Friday", "Sunday");
    const suffix = " Registration required; ages 12+; $25. Contact updated@example.org.";
    const event = { source: row.source, [row.field]: revise(row.refreshed) + suffix };
    const next = polishReviewedEventCopy(event);
    assert.deepEqual(next, { ...event, [row.field]: revise(latestReviewedCopy(row)) + suffix });
  }
});

test("complete title echoes tolerate known accents and end punctuation", () => {
  const event = {
    id: "sjsu-996707af83523fc9", source: "SJSU Events",
    title: "Football - San José State vs. Northern Illinois",
    description: "Football - San Jose State vs. Northern Illinois",
    date: "2026-11-14", time: "12:30 PM", cost: "paid",
  };
  assert.equal(isTitleOnlyDescription(event.title, event.description), true);
  assert.equal(isTitleOnlyDescription("Resume", "Résumé"), false);
  assert.equal(isTitleOnlyDescription("San Jose Stories", " SAN JOSÉ  STORIES "), true);
  assert.equal(isTitleOnlyDescription("Divorced Dad Rock Night", "Divorced Dad Rock Night!"), true);
  assert.equal(isTitleOnlyDescription("Divorced Dad Rock Night", "Divorced Dad Rock Night! Ages 21 and up."), false);
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: "" });
  for (const description of [
    event.description + ". Registration required; ages 12+; $25.",
    "Football - San Jose State vs. Fresno State",
    "", null,
  ]) {
    const revised = { ...event, description };
    assert.equal(isTitleOnlyDescription(event.title, description), false);
    assert.deepEqual(polishReviewedEventCopy(revised), revised);
  }
});

test("OneInMath grammar preserves source conditions and does not affect other publishers", () => {
  const description = "Student can progress at their own pace in a welcoming and supportive learning environment. Registration is required. Visit the OneInMath website to register. You may be asked to provide personal information to sign up. Please review OneInMath's Privacy Policy before registering. Request an ADA accommodations for this event. Ages 5-8; $10. Contact updated@example.org.";
  const event = { source: "San Jose Public Library", description, date: "2026-12-13", registration: "required" };
  const reviewed = { ...event, description: description.replace("Student can", "Students can")
    .replace("Request an ADA accommodations", "Request ADA accommodations") };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  assert.deepEqual(numbers(reviewed.description), numbers(description));
  assert.deepEqual(identifiers(reviewed.description), identifiers(description));
  const otherPublisher = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("night copy repairs retain updated source facts, later instructions and publisher scope", () => {
  const revised = text => text.replaceAll("November 8", "November 10")
    .replaceAll("November 20", "November 21").replaceAll("December 13", "December 14")
    .replaceAll("December 18", "December 19").replaceAll("7-12", "8-13")
    .replaceAll("6-12", "7-13").replaceAll("10-17", "11-18")
    .replaceAll("8+", "9+").replaceAll("FOR 8", "FOR 10")
    .replaceAll("only 8 participants", "only 10 participants");
  const suffix = " Registration required. Ages 12+; $25. Contact updated@example.org.";
  for (const row of november4NightFixture.cases) {
    const otherPublisher = { source: "Different publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const original = { source: row.source, [row.field]: revised(row.refreshed) + suffix,
      id: "new-source-id", date: "2026-12-12", time: "4:00 PM", costNote: "$25" };
    // A former title echo becomes substantive when the publisher appends new
    // attendance instructions. It must remain rather than being cleared.
    // Later copy-desk captures can refine this historical wording.
    const latest = reviewedCases.find(candidate => candidate.source === row.source
      && candidate.field === row.field && candidate.refreshed === row.refreshed).reviewed;
    const reviewed = latest === "" ? row.refreshed : latest;
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(next, { ...original, [row.field]: revised(reviewed) + suffix });
    assert.deepEqual(numbers(next[row.field]), numbers(original[row.field]));
    assert.deepEqual(identifiers(next[row.field]), identifiers(original[row.field]));
  }
});

test("evening punctuation repairs preserve revised facts, contacts and publisher scope", () => {
  for (const row of november4EveningFixture.cases) {
    const otherPublisher = { source: "Different publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    if (row.field !== "description") continue;
    const suffix = " Registration required. Ages 12+; $25. Contact updated@example.org.";
    const revised = text => text.replaceAll("3-6", "4-7").replaceAll("3–6", "4–7")
      .replaceAll("từ lớp 3 đến lớp 6", "từ lớp 4 đến lớp 7")
      .replaceAll("7–14", "8–15").replaceAll("$20", "$30")
      .replaceAll("408-808-3075", "408-555-0199")
      .replaceAll("sarah.kishler@sjlibrary.org", "updated@example.org");
    const original = { source: row.source, description: revised(row.refreshed) + suffix, time: "4:00 PM", costNote: "$30" };
    const next = polishReviewedEventCopy(original);
    // The later registration-sentence repair also punctuates a new contact.
    const reviewed = revised(latestReviewedCopy(row)).replace(/email updated@example\.org$/, "email updated@example.org.");
    assert.deepEqual(next, { ...original, description: reviewed + suffix });
    assert.deepEqual(numbers(next.description), numbers(original.description));
    assert.deepEqual(identifiers(next.description), identifiers(original.description));
  }
});

test("winery title punctuation follows revised hours and preserves a later named guest", () => {
  const event = { source: "Mountain Winery", title: "Puppies & Pinot: Santa Paws Edition with 10am-2pm" };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, title: "Puppies & Pinot: Santa Paws Edition (10 AM-2 PM)" });
  const complete = { ...event, title: "Puppies & Pinot: Santa Paws Edition with a local rescue, 10am-2pm" };
  assert.deepEqual(polishReviewedEventCopy(complete), complete);
});

test("library clock punctuation preserves revised times, prices, contacts and publisher scope", () => {
  const description = "Doors at 12.45 PM; dance at 1.15 pm. Tickets $12.50; ages 5-12. Register by 11/15 at https://example.org/v1.25 or New.Name@example.org.";
  const original = {
    source: "Santa Clara County Library", description,
    time: "12:45 PM", endTime: "2:30 PM", cost: "low", costNote: "$12.50",
  };
  const next = polishReviewedEventCopy(original);
  assert.equal(next.description,
    "Doors at 12:45 PM; dance at 1:15 pm. Tickets $12.50; ages 5-12. Register by 11/15 at https://example.org/v1.25 or New.Name@example.org.");
  assert.equal(original.description, description);
  assert.deepEqual(numbers(next.description), numbers(description));
  assert.deepEqual(identifiers(next.description), identifiers(description));
  assert.deepEqual({ ...next, description: null }, { ...original, description: null });
  assert.deepEqual(polishReviewedEventCopy(next), next);
  const otherPublisher = { ...original, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("midday copy repairs retain revised schedules, contacts and later source conditions", () => {
  for (const row of november4MiddayFixture.cases) {
    const suffix = " Registration required. Ages 12+; $25. Contact updated@example.org.";
    const fresh = row.refreshed
      .replace("9:00-9:30 Team formation", "9:15-9:45 Team formation")
      .replace("(408) 540-3947 7", "(408) 555-0199")
      .replaceAll("ask@lib.sccgov.org", "updated@example.org") + suffix;
    const original = { source: row.source, [row.field]: fresh, time: "9:15 AM", cost: "low", costNote: "$25" };
    const next = polishReviewedEventCopy(original);
    assert.deepEqual(numbers(next[row.field]), numbers(fresh));
    assert.deepEqual(identifiers(next[row.field]), identifiers(fresh));
    assert.ok(next[row.field].endsWith(suffix));
    assert.deepEqual({ ...next, [row.field]: null }, { ...original, [row.field]: null });
    assert.deepEqual(polishReviewedEventCopy(next), next);
  }
});

test("attendance sentence endings preserve changed contacts, qualifiers and publisher scope", () => {
  for (const row of november4AttendanceFixture.cases) {
    const otherPublisher = { source: "Different publisher", attendanceNote: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const extended = {
      source: row.source,
      attendanceNote: row.refreshed + (row.refreshed.endsWith("guaranteed")
        ? " until you receive confirmation."
        : " or register online by 11/5/26."),
    };
    assert.deepEqual(polishReviewedEventCopy(extended), extended);
    const followingSentence = {
      source: row.source,
      attendanceNote: row.refreshed + " Registration opens on 11/5/26.",
    };
    assert.deepEqual(polishReviewedEventCopy(followingSentence), {
      ...followingSentence,
      attendanceNote: row.reviewed + " Registration opens on 11/5/26.",
    });
    if (row.refreshed.includes("@")) {
      const changedContact = {
        source: row.source,
        attendanceNote: row.refreshed.replace(/[\w.]+@[\w.]+/g, "updated@example.org"),
      };
      assert.deepEqual(polishReviewedEventCopy(changedContact), changedContact);
    }
  }
});

test("philosophy typo repair preserves publisher scope and revised wording", () => {
  const row = philosophyFixture.cases[0];
  const markupRow = november7MarkupFixture.cases.find(candidate => candidate.refreshed === row.reviewed);
  assert.ok(markupRow, "the later audit captures the complete wording after the typo repair");
  const reviewed = latestReviewedCopy(markupRow);
  const otherPublisher = { source: "Different publisher", description: row.refreshed };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  const revised = {
    source: row.source,
    description: row.refreshed.replace("It is impossible to leave the pleasant life", "It is impossible to enjoy a pleasant life"),
  };
  assert.deepEqual(polishReviewedEventCopy(revised), {
    ...revised,
    description: reviewed.replace("It is impossible to live the pleasant life", "It is impossible to enjoy a pleasant life"),
  });
  const suffix = " Registration required. Ages 12+; $25. Contact updated@example.org.";
  const extended = { source: row.source, description: row.refreshed + suffix };
  assert.deepEqual(polishReviewedEventCopy(extended), { ...extended, description: reviewed + suffix });
});

test("November grammar repairs preserve other publishers and later source instructions", () => {
  for (const row of [...november1Fixture.cases, ...november1PostFactCheckFixture.cases, ...attendanceFixture.cases, ...volunteersFixture.cases, ...newsletterFixture.cases, ...afternoonRefreshFixture.cases, ...november1EveningRefreshFixture.cases, ...november2Fixture.cases, ...november2OvernightFixture.cases, ...november2MorningFixture.cases, ...november2AfternoonFixture.cases, ...november2EveningFixture.cases, ...november2NightFixture.cases, ...november2LateFixture.cases, ...november3Fixture.cases, ...november3AfternoonFixture.cases, ...november4OvernightFixture.cases, ...november4MorningFixture.cases, ...november4MiddayFixture.cases, ...november4AfternoonFixture.cases]) {
    const otherPublisher = { source: "Different publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
    const suffix = " Registration required. Ages 12+; $25. Contact updated@example.org.";
    const event = { source: row.source, [row.field]: row.refreshed + suffix };
    // Earlier captures can receive a later reviewed grammar repair. Use the
    // final approved wording while preserving the new source instructions.
    const reviewed = reviewedCases.find(candidate => candidate.source === row.source
      && candidate.field === row.field && candidate.refreshed === row.refreshed).reviewed;
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [row.field]: reviewed + suffix });
  }
});

test("storytime and accessibility punctuation preserves publisher scope and updated instructions", () => {
  for (const row of accessibilityFixture.cases) {
    const event = { source: "Different publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
  const storytime = {
    source: "San Jose Public Library",
    description: "Hora de cuentos 10:15 - 10:45 am; Stay & Play: 10:45 - 11:15 am. Registration required.",
  };
  assert.deepEqual(polishReviewedEventCopy(storytime), {
    ...storytime,
    description: "Hora de cuentos: 10:15 - 10:45 am; Stay & Play: 10:45 - 11:15 am. Registration required.",
  });
  const updated = {
    source: "Santa Clara County Library",
    description: "For accessibility accommodations (ex. CART), call (408) 555-0199 at least 14 days ahead. ASL is available on request.",
  };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

test("maker studio and craft repairs preserve other publishers' copy", () => {
  for (const row of makerStudioFixture.cases) {
    const event = { source: "Different publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("sugar skull punctuation does not alter an expanded source schedule", () => {
  const row = makerStudioFixture.cases.find(candidate => candidate.refreshed.endsWith("3:30 - 5:30 PM"));
  const event = { source: row.source, description: `${row.refreshed}; supplies are limited.` };
  assert.deepEqual(polishReviewedEventCopy(event), event);
});

test("activity blurb repairs leave other publishers' wording unchanged", () => {
  for (const row of activitiesFixture.cases) {
    const event = { source: "Different publisher", blurb: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("afternoon copy repairs leave other publishers' wording unchanged", () => {
  for (const row of afternoonFixture.cases) {
    const event = { source: "Different publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("the first copy pass fixes Music & Movement when the original source sentence has no comma", () => {
  const row = reviewedCases.find(({ refreshed }) => refreshed.startsWith("Bring your dancing feet to the Mitchell Park Library"));
  const description = row.refreshed.replace("children, and no previous experience", "children and no previous experience");
  assert.notEqual(description, row.refreshed, "exercise the source variant that used to need a second pass");
  const event = { source: row.source, description: polishDescription(description) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: row.reviewed });
});

test("the first copy pass fixes the cached iSing blurb with an unaccented venue", () => {
  const event = {
    source: "Santa Clara University",
    blurb: "Hear iSing's holiday concert at Mission Santa Clara de Asis, a Saturday late-afternoon performance in the mission setting.",
  };
  const reviewed = {
    ...event,
    blurb: "Hear iSing's holiday concert at Mission Santa Clara de Asís late Saturday afternoon.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
});

test("Kepler's Borsook listing keeps its reviewed copy when the source uses em dashes", () => {
  const row = reviewedCases.find(({ events }) => events[0].id === "keplersbooks-d7fc20664255a6b0");
  const event = {
    ...row.events[0],
    source: row.source,
    description: polishDescription(row.refreshed.replaceAll(" - ", "—")),
  };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: row.reviewed });
});

test("Kepler's Fowler listing keeps the setting attached to the story after refresh", () => {
  const sourceDescription =
    "New York Times bestselling author and Man Booker Prize finalist Karen Joy Fowler returns with Otter Music, " +
    "a luminous, emotionally resonant story of a marine researcher grappling with whether ecosystems—and people—can " +
    "truly be saved, set along the shimmering Santa Cruz coast.";
  const expectedDescription =
    "New York Times bestselling author and Man Booker Prize finalist Karen Joy Fowler returns with \"Otter Music.\" " +
    "Set on the Santa Cruz coast, the story follows a marine researcher who wonders whether ecosystems and people can be saved.";
  const event = { source: "Kepler's Books", cost: "paid", description: polishDescription(sourceDescription) };
  const reviewed = polishReviewedEventCopy(event);
  assert.deepEqual(reviewed, { ...event, description: expectedDescription });
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
});

test("Milpitas winter campaign copy survives the library's ASL abbreviation in one pass", () => {
  const row = reviewedCases.find(({ refreshed }) => refreshed.startsWith("We're hosting a campaign!"));
  for (const occurrence of row.events) {
    const event = {
      ...occurrence,
      source: row.source,
      description: polishDescription(row.refreshed.replace("(e.g., ASL)", "(ex. ASL)")),
    };
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: row.reviewed });
  }
});

const sunnyvaleLibraryFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-04-sunnyvale-library.json", import.meta.url)));
const december4LateCalendarFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-04-evening-refresh.json", import.meta.url)));
const december5CalendarFixture = JSON.parse(readFileSync(new URL("./fixtures/reviewed-event-copy-2026-12-05-overnight.json", import.meta.url)));

for (const { source, field, events, sourceText, refreshed, reviewed } of [
  ...cardinalAndLightsFixture.cases,
  ...sunnyvaleLibraryFixture.cases,
  ...december4LateCalendarFixture.cases,
  ...december5CalendarFixture.cases,
]) {
  for (const occurrence of events) {
    test(`final refresh keeps verified facts and reviewed ${field}: ${occurrence.id}`, () => {
      const text = sourceText ?? refreshed;
      const normalized = field === "description" ? polishDescription(text) : text;
      const event = applyVerifiedEventFacts({ ...occurrence, source, [field]: normalized });
      assert.equal(event[field], refreshed);
      const finalCopy = latestReviewedField(field, reviewed, source);
      assert.deepEqual(numbers(finalCopy), numbers(refreshed));
      assert.deepEqual(identifiers(finalCopy), identifiers(refreshed));

      const expected = { ...event, [field]: finalCopy };
      assert.deepEqual(polishReviewedEventCopy(event), expected);
      assert.deepEqual(polishReviewedEventCopy(applyVerifiedEventFacts(expected)), expected);
    });
  }
}

for (const row of reviewedCases) {
  for (const occurrence of row.events) {
    test(`refresh retains reviewed ${row.field}: ${occurrence.id}`, () => {
      // Replay each field with its other copy already reviewed. Historical
      // description/blurb evidence keeps the old title; the title's own case
      // separately replays that original spelling from source.
      const reviewedTitle = latestReviewedField("title", occurrence.title, row.source);
      // A later edit can link to the prior reviewed text and still replay
      // the organizer's original spelling and punctuation through ingestion.
      const sourceText = row.sourceText ?? row.refreshed;
      const original = {
        ...occurrence, title: reviewedTitle, source: row.source,
        venue: latestReviewedField("venue", occurrence.venue, row.source),
        date: occurrence.date ?? "2026-11-01", time: "3:30 PM", endTime: "5:00 PM",
        cost: "low", costNote: "$75",
        attendanceNote: occurrence.attendanceNote ?? "Registration required; 30 tickets.",
        [row.field]: sourceText,
      };
      for (const field of ["description", "attendanceNote", "blurb"]) {
        if (row.field !== field && typeof original[field] === "string") {
          original[field] = latestReviewedField(field, original[field], row.source);
        }
      }
      const untouched = structuredClone(original);
      // Compare factual tokens after decoding a duplicated date or glued email.
      const factText = row.tokenRepair ? sourceText.replace(...row.tokenRepair) : sourceText;
      const refresh = () => polishReviewedEventCopy({
        ...original,
        [row.field]: row.field === "description" ? polishDescription(sourceText)
          : row.field === "title" ? cleanTitle(sourceText)
          : row.field === "attendanceNote" ? polishAttendanceNote(sourceText) : sourceText,
      });
      for (let pass = 0; pass < 3; pass++) {
        // Each refresh starts from source/cached copy again, not its output.
        const next = refresh();
        assert.equal(next[row.field], row.reviewed);
        assert.deepEqual(numbers(next[row.field]), numbers(factText));
        assert.deepEqual(identifiers(next[row.field]), identifiers(factText));
        assert.deepEqual({ ...next, [row.field]: null }, { ...original, [row.field]: null });
        assert.deepEqual(polishReviewedEventCopy(next), next, "approved copy remains stable");
      }
      assert.deepEqual(original, untouched, "caller/source snapshot is not mutated");
    });
  }
}

test("the January Vineland reading session keeps its drop-in copy", () => {
  const { event, reviewed } = afternoonPrograms.find(({ event }) =>
    event.title === "Reading to Children" && event.venue === "Vineland Library");
  const january = {
    ...event,
    id: "sjpl-6ac13257377296003a496fab",
    url: "https://sjpl.bibliocommons.com/events/6ac13257377296003a496fab",
    date: "2027-01-06",
  };
  const expected = { ...january, ...reviewed };
  assert.deepEqual(polishReviewedEventCopy(january), expected);
  assert.deepEqual(polishReviewedEventCopy(expected), expected);
  const newAgeRange = { ...january, description: january.description.replace("grades K–3", "grades K–2") };
  assert.deepEqual(polishReviewedEventCopy(newAgeRange), newAgeRange);
});

test("the January 5 Mahjong Club keeps its preview's reviewed capitalization", () => {
  const row = december26WorkshopCopy.cases.find(({ events }) =>
    events.some(({ id }) => id === "sjpl-6b174e42a2cc91003a54c6c0"));
  const blurb = "Learn to play Taiwanese Mahjong, from setting up and identifying tiles to making sets and winning a game. No registration needed.";
  const event = { ...row.events[0], source: row.source, description: row.reviewed, blurb };
  const reviewed = {
    ...event, blurb: "Learn to play Taiwanese mahjong, from setting up and identifying tiles to making sets and winning a game. No registration needed.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const anotherSession = { ...event, id: "sjpl-another-mahjong-session" };
  assert.deepEqual(polishReviewedEventCopy(anotherSession), anotherSession);
});

test("the Willow Glen reading-list repair only applies to the conflicting heading on that occurrence", () => {
  const row = december26WorkshopCopy.cases.find(({ events }) =>
    events.some(({ id }) => id === "sjpl-6b11f2e012cb5700450a57e2"));
  const event = { ...row.events[0], source: row.source };
  const revised = row.reviewed.replace("Book selections:", "2027 Book Selections:");
  assert.deepEqual(polishReviewedEventCopy({ ...event, description: revised }), {
    ...event, description: revised,
  });
  const otherOccurrence = {
    ...event, id: "sjpl-other-willow-glen-meeting",
    description: row.reviewed.replace("Book selections:", "2026 Book Selections:"),
  };
  assert.deepEqual(polishReviewedEventCopy(otherOccurrence), otherOccurrence);
  const otherDate = { ...otherOccurrence, id: event.id, date: "2027-02-03" };
  assert.deepEqual(polishReviewedEventCopy(otherDate), otherDate);
});

test("raw Playwright source spacing and casing are repaired on the first pass", () => {
  for (const { event, reviewed } of fixture.rawSources) {
    const expected = latestReviewedField("description", reviewed, event.source);
    assert.equal(polishReviewedEventCopy({ ...event, description: polishDescription(event.description) }).description, expected, event.id);
  }
});

test("library edits keep revised quantities, prices, ages and signup instructions", () => {
  for (const [phrase, revise] of [
    ["individual soaps", text => text.replace(/3 (individual )?soaps/, "4 $1soaps")],
    ["Christmas book offered", text => text.replace("$3", "$5").replace("$10", "$16")],
    ["Railway Rollick", text => text.replace("6-10", "7-12").replace("6–10", "7–12")],
    ["can join a quest", text => text.replace("9-12", "8-11").replace("9–12", "8–11")],
  ]) {
    const row = bookPickupAndWorkshops.cases.find(candidate => candidate.refreshed.includes(phrase));
    const { events, source, field, refreshed } = row;
    const reviewed = latestReviewedCopy(row);
    const event = { ...events[0], source, [field]: revise(refreshed) };
    assert.notEqual(event[field], refreshed);
    assert.deepEqual(polishReviewedEventCopy(event), { ...event, [field]: revise(reviewed) });
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
  }
  const quest = bookPickupAndWorkshops.cases.find(row => row.events[0].title === "Tween Dungeons and Dragons");
  const reopened = { ...quest.events[0], source: quest.source, registration: "required", blurb: quest.refreshed };
  assert.deepEqual(polishReviewedEventCopy(reopened), reopened);
});

test("book pickup copy follows the library's current instructions", () => {
  const row = bookPickupAndWorkshops.cases.find(candidate => candidate.refreshed.includes("Mexikid"));
  const { source, refreshed } = row;
  const reviewed = latestReviewedCopy(row);
  const update = text => text.replace(/"?Mexikid"? by Pedro Martín/, "Stargirl by Jerry Spinelli")
    .replace("December 22", "January 19") + " Contact the desk at books@example.org.";
  const event = { source, description: update(refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: update(reviewed) });
  const newDesk = { source, description: refreshed.replace("Children's Reference Desk", "Circulation Desk") };
  const expected = withReviewedNotice(newDesk.description).replace("reading Mexikid by", 'reading "Mexikid" by');
  assert.deepEqual(polishReviewedEventCopy(newDesk), { ...newDesk, description: expected });
});

test("Cupertino book club keeps the author's spelling in fresh, cached and retained copy", () => {
  const source = "Santa Clara County Library";
  const title = "Sarah Ponakey, Storycatcher and Maskwa's Tipi Tales";
  const listing = title.replace("Storycatcher", "Story Catcher");
  const event = {
    source,
    description: polishDescription('Discuss "' + listing + '" by Sita MacMillan. Register in person.'),
    blurb: "Read " + listing + " by Sita Mac Millan.",
  };
  const expected = {
    source,
    description: 'Discuss "' + title + '" by Sita MacMillan. Register in person.',
    blurb: "Read " + title + " by Sita MacMillan.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), expected);
  assert.deepEqual(polishReviewedEventCopy({ ...expected, description: polishDescription(expected.description) }), expected);
  const other = { ...event, source: "Another publisher" };
  assert.deepEqual(polishReviewedEventCopy(other), other);
  const later = { source, description: "Discuss a different Story Catcher book. Register online." };
  assert.deepEqual(polishReviewedEventCopy(later), later);
});

test("Los Altos book credits survive source casing and cached blurbs without replacing later selections", () => {
  const source = "Santa Clara County Library";
  for (const credit of ["MexiKid by Pedro Martin", "Mexi Kid by Pedro Martin", "Mexikid by Pedro Martín"]) {
    const event = { source, description: `We are reading ${credit} on January 12.`, blurb: `Discuss ${credit}.` };
    assert.deepEqual(polishReviewedEventCopy(event), {
      source, description: 'We are reading "Mexikid" by Pedro Martín on January 12.', blurb: "Discuss Mexikid by Pedro Martín.",
    });
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
  }
  const later = { source, description: "We are reading Mexikid Dreams by Pedro Martín." };
  assert.deepEqual(polishReviewedEventCopy(later), later);
});

test("the Books & Bricks listing preserves the library's book pickup instructions on refresh", () => {
  const raw = [
    "We will meet on Monday December 14th at 3:30pm in the Program Room.",
    "If you can attend this meeting, register online and pick up your copy of the book at the Children’s Reference Desk.",
    "Please read the book before our meeting. At the meeting we will discuss the book and do a Lego building activity.",
  ].join(" ");
  const event = {
    source: "Santa Clara County Library",
    time: "3:30 PM",
    registration: "required",
    description: polishDescription(raw + " Special thanks to the Friends of Milpitas Library."),
  };
  const reviewed = {
    ...event,
    description: "We'll meet on Monday, December 14, at 3:30 PM in the Program Room. If you can attend this meeting, register online and pick up your copy of the book at the Children's Reference Desk. Please read the book before the meeting. We'll discuss it and build with LEGO bricks. Special thanks to the Friends of Milpitas Library.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  assert.equal(polishDescription("Discuss the book. Register online."), "Discuss the book.");
});

test("cache hits receive the same final repair without model generation", async (t) => {
  // Import the real resolver beside an isolated captured cache. This stays
  // valid after the October events age out of the live feed/cache.
  const sandbox = mkdtempSync(join(tmpdir(), "sbt-copy-cache-"));
  t.after(() => rmSync(sandbox, { recursive: true, force: true }));
  const repo = fileURLToPath(new URL("../../", import.meta.url));
  for (const file of ["eventBlurbs.mjs", "eventBlurbStyle.mjs", "eventSourceFacts.mjs", "cdmSchedule.mjs", "eventFilters.mjs"]) {
    mkdirSync(join(sandbox, "src/lib/south-bay"), { recursive: true });
    cpSync(join(repo, "src/lib/south-bay", file), join(sandbox, "src/lib/south-bay", file));
  }
  mkdirSync(join(sandbox, "scripts/lib"), { recursive: true });
  cpSync(join(repo, "scripts/lib/io.mjs"), join(sandbox, "scripts/lib/io.mjs"));
  mkdirSync(join(sandbox, "src/data/south-bay"), { recursive: true });
  writeFileSync(join(sandbox, "src/data/south-bay/event-blurb-cache.json"), JSON.stringify(fixture.cachedSource.cache));
  symlinkSync(join(repo, "node_modules"), join(sandbox, "node_modules"), "dir");
  const { resolveEventBlurbs } = await import(pathToFileURL(join(sandbox, "src/lib/south-bay/eventBlurbs.mjs")));
  const event = { ...fixture.cachedSource.event };
  assert.equal(event.source, "NHL");
  const key = eventBlurbCacheKey(event);
  delete event.blurb;
  for (let pass = 0; pass < 2; pass++) {
    const fresh = { ...event };
    const stats = await resolveEventBlurbs([fresh], { enabled: false });
    assert.equal(stats.cache_hits, 1);
    assert.equal(stats.generated, 0);
    assert.equal(eventBlurbCacheKey(fresh), key, "grammar does not invalidate source-text cache identity");
    const next = polishReviewedEventCopy(fresh);
    assert.equal(next.blurb, "Watch the Sharks skate against the Oilers at SAP Center.");
  }
});

test("Linden Tree storytime blurbs preserve book-title punctuation on refresh", () => {
  const cases = [
    [
      "Hear author Claire Wrenn Bobrow read her new picture book, Party Pony!, about a pony who has grown tired of parties.",
      "Hear author Claire Wrenn Bobrow read her new picture book \"Party Pony!\" and find out why the pony has grown tired of parties.",
    ],
    [
      "Hear debut author Sahar Shams read her festive picture book, What Does Santa Want for Christmas?, at a Sunday storytime.",
      "At Sunday storytime, Sahar Shams reads her festive debut picture book \"What Does Santa Want for Christmas?\"",
    ],
  ];
  for (const [before, blurb] of cases) {
    const event = { source: "Linden Tree Books", blurb: before };
    const reviewed = { ...event, blurb };
    assert.deepEqual(polishReviewedEventCopy(event), reviewed);
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);

    const otherPublisher = { ...event, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("Santana Row's Snow Showers listing gives matching hours once and keeps the interval and meeting point", () => {
  const raw = "It’s snowing on The Row every Tuesday & Saturday from 6PM-8PM in December!Santana Row brings the North Pole to San Jose for a fun, holiday celebration. Bring family and friends together for snow showers & holiday tunes every 30 minutes from 6PM-8PM in Park Valencia in front of Maggiano’s.";
  const event = { source: "Santana Row", title: "Snow Showers", description: polishDescription(raw) };
  const description = "On Tuesdays and Saturdays in December, Santana Row brings a bit of the North Pole to San Jose. Enjoy snow showers and holiday music every 30 minutes from 6 PM to 8 PM in Park Valencia, in front of Maggiano's.";
  const reviewed = { ...event, description };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);

  const update = polishDescription(raw.replaceAll("6PM", "6:30PM").replace("30 minutes", "20 minutes") + " Dress warmly.");
  assert.equal(polishReviewedEventCopy({ ...event, description: update }).description,
    description.replace("6 PM", "6:30 PM").replace("30 minutes", "20 minutes") + " Dress warmly.");
  for (const changed of [
    { ...event, source: "Other" },
    { ...event, description: event.description.replace("6 PM", "5 PM") },
    { ...event, description: event.description.replace("Saturday", "Sunday") },
  ]) assert.deepEqual(polishReviewedEventCopy(changed), changed);
});

test("Santa Paws copy keeps the photo hours, registration and minimum donation on refresh", () => {
  const description = "DECEMBER 12, 2026  Bring your pet to Park Valencia in Santana Row for a photo with Santa Claus on Saturday, December 12th from 10am to 2pm. All proceeds will benefit Humane Society Silicon Valley. Photos with your pet are a minimum donation of $10! Registration begins at 9:30am.";
  const expected = "Bring your pet for a photo with Santa Claus at Park Valencia in Santana Row on Saturday, December 12, 2026, from 10 AM to 2 PM. All proceeds will benefit Humane Society Silicon Valley. Photos with your pet require a donation of at least $10. Registration begins at 9:30 AM.";
  const event = {
    source: "Santana Row",
    description: polishDescription(description),
    date: "2026-12-12",
    time: "10:00 AM",
    endTime: "2:00 PM",
  };
  const reviewed = polishReviewedEventCopy(event);
  assert.deepEqual(reviewed, { ...event, description: expected });
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);

  const updated = {
    ...event,
    description: event.description.replace("10 AM to 2 PM", "11 AM to 2 PM").replace("$10!", "$12.50!"),
    time: "11:00 AM",
  };
  assert.deepEqual(polishReviewedEventCopy(updated), {
    ...updated,
    description: expected.replace("10 AM to 2 PM", "11 AM to 2 PM").replace("$10.", "$12.50."),
  });

  const differentSource = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(differentSource), differentSource);
});

test("new source facts and copy replace old wording without an event-ID restore", () => {
  const source = {
    id: "c969bb78abcf", source: "Linden Tree Books",
    description: "New workshop with Jane Li. Ages 12-15; 60 minutes; $95. Bring paper. Email New.Name@example.org.",
    url: "https://example.org/event?price=95", date: "2027-01-12", costNote: "$95",
  };
  assert.deepEqual(polishReviewedEventCopy(source), source);
  const phrase = { ...source, description: "Materials (paper, pens, etc) will be provided. Ages 12-15; 60 minutes; $95." };
  assert.equal(polishReviewedEventCopy(phrase).description,
    "Materials (paper, pens, etc.) will be provided. Ages 12-15; 60 minutes; $95.");
  const otherSource = { ...phrase, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherSource), otherSource);
});

test("a substantive replacement description mentioning a former title echo survives", () => {
  for (const description of [
    "The Music of ABBA returns with a new ensemble. Tickets $55.",
    "RSVP Lowrider Art Showcase opens at 10 AM.",
    "Charo Christmas returns with a new guest performer.",
  ]) {
    const event = { source: "Montalvo Arts Center", description };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("refreshed holiday and library listings retain reviewed copy", () => {
  const concert = {
    source: "Montalvo Arts Center",
    title: "Charo Have Yourself a Cuchi Little Christmas",
    description: "Charo Christmas",
    date: "2026-12-05",
    url: "https://my.montalvoarts.org/3111/3155",
  };
  const reviewedConcert = {
    ...concert,
    title: "Charo: Have Yourself a Cuchi Little Christmas",
    description: "Charo's holiday show features flamenco guitar, comedy, and dancing.",
  };
  assert.deepEqual(polishReviewedEventCopy(concert), reviewedConcert);
  assert.deepEqual(polishReviewedEventCopy(reviewedConcert), reviewedConcert);

  const dance = {
    source: "San Jose Public Library",
    description: "Get into the rhythm of fitness with our Bollywood Dance program! Join us for this exciting volunteer-led program and learn Bollywood Dance moves for fun and fitness! Walk-ins are welcome.",
  };
  assert.equal(polishReviewedEventCopy(dance).description,
    "This volunteer-led program teaches Bollywood dance moves for fun and fitness. Walk-ins are welcome.");
});

test("the diya title repair preserves new titles and other publishers", () => {
  for (const event of [
    { source: "City Newsletter", title: "Celebrate Diwali by Painting Diyas" },
    { source: "City Newsletter", title: "Celebrate Diwali by Painting Diya Designs" },
    { source: "Different publisher", title: "Celebrate Diwali by Painting Diya" },
  ]) {
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("a revised grammatical subject does not inherit a previous pronoun repair", () => {
  for (const [source, description] of [
    ["Gamble Garden", "One of Gamble Garden's most talented gardeners will lead the tour."],
    ["Santa Clara County Library", "Families learn the steps required to secure their future and avoid mistakes."],
    ["Santa Clara County Library", "You will gain the know-how to make your own at home!"],
  ]) {
    const event = { source, description };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("complete accommodation directions survive the truncated-suffix repair", () => {
  const description = "Library storytime. To request an accommodation under the Americans with Disabilities Act for library-sponsored events, please visit https://www.sjpl.org/accessibility.";
  const event = { source: "San Jose Public Library", description };
  assert.deepEqual(polishReviewedEventCopy(event), event);
  const otherPublisher = { source: "Different publisher", description: "Library storytime. To request an accommodation under the Americans with Disabilities Act for library-sponsored events, please visit" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("contact punctuation repairs preserve later source instructions and address changes", () => {
  for (const [source, description] of [
    ["Santa Clara County Library", "For assistance, email us at ask@lib.sccgov.org or call (408) 540-3945. Register 7 days ahead."],
    ["Santa Clara County Library", "For assistance, email us at ask@sccl.org. New accessibility directions follow here."],
    ["Santa Clara County Library", "For assistance, email us at new.contact@example.org"],
    ["Santa Clara County Library", "Si necesita ayuda, envíenos un correo electrónico a nueva@example.org."],
    ["San Jose Public Library", "For questions, send an email to ab.sjpl@sjlibrary.org or call (408) 808-3040."],
    ["Palo Alto City Library", "Questions? Email neurosphereyouth@gmail.com or register online."],
  ]) {
    const event = { source, description };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("theatre byline punctuation leaves revised dates and ticket instructions intact", () => {
  const event = {
    source: "Santa Clara University",
    description: "By Oscar Wilde Directed by Kimberly Mohne Hill November 20 - 22 (Fri-Sat 7 PM, Sun 1 PM). Tickets $30; ages 8+.",
  };
  const reviewed = {
    ...event,
    description: "By Oscar Wilde. Directed by Kimberly Mohne Hill. November 20 - 22 (Fri-Sat 7 PM, Sun 1 PM). Tickets $30; ages 8+.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
});

test("post-refresh library and jazz repairs stay within their supplying source", () => {
  for (const row of postRefreshFixture.cases) {
    const event = { source: "Different publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("Stanford seminar repairs preserve other publishers and substantive replacement copy", () => {
  for (const row of october31Fixture.cases) {
    const event = { source: "Different publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
  for (const description of [
    "Biology Seminar Series returns with a new speaker. Tickets $15; register by 11/5/26.",
    "Day of the Dead Celebrations | Intimate Conversation w/ Rubí Tsanda Huerta. Registration required; ages 12+.",
    "New energy seminar. The investors have changed their strategy since 2025.",
  ]) {
    const event = { source: "Stanford Events", description };
    assert.deepEqual(polishReviewedEventCopy(event), event);
  }
});

test("citizenship course punctuation follows changed dates without restoring an old schedule", () => {
  const event = {
    source: "San Jose Public Library",
    description: "Course information: Every Wednesday 6:00-7:00 PM 1/6/27-2/17/27 Each week we will cover a different portion of the application process and practice new skills No class 1/20/27",
    date: "2027-01-06", time: "6:00 PM", endTime: "7:00 PM", registration: "optional",
  };
  const reviewed = {
    ...event,
    description: "The series meets Wednesdays, 6:00 to 7:00 PM, from 1/6/27 through 2/17/27. Each week, we will cover a different portion of the application process and practice new skills. No class 1/20/27.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  assert.deepEqual(numbers(reviewed.description), numbers(event.description));
});

test("stamp club grammar follows changed schedules and stays within its supplying source", () => {
  const description = "Meetings are free to attend and held on the 2nd Thursday at 7:15 PM of the month in a new room. Ages 18+; registration required.";
  const event = { source: "San Jose Public Library", description, date: "2027-01-14", time: "7:15 PM", registration: "required" };
  const reviewed = { ...event, description: "Meetings are free to attend and held on the 2nd Thursday of the month at 7:15 PM in a new room. Ages 18+; registration required." };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  assert.deepEqual(numbers(reviewed.description), numbers(description));
  for (const row of stampClubFixture.cases) {
    const otherPublisher = { source: "Different publisher", [row.field]: row.refreshed };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("Qi Gong schedule copy stays readable after removing the old cancellation notice", () => {
  const event = {
    id: "sccl-65baeaeff664ce330023eafa",
    source: "Santa Clara County Library",
    title: "Qi Gong Meditation & Exercise Class",
    venue: "Milpitas Library",
    date: "2026-12-04",
    time: "1:00 PM",
    endTime: "3:00 PM",
    url: "https://sccl.bibliocommons.com/events/65baeaeff664ce330023eafa",
    blurb: "Join a Falun Dafa qi gong class at Milpitas Library to relieve stress and build energy.",
    description: "Join us for Falun Dafa classes provided by the Classical Arts Foundation. Relieve Stress and anxiety; Increase energy and vitality; Improve physical health. Friday afternoons, 1-3 PM In the Auditorium Please note that there is no class on the following dates in 2025: August 29, September 12, November 28, and December 5. For accessibility accommodations, see sccld.org/accessibility.",
  };
  const verified = applyVerifiedEventFacts(event);
  const reviewed = {
    ...verified,
    description: "Join us for Falun Dafa classes provided by the Classical Arts Foundation. Classes meet Friday afternoons from 1 to 3 PM in the auditorium. For accessibility accommodations, see sccld.org/accessibility.",
    blurb: "Practice Falun Dafa meditation and exercises in the Milpitas Library auditorium.",
  };
  assert.deepEqual(polishReviewedEventCopy(verified), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
});

test("Korean smartphone help copy keeps updated appointment lengths and source details", () => {
  const description = polishDescription(
    "Free 20-minute 1-on-1 sessions with a Technology Consultant who speaks English and Korean, covering help with iPhone, iPad, or Android photos, apps, and settings. Bring your charger.",
  );
  const event = { source: "City Newsletter", description, registration: "appointment-only" };
  const reviewed = {
    ...event,
    description: "Get free 20-minute one-on-one help with photos, apps, and settings on an iPhone, iPad, or Android device. The technology consultant speaks English and Korean. Bring your charger.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const otherPublisher = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("library copy repairs survive source normalization and preserve event fields", () => {
  const source = "San Jose Public Library";
  const samples = [
    {
      title: "TeenHQ MakerSpace Studio",
      description: "Pre-registration is now in-person, beginning at 3:45PM on the day of the event. The first five teens are guaranteed space.",
      reviewed: "In-person sign-up starts at 3:45 p.m. on the day of the event. The first five teens are guaranteed a spot.",
    },
    {
      title: "STEM November",
      description: "Join us STEM activities during the Thanksgiving School Break. All participants need to sign-in.",
      reviewed: "Join us for STEM activities during Thanksgiving break. All participants must sign in.",
    },
    {
      title: "Chinese Orchestra",
      description: 'Chinese Orchestra This is an open rehearsal featuring the Chinese erhu (the erhu is a traditional two-stringed bowed musical instrument often referred to as the "Chinese violin"). The public is invited to observe the preparation process for an upcoming performance and participate in a Q&A session. (50+) Harmony Chinese Chamber Orchestra Stanley Wong, Ming Tsai and Joyce Lin, (Overdrive). Overdirve:,',
      reviewed: "The open rehearsal features the erhu, a traditional Chinese two-stringed bowed instrument often called the Chinese violin. The public can watch the group prepare for an upcoming performance and take part in a Q&A. Stanley Wong, Ming Tsai, and Joyce Lin of the Harmony Chinese Chamber Orchestra lead the 50+ series.",
    },
  ];

  for (const {title, description, reviewed} of samples) {
    const event = { source, title, description: polishDescription(description), date: "2026-12-01", registration: "optional" };
    const expected = { ...event, description: reviewed };
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
    const otherPublisher = { ...event, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }

  assert.equal(polishReviewedEventCopy({ source, title: "Lego Club" }).title, "LEGO Club");
  assert.equal(
    polishReviewedEventCopy({ source, title: "One on One Tech Mentor / Mentor Tecnológico" }).title,
    "One-on-One Tech Mentor / Mentor Tecnológico",
  );
});

test("Reading Partners Spanish copy preserves revised eligibility, session lengths and application instructions", () => {
  const [{ source, refreshed, reviewed }] = readingPartnersSpanish.cases;
  const revise = text => text.replace("45 minutos", "50 minutos").replace("28 de mayo", "4 de junio");
  const event = { source, description: revise(refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(reviewed) });

  const updated = {
    source,
    description: refreshed.replace("1.º a 3.º", "2.º a 4.º").replace("2.º y 3.º", "3.º y 4.º")
      .replace("Solicite en línea — ¡Es gratis!", "Presente su solicitud en persona."),
  };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

test("Evergreen tech help keeps revised apps and drop-in instructions in Vietnamese", () => {
  const row = vietnameseLibrary.cases.find(r => r.refreshed.includes("Google Meet"));
  const start = row.refreshed.indexOf("Chúng tôi sẽ hướng dẫn tận tình");
  assert.ok(start > 0);
  const description = row.refreshed.slice(start).replace("Google Meet...", "Skype...")
    .replace("Chào đón quý vị tới gặp nhân viên thư viện nếu có câu hỏi đơn giản.", "Vui lòng đặt hẹn trước.");
  const event = { ...row.events[0], source: row.source, description };
  assert.deepEqual(polishReviewedEventCopy(event), withLibraryDirections(event));
});

test("Reading Partners Vietnamese copy keeps revised grades, session lengths and signup details", () => {
  const [{ source, refreshed, reviewed, events }] = vietnameseLibrary.cases;
  const revise = text => text.replace("45 phút", "50 phút").replace("28 tháng 5", "4 tháng 6")
    .replace("Đăng ký trực tuyến", "Đăng ký trực tiếp tại thư viện");
  const event = { ...events[0], source, description: revise(refreshed) };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(reviewed) });

  const updated = { ...event, description: refreshed.replace("lớp 1–3", "lớp 2–4")
    .replace("lớp 2 và lớp 3", "lớp 3 và lớp 4").replace("hai buổi", "ba buổi") };
  assert.deepEqual(polishReviewedEventCopy(updated), updated);
});

test("Reading Partners blurbs preserve application and grade guidance across library branches", () => {
  const branches = [
    ["Evergreen Library", "Get one-on-one reading help for grades 1-3 from a trained volunteer tutor at Evergreen Library in the afternoon."],
    ["Village Square Library", "Get matched with a volunteer tutor for one-on-one reading practice if your child is in grades 1-3."],
    ["Hillview Library", "Meet with a trained volunteer tutor for one-on-one reading practice if you're in grades 1-3 at Hillview Library."],
    ["Seven Trees Library", "Bring your 2nd or 3rd grader for free one-on-one reading tutoring with trained volunteer tutors from Reading Partners."],
  ];
  const gradeGuidance = "Free Reading Help for Students in Grades 1–3. Recommended for students in 2nd and 3rd grade.";
  for (const [venue, blurb] of branches) {
    const event = {
      source: "San Jose Public Library",
      title: "Reading Partners One-on-One Reading Tutoring",
      venue,
      registration: "required",
      description: `${gradeGuidance} Space is limited, and applications are reviewed to determine if the program is a good fit for your child.`,
      blurb,
    };
    const reviewed = polishReviewedEventCopy(event);
    assert.equal(reviewed.blurb, `Apply for free one-on-one reading help at ${venue}. The library offers the program for grades 1–3 and recommends it for grades 2 and 3.`);
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
    assert.equal(polishReviewedEventCopy({ ...event, registration: "closed" }).blurb, blurb);
    assert.equal(polishReviewedEventCopy({ ...event, description: gradeGuidance }).blurb, blurb);
  }
});

test("the STEM workshop preserves updated age limits and the organizer's current link", () => {
  const row = libraryAndCampusWorkshops.cases.find(r => r.field === "description" && r.refreshed.includes("balloon-powered cars"));
  const revise = text => text.replace("8-11", "10-13").replace("8–11", "10–13")
    .replace("https://stem-sense.wixsite.com/stem-sense", "https://example.org/workshop");
  const event = { source: row.source, description: revise(row.refreshed), registration: "full" };
  assert.deepEqual(polishReviewedEventCopy(event), { ...event, description: revise(latestReviewedCopy(row)) });
  const other = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(other), other);
});

test("library ticket details stay in sync when capacity or pickup time changes", () => {
  const row = libraryAndCampusWorkshops.cases.find(({ field }) => field === "attendanceNote");
  const revise = text => text.replace("15 participants", "24 participants").replace("one hour", "45 minutes") + " Bring a library card.";
  const updated = revise(row.refreshed);
  const event = { source: row.source, description: updated, attendanceNote: updated, registration: "required" };
  const expected = { ...event, description: revise(row.reviewed), attendanceNote: revise(row.reviewed) };
  assert.deepEqual(polishReviewedEventCopy(event), expected);
  assert.deepEqual(polishReviewedEventCopy(expected), expected);
  const moved = { ...event, attendanceNote: updated.replace("Front Desk", "Teen Room") };
  assert.equal(polishReviewedEventCopy(moved).attendanceNote, moved.attendanceNote);
  const other = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(other), other);
});

test("the Tinkercad preview reflects the library's later pickup instructions", () => {
  const event = {
    source: "San Jose Public Library",
    title: "Drop In for Tinkercad 3D Printing",
    venue: "Mt. Pleasant Library",
    description: "Learn the basics of design in Tinkercad and see your creation come to life with our 3D printer! "
      + "Participants will have the opportunity to create a project that will be printed out for pickup later. "
      + "Recommended for ages 8+. Parents must supervise children under 8. "
      + "Reminder: Laptops are available for only 8 participants. Participants are welcome to bring their own laptops.",
    blurb: "Design a project in Tinkercad and watch it print on the library's 3D printer.",
  };
  const reviewed = {
    ...event,
    description: "Learn the basics of 3D design in Tinkercad. The library will print your project for you to pick up later. "
      + "Recommended for ages 8+. Parents must supervise children under 8. "
      + "The library has laptops for only 8 participants. You can bring your own laptop.",
    blurb: "Design a project in Tinkercad and pick up your 3D print later.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const livePrinting = { ...event, description: "Participants can watch the 3D printer make their projects during the workshop." };
  assert.deepEqual(polishReviewedEventCopy(livePrinting), livePrinting);
  const otherPublisher = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("Palo Alto book discussion blurbs keep Anna Johnston's name in possessive form", () => {
  const event = {
    source: "Palo Alto City Library",
    title: "Pageturners: The Borrowed Life of Frederick Fife by Anna Johnston",
    blurb: "Join a library book group to discuss Anna Johnson's The Borrowed Life of Frederick Fife with other readers.",
  };
  const reviewed = { ...event, blurb: event.blurb.replace("Anna Johnson", "Anna Johnston") };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const otherBook = { ...event, blurb: "Read Anna Johnson's latest book." };
  assert.deepEqual(polishReviewedEventCopy(otherBook), otherBook);
});

test("the Woodland book club blurb mentions the waitlist only when the listing is full", () => {
  const event = {
    source: "Santa Clara County Library",
    title: "Woodland Adult Book Discussion",
    registration: "full",
    description: "This monthly book club discusses contemporary fiction and nonfiction. Note: We are full at this time, but you can email to be on a waiting list.",
    blurb: "Join the monthly book club discussion of a contemporary fiction or non-fiction title at Woodland Library.",
  };
  const reviewed = {
    ...event,
    blurb: "Woodland Library's monthly book club for contemporary fiction and nonfiction is full. Email the library to join the waitlist.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  const open = { ...event, registration: "required" };
  assert.deepEqual(polishReviewedEventCopy(open), open);
  const noWaitlist = { ...event, description: "This monthly book club is full." };
  assert.deepEqual(polishReviewedEventCopy(noWaitlist), noWaitlist);
});

test("the Music & Movement blurb names the activities for children and caregivers", () => {
  const event = {
    source: "San Jose Public Library",
    title: "Music & Movement",
    blurb: "Sing songs and rhymes, and enjoy fingerplays with the whole family at Music & Movement, an early literacy program for all ages.",
  };
  const reviewed = {
    ...event,
    blurb: "Enjoy songs, rhymes, fingerplays, and movement at an early literacy program for children of all ages and their caregivers.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
});

test("cached chess blurbs keep the organizer's independent-play requirement", () => {
  const chess = {
    source: "Santa Clara County Library",
    title: "Milpitas Children's Chess Club",
    venue: "Milpitas Library",
    description: "This program is not a class. Attendees are expected to know the rules of chess and must be able to play independently.",
    blurb: "Play chess and meet other young players in a relaxed drop-in setting for grades K-8.",
  };
  const chessReviewed = polishReviewedEventCopy(chess);
  assert.equal(chessReviewed.blurb, "Drop in for chess at Milpitas Library. Players in grades K–8 need to know the rules and be able to play on their own.");
  assert.deepEqual(polishReviewedEventCopy(chessReviewed), chessReviewed);
  const revisedLesson = { ...chess, description: "Library volunteers teach the rules to beginners." };
  assert.deepEqual(polishReviewedEventCopy(revisedLesson), revisedLesson);
});

test("reviewed library and market blurbs leave new wording and other publishers alone", () => {
  for (const row of libraryAndMarketFixture.cases) {
    const event = { ...row.events[0], source: row.source, blurb: row.refreshed };
    if (event.description) event.description = latestReviewedField("description", event.description, row.source);
    const revised = { ...event, blurb: event.blurb + " Check the new program details." };
    assert.deepEqual(polishReviewedEventCopy(revised), revised);
    const otherPublisher = { ...event, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);

    if (event.description) {
      const updated = {
        ...event,
        description: event.description
          .replace("Pre-registration is not required, and children may drop in to hear a story any time during the program.", "Children must register in advance.")
          .replace("Pre-registration is not required. Children can drop in for a story at any time during the program.", "Children must register in advance."),
      };
      assert.notEqual(updated.description, event.description);
      assert.deepEqual(polishReviewedEventCopy(updated), updated);
    }
  }
});

test("Hillview tech help preserves updated contacts, appointment terms and drop-in guidance", () => {
  const update = text => text.replaceAll("(408) 808-3033", "(408) 555-0112")
    .replaceAll(/[\w.]+@sjlibrary\.org/g, "help@example.org");
  for (const row of libraryAppointmentsAndCrafts.cases.filter(r => r.field === "description" && r.events[0].venue === "Hillview Library")) {
    const event = { ...row.events[0], source: row.source, description: update(row.refreshed) };
    const reviewed = polishReviewedEventCopy(event);
    assert.deepEqual(reviewed, { ...event, description: update(latestReviewedCopy(row)) });
    assert.equal(walkUpSupportedByEventText(reviewed), walkUpSupportedByEventText(event));
    const changed = { ...event, description: event.description.replace("Appointments are recommended.", "Appointments are required.")
      .replace("Se recomienda hacer una cita.", "Se requiere cita.") };
    assert.deepEqual(polishReviewedEventCopy(changed), withLibraryDirections(changed));
    const other = { ...event, source: "Another publisher" };
    assert.deepEqual(polishReviewedEventCopy(other), other);
  }
});

test("the stitch-in names the library only when the venue and conference room agree", () => {
  const row = libraryAppointmentsAndCrafts.cases.find(r => r.events[0].venue === "Milpitas Library");
  const event = { ...row.events[0], source: row.source, description: row.refreshed };
  const conflicting = event.description.replace("Stop by the conference room.", "Stop by the conference room from 10 AM to 2 PM.");
  const verified = applyVerifiedEventFacts({ ...event, description: conflicting });
  assert.deepEqual(polishReviewedEventCopy(verified), { ...event, description: row.reviewed });
  for (const changed of [
    { ...event, venue: "Community Center" },
    { ...event, description: event.description.replace("conference room", "auditorium") },
    { ...event, source: "Another publisher" },
  ]) assert.deepEqual(polishReviewedEventCopy(changed), changed);
});

test("Reading with Pets keeps updated phone numbers, signup windows and reservation requirements", () => {
  const { source, refreshed, reviewed } = stadiumReadingAndMusic.cases.find(row => row.field === "description");
  const update = text => text.replace("408-615-2916", "408-555-0112").replace("1 month", "2 weeks");
  const event = { source, description: update(refreshed) };
  const result = polishReviewedEventCopy(event);
  assert.equal(result.description, update(reviewed));
  assert.equal(registrationFromInstructions(result.description), "required");
  assert.equal(walkUpSupportedByEventText(result), false);
  const other = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(other), other);
});

test("Reading with Pets blurbs say who reads and keep the verified reservation instructions", () => {
  const event = applyVerifiedEventFacts({
    source: "City Newsletter",
    title: "Reading with Pets at Central Park Library",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/115099/",
    date: "2026-12-01",
    city: "santa-clara",
    venue: "Central Park Library - Redwood Room",
    description: polishDescription("Kids in grades K-5 can practice reading aloud to a quiet therapy pet. Space is limited; reserve a time slot by calling 408-615-2916 during open hours or sign up in person at the Central Park Library children's desk, with sign-ups available 1 month before the event."),
  });
  const reviewed = {
    ...event,
    blurb: "Kids in kindergarten through fifth grade can read aloud to a quiet therapy pet. Reserve a time slot in advance.",
  };
  assert.equal(event.registration, "required");
  assert.equal(event.attendanceNote, "Confirm the room when you reserve your time slot.");
  const oldBlurb = "Read aloud to a quiet therapy pet if you have a kindergarten through fifth grader, with reserved time slots";
  for (const blurb of [
    `${oldBlurb}.`,
    `${oldBlurb} in the Redwood Room.`,
    "Read aloud to a quiet therapy pet in a reserved time slot, for kids in grades K-5.",
  ]) {
    assert.deepEqual(polishReviewedEventCopy({ ...event, blurb }), reviewed);
  }
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
  for (const revised of [
    { ...event, blurb: `${oldBlurb} in the Edinger Room.` },
    { ...event, blurb: `${oldBlurb}.`, description: event.description.replace("K-5", "1-3") },
    { ...event, blurb: `${oldBlurb} in the Redwood Room.`, venue: "Central Park Library - Redwood Room" },
    { ...event, blurb: `${oldBlurb}.`, source: "Different publisher" },
  ]) {
    assert.deepEqual(polishReviewedEventCopy(revised), revised);
  }
});

test("Berryessa Pokémon copy distinguishes the cards provided from library membership cards", () => {
  const event = applyVerifiedEventFacts({
    id: "sjpl-6affa6610ad4ed003a04847f",
    title: "Pokémon TCG (Trading Card Game)",
    source: "San Jose Public Library",
    date: "2026-12-02",
    description: "Practice playing the most popular trading card game, Pokémon TCG. We will have tutorial decks that teach you how to play and cards that you can use to construct and play a deck.",
    blurb: "Play Pokémon TCG with tutorial decks that teach the rules, and build a deck from library cards.",
  });
  const reviewed = {
    ...event,
    description: "Practice playing the Pokémon Trading Card Game. Use a tutorial deck to learn the rules. You can also build your own deck with the cards provided and try it out.",
    blurb: "Learn the Pokémon Trading Card Game with a tutorial deck or build your own with the cards provided.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);

  const otherPublisher = { ...event, source: "Different publisher" };
  assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
});

test("cached invitations follow the current booking status at Pearl Avenue and Rinconada", () => {
  const writing = {
    source: "San Jose Public Library", url: "https://sjpl.bibliocommons.com/events/69caccbe66c3387a9d054713",
    blurb: "Bring a young writer ages 7-11 (grades 2-5) to a creative writing workshop series at the branch library.",
  };
  const reading = {
    source: "Palo Alto City Library", url: "https://paloalto.bibliocommons.com/events/69d5921cad384e40edb98a35",
    blurb: "Join a reading and discussion group about big ideas, including why many people tie success to constant hustle and going it alone.",
  };
  for (const event of [writing, reading]) {
    const full = polishReviewedEventCopy({ ...event, registration: "full" });
    assert.match(full.blurb, /is full/);
    assert.equal(full.blurb.includes("waitlist"), event === reading);
    assert.deepEqual(polishReviewedEventCopy(full), full);
    const open = polishReviewedEventCopy({ ...event, registration: "required" });
    assert.doesNotMatch(open.blurb, /is full|waitlist/);
    assert.match(open.blurb, /join/i);
    assert.equal(polishReviewedEventCopy({ ...event, url: "https://example.org/", registration: "full" }).blurb, open.blurb);
  }
});

test("reviewed calendar descriptions survive refresh", () => {
  const samples = [
    {
      source: "Stanford Events",
      title: "Earth System Science Seminar: Dr. Erick Lundgren, \"Navigating the complexities of a reshuffling biosphere\"",
      description: "Please join us for a special seminar presented by Erick Lundgren, Ph. D. The seminar will help build the research community in Earth System Science in the Stanford Doerr School of Sustainability.",
      reviewed: "Erick Lundgren, Ph.D., presents a special seminar to help build the Earth System Science research community at the Stanford Doerr School of Sustainability.",
    },
    {
      source: "SJSU Events",
      title: "Blockchain Tax Conference 2027",
      description: "The 4th Annual SJSU Blockchain Tax Conference will take place on Friday, January 29, 2027 at the Delta Hotel in Santa Clara.",
      reviewed: "The 4th Annual SJSU Blockchain Tax Conference will take place on Friday, January 29, 2027, at the Delta Hotel in Santa Clara.",
    },
    {
      source: "Ticketmaster",
      title: "Earlybirds Club",
      description: "Ladies, leave your man at home! Earlybirds Club is a dance party designed for women and gender-expansive folks that starts at 6 PM and ends at 10 PM because we have shit to do in the morning!",
      reviewed: "Earlybirds Club is a dance party for women and gender-expansive people. It runs from 6 PM to 10 PM, leaving time for an early start the next day.",
    },
    {
      source: "San Jose Public Library",
      title: "One-on-One Computer Help with our Tech Mentor",
      reviewedTitle: "One-on-One Computer Help with Our Tech Mentor",
      description: "Stop by the West Valley Branch Library for one-on-one computer help with our experienced, friendly Tech Mentor! Our Tech Mentor volunteer can help you with basic computer issues like: Learning the basics of Microsoft Word and Excel; Setting up an email account; Using social networking services like Facebook; Submitting an online job application: Downloading an e-book from the library's web site; And much more! No appointment necessary. Patrons will be helped on a first-come, first-served basis. Appointment times may be limited depending on patron demand.",
      reviewed: "A volunteer tech mentor at West Valley Branch Library offers one-on-one computer help. Learn the basics of Microsoft Word and Excel, set up an email account, or use social networks like Facebook. You can also get help submitting an online job application or downloading an e-book from the library's website, among other tasks. No appointment is needed. Help is available on a first-come, first-served basis. Appointment times may be limited when demand is high.",
    },
    {
      source: "Palo Alto City Library",
      title: "Nowruz New Year Celebration",
      description: "Celebrate the arrival of spring and new beginnings this Nowruz! Join Palo Alto City Library for a fun-filled Nowruz celebration at the Mitchell Park Community Center. More information to come!",
      reviewed: "Welcome spring and new beginnings with Palo Alto City Library's Nowruz celebration at Mitchell Park Community Center. More details to come.",
    },
    {
      source: "Palo Alto City Library",
      title: "Chair Yoga with Patricia Becker",
      description: "Join established local yoga teacher Patricia Becker as she takes us through exercises to loosen joints, improve flexibility, improve cognition, and increase strength in Rinconada Library's Embarcadero Room. Registration isn't needed but means you will receive an email reminder. Here are the dates for 2027: January 2; March 6; May 1; July 3; September 4; November 6.",
      reviewed: "Join local yoga teacher Patricia Becker in Rinconada Library's Embarcadero Room for exercises to loosen joints, improve flexibility and cognition, and build strength. Registration is optional. If you register, you'll receive an email reminder. The 2027 sessions are on January 2, March 6, May 1, July 3, September 4, and November 6.",
    },
    {
      source: "Santa Clara County Library",
      title: "To Be Read Book Club for Grades 6–8",
      description: "We are reading The Westing Game by Ellen Raskin for our meeting on Tuesday, January 26th, from 4 to 5 p.m. in the Orchard Room at Los Altos Library. If you plan to attend, sign up online.",
      reviewed: 'We are reading "The Westing Game" by Ellen Raskin for our meeting on Tuesday, January 26, from 4 to 5 p.m. in the Orchard Room at Los Altos Library. If you plan to attend, sign up online.',
    },
    {
      source: "City Newsletter",
      title: "Quakes Game 2 Watch Party",
      description: "The Quakes lead the best-of-3 series 1-0 and can clinch with a win. The match kicks off at 11:30 a.m. PT in Houston.",
      reviewed: "The Quakes lead the best-of-three series 1-0 and can clinch it with a win. The match in Houston kicks off at 11:30 a.m. Pacific time.",
    },
  ];
  for (const { source, title, reviewedTitle = title, description, reviewed } of samples) {
    const event = { source, title, description: polishDescription(description), time: "11:30 AM" };
    const expected = { ...event, title: reviewedTitle, description: reviewed };
    assert.deepEqual(polishReviewedEventCopy(event), expected);
    assert.deepEqual(polishReviewedEventCopy(expected), expected);
    const otherPublisher = { ...event, source: "Different publisher" };
    assert.deepEqual(polishReviewedEventCopy(otherPublisher), otherPublisher);
  }
});

test("the Swift class copy keeps the signup and walk-in rules when the source repeats registration", () => {
  const event = {
    source: "San Jose Public Library",
    title: "Coding with Swift Playground",
    description: "Get started with Swift, the language used to create apps and programs for iOS and macOS. " +
      "The program is self-paced and will introduce the language and get participants started with the Swift Playgrounds app. " +
      "iPads will be provided however, they are limited, so registration will be required. Registration is required. " +
      "If slots are available at the start of the program we will accept walk-ins. " +
      "Who Can Join Perfect for 5-10-year-olds who can read and follow written instructions. The class introduces participants to the basics of programming.",
  };
  const expected = {
    ...event,
    description: "Get started with Swift, the language used to create apps and programs for iOS and macOS. " +
      "The self-paced class introduces basic programming in the Swift Playgrounds app. " +
      "The library provides a limited number of iPads, so registration is required. " +
      "Walk-ins are welcome if there are openings when the program starts. " +
      "The class is designed for children ages 5–10 who can read and follow written instructions.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), expected);
  assert.deepEqual(polishReviewedEventCopy(expected), expected);
});

test("the Santana Row festival copy combines matching dates and preserves disagreements", () => {
  const event = {
    source: "Santana Row",
    title: "Lunar New Year Celebration",
    description: "February 7, 2027 Celebrate the Year of the fire goat at Santana Row's Lunar New Year Festival, hosted by NBC Bay Area! " +
      "Join us on Sunday, February 7, from 12 PM to 5 PM in Santana Row Park.",
  };
  const expected = {
    ...event,
    description: "Celebrate the Year of the Fire Goat at Santana Row's Lunar New Year Festival, hosted by NBC Bay Area. " +
      "The festival takes place on Sunday, February 7, 2027, from 12 PM to 5 PM in Santana Row Park.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), expected);
  const disagreement = { ...event, description: event.description.replace("Sunday, February 7", "Sunday, February 8") };
  assert.equal(polishReviewedEventCopy(disagreement).description, disagreement.description.replace("fire goat", "Fire Goat"));
});

test("Ticketmaster's Spanish language notes retain Spanish capitalization on refresh", () => {
  const samples = [
    ["Los Resolvedores (en Español)", "Los Resolvedores (en español)"],
    ["Hermanos de Leche (En Español)", "Hermanos de Leche (en español)"],
    ["Rogelio Ramos (EN ESPAÑOL)", "Rogelio Ramos (en español)"],
  ];
  for (const [suppliedTitle, title] of samples) {
    const event = { source: "Ticketmaster", title: cleanTitle(suppliedTitle), date: "2027-02-01" };
    const reviewed = { ...event, title };
    assert.deepEqual(polishReviewedEventCopy(event), reviewed);
    assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
    assert.equal(eventSlugBase(reviewed), eventSlugBase(event));
  }
});

test("December 20 review preserves calendar details through another refresh", () => {
  const rows = JSON.parse(readFileSync(
    new URL("./fixtures/reviewed-event-copy-2026-12-20-calendar-descriptions.json", import.meta.url),
  ));
  for (const { event, reviewed } of rows) {
    const refreshed = { ...event, title: cleanTitle(event.title), description: polishDescription(event.description) };
    const expected = {
      ...event,
      ...reviewed,
      description: latestReviewedField("description", reviewed.description ?? event.description, event.source),
    };
    assert.deepEqual(polishReviewedEventCopy(event), expected, event.title);
    assert.deepEqual(polishReviewedEventCopy(refreshed), expected, event.title);
    assert.deepEqual(polishReviewedEventCopy(expected), expected, event.title);
  }
});

test("late December 20 refresh retains reviewed descriptions and title casing", () => {
  const rows = JSON.parse(readFileSync(
    new URL("./fixtures/reviewed-event-copy-2026-12-20-late-source-refresh.json", import.meta.url),
  ));
  for (const { event, reviewed } of rows) {
    const refreshed = { ...event, title: cleanTitle(event.title), description: polishDescription(event.description) };
    const expected = { ...event, ...reviewed };
    assert.deepEqual(polishReviewedEventCopy(event), expected, event.id);
    assert.deepEqual(polishReviewedEventCopy(refreshed), expected, event.id);
    assert.deepEqual(polishReviewedEventCopy(expected), expected, event.id);
  }
});

test("Saratoga's native plant talk keeps signup and access details after copy edits", () => {
  const lead = "California's biodiversity is unparalleled and its botanical treasures are worth exploring the year round.";
  const program = "Prepare to be impressed and inspired. There will be a discussion on differences between flora in the " +
    "Santa Clara Valley and Contra Costa County, the presenter's home turf. The presentation will also offer " +
    "guidance for photography, including equipment, settings, closeups, lighting, and editing.";
  const details = "Registration is not required to attend, but if you would like a reminder to be sent to you a day or two before the event, please register.";
  const access = "To request accommodations such as ASL interpretation, submit the form at sccld.org/accessibility at least 7 days before the event.";
  const event = {
    source: "Santa Clara County Library",
    title: "Stalking the Seasons: Exploring the Beauty of Bay Area Native Plant Habitats",
    registration: "required",
    description: lead + " " + program + " " + details + " About the Speaker Ger Erickson is a hiker, photographer, and journalist based in Contra Costa County." +
      " Ger Erickson at Sandstone Monoliths, Round Valley Regional Preserve. " + access,
  };
  const reviewed = {
    ...event,
    description: "California's biodiversity is unparalleled, and its botanical treasures are worth exploring year-round. " +
      "The program will compare the flora of the Santa Clara Valley and Contra Costa County, where Erickson is based. " +
      "It will also cover photography equipment, settings, close-ups, lighting, and editing. " + details + " Ger Erickson is a hiker, photographer, and journalist based in Contra Costa County. " + access,
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy({ ...event, description: polishDescription(event.description) }), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
});

test("clarify the climate roundtable copy while keeping the RSVP", () => {
  const event = {
    source: "City Newsletter",
    title: "Climate Roundtable: Against the Current, Ahead of the Curve",
    description: "Community members, environmental advocates and local leaders discuss climate action, including data centers, electrification and local solutions. Attendees are invited to RSVP.",
    blurb: "Join advocates and local leaders for a climate discussion covering data centers, electrification and local solutions.",
  };
  const reviewed = {
    ...event,
    description: "Community members, environmental advocates, and local leaders discuss climate action, including data centers, electrification, and local solutions. Attendees are invited to RSVP.",
    blurb: "Join advocates and local leaders to discuss data centers, electrification, and local climate solutions.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy(reviewed), reviewed);
});

test("retained computer workshop copy keeps the waitlist and CompTIA spelling", () => {
  const event = {
    source: "San Jose Public Library",
    title: "Group Computer Assembly Workshop",
    description: "If you're on the waitlist, arrive at the start time to take any spots left by people who don't show up. " +
      "The instructor holds active Comp TIA A+ and Cisco Certified Network Associate certifications.",
  };
  const reviewed = {
    ...event,
    description: "If you're on the waitlist, arrive at the start time. You may get a spot if someone doesn't show up. " +
      "The instructor holds active CompTIA A+ and Cisco Certified Network Associate certifications.",
  };
  assert.deepEqual(polishReviewedEventCopy(event), reviewed);
  assert.deepEqual(polishReviewedEventCopy({ ...reviewed, description: polishDescription(reviewed.description) }), reviewed);
});
