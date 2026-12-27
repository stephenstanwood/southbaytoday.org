import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanTitle, fetchStanfordEvents, polishDescription } from "../generate-events.mjs";
import { isEventEditoriallySuppressed } from "../../src/lib/south-bay/eventAvailability.mjs";
import { parseDatePT } from "./dates.mjs";

// Stanford's Localist API returns ONE ROW PER OCCURRENCE. `first_date` and
// `last_date` bound the series; `event_instances[].event_instance.start` is the
// occurrence, and it is the only field with a Pacific offset and a clock time.
//
// The adapter read the occurrence off `first_date`, a bare calendar date, so
// `new Date()` resolved it to midnight UTC — the prior Pacific afternoon. Every
// timed Stanford event published a day early with a fabricated "5:00 PM" start
// (4:00 PM in winter) that no Stanford listing had ever claimed. Verified
// against events.stanford.edu on 2026-08-31: the Anne Wojcicki fireside chat is
// listed "Wednesday, September 2, 2026 / 12pm to 1pm PT" and was being
// published as Sep 1, 5:00 PM.

const PT = "America/Los_Angeles";
const dayPT = (offsetDays = 0) => {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString("en-CA", { timeZone: PT });
};

// These fixtures use relative dates, so their offset must follow that day's
// Pacific timezone. A fixed -07:00 moved every winter fixture one hour early.
const atPT = (day, clock) => parseDatePT(`${day}T${clock}`).toISOString();

function localistEvent(overrides = {}) {
  const { instances = [], ...rest } = overrides;
  return {
    event: {
      id: 1,
      title: "Untitled",
      description_text: "",
      location_name: "Cantor Arts Center",
      address: "328 Lomita Dr",
      free: false,
      experience: "inperson",
      localist_url: "https://events.stanford.edu/event/untitled",
      first_date: dayPT(1),
      last_date: dayPT(1),
      event_instances: instances.map((i) => ({ event_instance: i })),
      ...rest,
    },
  };
}

async function runWith(events) {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ events }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  try {
    return await fetchStanfordEvents();
  } finally {
    globalThis.fetch = original;
  }
}

test("Stanford recovers both clocks for a dated opening reception marked all-day", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-02T12:00:00Z") });
  const date = "2026-12-02";
  const posterExhibit = {
    title: "Exhibit of Student Posters on Religion in Anime and Manga",
    description_text: "Opening ReceptionWednesday, December 2, 2026\n\n10:30 am – 11:30 am\n\nEast Asia Library",
    location_name: "East Asia Library",
    first_date: date, last_date: date,
    instances: [{ start: atPT(date, "00:00:00"), all_day: true }],
  };
  const rows = await runWith([
    localistEvent(posterExhibit),
    localistEvent({ ...posterExhibit, id: 2, description_text: posterExhibit.description_text.replace("Wednesday, December 2", "Thursday, December 3") }),
    localistEvent({ ...posterExhibit, id: 3, description_text: posterExhibit.description_text.replace("11:30 am", "9:30 am") }),
  ]);
  assert.deepEqual(rows.map(event => [event.id, event.time, event.endTime, event.ongoing]), [
    [`stanford-1-${date}`, "10:30 AM", "11:30 AM", false],
  ]);
});

test("Stanford keeps affiliate-only social hours out of the public calendar", async () => {
  const tomorrow = dayPT(1);
  const event = {
    title: "Coffee and Card Making: Cards for Seniors",
    description_text: "Make cards for older adults. Open to all Stanford affiliates. Co-sponsored by Sarafan ChEM-H.",
    instances: [{ start: atPT(tomorrow, "09:00:00"), end: atPT(tomorrow, "11:00:00") }],
  };
  const rows = await runWith([
    localistEvent(event),
    localistEvent({ ...event, id: 2, title: "Coffee Hour", description_text: "Open to all Stanford affiliates." }),
    localistEvent({ ...event, id: 3, title: "Public Coffee Hour", description_text: "Drop in for coffee and cards." }),
    localistEvent({ ...event, id: 4, filters: { event_audience: [{ name: "Everyone" }] } }),
  ]);
  assert.deepEqual(rows.map(row => row.id), [`stanford-3-${tomorrow}`, `stanford-4-${tomorrow}`]);
});

test("Stanford public Zoom access does not advertise a campus-only physical room", async () => {
  const tomorrow = dayPT(1);
  const restricted = {
    title: "Public policy book talk", location_name: "Encina Hall",
    address: "616 Jane Stanford Way, Stanford, CA 94305",
    custom_fields: { restricted_to: "In-person attendance is limited to Stanford faculty, researchers, students, and staff." },
    filters: { event_audience: [{ name: "General Public" }, { name: "Everyone" }] },
    experience: "hybrid", stream_info: "Register for Zoom link: organizer registration page",
    instances: [{ start: atPT(tomorrow, "16:00:00"), end: atPT(tomorrow, "17:15:00") }],
  };
  const rows = await runWith([
    localistEvent({ ...restricted, id: 1 }),
    localistEvent({ ...restricted, id: 2, stream_info: null }),
    localistEvent({ ...restricted, id: 3, filters: {} }),
    localistEvent({ ...restricted, id: 4, custom_fields: {} }),
    localistEvent({ ...restricted, id: 5, experience: "inperson" }),
    localistEvent({ ...restricted, id: 6, filters: {}, stream_info: null,
      custom_fields: { restricted_to: restricted.custom_fields.restricted_to + " Members of the public are invited to participate via Zoom." } }),
    localistEvent({ ...restricted, id: 7, experience: "virtual", stream_info: null }),
  ]);
  assert.deepEqual(rows.map((row) => row.id), [1, 4, 6, 7].map((id) => `stanford-${id}-${tomorrow}`));
  for (const row of [rows[0], rows[2]]) {
    assert.equal(row.virtual, true);
    assert.equal(row.venue, "Online (Zoom)");
    assert.equal(row.address, "");
    assert.match(row.attendanceNote, /Public attendance is via Zoom/);
    assert.match(row.attendanceNote, /In-person attendance is limited to Stanford/);
    assert.equal(row.time, "4:00 PM");
    assert.equal(row.endTime, "5:15 PM");
  }
  assert.equal(rows[1].venue, "Encina Hall", "unrestricted hybrid access retains its physical venue");
  assert.equal(rows[1].virtual, undefined);
  assert.equal(rows[3].virtual, true, "an explicitly virtual occurrence does not require entry to the physical room");
});

test("Stanford preserves the published room and livestream for hybrid events", async () => {
  const tomorrow = dayPT(1);
  const hybrid = {
    title: "Stanford Energy Seminar",
    location_name: "Shriram Center",
    room_number: "104",
    address: "443 Via Ortega, Stanford, CA 94305",
    experience: "hybrid",
    stream_url: "https://stanford-pilot.hosted.panopto.com/Panopto/Pages/Viewer.aspx?id=0d919272-45f3-46b5-b8d2-b4c201778cba",
    instances: [{ start: atPT(tomorrow, "16:30:00") }],
  };
  const [event, namedRoom, onlineOnly, inPerson, noStream, noAddress] = await runWith([
    localistEvent({ ...hybrid, id: 1 }),
    localistEvent({ ...hybrid, id: 2, location_name: "Shriram Center, Room 104" }),
    localistEvent({ ...hybrid, id: 3, experience: "virtual" }),
    localistEvent({ ...hybrid, id: 4, experience: "inperson" }),
    localistEvent({ ...hybrid, id: 5, stream_url: "TBA" }),
    localistEvent({ ...hybrid, id: 6, address: "" }),
  ]);

  assert.equal(event.venue, "Shriram Center");
  assert.equal(event.address, hybrid.address);
  assert.equal(event.onlineUrl, hybrid.stream_url);
  assert.equal(event.virtual, undefined);
  assert.equal(event.attendanceNote, "Room 104. Livestream available through the event page.");
  assert.equal(namedRoom.venue, "Shriram Center, Room 104");
  assert.equal(namedRoom.attendanceNote, "Livestream available through the event page.");
  assert.equal(onlineOnly.venue, "Online");
  assert.equal(onlineOnly.address, "");
  assert.equal(onlineOnly.virtual, true);
  for (const row of [inPerson, noStream, noAddress]) assert.equal(row.onlineUrl, undefined);
});

test("Stanford's eWEAR listing preserves XR and limits the Zoom signup to online attendance", async () => {
  const title = "eWEAR Seminar: AI-XR Co-Scientist";
  const description = "The eWEAR seminar covers AI-XR research.";
  const streamUrl = "https://stanford.zoom.us/webinar/register/example";
  const [event] = await runWith([localistEvent({
    title,
    description_text: description,
    experience: "hybrid",
    location_name: "Spilker",
    room_number: "232",
    address: "348 Via Pueblo Mall, Stanford, CA 94305",
    stream_url: streamUrl,
    instances: [{ start: atPT(dayPT(1), "15:00:00") }],
  })]);
  assert.equal(cleanTitle(event.title), title);
  assert.equal(polishDescription(event.description), description);
  assert.equal(event.attendanceNote, "Room 232. Register through the event page to attend on Zoom.");
  assert.equal(event.onlineUrl, streamUrl);
  assert.equal(event.registration, undefined);
  assert.equal(event.virtual, undefined);
});

test("conditional free admission never masks published paid Localist ticket tiers", async () => {
  const tomorrow = dayPT(1);
  const instances = [{ start: atPT(tomorrow, "07:30:00") }];
  const costs = [
    { ticket_cost: "Free-$390", free: true },
    { ticket_cost: "$90-$390; free for Stanford affiliates", free: false },
    { ticket_cost: "Free (registration required)", free: false },
    { ticket_cost: "$0", free: false },
    { ticket_cost: "$15", free: false },
    { ticket_cost: "", free: false },
    { ticket_cost: "Free; ages 18+", free: false },
  ];
  const rows = await runWith(costs.map((cost, id) => localistEvent({ id: id + 1, instances, ...cost })));
  assert.deepEqual(rows.map((row) => row.cost), ["paid", "paid", "free", "free", "paid", null, "free"]);
});

test("Stanford keeps explicitly restricted audiences out of the public feed", async () => {
  const tomorrow = dayPT(1);
  const event = {
    title: "Professional Development Grand Rounds", location_name: "Li Ka Shing Center",
    experience: "hybrid", filters: {},
    instances: [{ start: atPT(tomorrow, "07:00:00"), end: atPT(tomorrow, "08:00:00") }],
  };
  const rows = await runWith([
    localistEvent({ ...event, id: 1, custom_fields: { restricted_to: "Department of Surgery" } }),
    localistEvent({ ...event, id: 2, filters: { event_audience: [{ name: "Everyone" }] } }),
    localistEvent({
      ...event, id: 3, title: "Economic Security and the New World Order", experience: "inperson",
      custom_fields: { restricted_to: "Stanford Community" },
    }),
  ]);
  assert.deepEqual(rows.map(row => row.id), [`stanford-2-${tomorrow}`]);
});

test("Stanford excludes the community-only Medicine Grand Rounds invitation", async () => {
  const tomorrow = dayPT(1);
  const event = {
    title: "Fireside Chat with Anne Wojcicki",
    location_name: "Assembly Hall",
    experience: "hybrid",
    description_text: "Stanford Department of Medicine would like to invite all Stanford community members to attend this instance of the Medicine Grand Rounds (MGR) series.",
    instances: [{ start: atPT(tomorrow, "12:00:00"), end: atPT(tomorrow, "13:00:00") }],
  };
  const rows = await runWith([
    localistEvent(event),
    localistEvent({ ...event, id: 2, filters: { event_audience: [{ name: "General Public" }] } }),
  ]);
  assert.deepEqual(rows.map(row => row.id), [`stanford-2-${tomorrow}`]);

  const retained = {
    source: "Stanford Events",
    title: event.title,
    date: "2026-12-16",
    url: "https://events.stanford.edu/event/fireside-chat-with-anne-wojcicki-7984",
  };
  assert.equal(isEventEditoriallySuppressed(retained), true);
  assert.equal(isEventEditoriallySuppressed({ ...retained, date: "2026-12-17" }), false);
  assert.equal(isEventEditoriallySuppressed({ ...retained, description: "Open to the public." }), false);
});

test("a retained Stanford row cannot republish the affiliate-only economic security talk", () => {
  const event = {
    source: "Stanford Events",
    title: "Economic Security and the New World Order",
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/economic-security-and-the-new-world-order",
  };
  assert.equal(isEventEditoriallySuppressed(event), true);
  assert.equal(isEventEditoriallySuppressed({ ...event, date: "2026-12-10" }), false);
});

test("Stanford excludes seminars whose full description restricts the audience", async () => {
  const tomorrow = dayPT(1);
  const event = {
    title: "Two researchers discuss their work",
    instances: [{ start: atPT(tomorrow, "12:00:00"), end: atPT(tomorrow, "13:00:00") }],
    description_text: "The series features talks and discussion. These seminars are not streamed/recorded and are only open to members of the Stanford community.",
  };
  const rows = await runWith([
    localistEvent(event),
    localistEvent({ ...event, id: 2, description_text: "These seminars are open to everyone." }),
  ]);
  assert.deepEqual(rows.map(row => row.id), [`stanford-2-${tomorrow}`]);
});

test("the December 7 seminar stays unpublished when a retained row omits eligibility", () => {
  const event = {
    source: "Stanford Events",
    title: "Jian Xiong and Fei Deng",
    date: "2026-12-07",
    url: "https://events.stanford.edu/event/jian-xiong-and-fei-deng",
  };
  assert.equal(isEventEditoriallySuppressed(event), true);
  assert.equal(isEventEditoriallySuppressed({ ...event, date: "2027-01-04" }), false);
});

test("Stanford visitor ID requirements survive a short display excerpt", async () => {
  const tomorrow = dayPT(1);
  const [event] = await runWith([localistEvent({
    title: "Branner Library Book & Map Exhibit - Water in the West",
    location_name: "Mitchell Earth Sciences", instances: [{ start: atPT(tomorrow, "10:00:00") }],
    description_text: "Explore water resources in California. ".repeat(15)
      + "A current Stanford ID is needed to enter the library, visitors must present a valid, physical government-issued photo ID to sign-in at the front desk.",
  })]);
  assert.match(event.attendanceNote, /physical government-issued photo ID/);
  assert.doesNotMatch(event.description, /photo ID/, "the note is read before truncation");
});

test("Stanford retains a current full-capacity notice before display truncation", async () => {
  const tomorrow = dayPT(1);
  const instances = [{ start: atPT(tomorrow, "12:00:00"), end: atPT(tomorrow, "13:15:00") }];
  const introduction = "A public talk about international affairs. ".repeat(12);
  const rows = await runWith([
    localistEvent({ id: 1, title: "After Fission", instances,
      description_text: introduction + "Registration is at full capacity. Check the organizer for updates." }),
    localistEvent({ id: 2, instances,
      description_text: "If registration is at full capacity, check another session." }),
  ]);
  assert.equal(rows[0].registration, "full");
  assert.equal(rows[0].time, "12:00 PM");
  assert.equal(rows[0].endTime, "1:15 PM");
  assert.equal(rows[0].cost, null, "capacity does not establish admission price");
  assert.equal(rows[1].registration, undefined);
});

test("Stanford preserves a registration-only instruction after the display excerpt", async () => {
  const tomorrow = dayPT(1);
  const instances = [{ start: atPT(tomorrow, "18:00:00") }];
  const introduction = "Look through the telescopes at the student observatory. ".repeat(6);
  const required = "This event is free, open to everyone, and by registration only.";
  const rows = await runWith([
    localistEvent({ id: 1, instances, description_text: introduction + required }),
    localistEvent({ id: 2, instances, description_text: introduction + "Registration is optional." }),
    localistEvent({ id: 3, instances, description_text: introduction + required + " Registration is at full capacity." }),
  ]);

  assert.equal(rows[0].registration, "required");
  assert.equal(rows[0].attendanceNote, required);
  assert.doesNotMatch(rows[0].description, /by registration only/);
  assert.equal(rows[1].registration, undefined);
  assert.equal(rows[2].registration, "full");
});

test("Stanford reads current capacity and closure notices from the organizer's banner", async () => {
  // The Nov 17 Estonia talk's live page and exact Localist record put this
  // notice in custom_fields.banner_text, outside the description.
  const tomorrow = dayPT(1);
  const instances = [{ start: atPT(tomorrow, "12:00:00"), end: atPT(tomorrow, "13:00:00") }];
  const notice = "This event is at capacity. Registration form has been closed.";
  const banners = [
    notice,
    "Registration form has been closed.",
    "Registration has reopened; seats are available.",
    "If this event is at capacity, check back for another session.",
    "Last year's event was at capacity.",
    "",
  ];
  const rows = await runWith(banners.map((banner_text, index) => localistEvent({
    id: index + 1, instances, description_text: "A public talk.",
    custom_fields: { banner_text },
  })));
  assert.equal(rows[0].registration, "full");
  assert.equal(rows[0].attendanceNote, notice);
  assert.equal(rows[1].registration, "closed");
  assert.equal(rows[1].attendanceNote, banners[1]);
  for (const row of rows.slice(2)) {
    assert.equal(row.registration, undefined, "reopening, hypothetical and historical banners cannot close attendance");
    assert.equal(row.attendanceNote, undefined);
  }
  for (const row of rows) {
    assert.equal(row.time, "12:00 PM");
    assert.equal(row.endTime, "1:00 PM");
    assert.equal(row.cost, null);
  }
});

test("Stanford preserves the food and lecture schedule after the display excerpt", async () => {
  // Nov 16 Grand Rounds starts food service at 5; the lecture starts at 5:15.
  const tomorrow = dayPT(1);
  const schedule = "Food served from 5:00 p.m.; lecture 5:15–6:00 p.m.";
  const instances = [{ start: atPT(tomorrow, "17:00:00"), end: atPT(tomorrow, "18:00:00") }];
  const [event, ordinary] = await runWith([
    localistEvent({ id: 1, instances, description_text: "A public lecture. ".repeat(25) + schedule }),
    localistEvent({ id: 2, instances, description_text: "A public lecture." }),
  ]);
  assert.equal(event.attendanceNote, schedule);
  assert.equal(event.time, "5:00 PM", "the event window still begins with food service");
  assert.equal(event.endTime, "6:00 PM");
  assert.equal(event.cost, null, "food service does not establish admission price");
  assert.equal(ordinary.attendanceNote, undefined);
});

test("Stanford preserves a closed-RSVP notice beyond the excerpt and accepts a later reopening", async () => {
  const tomorrow = dayPT(1);
  const instances = [{ start: atPT(tomorrow, "12:00:00"), end: atPT(tomorrow, "13:30:00") }];
  const introduction = 'Join the Asian American Research Center at Stanford for this free public book launch. '.repeat(12);
  const notice = "Due to room capacity limits, we can no longer accept RSVPs.";
  const [closed] = await runWith([localistEvent({
    title: "For the Next Generation", instances, free: true,
    description_text: introduction + "Co-sponsored by the Asian American Activities Center (A3C) and Asian American Studies Program\n\n \n\n"
      + notice + " Thank you for your interest!",
  })]);
  assert.equal(closed.registration, "closed");
  assert.equal(closed.attendanceNote, notice);
  assert.doesNotMatch(closed.description, /no longer accept/);
  assert.equal(closed.cost, "free");
  assert.equal(closed.time, "12:00 PM");
  assert.equal(closed.endTime, "1:30 PM");
  const [html] = await runWith([localistEvent({
    title: closed.title, instances, free: true, description_text: "",
    description: `<p>${introduction}</p><p>Co-sponsored by the Asian American Studies Program</p><p>${notice}</p>`,
  })]);
  assert.equal(html.registration, "closed");
  assert.equal(html.attendanceNote, notice);
  for (const description_text of [
    introduction + "Registration is open again. Please RSVP.",
    introduction + "If we can no longer accept RSVPs, check another session.",
    introduction + "If\nwe can no longer accept RSVPs.",
    introduction + "If<br>we can no longer accept RSVPs.",
  ]) {
    const [open] = await runWith([localistEvent({ title: closed.title, instances, free: true, description_text })]);
    assert.equal(open.registration, undefined);
    assert.equal(open.attendanceNote, undefined);
  }
});

test("Stanford's Class/Seminar format outranks an industrial park in the subject", async () => {
  // The October 26 Constructing Utopias listing declares Class/Seminar.
  // Its reference to Suzhou Industrial Park does not make it an outdoor trip.
  const tomorrow = dayPT(1);
  const [event] = await runWith([
    localistEvent({
      title: "Constructing Utopias: China's New Town Movement in the 21st Century",
      location_name: "Encina Hall",
      description_text: "This talk examines four decades of Chinese urbanization. Case studies include the Suzhou Industrial Park and prototypical eco-cities.",
      filters: { event_types: [{ name: "Class/Seminar" }] },
      instances: [{ start: atPT(tomorrow, "12:00:00"), end: atPT(tomorrow, "13:30:00") }],
    }),
  ]);
  assert.equal(event.category, "education");
  assert.equal(event.time, "12:00 PM");
  assert.equal(event.endTime, "1:30 PM");
});

test("Stanford's declared lecture format outranks children mentioned in the topic", async () => {
  const tomorrow = dayPT(1);
  const [event] = await runWith([
    localistEvent({
      id: 53745818123158,
      title: 'Universal Human Psychology, "Bani Adam," and Our Omnicultural Future',
      description_text: "Bani Adam literally means the children of Adam. The poem describes the interconnected nature of humankind.",
      location_name: "In person at Stanford",
      filters: { event_types: [{ name: "Lecture/Presentation/Talk" }] },
      instances: [{ start: atPT(tomorrow, "18:30:00"), end: atPT(tomorrow, "20:00:00") }],
    }),
  ]);
  assert.equal(event.category, "education");
  assert.equal(event.kidFriendly, false);
});

test("Stanford's lecture tag identifies a book talk even when the heading lists only the author and title", async () => {
  const talk = {
    title: "Carlos Alonso Nugent, Imagined Environments: The Making of the Borderlands",
    location_name: "Building 360",
    instances: [{ start: atPT(dayPT(1), "12:00:00") }],
  };
  const [lecture, untyped, exhibit] = await runWith([
    localistEvent({ ...talk, filters: { event_types: [{ name: "Lecture/Presentation/Talk" }] } }),
    localistEvent({ ...talk, id: 2 }),
    localistEvent({ ...talk, id: 3, filters: { event_types: [{ name: "Exhibition" }] } }),
  ]);
  assert.equal(lecture.category, "education");
  assert.equal(untyped.category, "community");
  assert.equal(exhibit.category, "arts");
});

test("Stanford speaker names and STEER survive repeated title and description cleanup", () => {
  const title = "Democracy and Disagreement: Campaign Finance with Burt Neuborne and Eugene Voloch";
  assert.equal(cleanTitle(cleanTitle(title)), title.replace("Voloch", "Volokh"));
  const seminar = "Stanford Energy Seminar | OpenEnergy: Modeling the Battery Value Chain from Minerals to Megawatts | Nicholas Siemons, STEER";
  assert.equal(cleanTitle(cleanTitle(seminar)), seminar);
  assert.equal(polishDescription("Nicholas Siemons, Stanford STEER."), "Nicholas Siemons, Stanford STEER.");
  assert.equal(cleanTitle("How to Steer a Boat"), "How to Steer a Boat");
});

test("Stanford lectures retain arts topics and an untyped storytime retains its audience", async () => {
  const tomorrow = dayPT(1);
  const instances = [{ start: atPT(tomorrow, "13:00:00") }];
  const events = await runWith([
    localistEvent({
      id: 1, title: "Tangling the Digital: Weaving, Printmaking, Computing",
      location_name: "McMurtry Building", description_text: "A fireside chat exploring printmaking and visual art.",
      filters: { event_types: [{ name: "Lecture/Presentation/Talk" }] }, instances,
    }),
    localistEvent({ id: 2, title: "Family Storytime", location_name: "Library", instances }),
  ]);
  assert.deepEqual(events.map((event) => event.category), ["arts", "family"]);
});

test("Stanford's public affairs and religion talks stay educational when the body mentions art", async () => {
  const tomorrow = dayPT(1);
  const instances = [{ start: atPT(tomorrow, "13:00:00") }];
  const lecture = [{ name: "Lecture/Presentation/Talk" }];
  const events = await runWith([
    localistEvent({
      id: 1, title: "Undying Dissent in Tehran", location_name: "In person at Stanford",
      description_text: "The speakers discuss recent protests using material from an archive room.",
      filters: { event_types: lecture, event_subject: [{ name: "International Affairs" }] },
      instances,
    }),
    localistEvent({
      id: 2, title: "Nest Upon Nest", location_name: "Encina Commons",
      description_text: "A talk on religion and political participation. The speaker's biography mentions poetry, cinema, and visual art.",
      filters: { event_types: lecture, event_subject: [{ name: "Religion/Spirituality" }] },
      instances,
    }),
    localistEvent({
      id: 3, title: "Reading the City", location_name: "Encina Commons",
      description_text: "The speaker discusses a collection of street photography.",
      filters: { event_types: lecture, event_subject: [{ name: "International Affairs" }, { name: "Arts" }] },
      instances,
    }),
  ]);
  assert.deepEqual(events.map((event) => event.category), ["education", "education", "arts"]);
});

test("Stanford clinic eligibility outranks Everyone metadata before description truncation", async () => {
  const tomorrow = dayPT(1);
  const clinic = {
    title: "EH&S: Flu & COVID-19 Vaccination Clinic",
    location_name: "484 Oak Road, Stanford, CA 94305",
    address: "484 Oak Road, Stanford, CA 94305",
    filters: { event_audience: [{ name: "Everyone" }] },
    instances: [{ start: atPT(tomorrow, "09:00:00"), end: atPT(tomorrow, "14:00:00") }],
  };
  // The October 27 page puts its eligibility section after the introductory
  // paragraph. Checking the shortened display description loses that evidence.
  const introduction = "Join an upcoming campus vaccination clinic this autumn. ".repeat(8);
  const restricted = introduction + "Who is Eligible? All students, faculty, staff, postdocs, retirees, and campus affiliates are welcome to participate.";
  const events = await runWith([
    localistEvent({ ...clinic, id: 1, description_text: restricted }),
    localistEvent({ ...clinic, id: 2, description_text: introduction + "Who is Eligible? Everyone in the general public is welcome." }),
    localistEvent({ ...clinic, id: 3, title: "Community Immunization Research Lecture", description_text: restricted }),
    // The October 29 Page Mill clinic has the same eligibility section,
    // without any audience metadata. Its location prefix must not bypass it.
    localistEvent({ ...clinic, id: 4, title: "Page Mill: Flu & COVID-19 Vaccination Clinic",
      filters: {}, description_text: restricted }),
    localistEvent({ ...clinic, id: 5, title: "Page Mill: Flu & COVID-19 Vaccination Clinic",
      description_text: introduction + "Who is Eligible? Everyone in the general public is welcome." }),
  ]);
  assert.deepEqual(events.map((event) => event.id), [2, 3, 5].map((id) => `stanford-${id}-${tomorrow}`));
});

test("Stanford room entry instructions outrank Everyone for a physical destination", async () => {
  const tomorrow = dayPT(1);
  const common = {
    title: "Public Seminar", location_name: "Building 120, McClatchy Hall, Main Quad",
    filters: { event_audience: [{ name: "Everyone" }] },
    description_text: "A public seminar with lunch for Stanford affiliates beforehand.",
    instances: [{ start: atPT(tomorrow, "12:00:00") }],
  };
  const room = "Studio S40 - bring your Stanford ID card/mobile ID to enter the building";
  const events = await runWith([
    localistEvent({ ...common, id: 1, room_number: room }),
    localistEvent({ ...common, id: 2, room_number: room, experience: "hybrid" }),
    localistEvent({ ...common, id: 3, room_number: room, experience: "virtual" }),
    localistEvent({ ...common, id: 4, room_number: "Studio S40; no Stanford ID required" }),
    localistEvent({ ...common, id: 5, room_number: "Studio S40" }),
  ]);
  assert.deepEqual(events.map((event) => event.id), [3, 4, 5].map((id) => `stanford-${id}-${tomorrow}`));
  assert.equal(events[0].virtual, true, "online access does not require building entry");
});

test("the dated Stanford ID restriction also withholds stale physical copies", () => {
  const stale = {
    title: "Australia's new social media legislation: the world is watching",
    venue: "Building 120, McClatchy Hall, Main Quad", date: "2026-10-27",
    description: "A public seminar.",
  };
  assert.equal(isEventEditoriallySuppressed(stale), true);
  for (const other of [
    { ...stale, virtual: true }, { ...stale, date: "2027-10-27" },
    { ...stale, title: "Another seminar" }, { ...stale, venue: "Another venue" },
  ]) assert.equal(isEventEditoriallySuppressed(other), false);
});

test("a dated event takes its day and clock from the occurrence, not first_date", async () => {
  const tomorrow = dayPT(1);
  const [event] = await runWith([
    localistEvent({
      id: 53809380678267,
      title: "Fireside Chat with Anne Wojcicki",
      first_date: tomorrow,
      last_date: tomorrow,
      instances: [{ start: atPT(tomorrow, "12:00:00"), end: atPT(tomorrow, "13:00:00") }],
    }),
  ]);
  assert.equal(event.date, tomorrow, "must not land a day early");
  assert.equal(event.time, "12:00 PM");
  assert.equal(event.endTime, "1:00 PM");
  assert.equal(event.ongoing, false);
});

test("off-site Stanford events are filtered before spending the source's local-event cap", async () => {
  const tomorrow = dayPT(1);
  const instances = [{ start: atPT(tomorrow, "18:00:00"), end: atPT(tomorrow, "19:15:00") }];
  const offsite = {
    title: "Coral Bleaching Recovery with the Help of Healthy Corals",
    location_name: "Hopkins Marine Station",
    address: "120 Ocean View Blvd Pacific Grove, CA 93950", instances,
  };
  const events = await runWith([
    localistEvent({ id: 1, instances }),
    localistEvent({ ...offsite, id: 2, experience: "inperson" }),
    localistEvent({ ...offsite, id: 3, experience: "hybrid" }),
    localistEvent({ ...offsite, id: 4, experience: "virtual" }),
    localistEvent({ ...offsite, id: 5, title: "Field Trip to Hopkins Marine Station" }),
  ]);
  assert.deepEqual(events.map((e) => e.id), [1, 4, 5].map((id) => `stanford-${id}-${tomorrow}`));
  assert.equal(events[1].virtual, true, "an online-only event has no physical destination");
});

test("an all-day occurrence keeps a null time instead of inventing one", async () => {
  // The old bug's signature was a wall of identical "5:00 PM" starts — the
  // Pacific rendering of midnight UTC. No time is the honest answer here, and
  // the publish gate drops timeless non-ongoing rows on purpose.
  const tomorrow = dayPT(1);
  const [event] = await runWith([
    localistEvent({
      id: 7,
      title: "Labor Day Facility Hours",
      first_date: tomorrow,
      last_date: tomorrow,
      instances: [{ start: atPT(tomorrow, "00:00:00"), end: null }],
    }),
  ]);
  assert.equal(event.date, tomorrow);
  assert.equal(event.time, null);
});

test("each occurrence of a series gets its own dated card", async () => {
  // One Localist id covers every session, so an unscoped id collapsed Tuesday's
  // counseling slot and Wednesday's into a single card.
  const events = await runWith([
    localistEvent({
      id: 42,
      title: "Financial Counseling with Fidelity",
      first_date: dayPT(1),
      last_date: dayPT(2),
      instances: [{ start: atPT(dayPT(1), "08:00:00"), end: atPT(dayPT(1), "17:00:00") }],
    }),
    localistEvent({
      id: 42,
      title: "Financial Counseling with Fidelity",
      first_date: dayPT(1),
      last_date: dayPT(2),
      instances: [{ start: atPT(dayPT(2), "08:00:00"), end: atPT(dayPT(2), "17:00:00") }],
    }),
  ]);
  assert.equal(events.length, 2);
  assert.deepEqual(events.map((e) => e.date), [dayPT(1), dayPT(2)]);
  assert.equal(new Set(events.map((e) => e.id)).size, 2, "ids must not collide across days");
});

test("an exhibit open today anchors to today, clock-free, once", async () => {
  // Localist lists an open run once per day it is open. All of those rows
  // collapse to the same card, and Stanford is capped at 30 events off a
  // date-sorted list — leaving the duplicates in spends the whole budget on
  // one exhibit before a single dated event is read.
  const events = await runWith([
    localistEvent({
      id: 99,
      title: "In Focus: Asian American Art from the Collection",
      description_text: "An exhibition drawn from the Cantor collection.",
      first_date: dayPT(-30),
      last_date: dayPT(30),
      instances: [{ start: atPT(dayPT(0), "11:00:00"), end: atPT(dayPT(0), "18:00:00") }],
    }),
    localistEvent({
      id: 99,
      title: "In Focus: Asian American Art from the Collection",
      description_text: "An exhibition drawn from the Cantor collection.",
      first_date: dayPT(-30),
      last_date: dayPT(30),
      instances: [{ start: atPT(dayPT(1), "11:00:00"), end: atPT(dayPT(1), "18:00:00") }],
    }),
  ]);
  assert.equal(events.length, 1, "an open run is one card, not one per open day");
  assert.equal(events[0].ongoing, true);
  assert.equal(events[0].date, dayPT(0));
  assert.equal(events[0].startDate, dayPT(-30));
  assert.equal(events[0].endDate, dayPT(30));
  assert.equal(events[0].time, null, "an exhibition does not start at a clock time");
  assert.equal(events[0].id, "stanford-99", "a run keeps a stable id as it re-anchors each day");
});

test("a multi-day series that is not an exhibit stays a set of dated sessions", async () => {
  const events = await runWith([
    localistEvent({
      id: 5,
      title: "Empowered Relief Instructor Certification",
      description_text: "A certification course for clinicians.",
      first_date: dayPT(-3),
      last_date: dayPT(3),
      instances: [{ start: atPT(dayPT(1), "08:30:00"), end: atPT(dayPT(1), "16:30:00") }],
    }),
  ]);
  assert.equal(events[0].ongoing, false);
  assert.equal(events[0].date, dayPT(1));
  assert.equal(events[0].time, "8:30 AM");
  assert.equal(events[0].startDate, undefined);
  assert.equal(events[0].endDate, undefined);
});

test("museum drawing sessions and public tours keep their published occurrences and clocks", async () => {
  // Both current Stanford listings have year-long series bounds and mention
  // galleries/collections. Their actual programs are timed, not daily exhibits.
  const tomorrow = dayPT(1);
  const events = await runWith([
    localistEvent({
      id: 50967994153103,
      title: "Drop-In Drawing @ The Anderson",
      description_text: "Drop-In Drawing happens every 2nd and 4th Friday. Sketch your way through the galleries.",
      location_name: "Anderson Collection",
      first_date: dayPT(-30), last_date: dayPT(300),
      instances: [{ start: atPT(tomorrow, "12:00:00"), end: atPT(tomorrow, "13:00:00") }],
    }),
    localistEvent({
      id: 53694822395653,
      title: "Public Tour | Auguste Rodin",
      description_text: "Join us for a tour of our indoor and outdoor Rodin Sculptures! Our collection spans three galleries.",
      first_date: dayPT(-30), last_date: dayPT(300),
      instances: [{ start: atPT(tomorrow, "11:30:00"), end: atPT(tomorrow, "12:30:00") }],
    }),
  ]);
  assert.deepEqual(events.map(({ id, date, time, endTime, ongoing }) => ({ id, date, time, endTime, ongoing })), [
    { id: `stanford-50967994153103-${tomorrow}`, date: tomorrow, time: "12:00 PM", endTime: "1:00 PM", ongoing: false },
    { id: `stanford-53694822395653-${tomorrow}`, date: tomorrow, time: "11:30 AM", endTime: "12:30 PM", ongoing: false },
  ]);
});

test("a gallery program with only a past occurrence is not kept alive by its series bounds", async () => {
  const events = await runWith([
    localistEvent({
      title: "Public Tour | Auguste Rodin",
      description_text: "Explore the sculpture collection with a guide.",
      first_date: dayPT(-30), last_date: dayPT(300),
      instances: [{ start: atPT(dayPT(-1), "11:30:00"), end: atPT(dayPT(-1), "12:30:00") }],
    }),
  ]);
  assert.deepEqual(events, []);
});

test("gallery conversations keep each scheduled session rather than the exhibition's run", async () => {
  // Stanford's JANE! page lists 2–3 PM conversations on specific dates. Its
  // October–January series bounds and exhibition copy do not make it on view.
  const tomorrow = dayPT(1);
  const nextDay = dayPT(2);
  const program = {
    id: 53818764048938,
    title: "Gallery Conversations | JANE!",
    description_text: "Join us for casual in-gallery conversations in our special exhibition, JANE!, facilitated by our Museum Engagement Guides.",
    first_date: dayPT(-20), last_date: dayPT(73),
    filters: { event_types: [{ name: "Tour" }] },
  };
  const events = await runWith([dayPT(-1), tomorrow, nextDay].map((date) =>
    localistEvent({
      ...program,
      instances: [{ start: atPT(date, "14:00:00"), end: atPT(date, "15:00:00") }],
    }),
  ));
  assert.deepEqual(events.map(({ id, date, time, endTime, ongoing }) => ({ id, date, time, endTime, ongoing })), [
    { id: `stanford-53818764048938-${tomorrow}`, date: tomorrow, time: "2:00 PM", endTime: "3:00 PM", ongoing: false },
    { id: `stanford-53818764048938-${nextDay}`, date: nextDay, time: "2:00 PM", endTime: "3:00 PM", ongoing: false },
  ]);
});

test("an exhibition using tour figuratively in its name remains an ongoing exhibit", async () => {
  const [event] = await runWith([
    localistEvent({
      title: "Something Sensational to Read: A Tour of Silicon Valley LGBTQ+ Publications, 1950 to Today",
      description_text: "An exhibit of newspapers, magazines, and other community publications.",
      location_name: "Library",
      first_date: dayPT(-30), last_date: dayPT(30),
      instances: [{ start: atPT(dayPT(0), "00:00:00") }],
    }),
  ]);
  assert.equal(event.ongoing, true);
  assert.equal(event.date, dayPT(0));
  assert.equal(event.time, null);
});

test("an occurrence that has already happened is dropped", async () => {
  const events = await runWith([
    localistEvent({
      id: 6,
      title: "Department Meeting",
      first_date: dayPT(-2),
      last_date: dayPT(-2),
      instances: [{ start: atPT(dayPT(-2), "07:00:00"), end: atPT(dayPT(-2), "08:00:00") }],
    }),
  ]);
  assert.deepEqual(events, []);
});

test("a closed exhibit does not linger as ongoing", async () => {
  const events = await runWith([
    localistEvent({
      id: 8,
      title: "Summer Group Exhibition",
      description_text: "Works by regional artists.",
      first_date: dayPT(-60),
      last_date: dayPT(-2),
      instances: [{ start: atPT(dayPT(-2), "10:00:00"), end: atPT(dayPT(-2), "17:00:00") }],
    }),
  ]);
  assert.deepEqual(events, []);
});
