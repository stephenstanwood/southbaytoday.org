import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { biblioEventOccurrence, correctSccLibraryAccessibilityContact, libraryEventCategory, libraryEventDetails } from "./library-event-details.mjs";

const ongoingFixture = JSON.parse(readFileSync(new URL("./fixtures/biblio-ongoing-halloween-2026.json", import.meta.url)));
const midnightWindowFixture = JSON.parse(readFileSync(new URL("./fixtures/sccl-teen-burton-2026-10-23.json", import.meta.url)));

test("Berryessa's yoga arrival limit survives intake and publishing", async () => {
  const { registrationAtPublication } = await import("../generate-events.mjs");
  const { polishReviewedEventCopy } = await import("../../src/lib/south-bay/eventCopyEdits.mjs");
  const waiver = "All attendees must sign an Exercise Program Waiver and Release of Liability form.";
  const description = "<p>First 20 participants to arrive will be admitted. No registration available nor required.</p>";
  const details = libraryEventDetails({ description });
  assert.equal(details.attendanceNote, "The first 20 participants to arrive will be admitted.");
  const row = {
    id: "sjpl-6b242b85a2cc91003a5722e9", title: "Gentle Yoga for Adults",
    source: "San Jose Public Library", venue: "Berryessa Library", date: "2027-01-03",
    ...details, description: details.description + " " + waiver,
  };
  const now = Date.parse("2026-12-26T12:07:00Z");
  const publish = event => registrationAtPublication(polishReviewedEventCopy(event), now);
  const published = publish(row);
  assert.equal(published.attendanceNote, "The first 20 participants to arrive will be admitted. " + waiver);
  assert.deepEqual(publish(published), published);

  const supplies = "Bring your own mat. For added comfort and support, you can bring 2 yoga blocks and a small or medium blanket or pillow.";
  const arrivalLimit = "The first 20 participants to arrive will be admitted.";
  const expected = "Free. No registration is required or available. " + supplies + " " + arrivalLimit + " " + waiver;
  for (const terms of [
    arrivalLimit + " No registration is available or required.",
    "No registration is available or required. " + arrivalLimit,
  ]) {
    const refreshed = publish({
      ...row, description: "Free. No registration required. " + supplies + " " + terms + " " + waiver,
    });
    assert.equal(refreshed.description, expected);
    assert.equal(refreshed.attendanceNote, published.attendanceNote);
  }
  const regrouped = registrationAtPublication({
    ...row,
    description: "Free. No registration required. " + supplies + " " + arrivalLimit
      + " No registration is available or required. " + waiver,
    attendanceNote: published.attendanceNote,
  }, now);
  assert.equal(regrouped.description, expected);
  assert.equal(regrouped.attendanceNote, published.attendanceNote);

  const revisedDetails = libraryEventDetails({ description: description.replace("First 20", "First 15") });
  const revised = publish({ ...row, ...revisedDetails });
  assert.equal(revised.attendanceNote, "The first 15 participants to arrive will be admitted.");
});

test("Mt. Pleasant's first ten arrivals conflict with the reservation instruction only on the reviewed cooking session", async () => {
  const { registrationFromBiblioCommons, registrationLabel, requiresAttendanceConfirmation, walkUpSupportedByEventText } =
    await import("../../src/lib/south-bay/eventFilters.mjs");
  const { registrationAtPublication } = await import("../generate-events.mjs");
  const { polishReviewedEventCopy } = await import("../../src/lib/south-bay/eventCopyEdits.mjs");
  const fixture = new URL("./fixtures/reviewed-event-copy-2026-12-17-afternoon-programs.json", import.meta.url);
  const { event, reviewed, published } = JSON.parse(readFileSync(fixture)).find(row => row.event.title === "Family Cooking: Cinnamon Twist");
  const registrationInfo = { provider: null, cap: 12, maxSeats: 3,
    instructions: "<p>Call or visit the library and ask the staff to reserve a spot.</p>" };
  const definition = { title: event.title, start: "2026-12-22T11:00", registrationInfo,
    description: "<p>" + event.attendanceNote + "</p><p>The goals of each session include:</p><ol>" +
      "<li>Learn basic cooking skills and processes</li><li>Food information literacy</li><li>Enjoy cooking food with the community</li></ol>" };
  const raw = { id: "6ae63884de300e00451e4315", definition };
  const details = libraryEventDetails(raw);
  assert.equal(registrationFromBiblioCommons(raw), "required");
  assert.equal(details.attendanceNote, event.attendanceNote);
  assert.equal(details.registration, null);
  assert.equal(details.attendanceStatus, "needs-confirmation");
  const merged = { ...event, registration: registrationFromBiblioCommons(raw), ...details };
  assert.equal(walkUpSupportedByEventText(merged), false);
  const publish = row => registrationAtPublication(row, Date.parse("2026-12-18T04:51:25Z"));
  const result = publish(polishReviewedEventCopy(merged));
  assert.deepEqual(result, { ...event, ...reviewed, ...published });
  assert.equal(registrationLabel(result), "");
  assert.equal(requiresAttendanceConfirmation(result), true);
  assert.equal(walkUpSupportedByEventText(result), false);
  assert.equal(publish(merged).attendanceNote, result.attendanceNote);
  assert.deepEqual(publish(polishReviewedEventCopy(result)), result);
  for (const change of [
    { id: "other" }, { isFull: true }, { registrationClosed: true }, { registrationUrl: "https://example.org/book" },
    { definition: { ...definition, registrationInfo: { ...registrationInfo, provider: "BIBLIO_EVENTS" } } },
    { definition: { ...definition, registrationInfo: { ...registrationInfo, instructions: "" } } },
    { definition: { ...definition, start: "2026-12-23T11:00" } },
    { description: definition.description.replace("10 participants", "8 participants") },
    { description: definition.description + "<p>Registration is required.</p>" },
  ]) {
    const updated = libraryEventDetails({ ...raw, ...change });
    assert.equal(updated.attendanceStatus, undefined);
    assert.ok(!("registration" in updated));
  }
});

test("Mt. Pleasant banana bread keeps the first 12 arrivals and the conflicting reservation instructions together", async () => {
  const { registrationAtPublication } = await import("../generate-events.mjs");
  const { walkUpSupportedByEventText, requiresAttendanceConfirmation } = await import("../../src/lib/south-bay/eventFilters.mjs");
  const id = "6a945b4836204e08fbb85177";
  const arrival = "Please arrive early, before the event starts. FIRST-COME, FIRST-SERVED BASIS. LIMITED TO 12 PARTICIPANTS.";
  const definition = {
    title: "Family Cooking: Banana Bread", start: "2026-12-29T11:00", description: "<p>" + arrival + "</p>",
    registrationInfo: { provider: null, cap: 12, maxSeats: 3, instructions: "<p>Call or visit the library and ask the staff to reserve a spot.</p>" },
  };
  const details = libraryEventDetails({ id, definition });
  assert.equal(details.registration, null);
  assert.equal(details.attendanceStatus, "needs-confirmation");
  const listing = { id: "sjpl-" + id, title: definition.title, date: "2026-12-29", time: "11:00 AM",
    source: "San Jose Public Library", venue: "Mt. Pleasant Library", ...details };
  const publish = row => registrationAtPublication(row, Date.parse("2026-12-19T01:48:18Z"));
  for (const row of [listing, { ...listing, description: arrival.replace("FIRST-COME", "First-come").replace("LIMITED", "Limited") }]) {
    const result = publish(row);
    assert.match(result.attendanceNote, /first 12 participants.*call or visit to reserve a spot/);
    assert.equal(result.description, result.attendanceNote);
    assert.equal(requiresAttendanceConfirmation(result), true);
    assert.equal(walkUpSupportedByEventText(result), false);
    assert.deepEqual(publish(result), result);
  }
  for (const change of [{ id: "other" }, { registrationClosed: true }, { definition: { ...definition, registrationInfo: {} } },
    { definition: { ...definition, description: arrival.replace("12", "15") } }]) {
    assert.equal(libraryEventDetails({ id, definition, ...change }).attendanceStatus, undefined);
  }
});

test("TeenHQ studio keeps its crafts category, teen audience and in-person signup time", async () => {
  const { inferCategory, registrationAtPublication } = await import("../generate-events.mjs");
  const fixture = new URL("./fixtures/reviewed-event-copy-2026-12-17-library-and-workshop-details.json", import.meta.url);
  const { event, reviewed, published } = JSON.parse(readFileSync(fixture)).find(row => row.event.title === "TeenHQ MakerSpace Studio");
  const eventTypes = { craft: { name: "Crafts & Hobbies" }, steam: { name: "STEAM" }, coding: { name: "Coding" } };
  const definition = { title: event.title, description: event.description, typeIds: ["craft", "steam"] };
  const inferred = inferCategory(event.title, event.description, "", event.venue, event.sourceAudiences);
  const category = changes => libraryEventCategory({ definition: { ...definition, ...changes } }, { eventTypes }, inferred);
  assert.equal(category({}), "arts");
  // Categorization sees the feed before the equipment list is edited for display.
  const raw = "Sewing & Serger Machines, Cricut, Button Press, and miscellaneous craft supplies. " +
    "The area is wheelchair accessible from the Children’s Room elevator.";
  const fallback = inferCategory(event.title, raw, "", event.venue, event.sourceAudiences);
  assert.equal(fallback, "family");
  const fromFeed = description => libraryEventCategory({ definition: { ...definition, description } }, { eventTypes }, fallback);
  assert.equal(fromFeed(raw), "arts");
  assert.equal(fromFeed(raw.replace("&", "&amp;")), "arts");
  assert.equal(fromFeed(raw.replace("craft supplies", "supplies")), fallback);
  assert.equal(category({ typeIds: ["steam"] }), inferred);
  assert.equal(category({ typeIds: ["craft", "coding"] }), inferred);
  assert.equal(category({ title: "Family Craft Day" }), inferred);
  assert.equal(category({ description: "A family activity." }), inferred);
  const publish = row => registrationAtPublication(row, Date.parse("2026-12-18T04:51:25Z"));
  const listing = { ...event, ...reviewed };
  const result = publish(listing);
  assert.deepEqual(result, { ...listing, ...published });
  assert.match(result.attendanceNote, /3:45 p.m.*first five teens/);
  assert.ok(result.description.includes(result.attendanceNote));
  assert.deepEqual(publish(result), result);
  assert.match(publish({ ...listing, description: listing.description.replace("3:45", "3:30") }).attendanceNote, /3:30/);
  for (const update of [
    { description: listing.description.replace("first five teens", "first three teens") },
    { registration: "closed" }, { attendanceNote: "Ask at the desk." }, { virtual: true },
  ]) {
    const changed = { ...listing, ...update };
    assert.deepEqual(publish(changed), changed);
  }
});

test("library karaoke sessions and a family holiday party keep their main activities", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  const entities = { eventTypes: {
    music: { name: "Music & Dance" }, party: { name: "Celebrations" },
    festivities: { name: "Celebrations & Festivities" }, winter: { name: "Winter Holidays" },
    craft: { name: "Crafts & Hobbies" },
  } };
  for (const [title, typeIds, description, venue, expected] of [
    ["Music and Movement for Adults (Karaoke) ", ["music"], "Sing your favorite song, share a dance.", "East SJ Carnegie Library", "music"],
    ["Karaoke Night", ["party"], "Pick from songs by women artists or sing any song you like.", "Mitchell Park Library", "music"],
    ["Holiday Program Celebration", ["festivities", "winter"], "All ages are welcome for activities and games. Arts & Crafts.", "Seven Trees Library", "family"],
  ]) {
    const inferred = inferCategory(title, description, "", venue);
    const definition = { title, typeIds, description };
    assert.equal(libraryEventCategory({ definition }, entities, inferred), expected);
    assert.equal(libraryEventCategory({ definition, description: "An art class." }, entities, "arts"), "arts");
    assert.equal(libraryEventCategory({ definition: { ...definition, typeIds: [...typeIds, "craft"] } }, entities, "arts"), "arts");
  }
});

test("Evergreen's holiday celebration includes a Santa visit and giveaways alongside the craft", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  const fixture = new URL("./fixtures/reviewed-event-copy-2026-12-14-library-workshops-and-cupertino.json", import.meta.url);
  const { refreshed, events: [listing] } = JSON.parse(readFileSync(fixture)).cases.find(entry =>
    entry.field === "description" && entry.events.some(event => event.id === "sjpl-6b076b3b0eac0c00dc335a67"));
  const eventTypes = {
    holiday: { name: "Christmas" }, party: { name: "Celebrations & Festivities" },
    craft: { name: "Crafts & Hobbies" }, winter: { name: "Winter Holidays" },
  };
  const definition = { title: listing.title, typeIds: Object.keys(eventTypes), description: refreshed };
  const inferred = inferCategory(listing.title, refreshed, "", listing.venue);
  const category = changes => libraryEventCategory({ definition: { ...definition, ...changes } }, { eventTypes }, inferred);
  assert.equal(category({}), "family");
  assert.equal(category({ typeIds: ["craft"] }), inferred);
  assert.equal(category({ description: "Make a holiday keepsake." }), inferred);
  assert.equal(category({ title: "Holiday Art Workshop" }), inferred);
});

test("a library's standalone no-signup instruction survives description cleanup", async () => {
  const { polishAttendanceNote, polishDescription } = await import("../generate-events.mjs");
  const note = "No registration necessary.";
  for (const description of [
    "<p>Free. No registration necessary. All ages are welcome.</p>",
    "<p>Program is designed for adults and teens.</p><p>No registration necessary.</p>",
  ]) {
    const details = libraryEventDetails({ definition: { description } });
    assert.equal(polishAttendanceNote(details.attendanceNote), note);
    assert.doesNotMatch(polishDescription(details.description), /No registration necessary/i);
  }
  for (const event of [
    { description: "No registration necessary for parents." },
    { description: "Drop-in for coloring. " + note },
    { description: "Registration required for children. " + note },
    { description: note, registrationUrl: "https://example.org/book" },
    { description: note, isFull: true },
    { description: note, registrationClosed: true },
    { description: note, definition: { registrationInfo: { provider: "BIBLIO_EVENTS" } } },
    { description: note, definition: { registrationInfo: { instructions: "Please call to register." } } },
  ]) assert.equal(libraryEventDetails(event).attendanceNote, undefined);
});

test("library categories follow the program across branches and copy revisions", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  for (const venue of ["Mitchell Park Library", "Rinconada Library"]) {
    assert.equal(inferCategory("Vintage Media Lab", "A skilled volunteer helps at each appointment.", "", venue), "education");
  }
  assert.equal(inferCategory("Warlords of the Air: Raptors", "Join wildlife photographer Joan Sparks.", "", "Los Altos Library"), "education");
  assert.equal(inferCategory("Nameless Anime Club", "Drop in to watch anime.", "", "Edenvale Library"), "arts");
  for (const title of ["INSIDERS: Activities at the Village Square Branch", "Insiders: Activities"]) {
    assert.equal(inferCategory(title, "Join us for socializing, games, and having fun with art!", "", "Village Square Library"), "community");
  }
  assert.equal(inferCategory("Insiders: Activities", "Art exhibition", "", "Village Square Library"), "arts");
});

test("library social circles and book discussions keep their subjects before and after title cleanup", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  for (const [title, venue, description] of [
    ["Knit-Alongs at Cupertino Library", "Cupertino Library", "This social group is not intended to be a class."],
    ["Knit-Alongs", "Cupertino Library", "The group focuses on socializing."],
    ["Knit & Crochet Circle at Milpitas Library", "Milpitas Library", "Limited instruction is available but this is not a class."],
    ["Knit & Crochet Circle", "Milpitas Library", "An informal group with limited instruction."],
    ["Willow Glen Library Knitters", "Willow Glen Library", "Talk about yarn. No training or supplies are provided."],
  ]) {
    assert.equal(inferCategory(title, description, "", venue), "community", title);
  }
  assert.equal(inferCategory("Teatime Book Chatter", "Discuss this month's selection.", "", "Saratoga Library"), "arts");
  const selection = "This month, we will be reading the Silicon Valley Reads selection.";
  assert.equal(inferCategory("Teatime Book Chatter: Silicon Valley Reads", selection, "", "Saratoga Library"), "arts");
  assert.equal(inferCategory("Silicon Valley Reads: Teatime Book Chatter", selection, "", "Saratoga Library"), "arts");
  assert.equal(inferCategory("Teatime Book Chatter Training", "Learn to host a discussion.", "", "Saratoga Library"), "education");
  for (const location of ["Los Gatos Library", "Los Gatos Library, 100 Villa Ave., Los Gatos, CA 95030"]) {
    assert.equal(inferCategory("Cookbook Club: Quick and/or Easy", "Discuss the recipe you tried.", "", location), "arts");
  }
  assert.equal(inferCategory("Cookbook Club Training", "A workshop.", "", "Los Gatos Library"), "education");
  assert.equal(inferCategory("Knit-Alongs", "A class for beginners.", "", "Cupertino Library"), "education");
});

test("Queer Cafe's holiday reading event uses the library's literature and book club tags", () => {
  const title = "Queer Cafe - Holiday Edition";
  const eventTypes = ["Christmas", "Book Clubs & Author Visits", "Poetry & Literature",
    "Self-Directed Activities", "Winter Holidays", "Learn a Language"].map(name => ({ name }));
  const category = (typeIds, name = title) => libraryEventCategory(
    { definition: { title: name, typeIds } }, { eventTypes }, "education");
  assert.equal(category([0, 1, 2, 3, 4]), "arts");
  assert.equal(category([1, 2]), "arts");
  assert.equal(category([1, 2, 5]), "education");
  assert.equal(category([0, 1]), "education");
  assert.equal(category([1, 2], "ESL Book Club"), "education");
});

test("Evergreen gift wrapping uses the signup panel's five-gift limit and current phone number", async () => {
  const { polishDescription, polishAttendanceNote } = await import("../generate-events.mjs");
  const description = "Register to reserve your spot. Limit 5 gifts per 15-minute time slot: Please register for multiple time slots if you have 5+ gifts. " +
    "Walk-ins with fewer than 5 gifts are welcome and will be accommodated as time permits. Registered participants will be given priority.";
  const instructions = "<p>Register in person or call 408-808-3060 and speak with staff to register for this event. " +
    "Limit 5 gifts per 15-minute time slot; please register for multiple time slots if you have more than 5 gifts.<br></p>";
  const read = (body = description, panel = instructions, provider = "EXTERNAL") => libraryEventDetails({
    definition: { title: "Holiday Wrapping at Evergreen ", description: body, registrationInfo: { provider, instructions: panel } },
  });
  const note = "Register in person or call 408-808-3060. Each 15-minute slot covers up to five gifts. " +
    "Book multiple slots for more than five gifts. Walk-ins with fewer than five gifts can get help as time permits.";
  const details = read();
  assert.equal(polishAttendanceNote(details.attendanceNote), note);
  assert.equal(polishDescription(details.description), note + " Registered participants get priority.");
  assert.equal(read(description, instructions.replace("808-3060", "555-0100")).attendanceNote, note.replace("808-3060", "555-0100"));
  for (const body of [description.replace("5+", "6+"), description.replace("fewer than 5", "fewer than 3")]) {
    assert.deepEqual(read(body), { description: body });
  }
  assert.deepEqual(read(description, instructions.replace("15-minute", "10-minute")), { description });
  assert.deepEqual(read(description, ""), { description });
  assert.deepEqual(read(description, instructions, "BIBLIO_EVENTS"), { description });
});

test("Los Altos Reading Buddies uses the booking form when the two-day rule conflicts", async () => {
  const { polishDescription, polishAttendanceNote } = await import("../generate-events.mjs");
  const relative = "You may register for a 10-minute session online beginning two days before the event.";
  const terms = "Reserve spots only for children who will participate.";
  const opening = { windowType: "STATIC", date: "2026-12-23", time: "T08:00", unit: "days", ordinal: 2 };
  const registrationInfo = { provider: "BIBLIO_EVENTS", registrationStart: opening };
  const definition = {
    title: "Furry Friends Reading Buddies", branchLocationId: "LA", start: "2026-12-26T14:30",
    description: "<p>" + relative + "&nbsp;<strong>" + terms + "</strong></p>", registrationInfo,
  };
  const read = (changes = {}) => libraryEventDetails({ definition: { ...definition, ...changes } });
  const withWindow = (changes) => ({ ...registrationInfo, registrationStart: { ...opening, ...changes } });
  const note = "Online registration for 10-minute sessions opens December 23 at 8:00 AM.";
  const details = read();
  assert.equal(polishDescription(details.description), note + " " + terms);
  assert.equal(polishAttendanceNote(details.attendanceNote), note);
  for (const gate of [{ isFull: true }, { registrationClosed: true }]) {
    assert.deepEqual(libraryEventDetails({ definition, ...gate }), { description: "Sessions last 10 minutes. " + terms });
  }
  assert.deepEqual(read({ description: details.description }), { description: details.description });
  assert.match(read({ registrationInfo: withWindow({ time: "T13:30" }) }).attendanceNote, /December 23 at 1:30 PM\./);
  const november = read({
    start: "2026-11-28T14:30", registrationInfo: withWindow({ date: "2026-11-25" }),
    description: "<p>Space is limited. " + relative + "</p>",
  });
  assert.equal(november.attendanceNote, "Space is limited. Online registration for 10-minute sessions opens November 25 at 8:00 AM.");
  assert.equal(november.description, november.attendanceNote);
  for (const changes of [
    { branchLocationId: "CU" }, { title: "Other reading program" }, { registrationInfo: null },
    { registrationInfo: { ...registrationInfo, provider: "EXTERNAL" } },
    { registrationInfo: withWindow({ windowType: "RELATIVE" }) },
    { registrationInfo: withWindow({ date: "2026-12-24" }) },
    { registrationInfo: withWindow({ date: "2026-12-27" }) },
    { registrationInfo: withWindow({ date: "2026-11-31" }) },
    { registrationInfo: withWindow({ time: "T26:00" }) },
    { registrationInfo: withWindow({ time: null }) },
  ]) assert.deepEqual(read(changes), { description: relative + " " + terms });
  assert.deepEqual(read({ description: terms }), { description: terms });
});

test("Saratoga's January craft circle is a drop-in meetup with two dated sessions", () => {
  const entities = { eventTypes: { craft: { name: "Crafts, Maker, & DIY" } } };
  const definition = {
    typeIds: ["craft"], title: "Knit & Crochet Circle @ Saratoga Library",
    description: "<p>Join&nbsp;Saratoga Library's&nbsp;monthly knit and crochet circle. Bring your own projects and yarn. Patterns from past workshops are available. Drop-in, no registration required.</p>",
  };
  for (const start of ["2027-01-06T10:30", "2027-01-13T10:30"]) {
    const event = { seriesId: "6b21c34d89c5d52f83607e69", definition: { ...definition, start } };
    assert.equal(libraryEventCategory(event, entities, "education"), "community");
    const { description } = libraryEventDetails(event, entities);
    assert.match(description, /^Join Saratoga Library's knit and crochet circle\./);
    assert.match(description, /no registration required/);
    assert.match(libraryEventDetails({ ...event, seriesId: "other" }).description, /monthly/);
    const revised = { ...event, description: "Join a monthly workshop for beginners." };
    assert.equal(libraryEventCategory(revised, entities, "education"), "education");
    assert.equal(libraryEventDetails(revised).description, revised.description);
  }
});

test("the library's children's games stay in Family even when the copy mentions reading or learning", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  for (const [title, venue, label] of [
    ["Elf on the Bookshelf", "Hillview Library", "Young Children, ages 0-5"],
    ["Cambrian Pokemon Club", "Cambrian Library", "Kids, ages 5-10"],
    ["Cambrian Pokémon Club", "Cambrian Library", "Pre-Teens, ages 10-12"],
    ["Winter Reading Bingo", "Milpitas Library", "Kids: Grades K-8"],
  ]) {
    assert.equal(inferCategory(title, "Learn strategies and play.", "", venue, [label]), "family", title);
  }
  assert.equal(inferCategory("Winter Reading Bingo", "", "", "Milpitas Library", ["Adults"]), "education");
});

test("academic classes stay in Education even when the audience is children", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  const kids = ["Kids, ages 5-10"];
  for (const [title, venue] of [
    ["Math Buddies", "West Valley Library"],
    ["Math Club", "Vineland Library"],
    ["Math Olympiad Club", "Online"],
    ["Tutoring Kidz ", "Joyce Ellington Library"],
    ["Vietnamese Class for Kids", "Tully Library"],
  ]) {
    assert.equal(inferCategory(title, "Children can practice with a volunteer.", "", venue, kids), "education", title);
  }
  assert.equal(inferCategory("Family Math Night", "Games for children.", "", "Vineland Library", kids), "family");
  assert.equal(inferCategory("Math Club", "A play for children.", "", "Local Playhouse", kids), "family");
});

test("library workshops and reading instruction keep their subject when aimed at children", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  const kids = ["Pre-Teens, ages 10-12"];
  for (const [title, venue] of [
    ["The Science of Viruses for Kids", "West Valley Library"],
    ["One-On-One Reading Coach for Kids", "Cambrian Library"],
    ["Explore AI Together! (Grades 4-7)", "King Library"],
    ["Explore AI Together! (Grades 4–7)", "King Library"],
  ]) {
    assert.equal(inferCategory(title, "Children attend with a caregiver.", "", venue, kids), "education", title);
  }
  assert.equal(inferCategory("Reading Buddies", "Children can read to a dog.", "", "Cupertino Library", kids), "family");
  assert.equal(inferCategory("Explore AI Together! Family Game Night", "Games for kids.", "", "King Library", kids), "family");
});

test("library science activities stay in Education when the project involves art or toys", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  for (const [venue, title, description] of [
    ["Bascom", "STEM Wednesdays: Mission Jingle Bells", "Children ages 5–10 experiment with sound."],
    ["Biblioteca Latinoamericana Branch", "STEAM Sunday: 3D Printed Model Building", "Learn about engineering through art."],
    ["Biblioteca Latinoamericana Branch", "STEAM Sunday: 3D-Printed Model Building", "Decorate a model."],
    ["Rose Garden", "Rose STEM Arts & Crafts: Gingerbread Construction", "Test a structure against simulated windstorms."],
  ]) {
    assert.equal(inferCategory(title, description, "", venue + " Library", ["Kids, ages 5-10"]), "education", title);
  }
  assert.equal(inferCategory("Rose STEM Arts & Crafts: Handprint Turkey Cards", "Make a card.", "", "Rose Garden Library"), "arts");
});

test("library subjects separate a family game from lessons for children and caregivers", () => {
  const category = (title, types, description, inferred) => {
    const eventTypes = Object.fromEntries(types.map((name, i) => [i, { name }]));
    const definition = { title, typeIds: Object.keys(eventTypes), description };
    return libraryEventCategory({ definition }, { eventTypes }, inferred);
  };
  const games = ["Games & Family Entertainment"];
  assert.equal(category("Family Fun Night: BINGO & Prizes", games, "Play several rounds.", "community"), "family");
  assert.equal(category("Adult Bingo", games, "Play several rounds.", "community"), "community");
  assert.equal(category("Wee Play Dates: Wee Build", games, "Learn through play.", "education"), "family");
  assert.equal(category("Wee Play Dates: Wee Build", ["STEAM"], "Learn through play.", "education"), "education");
  assert.equal(category("Sanskrit for Beginners", ["Learn a Language"], "Ages 7–17.", "family"), "education");
  assert.equal(category("Sanskrit for Beginners", ["Storytime"], "", "family"), "family");
  const parenting = ["Self-Improvement & Parenting", "Subject Varies: Other Great Events"];
  const title = "Growing Readers: Early Learning at Home";
  assert.equal(category(title, parenting, "<p>A free workshop for caregivers.</p>", "family"), "education");
  assert.equal(category(title, parenting, "A family storytime.", "family"), "family");
  for (const [program, subjects, activity] of [
    ["First Thursday Robotics with Bellarmine FTC", ["Coding", "STEAM"], "A robotics demonstration for children."],
    ["Play & Learn with Dash Bots", ["Coding"], "Kids will learn the basics of programming."],
    ["Secret Rainbows: Color Chemistry for Kids", ["STEM, Technology, & Science"], "Try <b>paper chromatography</b>."],
    ["Secret Rainbows: Color Chemistry for Kids", ["Crafts, Maker, & DIY"], "Try <b>paper chromatography</b>."],
    ["Secret Rainbows: Color Chemistry for Kids", ["Crafts, Maker, & DIY", "STEM, Technology, & Science"], "Try <b>paper chromatography</b>."],
    ["A Look into the Night Sky with Astro Everywhere", ["Health & Science"], "Join a telescope demonstration."],
  ]) {
    assert.equal(category(program, subjects, activity, "family"), "education", program);
    assert.equal(category(program, games, activity, "family"), "family", program);
  }
  assert.equal(category("Robotics Games", ["Coding", ...games], "", "family"), "family");
  assert.equal(category("LEGO Club for Grades K-8", ["STEM, Technology, & Science"], "Open play.", "family"), "family");
  assert.equal(category("A Look into the Night Sky", ["Health & Science"], "Storytime.", "family"), "family");
});

test("library craft sessions, a needlework meetup and a poetry workshop follow their single subject", () => {
  const hobby = "Crafts & Hobbies";
  const diy = "Crafts, Maker, & DIY";
  for (const [title, subject, inferred, expected] of [
    ["Sunday CrafterNoon", diy, "family", "arts"],
    ["Mend with Friends", diy, "family", "arts"],
    ["Thread & Tea Society", hobby, "family", "arts"],
    ["Crochet Together", hobby, "family", "arts"],
    ["Knitting/Crocheting/Tatting/Bobbin Lace Club", hobby, "family", "community"],
    ["Knitting / Crocheting / Tatting / Bobbin Lace Club", hobby, "family", "community"],
    ["Knitting, Crocheting, Tatting, and Bobbin Lace Club", hobby, "family", "community"],
    ["Poetry Workshop", "Arts & Culture", "education", "arts"],
  ]) {
    const eventTypes = {
      subject: { name: subject }, extra: { name: "STEAM" }, other: { name: "Games & Family Entertainment" },
    };
    const category = (...typeIds) => libraryEventCategory({ definition: { title, typeIds } }, { eventTypes }, inferred);
    assert.equal(category("subject"), expected, title);
    assert.equal(category("subject", "extra"), inferred, title);
    assert.equal(category("other"), inferred, title);
    assert.equal(category("subject", "missing"), inferred, title);
  }
});

test("children's art projects keep their craft subject without reclassifying mixed programs", () => {
  const hobby = "Crafts & Hobbies";
  const diy = "Crafts, Maker, & DIY";
  const category = (title, types) => {
    const eventTypes = Object.fromEntries(types.map((name, i) => [i, { name }]));
    const definition = { title, typeIds: Object.keys(eventTypes) };
    return libraryEventCategory({ definition }, { eventTypes }, "family");
  };
  for (const [title, types] of [
    ["Art Club", [hobby]],
    ["Origami for Kids", [hobby, "Self-Directed Activities"]],
    ["Friday Fun: Polar Bear Craft", [hobby]],
    ["Drop-In Button Making", ["Celebrations & Festivities", hobby, "Winter Holidays"]],
    ["Holiday Crafts for Grades K-5", [diy]],
    ["Winter Origami for School Age Kids", [diy]],
    ["Winter Origami for School-Age Kids", [diy]],
    ["Origami for School Age Kids", [diy]],
    ["Art Therapy for Tweens", ["Arts & Culture", diy]],
    ["Paint by Stickers for Ages 5 - 12", [diy]],
    ["Paint by Stickers for Ages 5–12", [diy]],
    ["Festive Winter Craft", ["Arts & Culture", diy]],
  ]) {
    assert.equal(category(title, types), "arts", title);
    assert.equal(category(title, [...types, "STEAM"]), "family", title);
    assert.equal(category(title, ["Winter Holidays"]), "family", title);
  }
  assert.equal(category("LEGO® Club", [hobby]), "family");
  assert.equal(category("Family Coloring", ["Arts & Culture", diy]), "family");
  assert.equal(category("Friday Fun: Board Games", [hobby]), "family");
});

test("Hour of AI music exercises follow the library's Coding subject", () => {
  const entities = {
    eventTypes: { ai: { name: "Artificial Intelligence (AI)" }, coding: { name: "Coding" } },
  };
  const title = "Hour of AI: Music Lab - Jam Session";
  const definition = { title, typeIds: ["ai", "coding"] };
  assert.equal(libraryEventCategory({ definition }, entities, "music"), "education");
  assert.equal(libraryEventCategory({ definition: { ...definition, typeIds: ["ai"] } }, entities, "music"), "music");
});

test("King Library's FlipaClip class follows the Coding subject", () => {
  const entities = { eventTypes: { coding: { name: "Coding" }, craft: { name: "Crafts & Hobbies" } } };
  const definition = { title: "Everyone Can Create: Let's Animate! Using FlipaClip", typeIds: ["coding"] };
  const event = { id: "6b340d4e4f94b82ff055ad93", definition };
  assert.equal(libraryEventCategory(event, entities, "family"), "education");
  assert.equal(libraryEventCategory({ ...event, id: "other-event" }, entities, "family"), "family");
  assert.equal(libraryEventCategory({ ...event, definition: { ...definition, typeIds: ["craft"] } }, entities, "family"), "family");
});

test("teen exam study rooms stay in Education across library subject labels", () => {
  for (const [title, name, description] of [
    ["Locked in: Teen Finals Study Space!", "Workshops", "Extra study space and snacks."],
    ["Finals Countdown: Teen Study Hall", "Subject Varies: Other Great Events", "Short craft breaks."],
    ["Teen Study Hall", "Jobs & Career", "<p>Are you studying for finals?</p>"],
    ["Teen Study Space", "Subject Varies: Other Great Events", "For high school students during exams."],
  ]) {
    const entities = { eventTypes: { subject: { name } } };
    const definition = { title, typeIds: ["subject"], description };
    assert.equal(libraryEventCategory({ definition }, entities, "community"), "education", title);
    assert.equal(libraryEventCategory({ definition, title: "Teen Game Night" }, entities, "community"), "community");
    assert.equal(libraryEventCategory({ definition, title: "Teen Study Space", description: "Open house" }, entities, "community"), "community");
  }
});

test("library subject tags distinguish crafts, writing, support and storytime from incidental words", () => {
  const category = (title, types, inferred) => {
    const eventTypes = Object.fromEntries(types.map((name, i) => [i, { name }]));
    const definition = { title, typeIds: Object.keys(eventTypes) };
    return libraryEventCategory({ definition }, { eventTypes }, inferred);
  };
  for (const [title, types, inferred] of [
    ["Watercolor Workshop for Adults", ["Arts & Culture", "Crafts, Maker, & DIY"], "education"],
    ["Happy New Year Hat & Noisemaker Craft!", ["New Year's", "Crafts & Hobbies"], "community"],
    ["Create CU--Pattern Play using inspiration from quilts", ["Crafts, Maker, & DIY"], "community"],
    ["Crafter Dark: DIY eco friendly wrapping paper", ["Crafts, Maker, & DIY"], "community"],
    ["Christmas Button Making", ["Crafts & Hobbies", "Winter Holidays"], "community"],
    ["Green Gift Wrapping Party", ["Crafts & Hobbies", "Winter Holidays"], "education"],
    ["Friendship Bracelets", ["Crafts & Hobbies"], "community"],
    ["Mini Canvas Painting for Teens", ["Crafts & Hobbies"], "community"],
    ["Jewelry Making for Adults", ["Crafts & Hobbies"], "community"],
    ["Friday Fun: Winter Hanging Decorative Bells", ["Crafts & Hobbies", "Winter Holidays"], "community"],
    ["Winter Crafts", ["Crafts & Hobbies", "Winter Holidays"], "community"],
    ["Friday Crafternoons at Joyce Ellington Branch Library ", ["Crafts & Hobbies"], "community"],
    ["Friday Crafternoons", ["Crafts & Hobbies"], "community"],
    ["Friday Craftenoon: Winter Holidays Ornaments", ["Crafts & Hobbies"], "community"],
    ["Friday Crafternoon: Winter Holiday Ornaments", ["Crafts & Hobbies"], "community"],
    ["Teens Reach Crafternoon: Ornament Decorating", ["Crafts & Hobbies"], "education"],
    ["Sunday Crafternoon: Ornament Decorating", ["Christmas", "Crafts & Hobbies"], "community"],
    ["Saturday Crafternoons: Holiday Crafts", ["Christmas", "Celebrations & Festivities", "Crafts & Hobbies", "Winter Holidays"], "community"],
    ["Adult Craft Club: Christmas Magnets", ["Christmas", "Crafts & Hobbies", "Winter Holidays"], "community"],
    ["DIY Prize Ribbons", ["Crafts & Hobbies"], "education"],
    ["Adult Craftivities", ["Crafts & Hobbies"], "community"],
    ["Adult Craft: Air Plant Terrarium", ["Crafts & Hobbies"], "community"],
    ["Journaling Jam (with Tea & Snacks)", ["Crafts & Hobbies"], "education"],
    ["Coloring for Adults", ["Crafts & Hobbies"], "community"],
    ["Teen Craft & Connect", ["Crafts & Hobbies"], "community"],
    [" Calabazas Adult Activities: Crafts", ["Crafts & Hobbies", "Health & Wellness"], "community"],
    ["Teen Voiceover Challenge: North Pole Employee Orientation", ["Crafts & Hobbies"], "community"],
    ["Winter Holiday Movie: Home Alone", ["Entertainment & Recreation"], "community"],
    ["Writers Helping Writers", ["Writing & Poetry"], "community"],
    ["Button Making Pop-up for Teens!", ["Arts & Crafts"], "community"],
  ]) assert.equal(category(title, types, inferred), "arts", title);
  assert.equal(category("Adaptive Activities Programming at Mount Pleasant Neighborhood Library",
    ["Community Resources & Support Groups"], "arts"), "community");
  const firstWednesday = {
    title: "First Wednesday",
    typeIds: ["support"],
    description: "This program is intended to create a gathering space for our senior community, but all adults are welcome.",
  };
  const support = { eventTypes: { support: { name: "Community Resources & Support Groups" } } };
  assert.equal(libraryEventCategory(firstWednesday, support, "education"), "community");
  assert.equal(libraryEventCategory({ ...firstWednesday, description: "A computer class for adults." }, support, "education"), "education");
  assert.equal(category("Rescue Readers - Reading with the San José Animal Care Center", ["Storytime"], "education"), "family");
  assert.equal(category("Rescue Readers", ["Academic Support & Homework Help"], "education"), "education");
  for (const title of ["Library Late Nite Study Hall", "Fall Finals Study Hall"]) {
    assert.equal(category(title, ["Academic Support & Homework Help"], "community"), "education");
    assert.equal(category(title, ["Other"], "community"), "community");
  }
  assert.equal(category("Winter Holiday Movie Workshop", ["Entertainment & Recreation"], "education"), "education");
  assert.equal(category("Winter Holiday Movie: Home Alone", ["Entertainment & Recreation", "STEAM"], "education"), "education");
  assert.equal(category("Teen Rubik's Cube Club", ["Entertainment & Recreation"], "education"), "community");
  assert.equal(category("Knit & Crochet Club", ["Crafts & Hobbies"], "education"), "community");
  assert.equal(category("Knit & Crochet Club", ["Crafts & Hobbies", "STEAM"], "education"), "education");
  assert.equal(category("Teen Rubik's Cube Club", ["STEAM"], "education"), "education");
  assert.equal(category("Learn English: Holiday Fun!", ["Arts & Crafts", "ESL/Learn English"], "education"), "education");
  assert.equal(category("Teen Voiceover Challenge: Coding", ["Crafts & Hobbies", "STEAM"], "education"), "education");
  assert.equal(category("Knit-Alongs", ["Crafts, Maker, & DIY"], "community"), "community");
  assert.equal(category("Teen Craft & Connect", ["Crafts & Hobbies", "STEAM"], "education"), "education");
  assert.equal(category("Winter Crafts", ["Winter Holidays"], "community"), "community");
  assert.equal(category("Friendship Bracelets", ["Crafts & Hobbies", "STEAM"], "education"), "education");
  assert.equal(category("Friday Crafternoons", ["Crafts & Hobbies", "STEAM"], "education"), "education");
  assert.equal(category("DIY Prize Ribbons", ["Crafts & Hobbies", "STEAM"], "education"), "education");
  assert.equal(category("Holiday Bingo", ["Christmas", "Crafts & Hobbies"], "community"), "community");
  assert.equal(category("Green Gift Wrapping Party", ["Winter Holidays"], "community"), "community");
  assert.equal(category("Green Gift Wrapping Party", ["Crafts & Hobbies", "STEAM"], "education"), "education");
  assert.equal(category("Adult Craftivities", ["Crafts & Hobbies", "STEAM"], "education"), "education");
  assert.equal(category("Journaling Jam (with Tea & Snacks)", ["Writing Instruction"], "education"), "education");
  assert.equal(category("Saturday Crafternoons: Holiday Crafts", ["Winter Holidays"], "community"), "community");
  assert.equal(category("Teens Reach Meeting", ["Crafts & Hobbies"], "community"), "community");
  assert.equal(category("Cricut Open Lab", ["Crafts & Hobbies"], "education"), "education");
  assert.equal(category("Calabazas Adult Activities: Crafts", ["Health & Wellness"], "community"), "community");
  assert.equal(category("Chess for Beginners", ["Crafts & Hobbies"], "education"), "education");
  assert.equal(category("Family Craft", ["Arts & Crafts"], "family"), "family");
  assert.equal(category("Coloring for Adults", [], "community"), "community");
  assert.equal(libraryEventCategory({ definition: { typeIds: ["art", "missing"] } },
    { eventTypes: { art: { name: "Arts & Crafts" } } }, "education"), "education");
});

test("library craft and literature listings keep the organizer's arts category", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  for (const [venue, title] of [
    ["Mitchell Park", "Open Sewing Studio"],
    ["Mitchell Park", "Community Threads: Lunar New Year Felt Goat"],
    ["Mitchell Park", "Community Threads: Earth Day Flower Pin"],
    ["Cupertino", "Teen Holiday Tote Bag Decorating"],
    ["Cupertino", "Teen Story Workshop with Joss Lee: Storms, Sirens & Cyclopes – The Odyssey & the Hero's Journey"],
    ["Los Altos", "Poetry Open Mic"],
    ["Willow Glen", "Third Thursdays with Poetry Center San Jose"],
    ["Willow Glen", "Third Thursdays with Poetry Center San José"],
  ]) {
    assert.equal(inferCategory(title, "A workshop for teens.", "", venue + " Library"), "arts", title);
  }
  assert.equal(inferCategory("Photography Meetup", "A photography workshop.", "", "Mitchell Park Library"), "education");
});

test("one-on-one HICAP counseling stays a community service across branches", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  for (const venue of ["Evergreen Library", "Bascom Library"]) {
    assert.equal(inferCategory("Health Insurance Counseling & Advocacy Program (HICAP)",
      "A one-on-one counseling appointment about Medicare enrollment. Book online.", "", venue), "community");
  }
});

test("Calabazas STEAM Club is educational even when one session names an art project", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  const description = "Hands-on robotics, engineering, and science. December 2 - The Art of Pixels; December 9 - Robot Petting Zoo.";
  assert.equal(inferCategory("STEAM Club", description, "", "Calabazas Library", ["Kids, ages 5-10"]), "education");
  assert.equal(inferCategory("Art Club", "Learn about painting and drawing.", "", "Calabazas Library"), "arts");
});

test("SJPL's Everyone Can Code workshops stay in Education for both age groups", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory("Everyone Can Code: Sphero Parkour",
    "Write code to navigate an obstacle course.", "", "Rose Garden Library", ["Kids, ages 5-10"]), "education");
  assert.equal(inferCategory("Everyone Can Code: Sphero Bolt Robot with Sphero Edu App",
    "Kids in grades 4–8 will learn JavaScript.", "", "King Library", ["Pre-Teens, ages 10-12"]), "education");
});

test("library coding and science workshops stay in Education before and after copy edits", async () => {
  const { inferCategory, polishDescription } = await import("../generate-events.mjs");
  for (const [venue, title] of [
    ["Alum Rock", "Alum Rock 3D Printing Club"],
    ["Mt. Pleasant", "Drop In for TinkerCad 3D Printing"],
    ["Joyce Ellington", "Everyone Can Create: Beginning Stop Motion Animation"],
    ["Cambrian", "Everyone Can Create: Beginning Stop-Motion Animation"],
    ["Seven Trees", "Everyone Can Create: Green Screen Effects"],
    ["King", "Everyone Can Create: Winter Holidays Vision Board"],
    ["Mitchell Park", "Spring of Play: STEAM Lab Saturday"],
    ["Willow Glen", "Saturday STEM: Confetti Cannons!"],
    ["Mitchell Park", "TLAB presents: STEM Sense Workshop [Ages 8-11]"],
    ["Mitchell Park", "STEAM Lab Saturday: Diffusion Art!"],
    ["Mitchell Park", "STEAM Lab Saturday: Robot Hand!"],
    ["Mitchell Park", "STEAM Lab Saturday: Build-a-Bridge!"],
    ["Mitchell Park", "STEAM Lab Saturday: Let's Make Snow!"],
  ]) {
    assert.equal(inferCategory(title, "Kids explore a hands-on project.", "", venue + " Library", ["Kids (6-11)"]), "education", title);
  }
  assert.equal(inferCategory("Spring of Play: Family Storytime", "Stories for children.", "", "Mitchell Park Library"), "family");
  assert.equal(inferCategory("Family Bingo", "", "", "Mitchell Park Library"), "family");
  assert.equal(inferCategory("Art Club", "Learn to paint.", "", "Alum Rock Library"), "arts");
  const description = "Staff will demonstrate Tinkercad and OrcaSlicer.";
  assert.equal(polishDescription(description), description);
  assert.equal(polishDescription(description.replace("OrcaSlicer", "Orca Slicer")), description);
});

test("West Valley’s MicroBlocks coding workshop is educational for the listed ages", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory(
    "Fun with Micro:bit and MicroBlocks",
    "Children ages 9-14 can use a micro:bit board and MicroBlocks to program a small car.",
    "",
    "West Valley Library",
    ["Pre-Teens, ages 10-12", "Teens, ages 12-18"],
  ), "education");
});

test("Hillview’s stop-motion workshop belongs with educational programs", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory(
    "Make a Holiday Stop Motion Animation",
    "Make a stop-motion animation on an iPad with clay and paper. Recommended for ages 8+.",
    "", "Hillview Library", ["Kids, ages 5-10", "Pre-Teens, ages 10-12"],
  ), "education");
});

test("Alviso’s workshop uses the live signup cutoff with seats open or full", async () => {
  const { deriveBiblioRegistration, inferCategory } = await import("../generate-events.mjs");
  const event = {
    id: "6adfcf8b035faf0033df338a",
    isFull: true,
    registrationClosed: true,
    definition: { registrationInfo: {
      provider: "BIBLIO_EVENTS", waitlistEnabled: true,
      registrationEnd: { windowType: "EVENT_START", unit: "days", ordinal: 1 },
    } },
  };
  const start = new Date("2026-11-25T18:00:00Z");
  const end = new Date("2026-11-26T00:00:00Z");
  const now = new Date("2026-11-25T16:00:00Z");
  const options = status => ({
    sjplWindowSnapshots: { [event.id]: { event: { status, window_end: "2026-11-25T10:00:00" } } },
  });
  assert.deepEqual(await deriveBiblioRegistration(event, start, end, now, "sjpl", options("ACTIVE")), {
    registration: "full", registrationClosesBy: start.toISOString(),
  });
  assert.deepEqual(await deriveBiblioRegistration(event, start, end, now, "sjpl", options("ENDED")), {
    registration: "closed", registrationClosesBy: start.toISOString(),
  });
  const withSeats = { ...event, isFull: false, registrationClosed: false };
  assert.deepEqual(await deriveBiblioRegistration(withSeats, start, end, now, "sjpl", options("ACTIVE")), {
    registration: "required", registrationClosesBy: start.toISOString(),
  });
  assert.deepEqual(await deriveBiblioRegistration(withSeats, start, end, now, "sjpl", options("ENDED")), {
    registration: "closed", registrationClosesBy: start.toISOString(),
  });
  assert.equal(inferCategory("Homework Club", "Help with school assignments.", "", "Joyce Ellington Library"), "education");
});

test("Edenvale's phone or email appointment instructions survive without a signup provider", () => {
  const description = "Free computer help in English or Spanish.";
  const registrationInfo = {
    provider: null,
    instructions: "&lt;p&gt;Please call or email the branch to schedule an appointment.&lt;/p&gt;",
  };
  assert.deepEqual(libraryEventDetails({ description, definition: { registrationInfo } }), {
    description,
    attendanceNote: "Please call or email the branch to schedule an appointment.",
  });
  const dropIn = { ...registrationInfo, instructions: "<p>Call the branch if you have questions.</p>" };
  assert.deepEqual(libraryEventDetails({ description, definition: { registrationInfo: dropIn } }), { description });
});

test("Mt. Pleasant crochet reservations and the parent rule stay together on refresh", async () => {
  const { polishAttendanceNote, registrationAtPublication } = await import("../generate-events.mjs");
  const title = "Crochet Together";
  const instructions = "<p>Call, email, or go to the info desk to reserve a spot.</p>";
  const guardian = "Children age 10 or younger must be accompanied by their parents.";
  const description = "Learn to crochet with volunteers. " + guardian;
  const definition = { title, description, registrationInfo: { provider: null, instructions } };
  const details = libraryEventDetails({ definition });
  const now = Date.parse("2026-12-16T19:00:00-08:00");
  const listing = registrationAtPublication({
    ...details, source: "San Jose Public Library", venue: "Mt. Pleasant Library", title,
    registration: "required", attendanceNote: polishAttendanceNote(details.attendanceNote),
  }, now);
  assert.equal(listing.attendanceNote, "Call, email, or visit the information desk to reserve a spot. " + guardian);
  assert.equal(listing.description, "Learn to crochet with volunteers. " + listing.attendanceNote);
  assert.deepEqual(registrationAtPublication(listing, now), listing);
  for (const change of [
    { title: "Other class" }, { description: "Walk-ins welcome." },
    { registrationInfo: { provider: "BIBLIO_EVENTS", instructions } },
    { registrationInfo: { instructions: instructions + "Registration is optional." } },
    { registrationInfo: { instructionsToAttend: instructions } },
  ]) assert.equal(libraryEventDetails({ definition: { ...definition, ...change } }).attendanceNote, undefined);
});

test("the district's accessibility contact correction is scoped to the form", () => {
  const accommodation = "Request accommodations at sccld.org/accessibility 7+ days ahead. If you need assistance with the form, speak with a staff member at your local library, call (408) 540-3945 or email us at ask@sccl.org.";
  const circulation = "Call (408) 540-3945 or email us at ask@sccl.org for circulation.";
  const event = {
    source: "Santa Clara County Library",
    description: accommodation + " " + circulation,
  };
  const corrected = correctSccLibraryAccessibilityContact(event);
  const currentAccommodation = accommodation.replace("3945", "3947").replace("ask@sccl.org", "ask@lib.sccgov.org");
  assert.equal(corrected.description, currentAccommodation + " " + circulation);
  assert.equal(event.description, accommodation + " " + circulation);
  assert.equal(correctSccLibraryAccessibilityContact(corrected), corrected);
  for (const token of ["39477", "3947 7"]) {
    const origami = { ...event, description: currentAccommodation.replace("3947", token) + " " + circulation };
    assert.equal(correctSccLibraryAccessibilityContact(origami).description, corrected.description);
  }
  const splitAddress = { ...event, description: currentAccommodation.replace("ask@lib", "ask@ lib") + " " + circulation };
  assert.equal(correctSccLibraryAccessibilityContact(splitAddress).description, corrected.description);
  const extension = { ...corrected, description: corrected.description.replace("3947,", "3947 ext. 7,") };
  assert.equal(correctSccLibraryAccessibilityContact(extension), extension);
  const branch = { ...event, description: accommodation.replace("540-3945", "866-1991") };
  assert.equal(correctSccLibraryAccessibilityContact(branch).description, currentAccommodation.replace("540-3947", "866-1991"));
  const otherPublisher = { ...event, source: "Other library" };
  assert.equal(correctSccLibraryAccessibilityContact(otherPublisher), otherPublisher);
});

test("Calabazas ticket pickup survives English display cleanup", async () => {
  const { polishAttendanceNote } = await import("../generate-events.mjs");
  const description = "<p>免费的亲子中文活動. 座位数量有限. 门票将在故事时间开始前 30 分钟在询问处领取。</p>";
  for (const minutes of [30, 45]) {
    const details = libraryEventDetails({ description: description.replace("30", String(minutes)) });
    assert.equal(polishAttendanceNote(details.attendanceNote),
      `Limited seating. Pick up tickets at the information desk ${minutes} minutes before storytime.`);
    assert.match(details.description, /免费的亲子中文活動/);
  }
});

test("the library's open game and craft gathering is a community event", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory("Community Game & Craft Day", "Learn a new game, work on a craft, and meet fellow hobbyists.", "", "Santa Teresa Library"), "community");
});

test("Hillview's Game Zone stays under community when its description mentions learning rules", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory(
    "Game Zone", "Learn the basics, play video, board and card games, or hang out in the Teen Room.",
    "", "Hillview Library", ["Pre-Teens, ages 10-12", "Teens, ages 12-18"],
  ), "community");
});

test("the library's mindfulness session stays in Community when it moves to the art center", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory(
    "Location Change: Mindfulness Meditation",
    "This session is open to all ages. Children under 10 must be accompanied by an adult.",
    "Health & Science", "Art Center Meeting Room", ["Adults", "Kids (6-11)", "Teens (14-18)"],
  ), "community");
});

test("Los Altos Library's drop-in Family Bingo belongs in the family category", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory(
    "Family Bingo", "Play multiple rounds with family and friends for book prizes.",
    "", "Los Altos Library", ["Kids: Family Events"],
  ), "family");
});

test("library family activities use their audience labels before general trivia or community rules", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  for (const [title, venue] of [
    ["Family Trivia Day", "Cupertino Library"],
    ["Family Coloring", "Los Altos Library"],
    ["Marc Griffiths Presents Winter Ventriloquist", "Milpitas Library"],
    ["Mike Della Penna: Winter Magic Show", "Saratoga Library"],
  ]) {
    assert.equal(inferCategory(title, "All ages welcome.", "", venue, ["Kids: Family Events"]), "family", title);
  }
  assert.equal(inferCategory("WEE Explore the North Pole", "Play in the snow.", "",
    "Educational Park Library", ["Young Children, ages 0-5"]), "family");
  assert.equal(inferCategory("Trivia Night", "", "", "Cupertino Library", ["Adults"]), "community");
  assert.equal(inferCategory("Family Trivia Day", "", "", "Community Center"), "community");
});

test("a library ELL conversation club teaches English even without the full name", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory("ELL Conversation Club", "Practice speaking and listening.", "",
    "Village Square Library", ["Adults, ages 18+"]), "education");
  assert.equal(inferCategory("Conversation Club", "", "", "Village Square Library"), "community");
});

test("library Friends book sales appear under Markets", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  const description = "Buy used books, children's games, and music CDs.";
  for (const [title, venue] of [
    ["Friends of the Tully Branch Book Sale", "Tully Library"],
    ["Persian Book Sale", "West Valley Library"],
    ["Holiday Book & Media Sale with Friends of the Vineland Branch Library", "Vineland Library"],
    ["Friends of The Alum Rock Library Booksale", "Alum Rock Library"],
    ["Friends of the Alum Rock Library Book Sale", "Alum Rock Library"],
    ["Friends of the Campbell Library Used Book Sale", "Campbell Library"],
    ["FOPAL Book Sale", "Cubberley Community Center"],
    ["External Event: FOPAL Book Sale", "Cubberley Community Center"],
    ["Foundation and Friends Book Sale", "Northside Library"],
  ]) {
    assert.equal(inferCategory(title, description, "", venue), "market");
  }
  assert.equal(inferCategory("Workshop: How to Run a Book Sale", "Learn new skills.", "", "Tully Library"), "education");
});

test("book discussions and concerts keep their activity category before copy editing", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory(
    "Pageturners: Etna by Paul Yoon", "Pageturners read widely, from nonfiction to fiction.",
    "", "Rinconada Library",
  ), "arts");
  assert.equal(inferCategory(
    "Performance: Nathan's Fearless Five returns!", "A special 90-minute concert in the Embarcadero Room.",
    "", "Rinconada Library",
  ), "music");
  assert.equal(inferCategory(
    "Performance: Nathan's Fearless Five returns!",
    "&lt;strong&gt;special 90-minute concer&lt;/strong&gt;t in the Embarcadero Room.",
    "", "Rinconada Library",
  ), "music");
  assert.equal(inferCategory(
    "Schola Cantorum's 60th Annual Messiah Sing", "A sing-along of Handel's Messiah with a full orchestra.",
    "", "Mountain View Center for the Performing Arts",
  ), "music");
});

test("Berryessa Library's parachute engineering workshop belongs in Education", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory(
    "Engineering Explorers: Parachute Design",
    "Students will test a parachute, then redesign it to improve its performance.",
    "", "Berryessa Library", ["Kids, ages 5-10"],
  ), "education");
});

test("Northside Library's December 4 sale keeps its published patio and noon finish", () => {
  const listing = {
    id: "inbound-479e4929e2ab4a6d",
    date: "2026-12-04",
    title: "Foundation and Friends Book Sale",
    url: "https://www.sclibrary.org/Home/Components/Calendar/Event/114450/67?curm=12&cury=2026",
    venue: "Northside Library",
    time: "10:00 AM",
    endTime: null,
  };
  const corrected = applyVerifiedEventFacts(listing);
  assert.equal(corrected.date, listing.date);
  assert.equal(corrected.time, listing.time);
  assert.equal(corrected.endTime, "12:00 PM");
  assert.equal(corrected.venue, "Northside Library, Patio");
  assert.equal(corrected.address, "695 Moreland Way, Santa Clara, CA 95054");
  assert.equal(corrected.url, "https://lovethelibrary.org/buy-books/");
  assert.equal(corrected.category, "market");
  assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);

  const otherDate = { ...listing, date: "2026-12-05" };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
});

test("a library LEGO Club with grade-school audience labels is a family event", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  const description = "Students in kindergarten through 8th grade can build with LEGO bricks. Space is limited.";
  assert.equal(inferCategory("LEGO Club", description, "", "Cupertino Library", ["Kids: Grades K-8"]), "family");
  assert.equal(inferCategory("LEGO Club", "Build with LEGO bricks.", "", "Cupertino Library", ["Adults"]), "community");
});

test("Evergreen's Vietnamese-language computer help stays in Education without an English prefix", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory(
    "Trợ Giúp Kỹ Năng Máy Tính Bằng Tiếng Việt",
    "Chương trình tập trung vào các thao tác và câu hỏi cơ bản về công nghệ.",
    "", "Evergreen Library",
  ), "education");
});

test("room directions and referrals do not make older-audience library programs family events", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  const audiences = ["Adults", "Older Adults", "Teens"];
  assert.equal(inferCategory(
    "Knit & Crochet Circle @ Saratoga Library",
    "Meet in the Orchard Room at the back of the children’s area. Patterns from past workshops are available.",
    "", "Saratoga Library", audiences,
  ), "education");
  assert.equal(inferCategory(
    "Adult & Teen Crafternoon: Felted Snowmen",
    "Patrons ages 13+ can try a different art project each month. Please browse children's events for younger ages.",
    "", "Milpitas Library", audiences,
  ), "arts");
  assert.equal(inferCategory(
    "Mend with Friends", "Children are welcome to accompany their caregiver and learn alongside them.",
    "", "Milpitas Library", audiences,
  ), "family");
});

const capturedLosGatosLibrary = {
  name: "Los Gatos Library", city: "los-gatos", urls: ["https://library.example.test/calendar"],
  address: "100 Villa Ave, Los Gatos, CA 95030", onsiteLocations: [],
};

test("excluded LibCal tenants have no live collection or verification path", () => {
  for (const path of ["../playwright-scrapers.mjs", "../verify-event-venues.mjs"]) {
    const source = readFileSync(new URL(path, import.meta.url), "utf8");
    assert.doesNotMatch(source, /ajax\/calendar\/list|scrapeLibCal|LIBCAL_LIBRARIES/);
  }
});

test("both library adapters honor the captured midnight registration deadline", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-10-22T23:59:00-07:00") });
  const { fetchBiblioEvents, fetchScclEvents } = await import("../generate-events.mjs");
  const event = structuredClone(midnightWindowFixture.event);
  t.mock.method(globalThis, "fetch", async (url) => {
    const request = new URL(url);
    assert.equal(request.hostname, "gateway.bibliocommons.com");
    return Response.json({ entities: { events: request.searchParams.get("page") === "1"
      ? { [event.id]: event } : {} } });
  });
  for (const [now, expected] of [
    ["2026-10-22T23:59:00-07:00", "required"],
    [midnightWindowFixture.fetchedAt, "closed"],
  ]) {
    t.mock.timers.setTime(new Date(now).getTime());
    for (const adapter of [
      () => fetchBiblioEvents("sccl", "Santa Clara County Library", () => "campbell"),
      fetchScclEvents,
    ]) {
      const rows = await adapter();
      assert.equal(rows.length, 1);
      const [actual] = rows;
      assert.equal(actual.registration, expected);
      assert.equal(actual.registrationClosesBy, "2026-10-23T07:00:00.000Z");
      assert.equal(actual.date, "2026-10-24");
      assert.equal(actual.time, "4:00 PM");
      assert.equal(actual.endTime, "5:00 PM");
    }
  }
  assert.equal(midnightWindowFixture.window.window_end, "2026-10-23T00:00:00");
  assert.equal(midnightWindowFixture.window.status, "ENDED");
  assert.deepEqual(event, midnightWindowFixture.event);
});

test("library refresh checks whether a closed series still has an active waitlist", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-20T20:00:00-08:00") });
  const { fetchBiblioEvents } = await import("../generate-events.mjs");
  const event = {
    id: "6903916d2edc686d00f6348c",
    registrationClosed: true,
    isFull: false,
    numberWaitlistRegistered: 21,
    definition: {
      title: "Bridge Card Game",
      start: "2026-11-24T10:15",
      end: "2026-11-24T13:00",
      registrationInfo: {
        provider: "BIBLIO_EVENTS", scope: "ALL_REMAINING", cap: 16, waitlistEnabled: true,
      },
    },
  };
  t.mock.method(globalThis, "fetch", async (url) => {
    const request = new URL(url);
    assert.equal(request.hostname, "gateway.bibliocommons.com");
    return Response.json({ entities: { events: request.searchParams.get("page") === "1"
      ? { [event.id]: event } : {} } });
  });
  for (const status of ["ACTIVE", "ENDED"]) {
    const sjplWindowSnapshots = { [event.id]: { event: { status } } };
    const [row] = await fetchBiblioEvents("sjpl", "San Jose Public Library", () => "san-jose", { sjplWindowSnapshots });
    assert.equal(row.registration, status === "ACTIVE" ? "full" : "closed");
  }
});

test("Teens Reach volunteer meetings are Community events", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  const teenAudience = ["Teens, ages 12-18"];
  assert.equal(inferCategory(
    "Almaden Teens Reach Meeting",
    "Earn community service credit by helping with book displays and presenting children's programs.",
    "", "Almaden Library", teenAudience,
  ), "community");
  assert.equal(inferCategory(
    "Joyce Ellington Teens Reach Meeting",
    "Meet other teen volunteers and learn about library activities. New volunteers must attend a Teens Reach orientation.",
    "", "Joyce Ellington Library", teenAudience,
  ), "community");
  assert.equal(inferCategory(
    "Teens Reach",
    "Assist librarians with projects and earn community service hours in TeenHQ.",
    "Volunteer Opportunity", "King Library", teenAudience,
  ), "community");
  assert.equal(inferCategory(
    "Reading Buddies with Teens Reach",
    "Reading practice for children in grades K-3.",
    "", "Cambrian Library", ["Kids, ages 5-10"],
  ), "family");
});

test("Branch Buddy categories follow the session's advertised audience", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory("Branch Buddy Volunteering for Families", "Training and supplies are provided.", "", "King Library"), "family");
  assert.equal(inferCategory("Volunteer Away Your Fines as a Branch Buddy!", "Clean toys in the children's area.", "", "Bascom Library"), "community");
  assert.equal(inferCategory("Volunteer Away Your Fines", "Clean book covers and dust shelves. Training and supplies will be provided.", "", "Alviso Library"), "community");
});

test("the captured Halloween display survives both library adapters after its midnight opening", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-10-21T12:00:00Z") });
  const { fetchBiblioEvents, fetchScclEvents } = await import("../generate-events.mjs");
  const original = structuredClone(ongoingFixture);
  for (const library of ["sjpl", "sccl"]) {
    const event = structuredClone(ongoingFixture.event);
    if (library === "sccl") event.definition.branchLocationId = "SA";
    const cancelled = { ...event, id: "cancelled", definition: { ...event.definition, isCancelled: true } };
    t.mock.method(globalThis, "fetch", async () => Response.json({ entities: {
      ...ongoingFixture.entities,
      events: { [event.id]: event, cancelled },
    } }));
    const rows = library === "sjpl"
      ? await fetchBiblioEvents(library, "San Jose Public Library", () => "san-jose")
      : await fetchScclEvents();
    assert.equal(rows.length, 1, "the active display survives; the cancelled copy does not");
    const [actual] = rows;
    assert.equal(actual.id, `${library}-${event.id}`);
    assert.equal(actual.date, "2026-10-21");
    assert.equal(actual.startDate, "2026-10-21");
    assert.equal(actual.endDate, "2026-10-31");
    assert.equal(actual.time, null);
    assert.equal(actual.endTime, null);
    assert.equal(actual.ongoing, true);
    assert.equal(actual.cost, "free");
    assert.match(actual.description, /interactive display/);
  }
  assert.deepEqual(ongoingFixture, original);
});

test("date-only library runs include their closing day and expire on the next Pacific day", () => {
  const event = ongoingFixture.event;
  const fields = biblioEventOccurrence(event, new Date("2026-10-31T23:30:00-07:00")).fields;
  assert.equal(fields.date, "2026-10-31");
  assert.equal(fields.startDate, "2026-10-21");
  assert.equal(fields.endDate, "2026-10-31");
  assert.equal(fields.time, null);
  assert.equal(biblioEventOccurrence(event, new Date("2026-11-01T00:00:00-07:00")), null);
  assert.equal(biblioEventOccurrence(event, new Date("2026-11-01T01:30:00-08:00")), null);
});

test("library display windows preserve source dates across DST without reopening timed events", () => {
  const now = new Date("2027-03-14T12:00:00-07:00");
  const display = { start: "2027-03-13T17:00", end: "2027-03-14T17:00" };
  const fields = biblioEventOccurrence(display, now).fields;
  assert.equal(fields.ongoing, true, "a 23-hour span still crosses two Pacific dates");
  assert.equal(fields.date, "2027-03-14");
  assert.equal(fields.startDate, "2027-03-13");
  assert.equal(biblioEventOccurrence(display, new Date("2027-03-14T17:00:00-07:00")), null);
  assert.equal(biblioEventOccurrence({ start: "2027-03-14T10:00", end: "2027-03-14T13:00" }, now), null);
  assert.equal(biblioEventOccurrence({ start: "2027-03-13T20:00", end: "2027-03-14T01:00" }, now), null);
  assert.equal(biblioEventOccurrence({ start: "not a date", end: "2027-03-15" }, now), null);
  const future = biblioEventOccurrence({ start: "2027-03-15T10:00", end: "2027-03-15T11:00" }, now).fields;
  assert.equal(future.date, "2027-03-15");
  assert.equal(future.time, "10:00 AM");
  assert.equal(future.endTime, "11:00 AM");
  assert.equal(future.ongoing, undefined);
});

test("availability notices and Spanish appointments retain the organizer's attendance instructions", () => {
  for (const instructions of [
    "We're sorry, this event is full. Contact the librarian for a waitlist for future sessions.",
    "Por cita únicamente. Por favor contactar a la biblioteca para agendar su cita.",
  ]) {
    const actual = libraryEventDetails({ definition: { description: "A library program.",
      registrationInfo: { instructions: `<p>${instructions}</p>` } } });
    assert.equal(actual.attendanceNote, instructions);
  }
  const closure = "Registration is now closed. Please check back in January for our Spring Classes.";
  assert.equal(libraryEventDetails({ definition: { description: `<p>${closure}</p>` } }).attendanceNote, closure);
});

test("description cleanup keeps offline branch signup directions and drops bare signup links", async () => {
  const { polishDescription } = await import("../generate-events.mjs");
  const directions = "Call or stop by the Vineland Library to register in advance.";
  const { description } = libraryEventDetails({ definition: {
    description: "<p>Registration required.&nbsp;" + directions + "<strong>&nbsp;</strong></p><p>Register here.</p>",
  } });
  const result = polishDescription(description);
  assert.equal(result, "Registration required. " + directions);
  assert.equal(polishDescription(result), result);
  assert.equal(polishDescription("Space is limited. Register in advance."), "Space is limited.");
});

test("Edenvale volunteer signup preserves the confirmed phone number alongside check-in", () => {
  const getNote = (phone, provider) => libraryEventDetails({ definition: {
    description: "<p>Must arrive by 4:45 p.m. to sign in.</p><p>For more information, please call 408-808-3036.</p>",
    registrationInfo: { provider, instructions: "<p>To register, please call " + phone + "</p>" },
  } }).attendanceNote;
  const arrival = "Must arrive by 4:45 p.m. to sign in.";
  assert.equal(getNote("408-808-3036"), arrival + " To register, please call 408-808-3036.");
  assert.equal(getNote("408-808-3036", "BIBLIO_EVENTS"), arrival);
  assert.equal(getNote("408-555-0123", null), arrival);
});

test("King Library's off-site signup directions survive as an attendance note", () => {
  const signup = "To register, please call 408-808-2347 during library open hours or email anilu.padilla@sjlibrary.org";
  const registrationInfo = {
    provider: "EXTERNAL",
    instructions: "<p>Bring your card.</p><p><strong>" + signup + "</strong></p>",
  };
  const definition = { description: "<p>Help keep the library clean.</p>", registrationInfo };

  assert.deepEqual(libraryEventDetails({ definition }), {
    description: "Help keep the library clean.",
    attendanceNote: signup + ".",
  });
  assert.equal(libraryEventDetails({
    definition: { ...definition, registrationInfo: { ...registrationInfo, provider: "BIBLIO_EVENTS" } },
  }).attendanceNote, undefined);
});

test("Seven Trees directs ESL enrollment to the school and keeps the library number for questions", () => {
  const note = (school, signup = school, provider = "EXTERNAL") => libraryEventDetails({ definition: {
    description: `<p>Placement test and registration required.</p><ul><li>Call Overfelt Adult Education Center at ${school}</li><li>Call the library at (408) 808-3056</li></ul>`,
    registrationInfo: {
      provider,
      instructions: `<p>To register:&nbsp;<a>select a testing date</a> and <a>create an account</a> or call the school at ${signup}.</p><p>Para inscribirse: seleccione una fecha de examen.</p>`,
      instructionsToAttend: "Private instructions.",
    },
  } }).attendanceNote;
  for (const phone of ["(408) 254-8100", "(408) 555-0123"]) {
    assert.equal(note(phone), `To register, select a testing date and create an account, or call Overfelt Adult Education Center at ${phone}.`);
  }
  assert.equal(note("(408) 254-8100", "(408) 808-3056"), undefined);
  assert.equal(note("(408) 254-8100", "(408) 254-8100", "BIBLIO_EVENTS"), undefined);
});

test("external library signup keeps required placement tests and public Zoom invitation instructions", () => {
  const note = (instructions, provider = "EXTERNAL") => libraryEventDetails({ definition: {
    description: "Practice with a volunteer.",
    registrationInfo: { provider, instructions, instructionsToAttend: "Private meeting directions." },
  } }).attendanceNote;
  assert.equal(note("<p>A placement test is required.</p>"), "A placement test is required.");
  assert.equal(note("A placement test is not required."), undefined);
  assert.equal(note("A placement test is required for another class."), undefined);
  const invite = "Please email teacher@example.org to receive the Zoom invite.";
  const limit = "Registration is accepted on an ongoing basis as Zoom limits allow.";
  const instructions = "<p>Please email teacher@example.org&nbsp;to receive the Zoom invite. "
    + "Registration is accepted on an ongoing basis as Zoom limits&nbsp;allow.<br><br></p>";
  assert.equal(note(instructions), invite + " " + limit);
  assert.equal(note(invite.replace("teacher", "tutor")), invite.replace("teacher", "tutor"));
  assert.equal(note(limit), undefined);
  assert.equal(note(instructions, null), undefined);
  assert.equal(note("Please email teacher@example.org for school resources."), undefined);
});

test("book club signup and pickup survive as an attendance note without an online registration gate", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-21T12:00:00Z") });
  const { fetchScclEvents } = await import("../generate-events.mjs");
  const event = {
    id: "693755986724c63d00e5f0c1",
    definition: {
      title: "Science Fiction and Fantasy Book Club",
      branchLocationId: "MI",
      start: "2026-12-14T19:00",
      end: "2026-12-14T20:00",
      description: "<p>Join the book club!</p><p>Sign up and pick up a copy of <a>Parable of the Talents</a> by Octavia Butler. Read it before the meeting.</p>",
    },
  };
  t.mock.method(globalThis, "fetch", async () => Response.json({ entities: { events: { [event.id]: event } } }));
  const [row] = await fetchScclEvents();
  assert.equal(row.venue, "Milpitas Library");
  assert.equal(row.attendanceNote, "Sign up and pick up a copy of Parable of the Talents by Octavia Butler.");
  assert.equal(row.registration, undefined);
  assert.equal(row.registrationClosesBy, undefined);
});

test("book clubs keep reference desk signup separate from optional pickup and online booking", async () => {
  const { polishAttendanceNote } = await import("../generate-events.mjs");
  const { polishReviewedEventCopy } = await import("../../src/lib/south-bay/eventCopyEdits.mjs");
  const note = (description) => libraryEventDetails({ definition: { description } }).attendanceNote;
  const saratoga = "Sign up and pick up a copy at Saratoga Library's Adult Reference Desk.";
  for (const [signup, expected] of [
    ["Please visit the Adult Reference Desk at Saratoga Library to register and pick up a copy of the book.", saratoga],
    ["Drop by the Adult Reference Desk at Saratoga Library to sign up for the meeting and pick up a copy of the book.", saratoga],
    ["Please sign up in person beginning Tuesday, December 1st at the Cupertino Library Children's Reference Desk.",
      "In-person signup opens Tuesday, December 1, at the Cupertino Library Children's Reference Desk."],
    ["Register in-person at the Children's Reference Desk beginning December 1st.",
      "Register in person at the Children's Reference Desk beginning December 1."],
  ]) {
    const html = "<p>Join the book club!</p><p>" + signup.replace("Reference Desk", "<strong>Reference&nbsp;Desk</strong>") + "</p><p>Read the book first.</p>";
    const attendanceNote = polishAttendanceNote(note(html));
    assert.equal(attendanceNote, signup);
    const row = polishReviewedEventCopy({ source: "Santa Clara County Library", attendanceNote });
    assert.equal(row.attendanceNote, expected);
    assert.equal(row.registration, undefined);
  }
  assert.equal(note("Visit the Adult Reference Desk to pick up a copy."), undefined);
  assert.equal(note("Register online and pick up a copy at the Children's Reference Desk."), undefined);
  assert.equal(note("Sign up in person for email reminders."), undefined);
});

test("game names and museum-pass lesson topics do not become library admission instructions", () => {
  const games = "<p>We'll have a host of modern classics:</p><ul><li>Ticket to Ride</li><li>Catan</li></ul>";
  const museumPasses = "<ul><li>Using Discover &amp; Go to reserve free or reduced tickets to local museums and attractions</li></ul>";
  for (const description of [games, museumPasses]) {
    const details = libraryEventDetails({ definition: { description } });
    assert.equal(details.attendanceNote, undefined);
    assert.match(details.description, /Ticket to Ride|Discover & Go/);
  }
  const appointment = "By appointment only. One appointment per week per person.";
  assert.equal(libraryEventDetails({ description: `${museumPasses}<p>By appointment only.</p><p>One appointment per week per person.</p>` }).attendanceNote, appointment);
  assert.equal(libraryEventDetails({ description: "<p>One appointment per month per person.</p>" }).attendanceNote,
    "One appointment per month per person.");
  const tickets = "Play Ticket to Ride. Tickets available at the desk 30 minutes before the program starts.";
  assert.equal(libraryEventDetails({ description: `<p>${tickets}</p>` }).attendanceNote, tickets);
  assert.equal(libraryEventDetails({ description: `${games}<p>Free, with limited capacity. Tickets required.</p>` }).attendanceNote,
    "Free, with limited capacity. Tickets required.");
});
import { classifyAudienceAge } from "../../src/lib/south-bay/audienceAge.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { requiresAdvanceRegistration, requiresAttendanceConfirmation } from "../../src/lib/south-bay/eventFilters.mjs";
import { stripHtml } from "./event-html.mjs";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/library-attendance-2026-09-06.json", import.meta.url)));
const listFixture = JSON.parse(readFileSync(new URL("./fixtures/library-description-lists-2026-10-20.json", import.meta.url)));

test("real library HTML lists retain equipment, exception dates and attendance through ingestion", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-10-20T12:00:00Z") });
  const { fetchBiblioEvents, polishDescription } = await import("../generate-events.mjs");
  for (const { library, event } of listFixture.events) {
    const original = structuredClone(event);
    t.mock.method(globalThis, "fetch", async () => Response.json({ entities: {
      events: { [event.id]: event },
      locations: { [event.definition.branchLocationId]: { name: library === "paloalto" ? "Rinconada" : "Edenvale" } },
    } }));
    const [ingested] = await fetchBiblioEvents(library, "Fixture Library", () => library === "paloalto" ? "palo-alto" : "san-jose");
    const actual = polishDescription(ingested.description);
    assert.equal(ingested.id, `${library}-${event.id}`);
    assert.equal(ingested.url, `https://${library}.bibliocommons.com/events/${event.id}`);
    assert.equal(ingested.date, event.definition.start.slice(0, 10));
    assert.equal(ingested.time, library === "paloalto" ? "2:00 PM" : "4:00 PM");
    assert.equal(ingested.endTime, library === "paloalto" ? "4:00 PM" : "6:00 PM");
    assert.equal(ingested.cost, "free");
    if (library === "paloalto") {
      assert.match(actual, /How to Access: Check/);
      assert.match(actual, /What to Bring: Laptop; SD Card, Memory Card; USB Drive, Flash Drive or Memory Stick; External Hard Drive; Your Vintage Media!/);
      assert.match(actual, /a single two-hour appointment per week per person/);
      assert.match(actual, /Book@Rinconada/);
      assert.equal(ingested.registration, "appointment-only");
      assert.match(ingested.attendanceNote, /Space is limited!/);
    } else {
      assert.match(actual, /breaks: September 29th; November 3rd; November 24th\. Homework Club will end on November 17th/);
      assert.match(actual, /Tuesdays each week from 4:00 PM – 6:00 PM/);
      assert.match(actual, /No registration is required; however, Homework Club has a limited capacity/);
      assert.match(actual, /first-come, first-served/);
      assert.doesNotMatch(actual, /\u200B/);
      assert.equal(ingested.registration, undefined);
    }
    assert.equal(polishDescription(actual), actual);
    assert.deepEqual(event, original, "ingestion must not mutate source records");

    // Gateway HTML and the public page's entity-encoded HTML use one path.
    const decoded = event.definition.description.replaceAll("&lt;", "<").replaceAll("&gt;", ">");
    assert.equal(polishDescription(libraryEventDetails({ description: decoded }).description), actual);
    const shorter = { definition: { ...event.definition, description: "<p>New shorter source description. Appointment required.</p>" } };
    assert.equal(polishDescription(libraryEventDetails(shorter).description),
      "New shorter source description. Appointment required.");
  }
});

test("list extraction handles novel, nested and sentence items without changing ordinary HTML cleanup", () => {
  for (const [html, expected] of [
    ["<p>Bring</p><ul><li>Clay</li><li>Water</li></ul><p>Free. Ages 8+.</p>", "Bring: Clay; Water. Free. Ages 8+."],
    ["<ol><li><p>Arrive at 4:30 p.m.</p></li><li>Sign in.</li></ol>", "Arrive at 4:30 p.m. Sign in."],
    ["<p>Bring:</p><ul><li>Media<ul><li>SD card</li><li>USB drive</li></ul></li><li>Paper</li></ul>", "Bring: Media: SD card; USB drive. Paper."],
    ["<p>Use <strong>OpenAI</strong>. Bring your laptop.</p>", "Use OpenAI. Bring your laptop."],
    ["<ul><li>https://example.org/List?name=SDCard</li><li>Paper</li></ul>", "https://example.org/List?name=SDCard; Paper."],
  ]) {
    assert.equal(libraryEventDetails({ description: html }).description, expected);
  }
  assert.equal(stripHtml("<ul><li>Label one</li><li>Label two</li></ul>"), "Label one Label two");
});

test("normal library adapters preserve late attendance paragraphs and structured audiences", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-09-06T12:00:00Z") });
  const { fetchBiblioEvents } = await import("../generate-events.mjs");
  const { parseLibCalEvents, normalizePlaywrightEvent } = await import("../playwright-scrapers.mjs");
  t.mock.method(globalThis, "fetch", async (url) => {
    const data = String(url).includes("bibliocommons") ? fixture.bibliocommons : fixture.libcal;
    return new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
  });

  const [rawDerby] = await fetchBiblioEvents("sjpl", "San Jose Public Library", () => "san-jose");
  assert.equal(rawDerby.time, "2:00 PM");
  assert.match(rawDerby.description, /Elementary School Students 5 to 10/);
  assert.match(rawDerby.attendanceNote, /12 tickets.*30 minutes.*12:30 p\.m\./);
  assert.equal(classifyAudienceAge(rawDerby), "kids");
  const derby = applyVerifiedEventFacts(rawDerby);
  assert.equal(requiresAdvanceRegistration(derby), false);
  assert.equal(requiresAttendanceConfirmation(derby), true);
  assert.match(derby.attendanceNote, /confirm pickup timing/);
  assert.doesNotMatch(derby.description + derby.attendanceNote, /12:30|1:30/);

  const [scrapedNarcan] = parseLibCalEvents(fixture.libcal.results, capturedLosGatosLibrary, { today: "2026-09-06" });
  const narcan = normalizePlaywrightEvent(scrapedNarcan);
  assert.equal(narcan.address, "100 Villa Ave, Los Gatos, CA 95030", "use the library entrance rather than the civic center");
  assert.equal(narcan.id, "cbdd438d7fbe", "the occurrence ID must remain stable");
  assert.equal(narcan.time, "4:00 PM");
  assert.equal(narcan.endTime, "5:00 PM");
  assert.deepEqual(narcan.sourceAudiences, ["Adults"]);
  assert.equal(classifyAudienceAge(narcan), "adult");
  assert.match(narcan.description, /how to use Narcan/);
  assert.doesNotMatch(narcan.description, /<p>|&nbsp;/);
  // The audience fix belongs to the adapter, not just the September 6 override.
  assert.equal(classifyAudienceAge({ ...narcan, id: "next-occurrence", date: "2026-10-04" }), "adult");
});

test("LibCal's unopened required-registration category reaches the planner through the retained parser", async (t) => {
  const { parseLibCalEvents, normalizePlaywrightEvent } = await import("../playwright-scrapers.mjs");
  const date = new Date(Date.now() + 86400000).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const rows = [{
    id: 17286098, title: "Still Life Drawing @ NUMU", startdt: `${date} 12:00:00`, start: "12:00pm", end: "1:30pm",
    url: "https://losgatosca.libcal.com/event/17286098", location: "NUMU - 106 E. Main St",
    description: "Join our self-guided still life drawing sessions in NUMU's Flick Studio.",
    registration_enabled: false, in_person_registration: true,
    categories: "Adult, Class or Workshop, Registration Required", categories_arr: [{ name: "Registration Required" }],
  }];
  t.mock.method(globalThis, "fetch", () => { throw new Error("offline LibCal parser attempted a request"); });
  const [raw] = parseLibCalEvents(rows, capturedLosGatosLibrary, { today: date });
  const event = normalizePlaywrightEvent(raw);
  assert.equal(event.registration, "required");
  assert.equal(requiresAdvanceRegistration(event), true);
  assert.equal(event.date, date);
  assert.equal(event.time, "12:00 PM");
  assert.equal(event.endTime, "1:30 PM");
});

test("same-day tickets stay distinct from advance registration and ordinary drop-ins", () => {
  const details = libraryEventDetails({ definition: {
    description: "<p>Learn about cats.</p><p>Limited space; tickets at the Information Desk starting at 1 PM.</p>",
  } });
  assert.equal(details.attendanceNote, "Limited space; tickets at the Information Desk starting at 1 PM.");
  assert.equal(requiresAdvanceRegistration(details), false);
  assert.equal(requiresAttendanceConfirmation(details), false);
  assert.equal(libraryEventDetails({ description: "<p>Drop in for board games.</p>" }).attendanceNote, undefined);
});

test("Cambrian's first-five volunteer session keeps the deadline and waiver without marking it as advance signup", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-05T16:00:00Z") });
  const { fetchBiblioEvents } = await import("../generate-events.mjs");
  const event = {
    id: "6ada5b4e29c3d6003331c055",
    definition: {
      title: "Volunteer Away Your Fines: Special Time",
      start: "2026-12-09T17:00", end: "2026-12-09T18:00",
      branchLocationId: "12",
      description: [
        "<p>Help out at Cambrian Library.</p>",
        "<p>The event is limited to the first five participants.</p>",
        "<ul><li>Must arrive by 4:45 p.m. to sign in at the Information Desk</li>",
        "<li>Must sign a waiver (a parent signs for anyone under 18)</li>",
        "<li>Training and supplies are provided</li></ul>",
      ].join(""),
    },
  };
  t.mock.method(globalThis, "fetch", async () => Response.json({
    entities: { events: { [event.id]: event }, locations: { "12": { name: "Cambrian" } } },
  }));
  const [row] = await fetchBiblioEvents("sjpl", "San Jose Public Library", () => "san-jose");
  assert.equal(row.time, "5:00 PM");
  assert.equal(row.endTime, "6:00 PM");
  assert.equal(requiresAdvanceRegistration(row), false);
  assert.equal(requiresAttendanceConfirmation(row), false);
  assert.match(row.attendanceNote, /first five participants\./);
  assert.match(row.attendanceNote, /4:45 p\.m\. to sign in at the Information Desk\./);
  assert.match(row.attendanceNote, /waiver \(a parent signs for anyone under 18\)\./);
  assert.doesNotMatch(row.attendanceNote, /training|supplies/i);
});

test("optional appointments retain the drop-in availability caveat through library ingestion", async (t) => {
  // Captured from the October 21 Santa Teresa occurrence. Its unused booking
  // directions name a different branch; preserve only the access caveat.
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-10-19T14:00:00Z") });
  const { fetchBiblioEvents } = await import("../generate-events.mjs");
  const event = {
    id: "6a7b58a64cb69d003e201978",
    definition: {
      title: "One-On-One Tech Help (English or Tiếng Việt)",
      start: "2026-10-21T10:00", end: "2026-10-21T12:00",
      branchLocationId: "19",
      description: "<p>Free, No Registration Required</p>",
      registrationInfo: {
        provider: null, cap: null, maxSeats: null,
        instructions: "&lt;p&gt;&lt;strong&gt;Appointment recommended&lt;/strong&gt;. Drop-ins subject to availability.&lt;/p&gt;\n&lt;p&gt;To make an appointment, stop by the Vineland Library or call us at 408-808-3000.&lt;/p&gt;",
      },
    },
  };
  const original = structuredClone(event);
  t.mock.method(globalThis, "fetch", async () => Response.json({
    entities: { events: { [event.id]: event }, locations: { "19": { name: "Santa Teresa" } } },
  }));
  const [result] = await fetchBiblioEvents("sjpl", "San Jose Public Library", () => "san-jose");
  assert.equal(result.date, "2026-10-21");
  assert.equal(result.time, "10:00 AM");
  assert.equal(result.endTime, "12:00 PM");
  assert.equal(result.venue, "Santa Teresa Library");
  assert.equal(requiresAdvanceRegistration(result), false);
  assert.equal(result.registrationClosesBy, undefined);
  assert.equal(result.attendanceNote, "Drop-ins subject to availability.");
  assert.doesNotMatch(result.attendanceNote, /Vineland|408-808-3000|&lt;|<p>/);
  assert.deepEqual(event, original);
});

test("Campbell's tween campaigns keep the required first meeting on later event cards", () => {
  for (const day of [6, 13]) {
    const required = "Players must attend the January " + day + " meeting to register.";
    const description = "<p>Players must attend our January " + day + "th meeting in order to register, "
      + "as this is when we will be making our characters. Players are encouraged to attend all meetings.</p>";
    for (const copy of [description, required]) {
      const details = libraryEventDetails({ start: day === 6 ? "2027-01-20" : "2027-01-27", definition: { description: copy } });
      assert.equal(details.attendanceNote, required);
    }
  }
  for (const description of [
    "Players are encouraged to attend the January 6 meeting to register.",
    "Players must attend the January 6 meeting to register only if they missed orientation.",
    "Players must attend the January 6 meeting to learn the rules.",
  ]) assert.equal(libraryEventDetails({ description }).attendanceNote, undefined);
});

test("attendanceNote dedupes a ticket sentence repeated across paragraphs", () => {
  // SJPL After-School STEaM at Almaden (sjpl 6a73854af213992f00c9cfdd): the
  // series note and the week's own paragraph both open with the same two
  // sentences; the 2026-09-15 issue printed them twice in the listing meta.
  const description = [
    "<p>Drop in on Tuesday afternoons at 4:30 p.m. for a new STEaM adventure every week.</p>",
    "<p>Free, with limited capacity. Tickets will be distributed starting 60 minutes before the program.</p>",
    "<p>Sep 15 - Build a bridge. Free, with limited capacity. Tickets will be distributed starting 60 minutes before the program. Children younger than age 9 must be accompanied by an adult caregiver during this program.</p>",
  ].join("");
  const { attendanceNote } = libraryEventDetails({ definition: { description } });
  assert.equal(
    attendanceNote,
    "Free, with limited capacity. Tickets will be distributed starting 60 minutes before the program. Sep 15 - Build a bridge. Children younger than age 9 must be accompanied by an adult caregiver during this program.",
  );
});

test("library descriptions decode Latin named entities without dropping accents", () => {
  const { description } = libraryEventDetails({
    description: "<p>&iexcl;Prep&aacute;rate! &Uacute;nete a Jos&eacute; &amp; Pe&ntilde;a.</p>",
  });
  assert.equal(description, "\u00A1Prep\u00E1rate! \u00DAnete a Jos\u00E9 & Pe\u00F1a.");
});

test("Cookbook Club retains Swedish letters from the organizer's encoded recipe name", () => {
  // Los Gatos Library, October 28, 2026, event/17376578. Dropping these
  // entities changed the published food name from smörgåstårta to smrgstrta.
  assert.equal(libraryEventDetails({
    description: '<p>Think a Swedish <a href="https://en.wikipedia.org/wiki/Sm%C3%B6rg%C3%A5st%C3%A5rta">sm&ouml;rg&aring;st&aring;rta</a> or a savory hand pie.</p>',
  }).description, "Think a Swedish smörgåstårta or a savory hand pie.");
  assert.equal(libraryEventDetails({
    description: "<p>&Aring; &Auml; &Ouml; / &aring; &auml; &ouml; / sm&amp;ouml;rg&amp;aring;st&amp;aring;rta</p>",
  }).description, "Å Ä Ö / å ä ö / smörgåstårta");
});

test("inline email fragments retain visible contact text through ingestion", async () => {
  const { polishDescription } = await import("../generate-events.mjs");
  // The October 15 Hillview occurrence links only the first letter, to a
  // different person's mailto. Its visible text and structured contact agree.
  const { description } = libraryEventDetails({ definition: {
    description: '<p>Email Jin Luong at <a href="mailto:marlene.sanchez@sjlibrary.org">j</a>in.luong@sjlibrary.org.</p>',
  } });
  assert.match(description, /jin\.luong@sjlibrary\.org/);
  assert.doesNotMatch(description, /marlene|j in\.luong/);
  assert.match(polishDescription(description), /jin\.luong@sjlibrary\.org/);

  assert.equal(libraryEventDetails({
    description: '<p>Email <span>j</span><em>in</em>.luong@sjlibrary.org</p>',
  }).description, "Email jin.luong@sjlibrary.org");
  // Whitespace and separate blocks are evidence of separate words.
  assert.equal(libraryEventDetails({
    description: '<p>Ask <a>J</a> Smith at jin.luong@sjlibrary.org</p>',
  }).description, "Ask J Smith at jin.luong@sjlibrary.org");
  assert.equal(libraryEventDetails({
    description: '<p>Email <a>j</a> in.luong@sjlibrary.org</p>',
  }).description, "Email j in.luong@sjlibrary.org");
  assert.equal(libraryEventDetails({
    description: '<p>J</p><p>in.luong@sjlibrary.org</p>',
  }).description, "J in.luong@sjlibrary.org");
});

test("LibCal ingestion preserves a real exhausted occurrence through normalization", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-10-15T14:00:00Z") });
  const { parseLibCalEvents, normalizePlaywrightEvent } = await import("../playwright-scrapers.mjs");
  // Public Mountain View list row captured October 15; the occurrence page
  // independently confirms the date, farm location, and open waiting list.
  // Live collection is retired. Preserve this regression using mocked fetch
  // and a fixture host. No live LibCal source is registered.
  const capturedLibrary = {
    name: "Mountain View Public Library", city: "mountain-view",
    urls: ["https://library.example.test/calendar"],
    address: "585 Franklin St, Mountain View, CA 94041", onsiteLocations: [],
    offsiteAddresses: { "Deer Hollow Farm": "22500 Cristo Rey Dr, Cupertino, CA" },
  };
  const occurrence = {
    id: 16984474, title: "Deer Hollow Spooky Storytime",
    startdt: "2026-10-16 11:00:00", start: "11:00 am", end: "12:00 pm",
    location: "Offsite", online_event: false,
    url: "https://mountainview.libcal.com/event/16984474",
    description: "<p>Together with our friends at Deer Hollow Farm, our librarians will present a spooky-themed storytime at the farm with books, songs, and rhymes.</p><p>Meet us there: Deer Hollow Farm, 22500 Cristo Rey Dr., Cupertino</p>",
    registration_enabled: true,
    seats: 15, seatsleft: 0, seatsleft_multiple: false, waitlist: "Wait list",
    audiences: [{ name: "Preschoolers" }],
  };
  t.mock.method(globalThis, "fetch", () => { throw new Error("offline LibCal parser attempted a request"); });
  const [scraped] = parseLibCalEvents([occurrence], capturedLibrary, { today: "2026-10-15" });
  const event = normalizePlaywrightEvent(scraped);
  assert.equal(event.registration, "full");
  assert.equal(event.date, "2026-10-16");
  assert.equal(event.time, "11:00 AM");
  assert.equal(event.venue, "Deer Hollow Farm");
  // The adapter retains the publisher's city; the final importer resolves
  // the farm's Cupertino address separately.
  assert.equal(event.city, "mountain-view");
  assert.equal(event.url, occurrence.url);
  assert.equal(requiresAdvanceRegistration(event), true);
});

test("library coding workshops stay in Education when the project is a sports game", async () => {
  const { inferCategory } = await import("../generate-events.mjs");
  assert.equal(inferCategory(
    "Computer Science Education Week: Code Your Own Sports Game",
    "Explore coding and customize the speed and sounds of your game.",
    "",
    "Edenvale Library",
  ), "education");
});

test("the library's mock AMC 8 exam stays in education for its preteen audience", () => {
  const event = { definition: { title: "Mock AMC 8 Math Challenge", typeIds: ["academic"] } };
  const entities = { eventTypes: { academic: { name: "Academic Support & Homework Help" } } };
  assert.equal(libraryEventCategory(event, entities, "family"), "education");
  assert.equal(libraryEventCategory(event, { eventTypes: {} }, "family"), "family");
});
