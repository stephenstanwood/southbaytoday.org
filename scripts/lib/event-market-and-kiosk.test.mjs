import { test } from "node:test";
import assert from "node:assert/strict";
import {
  inferCategory,
  isAdminNonEvent,
  isOffRegionUniversityEvent,
} from "../generate-events.mjs";
import { inferCategory as inferPlaywrightCategory } from "../playwright-scrapers.mjs";

test("a State of the City address stays civic despite a theater venue and performances", () => {
  assert.equal(inferCategory("2026 State of the City Address", "Community awards and live performances", "", "Mission City Center for Performing Arts"), "community");
});

test("staged readings and theater productions are arts even when the plot mentions children", () => {
  assert.equal(inferCategory("All Greg's Kids Come Home - Staged Reading", "A family's homecoming.", "", "The Studio"), "arts");
  assert.equal(inferCategory("SJSU Theatre presents Sanctuary City", "Two teenagers brought to America as children.", "", "Hal Todd Studio Theatre"), "arts");
  assert.equal(inferCategory("Children's Musical Theater presents Alice in Wonderland Jr.", "A musical for children.", "", "Montgomery Theater"), "family");
});

test("explicit adult-only library audiences outrank children mentioned in the description", () => {
  assert.equal(inferCategory("Mystery Book Club: All the Sinners Bleed", "Adults discuss a novel about missing children.", "", "Cupertino Library", ["Adults", "Older Adults"]), "arts");
  assert.equal(inferCategory("Bring Your Product Ideas to Life Using AI", "Learn to build an app. The presenter created a kids activities app.", "", "Mitchell Park Library", ["Adults"]), "education");
  assert.equal(inferCategory("Family Storytime", "Read books with children.", "", "Cupertino Library", ["Adults", "Kids"]), "family");
  assert.equal(inferCategory("Family Storytime", "Read books with children.", "", "Cupertino Library"), "family");
});

test("the library's Noon Year's Eve party belongs in Family", () => {
  assert.equal(inferCategory(
    "Noon Year's Eve Party",
    "Make picture frames, color, and dance, then count down to noon.",
    "",
    "Educational Park Library",
    ["Kids, ages 5-10", "Young Children, ages 0-5"],
  ), "family");
});

test("Spanish-language titles for English classes are education", () => {
  assert.equal(inferCategory(
    "Clases de inglés para hispanos - Nivel 1",
    "Esta clase es solo para personas cuyo primer idioma es el español.",
    "",
    "Educational Park Library",
  ), "education");
});

// Both fixtures below are real strings that reached upcoming-events.json on
// 2026-08-29 and were surfaced on southbaytoday.org city briefings.

test("possessive farmers' markets are markets, not concerts", () => {
  // The rule matched /farmers?\s+market/, which requires whitespace right after
  // "farmer(s)" — so every possessive spelling slipped through. This one landed
  // in `music` off its live-music blurb and ran as a Palo Alto music highlight.
  assert.equal(inferCategory("Downtown Palo Alto Farmers' Market", "", "", "Gilman Street between Hamilton and Forest"), "market");
  // Santana Row's bare possessive title had fallen through to `community`.
  assert.equal(inferCategory("Farmers' Market", "", "", "Santana Row"), "market");
  // Curly apostrophes arrive from feeds that smart-quote their titles.
  assert.equal(inferCategory("Downtown Palo Alto Farmers’ Market", "", "", ""), "market");
});

test("unpossessed farmers markets keep working", () => {
  // These always matched; they are here so a future regex edit cannot quietly
  // trade one spelling for the other.
  assert.equal(inferCategory("Campbell Farmers Market", "", "", "Downtown Campbell"), "market");
  assert.equal(inferCategory("Saratoga Farmers Market", "", "", "West Valley College"), "market");
});

test("Gamble Garden's Holiday Marketplace is a market", () => {
  assert.equal(inferCategory(
    "Holiday Marketplace",
    "A festival marketplace with 30+ vendors in the Gamble House and garden under a canopy of twinkling lights.",
    "",
    "Gamble Garden",
  ), "market");
});

test("civic events hosted at a market stay community", () => {
  // The possessive fix moved this title into range of the farmers-market rule,
  // which runs ahead of the government/civic rule that had been claiming it.
  // A mayor meet-and-greet is civic programming, not a market listing.
  assert.equal(inferCategory("Meet the Mayor at the Farmers' Market", "", "", "Saratoga Farmers' Market"), "community");
});

test("'farmer' without 'market' is not a market", () => {
  assert.notEqual(inferCategory("Farmer Mike Pumpkin Carving", "", "", "Santana Row"), "market");
});

test("front-desk kiosk rows are not events", () => {
  // SJSU's Localist feed publishes visitor sign-in systems as recurring all-day
  // events. These were 8 of the feed's 30 entries, and the city-briefing picker
  // chose "Event Center Check in" as a San José highlight over Chicano Soul Fest.
  assert.equal(
    isAdminNonEvent("Mosaic & USRC Check in Kiosk", "Front desk check in system for visitors at Mosaic & USRC"),
    true,
  );
  assert.equal(
    isAdminNonEvent("Event Center Check in", "Let us know what your up to during your visit"),
    true,
  );
  assert.equal(
    isAdminNonEvent("Aug 31, 2026: Event Center Check in", "Let us know what your up to during your visit"),
    true,
  );
});

test("real events that mention check-in survive", () => {
  // The bare "<place> Check in" arm is ambiguous on its own — attendees really
  // do check in at races and with advisors — so it requires front-desk framing
  // in the blurb before dropping anything.
  assert.equal(isAdminNonEvent("5K Race Packet Check In", "Pick up your bib the morning of the run."), false);
  assert.equal(isAdminNonEvent("Check in with your Advisor", "Drop by to discuss fall classes."), false);
  assert.equal(isAdminNonEvent("Welcome Back Social Mixer", "Meet fellow students."), false);
});

test("regional university alumni events stay in their own region", () => {
  assert.equal(
    isOffRegionUniversityEvent(
      "D.C. Broncos Night at the Nationals + Summer Send-Off Reception",
      "Pregame reception before heading to Nationals Park",
      "Royal Sands Social Club",
    ),
    true,
  );
});

test("parades and guidance are not arts substring matches", () => {
  assert.equal(
    inferCategory("Silicon Valley Pride Parade", "Dance, walk, roll, or cheer along the route.", "", "Downtown San Jose"),
    "community",
  );
  assert.equal(
    inferCategory("Citizenship Day: Naturalization Application Guidance", "Free application help and legal guidance.", "", "Central Park Library"),
    "community",
  );
  assert.equal(
    inferCategory("Leadership Fair", "Free treats, fun games, and leadership opportunities.", "", "SJSU"),
    "community",
  );
});

test("title-first category rules beat incidental venue and description words", () => {
  const cases = [
    ["Public Input Town Hall on Law Enforcement Services", "", "", "Saratoga Civic Theater", "community"],
    ["College Tour: Chico State", "Breakfast and lunch are included.", "", "The View Teen Center", "education"],
    ["Stanford Medicine Orthopaedic Academy: Pediatric and Adult ACL Update", "Surgical reconstruction and graft options.", "", "Stanford University", "education"],
    ["Sharks x PWHL San Jose", "", "", "SAP Center", "sports"],
    ["Movie Day: Toy Story 5", "", "", "The View Teen Center", "arts"],
    ["Amplify: Back to Bach", "", "", "Mountain View Public Library", "music"],
  ];

  for (const [title, desc, type, venue, expected] of cases) {
    assert.equal(inferCategory(title, desc, type, venue), expected, title);
    assert.equal(inferPlaywrightCategory(title), expected, `${title} (playwright)`);
  }
});

test("test screenings remain arts when the documentary program opens with live music", () => {
  const title = "Test Screening: The 100th – Seeds of Aloha";
  const description = "Free test screening of a feature documentary, starting with live music by Harold Payne and followed by a director Q&A.";
  assert.equal(inferCategory(title, description, "", "San Jose Buddhist Church"), "arts");
  assert.equal(inferPlaywrightCategory(title), "arts");
  assert.equal(inferCategory("Blood Pressure Screening", "Free health checks.", "", "Senior Center"), "community");
  assert.equal(inferCategory("Live Music with Harold Payne", "Songs from a documentary.", "", "San Jose Buddhist Church"), "music");
});

// A facility-hours notice announces that a building's schedule changed; nothing
// happens at the listed time. Stanford's Localist feed published "Labor Day
// Facility Hours" (9 AM, venue "Stanford University") on 2026-09-07 and the
// city-briefing generator promoted it into Palo Alto's weekly highlights.
test("holiday facility-hours notices are not events", () => {
  assert.equal(isAdminNonEvent("Labor Day Facility Hours", "Several Stanford Recreation & Wellness facilities will have modified hours."), true);
  assert.equal(isAdminNonEvent("Holiday Hours", ""), true);
  assert.equal(isAdminNonEvent("Hours of Operation Update", ""), true);
});

test("early library closures are hours notices, while performances remain events", () => {
  assert.equal(isAdminNonEvent("Early Closure: Christmas Eve", "All libraries will be closing early at 5 p.m."), true);
  assert.equal(isAdminNonEvent("Library Closing Early", ""), true);
  assert.equal(isAdminNonEvent("All Branches Close Early", ""), true);
  assert.equal(isAdminNonEvent("Campbell Library Closes at 5pm for Christmas", ""), true);
  assert.equal(isAdminNonEvent("Los Altos Library Closes at 5pm for Christmas Eve", ""), true);
  assert.equal(isAdminNonEvent("All Libraries Close at 5:00 p.m. for Christmas Eve", ""), true);
  assert.equal(isAdminNonEvent("Campbell Library Closes at 5 p.m. on Christmas Eve", ""), true);
  assert.equal(isAdminNonEvent("The Who's Tommy Closed Caption Performance", ""), false);
  assert.equal(isAdminNonEvent("Closing Reception: Early Works", ""), false);
});

test("the email-only library printing service has no timed session", () => {
  assert.equal(isAdminNonEvent("3D Printing Service Over Email"), true);
  assert.equal(isAdminNonEvent("3D Printing One-on-One Appointment"), false);
});

test("real events whose titles contain 'hours' survive", () => {
  // The qualifier list is closed for exactly this reason — both of these ran as
  // genuine listings alongside the Stanford notice.
  assert.equal(isAdminNonEvent("Open Lab Hours at AI Center for Civic and Social Good", ""), false);
  assert.equal(isAdminNonEvent("Forge Volunteer Workday Hours", ""), false);
});
