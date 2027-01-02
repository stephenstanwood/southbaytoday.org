// Occurrence-specific corrections verified against first-party sources.
// Keep these upstream of blurb resolution so nightly refreshes cannot restore
// a sparse aggregator record or its previously invented cached copy.
// Evidence: docs/qa/2026-09-05-newsletter.md, 2026-09-06-newsletter.md, and
// 2026-09-08-newsletter.md.
import { CDM_CLOSURES, cdmRinkSchedule } from "./cdmSchedule.mjs";
import { declaredRegistrationAvailability, REGISTRATION_APPOINTMENT, REGISTRATION_CLOSED, REGISTRATION_FULL, REGISTRATION_NONE, REGISTRATION_REQUIRED, requiresSevenTreesVolunteerSignup, walkUpSupportedByEventText } from "./eventFilters.mjs";

// The visitor page and organizer flyer give the open dates inside December 21–31.
// https://historysanjose.org/plan-your-visit/history-park/
export const WELCOME_IN_WINTER_2026_DATES = [
  "2026-12-21", "2026-12-22", "2026-12-23",
  "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31",
];

const ART_MAKING_ACTIVITY = /\b(?:(?:make|making|create|creating)\s+(?:your\s+own\s+)?art|art[\s-]making|hands[\s-]on\s+art|(?:paint|draw)\s+(?:a|an|your|with)|(?:painting|drawing)\s+(?:activity|workshop|class))\b/i;
// The comedian bills himself as Mojo Brookzz and writes his full name as
// Dyon “Mojo” Brooks in his biography. https://www.mojobrookzz.com/
const MOJO_FULL_NAME = [/(\bDyon ["“]Mojo["”] )Brookzz\b/g, "$1Brooks"];
const MITCHELL_PARK_STUDY_HOURS = /\bWednesday(?:\s+12\/9(?:\s*[-–]\s*|\s+from\s+)|,\s+December 9:\s*)4:00(?:\s*PM)?(?:\s*[-–]\s*|\s+to\s+)8:45\s*PM([.;])?/i;
const MITCHELL_PARK_WEDNESDAY_COPY = [
  MITCHELL_PARK_STUDY_HOURS,
  (_match, punctuation) => `Wednesday, December 9: Confirm the start time with Mitchell Park Library${punctuation || "."}`,
];
const MITCHELL_PARK_SUNDAY_COPY = [
  /\s*\bSunday(?:\s+12\/13\s*[-–]\s*|,\s+December 13:\s*)3:30(?:\s*PM)?\s*[-–]\s*5:45\s*PM[.;]?/i,
  "",
];

const BOOKS_INC_MIDNIGHT_RELEASE_TICKETS = "https://www.eventbrite.com/e/a-court-of-forgotten-melody-midnight-release-party-at-books-inc-palo-alto-tickets-2006345906616";

const RINCONADA_STUDY_END = /\bWednesday,\s+December 9:\s*4:00(?:\s*PM)?\s*[-–]\s*8:55\s*PM\b/i;
const RINCONADA_STUDY_COPY = [[RINCONADA_STUDY_END, "Wednesday, December 9: 4:00 PM (confirm the end time with Rinconada Library)"]];

const STORYTIME_OPENING_TICKETS = /\s*(?:A limited number of tickets will be distributed at the Information Desk when the Library opens|The library starts handing out a limited number of tickets at the information desk when the branch opens)\./i;
const STORYTIME_EARLY_TICKETS = /\s*A limited number of tickets will be distributed at the Information Desk 30 minutes prior to the start of Storytime\./i;

const MAHJONG_HEALTH_COPY = [
  /(^|\s+)(?:Did you know\?\s+)?Playing Mahjong (?:helps improve|improves) cognitive function, helps reduce stress, and creates a sense of community\.(\s+|$)/gi,
  (_match, before, after) => before && after ? " " : "",
];
const MAHJONG_DROP_INS = /(?:^|[.!?]\s+)drop-ins (?:are )?welcome (?:depending on space|if space is available)(?:[.!]|$)/i;
const MAHJONG_DROP_IN_NOTE = "The library allows drop-ins if space is available.";
const MT_PLEASANT_SANTA = /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6903916104e183f660372be0\/?$/;

const CALABAZAS_MANDARIN_ART_DESCRIPTION = "This second-Thursday family session offers art activities in Mandarin and English.";
const CALABAZAS_MANDARIN_ART_BLURB = "Join a family art activity in Mandarin and English at Calabazas Library's second-Thursday session.";

// The series title describes stories and songs, but the branch publishes a
// different activity in Chinese on the second Thursday of each month.
// https://sjpl.bibliocommons.com/v2/events/6a7e0a6ed4b10d00300645c2
export function calabazasMandarinArtCopy(event) {
  if (event.source !== "San Jose Public Library" || event.venue !== "Calabazas Library"
      || !/^2nd[ _]+Mandarin Stories and Songs\b/i.test(event.title || "")
      || !/第二[個个]星期四\s*[:：]\s*中英[雙双][語语]小小[藝艺][術术]活[動动]/u.test(event.description || "")) return null;

  const day = new Date(`${event.date}T12:00:00Z`);
  if (day.getUTCDay() !== 4 || day.getUTCDate() < 8 || day.getUTCDate() > 14) return null;

  return { description: CALABAZAS_MANDARIN_ART_DESCRIPTION, blurb: CALABAZAS_MANDARIN_ART_BLURB };
}

const PANAMA_DECEPTION_REMINDER = /\s*\bRegistration is not required, but (?:registering )?means you will receive a reminder email the day before\.?/i;
const HOLIDAY_ENGLISH_REMINDER = /\s*\bRegistration is optional\. If you register, you will receive an email reminder\./i;
const WRITERS_REMINDER = /\s*\bRegistration is not required, but if you register, you['’]ll receive an email reminder the day before the event\./i;
const BOOK_FAIR_REMINDER = /\s*(?:(?:Register to receive email updates\.\s*)?\(?You don['’]t have to register but doing so means you['’]ll receive a reminder email the day before\.\)?|Registration is optional\. Sign up (?:to get a reminder email|for email updates and a reminder) the day before\.)/i;
const BOOK_FAIR_FORM = /\s*The (?:registration form will (?:be posted here|open)|library will post the registration form on its event page) in January\.(?: Register to receive email updates\.)?/i;
const YALDA_EVENT_URL = /^https:\/\/paloalto\.bibliocommons\.com\/(?:v2\/)?events\/6abc44f5295b3b0033ca0dd7\/?$/;
const YALDA_REMINDER = /\s*\bWhile registration isn['’]t required and doesn['’]t guarantee a spot, it is recommended if you['’]d like a reminder about the event\./i;
const PAGETURNERS_OPTIONAL_SIGNUP = /\s*\bYou don['’]t have to register, but you will receive a reminder email if you do\.?/i;
const CONCERT_REMINDER = /\s*\b(?:No need to register, but registering means you will receive a reminder email the day before|Registration is optional\. Sign up to get a reminder email the day before)\.?/i;
const CHAIR_YOGA_REMINDER = /\s*\b(?:Registration isn['’]t needed but means you will receive an email reminder|Registration is optional\. If you register, you['’]ll receive an email reminder)\.?/i;
const RINCONADA_OLD_REMINDER_NOTE = /Registration is not required[.;] optional signup provides (?:a reminder email the day before|an email reminder)\./i;
const PALO_ALTO_STORYTIME_START = /\bon Tuesdays at 10:30 AM(?= for Family Storytime\b)/i;
const PREVIOUS_PALO_ALTO_REMINDER_COPY = "description says signup is optional and sends an email reminder";
const PALO_ALTO_REMINDER_COPY = "description says signup is optional and that registrants receive an email reminder";
const RINCONADA_SIGNUP_NOTE = `The signup panel says registration is required. The event ${PALO_ALTO_REMINDER_COPY}. Confirm registration with Rinconada Library.`;
const CONCERT_DURATION_NOTE = "The library lists 2–3:30 PM, while its description calls this a two-hour concert. Confirm the finish with Rinconada Library.";
const JOYCE_ELLINGTON_LAPSIT_NOTE = "The calendar lists a 12:45 PM end time, but the description says storytime ends at 12:40 PM and Stay & Play runs until 1:15 PM. Confirm the end time with Joyce Ellington Library.";

// Older copies of Nathan's performance still disagree with the header.
// Keep the published clocks. See docs/qa/2026-11-05-2207z-fact-check.md.
function concertDurationConflict(event) {
  return event.date === "2026-12-19" && event.time === "2:00 PM" && event.endTime === "3:30 PM"
    && /\btwo[-\s]hour concert\b/i.test(event.description || "");
}

const LINE_DANCING_OPTIONAL_SIGNUP = /\s*\bRegistration is not required\.\s*If you register, (?:you will get an email reminder for the program including a link to the class playlist to practice|you['’]ll get a reminder email with a link to the class playlist for practice)\./i;
const NOON_YEARS_EVE_OPTIONAL_SIGNUP = /\s*(?:\*\s*)?\b(?:Registration is not required, but recommended if you['’]d like to get an email reminder|Registration is optional\. Sign up if you['’]d like an email reminder)\./i;
const TURKEY_TROT_RACE_INFO = "https://www.svturkeytrot.com/general-race-info/";
const SUNNYVALE_DECEMBER_ACTIVITIES = "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/4335026";
const SUNNYVALE_EASYTECH_BULLETIN = "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/434ddd6";
const SUNNYVALE_JANUARY_LIBRARY_BULLETIN = "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/4374493";
// Sunnyvale facility directory, page 54.
// https://www.sunnyvale.ca.gov/home/showpublisheddocument/6465/639111477331330000#page=54
const SUNNYVALE_MAIN_LIBRARY_ADDRESS = "665 W. Olive Ave., Sunnyvale, CA 94086";
const SUNNYVALE_LAKEWOOD_LIBRARY_ADDRESS = "760 Lakechime Drive, Sunnyvale, CA 94089";
const SANTA_CLARA_DISPOSAL_BULLETIN = "https://content.govdelivery.com/accounts/CASANTACLARA/bulletins/434e7b2";
const SANTA_CLARA_DISPOSAL_CALENDAR = "https://www.santaclaraca.gov/Home/Components/Calendar/Event/116385/";
const NUMU_FESTIVE_NIGHT_ADMISSION = "$5 general admission. Free for NUMU members, Los Gatos residents, and guests under 18.";
const SAMARA_JOY_PROGRAM = "https://sanjosejazz.org/events/an-evening-with-samara-joy/";
const DRUPALLERS_COPY = "Drop in online for free help with Drupal, Stanford Sites, or other website questions. A personal or Stanford Zoom login is required.";
const JURASSIC_QUEST_COPY = "See life-size dinosaurs, dig for fossils, and build with bricks at the Santa Clara County Fairgrounds. Choose an entry time when buying tickets.";
const MAX_AMINI_EARLY_TICKETS = "https://www.ticketmaster.com/max-amini-live-in-san-jose-san-jose-california-02-26-2027/event/1C00658492ED9857";
const MAX_AMINI_LATE_TICKETS = "https://www.ticketmaster.com/max-amini-live-in-san-jose-san-jose-california-02-26-2027/event/1C00658DBC35A5DF";
const SUNNYVALE_SANTA_TICKETS = "https://anc.apm.activecommunities.com/sunnyvaleactivities/activity/search/detail/2146?onlineSiteId=0&locale=en-US&from_original_cui=true";
const SUNNYVALE_BAKING_FEES = "Sunnyvale estimates $5.15 for residents and $6.18 for nonresidents, including processing fees. The final price appears at checkout.";
const SUNNYVALE_SANTA_PRICE = "$15 per person before fees. Children 2 and under are free and do not need a ticket.";
const STANFORD_PACIFIC_TICKETS = "https://tickets.gostanford.com/events/6aa42f3d18db9fde45dc7752/6aecd0d65c621b96be40ac4b";
const STANFORD_UNC_TICKETS = "https://tickets.gostanford.com/events/womens-basketball-vs-north-carolina-ynwael/6aa9afaa847229880cf1e305";
const STANFORD_KIDS_DAY_ADMISSION = "Each paid adult ticket includes up to two free tickets for children in eighth grade or younger.";
const VASONA_LIGHTS_TICKETS = "https://santaclaracountyparks.ticketspice.com/fantasy-of-lights-2026-walk-thru";
const VASONA_LIGHTS_ADMISSION = "$25 for ages 13 and up, $10 for ages 4–12, and free for ages 3 and under.";
const VASONA_LIGHTS_ARRIVAL = "Park at Netflix, 121 Albright Way, for the free shuttle. The last shuttle to Vasona leaves at 8:15 PM. Use the Blossom Hill Road entrance if arriving on foot.";
const CHANTICLEER_MATINEE_URL = "https://www.chanticleer.org/202627-concerts/2026/9/13/san-francisco-ksb3m-sstnd-yb6xe-b5nnr-zgl6d-99cy3-4ptxa-an42e-p9m93-3cbht-r84kd";
const CHANTICLEER_EVENING_URL = "https://www.chanticleer.org/202627-concerts/2026/9/13/san-francisco-ksb3m-sstnd-yb6xe-b5nnr-zgl6d-99cy3-4ptxa-an42e-p9m93-3cbht-r84kd-der88";
const SHARKS_BREAKAWAY_TICKET_NOTE = "Breakaway Bay is a separately ticketed hospitality area outside SAP Center. A game ticket is required to enter the arena.";

const ALMADEN_TECH_HELP_COPY = [
  [/\bLibby \(formerly OverDrive\)/gi, "Libby from OverDrive"],
  [/\bAccessing non-OverDrive e-?books and audiobooks from Boundless, Cloud\s*Library, and Enki;\s*/gi, "Finding e-books from Enki; "],
  [/\bUsing Hoopla to read, listen and watch;\s*/gi, ""],
  // Retained listings may already have gone through the copy editor.
  [/ or through Boundless, Cloud\s*Library, and Enki\. You can also learn to read, listen, and watch with Hoopla\./gi, " and finding ebooks from Enki."],
  [/\b(Great Courses (?:from|through) Libby) or Hoopla\b/gi, "$1"],
];

// These booking panels and descriptions give different session lengths and
// limits. Keep the agreed appointment requirement and contacts.
// https://sjpl.bibliocommons.com/v2/events/69f10f4bfb87a3c2e2ac6ff0
// https://sjpl.bibliocommons.com/v2/events/69f10f4bfb87a3c2e2ac6ff3
// https://sjpl.bibliocommons.com/v2/events/69f10f4bfb87a3c2e2ac6ff4
// https://sjpl.bibliocommons.com/v2/events/69f10f4bfb87a3c2e2ac6ff8
// https://sjpl.bibliocommons.com/v2/events/69f10f4bfb87a3c2e2ac6ff9
// https://sjpl.bibliocommons.com/v2/events/69f10f4bfb87a3c2e2ac6ffa
const ALMADEN_CONFLICTING_BOOKING_COPY = [
  [
    "The Almaden Branch offers 30-minute tech help appointments.",
    "The Almaden Branch offers one-on-one tech help by appointment.",
  ],
  [
    /\bAt the Almaden Branch,? you can make a 30-minute appointment ((?:for assistance|to assist you) with:)/gi,
    "At the Almaden Branch, you can make an appointment $1",
  ],
  [
    /\b(Please call or stop by the Almaden Branch Library to book) a 15- or 30-minute session with our staff\./gi,
    "$1 an appointment.",
  ],
  [
    /(^|\s+)(?:Each person can book one appointment per week|(?:Limit to )?one appointment per week per person|Only one appointment per day, please)\.(\s+|$)/gi,
    (_match, before, after) => before && after ? " " : "",
  ],
];

function isMitchellParkStudySession(event) {
  return event.source === "Palo Alto City Library" && event.venue === "Mitchell Park Library"
    && event.title === "Locked in: Teen Finals Study Space!"
    && /^https:\/\/paloalto\.bibliocommons\.com\/(?:v2\/)?events\/6afcaa4c22b92c0041aa76(?:8[def]|9[02-5])\/?$/.test(event.url || "");
}

function museumMinisWithoutArtMaking(event) {
  return event?.date === "2026-11-16"
    && event?.url === "https://events.stanford.edu/event/November-museum-minis-storytime-at-the-anderson"
    && !ART_MAKING_ACTIVITY.test(sourceText(event));
}

const DERBY_ATTENDANCE = "12 first-come, first-served tickets. The library’s pickup instructions conflict with its 2 PM start; confirm pickup timing with Berryessa Library before going.";
const HILLVIEW_HALLOWEEN_TIMING = "The library lists the event for 12:30–1:30 PM, but its storytime breakdown uses a conflicting AM label. Confirm the session timing with Hillview Library.";
const COOL_YULE_URL = "https://events.sjsu.edu/event/hammer-presents-cool-yule-2026";
const EARTHQUAKES_GAME_3_TITLE = "San Jose Earthquakes vs. Houston Dynamo FC – MLS Cup Playoffs Round One, Game 3";
const EARTHQUAKES_GAME_3_TICKETS = "https://www.tixr.com/groups/sjearthquakes/events/audi-mls-cup-playoffs-rd-1-gm-3-earthquakes-vs-houston-dynamo-fc-213290";
const EARTHQUAKES_HOME_OPENER_TICKETS = "https://www.tixr.com/groups/sjearthquakes/events/san-jose-earthquakes-vs-houston-dynamo-fc-196035";
const EARTHQUAKES_GAME_3_CONDITIONAL_NOTE = "This match only takes place if the series goes to a third game. Check the Earthquakes' playoff schedule before going.";
const BVA_CAFE_PROGRAM_URL = "https://www.scu.edu/cioccacenter/bronco-ventures/bronco-venture-accelerator/bva-cafe/";
const LINKEDIN_STREAM_DESCRIPTION = "Stream-processing meetup hosted by LinkedIn, focused on Apache Kafka, Apache Flink, and Change Data Capture.";
const STANFORD_EP_ADMISSION = "In person: nurses and advanced practice providers $90; physicians $140; industry $390. Free for Stanford affiliates registering with a Stanford email; virtual attendance is free.";
const SUNNYVALE_TEEN_VOLUNTEER_NOTE = "The library's bulletin and event description say signing up is optional and will get you an email reminder. The booking panel says registration is required. Check with the library before walking in.";
const SUNNYVALE_NOVEMBER_29_BULLETIN = "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/433f3d3";
const DROP_IN_SIGNUP_PRIORITY = /\bDrop[- ]ins (?:are )?permitted,? but priority is given to those who register in advance\./i;
const EDUCATIONAL_PARK_SIGNUP_NOTE = "The booking panel says registration is required. The event description allows drop-ins and gives priority to people who register in advance. Confirm with Educational Park Library before dropping in.";
const ALMADEN_VOLUNTEER_SIGNUP_NOTE = "The booking panel says registration is required. The event description allows drop-ins and gives priority to people who register in advance. Confirm with Almaden Library before dropping in.";
const OPEN_MIC_ENTRY_NOTE = "Ages 18+. Two-item minimum purchase per person.";
const OUR_TOWN_WAITLIST_NOTE = "Tickets sold out when checked November 12. TAPS distributes in-person waitlist numbers at the venue one hour before curtain; admission is not guaranteed.";
const YULETIDE_NEWSLETTER_DESCRIPTION = "Pop-up holiday boutique with gifts, handmade items, vintage goods, holiday décor and specialty foods from local vendors. Runs Friday, Nov 20 and Saturday, Nov 21; no times given.";
const YULETIDE_VERIFIED_DESCRIPTION = YULETIDE_NEWSLETTER_DESCRIPTION.replace("; no times given.", ", 10 AM–3 PM each day.");
const LOS_ALTOS_TEEN_DND_DATES = {
  "693b4639ddf563280020736e": "2026-11-05",
  "693b4639ddf563280020736f": "2026-11-12",
  "693b4639ddf5632800207370": "2026-11-19",
};
const CALABAZAS_PRINT_LIMIT_DATES = {
  "6ad7b5ac377296003a4d47e1": "2026-11-03",
  "6ad7b5ac377296003a4d47e3": "2026-11-10",
};
const SJZ_BREAK_ROOM = { venue: "SJZ Break Room", address: "310 S First St, San Jose, CA 95113" };

// Dated organizer pages confirm these Break Room performances, including the
// two separate December 5 shows. Never infer another occurrence from this list.
// Evidence: docs/qa/2026-10-30-2307-fact-check.md.
const SJZ_BREAK_ROOM_2026_OCCURRENCES = [
  ["2026-10-30", "top-chefs", "paid"],
  ["2026-10-31", "legally-blue-2", "paid"],
  ["2026-11-06", "sjz-break-room-jazz-jam-2", "free"],
  ["2026-11-13", "emily-day-cosmo-alleycats", "paid"],
  ["2026-11-14", "andre-cruz-black-diamond-rhythm-band", "paid"],
  ["2026-11-20", "black-nile", "paid"],
  ["2026-11-21", "sandra-katrina-pacheco-music-of-amalia-rodrigues", "paid"],
  ["2026-11-25", "noah-the-arkiteks", "paid"],
  ["2026-12-05", "scott-amendola-jeff-parker-paul-bryan", "paid"],
  ["2026-12-05", "scott-amendola-jeff-parker-paul-bryan-2", "paid"],
];
const SJSU_NOVEMBER_READING = {
  title: "I, Robot - Campus Reading Discussion",
  time: "3:30 PM", endTime: "4:30 PM",
  venue: "Campus Village B RAC (1st floor)", address: "350 S 10th St, San José, CA 95112",
  description: "Discuss I, Robot's sixth story, Little Lost Robot, with Professor Hilary Hurst from 3:30–4:30 PM in the Campus Village B RAC (1st floor). The calendar lists SJSU employees and students as its audience; public attendance is unconfirmed.",
  blurb: "Discuss Little Lost Robot with Professor Hilary Hurst in Campus Village B RAC; confirm public eligibility with the organizer.",
  attendanceStatus: "needs-confirmation",
  attendanceNote: "The current listing covers the 3:30–4:30 PM discussion and names SJSU employees and students as its audience. Confirm public eligibility with the organizer. The later film is a separate program.",
};
const SJSU_NOVEMBER_METROPOLIS = {
  title: "HumHonCultureCon Movie Event: Metropolis (1927)",
  time: "3:30 PM", endTime: null, cost: "free",
  venue: "Dr. Martin Luther King, Jr. Library, Room 225",
  address: "150 E. San Fernando Street, San Jose, CA 95112",
  url: "https://events.sjsu.edu/event/humhonculturecon-movie-event-metropolis-1927",
  description: "Watch Fritz Lang's Metropolis (1927) with live accompaniment by members of the SJSU Saxophone Studio. Free and open to the campus community and general public, November 10 at 3:30 PM in King Library Room 225.",
  blurb: "Watch Metropolis (1927) with live accompaniment by the SJSU Saxophone Studio in King Library Room 225.",
  attendanceStatus: "needs-confirmation",
  attendanceNote: "The event page lists a 6 PM finish, while the organizer's poster lists 6:30 PM. Confirm the finish with SJSU's Humanities Honors Program before going.",
};
export const PCLG_NOVEMBER_18_BULLETIN = "https://www.pclg.org/this-week/2026-11-18.pdf";
const PCLG_NOVEMBER_25_BULLETIN = "https://www.pclg.org/this-week/2026-11-25.pdf";
const PALO_ALTO_ART_CENTER_MEDITATION_URL = "https://paloalto.bibliocommons.com/events/68faeb383cbc052f00816108";
const MERRY_ACHI_COPY = {
  description: "José Hernández and Mariachi Sol de México present a holiday mariachi concert at Hammer Theatre.",
  blurb: "Hear José Hernández and Mariachi Sol de México perform Merry-Achi Christmas at Hammer Theatre.",
};

// History San José's calendar still links to December 2024. Visit San Jose
// links the current booking calendar. The two checkout pages give the prices
// with fees and the actual durations of the December 5 seatings.
// https://historysanjose.org/programs-events/
// https://www.sanjose.org/events/heritage-holiday-tea
const HISTORY_PARK_HOLIDAY_TEA_FACTS = {
  url: "https://fareharbor.com/embeds/book/historysanjose/items/314593/calendar/2026/12/?flow=583745&full-items=yes",
  endTime: "4:00 PM",
  category: "community",
  blurb: "Choose the 11 AM–1 PM or 2–4 PM seating at the Empire Fire House.",
  attendanceNote: "Tickets are $58.30 for general admission and $53 for History San José members, including fees.",
  image: "https://www.sanjose.org/sites/default/files/styles/listing_detail_image/public/holiday-tea-square_7E07C13C-0D75-325C-4D57FD8380D1522C_7e083ab9-c961-5569-dc44c85a623d74a0.png.webp?itok=FJz4l4tn",
};

const LOS_GATOS_HIGH_SCHOOL_CALENDAR = "https://www.lghs.net/about-us/upcoming-events-calendar";
// The footer lists PO Box 158, ZIP 95071. Use the campus directions for events.
// https://montalvoarts.org/learn/pass/ and https://montalvoarts.org/about/contact/
export const MONTALVO_VISITOR_ADDRESS = "15400 Montalvo Rd, Saratoga, CA 95070";

const MCAFEE_CONCERT_VENUE = {
  venue: "McAfee Performing Arts and Lecture Center",
  address: "20300 Herriman Ave, Saratoga, CA 95070",
  city: "saratoga",
};

function gambleGardenAdmissionFacts(event, cost, costNote) {
  if (event.costNote) return {};
  return {
    cost,
    costNote,
    // Event cards and detail pages display attendance notes.
    attendanceNote: event.attendanceNote?.includes(costNote)
      ? event.attendanceNote
      : [event.attendanceNote, costNote].filter(Boolean).join(" "),
  };
}

// Only the first matching correction applies. Extend an existing occurrence's
// rule when revisiting it so newer metadata cannot mask its earlier copy repair.
const ALVISO_STEM_SIGNUP = "In-person registration opens at the information desk 30 minutes before the program.";

const BALD_AND_BEAUTIFUL_TICKETS = "https://www.ticketmaster.com/the-bald-and-the-beautiful-live-san-jose-california-03-20-2027/event/1C0064F195F0B0D1";
const HERMANOS_DE_LECHE_VENUE_PAGE = "https://improv.com/sanjose/event/hermanos+de+leche+%28en%2Bespa%C3%B1ol%29/15104613/";

const SARATOGA_BOOK_CLUB_SCHEDULE = /The meetings for 2027 are scheduled for February 11,\s+April 8,\s+June 10,\s+Aug 12,\s+Oct 14 and\s+Dec 9\.\s*/i;

// A dated box-office listing can establish paid admission even when the
// Heritage Theatre calendar omits offers. Keep any later explicit price.
function heritageAdmission(event) {
  return event.cost == null && !event.costNote ? { cost: "paid" } : {};
}

// The university calendar sometimes omits price and address. Keep any
// explicit offer or entrance and link to the dated Athletics ticket page.
// When the campus calendar gives a disputed finish, keep the tipoff and
// clear the conflicting time block while the feed still uses it.
// https://events.scu.edu/live/rss/events
function scuHomeGameFacts(event, url, tipoff, calendarEnd) {
  return {
    url,
    ...(tipoff && event.time === tipoff && event.endTime === calendarEnd ? { endTime: null } : {}),
    ...(!event.address ? { address: "500 El Camino Real, Santa Clara" } : {}),
    ...(!event.cost && !event.costNote ? { cost: "paid" } : {}),
  };
}

// SCU's shared RSS links can shorten the department's slug. Match the
// numeric occurrence ID and start time within the dated concert rule.
function isSharedMissionConcert(event, id, time) {
  return event.time === time && !event.virtual
    && /^Mission Santa Clara de As[ií]s$/.test(event.venue || "")
    && event.url?.startsWith(`https://events.scu.edu/live/events/${id}-`);
}

// Winter enrollment began November 10 for residents and November 17 for others.
// The calendar still carries the old prompt, sometimes preceded by a button label.
// https://www.cupertino.gov/Parks-Recreation/Activities/Recreation-Schedule
const CUPERTINO_WINTER_SIGNUP = [
  /\s*\b(?:(?:Register\s+)?Registration will open with winter activity registration|Sign up when winter activity registration opens)\./gi,
  "",
];

// Registration shows estimates including processing fees. Keep later source
// prices and avoid presenting an individual rate as a guaranteed offer.
function cupertinoWinterAdmission(event, cost, fees) {
  const facts = { registration: REGISTRATION_REQUIRED };
  if (event.cost || event.costNote || /\$\d/.test(event.attendanceNote || "")) return facts;
  return { ...facts, cost, attendanceNote: [event.attendanceNote, fees].filter(Boolean).join(" ") };
}

const SCU_MASS_URL = /^https:\/\/events\.scu\.edu\/(?:live\/events|center-for-spirituality-and-faith\/event)\/(\d+)-student-candlelight-mass$/;
const SCU_USF_TICKETS = "https://scubroncos.scu.edu/events/santa-clara-mens-basketball-vs-san-francisco-xntoyc";

const BRANNER_HOURS_NOTE = "See the exhibit Monday through Friday during Branner Library hours.";

const NEUROSPHERE_GRADES = /\bThis program is open for 2nd[-–]([78])th graders only\./i;

const SAVVY_BIKE_RIBBON_CUTTING = "https://business.campbellchamber.net/events/details/savvy-bike-ribbon-cutting-16574";

const SIGNUP_CONFLICT = { registration: null, registrationClosesBy: null, attendanceStatus: "needs-confirmation" };
const CALABAZAS_GAME_CLUB_DROP_IN = /([.!?]) Drop in without registering\.$/;
// The verified optional sessions have their own date and availability checks.
// Do not reinterpret their old booking forms as new conflicts.
const SJPL_OPTIONAL_BOOKINGS = [
  ["2026-11-15", "6a85eaec69166f088b934e2e", "recommended"],
  ["2026-11-14", "6a3f10c0f56bd86e00b95e6c", "requested"],
];
const SJPL_FIRM_BOOKING = /\bregistration\s+(?:is\s+)?(?:now\s+)?(?:required|mandatory|closed|full)\b|\bmust\s+(?:register|reserve|book)\b|\bno\s+(?:drop|walk)[-\s]?ins\b|\b(?:event|program|session)\s+(?:is\s+)?(?:now\s+)?full\b/i;
// The public form can add mandatory directions or switch to a waitlist
// without changing the optional sentence in the program description.
const SJPL_DEC_20_FORMS = new Map([
  ["6a85eaec69166f088b934e2f", { cutoff: "2026-12-20T22:00:00.000Z", closes: "2 PM" }],
  ["6a3f10cc4407827f8aa7ada6", { cutoff: "2026-12-20T23:00:00.000Z", closes: "3 PM" }],
  ["6a88a8afb2047800299484a7", { cutoff: null }],
]);
const SJPL_WAITLIST = /\bwait(?:ing)?[- ]?list(?:ed)?\b/i;

function sjplDec20Form(id, date) {
  return date === "2026-12-20" ? SJPL_DEC_20_FORMS.get(id) : undefined;
}

// Each of these forms closes at the 3:15 PM start. The feed computes
// 3:14 PM instead. Ignore that offset only for the reviewed occurrences.
// https://sjpl.bibliocommons.com/v2/events/6a83713669166f088b92df80
// https://sjpl.bibliocommons.com/v2/events/6a83713669166f088b92df81
const BASCOM_ORIGAMI_FORMS = new Map([
  ["6a83713669166f088b92df80", { date: "2026-12-22", ignoreCutoffFor: [REGISTRATION_REQUIRED] }],
  // Keep the provider's actual status in the last minute, even if all seats fill.
  ["6a83713669166f088b92df81", {
    date: "2026-12-29", ignoreCutoffFor: [REGISTRATION_REQUIRED, REGISTRATION_FULL, REGISTRATION_CLOSED],
  }],
  // https://sjpl.bibliocommons.com/v2/events/6b0e2f2a213f6602f1f5c093
  ["6b0e2f2a213f6602f1f5c093", {
    date: "2027-01-05",
    ignoreCutoffFor: [REGISTRATION_REQUIRED, REGISTRATION_FULL, REGISTRATION_CLOSED],
    closesAt: "3:15 p.m.",
    retainedSignup: /\s*\bRegistration is (?:encouraged|recommended)\./i,
  }],
]);
const BASCOM_ORIGAMI_FEED_TIME = "T23:14:00.000Z";
const BASCOM_OPTIONAL_SIGNUP = /\s*\bRegistration (?:is )?recommended but not required\./i;
const BASCOM_CHANGED_TERMS = /\b(?:cancell?ed|postponed|sold out|full|closed|registration|register|sign[- ]?up|reserve|reservations?|must book|booking|walk[- ]?ins?|drop[- ]?ins?|wait(?:ing)?[- ]?list(?:ed)?)\b/i;

function hasBascomSignupRecommendation(description, note = "", signup = BASCOM_OPTIONAL_SIGNUP) {
  return signup.test(description)
    && !BASCOM_CHANGED_TERMS.test(description.replace(signup, ""))
    && !BASCOM_CHANGED_TERMS.test(note);
}

export function isUnverifiedOrigamiCutoff(event, start, end, closesBy, registration = REGISTRATION_REQUIRED) {
  const form = BASCOM_ORIGAMI_FORMS.get(event.id);
  if (!form?.ignoreCutoffFor.includes(registration)) return false;
  const { date } = form;
  const definition = event.definition;
  const info = definition?.registrationInfo;
  const description = event.description || definition?.description || "";
  return start.toISOString() === date + "T23:15:00.000Z"
    && end?.getTime() === start.getTime() + 60 * 60 * 1000
    && (event.title || definition?.title) === "Origami for Kids"
    && String(event.branchId || definition?.branchLocationId) === "24" && !definition?.isVirtual
    && closesBy?.toISOString() === date + BASCOM_ORIGAMI_FEED_TIME
    && info?.registrationEnd?.windowType === "EVENT_START"
    && !info.instructions && hasBascomSignupRecommendation(description);
}

export function isSjplBookingInstruction(event, sentence) {
  const date = String(event.start || event.definition?.start || "").slice(0, 10);
  if (BASCOM_ORIGAMI_FORMS.get(event.id)?.date === date) return BASCOM_CHANGED_TERMS.test(sentence);
  return !!sjplDec20Form(event.id, date)
    && (SJPL_FIRM_BOOKING.test(sentence) || SJPL_WAITLIST.test(sentence));
}

const SEVEN_TREES_SIGNUP_CONFLICT = {
  facts: SIGNUP_CONFLICT,
  appendAttendanceNote: "The booking form requires signup. The event description recommends it. Check with Seven Trees Library before dropping in.",
};

// Preserve the original dated matches even for records with only a URL and date.
// https://sjpl.bibliocommons.com/v2/events/68df10f9023ff328007ce8dd
// https://sjpl.bibliocommons.com/v2/events/68df10f9023ff328007ce8e1
// https://sjpl.bibliocommons.com/v2/events/68df10f9023ff328007ce8e3
const WILLOW_GLEN_TECH_DATES = {
  "68df10f9023ff328007ce8dd": "2026-12-03",
  "68df10f9023ff328007ce8e1": "2026-12-12",
  "68df10f9023ff328007ce8e3": "2026-12-17",
};

// These Rose Garden signup panels say closed even when the feed says full.
// For later sessions, retain the actual feed state until verified.
// https://sjpl.bibliocommons.com/v2/events/6946ebdd2c65973d00139ebd
// https://sjpl.bibliocommons.com/v2/events/6946ebdd2c65973d00139ebe
// https://sjpl.bibliocommons.com/v2/events/6946ebdd2c65973d00139ebf
const ROSE_GARDEN_CLOSED_DATES = {
  "6946ebdd2c65973d00139ebd": "2026-12-05",
  "6946ebdd2c65973d00139ebe": "2026-12-12",
  "6946ebdd2c65973d00139ebf": "2026-12-19",
};

// Each session gets a new ID. Require its own booking state and its own
// instructions, which may differ even within a series. Dated corrections win.
function sjplAttendanceCorrection(event, id) {
  if (id?.length !== 24 || event.virtual) return;
  const description = event.description || "";
  const fromLibrary = event.source === "San Jose Public Library";
  // Only flag a reviewed session while both sides still disagree.
  // A newer notice or deadline takes precedence.
  const origami = BASCOM_ORIGAMI_FORMS.get(id);
  if (fromLibrary && origami && event.date === origami.date && (!event.id || event.id === "sjpl-" + id)
      && event.title === "Origami for Kids" && event.venue === "Bascom Library"
      && event.time === "3:15 PM" && event.endTime === "4:15 PM"
      && event.registration === REGISTRATION_REQUIRED && !event.attendanceStatus
      && !event.isCancelled && !event.eventStatus && !event.sourceStatus && !event.status) {
    // January's fresh rows have already passed the feed-window check. A fresh
    // cutoff at 3:14 PM can come from a different rule, such as a fixed deadline.
    const oldCutoff = event.registrationClosesBy === origami.date + BASCOM_ORIGAMI_FEED_TIME
      && (!origami.retainedSignup || Boolean(event.firstSeenAt));
    const signup = oldCutoff && origami.retainedSignup?.test(description)
      ? origami.retainedSignup : BASCOM_OPTIONAL_SIGNUP;
    if ((!event.registrationClosesBy || oldCutoff)
        && hasBascomSignupRecommendation(description, event.attendanceNote, signup)) {
      const booking = origami.closesAt
        ? "The booking form requires registration and closes at " + origami.closesAt
        : "The booking form requires registration.";
      return {
        facts: origami.closesAt ? { ...SIGNUP_CONFLICT, showAttendanceNoteFirst: true } : SIGNUP_CONFLICT,
        copyReplacements: [[signup, ""]],
        appendAttendanceNote: booking + " The program description says signup is optional. Check with Bascom Library before you go.",
      };
    }
  }

  // https://sjpl.bibliocommons.com/v2/events/6ad945a5ad40276591549d80
  // The signup form and description disagree for this occurrence.
  if (fromLibrary && id === "6ad945a5ad40276591549d80" && event.id === "sjpl-" + id
      && event.date === "2027-01-07" && event.venue === "Cambrian Library"
      && event.registration === REGISTRATION_REQUIRED && !event.attendanceStatus) {
    const noSignup = /(^|\s+)No registration required\.(\s+|$)/i;
    const removeNoSignup = (_sentence, before, after) => before && after ? " " : "";
    const remainingDescription = description.replace(noSignup, removeNoSignup);
    const otherInstructions = sourceText({ ...event, description: remainingDescription });
    if (remainingDescription !== description && !SJPL_FIRM_BOOKING.test(otherInstructions)
        && !SJPL_WAITLIST.test(otherInstructions) && !declaredRegistrationAvailability(otherInstructions)) {
      return {
        facts: SIGNUP_CONFLICT,
        copyReplacements: [[noSignup, removeNoSignup]],
        appendAttendanceNote: "The library's signup form and event description give different instructions. Check with Cambrian Library before going.",
      };
    }
  }

  // The booking forms require signup but each program calls it optional.
  // Only the first two forms give a cutoff for the Dec 20 session. Level 0
  // lists Dec 27, a week after the class.
  // https://sjpl.bibliocommons.com/events/6a85eaec69166f088b934e2f
  // https://sjpl.bibliocommons.com/events/6a3f10cc4407827f8aa7ada6
  // https://sjpl.bibliocommons.com/events/6a88a8afb2047800299484a7
  const optionalSignup = /\s*\bRegistration (?:is )?(requested|recommended),? but not required\./i;
  const term = optionalSignup.exec(description)?.[1];
  if (fromLibrary && event.registration === REGISTRATION_REQUIRED && term
      && !SJPL_OPTIONAL_BOOKINGS.some(([, sourceId]) => id === sourceId)
      && !SJPL_FIRM_BOOKING.test(sourceText(event))
      && !declaredRegistrationAvailability(event.attendanceNote)
      && ((event.venue === "Bascom Library" && /^LEGO®? Fun!$/i.test(event.title || ""))
        || (event.venue === "Alum Rock Library" && /^Basic English Level [01]$/i.test(event.title || "")))) {
    const form = sjplDec20Form(id, event.date);
    // A new restriction or changed deadline supersedes the verified form.
    if (form && (event.attendanceStatus || SJPL_WAITLIST.test(sourceText(event))
        || (event.registrationClosesBy && event.registrationClosesBy !== form.cutoff))) return;
    const cutoff = form?.closes && event.registrationClosesBy ? ` and closes at ${form.closes}` : "";
    const guidance = form ? `${term.toLowerCase()} but optional` : "optional";
    return {
      facts: SIGNUP_CONFLICT,
      copyReplacements: [[optionalSignup, ""]],
      appendAttendanceNote: `The booking form requires registration${cutoff}. The description says signup is ${guidance}. Check with ${event.venue} before going.`,
    };
  }

  // https://sjpl.bibliocommons.com/events/69c588e69057005337d09002
  if (fromLibrary && event.venue === "Alviso Library" && /^STEM Sundays?:/i.test(event.title || "")
      && event.registration === REGISTRATION_REQUIRED && !event.registrationClosesBy
      && !declaredRegistrationAvailability(event.attendanceNote)
      && /\bIn-person registration (?:is )?required\. (?:Participants can register for the program 30 minutes prior to (?:the )?start of (?:the )?program at (?:the )?information desk|Sign up at the information desk 30 minutes before the program starts)\./i.test(description)) {
    return { appendAttendanceNote: ALVISO_STEM_SIGNUP };
  }

  const closedDate = ROSE_GARDEN_CLOSED_DATES[id];
  const roseGardenLesson = closedDate ? event.date === closedDate
    : fromLibrary && event.venue === "Rose Garden Library"
      && /^(?:Low-Intermediate English|English Language Learner \(ELL\) for Low-Intermediate)\b/i.test(event.title || "");
  if (roseGardenLesson && [REGISTRATION_FULL, REGISTRATION_CLOSED].includes(event.registration)
      && /\bno registration (?:is )?required\b/i.test(description)) {
    const registration = closedDate ? REGISTRATION_CLOSED : event.registration;
    const free = event.cost === "free" || (event.cost == null && /\bfree\b/i.test(description));
    return {
      facts: {
        registration, attendanceStatus: "needs-confirmation",
        blurb: free ? "Practice low-intermediate English in a free lesson at Rose Garden Library."
          : "Practice low-intermediate English at Rose Garden Library.",
      },
      copyReplacements: [
        [/\s*\bNo registration (?:is )?required\./gi, ""],
        [/\s*\bNo es necesario registrarse\./gi, ""],
      ],
      appendAttendanceNote: "Online registration is " + registration + ". The library's description says no signup is needed. Confirm availability with Rose Garden Library before going.",
    };
  }
  if (fromLibrary && event.venue === "Seven Trees Library") {
    if (event.date === "2026-12-16" && !event.attendanceStatus && !event.attendanceNote && !event.registrationClosesBy
        && (event.registration == null || event.registration === REGISTRATION_REQUIRED)
        && requiresSevenTreesVolunteerSignup(id, event.title, sourceText(event))
        && !declaredRegistrationAvailability(description)) {
      return {
        facts: { registration: REGISTRATION_REQUIRED },
        appendAttendanceNote: "Contact Seven Trees Library to register in advance. Bring your San José Public Library card and arrive 15 minutes early to sign in.",
      };
    }
    // https://sjpl.bibliocommons.com/v2/events/6b04d05e92dc1500457ce9d8
    if (event.title === "The GreenRoots Collective: Environmental Technology Workshops"
        && event.registration === REGISTRATION_REQUIRED
        && /(?:^|[.!?]\s+|\bages:?\s+\d+[-–]\d+\s+)registration (?:is )?recommended[.!]?\s*$/i.test(description)) {
      return SEVEN_TREES_SIGNUP_CONFLICT;
    }
    // The card shows the booking badge and note but omits the long description.
    // https://sjpl.bibliocommons.com/v2/events/6a3dafd3c52cdc3600eceb7a
    if (event.title === "Mahjong Club" && MAHJONG_DROP_INS.test(description)
        && [REGISTRATION_REQUIRED, REGISTRATION_FULL, REGISTRATION_CLOSED].includes(event.registration)
        && !MAHJONG_DROP_INS.test(event.attendanceNote || "")) {
      return { appendAttendanceNote: MAHJONG_DROP_IN_NOTE };
    }
  }

  // https://sjpl.bibliocommons.com/v2/events/68df10f9023ff328007ce8e4
  // https://www.sjpl.org/locations/willow-glen/
  const savedDate = WILLOW_GLEN_TECH_DATES[id];
  const techHelp = savedDate ? event.date === savedDate
    : fromLibrary && event.venue === "Willow Glen Library" && /^1[ -]on[ -]1 Tech Assistance$/i.test(event.title || "")
      && /\b(?:encouraged to pre-register|encourages advance registration|advance registration is encouraged)\b/i.test(description);
  if (!techHelp || !/\bdrop-ins(?: are)? also considered\b/i.test(description)) return;
  if (event.registration === REGISTRATION_REQUIRED) {
    return {
      facts: SIGNUP_CONFLICT,
      appendAttendanceNote: "The booking panel requires registration. The description says the library may consider drop-ins. Confirm walk-in availability with Willow Glen Library.",
    };
  }
  if (event.registration === REGISTRATION_CLOSED || event.registration === REGISTRATION_FULL) {
    const status = event.registration === REGISTRATION_CLOSED ? "has closed" : "is full";
    return {
      facts: { attendanceStatus: "needs-confirmation" },
      appendAttendanceNote: "Online registration " + status + ". The library may still consider drop-ins. Call Willow Glen Library at 408-808-3045 to check availability.",
    };
  }
}

const ORNAMENT_FEE = "$60 per child, including supplies.";
const ORNAMENT_SIGNUP = "Register through the bookstore's workshop form. The $60 fee per child covers supplies.";

// The library lists the complete runs. The campus calendar emits one all-day
// row per date, including holidays, and eventually shows only the final days.
// https://library.sjsu.edu/exhibits
// https://events.sjsu.edu/event/kwanzaa-a-celebration-of-culture-and-tradition-7863.ics
const KING_LIBRARY_EXHIBITS = [
  ["renewal", "2026-11-09", "2026-12-31", "December 31"],
  ["this-room-holds-the-world", "2026-10-15", "2027-01-15", "January 15, 2027"],
  ["kwanzaa-a-celebration-of-culture-and-tradition-7863", "2026-12-19", "2027-01-03", "January 3, 2027"],
].map(([slug, startDate, endDate, lastDay]) => ({
  url: `https://events.sjsu.edu/event/${slug}`, startDate, endDate, lastDay,
}));

export function isKingLibraryExhibitDay(event, date = event.date) {
  return event.source === "SJSU Events" && !event.time && !event.virtual
    && (!event.venue || /^King Library(?:,|$)/i.test(event.venue))
    && KING_LIBRARY_EXHIBITS.some(run => event.url === run.url && date >= run.startDate && date <= run.endDate
      && (!event.startDate || event.startDate === run.startDate) && (!event.endDate || event.endDate === run.endDate));
}

function isMilpitasWinterBingo(event) {
  return event.id === "sccl-6b05d51e3377ce00332d53ce"
    && event.source === "Santa Clara County Library" && event.title === "Winter Reading Bingo";
}

// The all-day reading program runs through December 31. Prize pickup in
// January is separate. Only the untimed in-branch listing follows these hours.
// https://sccl.bibliocommons.com/v2/events/6b05d51e3377ce00332d53ce
export function isMilpitasBingoVisit(event) {
  return isMilpitasWinterBingo(event) && event.venue === "Milpitas Library"
    && event.ongoing && event.startDate === "2026-12-01" && event.endDate === "2026-12-31"
    && !event.virtual && !event.time && !event.endTime;
}

const SARATOGA_DEC_18_NOTICE = "https://www.saratoga.ca.us/CivicSend/ViewMessage/message/308839";
const NYE_2026_AGE_21_URLS = new Set([
  // https://www.gaypinkspots.com/event/new-year-s-eve-balloon-drop-at-splash-video-dance-bar-san-jose.html
  "https://www.instagram.com/p/DgtvC9XuRXA/",
  "https://www.eventbrite.com/e/grandball-nye2027-glasshouse-sj-downtown-san-joses-1-massive-nye-event-tickets-1997094924680",
  "https://www.eventbrite.com/e/all-white-nye-2027-bollywood-new-years-eve-nightclub-party-san-jose-tickets-2005989236807",
  "https://www.eventbrite.com/e/soul-street-presents-a-platinum-new-year-nye-2027-tickets-2005948368569",
  "https://www.eventbrite.com/e/new-years-eve-bollywood-ballroom-party-guild-house-san-jose-dec-31-tickets-2005202385313",
  // https://www.tikipete.com/events
  "https://www.instagram.com/p/DhCP_v-Rps9/",
]);
// The city's registration catalog supplies the venue, participant ages, and
// class numbers. The separate city facility page supplies the street address.
// https://www.mountainview.gov/Home/Components/News/News/1038/284
const RENGSTORFF_AQUATICS_VENUE = {
  venue: "Rengstorff Park Aquatics Center",
  address: "2073 Crisanto Avenue, Mountain View, CA 94040",
  sourceAudiences: ["Ages 15+"],
  registration: REGISTRATION_REQUIRED,
};

const CORRECTIONS = [
  {
    date: "2027-01-04",
    url: "https://sunnyvale.libcal.com/event/18235542",
    facts: event => ({
      address: event.address && event.address !== event.venue ? event.address : SUNNYVALE_LAKEWOOD_LIBRARY_ADDRESS,
      cost: "free",
      sourceAudiences: ["Ages 7+"],
      registration: REGISTRATION_REQUIRED,
      kidFriendly: true,
    }),
    appendAttendanceNote: "Ages 7 and up. Children must be accompanied by a guardian.",
  },
  // The ticket office confirms both SecondStage performances' admission and
  // run times. The 1:30 PM youth-theatre performance shares the booking page.
  {
    date: "2027-01-08",
    matches: event => event.id === "inbound-bccfd809318a457f" && event.source === "City Newsletter",
    facts: {
      url: "https://tickets.mvcpa.com/eventperformances.asp?evt=812",
      endTime: "9:15 PM",
      cost: "paid",
      costNote: "$32 including the facility fee.",
      audienceAge: "adult",
      sourceAudiences: ["Adults, ages 18+"],
    },
    appendAttendanceNote: "The venue lists this SecondStage show as appropriate for ages 18 and up.",
  },
  {
    date: "2027-01-23",
    matches: event => event.id === "inbound-74c026b273451626" && event.source === "City Newsletter",
    facts: {
      url: "https://tickets.mvcpa.com/eventperformances.asp?evt=770",
      endTime: "12:15 PM",
      cost: "paid",
      costNote: "$26 regular. $20 for seniors 62+, students 21 and under, and youth 12 and under. Prices include the facility fee.",
    },
    appendAttendanceNote: "At SecondStage. A second public performance starts at 1:30 PM.",
  },
  {
    date: "2027-01-29",
    matches: event => event.id === "inbound-64a3dbd67684bed5" && event.source === "City Newsletter",
    facts: RENGSTORFF_AQUATICS_VENUE,
  },
  ...[
    ["2027-02-16", "inbound-6bd3bac5ccc30702", 19471],
    ["2027-03-19", "inbound-4e17c14b8fa1b6b8", 19472],
  ].map(([date, id, activity]) => ({
    date,
    matches: event => event.id === id && event.source === "City Newsletter",
    facts: {
      ...RENGSTORFF_AQUATICS_VENUE,
      endTime: "4:30 PM",
      url: `https://anc.apm.activecommunities.com/mountainviewrecreation/activity/search/detail/${activity}?onlineSiteId=0&from_original_cui=true&locale=en-US`,
    },
    // Activity 24520 meets Friday, Saturday, and Sunday, March 19–21.
    copyReplacements: [[/\bMarch 19\s*[-–]\s*20\b/g, "March 19–21"]],
  })),
  // The Pacific Art League course pages publish the prices and registration
  // links missing from these dated newsletter listings.
  ...[
    ["2027-01-08", "inbound-f4fb10abbadd90e7", "1566-01-08-pal-speaker-series-josel-cabaccan", 20],
    ["2027-01-09", "inbound-cb392d07afac97ca", "1578-01-09-techniques-with-acrylic-and-mixed-media", 110],
    ["2027-01-30", "inbound-4c5b98a121556fed", "1509-01-30-aquatic-animals-in-watercolor-workshop", 100],
    ["2027-02-13", "inbound-1e0e8476ec025153", "1582-02-13-watercolor-landscape-bookmarks-workshop", 110],
  ].map(([date, id, template, price]) => ({
    date,
    matches: (event) => event.id === id && event.source === "City Newsletter" && event.venue === "Pacific Art League",
    facts: ({ url, cost, costNote }) => ({
      ...(!url ? { url: `https://www.pacificartleague.org/class/?eventtemplate=${template}` } : {}),
      ...(cost == null ? { cost: "paid", costNote: costNote || `$${price}` } : {}),
    }),
  })),
  // The seller lists this as a concert and limits admission to ages 18+.
  // https://www.ticketmaster.com/dancing-boots-rave-botas-bailando-rave-san-jose-california-03-26-2027/event/1C006590EF54FB1A
  {
    date: "2027-03-26",
    id: "tm-G5vYZ__dR42iQ",
    facts: {
      category: "music",
      kidFriendly: false,
      audienceAge: "adult",
      description: "Banda Maguey performs with EDM DJs Ella and GEO at San Jose Civic.",
    },
    appendAttendanceNote: "Ages 18+.",
  },
  // The city's recreation listing for activity 7733 specifies ages 5–8 and
  // the Neighborhood Room. Enrollment is required for this paid class.
  {
    date: "2027-01-16",
    url: "https://anc.apm.activecommunities.com/sunnyvaleactivities/activity/search/detail/2576?onlineSiteId=0",
    facts: ({ cost }) => ({
      ...(cost == null ? { cost: "paid" } : {}),
      kidFriendly: true,
      audienceAge: "kids",
      sourceAudiences: ["Kids, ages 5–8"],
      venue: "Sunnyvale Recreation Center",
      address: "550 E Remington Dr, Sunnyvale, CA 94087",
      registration: REGISTRATION_REQUIRED,
    }),
    appendAttendanceNote: "Ages 5–8. Meets in the Neighborhood Room.",
    // The city reserves the program space for registered participants.
    copyReplacements: [[/^Watch your kids build\b/i, "Kids build"]],
  },
  // The library lists the Ballroom as the venue and the audience as adults.
  {
    date: "2027-01-30",
    url: "https://sunnyvale.libcal.com/event/16953311",
    facts: {
      venue: "Sunnyvale Community Center Ballroom",
      address: "550 E Remington Dr, Sunnyvale, CA 94087",
      kidFriendly: false,
      audienceAge: "adult",
      sourceAudiences: ["Adults"],
    },
  },
  // The museum lists this title and invites visitors to drive the robot.
  {
    date: "2027-01-10",
    url: "https://www.cdm.org/event/ftc-team-kronos-robotics/",
    facts: { title: "FTC Team Kronos Robotics", kidFriendly: true },
  },
  // The restaurant gives the three dining windows and its street address.
  // The newsletter grouped this listing with family programming.
  {
    date: "2026-12-31",
    url: "https://www.poppyandclaro.com/brunch-to-bubbles-nye-at-poppy-and-claro/",
    aliasUrls: ["https://sjdowntown.com/event-details/?slug=poppy-claro-new-years-eve-celebration"],
    facts: {
      url: "https://www.poppyandclaro.com/brunch-to-bubbles-nye-at-poppy-and-claro/",
      address: "50 West San Fernando St, San Jose, CA 95113",
      time: "11:00 AM",
      endTime: "9:00 PM",
      category: "food",
      cost: "paid",
      kidFriendly: false,
      description: "Poppy & Claro serves New Year's Eve brunch from 11 AM to 3 PM, happy hour from 3 to 5 PM, and à la carte dinner from 5 to 9 PM.",
      blurb: "Choose New Year's Eve brunch, happy hour, or à la carte dinner at Poppy & Claro.",
    },
    appendAttendanceNote: "See the restaurant's event page to reserve a table.",
  },
  // The event listings specify 21+ admission. The downtown newsletter
  // omitted the age limits.
  {
    date: "2026-12-31",
    matches: (event) => event.source === "City Newsletter" && NYE_2026_AGE_21_URLS.has(event.url?.split(/[?#]/, 1)[0]),
    facts: { kidFriendly: false, audienceAge: "adult", sourceAudiences: ["Adults, ages 21+"] },
    appendAttendanceNote: "Admission is limited to ages 21 and up.",
  },
  // Kepler's event headline misspells the speaker's surname. The bio on
  // the same page and the book's publisher both use Wojcicki.
  // https://www.keplers.org/upcoming-events-internal/harding-blanchard
  // https://redwheelweiser.com/book/different-9781955831314/
  {
    date: "2027-03-14",
    matches: event => event.url === "https://www.keplers.org/upcoming-events-internal/harding-blanchard"
      && /\bEsther Wojkicki\b/.test(event.title || ""),
    facts: event => ({ title: event.title.replace(/\bEsther Wojkicki\b/g, "Esther Wojcicki") }),
  },
  // The museum specifies 18+ for its January docent workshop.
  {
    date: "2027-01-30",
    url: "https://www.numulosgatos.org/events/docent-jan2027",
    facts: { kidFriendly: false, audienceAge: "adult", sourceAudiences: ["Adults, ages 18+"] },
    appendAttendanceNote: "Admission is limited to ages 18 and up.",
  },
  // The institute's product pages distinguish the five-day class from the
  // free Community Night. The newsletter did not supply admission fields.
  // https://bagi.org/products/pattern-play-polish-with-rachel-radar
  // https://bagi.org/blogs/events/community-night-with-rachel-rader
  {
    date: "2027-02-17",
    url: "https://bagi.org/blogs/visiting-artists/rachel-rader-pattern-play-polish",
    aliasUrls: ["https://bagi.org/products/pattern-play-polish-with-rachel-radar"],
    facts: ({ cost, costNote }) => ({
      ...(cost == null && costNote == null ? { cost: "paid", costNote: "$950 for the five-day class." } : {}),
      registration: REGISTRATION_REQUIRED,
    }),
    appendAttendanceNote: "Ages 16 and up.",
  },
  {
    date: "2027-02-19",
    url: "https://bagi.org/products/rachel-rader-community-night",
    aliasUrls: ["https://bagi.org/blogs/events/community-night-with-rachel-rader"],
    facts: ({ cost }) => ({
      ...(cost == null ? { cost: "free" } : {}),
      registration: REGISTRATION_REQUIRED,
    }),
  },
  // The organizer confirms the park and the city directory gives its address.
  // https://www.eventbrite.com/e/mlk-day-community-planting-with-our-city-forest-tickets-2005822322562
  // https://www.sanjoseca.gov/Home/Components/FacilityDirectory/FacilityDirectory/2110/2028
  {
    date: "2027-01-18",
    matches: event => event.id === "scu-1f8f8210ad69006a" && !event.virtual && !event.address
      && /^Boggini? Park(?: \(Remington Way and Millbrook Drive\)| - Remington Way & Millbrook Drive)$/i.test(event.venue || ""),
    facts: {
      venue: "Boggini Park", address: "Remington Way & Millbrook Drive, San Jose, CA 95148", city: "san-jose",
    },
  },
  // The booking panel can fill or close while the description still invites signups.
  // https://sjpl.bibliocommons.com/v2/events/6aca7279295b3b0033cb2da3
  {
    date: "2027-01-06",
    url: "https://sjpl.bibliocommons.com/events/6aca7279295b3b0033cb2da3",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6aca7279295b3b0033cb2da3"],
    facts: ({ description, registration }) => {
      const blurb = "Adults 18 and older must register to join the first session of Roy Wong's tai chi class at Berryessa Library.";
      if (description && [REGISTRATION_FULL, REGISTRATION_CLOSED].includes(registration)) {
        return { blurb, description: description.replace(", and we are accepting new members!", ".") };
      }
      return { blurb };
    },
  },
  // The library uses the cake craft in the title and lists the activity as TBD in the description.
  // https://sjpl.bibliocommons.com/v2/events/6ad94513f4d1423e2ce4101f
  {
    date: "2027-01-06",
    url: "https://sjpl.bibliocommons.com/events/6ad94513f4d1423e2ce4101f",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6ad94513f4d1423e2ce4101f"],
    facts: { blurb: "Make a craft at King Library. The library provides supplies while they last. No registration is needed." },
  },
  // Evergreen is the host branch. The January 5 class meets on Zoom and
  // the organizer emails the link after registration.
  {
    date: "2027-01-05",
    url: "https://sjpl.bibliocommons.com/events/6b04a349f018c30033451454",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6b04a349f018c30033451454"],
    facts: { virtual: true, venue: "Online (Zoom)", address: "" },
  },
  // The museum's exhibition listing gives the opening date and gallery.
  // The older newsletter record points to the separate Belle Yang exhibit.
  // https://www.numulosgatos.org/exhibitions-2/lexington
  {
    date: "2027-06-18",
    matches: event => event.source === "City Newsletter" && event.city === "los-gatos"
      && event.title === "History of the Lexington Reservoir"
      && /^New Museum Los Gatos(?:,|$)/.test(event.venue || "")
      && event.url === "https://www.numulosgatos.org/exhibitions-2/belle-yang",
    facts: {
      date: "2027-06-25",
      displayDate: "Fri, Jun 25",
      url: "https://www.numulosgatos.org/exhibitions-2/lexington",
      description: "The Reception Gallery exhibition runs June 25 through November 27. It explores the construction of Lexington Reservoir and the James J. Lenihan Dam, built to conserve water and prevent flooding.",
      blurb: "Trace how Lexington Reservoir and the James J. Lenihan Dam were built to conserve water and prevent flooding.",
    },
  },
  // The university lists a free webinar, and the host links to Zoom registration.
  // https://create.stanford.edu/events/webinar/who-decides-what-good-looks-benchmarking-ai-mental-health
  {
    date: "2027-01-06",
    matches: event => event.source === "Stanford Events" && event.virtual === true
      && event.url === "https://events.stanford.edu/event/whodecideswhatgoodlookslike",
    facts: event => ({
      category: "education",
      ...(!event.cost && !event.costNote ? { cost: "free" } : {}),
      ...(!event.registration ? { registration: REGISTRATION_REQUIRED } : {}),
    }),
    appendAttendanceNote: "Register through Stanford's event page to attend on Zoom.",
    copyReplacements: [[
      /^Join us on January 6th 12-1 PM PT for a panel discussion entitled, "Who decides what good looks like\?$/,
      "Panelists from Spring Health, Vals AI and Beth Israel Deaconess Medical Center discuss how to evaluate AI tools for mental health support.",
    ]],
  },
  // SJSU's calendar omits the field. Athletics confirms the home game.
  // https://sjsuspartans.com/boxscore/9168
  {
    date: "2027-02-17",
    matches: event => event.source === "SJSU Events" && event.city === "san-jose"
      && event.url === "https://events.sjsu.edu/event/softball-san-jose-state-vs-pacific-9985"
      && event.time === "5:00 PM" && !event.virtual && !event.address
      && (!event.venue || /^San Jos[eé](?:, Calif\.?| State University)$/i.test(event.venue)),
    facts: { venue: "Spartan Softball Complex" },
  },
  // The cached preview can keep the old capitalization after title cleanup.
  // https://steer.stanford.edu/
  {
    date: "2027-01-04",
    url: "https://events.stanford.edu/event/stanford-energy-seminar-jan042027",
    copyReplacements: [[/\bNicholas Siemons of Steer\b/g, "Nicholas Siemons of STEER"]],
  },
  // The calendar explicitly labels this talk free even though the feed's
  // free flag is unset. The host offers an RSVP without saying it is required.
  // https://ccsre.stanford.edu/events/carlos-alonso-nugent-imagined-environments-making-borderlands
  {
    date: "2027-01-05",
    matches: event => event.url === "https://events.stanford.edu/event/carlos-alonso-nugent-imagined-environments-the-making-of-the-borderlands"
      && event.venue === "Building 360" && !event.virtual,
    facts: event => ({ cost: event.cost ?? "free" }),
    appendAttendanceNote: "The talk is in the CCSRE Conference Room. Stanford links an RSVP form on the event page.",
  },
  // https://cisac.fsi.stanford.edu/events/convenient-morality-public-opinion-wartime-conduct-nivedita-jhunjhunwala
  {
    date: "2027-01-05",
    matches: event => event.url === "https://events.stanford.edu/event/convenient-morality-public-opinion-on-wartime-conduct-nivedita-jhunjhunwala"
      && event.venue === "Encina Hall" && !event.virtual,
    appendAttendanceNote: "The seminar meets in the William J. Perry Conference Room. Use Stanford's event page to sign up to attend in person.",
  },
  // Only the Zoom option has a registration instruction.
  // https://globalhealth.stanford.edu/event/pediatric-grand-rounds-with-dr-paul-wise.html/
  {
    date: "2027-01-05",
    matches: event => event.url === "https://events.stanford.edu/event/copy-of-pediatric-grand-rounds-cme-precision-behavioral-science-examples-from-pediatric-type-1-diabetes"
      && event.venue === "Center for Academic Medicine" && !event.virtual,
    facts: event => ({
      onlineUrl: event.onlineUrl || "https://stanford.zoom.us/webinar/register/WN_5mahl5SPQtGNf7aHnWUG9Q",
    }),
    appendAttendanceNote: "Attend in the Grand Rounds Room or register through Stanford's event page to join by Zoom.",
  },
  // Both teams and Stanford's ticket office now list noon Pacific. UNC
  // confirms ESPN. Only replace the October announcement's original tipoff.
  // https://gostanford.com/sports/womens-basketball/schedule/season/2026-27
  // https://goheels.com/sports/womens-basketball/schedule/2026-27
  {
    date: "2027-01-24",
    matches: event => event.source === "City Newsletter" && event.venue === "Maples Pavilion"
      && event.title === "Stanford Women's Basketball vs. North Carolina" && event.time === "11:00 AM"
      && event.url === "https://gostanford.com/news/2026/10/6/conference-tv-calendar",
    facts: {
      time: "12:00 PM",
      url: STANFORD_UNC_TICKETS,
      occurrenceEvidence: {
        kind: "first-party-occurrence-page", sourceUrl: STANFORD_UNC_TICKETS,
        date: "2027-01-24", time: "12:00 PM",
      },
    },
    copyReplacements: [["on ESPN/2/U.", "on ESPN."]],
  },
  // The December 29 city newsletter intake gives 7 PM. The syndicated
  // library calendar lists 6:30 PM for the same January 5 occurrence.
  // https://www.parkactivity.com/california/santa-clara/events
  {
    date: "2027-01-05",
    matches: event => event.source === "City Newsletter" && event.endTime === "7:00 PM"
      && event.url === "https://www.santaclaraca.gov/Home/Components/Calendar/Event/116781/",
    facts: { endTime: null },
  },
  // Santa Clara City Library lists the series for ages 18+. Keep the
  // January bulletin's own date, hours and welcome for support persons.
  // https://www.eventbrite.com/e/all-abilities-hangout-tickets-2003671087159
  {
    date: "2027-01-08",
    matches: event => event.source === "City Newsletter" && event.title === "All Abilities Hangout"
      && event.url === "https://www.santaclaraca.gov/Home/Components/Calendar/Event/116545/"
      && event.venue === "Central Park Library - Edinger Room" && !event.virtual
      && !event.kidFriendly && !event.sourceAudiences?.length && !event.attendanceNote
      && /^(?:(?:A|At this) monthly gathering for adults with disabilities|Adults with disabilities meet monthly)\b/i.test(event.description || "")
      && !/\b(?:ages?|teens?|children|kids?|families|youth)\b|\d\s*\+/i.test(event.description),
    facts: { audienceAge: "adult", sourceAudiences: ["Adults, ages 18+"], kidFriendly: false },
    appendAttendanceNote: "Ages 18 and up.",
  },
  // The society confirms that this free, in-person class requires signup.
  // https://scchgs.org/ (January 27)
  // https://www.eventbrite.com/e/getting-started-with-genealogy-spring-2027-tickets-2003935490998
  {
    date: "2027-01-27",
    matches: event => event.source === "City Newsletter" && !event.virtual
      && event.url === "https://www.santaclaraca.gov/Home/Components/Calendar/Event/116746/"
      && /\bfree beginner class\b/i.test(event.description || "")
      && /\bregistration is required\b/i.test(event.description)
      && !event.registration && !event.attendanceStatus && !declaredRegistrationAvailability(event.description),
    facts: event => ({ cost: event.cost ?? "free", registration: REGISTRATION_REQUIRED }),
    appendAttendanceNote: "Registration is required through Eventbrite.",
  },
  // Retain the class activities and access details. The library's health
  // claims go beyond the evidence for a single session.
  // https://www.nccih.nih.gov/health/tai-chi-what-you-need-to-know
  {
    date: "2026-12-19",
    url: "https://sjpl.bibliocommons.com/events/6b1f181ac3c08a00336bcf34",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6b1f181ac3c08a00336bcf34"],
    copyReplacements: [
      [/\bTai Chi improves strength, flexibility, aerobic conditioning, and balance\./i, "The exercises focus on strength, flexibility, aerobic conditioning, and balance."],
      [/\s*\bIt['’]s been proven to improve cardiovascular fitness, lower blood pressure, prevent falls, and help people who have arthritis\./i, ""],
    ],
  },
  // These booking panels explicitly closed registration. The feed cutoff
  // alone cannot establish whether a waitlist is still open. Use the local
  // closing date shown on each panel, which can differ from the UTC date.
  // https://sjpl.bibliocommons.com/v2/events/6ad7b5ac377296003a4d47eb
  // https://sjpl.bibliocommons.com/v2/events/68dc41093e4d0100648938b1
  // https://sjpl.bibliocommons.com/v2/events/6ad7b5ac377296003a4d47ec
  // https://sjpl.bibliocommons.com/v2/events/6aa33c4888820d0031702abb
  // https://sjpl.bibliocommons.com/v2/events/6b1316137716d90049f24f16
  ...[
    ["6ad7b5ac377296003a4d47eb", "Calabazas Library", "2026-12-15", "2026-12-15T00:00:00.000Z", "December 14"],
    ["68dc41093e4d0100648938b1", "Cambrian Library", "2026-12-15", "2026-12-14T08:00:00.000Z", "December 14"],
    ["6ad7b5ac377296003a4d47ec", "Calabazas Library", "2026-12-16", "2026-12-16T00:45:00.000Z", "December 15"],
    ["6aa33c4888820d0031702abb", "Evergreen Library", "2026-12-16", "2026-12-16T13:00:00.000Z", "December 16", REGISTRATION_REQUIRED],
    ["6b1316137716d90049f24f16", "Joyce Ellington Library", "2026-12-20", "2026-12-19T08:00:00.000Z", "December 19", REGISTRATION_REQUIRED],
  ].map(([id, venue, date, cutoff, closedOn, registration = REGISTRATION_FULL]) => ({
    date,
    matches: event => event.source === "San Jose Public Library" && event.venue === venue
      && event.url?.replace("/v2/events/", "/events/") === "https://sjpl.bibliocommons.com/events/" + id
      && event.registration === registration && event.registrationClosesBy === cutoff
      && event.attendanceStatus === "needs-confirmation"
      && /^(?:One appointment per month per person\. )?Check the library['’]s event page to see whether you can still register or join the waitlist\.(?: Anyone under 15 must volunteer with a parent or guardian\.)?$/.test(event.attendanceNote || "")
      && !/\bregistration (?:has |is )?(?:now )?(?:reopened|open|optional)\b/i.test(sourceText(event)),
    facts: { registration: REGISTRATION_CLOSED, attendanceStatus: null },
    copyReplacements: [
      [/Check the library['’]s event page to see whether you can still register or join the waitlist\./, "Registration closed on " + closedOn + "."],
      [/Free\. Registration (?:is )?required\.$/, "Free."],
      [/The class is free, but registration is required\.$/, "The class is free."],
    ],
  })),
  // Willow Glen's booking panel says registration closed November 19.
  // The series feed still invites signups and has no resolved deadline.
  // https://sjpl.bibliocommons.com/v2/events/6acaac1fe8cf1c005cb124a3
  {
    date: "2026-12-17",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6acaac1fe8cf1c005cb124a3\/?$/.test(event.url || "")
      && event.venue === "Willow Glen Library" && !event.registrationClosesBy
      && [REGISTRATION_REQUIRED, REGISTRATION_CLOSED].includes(event.registration)
      && !/\bregistration (?:has |is )?(?:now )?(?:reopened|open|optional)\b/i.test(sourceText(event)),
    facts: { registration: REGISTRATION_CLOSED },
    copyReplacements: [
      [/(?:Register now—space is limited! |Space is limited\. )?Registration (?:is )?required\./g, "Registration closed on November 19."],
      [/¡Inscríbete ahora! ¡El cupo es limitado! Se requiere (?:y )?registración previa\.|El cupo es limitado(?: y se requiere inscripción previa|\. Debes inscribirte antes de la clase)\./g, "La inscripción se cerró el 19 de noviembre."],
    ],
  },
  // The calendar omits the fee. The linked registration form prices this
  // workshop per child, with supplies included. Leave later prices intact.
  // https://www.lindentreebooks.com/service/ornament-workshop-for-kids/
  // https://pci.jotform.com/form/263217075967062
  {
    date: "2026-12-18",
    matches: event => {
      if (event.source !== "Linden Tree Books" || event.venue !== "Linden Tree Books"
          || !/^10:30\s*am$/i.test(event.time || "") || event.virtual || event.attendanceStatus) return false;
      // The short calendar index supplied the published title and ID. Older
      // snapshots may already have the fee but lack the booking requirement.
      if (event.url === "https://www.lindentreebooks.com/events-calendar/"
          && event.title === "Dried Flower Ornament Workshop, ages 8+" && !event.description && !event.registration) {
        return (!event.cost && !event.costNote && !event.attendanceNote)
          || (event.cost === "paid" && event.costNote === ORNAMENT_FEE && event.attendanceNote === ORNAMENT_SIGNUP);
      }
      // The full calendar heading drops the age suffix. The workshop text
      // confirms it and links to the same form. Do not override changed terms.
      return event.title === "Dried Flower Ornament Workshop"
        && event.url === "https://www.lindentreebooks.com/service/ornament-workshop-for-kids/"
        && [REGISTRATION_REQUIRED, REGISTRATION_FULL, REGISTRATION_CLOSED].includes(event.registration)
        && !event.cost && !event.costNote && !event.attendanceNote
        && /\bAges 8\+, and we'll provide all the supplies\. Parents are welcome to drop off\. Register here!$/i.test(event.description || "")
        && !/\$|\b(?:free|sold out|waitlist|optional)\b/i.test(event.description);
    },
    facts: event => ({
      title: "Dried Flower Ornament Workshop, ages 8+", kidFriendly: true,
      cost: "paid", costNote: ORNAMENT_FEE, registration: event.registration || REGISTRATION_REQUIRED,
      ...([REGISTRATION_FULL, REGISTRATION_CLOSED].includes(event.registration)
        ? { description: event.description.replace(/ Register here!$/i, "") }
        : { attendanceNote: ORNAMENT_SIGNUP }),
    }),
  },
  // The event description specifies 13–18 in both languages. The general
  // catalog tags also include adults and preteens, who are outside that range.
  // https://sjpl.bibliocommons.com/v2/events/6b11b4cf7241dc0947e61e34
  {
    date: "2026-12-17",
    matches: event => event.source === "San Jose Public Library"
      && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6b11b4cf7241dc0947e61e34\/?$/.test(event.url || "")
      && event.title === "Teens Reach Crafternoon: Ornament Decorating"
      && /\bThis program is specifically for teens ages 13[-–]18\./i.test(event.description || "")
      && !/\ball ages (?:are )?welcome\b/i.test(event.description || ""),
    facts: { sourceAudiences: ["Teens, ages 13-18"], audienceAge: "kids", kidFriendly: true },
    appendAttendanceNote: "This program is specifically for teens ages 13-18.",
    copyReplacements: [["participants will will be able customize", "participants can customize"]],
  },
  // The program name is two words. The notice invites people to bring
  // their gifts but does not offer an unattended drop-off service.
  // https://www.sjpl.org/teens/teensreach/
  // https://sjpl.bibliocommons.com/v2/events/6b19a487c6bedf2beeee7eec
  {
    date: "2026-12-18",
    matches: event => event.source === "San Jose Public Library" && event.venue === "Seven Trees Library"
      && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6b19a487c6bedf2beeee7eec\/?$/.test(event.url || "")
      && /^Holiday Wrapping with Seven Trees['’] Teens ?Reach$/.test(event.title || "")
      && /\bTeens Reach volunteers\b/i.test(event.description || ""),
    facts: { title: "Holiday Wrapping with Seven Trees' Teens Reach" },
    copyReplacements: [[
      "Drop off your presents and let Teens Reach volunteers add the finishing touches with holiday wrapping, while supplies last.",
      "Bring your presents to Seven Trees Library for gift wrapping by Teens Reach volunteers while supplies last.",
    ]],
  },
  // The Chamber lists the full gathering from 1 to 2:30 PM. The ribbon
  // cutting itself is at 1:30 PM. The newsletter omits the closing time and fee.
  {
    date: "2027-01-06",
    matches: event => event.source === "City Newsletter" && event.city === "campbell"
      && event.title === "Savvy Bike Ribbon Cutting" && event.venue === "Savvy Bike"
      && event.time === "1:00 PM" && !event.virtual && (!event.url || event.url === SAVVY_BIKE_RIBBON_CUTTING),
    facts: event => ({
      url: SAVVY_BIKE_RIBBON_CUTTING,
      ...(!event.endTime ? { endTime: "2:30 PM" } : {}),
      ...(!event.cost && !event.costNote ? { cost: "free" } : {}),
    }),
  },
  // The promoter markets both shows under San Jose but gives the Santa
  // Clara campus address, age minimum and online-only ticket terms.
  // https://www.scu.edu/missionchurch/visit-the-mission/
  // https://feverup.com/m/856521 and https://feverup.com/m/856514
  ...[
    ["535475-candlelight-concert-tribute-to-taylor-swift", "5:30 PM"],
    ["535476-candlelight-concert-tribute-to-queen", "7:45 PM"],
  ].map(([slug, time]) => ({
    date: "2027-01-09",
    matches: event => event.source === "Santa Clara University" && !event.virtual
      && event.time === time && /^Mission Santa Clara de As[ií]s$/.test(event.venue || "")
      && event.url === "https://events.scu.edu/center-for-spirituality-and-faith/event/" + slug,
    facts: event => ({
      ...(!event.address ? { address: "500 El Camino Real, Santa Clara, CA 95053" } : {}),
      ...(!event.cost && !event.costNote ? { cost: "paid" } : {}),
      ...(!event.registration ? { registration: REGISTRATION_REQUIRED } : {}),
    }),
    appendAttendanceNote: "Buy tickets through Fever before you arrive. Ages 8 and up. An adult must accompany anyone under 16.",
    copyReplacements: [[/Mission Santa Clara de As[ií]s in San Jos[eé]/gi, "Mission Santa Clara de Asís in Santa Clara"]],
  })),
  // The first excerpt stopped at a ticket notice. The venue describes the
  // Mandopop singer's tour and backing band, with no piano performance.
  // https://www.sanjose.org/theaters/events/jiang-yuheng-0
  {
    date: "2027-01-16",
    matches: event => /^https:\/\/www\.sanjose\.org\/theaters\/events\/jiang-yuheng(?:-0)?$/.test(event.url || "")
      && event.title === "Jiang Yuheng" && event.venue === "Center for the Performing Arts",
    facts: event => ({
      ...(/^Please Note: A ticketing link is coming soon!$/i.test(event.description || "")
        ? { description: "Mandopop singer Jiang Yuheng brings his Looking Back Again tour to San José with the Cloud9 Waves Music band." } : {}),
      ...(!event.blurb || /\bpianist Jiang Yuheng\b/i.test(event.blurb)
        ? { blurb: "Hear Mandopop singer Jiang Yuheng on his Looking Back Again tour." } : {}),
    }),
  },
  // The county library lists a free 7–8:30 PM panel. De Anza opens the
  // exhibit before the panel and hosts the book signing afterward.
  // https://sccl.bibliocommons.com/v2/events/6b133e0314ad16002cb88b6a
  // https://www.deanza.edu/euphrat/current.html
  {
    date: "2027-01-28",
    matches: event => event.source === "City Newsletter" && event.city === "cupertino"
      && event.time === "7:00 PM" && !event.virtual
      && event.url === "https://sccl.bibliocommons.com/v2/events/6b133e0314ad16002cb88b6a",
    facts: event => ({
      ...(!event.cost && !event.costNote ? { cost: "free" } : {}),
      ...(!event.endTime ? { endTime: "8:30 PM" } : {}),
      ...(!event.registration && !event.attendanceStatus && !event.attendanceNote
        ? { attendanceNote: "The library asks guests to register because seating is limited." } : {}),
    }),
    copyReplacements: [[
      /, then get books signed and see the Euphrat Museum's "Threads of Resilience" exhibit beforehand\.$/,
      '. See "Threads of Resilience" at the Euphrat Museum of Art before the panel and stay for book signings afterward.',
    ]],
  },
  // December City Hall News gives the transfer station and booking details.
  // The later announcement links to the city calendar but omits the venue.
  // https://content.govdelivery.com/accounts/CASANTACLARA/bulletins/434e7b2
  {
    date: "2027-01-09",
    matches: event => event.source === "City Newsletter" && event.city === "santa-clara"
      && event.time === "6:00 AM" && event.endTime === "12:00 PM" && !event.virtual
      && (
        (event.title === "Free Disposal Day" && event.venue === "Mission Trail Waste Systems Transfer Station")
        || (event.title === "Santa Clara Free Disposal Day"
          && [SANTA_CLARA_DISPOSAL_CALENDAR, SANTA_CLARA_DISPOSAL_BULLETIN].includes(event.url))
      ),
    facts: event => ({
      ...(!event.url || event.url === SANTA_CLARA_DISPOSAL_CALENDAR
        ? { url: SANTA_CLARA_DISPOSAL_BULLETIN } : {}),
      ...(!event.venue ? { venue: "Mission Trail Waste Systems Transfer Station" } : {}),
      ...(!event.cost && !event.costNote ? { cost: "free" } : {}),
      ...(!event.registration && !event.attendanceStatus ? { registration: REGISTRATION_APPOINTMENT } : {}),
      ...(event.blurb === "Haul your old appliances, electronics, mattresses, and furniture for free disposal if you're a Santa Clara resident."
        ? { blurb: "Santa Clara residents can drop off bulky items for free by appointment." } : {}),
    }),
    copyReplacements: [[
      "Appointments are required and limited (call Mtws at 408-727-5365, December 28 to January 8), as is proof of residency.",
      "Call Mission Trail Waste Systems at 408-727-5365 from December 28 through January 8 to book an appointment. Appointments are limited. Bring proof of residency.",
    ]],
  },
  // The Dec 11 city newsletter calls this a free drop-in program. Don't
  // infer free admission from giveaways in other newsletter listings.
  {
    date: "2026-12-15",
    matches: event => event.source === "City Newsletter" && event.city === "santa-clara"
      && event.url === "https://www.santaclaraca.gov/Home/Components/Calendar/Event/115423/"
      && !event.cost && !event.costNote
      && /^(?:Free drop-in crafts for children and their families|Children and their families can drop in to make a free craft)\b/i.test(event.description || ""),
    facts: { cost: "free" },
  },
  // The reminder links to the Downtown Association and mentions a Sports
  // Authority guest. Both links describe the same free networking event.
  // The ticket page names Team San Jose and gives the under-21 rule.
  // https://www.eventbrite.com/e/downtown-san-jose-happy-hour-december-2026-tickets-2005928222311
  {
    date: "2026-12-17",
    matches: event => event.source === "City Newsletter" && event.venue === "MINIBOSS" && !event.virtual
      && !/\b(?:21\+|21 (?:and|or) (?:over|older)\b|adults only\b|no minors\b)/i.test(sourceText(event))
      && (/^https:\/\/www\.eventbrite\.com\/e\/downtown-san-jose-happy-hour-december-2026-tickets-2005928222311(?:[/?#]|$)/.test(event.url || "")
        || (event.url === "https://sjdowntown.com/event-details/?slug=downtown-happy-hour"
          && event.title === "Downtown Happy Hour" && event.city === "san-jose" && event.time === "5:00 PM")),
    facts: event => ({
      category: "community",
      ...(!event.cost && !event.costNote
        && /(?:^|\. )(?:(?:Free;|Admission is free\.) RSVP|The flyer says to RSVP) via Eventbrite\.$/.test(event.description || "")
        ? { cost: "free" } : {}),
      ...(event.address === "MINIBOSS, Downtown San Jose" ? { address: "52 East Santa Clara Street, San Jose, CA 95113" } : {}),
    }),
    copyReplacements: [[
      "Rotary Club of San Jose, Visit San Jose",
      "Rotary Club of San Jose, Team San Jose",
    ]],
    appendAttendanceNote: "Guests under 21 must come with a parent or legal guardian.",
  },
  // The museum's "no kids allowed" wording tripped the family keyword rule.
  // https://www.thetech.org/techatnite
  {
    date: "2026-12-17",
    matches: event => event.source === "City Newsletter" && event.city === "san-jose" && !event.virtual
      && event.venue === "The Tech Interactive" && event.time === "7:00 PM"
      && /^Tech at Nite: Snowed In Party$/i.test(event.title)
      && event.url === "https://www.thetech.org/explore/upcoming-events/atnite/",
    facts: event => ({
      category: "community", audienceAge: "adult", kidFriendly: false,
      ...(!event.endTime ? { endTime: "11:00 PM" } : {}),
      ...(!event.cost && !event.costNote ? { cost: "paid" } : {}),
      ...(event.address === "The Tech Interactive, San Jose" ? { address: "201 S. Market St., San Jose, CA 95113" } : {}),
    }),
    appendAttendanceNote: "Ages 21+. Bring a valid government-issued photo ID.",
  },
  // Broadway San Jose lists both shows at 7 PM and welcomes all ages. The
  // newsletter can win deduplication over the ticket seller for either date.
  // https://broadwaysanjose.com/shows/a-magical-cirque-christmas/
  {
    dateFrom: "2026-12-16", dateThrough: "2026-12-17",
    matches: event => event.source === "City Newsletter" && event.city === "san-jose" && !event.virtual
      && event.title === "A Magical Cirque Christmas" && event.venue === "Center for the Performing Arts"
      && event.url === "https://broadwaysanjose.com/shows/a-magical-cirque-christmas/"
      && (!event.time || event.time === "7:00 PM"),
    facts: event => ({
      time: "7:00 PM", kidFriendly: true,
      ...(!event.cost && !event.costNote ? { cost: "paid" } : {}),
      ...(event.address === "Center for the Performing Arts, San Jose" ? { address: "255 Almaden Boulevard, San Jose, CA 95113" } : {}),
    }),
    copyReplacements: [[
      /^(?:Holiday variety show of acrobatics and feats of strength set to Christmas classics\. Performances run December 16-17; showtimes are not listed in the newsletter|This holiday variety show pairs acrobatics and feats of strength with Christmas classics\. Performances run December 16–17\. The newsletter does not list showtimes)\.$/,
      "This holiday variety show pairs acrobatics and feats of strength with Christmas classics. Performances start at 7 PM on December 16 and 17.",
    ]],
  },
  // Both Milpitas listings give a one-hour slot and describe a half-hour
  // program. Keep the start and avoid inferring a finish from either one.
  // https://sccl.bibliocommons.com/v2/events/6b05d52b614b8b0045f9f202
  // https://sccl.bibliocommons.com/v2/events/6b05d52b614b8b0045f9f203
  ...[
    ["2027-01-14", "6b05d52b614b8b0045f9f202"],
    ["2027-01-21", "6b05d52b614b8b0045f9f203"],
  ].map(([date, id]) => ({
    date,
    matches: event => event.source === "Santa Clara County Library" && event.id === "sccl-" + id
      && (event.url === "https://sccl.bibliocommons.com/events/" + id
        || event.url === "https://sccl.bibliocommons.com/v2/events/" + id)
      && event.venue === "Milpitas Library" && /^Preschool Storytime for Ages 3[-–]5$/.test(event.title)
      && event.time === "6:30 PM" && event.endTime === "7:30 PM"
      && /^This (?:thirty|30)-minute story ?time\b/i.test(event.description || ""),
    facts: { endTime: null, attendanceStatus: "needs-confirmation" },
    appendAttendanceNote: "Milpitas Library lists 6:30 to 7:30 PM on its calendar but describes a 30-minute storytime. Check with the library for the end time.",
  })),
  // Series 6b22e664ca84a143e5d34e7d. Each verified occurrence lists
  // 10–10:30, but the invitation says to join at 10:30.
  // Keep the source slot for refresh and deduplication only. A change on
  // either side of this conflict supersedes the notice on that date.
  // https://paloalto.bibliocommons.com/events/6b22e664d077fa5312412f83
  ...[
    ["2027-01-12", "6b22e664d077fa5312412f83"],
    ["2027-01-19", "6b22e664d077fa5312412f84"],
    ["2027-01-26", "6b22e664d077fa5312412f85"],
    ["2027-02-02", "6b22e664d077fa5312412f86"],
    ["2027-02-09", "6b22e664d077fa5312412f87"],
    ["2027-02-16", "6b22e664d077fa5312412f88"],
    ["2027-02-23", "6b22e664d077fa5312412f89"],
    ["2027-03-02", "6b22e664d077fa5312412f8a"],
    ["2027-03-09", "6b22e664d077fa5312412f8b"],
    ["2027-03-16", "6b22e664d077fa5312412f8c"],
    ["2027-03-23", "6b22e664d077fa5312412f8d"],
    ["2027-03-30", "6b22e664d077fa5312412f8e"],
    // The library overrides the series title for this occurrence only.
    // https://paloalto.bibliocommons.com/events/6b22e664d077fa5312412f8f
    ["2027-04-06", "6b22e664d077fa5312412f8f", "Spring of Play: Family Storytime"],
  ].map(([date, id, title = "Family Storytime"]) => ({
    date,
    matches: event => event.id === "paloalto-" + id && event.source === "Palo Alto City Library"
      && event.url === "https://paloalto.bibliocommons.com/events/" + id
      && event.title === title && event.venue === "Children's Library"
      && event.time === "10:00 AM" && event.endTime === "10:30 AM"
      && PALO_ALTO_STORYTIME_START.test(event.description || ""),
    facts: event => ({
      timeNotice: "Check time", attendanceStatus: "needs-confirmation",
      // Keep the reviewed preview ahead of cache hits while the hosts match.
      ...(event.description.includes("Librarian Jennifer (and Rocky Raccoon)") ? {
        blurb: "Sing, rhyme, and listen to stories with Librarian Jennifer and Rocky Raccoon at Children's Library.",
      } : {}),
    }),
    copyReplacements: [[PALO_ALTO_STORYTIME_START, "on Tuesdays"]],
    appendAttendanceNote: "The library calendar lists a 10 AM start, but the event description says 10:30 AM. Confirm the start time with Children's Library before you go.",
  })),
  // These dated Palo Alto pages label registration as required but offer
  // optional reminders in the body. The book fair form is already open.
  // Limit corrections to the observed text and keep later booking states.
  ...[
    ["2026-12-18", "6a7bdbcb60ccaf01c01da5dc", HOLIDAY_ENGLISH_REMINDER, "Mitchell Park Library"],
    ["2027-01-21", "694ae5edb5ff473000577f55", WRITERS_REMINDER, "Rinconada Library"],
    ["2027-03-18", "694ae5edb5ff473000577f57", WRITERS_REMINDER, "Rinconada Library"],
    ["2027-04-10", "6a4d39c49bc7ad432012454b", BOOK_FAIR_REMINDER, "Palo Alto City Library"],
  ].map(([date, id, reminder, library]) => ({
    date,
    matches: event => event.url?.replace("/v2/events/", "/events/").replace(/\/$/, "") === "https://paloalto.bibliocommons.com/events/" + id
      && [undefined, null, REGISTRATION_NONE, REGISTRATION_REQUIRED].includes(event.registration)
      && reminder.test(event.description || ""),
    facts: { registration: null, registrationClosesBy: null, attendanceStatus: "needs-confirmation" },
    copyReplacements: reminder === BOOK_FAIR_REMINDER
      ? [[reminder, ""], [BOOK_FAIR_FORM, ""]]
      : [[reminder, ""]],
    appendAttendanceNote: `The signup panel says registration is required. The event ${PALO_ALTO_REMINDER_COPY}. Confirm registration with ${library}.`,
  })),
  // The optional reminder signup can fill without settling admission.
  // Keep the real booking state and tell readers to check before they go.
  {
    date: "2026-12-19",
    matches: event => event.registration === REGISTRATION_FULL
      && YALDA_EVENT_URL.test(event.url || "")
      && YALDA_REMINDER.test(event.description || ""),
    facts: { attendanceStatus: "needs-confirmation" },
    appendAttendanceNote: "Online signup is full. The library says signup is optional and recommends it for a reminder. Signing up doesn't guarantee a spot. Check with the Children's Library about walk-in availability before you go.",
  },
  // The library's signup panel and description disagree. Keep the notice
  // specific to the conflicting wording on this occurrence.
  {
    date: "2026-12-19",
    matches: event => YALDA_EVENT_URL.test(event.url || "")
      && [undefined, null, REGISTRATION_NONE, REGISTRATION_REQUIRED].includes(event.registration)
      && YALDA_REMINDER.test(event.description || ""),
    facts: { registration: null, registrationClosesBy: null, attendanceStatus: "needs-confirmation" },
    copyReplacements: [[YALDA_REMINDER, ""]],
    appendAttendanceNote: "The signup panel requires registration. The description says signup is optional and provides a reminder without reserving a seat. Confirm with the Children's Library before attending.",
  },
  // Palo Alto repeats the season's reading list on each club date. Stewart
  // grew up in Plymouth and studied in Edinburgh. Use the publisher's page
  // count for the 2021 translation of The Waiting (ISBN 9781770464575).
  // https://paloalto.bibliocommons.com/v2/events/6a0e2fe5490f176f7dd5e0d4
  // https://www.humag.co/article/2885/lizzy-stewart
  // https://drawnandquarterly.com/books/waiting/
  {
    dateFrom: "2027-01-14", dateThrough: "2027-05-13",
    matches: event => event.source === "Palo Alto City Library" && event.venue === "Mitchell Park Library"
      && /^Graphic Novel Book Club(?:$|:)/.test(event.title || ""),
    copyReplacements: [
      [
        /(Lizzy Stewart \(2021(?:\) 168 pages|, 168 pages\))\. Fiction\. Coming-of-age story of young women\.) The author, originally from Scotland, lives in London, England\./,
        "$1 Stewart grew up in Plymouth, England, and lives in London.",
      ],
      [
        /The Waiting by Keum Suk Gendry-Kim \(2021(?:\) 247 pages|, 247 pages\))\./,
        "The Waiting by Keum Suk Gendry-Kim (2021, 248 pages).",
      ],
    ],
  },
  // Sunnyvale activity 7959 lists the Laurel Room and a 50+ minimum.
  // The city's fee panel includes estimates that the bulletin omits.
  {
    date: "2027-01-21",
    matches: event => /^https:\/\/anc\.apm\.activecommunities\.com\/sunnyvaleactivities\/activity\/search\/detail\/2802(?:[?#]|$)/.test(event.url || "")
      && event.title === "Baking Demonstration: Brown Butter Chocolate Chip Cookies",
    facts: event => ({
      audienceAge: "adult", kidFriendly: false,
      ...(!event.cost && !event.costNote ? {
        cost: "low", costNote: SUNNYVALE_BAKING_FEES,
      } : {}),
      ...(event.address === "Sunnyvale Senior Center, Laurel Room" ? {
        venue: "Sunnyvale Senior Center, Laurel Room", address: "550 E. Remington Drive, Sunnyvale, CA 94087",
      } : {}),
    }),
    copyReplacements: [[/For ages 50 and up; \$5 residents, \$6 nonresidents\./g, "For ages 50 and up. " + SUNNYVALE_BAKING_FEES]],
  },
  // The January Senior Center newsletter gives the base rates. The public
  // fee panel includes estimated processing fees for activity 9087.
  // Use the attendance note for estimates. Dollar amounts in costNote become
  // structured minimum prices.
  // The museum's exhibition page gives its full name.
  // https://www.waltdisney.org/eyvind-earle
  {
    date: "2027-02-18",
    id: "inbound-0028783cdc4c1bce",
    facts: event => ({
      ...(event.venue === "Walt Disney Museum and the Presidio"
        ? { venue: "Walt Disney Family Museum and the Presidio" } : {}),
      ...(event.address === "Walt Disney Museum and the Presidio, San Francisco"
        ? { address: "Walt Disney Family Museum and the Presidio, San Francisco" } : {}),
      ...(!event.cost && !event.costNote && !/\$\d/.test(event.attendanceNote || "") ? {
        cost: "paid",
        attendanceNote: [
          event.attendanceNote,
          "Sunnyvale estimates $99.91 for residents and $124.63 for nonresidents, including processing fees. The final price appears at checkout.",
        ].filter(Boolean).join(" "),
      } : {}),
    }),
    copyReplacements: [
      [/\bWalt Disney Museum\b/g, "Walt Disney Family Museum"],
      [/(\bbefore processing fees, [^.!?\n]*?)?\$97 for residents and \$121 for nonresidents(?=[,.!?]|$)/gi,
        (price, leadingQualifier) => leadingQualifier ? price : `${price} before processing fees`],
    ],
  },
  // The club's ticket announcement also gives the banquet hall's street address.
  // https://cwcc1905.com/crab-and-pasta
  {
    date: "2027-02-06",
    url: "https://www.zeffy.com/en-US/ticketing/cwcc-29th-annual-crab-and-pasta-fundraiser",
    facts: event => ({
      ...(!event.cost && !event.costNote ? { cost: "paid", costNote: "$85 per person" } : {}),
      ...(["Orchard City Banquet Hall", "Orchard City Banquet Hall, Campbell"].includes(event.address)
        ? { address: "1 W. Campbell Ave., Campbell, CA 95008" } : {}),
    }),
  },
  {
    date: "2027-01-20",
    url: "https://business.campbellchamber.net/events/details/monthly-luncheon-16573",
    facts: event => !event.cost && !event.costNote
      ? { cost: "paid", costNote: "$35 for Chamber members, $40 for guests and walk-ins" }
      : {},
  },
  // Keep the intended audience separate from any admission restrictions.
  {
    date: "2027-05-14",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Live-Well-Age-Well-Health-Expo/Live-Well-Age-Well-Health-Expo-Event",
    facts: { audienceAge: "adult", kidFriendly: false },
  },
  {
    date: "2026-12-12",
    matches: event => event.url === "https://www.santaclaraca.gov/Home/Components/Calendar/Event/116043/"
      && /for children (?:in )?2nd grade and up/i.test(event.description || ""),
    facts: { audienceAge: "kids", kidFriendly: true },
  },
  {
    date: "2026-12-25",
    matches: event => event.url === "https://events.scu.edu/center-for-spirituality-and-faith/event/454709-christmas-day-10-am-mass"
      && /perfect for families/i.test(event.description || ""),
    facts: { kidFriendly: true },
  },
  // The December 13 session is for planning. Filming starts December 20.
  // https://sjpl.bibliocommons.com/v2/events/6b1316137716d90049f24f15
  {
    date: "2026-12-13",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6b1316137716d90049f24f15\/?$/.test(event.url || "")
      && /December 13\s*[-–—]\s*Creating the Christmas Story/i.test(event.description || ""),
    facts: {
      blurb: "Kids will plan the scenes, characters, and settings for a stop-motion Christmas movie.",
    },
    copyReplacements: [[/ Participants will have an opportunity to showcase their work at the end of the session\./g, ""]],
  },
  // The campus feed's start agrees with Athletics. Only its invitation still
  // gives the old tipoff. https://santaclarabroncos.com/sports/mens-basketball/schedule
  {
    date: "2027-01-07",
    matches: event => event.time === "8:00 PM"
      && (event.url === "https://events.scu.edu/bronco-athletics/event/525204-santa-clara-university-mens-basketball-vs-san"
        || event.url === SCU_USF_TICKETS),
    facts: event => scuHomeGameFacts(event, SCU_USF_TICKETS, "8:00 PM", "10:00 PM"),
    copyReplacements: [[/\bJanuary 7, at 7:00 PM(?= at the Leavey Center\b)/i, "January 7, at 8:00 PM"]],
  },
  // The library lists this January occurrence separately, but its English
  // and Chinese schedules both start in February. Keep the calendar date
  // and flag the discrepancy only while the source still carries that list.
  // https://sccl.bibliocommons.com/v2/events/6b0cbac6bc2a23003351f6ac
  {
    date: "2027-01-14",
    matches: event => event.id === "sccl-6b0cbac6bc2a23003351f6ac"
      && SARATOGA_BOOK_CLUB_SCHEDULE.test(event.description || "")
      && !/\bJan(?:uary)?\.?\s+14\b/i.test(event.description),
    facts: {
      attendanceStatus: "needs-confirmation",
      blurb: "Check the date with Saratoga Library before joining this Mandarin book discussion.",
    },
    appendAttendanceNote: "The library calendar lists January 14, but the club's 2027 meeting schedule starts February 11.",
    copyReplacements: [
      [/The Chinese Book Club of Saratoga Library will meet on the second Thursday every other month for the rest of the year unless noted otherwise\.\s*/i, ""],
      [SARATOGA_BOOK_CLUB_SCHEDULE, ""],
      [/The February book selection will be announced at the Dec 10, 2026 book club meeting\.\s*/i, ""],
    ],
  },
  // The hosts describe a group discussion and close the doors ten minutes in.
  // https://deathcafe.com/deathcafe/25940/
  {
    date: "2026-12-14",
    id: "inbound-1f3d8a25864e2564",
    facts: (event) => ({
      url: event.url || "https://deathcafe.com/deathcafe/25940/",
      venue: "Sunnyvale Main Library, Program Room",
      address: "665 W. Olive Ave., Sunnyvale, CA 94086",
      category: "community",
      cost: "free",
    }),
    appendAttendanceNote: "Doors close at 6:40 PM.",
  },
  // The library's reading list gives the December title, time and age minimum.
  {
    date: "2026-12-18",
    id: "inbound-468c1b13ee50dba2",
    facts: (event) => ({
      url: event.url || "https://sunnyvale.bibliocommons.com/v2/list/display/1629367999/2884811877",
      address: "550 E. Remington Drive, Sunnyvale, CA 94087",
      cost: "free",
      audienceAge: "adult",
    }),
    appendAttendanceNote: "Open to ages 50 and older. No membership required.",
  },
  // LibCal's program details specify ages 18+ and signup for a reminder.
  {
    date: "2026-12-15",
    url: "https://sunnyvale.libcal.com/event/17087180",
    facts: {
      venue: "Sunnyvale Main Library, Program Room",
      category: "arts",
      address: "665 W. Olive Ave., Sunnyvale, CA 94086",
      audienceAge: "adult",
      registration: REGISTRATION_NONE,
      description: "Make holiday gift bows from old books. Supplies are available on a first-come, first-served basis.",
      blurb: "Turn old books into holiday gift bows. Participants get supplies in order of arrival.",
    },
    appendAttendanceNote: "Open to adults 18 and older. Use the optional signup to receive an email reminder.",
  },
  // The library's signup panel names the booking methods and sets a five-gift
  // maximum. Its body gives conflicting instructions about exactly five gifts.
  // https://sjpl.bibliocommons.com/v2/events/6af623969bd80b004519050a
  {
    date: "2026-12-15",
    url: "https://sjpl.bibliocommons.com/events/6af623969bd80b004519050a",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6af623969bd80b004519050a"],
    appendAttendanceNote: "Reserve in person at Evergreen Library or call 408-808-3060. Walk-ins with fewer than five gifts are welcome as time allows.",
    copyReplacements: [[
      "Limit 5 gifts per 15-minute time slot: Please register for multiple time slots if you have 5 or more gifts.",
      "Each 15-minute slot covers up to five gifts.",
    ]],
  },
  // The Pacific Art League newsletter confirms free admission. Its public
  // calendar gives the date and time and supplies a direct link.
  {
    date: "2026-12-12",
    id: "inbound-089c31705e16847f",
    facts: {
      cost: "free",
      url: "https://www.pacificartleague.org/community-events/palo-alto-art-walk-1-e544y",
    },
  },
  // The Digital Economy Lab lists separate signups for Room 119 and Zoom.
  // https://digitaleconomy.stanford.edu/event/annie-liang-del-seminar-series/
  {
    date: "2026-12-14",
    url: "https://events.stanford.edu/event/annie-liang-ai-and-the-production-of-ideas",
    facts: event => ({
      // Stanford's public calendar explicitly labels this a free event.
      cost: event.cost ?? "free",
      onlineUrl: event.onlineUrl || "https://stanford.zoom.us/webinar/register/WN_O5bHzkZERAix1uazFXPuJQ",
    }),
    appendAttendanceNote: "Use the organizer's event page to register for in-person or Zoom attendance.",
  },
  // The public calendar lists the Grand Rounds Room and a Zoom registration
  // link for this occurrence. The signup applies only to Zoom attendance.
  {
    date: "2026-12-15",
    url: "https://events.stanford.edu/event/copy-of-pediatric-grand-rounds-cme-the-pediatricians-role-in-enhancing-longevity",
    facts: event => ({
      onlineUrl: event.onlineUrl || "https://stanford.zoom.us/webinar/register/WN_hWgzeAjQTzGXbN3tWaXRBQ",
    }),
    appendAttendanceNote: "Attend in the Grand Rounds Room or register through Stanford's event page to join by Zoom.",
  },
  // The Los Altos presenter explicitly includes teens. Preserve the library's
  // adult tags and use the same mixed audience as its other teen/adult classes.
  // https://sccl.bibliocommons.com/v2/events/6b173e196aa6bd003a335fc0
  {
    date: "2027-01-15",
    matches: event => /^https:\/\/sccl\.bibliocommons\.com\/(?:v2\/)?events\/6b173e196aa6bd003a335fc0\/?$/.test(event.url || "")
      && /\b(?:program is designed|this workshop is) for adults and teens\b/i.test(event.description || ""),
    facts: { audienceAge: "all" },
  },
  // The venue lists the February 9 show and links to its box office. The
  // partner link supplied by Ticketmaster does not reliably open.
  {
    date: "2027-02-09",
    matches: event => event.source === "Ticketmaster"
      && /^https:\/\/(?:www\.)?ticketweb\.com\/event\/[^/]+\/15104613\/?(?:[?#]|$)/i.test(event.url || ""),
    facts: { url: HERMANOS_DE_LECHE_VENUE_PAGE },
  },
  // The box office confirms the March 20 performance and an 18+ minimum.
  {
    date: "2027-03-20",
    matches: event => /^https:\/\/(?:www\.)?ticketmaster\.com\/(?:[^/]+\/)?event\/1C0064F195F0B0D1\/?(?:[?#]|$)/i.test(event.url || ""),
    facts: event => ({
      url: BALD_AND_BEAUTIFUL_TICKETS,
      audienceAge: "adult", kidFriendly: false, sourceAudiences: ["Adults, ages 18+"],
      ...(event.time === "7:30 PM" ? {
        occurrenceEvidence: {
          kind: "first-party-occurrence-page", sourceUrl: BALD_AND_BEAUTIFUL_TICKETS, date: event.date, time: event.time,
        },
      } : {}),
    }),
    appendAttendanceNote: "Ages 18 and up.",
  },
  // Cupertino's notice describes a neighborhood meeting about the former
  // restaurant space. File it with other civic discussions.
  {
    date: "2026-12-17",
    url: "https://www.cupertino.gov/Meetings/Notice-of-Neighborhood-Meeting",
    aliasUrls: ["https://www.cupertino.gov/Events-directory/Discuss-Use-of-the-Space-at-the-Former-Blue-Pheasant-Restaurant"],
    facts: { category: "community" },
  },
  // The Berryessa listing still allows walk-ins to take forfeited seats
  // when the signup panel shows that advance registration is full.
  {
    date: "2026-12-13",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6b0cc404d1d542002cca2b68\/?$/.test(event.url || "")
      && /\bRegistrants who are more than 15 minutes late may lose their registered spot to a walk-in participant\b/i.test(event.description || ""),
    appendAttendanceNote: "Walk-ins may take spots released by registrants who are more than 15 minutes late.",
  },
  // Cambrian advertises a printer demonstration and a possible giveaway.
  {
    date: "2026-12-13",
    url: "https://sjpl.bibliocommons.com/events/6a060f20748daf857d58a480",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6a060f20748daf857d58a480"],
    facts: {
      blurb: "Learn the basics of Tinkercad and watch a 3D printer demonstration. Participants may receive a 3D-printed giveaway.",
    },
  },
  // Both Calabazas workshops have participants design in Tinkercad and pick
  // up the resulting print later. The December 12 project is a snowflake.
  ...["69ebedec1e64afd01e6b7c52", "6a945a1a29a7dd0d6747c642"].map(id => ({
    date: "2026-12-12",
    url: "https://sjpl.bibliocommons.com/events/" + id,
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/" + id],
    facts: { blurb: "Design a snowflake in Tinkercad at Calabazas Library and pick up your 3D print later." },
  })),
  // For these Seven Trees sessions the signup form requires registration
  // and the organizer's description only recommends it. Preserve any later
  // full/closed status, or a change that makes the two instructions agree.
  {
    date: "2026-12-12",
    matches: (event) => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/(?:6b049c0495b0491ca0048619|6b04a094682b471c94d11909)\/?$/.test(event.url || "")
      && event.registration === REGISTRATION_REQUIRED
      && /\bregistration (?:is )?recommended\b/i.test(event.description || ""),
    ...SEVEN_TREES_SIGNUP_CONFLICT,
  },
  // The December 12 calendar slot and all three descriptions' repeat-class
  // instructions agree. The Spanish and Vietnamese headings still say Dec 5.
  // The booking panel tracks reservations and the body explains walk-in access.
  // https://sjpl.bibliocommons.com/v2/events/6ac3c7f7ebad2200454330e1
  {
    date: "2026-12-12",
    url: "https://sjpl.bibliocommons.com/events/6ac3c7f7ebad2200454330e1",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6ac3c7f7ebad2200454330e1"],
    facts: event => {
      const walkInTerms = /\bif seats are still available, students in grades 4[-–]8 can walk in\b[^.!?]*\bbefore 3\s*PM\b/i;
      const note = "Students in grades 4–8 can walk in and sign in before 3 PM if seats are available.";
      if (!walkInTerms.test(event.description || "") || event.attendanceNote?.includes(note)) return {};
      return { attendanceNote: [event.attendanceNote, note].filter(Boolean).join(" ") };
    },
    copyReplacements: [
      [/(?<heading>\bSábado,?\s+)5(?=\s+de diciembre de 2026\b)/iu, "$<heading>12"],
      [/(?<heading>\bThứ Bảy,\s+ngày\s+)5(?=\s+tháng 12 năm 2026\b)/u, "$<heading>12"],
    ],
  },
  // The Milpitas Library listing addresses parents and caregivers of children
  // from birth through eighth grade. The category in its feed is a library tag.
  {
    date: "2026-12-13",
    url: "https://sccl.bibliocommons.com/events/6b18acbe46eae020a0a30147",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6b18acbe46eae020a0a30147"],
    facts: { category: "education", audienceAge: "adult", kidFriendly: false },
  },
  // Stanford's December 10 listing describes a free tour with limited capacity.
  {
    date: "2026-12-10",
    url: "https://events.stanford.edu/event/copy-of-fulltour-denning-house-home-to-knight-hennessy-scholars-8294",
    facts: event => ({ cost: event.cost ?? "free" }),
    appendAttendanceNote: "Tour size is limited.",
  },
  // The December 11 occurrence and branch calendar agree on the time.
  // Omit the conflicting recurrence only for this dated meeting.
  {
    date: "2026-12-11",
    url: "https://sjpl.bibliocommons.com/events/690e61a19b8793410094ae67",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/690e61a19b8793410094ae67"],
    copyReplacements: [[
      /\b(meets in person) on the third Friday of each month(?= from 4\s*[-–]\s*5\s*PM in the Community Room\.)/i,
      "$1",
    ]],
  },
  // The library opens sign-up at the desk on the day of this session.
  {
    date: "2026-12-06",
    url: "https://sjpl.bibliocommons.com/events/69c588e69057005337d09001",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/69c588e69057005337d09001"],
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: ALVISO_STEM_SIGNUP,
    copyReplacements: [[
      /\bIn-person registration(?: is)? required\. (?:Participants can register for the program 30 minutes prior to the start of the program at the information desk|Sign up at the information desk 30 minutes before the program)\./i,
      ALVISO_STEM_SIGNUP,
    ]],
  },
  // The description identifies parents and caregivers as the workshop audience.
  {
    date: "2026-12-07",
    url: "https://sccl.bibliocommons.com/events/6a8e25f42dac6e003721b7ac",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6a8e25f42dac6e003721b7ac"],
    facts: { category: "education", audienceAge: "adult", kidFriendly: false },
  },
  // Stanford's event page lists free admission and welcomes drop-ins.
  // The sparse Localist row omits those details and the room.
  {
    date: "2026-12-07",
    matches: event => event.url === "https://events.stanford.edu/event/coffee-donuts-doughboys-at-hoover-tower"
      && (event.cost == null || event.cost === "free")
      && (event.registration == null || event.registration === REGISTRATION_NONE),
    facts: (event) => ({
      cost: "free",
      registration: REGISTRATION_NONE,
      ...(!event.description?.trim() ? {
        description: "Hoover Institution archivists share photographs of World War I soldiers and the librarians who brought them reading materials. Coffee and donuts are available while supplies last.",
        blurb: "See World War I photographs and meet Hoover archivists. Coffee and donuts are available while supplies last.",
      } : {}),
    }),
    appendAttendanceNote: "Drop-ins welcome in the Hoover Tower Rotunda.",
  },
  // The event page lists free admission and links to Zoom webinar registration.
  {
    date: "2026-12-09",
    url: "https://events.stanford.edu/event/challenges-in-humanitarian-health-focus-on-sudan",
    facts: {
      cost: "free",
      registration: REGISTRATION_REQUIRED,
      onlineUrl: "https://stanford.zoom.us/webinar/register/WN_2c-5muWkToepx9iYecQ5Xw",
      description: "Humanitarian aid experts discuss what patients and health workers face in Sudan and how they deliver care during the conflict.",
    },
    appendAttendanceNote: "Select Register on Stanford’s event page to sign up for the free Zoom webinar.",
  },
  // Stanford lists these concerts in different rooms of Braun Music Center.
  {
    date: "2026-12-07",
    url: "https://events.stanford.edu/event/chamber-showcase-1-fall26",
    facts: { venue: "Braun Music Center, Campbell Recital Hall" },
  },
  {
    date: "2026-12-06",
    url: "https://events.stanford.edu/event/matthew-welch-graduate-composers",
    facts: { category: "music", venue: "Braun Music Center, Braun Rehearsal Hall" },
    // Stanford names four composers without giving the number of works.
    copyReplacements: [["premiere four new Highland bagpipe pieces", "premiere new works for Highland bagpipe"]],
  },
  {
    date: "2026-12-06",
    url: "https://events.stanford.edu/event/azure-family-holiday-concert-2026",
    facts: { venue: "Braun Music Center, Campbell Recital Hall" },
  },
  // The program identifies this as a jazz concert at the Carriage House
  // Theatre. Keep availability and pricing from the dated box office page.
  // https://montalvoarts.org/experience/carriage-house-concerts/david-benoit/
  {
    date: "2026-12-11",
    url: "https://my.montalvoarts.org/3112/3156",
    aliasUrls: [
      "https://my.montalvoarts.org/3112/3156?promo=",
      "https://montalvoarts.org/experience/carriage-house-concerts/david-benoit/",
      "https://montalvoarts.org/experience/carriage-house-concerts/david-benoit/?promo=",
    ],
    facts: (event) => ({
      url: "https://my.montalvoarts.org/3112/3156",
      venue: "Carriage House Theatre",
      address: MONTALVO_VISITOR_ADDRESS,
      category: "music",
      time: event.time ?? "7:30 PM",
    }),
  },
  // https://montalvoarts.org/experience/carriage-house-concerts/jazz-at-lincoln-center-2/
  {
    date: "2027-01-27",
    url: "https://my.montalvoarts.org/3115/3160",
    aliasUrls: [
      "https://my.montalvoarts.org/3115/3160?promo=",
      "https://montalvoarts.org/experience/carriage-house-concerts/jazz-at-lincoln-center-2/",
    ],
    facts: event => ({
      category: "music",
      venue: "Carriage House Theatre, Montalvo Arts Center",
      url: "https://my.montalvoarts.org/3115/3160",
      time: event.time ?? "7:30 PM",
      ...(event.address === "15400 Montalvo Rd, Saratoga, CA 95071" ? { address: MONTALVO_VISITOR_ADDRESS } : {}),
    }),
  },
  // The dated program includes a guided wine tasting. The calendar excerpt
  // omits it, so the default audience classifier otherwise allows kids' plans.
  {
    date: "2027-02-12",
    url: "https://www.keplers.org/upcoming-events-internal/mondavi",
    facts: {
      audienceAge: "adult",
      kidFriendly: false,
      description: "A wine tasting led by Kristin Campbell of San Francisco Wine School follows the discussion.",
      blurb: "Hear Michael Mondavi and David Glancy discuss how Napa Valley's wine industry developed.",
    },
  },
  // The Chinese Historical & Cultural Project confirms the ceremony and
  // location. The city's park page and council memo give different acreages.
  // https://www.sanjoseca.gov/your-government/departments-offices/parks-recreation-neighborhood-services/in-the-works
  {
    date: "2026-12-09",
    matches: (event) => event.source === "City Newsletter" && event.city === "san-jose"
      && event.title === "Bill Kee Park Groundbreaking Ceremony" && /\bRinconada Drive\b/i.test(event.address || ""),
    facts: {
      url: "https://www.chcp.org/event-6937087",
      venue: "Bill Kee Park site",
      category: "community",
      kidFriendly: false,
      description: "San José breaks ground on Bill Kee Park at the end of Rinconada Drive. The park plans include a playground, a walking loop, a pollinator garden, public art and a stormwater capture area.",
      blurb: "Join the Bill Kee Park groundbreaking at the end of Rinconada Drive in South San José.",
    },
  },
  // Chanticleer's own matinee page gives the end time, and its box office
  // confirms that tickets are sold for this performance.
  // https://www.cityboxoffice.com/performancelisting.asp?venue=17&venuename=Mission+Santa+Clara+de+Asis
  {
    date: "2026-12-23",
    url: CHANTICLEER_MATINEE_URL,
    aliasUrls: ["https://events.scu.edu/center-for-spirituality-and-faith/event/517236-chanticleer-concert"],
    matches: event => isSharedMissionConcert(event, "517236", "4:00 PM"),
    facts: {
      title: "A Chanticleer Christmas",
      url: CHANTICLEER_MATINEE_URL,
      time: "4:00 PM", endTime: "6:00 PM", cost: "paid",
      address: "500 El Camino Real, Santa Clara, CA",
      description: "Purchase tickets through the concert page.",
      blurb: "Hear Chanticleer sing its Christmas program at Mission Santa Clara de Asís.",
    },
  },
  // Chanticleer's dated evening page links directly to its box office.
  {
    date: "2026-12-23",
    url: CHANTICLEER_EVENING_URL,
    aliasUrls: ["https://events.scu.edu/center-for-spirituality-and-faith/event/517241-chanticleer-concert"],
    matches: event => isSharedMissionConcert(event, "517241", "6:30 PM"),
    facts: {
      title: "A Chanticleer Christmas — Evening Performance",
      url: CHANTICLEER_EVENING_URL,
      time: "6:30 PM", endTime: "8:30 PM", cost: "paid",
      address: "500 El Camino Real, Santa Clara, CA",
      description: "Purchase tickets through the concert page.",
      blurb: "Hear Chanticleer's evening Christmas concert at Mission Santa Clara de Asís.",
    },
  },
  // The team flyer gives the first and last tip-offs. SJSU and Visit San Jose
  // list different Saturday end times, so the calendar omits the finish.
  // https://www.goldenstateroadwarriors.com/events/all-events/duncan-memorial-home-tournament
  // https://www.sanjose.org/events/golden-state-road-warriors-50th-anniversary-nwba-wheelchair-tournament
  {
    date: "2026-12-05",
    url: "https://events.sjsu.edu/event/125-126-duncan-memorial-wheelchair-basketball-tournament",
    facts: {
      title: "Duncan Memorial Wheelchair Basketball Tournament", category: "sports",
      venue: "Spartan Complex Gym", address: "1 Washington Square, San José, CA",
      time: "9:00 AM", endTime: null, cost: "free", kidFriendly: true,
      description: "The Golden State Road Warriors host a free tournament at San José State. Saturday's five games start at 9 AM, with the last tip-off at 3:30 PM. Sunday's games also start at 9 AM.",
      blurb: "Watch the Golden State Road Warriors and visiting teams play wheelchair basketball at San José State.",
    },
  },
  // SAP Center puts the hospitality package below the game's Buy Tickets
  // button. The package copy, including its guest appearance times, is for
  // separate admission outside the arena.
  {
    date: "2026-12-11",
    url: "https://www.sapcenter.com/events/detail/sharks-vs-kings-27",
    facts: {
      description: "The San Jose Sharks host the Los Angeles Kings at SAP Center on Healthcare Heroes night.",
      blurb: "Watch the Sharks play the Los Angeles Kings at SAP Center.",
    },
    appendAttendanceNote: SHARKS_BREAKAWAY_TICKET_NOTE,
  },
  {
    date: "2027-01-02",
    url: "https://www.sapcenter.com/events/detail/sharks-vs-kings-31",
    facts: {
      description: "The San Jose Sharks host the Toronto Maple Leafs at SAP Center for the Next Gen game. The team lists a Sharkie plush keychain giveaway.",
      blurb: "The San Jose Sharks host the Toronto Maple Leafs at SAP Center for the Next Gen game. The team lists a Sharkie plush keychain giveaway.",
    },
    appendAttendanceNote: SHARKS_BREAKAWAY_TICKET_NOTE,
  },
  {
    date: "2027-01-08",
    url: "https://www.sapcenter.com/events/detail/sharks-vs-kings-34",
    facts: {
      description: "The San Jose Sharks host the Washington Capitals at SAP Center on Sharks x Love Island night. The team lists a themed tote bag giveaway.",
      blurb: "The San Jose Sharks host the Washington Capitals at SAP Center on Sharks x Love Island night. The team lists a themed tote bag giveaway.",
    },
    appendAttendanceNote: SHARKS_BREAKAWAY_TICKET_NOTE,
  },
  {
    date: "2027-01-09",
    url: "https://www.sapcenter.com/events/detail/sharks-vs-kings-35",
    facts: {
      description: "The San Jose Sharks host the New York Rangers at SAP Center on First Responders Appreciation night.",
      blurb: "The San Jose Sharks host the New York Rangers at SAP Center on First Responders Appreciation night.",
    },
    appendAttendanceNote: SHARKS_BREAKAWAY_TICKET_NOTE,
  },
  // The arena and team list a 1 PM game. The 5–6:30 PM appearance times in
  // the arena's Breakaway Bay package copy do not apply to this game.
  // https://www.nhl.com/sharks/news/sharks-announce-2026-27-regular-season-schedule
  {
    date: "2027-01-18",
    url: "https://www.sapcenter.com/events/detail/sharks-vs-kings-36",
    facts: {
      description: "The San Jose Sharks host the Utah Mammoth at SAP Center for the Black Excellence Celebration game.",
      blurb: "Watch the San Jose Sharks take on the Utah Mammoth at SAP Center.",
    },
    appendAttendanceNote: SHARKS_BREAKAWAY_TICKET_NOTE,
  },
  // The team confirms the giveaway and outdoor activities for this matinee.
  // The arena's separate hospitality copy repeats evening guest hours.
  // https://www.nhl.com/sharks/news/san-jose-sharks-turn-it-all-teal-community-culture-update-january-2027
  {
    date: "2027-01-30",
    url: "https://www.sapcenter.com/events/detail/sharks-vs-kings-39",
    facts: {
      description: "The San Jose Sharks host the Chicago Blackhawks for Star Wars Night at SAP Center. The Sharks announced a Stormtrooper rope hat giveaway, plus a photo spot and Plinko outdoors at Breakaway Bay.",
      blurb: "Cheer the Sharks against Chicago on Star Wars Night, with a Stormtrooper rope hat giveaway.",
    },
    appendAttendanceNote: SHARKS_BREAKAWAY_TICKET_NOTE,
  },
  // The Conservancy links to the co-host's dated pruning workshop and lists
  // the orchard address in its description. Coleman Avenue is the parking lot.
  // https://www.ucanr.edu/site/uc-master-gardeners-santa-clara-county/event/gdg-hands-workshop-dormant-fruit-tree-pruning-san
  {
    date: "2027-01-09",
    matches: event => event.source === "Guadalupe River Park Conservancy"
      && event.url === "https://grpg.org/calendar/events/"
      && /^Hands-On Workshop: Dormant Fruit Tree (?:Planting|Pruning) with UC Master Gardeners of Santa Clara County$/i.test(event.title || ""),
    facts: event => {
      const missingLocation = "The organizer's calendar does not list a meeting location. Confirm it with Guadalupe River Park Conservancy before going.";
      const attendanceNote = event.attendanceNote?.replace(missingLocation, "").trim();
      return {
        title: "Hands-On Workshop: Dormant Fruit Tree Pruning with UC Master Gardeners of Santa Clara County",
        venue: "Guadalupe River Park Historic Orchard",
        address: "425 Seymour Street, San Jose, CA 95110",
        cost: "free",
        description: "Join UC Master Gardeners and the Guadalupe River Park Conservancy for a short class and hands-on practice pruning dormant fruit trees. Sign up through the organizer's listing. Parking is at 438 Coleman Ave. by the Rotary PlayGarden. Follow the paved path to the right of the PlayGarden, continue along the orchard fence and turn left. Allow about 10 minutes for the walk. Wear sturdy, closed-toe shoes and bring water and a phone for check-in. The orchard restrooms are closed for construction. Heavy rain may cancel the workshop.",
        blurb: "Practice pruning dormant fruit trees with UC Master Gardeners at the Historic Orchard.",
        ...(event.attendanceNote?.includes(missingLocation) ? {
          attendanceNote: attendanceNote || undefined,
          ...(event.attendanceStatus === "needs-confirmation" && !attendanceNote
            ? { attendanceStatus: undefined } : {}),
        } : {}),
      };
    },
  },
  // The newsletter captured Saturday only. San José Made lists both days
  // and sells timed kitten lounge tickets separately from market entry.
  {
    dateFrom: "2026-12-12",
    dateThrough: "2026-12-13",
    matches: event => event.url === "https://www.sanjosemade.com/pages/winter-wonder-market-2026"
      && /^San Jos[eé] Winter Wonder Market$/i.test(event.title || ""),
    facts: {
      ongoing: true, startDate: "2026-12-12", endDate: "2026-12-13",
      time: "11:00 AM", endTime: "6:00 PM", cost: "free", kidFriendly: true,
      address: "435 S. Market Street, San José, CA 95110",
    },
    appendAttendanceNote: "Market admission is free. The optional Mini Cat Town kitten lounge costs $15 per person for 15 minutes.",
  },
  // The 3 PM 5K and the later children's race have different start lines.
  {
    date: "2026-12-13",
    matches: event => event.title === "Silicon Valley Santa Run"
      && event.url === "https://www.santarunsv.com/Race/CA/SanJose/SantaRunSiliconValley",
    facts: {
      cost: "paid", registration: REGISTRATION_REQUIRED, kidFriendly: true,
      address: "W. Santa Clara Street and Almaden Avenue, San José, CA 95113",
    },
    appendAttendanceNote: "The 5K starts at 3 PM. The Kids Reindeer Dash for ages 2–7 starts at 4:30 PM at the finish line, 125 S. Market Street.",
  },
  // Visit San Jose confirms the nightly run. Newsletter intake captured only December 9.
  // https://www.sanjose.org/events/snowfall-circle
  {
    dateFrom: "2026-11-27",
    dateThrough: "2027-01-03",
    matches: (event) => event.title === "Snowfall on the Circle"
      && event.url === "https://sjdowntown.com/event-details/?slug=snowfall-on-the-circle",
    facts: {
      // The newsletter mentions background music at the holiday light show.
      category: "community",
      ongoing: true,
      startDate: "2026-11-27",
      endDate: "2027-01-03",
      time: "6:00 PM",
      endTime: null,
      venue: "Circle of Palms Plaza",
      address: "127 S Market St, San Jose, CA 95113",
    },
  },
  {
    date: "2026-12-12",
    matches: (event) => event.source === "City Newsletter" && event.city === "sunnyvale"
      && (!event.url || event.url === SUNNYVALE_EASYTECH_BULLETIN)
      && event.title === "EasyTech Seniors: Emergency Features on Your Smartphone",
    // The bulletin confirms the Fiction Room and free walk-in admission.
    // https://www.library.sunnyvale.ca.gov/about-us/locations-hours
    facts: event => ({
      url: SUNNYVALE_EASYTECH_BULLETIN,
      audienceAge: "adult",
      address: event.address && event.address !== event.venue
        ? event.address : "665 W. Olive Ave., Sunnyvale, CA 94086",
      cost: "free",
      registration: event.registration ?? REGISTRATION_NONE,
    }),
  },
  // The library's January 1 bulletin confirms free drop-in admission for
  // these five programs. Keep any later organizer link or signup restriction.
  ...[
    ["2027-01-04", "Mindfulness Monday", "Sunnyvale Main Library Program Room", SUNNYVALE_MAIN_LIBRARY_ADDRESS],
    ["2027-01-06", "Silent Book Club", "Sunnyvale Main Library Program Room", SUNNYVALE_MAIN_LIBRARY_ADDRESS],
    ["2027-01-08", "Yarn Lab", "Sunnyvale Main Library Program Room", SUNNYVALE_MAIN_LIBRARY_ADDRESS],
    ["2027-01-08", "Beginner Cantonese Club", "Lakewood Branch Library Program Room", SUNNYVALE_LAKEWOOD_LIBRARY_ADDRESS],
    ["2027-01-09", "EasyTech Seniors: Sunnyvale Beam App", "Sunnyvale Main Library Program Room", SUNNYVALE_MAIN_LIBRARY_ADDRESS],
  ].map(([date, title, venue, address]) => ({
    date,
    matches: event => event.source === "City Newsletter" && event.city === "sunnyvale"
      && event.title === title && event.venue === venue
      && (!event.url || event.url === SUNNYVALE_JANUARY_LIBRARY_BULLETIN),
    facts: event => ({
      url: SUNNYVALE_JANUARY_LIBRARY_BULLETIN,
      address: event.address && event.address !== event.venue ? event.address : address,
      cost: event.cost ?? "free",
      ...(!event.registration && !event.attendanceStatus ? { registration: REGISTRATION_NONE } : {}),
    }),
  })),
  // Palo Alto's event page spells the workshop title with both hyphens and
  // offers a waitlist when registration is full.
  {
    date: "2027-01-23",
    matches: event => event.source === "Palo Alto City Library"
      && /^https:\/\/paloalto\.bibliocommons\.com\/(?:v2\/)?events\/6ab40a5c3dd190003e73fdd2\/?$/.test(event.url || ""),
    facts: event => ({
      title: "STEAM Lab Saturday: Build-a-Bridge!",
      ...(event.registration === REGISTRATION_FULL
          && (!event.attendanceNote || event.attendanceNote === "Only children need to register.")
        ? { attendanceNote: "Only children need to register. Check the library's event page for waitlist availability." }
        : {}),
    }),
  },
  // The library's Eventbrite listing gives $0 tickets and the Redwood Room.
  {
    date: "2027-01-13",
    matches: event => event.title === "Dr. Martin Luther King Jr. Choral Reading"
      && event.venue === "Central Park Library"
      && /^https:\/\/www\.eventbrite\.com\/e\/central-participate-in-a-dr-mlk-jr-choral-reading-tickets-2005991632974\/?(?:\?.*)?$/.test(event.url || ""),
    facts: event => ({
      url: "https://www.eventbrite.com/e/central-participate-in-a-dr-mlk-jr-choral-reading-tickets-2005991632974",
      address: event.address && event.address !== event.venue
        ? event.address : "2635 Homestead Road, Santa Clara, CA 95051",
      cost: event.cost ?? "free",
    }),
    appendAttendanceNote: "The reading takes place in the Redwood Room.",
  },
  // Mountain View's January Aquatics eNewsletter gives the same 4–6:30 PM
  // hours each day from Feb. 22 to 25 and calls the assessments free drop-ins.
  // https://sanfrancisco.vivinavi.com/eng/mc/desc/_wid_9ffa0644edfb7ba35a9850644fa887d52289012701
  {
    dateFrom: "2027-02-22",
    dateThrough: "2027-02-25",
    matches: event => event.source === "City Newsletter" && event.city === "mountain-view"
      && event.title === "Free Drop-In Swim Lesson Assessments",
    facts: event => ({
      ongoing: true,
      startDate: "2027-02-22", endDate: "2027-02-25",
      time: "4:00 PM",
      endTime: event.endTime ?? "6:30 PM",
      venue: event.venue || "Rengstorff Park Aquatics Center",
      address: event.address || "2073 Crisanto Ave, Mountain View, CA 94040",
      url: event.url || "https://www.mountainview.gov/our-city/departments/community-services/recreation/aquatics-pools",
      cost: event.cost ?? "free",
      ...(!event.registration && !event.attendanceStatus ? { registration: REGISTRATION_NONE } : {}),
    }),
  },
  // The museum's dated page confirms the event and provides the ticket link.
  {
    date: "2027-02-12",
    matches: event => event.title === "Kiku Healing Series: To Be Heard / Not Ignored Sound Bath"
      && /^Japanese American Museum of San Jos[eé](?:,|$)/.test(event.venue || "")
      && /^https:\/\/(?:app\.donorview\.com\/Event\/EventInfo\?|www\.jamsj\.org\/upcoming-events\/kiku-2-12\/?$)/.test(event.url || ""),
    facts: { url: "https://www.jamsj.org/upcoming-events/kiku-2-12" },
  },
  {
    date: "2027-03-06",
    matches: (event) => event.source === "City Newsletter" && event.city === "sunnyvale"
      && !event.url && event.title === "Community Clothing Swap" && /Sunnyvale Community Center/i.test(event.venue || ""),
    facts: {
      url: "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/43292b7",
      venue: "Sunnyvale Community Center, Community Room",
    },
  },
  // The December 17 Cookbook Club newsletter supplies the theme and meeting
  // time. Los Gatos Library encourages a photo and discussion of the recipe.
  // https://www.losgatosca.gov/2338/Book-Clubs
  {
    date: "2027-01-27",
    matches: event => event.source === "City Newsletter" && event.id === "inbound-de17c00c33839abe"
      && event.venue === "Los Gatos Library" && event.title === "Cookbook Club: Quick and/or Easy",
    facts: event => ({
      ...(!event.url && { url: "https://www.losgatosca.gov/2338/Book-Clubs" }),
      ...((!event.blurb || event.blurb.startsWith("Bring a quick-and-easy dish,")) && {
        blurb: "Try a quick or easy recipe at home, then talk about what you made and the book you used.",
      }),
    }),
  },
  // Saratoga Source (December 4 and 11) closes signup three days before
  // each workday or when full. The last instant of the stated Pacific day
  // is an upper bound only. The Saturday signup form also requires
  // parental permission for youth, including those volunteering independently.
  // https://saratoga.volunteerlocal.com/volunteer/?id=53322
  ...[["2026-12-16", "13"], ["2026-12-19", "16"]].map(([date, lastDay]) => {
    const registrationClosesBy = new Date("2026-12-" + lastDay + "T23:59:59.999-08:00").toISOString();
    return {
      date,
      matches: event => event.source === "City Newsletter" && event.city === "saratoga"
        && event.url === "https://saratoga.volunteerlocal.com/volunteer/?id=53322"
        && /^Let's Work! Quarry Park Volunteer (?:Clean-Up|Workday)$/i.test(event.title || "")
        && (!event.description || /\bRegistration closes three days before the workday or when (?:full|all spots are filled)\./i.test(event.description))
        && (!event.registrationClosesBy || event.registrationClosesBy === registrationClosesBy),
      facts: { registration: REGISTRATION_REQUIRED, registrationClosesBy, audienceAge: "all", kidFriendly: false },
      appendAttendanceNote: [
        "Attend only if you signed up by December " + lastDay + " and received a confirmation email from the city.",
        date === "2026-12-19" ? "Youth volunteers need a parent's permission." : null,
      ],
    };
  }),
  // Stanford's public listing confirms free admission in the event description.
  {
    date: "2026-12-05",
    url: "https://events.stanford.edu/event/mfa-open-studios-8590",
    facts: { cost: "free" },
  },
  // The Vineland booking form requires signup by 12:30, but the class
  // description only recommends it. Preserve any later full or closed state.
  // https://sjpl.bibliocommons.com/v2/events/6af74ec922b92c0041a99a62
  {
    date: "2026-12-16",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6af74ec922b92c0041a99a62\/?$/.test(event.url || "")
      && event.registration === REGISTRATION_REQUIRED
      && event.registrationClosesBy === "2026-12-16T20:30:00.000Z"
      && /\bRegistration highly recommended\./i.test(event.description || ""),
    facts: { registration: null, registrationClosesBy: null, attendanceStatus: "needs-confirmation" },
    copyReplacements: [[/\s*\bRegistration highly recommended\./i, ""]],
    appendAttendanceNote: "The booking form requires registration by 12:30 PM on December 16. The class description strongly recommends signing up. Check with Vineland Library about walk-ins.",
  },
  // Cupertino's booking panel requires signup and its event copy recommends it.
  // https://sccl.bibliocommons.com/v2/events/6afe82e4e4f7a1002c08eba4
  {
    date: "2026-12-29",
    matches: (event) => /^https:\/\/sccl\.bibliocommons\.com\/(?:v2\/)?events\/6afe82e4e4f7a1002c08eba4\/?$/.test(event.url || "")
      && event.registration === REGISTRATION_REQUIRED
      && /\bregistration recommended\./i.test(event.description || ""),
    facts: { registration: null, registrationClosesBy: null, attendanceStatus: "needs-confirmation" },
    copyReplacements: [[/\s*\bRegistration recommended\./i, ""]],
    appendAttendanceNote: "The booking form requires signup and closes at 4 PM. The event description recommends signing up. Check with Cupertino Library about walk-ins.",
  },
  // Bascom's booking form requires signup and the program copy makes it optional.
  // https://sjpl.bibliocommons.com/v2/events/6a83713669166f088b92df7e
  {
    date: "2026-12-08",
    matches: (event) => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a83713669166f088b92df7e\/?$/.test(event.url || "")
      && event.registration === REGISTRATION_REQUIRED
      && /\bregistration is recommended but not required\./i.test(event.description || ""),
    facts: { registration: null, registrationClosesBy: null, attendanceStatus: "needs-confirmation" },
    copyReplacements: [[/\s*\bRegistration is recommended but not required\./i, ""]],
    appendAttendanceNote: "The booking form requires signup. The program description makes signup optional. Check with Bascom Library about walk-ins.",
  },
  // The book club takes registrations at its reference desk.
  {
    date: "2026-12-29",
    matches: (event) => /^https:\/\/sccl\.bibliocommons\.com\/(?:v2\/)?events\/6afe842e22b92c0041aae375\/?$/.test(event.url || "")
      && /\bin[- ]person registration required\b/i.test(event.description || ""),
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Register in person at Cupertino Library's children's reference desk.",
  },
  // Stanford Live sells tickets directly from the recital page.
  {
    date: "2027-05-02",
    url: "https://live.stanford.edu/events/26-27season/bing-concert-hall/lucas-and-arthur-jussen/",
    matches: event => event.source === "City Newsletter"
      && event.title === "Lucas & Arthur Jussen Piano Duo Recital"
      && event.venue === "Bing Concert Hall" && event.city === "palo-alto"
      && event.url === "https://stanfordlive.stanford.edu",
    facts: {
      url: "https://live.stanford.edu/events/26-27season/bing-concert-hall/lucas-and-arthur-jussen/",
      cost: "paid",
    },
  },
  // Stanford's event page labels the workshop free and links to signup.
  {
    date: "2026-12-08",
    url: "https://events.stanford.edu/event/how-to-buy-a-bike",
    facts: { cost: "free", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Register through Stanford's event page to join the online workshop.",
  },
  // The library's event page and directions name the room inside Green Library.
  {
    date: "2026-12-08",
    matches: event => event.url === "https://events.stanford.edu/event/special-unique-and-rare-home"
      && event.venue === "Green Library, Bing Wing",
    facts: { venue: "Green Library, Bing Wing, Hohbach Hall 123" },
  },
  // The Stanford calendar confirms each tour's full schedule and free entry.
  // The imported newsletter links directly to the RSVP forms.
  {
    date: "2026-12-10",
    url: "https://events.stanford.edu/event/copy-of-lunchtime-curator-talk-solid-pictures",
    aliasUrls: ["https://thethirdplace.is/event/solidpictures1210"],
    facts: {
      url: "https://events.stanford.edu/event/copy-of-lunchtime-curator-talk-solid-pictures",
      time: "12:00 PM", endTime: "1:00 PM", cost: "free",
      address: "328 Lomita Drive, Stanford, CA 94305",
    },
    appendAttendanceNote: "Stanford asks guests to RSVP through the event page.",
  },
  // The January 7 calendar page names the gallery, and the linked
  // booking page confirms free admission: https://thethirdplace.is/event/sp
  {
    date: "2027-01-07",
    matches: event => event.source === "Stanford Events" && !event.virtual
      && event.url === "https://events.stanford.edu/event/copy-of-lunchtime-curator-talk-solid-pictures-9909"
      && event.venue === "Cantor Arts Center" && event.time === "12:00 PM",
    facts: event => event.cost == null && !event.costNote ? { cost: "free" } : {},
    appendAttendanceNote: "Meet in the Pigott Family Gallery (142). See the event page for registration.",
  },
  {
    date: "2026-12-14",
    url: "https://events.stanford.edu/event/curator-led-talk-surfacing-dec",
    aliasUrls: ["https://docs.google.com/forms/d/e/1FAIpQLScYwW-iVqLd5r6O7BeBrZMCDwXcbX1xDm-IBg0qU6jOuMgSiQ/viewform"],
    facts: {
      url: "https://events.stanford.edu/event/curator-led-talk-surfacing-dec",
      time: "1:00 PM", endTime: "2:00 PM", cost: "free",
      address: "314 Lomita Drive, Stanford, CA 94305",
    },
    appendAttendanceNote: "Meet in the Wisch Family Gallery. Stanford asks guests to RSVP through the event page.",
  },
  // Los Gatos publishes the full hour; its webinar provider requires advance signup.
  // https://losgatosca.libcal.com/event/17939631
  // https://help.libraryc.org/library-patron-help-site-7
  {
    date: "2027-01-21",
    url: "https://libraryc.org/losgatoscalibrary/260727",
    aliasUrls: ["https://losgatosca.libcal.com/event/17939631"],
    facts: {
      time: "11:00 AM", endTime: "12:00 PM", cost: "free", registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Register in advance on the event page to watch live.",
    copyReplacements: [[
      /(?:It can be watched live on this date, or as a recording|Watch the talk live on the scheduled date or view the recording) any time afterward\./,
      "A recording will be available after the talk.",
    ]],
  },
  // The library's December 3 Nature Book Club newsletter confirms this date.
  // Its book catalog link is for the memoir. Use the library's club page.
  {
    date: "2027-02-07",
    matches: event => event.title === "Nature Book Club: The Blue Hours"
      && event.url === "https://losgatos.aspendiscovery.org/Union/Search?view=list&lookfor=Stephanie%20Krzywonos&searchIndex=Keyword&searchSource=local",
    facts: { url: "https://www.losgatosca.gov/2338/Book-Clubs" },
  },
  // The dated library calendar lists this under Food and Drink.
  {
    date: "2026-12-09",
    url: "https://losgatosca.libcal.com/event/17377130",
    facts: { category: "food" },
    appendAttendanceNote: "The swap meets in the Conference Room.",
  },
  {
    date: "2026-12-13",
    url: "https://losgatosca.libcal.com/event/18082692",
    matches: event => event.source === "City Newsletter" && event.city === "los-gatos"
      && event.title === "Nature Book Club: Raising Hare"
      && event.url === "https://www.losgatosca.gov/2828/Los-Gatos-Public-Library",
    facts: {
      url: "https://losgatosca.libcal.com/event/18082692",
      address: "100 Villa Ave., Los Gatos, CA 95030",
      endTime: "12:00 PM",
    },
    appendAttendanceNote: "The in-person discussion meets in the Conference Room.",
  },
  {
    date: "2026-12-04",
    url: "https://events.stanford.edu/event/overt-listening-2026-a-screening-and-conversation-with-tiffany-sia",
    appendAttendanceNote: "The screening is in Oshman Hall in the McMurtry Building.",
  },
  {
    date: "2026-12-04",
    url: "https://events.stanford.edu/event/special-december-first-friday-celebrating-2lt-tasheena-thompson",
    facts: { cost: "free" },
    appendAttendanceNote: "Stanford links to an RSVP form on the event page.",
  },
  {
    date: "2027-04-23",
    url: "https://www.gamblegarden.org/event/springtoursaturday/",
    facts: { endTime: null },
    appendAttendanceNote: "The tour runs April 23–24. Gamble Garden lists a 10 AM opening Friday and a 4 PM closing Saturday.",
  },
  // Discovery returned 3 PM for this ticket ID. Both the arena and the
  // public ticket listing give 7 PM. Let any other feed time pass through.
  // https://www.techcuarena.com/events/detail/norcal-rumble-vs-dallas-pulse
  {
    date: "2027-01-17",
    matches: (event) => event.source === "Ticketmaster" && event.time === "3:00 PM"
      && event.url === "https://www.ticketmaster.com/norcal-rumble-vs-dallas-pulse-volleyball-san-jose-california-01-17-2027/event/1C006577001C4CA3",
    facts: { time: "7:00 PM" },
  },
  // Stanford lists board and tabletop games for the public after finals.
  {
    date: "2026-12-15", url: "https://events.stanford.edu/event/game-nights-green-open-gaming",
    facts: { category: "community" },
  },
  // Peninsula Open Space Trust's calendar links the organizer's dated signup.
  // The organizer invites families to survey wildlife in the preserve.
  {
    date: "2026-12-13",
    matches: (event) => event.source === "City Newsletter" && !event.url
      && event.title === "Laguna Seca BioBlitz" && event.venue === "Laguna Seca",
    facts: {
      category: "outdoor", kidFriendly: true,
      url: "https://www.eventbrite.com/e/laguna-seca-bioblitz-tickets-2003830495955",
      venue: "Laguna Seca Open Space Preserve",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Register with Keep Coyote Creek Beautiful for access to the preserve.",
  },
  // Stanford lists free public admission, the official rank spelling, and
  // an RSVP request on the dated ceremony page.
  {
    date: "2026-12-04",
    url: "https://events.stanford.edu/event/us-army-commissioning-ceremony-2lt-tasheena-thompson",
    facts: {
      title: "U.S. Army Commissioning Ceremony – 2LT TaSheena Thompson",
      cost: "free",
    },
    copyReplacements: [[/\bTa Sheena Thompson\b/g, "TaSheena Thompson"]],
    appendAttendanceNote: "Doors open at 9:30 AM. The organizer asks guests to RSVP through the event page.",
  },
  // The presenter lists the February 16 show and requires each guest to
  // hold a ticket. Its age guidance is a recommendation.
  {
    date: "2027-02-16",
    url: "https://broadwaysanjose.com/shows/mrs-doubtfire/",
    facts: { cost: "paid", address: "255 Almaden Boulevard, San José, CA 95113" },
    appendAttendanceNote: "Every guest needs a ticket. Broadway San Jose recommends the show for ages 8 and up.",
  },
  // The dated Stanford listing confirms both free admission and required signup.
  {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/film-screening-of-ulya",
    facts: { cost: "free", registration: REGISTRATION_REQUIRED },
  },
  // The primary calendar entry and the organizer's RSVP agree on 6–8 PM.
  // The old URL should resolve to that event when it appears in the ledger.
  {
    date: "2026-12-08",
    matches: event => event.url === "https://events.sjsu.edu/event/opening-reception-hammer2-gallery-impressions"
      || event.url === "https://events.sjsu.edu/event/hammer-presents-artists-reception-in-the-hammer2-gallery",
    facts: {
      url: "https://events.sjsu.edu/event/opening-reception-hammer2-gallery-impressions",
      time: "6:00 PM", endTime: "8:00 PM", cost: "free",
    },
    appendAttendanceNote: "RSVP in advance or register at the door.",
  },
  // The athletics schedule supplies the venue and ticket link. The campus
  // calendar lists only the city.
  // https://sjsuspartans.com/sports/mens-basketball/schedule?path=mbball
  // https://sjsuspartans.com/facilities/provident-credit-union-event-center
  {
    date: "2026-12-08",
    url: "https://events.sjsu.edu/event/mens-basketball-san-jose-state-vs-long-beach-st-2076",
    facts: {
      venue: "Provident Credit Union Event Center",
      address: "290 S 7th St, San José, CA 95112",
      cost: "paid",
    },
  },
  // The performers' listing and box office identify the concert and its prices.
  // https://app.arts-people.com/index.php?show=343624
  {
    date: "2026-12-20",
    url: "https://www.choralproject.org/wintersgifts",
    aliasUrls: ["https://events.scu.edu/center-for-spirituality-and-faith/event/517232-the-choral-project-concert"],
    matches: event => isSharedMissionConcert(event, "517232", "7:30 PM"),
    facts: {
      title: "Winter's Gifts: LIGHT",
      url: "https://www.choralproject.org/wintersgifts",
      address: "500 El Camino Real, Santa Clara, CA 95053",
      cost: "paid",
      costNote: "$50 standard, $45 ages 62+, $25 youth and students",
      description: "Hear The Choral Project and San José Chamber Orchestra perform works by Mendelssohn, Vaughan Williams, Fauré, and others inside Mission Santa Clara de Asís.",
    },
    appendAttendanceNote: "The box office lists tickets at $50 standard, $45 for ages 62 and up, and $25 for youth and students.",
  },
  // The farm and Stanford calendars confirm these December sessions despite
  // the description carrying over an October end date from an older listing.
  // https://farm.stanford.edu/events/
  ...["2026-12-03", "2026-12-10", "2026-12-17"].map(date => ({
    date,
    url: "https://events.stanford.edu/event/copy-of-build-your-own-bouquet-odonohue-family-stanford-educational-farm-4191",
    facts: event => event.costNote ? {} : {
      costNote: "About $23",
      attendanceNote: [event.attendanceNote, "Bouquets cost about $23."].filter(Boolean).join(" "),
    },
    copyReplacements: [[/\s*This is a weekly event[^.!?]*through October\.?/i, ""]],
    appendAttendanceNote: "Meet at the Back Oak Deck and pay on site by QR code.",
  })),
  // The dated calendar and its linked booking page confirm a free public
  // performance in the auditorium, with advance signup recommended.
  // https://thethirdplace.is/event/xina-xurner
  {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/forms-frequencies-xina-xurner-with-tzotzona",
    facts: { cost: "free", venue: "Cantor Arts Center Auditorium" },
    appendAttendanceNote: "Doors open at 6 PM and the performance starts at 6:30 PM. Space is limited. Stanford recommends registering through the event page.",
  },
  // Pacific Art League's dated booking panels provide the prices and signup.
  // The holiday-card class runs until 9 PM in the organizer's schedule.
  {
    date: "2026-12-05",
    id: "inbound-a72afbe86208aa08",
    facts: {
      url: "https://www.pacificartleague.org/class/?eventtemplate=1564-12-05-watercolor-holiday-card-decorations-workshop",
      endTime: "9:00 PM", cost: "paid", costNote: "$185 tuition",
      registration: REGISTRATION_REQUIRED,
    },
    copyReplacements: [[/\s*The fee is \$155 plus a \$10 materials fee\./i, ""]],
    appendAttendanceNote: "Tuition is $185. Pacific Art League lists a $10 materials fee and links to registration.",
  },
  {
    date: "2026-12-10",
    id: "inbound-6b055fb2e9d88589",
    facts: {
      url: "https://www.pacificartleague.org/class/?eventtemplate=1559-12-10-intro-to-portrait-painting-in-oil-workshop-photo-reference",
      cost: "paid", costNote: "$180", registration: REGISTRATION_REQUIRED,
    },
  },
  {
    date: "2026-12-17",
    id: "inbound-7c553f45a410a8cc",
    facts: {
      url: "https://www.pacificartleague.org/class/?eventtemplate=1575-12-17-charm-bracelet-workshop-ages-13",
      cost: "paid", costNote: "$140", registration: REGISTRATION_REQUIRED,
    },
  },
  // Stanford's calendar lists free admission, the auditorium and a signup
  // form. The host also confirms the auditorium on its own event page.
  // https://sccei.fsi.stanford.edu/events/logan-wright-broken-china-how-economic-miracle-shattered-and-what-it-means-world
  {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/book-talk-with-logan-wright-broken-china-how-the-economic-miracle-shattered-and-what-it-means-for-the-world",
    facts: { cost: "free" },
    appendAttendanceNote: "Meet in Shultz Auditorium in the George P. Shultz Building. Stanford links a signup form on the event page.",
  },
  // Stanford's full description identifies parents as the audience.
  {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/ready-set-go-preparing-for-tk-and-kindergarten-december-2026",
    facts: {
      audienceAge: "adult",
      description: "An online workshop for parents of toddlers and preschoolers on how to help their children prepare for transitional kindergarten and kindergarten. Stanford welcomes anyone interested.",
    },
  },
  {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/special-geophysics-seminar-freysteinn-sigmundsson-eruptions-and-rifting-of-reykjanes-peninsula-iceland-2021-2025-volcano-tectonic-interaction-and-crustal-deformation",
    appendAttendanceNote: "Meet in room 350/372 in Mitchell Earth Sciences.",
  },
  // Stanford's dated event pages explicitly label these talks free. Keep the
  // room and each organizer's signup wording from the event or booking page.
  // https://luma.com/pd3ig2ef
  {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/the-child-of-freedom-temporal-sovereignty-in-habsburg-bohemia",
    facts: { cost: "free", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "For in-person attendance, register through the event page and go to the William J. Perry Conference Room on the second floor of Encina Hall.",
  },
  {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/maisha-winn-futuring-black-lives-independent-black-institutions-and-the-literary-imagination",
    facts: { cost: "free" },
    appendAttendanceNote: "The talk is in the CCSRE Conference Room. Stanford links a signup form on the event page.",
  },
  {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/the-art-of-edmonia-lewis",
    facts: { cost: "free" },
    appendAttendanceNote: "The talk is in the Roble Gym Lounge. Stanford requests an RSVP through the event page.",
  },
  // The Register button goes to the December 3 booking page. The separate
  // event website link points to the November 5 session.
  // https://thethirdplace.is/event/rgPHwqPV
  {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/copy-of-lunchtime-curator-talk-california-current-art-and-histories-from-the-bay-area",
    facts: { cost: "free" },
    appendAttendanceNote: "Meet in the Freidenrich Family Gallery (room 221). RSVP using the Register button on Stanford's event page.",
  },
  // The organizer lists the room and provides Zoom details by email.
  {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/geophysics-seminar-kirsty-tinto-from-mussels-to-mantle-predicting-the-impacts-of-21st-century-sea-level-change-in-greenland-communities",
    appendAttendanceNote: "Meet in room 350/372. For Zoom details, use the contact listed under View stream information on Stanford's event page.",
  },
  // The host confirms public Zoom access and an ID requirement in person.
  // https://cddrl.fsi.stanford.edu/events/ivetta-sergeeva-authoritarian-passport-how-states-discipline-emigrants
  {
    date: "2026-12-03",
    url: "https://events.stanford.edu/event/ivetta-sergeeva-the-authoritarian-passport-how-states-discipline-emigrants-without-repressing-them",
    appendAttendanceNote: "The public can join via Zoom using View stream information on Stanford's event page. In-person attendance requires a Stanford ID with room access.",
  },
  // Campbell's city calendar supplies the full show name and fees; the
  // theatre's active Wix listing uses a short name and has no price offer.
  // https://www.campbellca.gov/m/calendar/event/detail/4056
  {
    date: "2026-12-05",
    url: "https://www.heritagetheatre.org/events/december-people-december-5th",
    facts: {
      title: "San Jose Rocks Holiday Rockfest featuring December People",
      category: "music", cost: "paid", costNote: "$49–$69 online including fees",
      blurb: "Hear December People play holiday favorites in a classic rock style at Heritage Theatre.",
    },
    appendAttendanceNote: "Online tickets are $49–$69 including fees.",
  },
  // The venue's ticket link confirms Sunami is a concert.
  // https://www.ticketmaster.com/event/1C006550FA24DFD7
  {
    date: "2026-12-26",
    url: "https://www.sanjose.org/events/sunami-holiday-bay",
    facts: { category: "music" },
  },
  // Stanford links a Zoom RSVP form for this online program.
  {
    date: "2026-12-03", url: "https://events.stanford.edu/event/kate-manne-public-feminist",
    facts: { cost: "free", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "RSVP through Stanford's event page for the Zoom link.",
  },
  // The district email named the performing school. Its dated school calendar
  // places the orchestra and choir at McAfee in Saratoga, and jazz on campus.
  ...[
    ["2026-12-02", "inbound-09f2b14611c38d51", "LGHS Orchestra Winter Concert", "9:00 PM"],
    ["2026-12-03", "inbound-1b6a272a98f61d2b", "LGHS Choir Winter Concert", "8:00 PM"],
  ].map(([date, id, title, endTime]) => ({
    date, id, facts: { ...MCAFEE_CONCERT_VENUE, title, endTime, url: LOS_GATOS_HIGH_SCHOOL_CALENDAR },
  })),
  {
    date: "2026-12-10", id: "inbound-1cd5b8260a0226cc",
    facts: {
      title: "LGHS Winter Jazz Concert",
      venue: "Los Gatos High School Auditorium",
      address: "20 High School Ct, Los Gatos, CA 95030",
      url: LOS_GATOS_HIGH_SCHOOL_CALENDAR,
      endTime: "8:30 PM",
    },
  },
  // The boosters confirm the dates. Patch's calendar identifies McAfee Center
  // for all three concerts, and the school lists its street address.
  // https://patch.com/california/saratoga/calendar
  // https://www.saratogahigh.org/community/mcafee-center
  ...[
    ["2026-12-08", "inbound-e4a5d609e5ce17b1", "SHS Band Winter Concert"],
    ["2026-12-09", "inbound-a82178b4b595ccd7", "SHS Jazz & Choir Winter Concert"],
    ["2026-12-11", "inbound-6ef8ee160122c6b1", "SHS Orchestra Winter Concert"],
  ].map(([date, id, title]) => ({
    date, id, facts: { ...MCAFEE_CONCERT_VENUE, title, url: "https://www.saratogamusicboosters.org/events.html" },
  })),
  // Project Sentinel's dated listing confirms the lobby and walk-in terms.
  // The city's newsletter supplies the price. Use the organizer's public link.
  {
    date: "2026-12-10", id: "inbound-b27e974e8c70bd8d",
    facts: {
      url: "https://www.housing.org/events/santa-clara-library-landlord-tenant-counseling-2026-12-10-15-00",
      cost: "free", registration: REGISTRATION_NONE,
    },
    appendAttendanceNote: "First come, first served in the Central Park Library lobby for Santa Clara County residents.",
  },
  // Seven Trees Library describes an enrichment class for grades 2–5 and
  // recommends registration. The generic signup form had implied a requirement.
  {
    date: "2026-12-05",
    url: "https://sjpl.bibliocommons.com/events/6b049c0495b0491ca0048618",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6b049c0495b0491ca0048618"],
    facts: event => ({
      category: "education",
      ...(event.registration === REGISTRATION_REQUIRED
        && /\bRegistration (?:is )?Recommended\b/i.test(event.description || "")
        ? {
          registration: REGISTRATION_NONE, registrationClosesBy: null,
          attendanceNote: "Registration is recommended. The library recommends the class for ages 7–11.",
        }
        : {}),
    }),
  },
  // The library explicitly invites families to its movie program.
  {
    date: "2026-12-02",
    url: "https://sjpl.bibliocommons.com/events/6b10808ea2cc91003a51cfdb",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6b10808ea2cc91003a51cfdb"],
    facts: { category: "family" },
  },
  // The theatre posts the 7–9 PM event window. The producer confirms the
  // minimum age, online price, and running time within that window.
  // https://worldballetcompany.com/event/heritage-theatre-3/
  {
    date: "2026-12-16",
    url: "https://www.campbellca.gov/Calendar.aspx?EID=3974",
    aliasUrls: ["https://www.heritagetheatre.org/events/world-ballet-company-the-nutcracker"],
    facts: (event) => {
      const price = "Online tickets are $76.50–$126.50 including fees.";
      return {
        endTime: "9:00 PM",
        category: "arts", cost: "paid", costNote: "$76.50–$126.50 online, including fees",
        kidFriendly: true, audienceAge: "all",
        description: "World Ballet Company performs \"The Nutcracker\" at Campbell's Heritage Theatre.",
        attendanceNote: event.attendanceNote?.includes(price)
          ? event.attendanceNote
          : [event.attendanceNote, price].filter(Boolean).join(" "),
      };
    },
    appendAttendanceNote: "Admission is for ages 2 and up. The performance runs 1 hour and 40 minutes, including intermission.",
  },
  // The Huddle and Pacific Art League now agree on Saturday, December 12,
  // noon to 2 PM. Only the older newsletter copies still say Friday.
  // https://visit.withgoogle.com/events/?location=the-huddle
  // https://www.pacificartleague.org/community-events/bookpage-ornament
  {
    date: "2026-12-11",
    matches: event => event.source === "City Newsletter" && event.city === "mountain-view"
      && (/^https:\/\/(?:go\.levitate\.ai|(?:www\.)?pacificartleague\.org)\/community-events\/bookpage-ornament\/?(?:[?#]|$)/.test(event.url || "")
        || (/^Book\s?page Ornament Workshop(?: at Google Visitor Center)?$/i.test(event.title || "")
          && /^https:\/\/go\.levitate\.ai\/community-events\/?(?:[?#]|$)/.test(event.url || ""))),
    facts: {
      date: "2026-12-12", displayDate: "Sat, Dec 12",
      time: "12:00 PM", endTime: "2:00 PM",
      venue: "The Huddle at Google Visitor Experience",
      address: "2000 N Shoreline Blvd, Mountain View, CA 94043",
      cost: "free",
      url: "https://rsvp.withgoogle.com/events/diy-book-page-ornament-with-pacific-art-league-2026",
      occurrenceEvidence: {
        kind: "first-party-calendar",
        sourceUrl: "https://visit.withgoogle.com/events/?location=the-huddle",
        date: "2026-12-12",
        time: "12:00 PM",
        checkedAt: "2026-12-12T09:13:54.726Z",
      },
    },
    copyReplacements: [[/\bGoogle Visitor Center\b/g, "Huddle at Google Visitor Experience"]],
    appendAttendanceNote: "Google Visitor Experience and Pacific Art League both list Saturday, December 12. Google provides an RSVP link.",
  },
  // Sunnyvale's bulletin gives the center and start. Its booking page says
  // tickets must be purchased in advance and lists timed arrival windows.
  // https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/42b4291
  {
    date: "2026-12-05",
    matches: event => event.title === "Breakfast with Santa" && (
      event.url === SUNNYVALE_SANTA_TICKETS
      || (!event.url && event.city === "sunnyvale" && event.venue === "Sunnyvale Senior Center")
    ),
    facts: {
      url: SUNNYVALE_SANTA_TICKETS,
      venue: "Sunnyvale Senior Center",
      address: "550 E. Remington Drive, Sunnyvale, CA 94087",
      time: "8:30 AM",
      cost: "paid",
      costNote: SUNNYVALE_SANTA_PRICE,
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: `Buy tickets in advance and select a 30-minute arrival window. ${SUNNYVALE_SANTA_PRICE}`,
  },
  // The city's December bulletin links this 50+ workshop, and its Senior
  // Center newsletter confirms free admission, advance signup and the room.
  // https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/4335026
  {
    date: "2026-12-02",
    matches: event => event.title === "Getting Through the Holidays"
      && /^https:\/\/anc\.apm\.activecommunities\.com\/sunnyvaleactivities\/activity\/search\/detail\/2966(?:[?#]|$)/.test(event.url || ""),
    facts: {
      address: "550 E. Remington Drive, Sunnyvale, CA 94087",
      cost: "free", registration: REGISTRATION_REQUIRED, audienceAge: "adult",
      sourceAudiences: ["Adults, ages 50+"], kidFriendly: false,
    },
    appendAttendanceNote: "Free for ages 50 and up. Register in advance and meet in the Laurel Room at the Sunnyvale Senior Center.",
  },
  // Stanford Live lists two separate performances at The Studio. Keep the
  // first show's calendar time and tell readers about the second option.
  {
    date: "2026-12-04",
    url: "https://live.stanford.edu/events/26-27season/studio/arcostrum/",
    facts: { address: "327 Lasuen St, Stanford, CA 94305" },
    appendAttendanceNote: "Stanford Live lists a second performance at 9 PM. Check ticket availability for your preferred show.",
  },
  // Stanford Live's newsletter links an interview. Its show page links to
  // tickets and confirms two performances at The Studio on January 16.
  {
    date: "2027-01-16",
    url: "https://live.stanford.edu/events/26-27season/studio/don-ross-and-julie-malia/",
    aliasUrls: ["https://live.stanford.edu/news/discover-don-ross-and-julie-malia-german-precision-meets-canadian-groove"],
    facts: event => ({
      url: "https://live.stanford.edu/events/26-27season/studio/don-ross-and-julie-malia/",
      address: "327 Lasuen St, Stanford, CA 94305",
      time: event.time ?? "7:00 PM",
      cost: "paid",
    }),
    appendAttendanceNote: "Stanford Live lists performances at 7 PM and 9 PM.",
  },
  // Stanford Libraries describes this as a public tabletop game night.
  {
    date: "2026-12-08",
    url: "https://events.stanford.edu/event/game-nights-green-timescape-charles-dickens-dilemma-2026",
    facts: { category: "community" },
  },
  // The Palo Alto Art Center's December 1 newsletter requests an RSVP and
  // links to the city's form for this occurrence.
  {
    date: "2026-12-06",
    id: "inbound-b0f32ce1bdad6ffe",
    facts: event => ({
      url: event.url || "https://us.openforms.com/Form/50969373-861a-49e4-9969-d496d00516b6",
      audienceAge: "kids",
      blurb: "High school students can bring their own art project or join a group project at the Palo Alto Art Center.",
    }),
    appendAttendanceNote: "The Art Center asks high school students to RSVP using its form.",
    copyReplacements: [[/\s+An RSVP link is provided\.$/, ""]],
  },
  // The continuing education course supplies the audience and signup.
  // https://stanford.cloud-cme.com/course/courseoverview?EID=60362&P=0
  {
    date: "2026-12-02",
    url: "https://events.stanford.edu/event/pediatric-pulmonology-in-the-primary-care-setting",
    facts: { cost: "free", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Free for practitioners. Register through Stanford Medicine for the live webinar.",
  },
  // Stanford explicitly welcomes the public and makes signup optional.
  {
    date: "2026-12-02",
    url: "https://events.stanford.edu/event/poetry-on-the-porch-with-stephanie-horvath-and-hieu-minh-nguyen",
    facts: event => ({ category: "arts", cost: "free", registration: event.registration ?? REGISTRATION_NONE }),
    appendAttendanceNote: "Open to the public. Registration is encouraged and optional.",
  },
  // Stanford's calendar lists both December 2 events as free and has a
  // registration form for each. The event feed omits the admission details.
  ...[
    "after-the-midterms-whats-next-for-americas-korea-policy",
    "book-event-with-roland-betancourt-and-tl-taylor-disneyland-and-the-rise-of-automation",
  ].map(slug => ({
    date: "2026-12-02",
    url: `https://events.stanford.edu/event/${slug}`,
    facts: { cost: "free" },
    appendAttendanceNote: "Free and open to the public. The event page links to a registration form.",
  })),
  // A newsletter can win the duplicate slot over the ticket feed. Keep
  // the venue's verified age and minimum-purchase rules on either record.
  // https://improv.com/sanjose/info/ and https://www.stevehofstetter.com/tourdates/
  // The venue's Dec. 31 schedule confirms both shows and their street address.
  // https://improv.com/sanjose/comic/trevor+wallace/
  ...[
    ["2026-12-02", "steve+hofstetter", "steve-hofstetter", ["14401973"]],
    ["2026-12-03", "wally+baram", "wally-baram", ["13919814"]],
    ["2026-12-31", "trevor+wallace", "trevor-wallace", ["14335724", "14335734"], "62 South 2nd Street, San Jose, CA 95113"],
  ].map(([date, comic, ticketSlug, ticketIds, verifiedAddress]) => ({
    date,
    url: `https://improv.com/sanjose/comic/${comic}/`,
    aliasUrls: ticketIds.map(ticketId => `https://www.ticketweb.com/event/${ticketSlug}-san-jose-improv-tickets/${ticketId}`),
    facts: event => ({
      cost: "paid",
      kidFriendly: false,
      audienceAge: "adult",
      ...(verifiedAddress && event.venue === "San Jose Improv"
        && (!event.address?.trim() || event.address === event.venue) ? { address: verifiedAddress } : {}),
    }),
    appendAttendanceNote: "Ages 21+. Valid ID required. Two-item minimum purchase per person.",
  })),
  // The presenter and its box office list 7:30 PM. The republished Visit San
  // Jose listing says 7 PM. Keep the theater's occurrence evidence and cite
  // the box office for the corrected time.
  // https://sanjosejazz.org/events/an-evening-with-samara-joy/
  {
    date: "2027-04-17",
    url: "https://www.sanjose.org/theaters/events/evening-samara-joy",
    aliasUrls: ["https://www.sanjose.org/theaters/events/evening-samara-joy-0", SAMARA_JOY_PROGRAM],
    facts: event => {
      const admission = { category: "music", cost: "paid", costNote: "$59–$98 including fees." };
      // The box office is selling tickets. Retained listings can still have
      // the old on-sale announcement between the price and the door time.
      const presale = " Public sales open December 8 at noon Pacific.";
      if (event.attendanceNote?.includes(presale)) {
        admission.attendanceNote = event.attendanceNote.replace(presale, "");
      }
      if (event.url === SAMARA_JOY_PROGRAM || event.source !== "San Jose Theaters"
          || event.venue !== "California Theatre" || !["7:00 PM", "7:30 PM"].includes(event.time)) return admission;
      return {
        ...admission,
        id: "sanjosetheaters-772d4cb1aae5f2fe",
        time: "7:30 PM",
        url: SAMARA_JOY_PROGRAM,
        ...(event.occurrenceEvidence ? {
          occurrenceEvidence: {
            ...event.occurrenceEvidence,
            time: "7:30 PM",
            timeSourceUrl: "https://tickets.sanjosejazz.org/events/sanjosejazz/2541801",
          },
        } : {}),
      };
    },
    appendAttendanceNote: "Tickets are $59–$98 including fees. Lobby doors open at 6:30 PM.",
  },
  // The organizer's listing gives the walk times and the drop-in craft hours.
  // Its summary, which the Eventbrite adapter publishes, leaves both out.
  // https://www.eventbrite.com/e/holiday-hikes-hands-on-fun-with-environmental-volunteers-tickets-2003473352730
  {
    date: "2026-12-05",
    url: "https://www.eventbrite.com/e/holiday-hikes-hands-on-fun-with-environmental-volunteers-tickets-2003473352730",
    appendAttendanceNote: "Guided nature walks start at 10:30 AM, 11:30 AM and 1 PM. Space is limited, so sign up ahead. Nature crafts are drop-in from 10 AM to 2 PM.",
  },
  // The organizer names Boronda Lake dock. Palo Alto's December 9 notice
  // confirms the T-dock closure, so the meeting point needs confirmation.
  // https://www.environmentalvolunteers.org/our-programs/public-programs/family-nature-walks/
  // https://www.paloalto.gov/News-Articles/Community-Services/Open-Space-Preserve-Alerts-Notifications-and-Closures
  // https://www.paloalto.gov/Departments/Community-Services/Parks-Open-Space-Golf-Division/Neighborhood-Parks/Foothills-Nature-Preserve
  ...["2026-12-12", "2027-01-09"].map(date => ({
    date,
    url: "https://www.eventbrite.com/e/family-nature-walks-at-foothills-nature-preserve-20262027-tickets-1988640037886",
    facts: { registration: REGISTRATION_REQUIRED, attendanceStatus: "needs-confirmation" },
    copyReplacements: [[/Register to reserve a spot and meet at the Boronda Lake dock\. The walk is free\. Preserve entry costs \$6 per standard passenger vehicle\.\s*/i, ""]],
    appendAttendanceNote: date === "2027-01-09"
      ? "Register to reserve a spot. Each group needs an adult, and all participants need a signed waiver. Palo Alto reported the Boronda Lake T-dock closed on December 9. Confirm the meeting point with Environmental Volunteers. The walk is free. Preserve entry costs $6 per standard passenger vehicle."
      : "Palo Alto has closed the Boronda Lake T-dock. Confirm the meeting point with Environmental Volunteers when you register. The walk is free. Preserve entry costs $6 per standard passenger vehicle.",
  })),
  // The organizer's dated Baylands listing gives an end time that the
  // Eventbrite summary feed does not carry.
  // https://www.environmentalvolunteers.org/event/baylands-explorations-dec-19th/
  {
    date: "2026-12-19",
    url: "https://www.eventbrite.com/e/baylands-explorations-guided-nature-walks-for-ages-6-tickets-1994750065142",
    facts: { endTime: "11:30 AM" },
    appendAttendanceNote: "For ages 6 and up. Advance registration is encouraged.",
  },
  // The dated ArtWalk announcement confirms that admission is free for all
  // ages. Keep the program link once a newsletter record has been corrected.
  {
    date: "2026-12-04",
    url: "https://www.southfirstfridays.com/2026/11/december-4-2026-south-first-fridays-artwalksj/",
    aliasUrls: ["https://www.southfirstfridays.com/"],
    facts: {
      url: "https://www.southfirstfridays.com/2026/11/december-4-2026-south-first-fridays-artwalksj/",
      endTime: "9:00 PM",
      cost: "free",
      kidFriendly: true,
    },
  },
  // The December bulletin's image links point to March. Use the signup
  // links in the body, which also gives the room for each class.
  // https://content.govdelivery.com/accounts/CASANTACLARA/bulletins/43306f0
  {
    date: "2026-12-14",
    url: "https://www.techexchange.org/interestform",
    aliasUrls: ["https://www.sclibrary.org/Home/Components/Calendar/Event/111428/7956?curm=3&cury=2026"],
    facts: {
      url: "https://www.techexchange.org/interestform",
      address: "2635 Homestead Road, Santa Clara, CA 95051",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Meet in the Redwood Room at Central Park Library. Choose San Jose on the Tech Exchange interest form. Tech Exchange will contact you to enroll.",
  },
  {
    date: "2026-12-10",
    url: "https://www.eventbrite.com/e/santa-clara-city-library-computer-basics-class-tickets-2005726792830",
    aliasUrls: ["https://www.sclibrary.org/Home/Components/Calendar/Event/111426/7956?curm=3&cury=2026"],
    facts: {
      url: "https://www.eventbrite.com/e/santa-clara-city-library-computer-basics-class-tickets-2005726792830",
      venue: "Central Park Library",
      address: "2635 Homestead Road, Santa Clara, CA 95051",
      cost: "free",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Meet in the Technology Center at Central Park Library. Reserve a free ticket through the library's Eventbrite listing.",
  },
  // The city's December bulletin gives the study hall's age and drop-in
  // conditions. The city's activity guide confirms the event is free and
  // gives the Senior Center's address.
  // https://www.sunnyvale.ca.gov/home/showpublisheddocument/6791/639301769617830000
  {
    date: "2026-12-12",
    matches: event => event.source === "City Newsletter" && event.city === "sunnyvale"
      && event.title === "Sleigh Your Finals Study Hall" && event.venue === "Sunnyvale Senior Center"
      && event.time === "1:00 PM" && !event.virtual
      && (!event.url || event.url === SUNNYVALE_DECEMBER_ACTIVITIES),
    facts: event => ({
      url: SUNNYVALE_DECEMBER_ACTIVITIES,
      address: "550 E. Remington Drive, Sunnyvale, CA 94087",
      category: "education",
      cost: "free",
      registration: event.registration ?? REGISTRATION_NONE,
      description: "Sunnyvale's Teen Advisory Committee hosts a study hall for current high school students ages 14–18. " +
        "Bring your study materials, school ID, and an empty reusable water bottle. Leave outside food and drinks at home. " +
        "Study breaks include food, games, and music. Crafts are available while supplies last.",
      blurb: event.registration == null || event.registration === REGISTRATION_NONE
        ? "Drop in to study for finals with other high school students ages 14–18."
        : "Study for finals with other high school students ages 14–18.",
    }),
  },
  // The December bulletin names the city and contact. The Fall 2026 guide
  // confirms the program's audience, required form and free attendant entry.
  // https://embed-rech-01.dialog.cm/sunnyvalelcs/docs/city_of_sunnyvale_activities_-_fall_2026
  {
    date: "2026-12-04",
    matches: event => event.source === "City Newsletter" && event.city === "san-jose"
      && event.title === "Therapeutic Recreation Cooperative Dance" && event.time === "7:00 PM"
      && !event.virtual && (!event.url || event.url === SUNNYVALE_DECEMBER_ACTIVITIES)
      && (!event.venue || /^San Jos[eé] \(venue not specified\)$/i.test(event.venue))
      && (!event.address || event.address === event.venue),
    facts: {
      url: SUNNYVALE_DECEMBER_ACTIVITIES,
      venue: null,
      address: "",
      category: "community",
      cost: "low",
      costNote: "$7 at the door. Personal attendants enter free.",
      attendanceStatus: "needs-confirmation",
      description: "Sunnyvale and San José co-host the dance. Admission is $7 at the door.",
      blurb: "A social dance for people with disabilities ages 16 and up. Bring a completed registration form. Personal attendants enter free.",
    },
    appendAttendanceNote: "Call 408-559-8553 to confirm the venue before going.",
  },
  // The arena links to the same Ticketmaster listing and has arrival details.
  {
    date: "2026-12-13",
    url: "https://www.techcuarena.com/events/detail/holly-jolly-holiday-ice-premier-featuring-alyssa-liu",
    aliasUrls: ["https://www.ticketmaster.com/holly-jolly-holiday-ice-premier-featuring-san-jose-california-12-13-2026/event/1C00654CDB0821EE"],
    facts: (event) => ({
      url: "https://www.techcuarena.com/events/detail/holly-jolly-holiday-ice-premier-featuring-alyssa-liu",
      source: "Tech CU Arena",
      description: event.description || "Alysa Liu skates in this holiday show. The arena's event page links to tickets.",
    }),
    copyReplacements: [[
      /^Watch the Holly Jolly Holiday Ice Premier at Tech CU Arena, featuring Alysa Liu, on a Sunday afternoon\.$/,
      "Holiday figure skating with Alysa Liu.",
    ]],
    appendAttendanceNote: "Arena parking is first come, first served. If the lot fills, use the SJSU South Campus Parking Garage across the street.",
  },
  // The theater confirms the venue name and links to its ticket seller.
  {
    date: "2026-12-19",
    url: "https://www.sanjose.org/theaters/events/sami-beigi-live-san-jose",
    copyReplacements: [
      [/^On December 19, 2026, Sami Beigi takes the stage at San Jose Civic Center for an unforgettable night of Persian pop music\.$/,
        "Sami Beigi brings his Persian pop tour to San Jose Civic."],
      [/^Hear Persian pop singer Sami Beigi perform live on stage at San Jose Civic on Saturday night\.$/,
        "Persian pop concert with Sami Beigi."],
    ],
    appendAttendanceNote: "Find tickets through the San Jose Theaters event page.",
  },
  // Stanford's December 2 calendar entry lists the walk, but the organizer's
  // program page still says it is temporarily unavailable during maintenance.
  // https://orsl.stanford.edu/walk-labyrinth-memchu
  {
    date: "2026-12-02",
    url: "https://events.stanford.edu/event/walk-the-labyrinth-at-memchu",
    facts: { attendanceStatus: "needs-confirmation" },
    appendAttendanceNote: "Stanford's calendar lists the walk, but the organizer's program page still says it is temporarily unavailable during maintenance. Confirm access with the Office for Religious & Spiritual Life before going.",
  },
  // The venue lists a 4:30 PM start and a 6 PM ribbon cutting. The
  // organizer's two event pages disagree on the finish (7:30 PM and 10 PM).
  // https://local.churchofjesuschrist.org/en/units/us/ca/morgan-hill-california-stake/events/giving-machines-kickoff
  // https://local.churchofjesuschrist.org/en/units/us/ca/san-jose-california-stake/events/light-the-world-giving-machines-kickoff
  {
    date: "2026-12-14",
    url: "https://santanarow.com/event/light-the-world-giving-machines-kickoff/",
    facts: event => ({
      ...(event.endTime === "6:00 PM" ? { endTime: null } : {}),
      ...((!event.venue || event.venue === "Santana Row")
        && (!event.address || event.address === "377 Santana Row, San Jose, CA 95128")
        ? { venue: "Park Valencia, Santana Row", address: "3055 Olin Avenue, San Jose, CA 95128" } : {}),
    }),
  },
  // Stanford labels the event free and links both "Register" and "Join
  // Stream" to the organizer's Zoom registration form.
  {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/openadmet",
    facts: { cost: "free", registration: REGISTRATION_REQUIRED },
    copyReplacements: [[/\bOpen ADMET\b/g, "OpenADMET"]],
  },
  // The linked booking page confirms materials are free and showed no seats
  // available, with a waitlist, when checked December 1.
  // https://appointments.library.stanford.edu/event/18000046
  {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/terman-library-presents-textile-destress-8847",
    facts: { cost: "free", registration: REGISTRATION_FULL },
    appendAttendanceNote: "The library's booking page was waitlist-only when checked December 1. Check it through Stanford's event page for current availability.",
  },
  // The library categorizes this hands-on exhibit as STEM and gives Room 101.
  {
    date: "2026-12-12",
    url: "https://sccl.bibliocommons.com/events/6b0dc93914ad16002cb74a95",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6b0dc93914ad16002cb74a95"],
    facts: event => ({
      category: "education",
      address: event.address || "10800 Torre Avenue, Cupertino, CA 95014",
    }),
    appendAttendanceNote: "Meet in Room 101.",
  },
  // The city's November 30 event email gives 11 AM to noon and optional
  // signup. The library's own Eventbrite listing gives 11 AM to 1 PM.
  // https://www.eventbrite.com/e/teens-teach-the-fascinating-world-of-biomimicry-tickets-2003939943315
  {
    date: "2026-12-05",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/114934/",
    facts: event => ({
      ...(["12:00 PM", "1:00 PM"].includes(event.endTime) ? { endTime: null } : {}),
      registration: event.registration ?? REGISTRATION_NONE,
    }),
    appendAttendanceNote: "The library newsletter lists a noon finish. The library's Eventbrite listing gives 1 PM.",
  },
  // The two newsletters name the same family event. Use the earlier title
  // for the Central Park listing so its published detail page stays active.
  {
    date: "2026-12-04",
    url: "https://www.santaclaraca.gov/our-city/departments-g-z/parks-recreation/special-events/holiday-tree-lighting",
    aliasUrls: [
      "https://www.santaclaraca.gov/Home/Components/Calendar/Event/111149/3371?curm=12&cury=2026",
      "https://www.santaclaraca.gov/our-city/departments-g-z/parks-recreation/parks-recreation-special-events/holiday-tree-lighting",
    ],
    facts: event => ({
      kidFriendly: true,
      ...(event.source === "City Newsletter" && event.city === "santa-clara"
        && event.venue === "Central Park" && event.title === "Holiday Tree Lighting"
        ? { title: "Annual Holiday Tree Lighting" } : {}),
    }),
  },
  // The organizer's ticket page lists $30 admission and separates wristband
  // pickup from house visiting hours. The Sunday family program is separate.
  ...[
    ["2026-12-04", "5:30 to 8 PM"],
    ["2026-12-05", "11:30 AM to 3 PM"],
  ].map(([date, checkIn]) => ({
    date,
    url: "https://www.eventbrite.com/e/santa-clara-home-tour-2026-tickets-2002670434179?aff=ebdssbdestsearch",
    aliasUrls: ["https://www.eventbrite.com/e/santa-clara-home-tour-2026-tickets-2002670434179"],
    facts: event => ({
      venue: "Santa Clara Woman's Club Adobe",
      address: "3260 The Alameda, Santa Clara, CA 95050",
      ...(event.cost == null && !event.costNote ? {
        cost: "paid",
        costNote: "$30 per person",
        attendanceNote: [event.attendanceNote, "Tickets are $30 per person."].filter(Boolean).join(" "),
      } : {}),
    }),
    appendAttendanceNote: "Ages 12 and up. Pick up your wristband and tour program at the Adobe from " + checkIn + ".",
  })),
  // The November 30 Campbell Chamber newsletter gives 5:30–7:30 PM.
  // The December 3 listing from the toy drive gives 6–8 PM.
  // https://campbelltoyprogram.com/
  // https://www.peets.com/pages/store/campbell-pruneyard
  {
    date: "2026-12-03",
    id: "inbound-b9c8d2ebffd2891c",
    facts: event => ({
      address: "1875 S Bascom Ave, Campbell, CA 95008",
      url: event.url || "https://campbelltoyprogram.com/",
      endTime: null,
      attendanceStatus: "needs-confirmation",
    }),
    appendAttendanceNote: "The Campbell Chamber lists 5:30–7:30 PM. The Campbell Community Toy Program lists 6–8 PM. Confirm the hours with The Pruneyard before going.",
    copyReplacements: [[/Pete's Coffee/g, "Peet's Coffee"]],
  },
  // The city's November 30 and December 28 Teen Center newsletters list
  // these activities. The city's program calendar explains drop-in access.
  ...[
    ["2026-12-05", "inbound-b5379a27a4613436"],
    ["2026-12-19", "inbound-b2081034c50867a9"],
    ["2026-12-21", "inbound-61588cdf2938461a"],
    ["2027-01-07", "inbound-068302ef6be567ba"],
    ["2027-01-28", "inbound-5b96c6fbe9217d8a"],
  ].map(([date, id]) => ({
    date, id,
    facts: event => ({
      url: event.url || "https://www.mountainview.gov/our-city/departments/community-services/recreation/youth-teens/the-view-teen-center/programs-and-events",
      audienceAge: "kids",
      kidFriendly: true,
    }),
    appendAttendanceNote: "For Mountain View and Los Altos students in grades 6–12 with a View Teen Center membership.",
  })),
  // Mountain View's ActiveNet activity pages confirm free admission and
  // membership.
  ...[
    ["2026-12-10", "19456"],
    ["2027-01-14", "19696"],
  ].map(([date, activityId]) => ({
    date,
    url: "https://anc.apm.activecommunities.com/mountainviewrecreation/activity/search/detail/" + activityId + "?onlineSiteId=0&from_original_cui=true",
    facts: { cost: "free", audienceAge: "kids", kidFriendly: true },
    appendAttendanceNote: "For Mountain View and Los Altos students in grades 6–12 with a View Teen Center membership.",
  })),
  // The latest city activity listing (#24776) and December 28 newsletter
  // give 7–9 PM. The newsletter links to the December 18 party by mistake.
  // https://anc.apm.activecommunities.com/mountainviewrecreation/activity/search?ActivityCategoryID=31&from_original_cui=true&locale=en-US&onlineSiteId=0
  {
    date: "2027-01-22",
    url: "https://anc.apm.activecommunities.com/mountainviewrecreation/activity/search/detail/19728?onlineSiteId=0&from_original_cui=true",
    matches: event => event.title === "AfterHours: Teen Takeover"
      && /^The View Teen Center(?:,|$)/.test(event.venue || "")
      && event.url === "https://anc.apm.activecommunities.com/mountainviewrecreation/activity/search/detail/19453?onlineSiteId=0&from_original_cui=true",
    facts: {
      url: "https://anc.apm.activecommunities.com/mountainviewrecreation/activity/search/detail/19728?onlineSiteId=0&from_original_cui=true",
      time: "7:00 PM", endTime: "9:00 PM", category: "community", cost: "free", audienceAge: "kids", kidFriendly: true,
    },
    appendAttendanceNote: "For Mountain View and Los Altos students in grades 6–12 with a View Teen Center membership.",
  },
  // The city's exact workshop page gives 5:30–6:30 PM and welcomes parents
  // to this FLEX College Prep session.
  {
    date: "2027-01-21",
    url: "https://anc.apm.activecommunities.com/mountainviewrecreation/activity/search/detail/19730?onlineSiteId=0&from_original_cui=true",
    facts: { time: "5:30 PM", endTime: "6:30 PM", cost: "free" },
    appendAttendanceNote: "For Mountain View and Los Altos students in grades 6–12 with a View Teen Center membership. Parents are welcome.",
  },
  // The library closes advance registration separately from its walk-in
  // option. Keep the provider's registration state and show both to readers.
  {
    date: "2026-12-01",
    url: "https://sjpl.bibliocommons.com/events/68dc40fdbcdffd0b64997e42",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/68dc40fdbcdffd0b64997e42"],
    appendAttendanceNote: "Meet in the first-floor community room. Walk-ins may join when the class starts if space is available.",
  },
  // Stanford's event page and linked RSVP agree on the room. The host
  // requests an RSVP without stating that it is a condition of entry.
  {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/german-studies-lecture-series-hannes-bajohr-worlds-in-ai-and-the-novel",
    facts: event => event.venue === "Building 260, Pigott Hall"
      ? { venue: "Pigott Hall, Room 216" } : {},
    appendAttendanceNote: "The organizer requests an RSVP through Stanford's event page.",
  },
  // The library describes this Santa visit as a celebration for children.
  {
    date: "2026-12-03",
    url: "https://sjpl.bibliocommons.com/events/6aff31010ad4ed003a045829",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6aff31010ad4ed003a045829"],
    facts: { category: "family" },
  },
  // The schedule and ticket page give the reception and the talk different
  // start times. Explain both while the calendar carries the reception time.
  {
    date: "2027-02-09",
    matches: event => event.url === "https://www.keplers.org/upcoming-events-internal/keegan-rumancik"
      && event.time === "5:30 PM" && event.endTime === "7:00 PM",
    appendAttendanceNote: "Wine reception at 5:30 PM, conversation at 6 PM, and book signing at 7 PM.",
    copyReplacements: [[/\b(?:The )?Eq School\b/gi, "The EQ School"]],
  },
  // Kepler's links to paid ticketing for this book talk. Keep any more
  // specific price tier supplied by the source.
  // https://www.eventbrite.com/e/yongey-mingyur-rinpoche-tickets-2004622582106
  {
    date: "2027-02-27",
    url: "https://www.keplers.org/upcoming-events-internal/rinpoche",
    facts: event => ({ cost: event.cost || "paid" }),
    appendAttendanceNote: "Use the ticket link on Kepler's event page to book.",
  },
  // POST's dated ticket pages supply the meeting points, end times, and signup
  // status missing from the retained calendar cards.
  {
    date: "2026-12-04",
    url: "https://openspacetrust.org/event/bear-creek-redwoods-hike/",
    aliasUrls: ["https://www.eventbrite.com/e/morning-hike-at-bear-creek-redwoods-tickets-2001264999486"],
    facts: {
      url: "https://www.eventbrite.com/e/morning-hike-at-bear-creek-redwoods-tickets-2001264999486",
      endTime: "12:30 PM",
      address: "19350 Bear Creek Road, Los Gatos, CA 95033",
      registration: REGISTRATION_FULL,
    },
    appendAttendanceNote: "The organizer's ticket page reported full capacity on November 29.",
  },
  {
    date: "2026-12-12",
    url: "https://openspacetrust.org/event/hike-at-calero-county-park-9/",
    aliasUrls: ["https://www.eventbrite.com/e/hike-at-calero-county-park-tickets-2001267058645"],
    facts: {
      url: "https://www.eventbrite.com/e/hike-at-calero-county-park-tickets-2001267058645",
      endTime: "12:00 PM",
      venue: "Calero County Park - McKean Picnic Area",
      address: "23205 McKean Road, San Jose, CA 95120",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Register through the organizer's Eventbrite page before attending.",
  },
  // CMT and the Montgomery Theater calendar confirm the opening performance.
  // Also resolve the earlier newsletter slug to the dated theater listing.
  // https://www.cmtsj.org/come-from-away/
  // https://www.sanjose.org/theaters/events/come-away
  {
    date: "2026-12-04",
    matches: event => event.source === "City Newsletter" && event.city === "san-jose"
      && event.time === "7:00 PM" && /^Come From Away at CMT San Jose$/i.test(event.title || "")
      && event.url === "https://cmt.vbotickets.com/event/Come_From_Away/198526",
    facts: {
      title: "Come From Away", category: "arts", cost: "paid", kidFriendly: false,
      venue: "Montgomery Theater", address: "271 South Market Street, San Jose, CA 95113",
      url: "https://www.sanjose.org/theaters/events/come-away",
      description: "Children's Musical Theater San Jose stages the musical about the passengers welcomed by Gander, Newfoundland, after their flights were diverted on September 11.",
      blurb: "Watch Children's Musical Theater San Jose perform Come From Away at Montgomery Theater.",
    },
    appendAttendanceNote: "Children's Musical Theater rates this production for ages 10 and up in its student matinee guide.",
  },
  // The stadium's dated guide gives the kickoff, gates, parking and ticket policy.
  // https://levisstadium.com/event/seahawks-vs-49ers-week-12-2026/
  {
    date: "2026-11-29",
    matches: event => event.city === "santa-clara" && event.venue === "Levi's Stadium"
      && event.time === "1:25 PM"
      && ((event.source === "City Newsletter" && /^(?:San Francisco )?49ers vs\. (?:Seattle )?Seahawks$/i.test(event.title || "")
        && /^https:\/\/levisstadium\.com\/(?:event\/seahawks-vs-49ers-week-12-2026\/)?$/.test(event.url || ""))
      || (event.source === "Ticketmaster" && event.id === "tm-G5vYZ_k28Y04c")),
    facts: {
      title: "San Francisco 49ers vs. Seattle Seahawks",
      url: "https://levisstadium.com/event/seahawks-vs-49ers-week-12-2026/",
      address: "4900 Marie P. DeBartolo Way, Santa Clara, CA 95054",
      cost: "paid",
      description: "The 49ers host the Seahawks at Levi's Stadium. Parking opens at 9:55 AM and stadium gates open at 11:25 AM before the 1:25 PM kickoff.",
      blurb: "Watch the 49ers host the Seahawks at Levi's Stadium.",
      occurrenceEvidence: {
        kind: "first-party-occurrence-page",
        sourceUrl: "https://levisstadium.com/event/seahawks-vs-49ers-week-12-2026/",
        date: "2026-11-29", time: "1:25 PM",
      },
    },
  },
  // The stadium publishes the kickoff and its official ticket link.
  // https://levisstadium.com/event/rams-vs-49ers-week-14-2026/
  {
    date: "2026-12-13",
    matches: event => event.city === "santa-clara" && event.venue === "Levi's Stadium"
      && event.time === "1:25 PM" && /^(?:San Francisco )?49ers vs\. (?:Los Angeles )?Rams$/i.test(event.title || "")
      && ((event.source === "City Newsletter"
        && /^https:\/\/levisstadium\.com\/(?:event\/rams-vs-49ers-week-14-2026\/)?$/.test(event.url || ""))
        || (event.source === "Ticketmaster" && event.id === "tm-G5vYZ_k28I7fZ")),
    facts: {
      title: "San Francisco 49ers vs. Los Angeles Rams",
      url: "https://levisstadium.com/event/rams-vs-49ers-week-14-2026/",
      address: "4900 Marie P. DeBartolo Way, Santa Clara, CA 95054",
      cost: "paid",
      description: "The San Francisco 49ers host the Los Angeles Rams at Levi's Stadium. The stadium's event page links to tickets.",
      blurb: "Watch the 49ers host the Rams at Levi's Stadium.",
      occurrenceEvidence: {
        kind: "first-party-occurrence-page",
        sourceUrl: "https://levisstadium.com/event/rams-vs-49ers-week-14-2026/",
        date: "2026-12-13", time: "1:25 PM",
      },
    },
  },
  // The club's Sprint Season schedule confirms the opener and sends buyers
  // to Tixr. The ticket page's FAQ still contains older dates.
  // https://www.sjearthquakes.com/news/san-jose-earthquakes-announce-tickets-on-sale-tomorrow-for-2027-major-league-soccer-sprint-season
  {
    date: "2027-02-27",
    matches: event => event.source === "Ticketmaster" && event.id === "tm-Z7r9jZ1AA7S46"
      && event.venue === "PayPal Park" && event.time === "5:00 PM",
    facts: {
      title: "San Jose Earthquakes vs. Houston Dynamo FC",
      url: EARTHQUAKES_HOME_OPENER_TICKETS,
      occurrenceEvidence: {
        kind: "first-party-occurrence-page",
        sourceUrl: "https://www.sjearthquakes.com/news/san-jose-earthquakes-announce-tickets-on-sale-tomorrow-for-2027-major-league-soccer-sprint-season",
        date: "2027-02-27",
        time: "5:00 PM",
      },
    },
  },
  // Stanford ended Cardinal Friday on November 30. The newsletter's deep
  // links still serve promotional prices. Use the regular ticket listings
  // for these games and strip the expired sentence from retained copy too.
  // https://tickets.gostanford.com/p/cardinal-friday
  // https://tickets.gostanford.com/p/womens-basketball
  ...[
    ["2027-01-07", "womens-basketball-vs-miami-7qwydr", "6af78fcf65f5de9f80866047"],
    ["2027-01-08", "womens-gymnastics-vs-michigan-10p4ke", "6ac93dd93b036650d708f43b"],
    ["2027-02-07", "womens-basketball-vs-florida-state-nkvu7h", "6af793624005ef01bb695f41"],
  ].map(([date, slug, promotion]) => {
    const url = "https://tickets.gostanford.com/events/" + slug;
    return {
      date,
      matches: event => event.source === "City Newsletter" && event.venue === "Maples Pavilion"
        && (event.url === url || event.url === url + "/" + promotion),
      facts: event => ({
        url,
        ...(slug.startsWith("womens-basketball-") && event.cost == null && !event.costNote
          ? { cost: "low", costNote: "From $10" } : {}),
      }),
      copyReplacements: [[/\s*\bCardinal Friday tickets are (?:40|50)% off\./gi, ""]],
    };
  }),
  // Stanford's official single-game listings confirm paid entry and Maples
  // Pavilion's address. The newsletter clock caveat predates those listings.
  // https://tickets.gostanford.com/p/mens-basketball
  // https://gostanford.com/promotions/mens-basketball-promotions
  ...[
    ["2026-12-14", "7:00 PM", "northern-colorado-n8ec45"],
    ["2026-12-18", "7:00 PM", "san-jose-state-4od63v"],
    ["2026-12-22", "5:00 PM", "saint-thomas-j5m8o2"],
    ["2027-01-06", "6:00 PM", "virginia-iytikb", {
      title: "Stanford Men's Basketball vs. Virginia (ACC Home Opener)",
      description: "Stanford will recognize faculty and staff. ACC basketball cups will be available while supplies last.",
    }],
    ["2027-01-09", "2:30 PM", "florida-state-hi4lxi", {
      title: "Nerdball Day: Stanford Men's Basketball vs. Florida State",
      description: "Arrive early for a free Nerdball hat while supplies last.",
      blurb: "Stanford hosts Florida State at Maples Pavilion for Nerdball Day.",
    }],
  ].map(([date, time, slug, promotion]) => {
    const url = `https://tickets.gostanford.com/events/mens-basketball-vs-${slug}`;
    return {
      date,
      matches: event => event.source === "City Newsletter" && event.venue === "Maples Pavilion"
        && (event.time == null || event.time === time)
        && (event.url === url || (slug === "virginia-iytikb" && event.url === url + "/6af4d9bbd8932c30f6c50836") || (
          slug === "florida-state-hi4lxi"
          && event.url === "https://gostanford.com/promotions/mens-basketball-promotions"
          && /^(?:Nerdball (?:Day|Night): )?Stanford Men['’]s Basketball vs\. Florida State$/i.test(event.title || "")
        )),
      facts: { url, time, cost: "paid", address: "655 Campus Drive, Stanford, CA 94305", ...promotion },
      copyReplacements: [
        [/\s*\bStart time not listed in the newsletter\./gi, ""],
        [/\s*\bCardinal Friday tickets are 25% off\./gi, ""],
        // Stanford Athletics' December 9 and 11 notices specify new toys.
        // The earlier newsletter and cached preview only said unwrapped.
        ...(slug === "san-jose-state-4od63v" ? [
          ["Fans attending the Stanford vs. San Jose State men's basketball game are invited to bring an unwrapped toy (newborn to 12 years old) and drop it off at the doors for the holiday toy drive.",
            "Fans can contribute to the holiday toy drive at the Stanford vs. San Jose State men's basketball game. At the doors, drop off a new, unwrapped toy for a child age 12 or younger."],
          ["basketball and drop an unwrapped toy for ages newborn to 12 at the doors.",
            "basketball. At the doors, you can drop off a new, unwrapped toy for a child age 12 or younger."],
          ["an unwrapped toy (newborn to 12 years old)", "a new, unwrapped toy for a child age 12 or younger"],
          ["an unwrapped toy for a child age 12 or younger", "a new, unwrapped toy for a child age 12 or younger"],
        ] : []),
      ],
    };
  }),
  // The team's watch party page embeds the dated RSVP form. It confirms
  // that all ages are welcome and offers an RSVP without saying it is required.
  // https://sjearthquakes.formstack.com/forms/2026viewingparty
  {
    date: "2026-11-28",
    matches: event => event.source === "City Newsletter" && event.city === "san-jose"
      && event.title === "Quakes Game 2 Watch Party" && event.venue === "San Pedro Square"
      && event.url === "https://www.sjearthquakes.com/fans/watchparty",
    appendAttendanceNote: "All ages welcome. RSVP is available on the Earthquakes' watch party page.",
  },
  // Broadway San Jose lists both performances for families and requires a
  // ticket for every guest, including children.
  // https://broadwaysanjose.com/shows/hip-hop-nutcracker/
  ...[
    ["2026-12-02", "tm-G5vYZ_23i15i1"],
    ["2026-12-03", "tm-G5vYZ_23i5li9"],
  ].map(([date, id]) => ({
    date,
    id,
    facts: { kidFriendly: true },
    appendAttendanceNote: "Everyone needs a ticket, including children. The theater offers no lap seats.",
  })),
  // The dance company's public matinee is designed for young children.
  // https://www.sjdt.org/once-upon-a-nutcracker/
  {
    date: "2026-12-11",
    url: "https://www.sanjose.org/events/once-upon-nutcracker",
    facts: { kidFriendly: true, audienceAge: "kids" },
  },
  // The symphony designed this concert for toddlers and young children.
  // https://www.symphonysanjose.org/attend/2026-2027-season/concerts/my-very-first-symphony/
  {
    date: "2027-03-07",
    url: "https://www.sanjose.org/theaters/events/my-very-first-symphony-symphony-san-jose",
    facts: { kidFriendly: true, audienceAge: "kids" },
  },
  // Silicon Valley Shakespeare's box office lists December 4 at 7:30 PM.
  // The venue's 6 PM page directs readers to the producer for tickets.
  // The producer also rates the show for all ages.
  // https://www.svshakespeare.org/tickets
  // https://www.svshakespeare.org/carol
  {
    date: "2026-12-04",
    matches: event => event.city === "saratoga" && event.venue === "Montalvo Arts Center"
      && /^A Christmas Carol(?: presented by Silicon Valley Shakespeare)?$/i.test(event.title || "")
      && /^https:\/\/(?:my\.montalvoarts\.org\/3261\/3262|(?:www\.)?montalvoarts\.org\/christmas-carol|(?:www\.)?svshakespeare\.org\/carol)\/?(?:[?#].*)?$/.test(event.url || ""),
    facts: {
      title: "A Christmas Carol",
      time: "7:30 PM",
      endTime: null,
      url: "https://www.svshakespeare.org/carol",
      cost: "paid",
      kidFriendly: true,
      registration: REGISTRATION_FULL,
      attendanceStatus: undefined,
      attendanceNote: "Sold out as of November 25. The producer offers a waitlist. No tickets at the door.",
      description: "Silicon Valley Shakespeare's production moves through the historic Villa and courtyards at Montalvo Arts Center.",
      blurb: "Follow Silicon Valley Shakespeare's roving production through the Villa and courtyards at Montalvo Arts Center.",
      occurrenceEvidence: {
        kind: "first-party-occurrence-page",
        sourceUrl: "https://www.svshakespeare.org/tickets",
        date: "2026-12-04",
        time: "7:30 PM",
        checkedAt: "2026-11-25T10:18:39Z",
      },
    },
  },
  // The organizer lists one 6–7 PM opening ceremony. The city's November 25
  // advisory calls the all-electric house a return. Normalize both newsletter
  // rows to the ceremony so slot deduplication retains one public listing.
  // https://christmasinthepark.com/events/
  // https://www.sanjoseca.gov/Home/Components/News/News/7684/4699
  {
    date: "2026-11-27",
    matches: event => event.source === "City Newsletter" && event.city === "san-jose"
      && (
        (event.title === "Christmas in the Park Opening Night Ceremony and Tree Lighting"
          && event.url === "https://christmasinthepark.com/events/")
        || (/^Christmas in the Park Tree-Lighting and Santa['’]s All-Electric Home Debut$/.test(event.title || "")
          && event.url === "https://christmasinthepark.com/")
      ),
    facts: {
      title: "Christmas in the Park Opening Night Ceremony and Tree Lighting",
      time: "6:00 PM", endTime: "7:00 PM", url: "https://christmasinthepark.com/events/",
      cost: "free", category: "community", kidFriendly: true, audienceAge: "all",
      venue: "Plaza de San José", address: "Plaza de San José, Downtown San José",
      description: "Christmas in the Park opens with a free tree-lighting ceremony and holiday displays. Santa's all-electric house returns this season.",
      blurb: "Watch the free opening-night tree lighting at Plaza de San José.",
    },
  },
  // Milpitas invites all ages despite the children's catalog tags. The
  // calendar advances the listing date daily. Trust the preview only with
  // the reviewed short description, so it can't override new eligibility.
  // https://sccl.bibliocommons.com/events/6b05d51e3377ce00332d53ce
  {
    dateFrom: "2026-12-01", dateThrough: "2026-12-31",
    matches: event => isMilpitasWinterBingo(event)
      && (/\bprogram invites readers of all ages\b/i.test(event.description || "")
        || (event.description === "The Winter Reading program runs December 1–31, 2026. Pick up your prize January 2–10, 2027."
          && /\breaders of all ages\b/i.test(event.blurb || ""))),
    facts: { audienceAge: "all" },
  },
  // Midpen's November 24 hike sold out. Match its published cutoff so a
  // later source update to the registration window can take precedence.
  // https://www.eventbrite.com/e/full-moon-on-black-mountain-tickets-1993622244801
  {
    date: "2026-11-24",
    matches: event => event.url === "https://www.openspace.org/events/guided-activities/full-moon-black-mountain-4"
      && event.registrationClosesBy === "2026-11-23T22:00:00.000Z",
    facts: {
      registration: REGISTRATION_CLOSED,
      attendanceNote: "Reservations closed November 23 at 2 PM PT.",
    },
  },
  {
    date: "2026-12-07",
    matches: event => event.source === "City Newsletter" && event.city === "santa-clara"
      && event.title === "Tech Help Class: 1-on-1 Smartphone Help in Korean",
    // The library newsletter's public booking link (tinyurl.com/SCLSK1)
    // opens the city's Korean Language Smartphone Help Appointment service.
    facts: event => ({
      url: event.url || "https://bookings.cloud.microsoft/book/G5579d3867c8c4099a3437eaae6e0ad9a@SantaClaraCA.onmicrosoft.com/s/lm6koo9iRkOndTRcEPopCg2?ismsaljsauthenabled",
      venue: "Central Park Library",
      address: "2635 Homestead Road, Santa Clara, CA 95051",
      cost: "free",
      registration: [REGISTRATION_CLOSED, REGISTRATION_FULL].includes(event.registration)
        ? event.registration : REGISTRATION_APPOINTMENT,
    }),
    appendAttendanceNote: "Book a free 15-minute appointment in advance. The appointment takes place in the Technology Center.",
  },
  // The library's December 1 notice asks families to reserve a time slot.
  // Its Redwood Room listing overlaps the library's book talk in that room.
  // https://www.santaclaraca.gov/Home/Components/Calendar/Event/115099/
  // https://www.eventbrite.com/e/we-will-receive-justice-a-local-indigenous-history-tickets-2003829860053
  {
    date: "2026-12-01",
    matches: event => !event.virtual && event.source === "City Newsletter" && event.city === "santa-clara"
      && event.url === "https://www.santaclaraca.gov/Home/Components/Calendar/Event/115099/"
      && /\breserve a time slot\b/i.test(event.description || ""),
    facts: event => ({
      registration: REGISTRATION_REQUIRED,
      ...(event.venue === "Central Park Library - Redwood Room" ? {
        venue: "Central Park Library", address: "2635 Homestead Road, Santa Clara, CA 95051",
      } : {}),
    }),
    appendAttendanceNote: "Confirm the room when you reserve your time slot.",
    copyReplacements: [[/\s+in the Redwood Room\b/gi, ""]],
  },
  // The city's January 5 newsletter asks families to reserve individual
  // reading slots. The listed hour is the window for those appointments.
  {
    date: "2027-01-05",
    matches: event => !event.virtual && event.source === "City Newsletter" && event.city === "santa-clara"
      && event.url === "https://www.santaclaraca.gov/Home/Components/Calendar/Event/116766/"
      && /^Reading with Pets(?: at Central Park Library)?$/i.test(event.title || "")
      && /\breserve a time slot\b/i.test(event.description || "")
      && (!event.registration || event.registration === REGISTRATION_REQUIRED)
      && !walkUpSupportedByEventText({ description: event.description, attendanceNote: event.attendanceNote })
      && !/\boptional\b/i.test(event.description)
      && !declaredRegistrationAvailability(event.description),
    facts: { registration: REGISTRATION_APPOINTMENT },
  },
  // The captured newsletter and the library calendar's public mirror disagree
  // on this finish time. Keep the 10 AM start both listings give.
  // https://www.sclibrary.org/Home/Components/Calendar/Event/114654/67
  // https://www.parkactivity.com/california/santa-clara/events
  {
    date: "2026-11-30",
    matches: event => event.source === "City Newsletter"
      && event.url === "https://momentumforhealth.org/trust-field-response-program"
      && event.title === "TRUST Information Table" && event.venue === "Mission Branch Library"
      && event.time === "10:00 AM" && event.endTime === "12:00 PM",
    facts: { endTime: null },
  },
  // The city lists the in-person address separately from the Zoom option.
  {
    date: "2026-12-09",
    matches: event => event.url === "https://www.santaclaraca.gov/Home/Components/Calendar/Event/115515/"
      && event.address === "275 Saratoga Avenue, Santa Clara, CA 95050 (also online via Zoom)",
    facts: event => ({
      address: "275 Saratoga Avenue, Santa Clara, CA 95050",
      onlineUrl: event.onlineUrl || "https://santaclaraca.zoom.us/j/85644360374",
    }),
  },
  // Supervisor Otto Lee's November 20 county newsletter embeds the flyer
  // for this ceremony. Use it when the newsletter extraction omits a URL.
  {
    date: "2026-12-10",
    matches: event => !event.url && event.source === "City Newsletter"
      && event.city === "san-jose" && event.title === "Human Rights Day Flag Raising Ceremony",
    facts: { url: "https://assets.unlayer.com/projects/126416/1795110608252-981110.png" },
  },
  // SJPL's rescheduled November 29 occurrence uses the full program title.
  // https://sjpl.bibliocommons.com/events/6b048c2795b0491ca004827b
  {
    date: "2026-11-29",
    matches: event => event.id === "sjpl-6b048c2795b0491ca004827b" && event.title === "Math Festival",
    facts: { title: "Math Festival at Alviso" },
  },
  // Downtown Campbell's page identifies this as a free community festival
  // and gives the intersection omitted from the City Newsletter listing.
  {
    date: "2026-12-05",
    url: "https://www.downtowncampbell.com/event/carol-of-lights",
    facts: event => ({
      ...(!event.cost && !event.costNote ? { cost: "free" } : {}),
      ...(!event.address || event.address === "Downtown Campbell"
        ? { address: "E Campbell Ave and N 1st St, Campbell, CA 95008" } : {}),
      category: "community",
      kidFriendly: true,
      description: "Downtown Campbell's free holiday festival features Santa visits, craft tables, a petting zoo, and community performances.",
      blurb: "Visit Santa, make a craft, and catch community performances at this free Downtown Campbell holiday festival.",
    }),
  },
  // The Toy Program posts a different map for each day's neighborhood route.
  ...["2026-12-12", "2026-12-13"].map(date => ({
    date,
    url: "https://campbelltoyprogram.com/santa",
    facts: {
      kidFriendly: true,
      description: "Santa drives through Campbell neighborhoods with the Campbell Community Toy Program. The organizer's page has a map for each day.",
      blurb: "Check the Toy Program's route maps to see where Santa will drive through Campbell.",
    },
  })),
  // Houston's Game 2 win confirmed the December 2 match. The club links to
  // paid tickets and gives the stadium's street address in its guest guide.
  // https://www.mlssoccer.com/playoffs/2026/news/houston-dynamo-defeat-san-jose-earthquakes-to-force-game-3
  // https://www.sjearthquakes.com/playoffs
  // https://www.sjearthquakes.com/paypalpark/guest-services
  {
    date: "2026-12-02",
    url: EARTHQUAKES_GAME_3_TICKETS,
    aliasUrls: ["https://www.tixr.com/groups/sjearthquakes/events/audi-mls-cup-playoffs-round-1-game-3-if-needed--213290"],
    matches: event => event.id === "tm-Z7r9jZ1AA7ffv"
      && [
        "Houston Dynamo at San Jose Earthquakes: Western Conference Round One (Home Game 2, If Necessary)",
        `${EARTHQUAKES_GAME_3_TITLE} (if necessary)`,
      ].includes(event.title),
    facts: event => {
      const details = {
        url: EARTHQUAKES_GAME_3_TICKETS,
        ...(event.cost == null && !event.costNote ? { cost: "paid" } : {}),
        ...(!event.address || /^(?:PayPal Park, San Jose|1123 Coleman Ave(?:nue)?\.?)$/i.test(event.address)
          ? { address: "1123 Coleman Ave, San Jose, CA 95110" } : {}),
      };
      if (!/\bif necessary\)$/i.test(event.title || "")) return details;
      const attendanceNote = event.attendanceNote?.replace(EARTHQUAKES_GAME_3_CONDITIONAL_NOTE, "").trim();
      return {
        ...details,
        title: EARTHQUAKES_GAME_3_TITLE,
        description: "San Jose hosts Houston at PayPal Park for the deciding game of their best-of-three series.",
        blurb: "The Earthquakes face Houston Dynamo FC in the deciding game of the first playoff round.",
        attendanceNote: attendanceNote || undefined,
        ...(event.attendanceStatus === "needs-confirmation" && !attendanceNote
          ? { attendanceStatus: undefined } : {}),
      };
    },
  },
  // Ticketmaster is taking conditional bookings for a possible home playoff
  // game. Use the current placeholder title or refund notice as evidence.
  {
    date: "2027-01-31",
    matches: event => event.id === "tm-G5vYZ_4CWvd9X" && event.venue === "Levi's Stadium"
      && /\bTBD\b/i.test(event.title || ""),
    facts: {
      title: "San Francisco 49ers — NFC Championship Game (if necessary)",
      attendanceStatus: "needs-confirmation",
      blurb: "The 49ers could host the NFC Championship Game at Levi's Stadium. Ticket buyers receive a full refund if the game isn't played there.",
    },
    appendAttendanceNote: "Levi's Stadium will host this game only if the 49ers earn home field for the NFC Championship. Check the team's playoff schedule before going.",
  },
  {
    date: "2027-01-31",
    matches: event => event.id === "tm-G5vYZ_9-BxgKQ" && event.venue === "Levi's Stadium"
      && /\bIf the event does not take place, your payment will be refunded in full\b/i.test(event.description || ""),
    facts: {
      title: "49ers Museum — NFC Championship Game (if necessary)",
      attendanceStatus: "needs-confirmation",
      blurb: "The 49ers Museum plans to open for ticketed visits if the team hosts the NFC Championship Game. Ticketmaster will issue full refunds if the museum event doesn't take place.",
    },
    appendAttendanceNote: "This museum opening is tied to a possible NFC Championship Game at Levi's Stadium. Check with the venue before going.",
  },
  {
    date: "2026-12-12",
    matches: event => event.url === "https://www.sanjose.org/theaters/events/virtual-riot-blanke-far-home"
      && /^Virtual Riot & Blanke [–-] Far From Home$/i.test(event.title || ""),
    facts: {
      title: "Virtual Riot & Blanke – Far From Home",
      description: "Electronic music artists Virtual Riot and Blanke bring the Far From Home tour to San Jose Civic.",
      blurb: "See Virtual Riot and Blanke perform at San Jose Civic on their Far From Home tour.",
    },
  },
  // The event's signup form opens one day earlier than the description says.
  // https://sccl.bibliocommons.com/v2/events/6a80ab1bb2047800299313ca
  {
    date: "2026-11-28",
    url: "https://sccl.bibliocommons.com/events/6a80ab1bb2047800299313ca",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6a80ab1bb2047800299313ca"],
    copyReplacements: [[
      /\bYou may register for a 10-minute session online beginning two days before the event\b/i,
      "Online registration for 10-minute sessions opens Wednesday, November 25 at 8:00 AM",
    ]],
  },
  // The organizer's calendar marks Small Business Saturday as all-day. Its
  // 11 AM–2 PM hours apply to the giveaway at Veterans Community Plaza.
  {
    date: "2026-11-28",
    url: "https://downtownlosaltos.org/event/small-business-saturday/",
    facts: {
      time: "11:00 AM",
      endTime: "2:00 PM",
      venue: "Veterans Community Plaza",
      description: "The Los Altos Village Association hosts a giveaway at Veterans Community Plaza from 11 AM to 2 PM for Small Business Saturday. Visit downtown shops throughout the day.",
      blurb: "Stop by the Small Business Saturday giveaway at Veterans Community Plaza between 11 AM and 2 PM.",
    },
    appendAttendanceNote: "The 11 AM–2 PM hours are for the plaza giveaway.",
  },
  // The organizer's November 28 rain notice is an image on the parade site.
  // https://static.wixstatic.com/media/8d9896_41bdffdc07e04561974c841c0c24d1cc~mv2.png
  {
    date: "2026-11-29",
    matches: event => event.title === "50th Festival of Lights Parade"
      && (event.url === "https://downtownlosaltos.org/event/festival-of-lights-parade/"
        || event.url === "https://www.losaltosparade.org/"),
    facts: {
      url: "https://www.losaltosparade.org/",
      attendanceStatus: "needs-confirmation",
      blurb: "The parade is scheduled for Sunday evening, weather permitting.",
    },
    copyReplacements: [[
      /^(?:Date: Sunday, November 29th, 2026;? Time: 6:00 p\.m\.;? Place: Downtown Los Altos, California\.?|On Sunday, November 29, 2026, the parade starts at 6:00 p\.m\. in downtown Los Altos, California\.)(?= |$)/i,
      "On Sunday, November 29, 2026, the parade is scheduled for 6:00 PM in Downtown Los Altos, weather permitting.",
    ]],
    appendAttendanceNote: "Rain could cancel the parade. Check the organizer's site at noon Sunday, November 29, for its decision.",
  },
  // The organizer names the plaza in the event body. The local chamber
  // confirms free admission: https://business.losaltoschamber.org/events/details/holiday-tree-celebration-5987
  {
    date: "2026-12-04",
    url: "https://downtownlosaltos.org/event/holiday-tree-celebration/",
    facts: event => ({
      ...(!event.venue || event.venue === "Downtown Los Altos" ? { venue: "Veterans Community Plaza" } : {}),
      ...(!event.cost && !event.costNote ? { cost: "free" } : {}),
      kidFriendly: true,
    }),
  },
  // The organizer's calendar and structured event date put the 2027 Beer
  // Stroll on March 12. The description still gives last year's date.
  // https://downtownlosaltos.org/events/
  {
    date: "2027-03-12",
    url: "https://downtownlosaltos.org/event/st-paddys-beer-stroll/",
    facts: {
      description: "The Los Altos Village Association hosts an evening stroll with beer tastings in downtown Los Altos.",
    },
  },
  // The History San José calendar gives the exhibit's name inside quotation
  // marks, then appends a headline. Use the exhibit name published by its
  // tour and the poster shown on the current organizer card.
  // https://historysanjose.org/programs-events/
  // https://exhibitenvoy.org/exhibits/breakthrough-in-black/
  {
    date: "2027-01-09",
    matches: event => event.source === "History San Jose"
      && /^["“]?Breakthrough in Black: African American Cinema from the 1920s[-–]1950s["”]?(?:\s*Returns Early Black Film Pioneers to the Spotlight)?$/i.test(event.title || ""),
    facts: {
      title: "Breakthrough in Black: African American Cinema from the 1920s–1950s",
      image: "https://historysanjose.org/wp-content/uploads/2026/12/BIB-1080X1080.jpg",
    },
  },
  // History San José lists a film program on January 16. The February page
  // had no ticket button, so the scraper picked up a museum association link.
  {
    date: "2027-01-16",
    matches: event => event.source === "History San Jose"
      && /^Breakthrough in Black: Celebrating Oscar Micheaux['’]s Birthday$/i.test(event.title || ""),
    facts: {
      category: "arts",
      blurb: "History Park marks filmmaker Oscar Micheaux's birthday with a free film program.",
    },
  },
  {
    date: "2027-02-13",
    matches: event => event.source === "History San Jose"
      && event.title === "Breakthrough in Black: Imitation of Life 1934 Film Screening"
      && event.url === "https://www.calmuseums.org/",
    facts: { url: "https://historysanjose.org/programs-events/" },
  },
  // Stanford lists this as a free book event in Oshman Hall.
  // https://news.stanford.edu/stories/2026/12/winter-learning-opportunities
  {
    date: "2026-12-07",
    url: "https://events.stanford.edu/event/the-poetic-and-the-photographic-a-conversation-between-jason-francisco-and-alexander-nemerov",
    facts: event => ({
      category: "arts",
      ...(!event.cost && !event.costNote ? { cost: "free" } : {}),
      ...(!event.virtual && event.venue === "McMurtry Building" ? { venue: "McMurtry Building, Oshman Hall" } : {}),
    }),
  },
  // The SCU Athletics ticket store lists paid admission for these Leavey
  // Center games. Its prices can change between now and tipoff or first serve.
  ...[
    ["2026-11-23", "486885-santa-clara-university-womens-volleyball-vs-san", "santa-clara-volleyball-vs-san-diego-1tnrm0"],
    ["2026-11-25", "486880-santa-clara-university-womens-volleyball-vs-denver", "santa-clara-volleyball-vs-denver-yy1j84"],
    ["2026-11-28", "525213-santa-clara-university-mens-basketball-vs-utah", "santa-clara-mens-basketball-vs-utah-tech-l93udr"],
    ["2026-12-02", "525212-santa-clara-university-mens-basketball-vs-fresno", "santa-clara-mens-basketball-vs-fresno-state-0shd8h"],
    ["2026-12-03", "525253-santa-clara-university-womens-basketball-vs-san", "santa-clara-womens-basketball-vs-san-diego-state-5agcuo"],
    ["2026-12-21", "525249-santa-clara-university-womens-basketball-vs", "santa-clara-womens-basketball-vs-montana-state-xrymg5", "1:00 PM", "3:00 PM"],
    ["2026-12-28", "525248-santa-clara-university-womens-basketball-vs", "santa-clara-womens-basketball-vs-dominican-zfrudb", "7:00 PM", "9:00 PM"],
    ["2026-12-29", "525206-santa-clara-university-mens-basketball-vs", "santa-clara-mens-basketball-vs-dominican-pt2v0v", "5:00 PM", "7:00 PM"],
    ["2027-01-02", "525246-santa-clara-university-womens-basketball-vs", "santa-clara-womens-basketball-vs-portland-yb3ids", "1:00 PM", "3:00 PM"],
    ["2027-01-09", "525244-santa-clara-university-womens-basketball-vs-lmu-", "santa-clara-womens-basketball-vs-lmu-fngftj", "1:00 PM", "3:00 PM"],
    ["2027-01-14", "525243-santa-clara-university-womens-basketball-vs", "santa-clara-womens-basketball-vs-seattle-1rdzed", "7:00 PM", "9:00 PM"],
  ].map(([date, calendarPath, ticketPath, tipoff, calendarEnd]) => {
    const url = `https://scubroncos.scu.edu/events/${ticketPath}`;
    return {
      date,
      url,
      aliasUrls: [`https://events.scu.edu/bronco-athletics/event/${calendarPath}`],
      facts: event => scuHomeGameFacts(event, url, tipoff, calendarEnd),
    };
  }),
  // The Chorale's concert and box-office pages confirm both performances
  // and the $30 regular adult ticket omitted by the university calendar.
  // https://app.arts-people.com/?show=349982
  ...[
    ["2026-12-11", "517215", "7:30 PM"],
    ["2026-12-13", "517221", "4:00 PM"],
  ].map(([date, eventId, time]) => ({
    date,
    url: "https://www.scc.org/december-peace-on-earth.html",
    aliasUrls: [`https://events.scu.edu/center-for-spirituality-and-faith/event/${eventId}-santa-clara-chorale-concert`],
    matches: event => isSharedMissionConcert(event, eventId, time),
    facts: {
      url: "https://www.scc.org/december-peace-on-earth.html",
      cost: "paid", costNote: "Adult tickets from $30", registration: REGISTRATION_REQUIRED,
    },
  })),
  {
    // The chorus confirms the December 12 Mission concert. Its ticket form
    // lists the standard ticket tiers and November 23 single-concert sale date.
    // The chorus also lists the concert from 1 to 3 PM on its mentorship schedule.
    // https://pwchorus.org/get-involved/mentorship/
    date: "2026-12-12",
    url: "https://pwchorus.ticketspice.com/pwc-2026-2027-season",
    aliasUrls: ["https://events.scu.edu/center-for-spirituality-and-faith/event/517224-peninsula-womens-chorus-concert"],
    facts: {
      url: "https://pwchorus.ticketspice.com/pwc-2026-2027-season",
      endTime: "3:00 PM",
      cost: "paid", costNote: "$39 general, $59 premium, $10 young audience", registration: REGISTRATION_REQUIRED,
    },
    // https://pwchorus.org/concert/winter2026/ lists the talk for both performances.
    appendAttendanceNote: "The pre-concert talk starts 30 minutes before the performance.",
    copyReplacements: [["Single-concert ticket sales open November 23. ", ""]],
  },
  {
    // This edition is an open gathering for reading, crafts, and conversation.
    date: "2026-11-29",
    url: "https://sjpl.bibliocommons.com/events/6ad13dbcfee2d21deb239013",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6ad13dbcfee2d21deb239013"],
    facts: { category: "community" },
  },
  {
    // The museum's volunteer signup lists three shifts for ages 16 and older.
    date: "2026-12-13",
    url: "https://www.numulosgatos.org/events/magical-memories-2026",
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Volunteers must be 16 or older. Register for one of the three shifts on the museum's event page.",
  },
  {
    // The Center for Steinbeck Studies confirms free admission and the room.
    // https://www.sjsu.edu/steinbeck/events-and-news/news-upcoming-events.php
    date: "2026-12-03",
    url: "https://events.sjsu.edu/event/2026-fall-steinbeck-fellows-reading",
    facts: {
      cost: "free",
      venue: "Dr. Martin Luther King, Jr. Library, Steinbeck Center (5th floor)",
    },
  },
  {
    // The concert producer sells tickets and publishes its admission ages.
    // The same ticket URL links Hammer Theatre's retired listing to this one.
    // https://feverup.com/m/661992
    date: "2026-12-03",
    url: "https://events.sjsu.edu/event/candlelight-tribute-to-juan-gabriel-on-strings",
    aliasUrls: ["https://feverup.com/m/661992"],
    facts: { category: "music", cost: "paid", url: "https://feverup.com/m/661992" },
    appendAttendanceNote: "Ages 8 and up. Guests under 16 must be accompanied by an adult.",
  },
  {
    // Fever's dated ticket page confirms paid admission to the December 3 concert.
    date: "2026-12-03",
    url: "https://events.sjsu.edu/event/candlelight-90s-unplugged",
    aliasUrls: ["https://feverup.com/m/356802"],
    facts: {
      url: "https://feverup.com/m/356802",
      category: "music", cost: "paid", registration: REGISTRATION_REQUIRED,
      description: "A string quartet performs acoustic arrangements of 1990s hits at Hammer Theatre Center.",
      blurb: "Hear a string quartet play 1990s hits by candlelight at Hammer Theatre.",
    },
    appendAttendanceNote: "Ages 8 and up. An adult must accompany guests under 16.",
  },
  // The promoter confirms these December concerts are ticketed and
  // requires advance purchase. The Localist entries omit the ticket prices.
  ...[
    ["2026-12-04", "candlelight-coldplay-imagine-dragons-2895", "262152", "6:30 PM"],
    ["2026-12-04", "candlelight-the-best-of-joe-hisaishi-7754", "353164", "8:45 PM"],
    ["2026-12-05", "candlelight-christmas-carols-on-strings", "254574", "7:45 PM"],
  ].map(([date, slug, ticketId, time]) => {
    const ticketUrl = `https://feverup.com/m/${ticketId}`;
    const calendarUrl = `https://events.sjsu.edu/event/${slug}`;
    return {
      date,
      matches: event => event.time === time && [calendarUrl, ticketUrl].includes(event.url),
      facts: { url: ticketUrl, category: "music", cost: "paid", registration: REGISTRATION_REQUIRED },
      appendAttendanceNote: "Ages 8 and up. An adult must accompany guests under 16.",
    };
  }),
  {
    // The orchestra lists Campbell and San Mateo performances of its season finale.
    // https://peninsulasymphony.org/the-maestros-may-2027
    date: "2027-05-22",
    url: "https://www.heritagetheatre.org/events/peninsula-symphony-orchestra-the-maestros",
    facts: {
      cost: "paid",
      description: "This is Mitchell Sardou Klein's final program as music director.",
      blurb: "Pianist Jon Nakamatsu joins Peninsula Symphony for its season finale.",
    },
  },
  // The theater calendar groups bookings by producer. Use CMT's guidance
  // for these specific productions: https://www.cmtsj.org/student-audience-matinees/
  ...[
    ["come-away", "2026-12-04", "2026-12-13", 10],
    ["les-miserables", "2027-05-07", "2027-05-16", 12],
  ].map(([slug, dateFrom, dateThrough, recommendedAge]) => ({
    dateFrom, dateThrough,
    matches: (event) => event.source === "San Jose Theaters"
      && event.url === `https://www.sanjose.org/theaters/events/${slug}`
      && event.venue === "Montgomery Theater",
    facts: { category: "arts", kidFriendly: false },
    appendAttendanceNote: `Children's Musical Theater rates this production for ages ${recommendedAge} and up in its student matinee guide.`,
  })),
  {
    // The Saratoga producer leaves suitability for younger children to parents.
    dateFrom: "2027-01-23", dateThrough: "2027-02-13",
    matches: (event) => event.source === "South Bay Musical Theatre"
      && event.url === "https://southbaymt.com/shows/ticket-sales/come-from-away/"
      && event.venue === "Saratoga Civic Theater",
    facts: { kidFriendly: false },
    appendAttendanceNote: "South Bay Musical Theatre advises parental discretion for younger children. The show deals with the September 11 attacks and includes occasional strong language.",
  },
  {
    // The museum invites all ages to sketch in the galleries.
    dateFrom: "2026-11-27", dateThrough: "2027-09-24",
    url: "https://events.stanford.edu/event/anderson-friday-drop-in-drawing",
    facts: event => ({
      category: "arts", kidFriendly: true,
      // Use the published December 11 hours for that session only.
      ...(event.date === "2026-12-11" ? {
        address: event.address && event.address !== event.venue
          ? event.address : "314 Lomita Dr, Stanford, CA 94305",
        time: "12:00 PM", endTime: "1:00 PM", cost: "free",
        registration: event.registration ?? REGISTRATION_NONE,
      } : {}),
    }),
  },
  // Stanford's full listing confirms the same intended audience and room
  // for the fall and winter sessions. The feed excerpt omits both.
  ...[
    ["2026-11-06", "2026-12-11"],
    ["2027-01-08", "2027-03-12"],
  ].map(([dateFrom, dateThrough]) => ({
    dateFrom, dateThrough,
    url: "https://events.stanford.edu/event/office-for-military-affiliated-communities-coffee-donuts",
    facts: { category: "community", venue: "Old Union, 2nd Floor" },
    appendAttendanceNote: "The coffee hour is intended for veterans, active-duty service members, reservists, and military-connected students.",
  })),
  {
    // The library's description explicitly welcomes learners who speak
    // languages other than Mandarin, although the event title names Mandarin.
    date: "2026-11-28",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a67cc6b7b79214226abb925\/?$/.test(event.url || "")
      && /\b(?:bilingual in both English and Chinese Mandarin|speaks English and Mandarin Chinese)\b/i.test(event.description || "")
      && /\b(?:Other English language learners are welcome|English learners who speak other languages are welcome, too)\b/i.test(event.description || ""),
    facts: {
      blurb: "Practice English conversation with a facilitator who speaks English and Mandarin. Adults who speak other languages are welcome, too.",
    },
  },
  // Stanford lists Gunn Rotunda for this talk but omits the street address
  // from the feed. The institute confirms the building address for this series.
  // https://neuroscience.stanford.edu/initiatives-centers/center-mind-brain-computation-and-technology/mind-brain-computation-and-technology-mbct-seminar-series
  {
    date: "2026-11-30",
    matches: (event) => event.url === "https://events.stanford.edu/event/juan-gallego"
      && event.venue === "Stanford Neurosciences Building | Gunn Rotunda (E241)"
      && !event.virtual && !event.address?.trim(),
    facts: { address: "290 Jane Stanford Way, Stanford, CA 94305" },
  },
  // Stanford's event page specifies free admission and Oshman Hall. The
  // calendar feed supplies only the building and a shortened description.
  {
    date: "2026-11-30",
    url: "https://events.stanford.edu/event/faculty-candidate-talk-the-acoustics-of-accented-labor-genevieve-nnaji-and-industrial-authorship-in-lionheart-2018-rejoice-abutsa-doctoral-candidate-cornell-university",
    facts: event => ({
      cost: event.cost ?? "free",
      ...(event.venue === "McMurtry Building" && !event.attendanceNote ? { attendanceNote: "Oshman Hall." } : {}),
    }),
  },
  // The campus calendar says the talk is free. The organizer links to
  // separate in-person and Zoom registration forms.
  // https://digitaleconomy.stanford.edu/event/richard-socher-del-seminar-series/
  {
    date: "2026-11-30",
    url: "https://events.stanford.edu/event/richard-socher-the-eureka-machine-why-ai-is-the-key-to-unlocking-a-new-era-of-scientific-discoveries",
    facts: event => ({
      cost: event.cost ?? "free",
      registration: REGISTRATION_REQUIRED,
      onlineUrl: event.onlineUrl || "https://stanford.zoom.us/webinar/register/WN__uUQ_ENnQtq-4pzBPEduQw",
    }),
    appendAttendanceNote: "Register through Stanford's event page to attend in person or on Zoom.",
  },
  // Stanford describes this library program as a board-game night.
  {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/game-nights-green-californias-water-crisis-2014",
    facts: { category: "community" },
  },
  // The campus calendar still shows a hybrid event, but the host's page says
  // in-person registration is closed. The public Zoom registration is open.
  // https://cisac.fsi.stanford.edu/events/emerging-technologies-and-strategic-stability
  {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/emerging-technologies-and-strategic-stability",
    facts: {
      venue: null,
      address: "",
      virtual: true,
      onlineUrl: "https://stanford.zoom.us/webinar/register/WN_nNsA1DA4Qde9Pue8clSTnQ",
      registration: REGISTRATION_REQUIRED,
      blurb: "Watch Stanford's panel on emerging technologies and strategic stability online.",
      attendanceNote: "In-person registration is closed. Register for the free livestream on Zoom through Stanford's event page.",
    },
  },
  // The museum's occurrence page names the speakers. Its booking forms confirm
  // the museum address and a 6 PM Zoom start, half an hour after the in-person start.
  // https://wl.donorperfect.net/weblink/weblink.aspx?id=186&name=E349121
  // https://wl.donorperfect.net/weblink/weblink.aspx?id=187&name=E349121
  {
    date: "2027-01-20",
    url: "https://www.losaltoshistory.org/events/a-local-history-of-housing/",
    facts: event => ({
      category: "education",
      onlineUrl: event.onlineUrl || "https://wl.donorperfect.net/weblink/weblink.aspx?id=187&name=E349121",
      ...(!event.virtual && !event.venue?.trim() && !event.address?.trim() ? {
        venue: "Los Altos History Museum",
        address: "51 S. San Antonio Road, Los Altos, CA 94022",
      } : {}),
      description: "Stanford urban studies lecturer Michael Kahan and The United Effort Organization discuss how past housing policies affect people looking for housing today.",
      blurb: "How has housing policy shaped local communities?",
    }),
    appendAttendanceNote: "The Zoom session runs from 6 to 7 PM.",
  },
  // Almaden's dated listing leaves the November 24 topic open. The age-9
  // caregiver sentence sits in the series copy under the October 20 activity.
  {
    date: "2026-11-24",
    matches: (event) => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a73854af213992f00c9cfe7\/?$/.test(event.url || "")
      && /\bNov(?:ember)?\.?\s+24\s*[-–—:]\s*TBA\b/i.test(event.description || ""),
    facts: {
      description: "Join a hands-on STEaM activity in Almaden Library's Program Room. Check with the library for the November 24 topic and suggested ages.",
      blurb: "Try a hands-on STEaM activity at Almaden Library. Free tickets are available starting an hour before the session while space lasts.",
    },
    copyReplacements: [[
      /\bChildren younger than age 9 must be accompanied by an adult caregiver during this program\./i,
      "Check with Almaden Library for caregiver requirements.",
    ]],
  },
  // The Campbell Library occurrence gives November 29, the fifth Sunday,
  // and the Community Room address. Its series copy names the fourth Sunday.
  {
    date: "2026-11-29",
    matches: (event) => event.venue === "Campbell Library"
      && /^https:\/\/sccl\.bibliocommons\.com\/(?:v2\/)?events\/6ada6cfffee2d21deb2520e8\/?$/.test(event.url || ""),
    facts: (event) => ({ address: event.address || "77 Harrison Ave, Campbell, CA 95008" }),
    copyReplacements: [[/\bCinema Sundays take place on the fourth Sunday of every month\.\s*/i, ""]],
  },
  // The series text says second Sundays until 6. February 21 is a third
  // Sunday, and January, March, April and May now end at 5:45. Use the
  // dated hours for both the incoming description and retained copy.
  // https://paloalto.bibliocommons.com/v2/events/69adb99845f57dfccb1945c9
  // https://paloalto.bibliocommons.com/v2/events/69adb99845f57dfccb1945ca
  {
    dateFrom: "2026-12-13",
    dateThrough: "2027-05-09",
    matches: event => /^https:\/\/paloalto\.bibliocommons\.com\/(?:v2\/)?events\/69adb99845f57dfccb1945c[89a-d]\/?$/.test(event.url || ""),
    facts: ({ description, time, endTime }) => description && time === "2:00 PM" && endTime && endTime !== "6:00 PM"
      ? { description: description.replace(/\bfrom 2(?:[-–]| to )6\s*PM(?= (?:on the second Sunday|at Mitchell Park Library))/i, "from 2 to " + endTime) }
      : {},
    copyReplacements: [[/\s+on the second Sunday of every month,?(?=\s+at Mitchell Park Library\b)/i, ""]],
  },
  // Rinconada's 2027 listing reuses the city's April 2026 anniversaries.
  // The exhibits are community booths about environmental programs.
  // https://www.paloalto.gov/Events-Directory/City-Manager/Earth-and-Arbor-Day-Festival
  // https://canopy.org/about-us/history/
  {
    date: "2027-04-18",
    url: "https://paloalto.bibliocommons.com/events/6b11f96d6aa6bd003a325b7f",
    aliasUrls: ["https://paloalto.bibliocommons.com/v2/events/6b11f96d6aa6bd003a325b7f"],
    facts: { category: "community" },
    copyReplacements: [[
      /^Join us for a day of fun celebrating the 40th anniversary of Palo Alto earning its Tree City USA designation and the 30th anniversary of our partner in urban forestry, Canopy\.\s*/i,
      "",
    ]],
  },
  // The December 4 Knit-Alongs program lists Room 201A under Location and
  // Room 201B in its first-Friday instructions. Use the confirmed branch.
  // https://sccl.bibliocommons.com/v2/events/69309193caa2e62f001e8bc8
  {
    date: "2026-12-04",
    matches: event => /^https:\/\/sccl\.bibliocommons\.com\/(?:v2\/)?events\/69309193caa2e62f001e8bc8\/?$/.test(event.url || ""),
    copyReplacements: [[
      /\bCommunity Room 201A[.\s]+On the first Friday of each month we will meet in Room 201B\.?/i,
      "Check with Cupertino Library for the meeting room.",
    ]],
  },
  // The Civic's linked Ticketmaster event and AXS corroborate 7 PM.
  // Ticketmaster's 8 PM timestamp is the end of the general sale.
  // https://www.axs.com/events/1699549/natalia-jimenez-tickets
  {
    date: "2027-02-14",
    matches: (event) => event.source === "San Jose Theaters" && event.venue === "San Jose Civic"
      && event.url === "https://www.sanjose.org/theaters/events/natalia-jimenez-la-jimenez"
      && ["8:00 PM", "7:00 PM"].includes(event.time),
    facts: (event) => ({
      // The adapter hashes the listed time into its ID. Keep the same ID
      // when the theater page itself starts listing the confirmed clock.
      id: "sanjosetheaters-d4ced2bfe1529bde",
      time: "7:00 PM",
      occurrenceEvidence: {
        ...event.occurrenceEvidence,
        time: "7:00 PM",
        timeSourceUrl: "https://www.ticketmaster.com/event/1C006566BE13D9B4",
      },
    }),
  },
  // Neighborhood Hands confirms November 28 and gives approximate program
  // milestones that supersede the conservancy's calendar and copied blurb.
  // https://www.neighborhoodhands.org/current-program.html
  {
    date: "2026-11-28",
    matches: (event) => event.source === "Guadalupe River Park Conservancy"
      && event.url === "https://grpg.org/calendar/events/"
      && event.title === "Neighborhood Hands Bi-monthly Cleanup"
      && event.venue === "Guadalupe Gardens" && event.time === "7:45 AM"
      && ["10:30 AM", "10:15 AM"].includes(event.endTime),
    facts: {
      endTime: "10:15 AM",
      description: "Meet at 7:45 a.m. in Guadalupe Gardens, just north of the Spring Street cul-de-sac off Coleman Avenue across from Target. Weather permitting, volunteers clean the park until about 9:10 a.m. Unhoused neighbors receive stipends. The community resource fair ends around 10:15 a.m.",
    },
  },
  // SCCLD's November 24 occurrence gives one discussion date, online signup,
  // and two pickup branches. The feed excerpt had read like a weekly series.
  {
    date: "2026-11-24",
    url: "https://sccl.bibliocommons.com/events/6adfe9fa9d27a00045538d73",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6adfe9fa9d27a00045538d73"],
    facts: {
      blurb: "Students in grades 6–8 discuss Stargirl at Los Altos Library.",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Register online, then pick up Stargirl at the Children's Reference Desk at Los Altos or Woodland Library and read it before the meeting.",
  },
  // Campbell lists a community meeting with a 10 AM start and no finish time.
  // https://www.campbellca.gov/1581/Aquatics
  // https://www.campbellca.gov/404/Roosevelt-Redwood-Room
  {
    date: "2026-12-05",
    url: "https://www.campbellca.gov/1581/Aquatics",
    title: /^Campbell Aquatics Center Public Workshop$/,
    venue: /^Roosevelt Redwood Room \(Q-?80\)$/,
    facts: (event) => ({
      address: "1 W. Campbell Ave., Campbell, CA 95008",
      category: "community",
      ...(event.endTime === "11:00 AM" ? { endTime: null } : {}),
    }),
  },
  // The organizer’s series and ticket pages agree on the official title and
  // December 5 at 7:30 PM. The roundup uses a shorter title and a promo URL.
  {
    date: "2026-12-05",
    url: "https://my.montalvoarts.org/3111/3155",
    aliasUrls: [
      "https://my.montalvoarts.org/3111/3155?promo=",
      "https://montalvoarts.org/experience/carriage-house-concerts/charo/",
    ],
    facts: (event) => ({
      title: "Charo: Have Yourself a Cuchi Little Christmas",
      url: "https://my.montalvoarts.org/3111/3155",
      time: event.time ?? "7:30 PM",
      cost: event.cost ?? "paid",
      address: MONTALVO_VISITOR_ADDRESS,
      description: "Charo's holiday show features flamenco guitar, comedy, and dancing.",
      blurb: "Charo brings flamenco guitar, comedy, and dance to Montalvo's Carriage House Theatre.",
    }),
  },
  // The dated ticket pages confirm paid admission. The organizer's concert
  // pages identify the theatre and distinguish artist bios from the program.
  ...[
    {
      date: "2026-12-03", title: "Top of the World - A Carpenters Tribute",
      url: "https://my.montalvoarts.org/3110/3154",
      programUrl: "https://montalvoarts.org/experience/carriage-house-concerts/top-of-the-world/",
      description: "Singer Debbie Taylor and her touring band perform the Carpenters' pop songs.",
      blurb: "Hear Debbie Taylor and her band play the Carpenters' hits at the Carriage House Theatre.",
    },
    {
      date: "2026-12-10", title: "Irish Christmas in America",
      url: "https://my.montalvoarts.org/3113/3157",
      programUrl: "https://montalvoarts.org/experience/carriage-house-concerts/irish-christmas-2/",
      description: "Fiddler Oisín Mac Diarmada produces this holiday show of traditional Irish music, dance, and storytelling.",
      blurb: "See Irish dancers and hear traditional music and holiday stories at the Carriage House Theatre.",
    },
    {
      date: "2027-01-21", title: "Five for Fighting with String Quartet",
      url: "https://my.montalvoarts.org/3114/3159",
      programUrl: "https://montalvoarts.org/experience/carriage-house-concerts/five-for-fighting/",
      startTime: "7:30 PM",
      description: "Singer-songwriter John Ondrasik performs as Five for Fighting with a string quartet at the Carriage House Theatre.",
      blurb: "Singer-songwriter John Ondrasik performs as Five for Fighting with a string quartet at the Carriage House Theatre.",
    },
    {
      date: "2027-01-28", title: "Legends: Keola Beamer & Henry Kapono with Moanalani Beamer",
      url: "https://my.montalvoarts.org/3116/3161",
      programUrl: "https://montalvoarts.org/experience/carriage-house-concerts/legends/",
      startTime: "7:30 PM",
      description: "Keola Beamer and Henry Kapono each play a set before performing together. Moanalani Beamer is also on the program.",
      blurb: "Hawaiian musicians Keola Beamer and Henry Kapono perform at the Carriage House Theatre.",
    },
    {
      date: "2027-01-29", title: "Kings Return",
      url: "https://my.montalvoarts.org/2693/2710",
      aliasUrls: ["https://my.montalvoarts.org/3209/2710", "https://my.montalvoarts.org/3209/2710?promo="],
      programUrl: "https://montalvoarts.org/experience/carriage-house-concerts/kings-return/",
      startTime: "7:30 PM",
      description: "The quartet's arrangements draw on jazz, gospel, R&B, and pop.",
      blurb: "Hear Kings Return sing a cappella at the Carriage House Theatre.",
    },
    {
      date: "2027-02-04", title: "Daniel Lanois",
      url: "https://my.montalvoarts.org/3119/3162",
      programUrl: "https://montalvoarts.org/experience/carriage-house-concerts/daniel-lanois/",
      startTime: "7:30 PM",
      description: "Hear songwriter and producer Daniel Lanois perform on Thursday evening at Montalvo's Carriage House Theatre in Saratoga.",
      blurb: "Hear songwriter and producer Daniel Lanois perform on Thursday evening at Montalvo's Carriage House Theatre in Saratoga.",
    },
  ].map(({ date, title, url, programUrl, aliasUrls = [], startTime, description, blurb }) => ({
    date, url,
    aliasUrls: [`${url}?promo=`, programUrl, `${programUrl}?promo=`, ...aliasUrls],
    facts: (event) => {
      const time = event.time ?? startTime;
      return {
        title, url, source: "Montalvo Arts Center", category: "music", cost: "paid", description, blurb,
        venue: "Carriage House Theatre", address: MONTALVO_VISITOR_ADDRESS,
        ...(startTime && !event.time ? { time: startTime } : {}),
        // The producer's newsletter can be the only feed row. Keep its
        // verified clock and link to the box office.
        ...(time === "7:30 PM" && !event.occurrenceEvidence ? {
          occurrenceEvidence: { kind: "first-party-occurrence-page", sourceUrl: url, date, time },
        } : {}),
      };
    },
  })),
  // The organizer's program page lists $200 for the benefit and performance.
  {
    date: "2026-12-12",
    matches: event => event.title === "Fezziwig's Yuletide: A Christmas Carol Benefit"
      && /^https:\/\/www\.svshakespeare\.org\/(?:tickets(?:\?promo=)?|carol)\/?$/.test(event.url || ""),
    facts: {
      url: "https://www.svshakespeare.org/carol",
      cost: "paid", costNote: "$200 including the performance",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Tickets cost $200 and include the benefit and performance.",
  },
  // The Mt. Pleasant occurrence advertises a drop-in and gives separate
  // signup instructions. Keep both facts visible until the library clarifies.
  // https://sjpl.bibliocommons.com/v2/events/6ae233d229c3d60033331a04
  {
    date: "2026-11-25",
    matches: event => event.id === "sjpl-6ae233d229c3d60033331a04"
      && /\bdrop[- ]in\b/i.test(event.description || "")
      && /\bto register, please call\b/i.test(event.description || ""),
    facts: {
      attendanceStatus: "needs-confirmation",
      blurb: "Help keep Mt. Pleasant Library clean and work off library fines at $20 per hour.",
    },
    appendAttendanceNote: "The library calls this a drop-in and also gives a phone number and email for registration. Call 408-808-3088 to confirm signup and plan to stay for the full hour.",
  },
  // The university lists this as a public volunteer shift, with food boxes
  // packed for distribution by Sacred Heart Community Service.
  {
    date: "2026-12-12",
    url: "https://events.scu.edu/alumni-association/event/533948-sacred-heart-community-services-annual-holiday",
    aliasUrls: ["https://events.scu.edu/event/533948-sacred-heart-community-services-annual-holiday"],
    facts: { category: "community" },
  },
  // The organizer lists these three daily windows, with sensory-friendly
  // early entry from 8 to 9 AM on Saturday. https://jurassicquest.com/events/XGBKF2
  ...[
    ["2027-01-22", "6:00 PM"],
    ["2027-01-23", "8:00 PM", "Saturday's 8–9 AM entry is sensory-friendly."],
    ["2027-01-24", "5:00 PM"],
  ].map(([date, endTime, note]) => ({
    date,
    matches: event => event.source === "Ticketmaster" && event.venue === "Santa Clara County Fairgrounds"
      && /^https:\/\/www\.universe\.com\/events\/jurassic-quest-san-jose-ca-santa-clara-county-fairgrounds-tickets-XGBKF2\/?(?:[?#]|$)/.test(event.url || ""),
    facts: {
      category: "family", kidFriendly: true, endTime,
      description: JURASSIC_QUEST_COPY,
      blurb: JURASSIC_QUEST_COPY,
    },
    appendAttendanceNote: note,
  })),
  // SCCLD's occurrence page gives the exact Los Altos branch and 4–5 PM time.
  {
    id: "inbound-108cf9552f6eff9c",
    date: "2026-11-20",
    url: "https://sccl.bibliocommons.com/events/6adc04e8035faf0033dea44e",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6adc04e8035faf0033dea44e"],
    facts: { url: "https://sccl.bibliocommons.com/events/6adc04e8035faf0033dea44e", endTime: "5:00 PM" },
  },
  // The local organizers list these as book sales.
  // https://lovethelibrary.org/2026-book-sale-dates-updated/ and https://fotsvl.org/
  ...[
    ["2026-11-20", "inbound-244c778f1efad894"],
    ["2026-11-21", "inbound-ab8664a4d74f83bc"],
    ["2026-11-22", "inbound-2e85e387f2e7727c"],
    ["2026-11-21", "inbound-f5f7e6c23507b047"],
    ["2026-11-22", "inbound-dbe8c81d745bff20"],
  ].map(([date, id]) => ({ date, id, facts: { category: "market" } })),
  // The library foundation lists the December 4 Northside patio sale from
  // 10 AM to noon. The library's branch page lists the street address.
  // https://lovethelibrary.org/buy-books/
  // https://www.sclibrary.org/about-us/locations-and-hours/northside-branch-library/about-northside-branch-library
  {
    date: "2026-12-04",
    id: "inbound-479e4929e2ab4a6d",
    url: "https://www.sclibrary.org/Home/Components/Calendar/Event/114450/67?curm=12&cury=2026",
    facts: {
      venue: "Northside Library, Patio",
      address: "695 Moreland Way, Santa Clara, CA 95054",
      time: "10:00 AM",
      endTime: "12:00 PM",
      category: "market",
      url: "https://lovethelibrary.org/buy-books/",
    },
  },
  // Sunnyvale's December library bulletin confirms the three dates and room.
  // The city's branch directory gives the street address.
  // https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/43243c7
  // https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/42ffcdb
  ...[
    ["2026-12-05", "inbound-4af32b7e61ff706b"],
    ["2026-12-12", "inbound-8112c05abc0c2ee0"],
    ["2026-12-19", "inbound-a27c44d97a5b2515"],
  ].map(([date, id]) => ({
    date, id,
    facts: event => ({
      url: "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/43243c7",
      venue: "Lakewood Branch Library, Program Room",
      address: "760 Lakechime Drive, Sunnyvale, CA 94089",
      cost: event.cost ?? "free",
      registration: event.registration ?? REGISTRATION_NONE,
    }),
  })),
  // The November 29 library bulletin confirms the occurrence, rooms and free
  // admission. Use it for the newsletter copies missing an occurrence link.
  ...[
    ["2026-12-02", "Silent Book Club", "6:30 PM", "Sunnyvale Public Library (Main)", "Sunnyvale Main Library, Program Room", true],
    ["2026-12-04", "Yarn Lab", "10:00 AM", "Sunnyvale Public Library (Main)", "Sunnyvale Main Library, Program Room", true],
    ["2026-12-05", "Level Up Literacy Holiday Celebration Social", "2:00 PM", "Sunnyvale Public Library (Main)", "Sunnyvale Main Library", false],
    ["2026-12-05", "YEGE Guzheng Ensemble Mini Concert", "4:00 PM", "Lakewood Branch Library", "Lakewood Branch Library, Program Room", true],
  ].map(([date, title, time, originalVenue, venue, dropIn]) => ({
    date,
    matches: event => event.source === "City Newsletter" && event.city === "sunnyvale"
      && !event.virtual && event.time === time && [originalVenue, venue].includes(event.venue)
      && event.title?.toLowerCase() === title.toLowerCase()
      && (!event.url || event.url === SUNNYVALE_NOVEMBER_29_BULLETIN
        || (title === "Level Up Literacy Holiday Celebration Social"
          && event.url === "https://www.library.sunnyvale.ca.gov/services/other-services/adult-literacy")),
    facts: event => ({
      title,
      url: SUNNYVALE_NOVEMBER_29_BULLETIN,
      venue,
      address: originalVenue === "Lakewood Branch Library"
        ? "760 Lakechime Drive, Sunnyvale, CA 94089" : "665 W. Olive Ave., Sunnyvale, CA 94086",
      cost: event.cost ?? "free",
      ...(dropIn && event.registration == null ? { registration: REGISTRATION_NONE } : {}),
    }),
    copyReplacements: title.startsWith("YEGE") ? [[/\byege\b/gi, "YEGE"]] : [],
  })),
  // These dated LibCal pages give the location and sign-up instructions.
  // https://www.library.sunnyvale.ca.gov/about-us/locations-hours
  {
    // The library confirms free admission and uses the signup form for reminders.
    date: "2026-12-22",
    url: "https://sunnyvale.libcal.com/event/17776604",
    facts: {
      venue: "Sunnyvale Main Library, Program Room",
      address: "665 W. Olive Ave., Sunnyvale, CA 94086",
      category: "music",
      cost: "free",
      audienceAge: "adult",
      sourceAudiences: ["Adults 18+"],
      registration: REGISTRATION_NONE,
      registrationClosesBy: null,
    },
    copyReplacements: [[/\s*\bRegistration is (?:not )?required\./gi, ""]],
    appendAttendanceNote: "For adults 18 and older. Signup is optional and sends an email reminder.",
  },
  {
    // The workshop's event description says signup only sends an email reminder.
    date: "2026-12-08",
    url: "https://sunnyvale.libcal.com/event/17838945",
    facts: {
      venue: "Sunnyvale Main Library, Program Room",
      address: "665 W. Olive Ave., Sunnyvale, CA 94086",
      cost: "free",
      audienceAge: "adult",
      sourceAudiences: ["Adults 18+"],
      registration: REGISTRATION_NONE,
      registrationClosesBy: null,
    },
    copyReplacements: [[/\s*\bRegistration is required\./gi, ""]],
    appendAttendanceNote: "Drop-ins are welcome. Optional signup sends an email reminder.",
  },
  {
    // The library's bulletin says the LibCal form only sends email reminders.
    // https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/434ddd6
    date: "2026-12-09",
    url: "https://sunnyvale.libcal.com/event/17762988",
    facts: {
      venue: "Sunnyvale Main Library, Program Room",
      address: "665 W. Olive Ave., Sunnyvale, CA 94086",
      cost: "free",
      audienceAge: "adult",
      sourceAudiences: ["Adults"],
      registration: REGISTRATION_NONE,
      registrationClosesBy: null,
    },
    copyReplacements: [
      [/\s*\bRegistration is (?:not )?required\./gi, ""],
      [/The library['’]s booking page asks attendees to register in advance\.\s*/gi, ""],
    ],
    appendAttendanceNote: "Signup is optional and sends an email reminder.",
  },
  {
    date: "2026-12-03",
    url: "https://sunnyvale.libcal.com/event/16525085",
    facts: {
      venue: "Sunnyvale Main Library, Program Room",
      address: "665 W. Olive Ave., Sunnyvale, CA 94086",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Reserve a spot in advance. The library takes walk-ins when space is available.",
  },
  {
    // The booking page listed no open seats and offered a waitlist on Nov 29.
    date: "2026-12-03",
    url: "https://sunnyvale.libcal.com/event/17982107",
    facts: {
      venue: "Lakewood Branch Library, Program Room",
      address: "760 Lakechime Drive, Sunnyvale, CA 94089",
      registration: REGISTRATION_FULL,
      cost: "free",
      audienceAge: "all",
      sourceAudiences: ["Teens", "Adults"],
      description: "Tiffany Tzeng leads a beginner embroidery workshop for teens and adults. Space is limited, and registration is required.",
      blurb: "Learn beginner embroidery with Tiffany Tzeng at Lakewood Branch Library. The free workshop welcomes teens and adults.",
      attendanceNote: "The library's booking page showed a waitlist and no open seats on November 29. Check there for current availability. The booking form asks for a child's grade. Contact Lakewood Branch if the form does not offer a grade that applies to you.",
    },
  },
  {
    // The event description says booking is optional. The booking panel and
    // the November 25 City of Sunnyvale library bulletin say it is required.
    date: "2026-12-07",
    url: "https://sunnyvale.libcal.com/event/17861320",
    facts: {
      venue: "Sunnyvale Main Library, Program Room",
      address: "665 W. Olive Ave., Sunnyvale, CA 94086",
      cost: "free",
      attendanceStatus: "needs-confirmation",
      description: "Students in grades 6–12 can learn to spot AI-generated content and check online claims in a workshop led by the student-run Civify Project.",
      blurb: "Practice spotting AI-generated content and checking online claims at a free workshop for grades 6–12.",
    },
    appendAttendanceNote: "The event description calls sign-up optional. The booking panel and library bulletin say registration is required. Check with the library before walking in.",
  },
  // The library confirms the tutorial decks and cards. Its promotional copy
  // gives no basis for ranking this game against other trading card games.
  // https://sjpl.bibliocommons.com/v2/events/6affa6610ad4ed003a04847f
  {
    date: "2026-12-02",
    id: "sjpl-6affa6610ad4ed003a04847f",
    copyReplacements: [[/\bPractice playing the most popular trading card game, Pokémon TCG\./i,
      "Practice playing the Pokémon Trading Card Game."]],
  },
  // The Friends' sale calendar and library bulletin both list this sale.
  {
    date: "2026-12-12",
    id: "inbound-a01f390ec45c1abb",
    facts: {
      url: "https://fotsvl.org/book-sales/",
      venue: "Sunnyvale Main Library, Program Room",
      address: "665 W. Olive Ave., Sunnyvale, CA 94086",
      category: "market",
    },
  },
  // The library calendar gives the program window and requires a separate
  // signup for each child's reading slot.
  // https://sunnyvale.libcal.com/event/17103779
  {
    date: "2026-12-15",
    url: "https://sunnyvale.libcal.com/event/17103779",
    facts: (event) => ({
      time: event.time || "3:30 PM",
      endTime: event.endTime || "4:30 PM",
      registration: REGISTRATION_REQUIRED,
      kidFriendly: true,
    }),
    appendAttendanceNote: "Register for one time slot through the library's event page.",
  },
  // The dated LibCal listing gives the Teen Space and asks teens to sign up
  // only for a reminder in its description, but labels booking required in
  // its signup panel. The November 25 bulletin also calls signup optional.
  // https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/43243c7
  {
    date: "2026-12-10",
    url: "https://sunnyvale.libcal.com/event/16531841",
    facts: (event) => ({
      venue: "Sunnyvale Main Library, Teen Space",
      address: "665 W. Olive Ave., Sunnyvale, CA 94086",
      attendanceNote: event.attendanceNote?.replace(
        /The library['’]s bulletin and event description say signup is optional for an email reminder\. The booking panel says registration is required\. Check with the library before walking in\./,
        SUNNYVALE_TEEN_VOLUNTEER_NOTE,
      ),
      sourceAudiences: ["Teens age 13 and up"],
      audienceAge: "kids",
      attendanceStatus: "needs-confirmation",
      ...(event.registration === REGISTRATION_REQUIRED
        ? { registration: null, registrationClosesBy: null } : {}),
      description: "Teens age 13 and older can make toys for shelter dogs and cats. To earn volunteer hours, apply first if you aren't already a registered library volunteer.",
      blurb: "Make toys for shelter dogs and cats at this library session for teens age 13 and older.",
    }),
    appendAttendanceNote: SUNNYVALE_TEEN_VOLUNTEER_NOTE,
  },
  // The organizer and its registration page give the same race-day timeline.
  // Normalize both newsletter copies before dedup so pickup does not become a second race.
  {
    date: "2026-11-26",
    matches: event => event.title === "Applied Materials Silicon Valley Turkey Trot"
      && (event.url === TURKEY_TROT_RACE_INFO
        || event.url === "https://runsignup.com/Race/CA/SanJose/SiliconValleyTurkeyTrot"
        || (!event.url && /W\. Santa Clara Street at N\. 1st Street/i.test(event.address || event.venue || ""))),
    facts: {
      url: TURKEY_TROT_RACE_INFO,
      venue: "Downtown San Jose",
      address: "W. Santa Clara Street at N. First Street, San Jose",
      time: "8:30 AM", endTime: null,
      cost: "paid", registration: REGISTRATION_REQUIRED,
      description: "The Thanksgiving Day 5K run/walk and 10K run start together in downtown San José.",
      blurb: "Run or walk the 5K or run the 10K in downtown San José. Both races start at 8:30 AM.",
    },
    appendAttendanceNote: "Bib and shirt pickup and gear check open at 7:00 AM.",
  },
  // The November 20 county newsletter confirms these occurrences. The meal
  // hosts supply the venue names and admission terms.
  ...[
    ["48th Annual Free Thanksgiving Lunch with Knights of Columbus Council 5796", "milpitas", /Pavalkis Hall.*279 S\. Main/i, {
      url: "https://www.sjbparish.org/",
      cost: "free",
    }],
    ["Thanksgiving Day Feast with Loaves & Fishes Family Kitchen", "san-jose", /St\. Frances Cabrini Parish.*15333 Woodard/i, {
      url: "https://www.eventbrite.com/e/thanksgiving-day-feast-tickets-2004400906067",
      cost: "free", registration: REGISTRATION_NONE,
    }],
    ["Thanksgiving Feast Gathering with Our Lady of Refuge", "san-jose", /2165 Lucretia Ave/i, {
      url: "https://www.eventbrite.com/e/thanksgiving-feast-gathering-tickets-2004205079344",
      venue: "Our Lady of Refuge", registration: REGISTRATION_FULL,
      // The organizer's Eventbrite page displayed "Sold out" on November 23.
      attendanceNote: "Tickets were sold out on November 23. Check the ticket page for updates.",
      copyReplacements: [[
        /\bSeating is limited to registered guests and available on a first-come, first-served basis\.\s*/i, "",
      ]],
      description: "Our Lady of Refuge hosts a Thanksgiving meal for neighbors looking for somewhere to celebrate.",
      blurb: "A community Thanksgiving meal at Our Lady of Refuge in San Jose.",
    }],
  ].map(([title, city, address, { attendanceNote, copyReplacements, ...facts }]) => ({
    date: "2026-11-26",
    matches: event => event.source === "City Newsletter" && event.title === title && event.city === city
      && (address.test(event.address || "") || event.url === facts.url)
      && (!event.url || event.url === facts.url),
    facts: event => ({
      ...facts,
      ...(event.registration && facts.registration === REGISTRATION_NONE
        ? { registration: event.registration } : {}),
    }),
    appendAttendanceNote: attendanceNote,
    copyReplacements,
  })),
  // The supervisor's November 20 notice gives the Government Center address
  // and the 11 AM–2 PM window. The county's public map confirms the name.
  // https://files.santaclaracounty.gov/migrated/Main%20County%20ParkingMap.pdf
  {
    date: "2026-12-10",
    matches: event => event.source === "City Newsletter" && event.city === "san-jose"
      && event.title === "Human Rights Day Flag Raising Ceremony" && /^70 W\.? Hedding Street\b/i.test(event.address || ""),
    facts: { venue: "Santa Clara County Government Center" },
  },
  // Stanford's ticket page gives the Maples Pavilion entrance and admission.
  // Stanford's December 11 newsletter and the public promotions page disagree
  // on the garment. Both confirm the early-arrival giveaway and toy drive.
  // https://gostanford.com/promotions/womens-basketball-promotions
  {
    date: "2026-12-17",
    url: "https://tickets.gostanford.com/events/womens-basketball-vs-arizona-state-jmu0c4",
    facts: {
      address: "655 Campus Drive, Stanford, CA 94305",
      cost: "paid", registration: REGISTRATION_REQUIRED,
    },
    copyReplacements: [
      ["The first fans through the doors get a free holiday sweater while supplies last.", "Early arrivals can pick up a holiday gift while supplies last."],
      ["Early arrivals get free sweaters while supplies last.", "Early arrivals can pick up a holiday gift while supplies last."],
      ["a toy drive and free sweaters for the first fans in.", "a toy drive and a holiday giveaway while supplies last."],
    ],
  },
  // https://heritagetheatre.showare.com/eventperformances.asp?evt=74
  {
    date: "2026-12-06",
    url: "https://www.heritagetheatre.org/events/december-dreamscape-a-video-game-and-film-concert",
    facts: heritageAdmission,
  },
  // The box office recommends 18+ but does not impose an age minimum.
  // https://heritagetheatre.showare.com/eventperformances.asp?evt=75
  {
    date: "2027-01-30",
    url: "https://www.heritagetheatre.org/events/martin-media-presents-rob-schneider",
    aliasUrls: ["https://www.heritagetheatre.org/events/rob-schneider-presented-by-martin-media"],
    facts: heritageAdmission,
    appendAttendanceNote: "The box office recommends this show for ages 18 and up.",
  },
  // Both performances link to the same ticket page, including the language advisory.
  // https://heritagetheatre.showare.com/eventperformances.asp?evt=63
  ...[
    ["2027-02-06", "whose-live-anyway-presented-by-martin-media"],
    ["2027-02-11", "whose-live-anyway-presented-by-martin-media-2"],
  ].map(([date, path]) => ({
    date,
    url: `https://www.heritagetheatre.org/events/${path}`,
    facts: heritageAdmission,
    appendAttendanceNote: "All ages are welcome. The box office advises that the show includes PG-13 language.",
  })),
  // https://heritagetheatre.showare.com/eventperformances.asp?evt=68
  {
    date: "2027-03-20",
    url: "https://www.heritagetheatre.org/events/the-grand-lavari-show",
    facts: heritageAdmission,
  },
  // The soloists play the concertos, not the other works on the program.
  // https://peninsulasymphony.org/season-78
  {
    date: "2027-01-09",
    url: "https://www.heritagetheatre.org/events/peninsula-symphony-orchestra-transformations",
    facts: heritageAdmission,
    copyReplacements: [[
      "Hear the Peninsula Symphony Orchestra play music from Kiki's Delivery Service, with soloist Julia Schilz, the 2025 International Klein Competition winner.",
      "Julia Schilz plays Bruch's Violin Concerto No. 1 with Peninsula Symphony. The program also includes music from Kiki's Delivery Service.",
    ]],
  },
  {
    date: "2027-03-13",
    url: "https://www.heritagetheatre.org/events/peninsula-symphony-orchestra-the-planets",
    facts: heritageAdmission,
    copyReplacements: [[
      "Hear Peninsula Symphony Orchestra perform Holst's The Planets with Seattle Symphony cellist Nathan Chan as featured guest.",
      "Nathan Chan plays Elgar's Cello Concerto with Peninsula Symphony. The orchestra also performs Holst's The Planets.",
    ]],
  },
  // The flyer on the university's event page gives the 5–7 PM window.
  {
    date: "2026-12-07",
    url: "https://events.scu.edu/arts-and-sciences/event/525021-archaeology-student-showcase",
    aliasUrls: ["https://events.scu.edu/event/525021-archaeology-student-showcase"],
    facts: (event) => event.time === "5:00 PM" && !event.endTime ? { endTime: "7:00 PM" } : {},
  },
  // The university calendar and the box office agree on tip-off. Their
  // listed end times differ (3 PM and 2:30 PM), and the box office lists $12.
  // https://scubroncos.scu.edu/events/santa-clara-womens-basketball-vs-uc-santa-cruz-7rw5vy
  {
    date: "2026-12-06",
    url: "https://events.scu.edu/bronco-athletics/event/525252-santa-clara-university-womens-basketball-vs-uc",
    aliasUrls: ["https://events.scu.edu/event/525252-santa-clara-university-womens-basketball-vs-uc"],
    facts: (event) => {
      const facts = {};
      if (event.time === "1:00 PM" && event.endTime === "3:00 PM") facts.endTime = null;
      if (!event.cost && !event.costNote) {
        facts.cost = "low";
        facts.attendanceNote = [event.attendanceNote, "The box office lists a $12 ticket."].filter(Boolean).join(" ");
      }
      return facts;
    },
  },
  // The university's RSS body links the Zoom signup form as the way to attend.
  // https://events.scu.edu/live/rss/events (event 534895)
  {
    date: "2027-01-07",
    url: "https://events.scu.edu/library/event/534895-find-it-scu-libraries",
    aliasUrls: ["https://events.scu.edu/event/534895-find-it-scu-libraries"],
    facts: {
      url: "https://scu.zoom.us/meeting/register/ddBSK6I_Rr-RtMclOYYVOQ",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Register on Zoom to receive the meeting link.",
  },
  // The library offers Room 203 and Zoom for January 14, and Zoom only
  // for January 18. The dated pages link to separate Zoom registrations.
  {
    date: "2027-01-14",
    url: "https://events.scu.edu/library/event/534896-organizing-your-research-an-introduction-to-zotero",
    aliasUrls: ["https://events.scu.edu/event/534896-organizing-your-research-an-introduction-to-zotero"],
    facts: event => ({
      onlineUrl: event.onlineUrl || "https://scu.zoom.us/meeting/register/7lbMpJgxRDKNyalO2paM9A",
    }),
    appendAttendanceNote: "Attend in Room 203 or on Zoom. The library's event page has both signup options.",
  },
  {
    date: "2027-01-18",
    url: "https://events.scu.edu/library/event/534898-organizing-your-research-an-introduction-to-zotero",
    aliasUrls: ["https://events.scu.edu/event/534898-organizing-your-research-an-introduction-to-zotero"],
    facts: {
      url: "https://scu.zoom.us/meeting/register/m6WmMpo8T2qSW2cUaJO1YA",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Register on Zoom to receive the meeting link.",
  },
  // These event pages provide an RSVP form without specifying walk-in terms.
  ...[
    ["2027-01-08", "arts-and-sciences", "510201-the-sinatra-series-creating-momentum-through-dance-le"],
    ["2027-01-13", "arts-and-sciences", "511252-the-sinatra-series-meet-the-artists"],
    ["2027-01-14", "ignatian-center", "535108-2027-carmody-lecture-the-beginnings-of-things"],
  ].map(([date, calendar, slug]) => ({
    date,
    url: `https://events.scu.edu/${calendar}/event/${slug}`,
    aliasUrls: [`https://events.scu.edu/event/${slug}`],
    appendAttendanceNote: "The university's event page has an RSVP form.",
  })),
  // The Markey Center confirms free admission for the January 9 workshop.
  // https://www.scu.edu/cas/graduate-program-in-pastoral-ministries/markey-center-for-leadership-and-ministry/upcoming-events/
  {
    date: "2027-01-09",
    url: "https://events.scu.edu/markey-center/event/534834-listen-with-the-ear-of-the-heart-catholic-social",
    aliasUrls: ["https://events.scu.edu/event/534834-listen-with-the-ear-of-the-heart-catholic-social"],
    facts: event => ({
      ...(!event.cost && !event.costNote ? { cost: "free" } : {}),
      ...(!event.address && event.venue === "St. Clare Parish Hall" ? { address: "941 Lexington St., Santa Clara, CA 95050" } : {}),
    }),
    appendAttendanceNote: "Sign up through the Markey Center's event page.",
  },
  // The university's invitations specify who can attend and link to signup.
  {
    date: "2027-01-16",
    url: "https://events.scu.edu/alumni-association/event/534394-sikh-alumni-family-banquet",
    aliasUrls: ["https://events.scu.edu/event/534394-sikh-alumni-family-banquet"],
    appendAttendanceNote: "The Alumni Association welcomes all Broncos. Use the event page to RSVP.",
  },
  {
    date: "2027-01-18",
    url: "https://events.scu.edu/ignatian-center/event/534392-our-city-forest-mlk-day-of-service",
    aliasUrls: ["https://events.scu.edu/event/534392-our-city-forest-mlk-day-of-service"],
    appendAttendanceNote: "Open to Santa Clara University students, staff, faculty, and friends. Use the GivePulse link on the event page to sign up.",
  },
  // SCU's dated calendar has a typo in the name of the annual reenactment.
  // https://news.scu.edu/faith-and-fiesta-2/
  {
    date: "2026-12-06",
    url: "https://events.scu.edu/diversity/event/339910-la-virgen-del-tepayac-our-lady-of-guadalupe",
    aliasUrls: ["https://events.scu.edu/event/339910-la-virgen-del-tepayac-our-lady-of-guadalupe"],
    facts: { title: "La Virgen del Tepeyac (Our Lady of Guadalupe)" },
  },
  // The library's screening copy repeats an outdated 100% score.
  // https://www.rottentomatoes.com/m/paddington_2
  {
    date: "2026-12-06",
    url: "https://sccl.bibliocommons.com/events/6aff4d3604009d003389b6e4",
    facts: {},
    copyReplacements: [[/\s*\(And is one of the few sequels to rate 100% on Rotten Tomatoes!\)/i, ""]],
  },
  // TicketWeb lists paid general admission. Its advance price does not
  // establish the door price or remaining availability.
  {
    date: "2026-12-12",
    url: "https://www.ticketweb.com/event/suicide-silence-emmure-angelmaker-synestia-the-ritz-tickets/14244804",
    facts: event => event.cost == null || event.cost === "free" ? { cost: "paid" } : {},
  },
  // Casino Youth is a supporting band on this all-ages bill.
  {
    date: "2026-12-06",
    matches: event => /^https:\/\/www\.ticketweb\.com\/event\/slow-joy-awannabe(?:-casino-youth)?-the-ritz-tickets\/14391974\/?(?:[?#].*)?$/.test(event.url || ""),
    facts: { kidFriendly: false },
  },
  // The city's advisory supplies the street address. Cityline's event page
  // names Block 6 Parking and specifies what families can donate for a ride.
  // https://www.citylinesunnyvale.com/event/45188-ride-for-toys
  {
    date: "2026-11-21",
    matches: event => event.source === "City Newsletter" && event.city === "sunnyvale"
      && /^Rides? for Toys$/i.test(event.title || "")
      && /^230 S\.? Murphy Ave(?:nue)?\b/i.test(event.address || ""),
    facts: {
      url: "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/4336b79",
      venue: "Block 6 Parking",
      address: "230 S. Murphy Ave., Sunnyvale, CA",
      kidFriendly: true,
      attendanceNote: "Bring a new, unwrapped toy or a gift card for a fire engine ride.",
    },
  },
  // The athletics schedule confirms which campus venue hosts this fixture.
  // https://sjsuspartans.com/2026-football-media-central
  // https://sjsuspartans.com/facilities/cefcu-stadium
  {
    date: "2026-11-27",
    url: "https://events.sjsu.edu/event/football-san-jose-state-vs-ndsu",
    facts: { venue: "CEFCU Stadium", address: "1218 South 7th Street, San Jose, CA 95112", cost: "paid" },
  },
  // Hammer lists this run as ticketed music and names the performers.
  // https://hammertheatre.com/
  // https://plugin.vbotickets.com/googleeventschema/198571
  ...["2026-11-27", "2026-11-28"].map(date => ({
    date,
    url: "https://events.sjsu.edu/event/hammer-presents-merry-achi-christmas-2026",
    facts: { category: "music", cost: "paid", ...MERRY_ACHI_COPY },
  })),
  // Fever, the promoter, supplies the age and advance ticket conditions.
  // https://feverup.com/m/415717 and https://feverup.com/m/137201
  ...["candlelight-queen-vs-abba-1902", "candlelight-the-best-of-hans-zimmer"].map(slug => ({
    date: "2026-11-29",
    url: `https://events.sjsu.edu/event/${slug}`,
    facts: { category: "music", cost: "paid", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Buy tickets in advance through Fever. Ages 8 and up. An adult must accompany anyone under 16.",
  })),
  // Stanford's event details describe a free workshop with an advance reading.
  {
    date: "2026-11-19",
    url: "https://events.stanford.edu/event/the-devil-in-africa-racialized-diabolism-in-the-age-of-encounter-alexis-wells-oghoghomeh",
    facts: {
      venue: "Stanford Humanities Center Boardroom", cost: "free",
      blurb: "Discuss Alexis Wells-Oghoghomeh's paper on racialized diabolism at the Stanford Humanities Center.",
    },
    appendAttendanceNote: "RSVP to receive the paper before the workshop.",
  },
  // The campus calendar uses a shared description. SCU Presents supplies
  // separate tickets for the two concerts.
  ...[
    ["2026-12-04", "478083", "82x73c"],
    ["2026-12-05", "478516", "23qkn0"],
  ].map(([date, calendarId, ticketId]) => {
    const url = `https://scupresents.scu.edu/event/27th-annual-festival-of-lights-${ticketId}`;
    return {
      date,
      url,
      aliasUrls: [`https://events.scu.edu/arts-and-sciences/event/${calendarId}-27th-annual-festival-of-lights`],
      facts: {
        url, category: "music", cost: "paid",
        blurb: "Hear Santa Clara University's Chamber Singers and Concert Choir perform at Mission Santa Clara.",
      },
      appendAttendanceNote: "Tickets are sold separately for each performance.",
    };
  }),
  // Santa Clara University's meetup is free with registration.
  // https://www.scu.edu/cioccacenter/bronco-ventures/bronco-venture-accelerator/bva-cafe/
  {
    date: "2026-11-19",
    url: "https://events.scu.edu/ciocca-center/event/517570-bva-cafe",
    aliasUrls: ["https://events.scu.edu/live/events/517570-bva-cafe"],
    facts: { cost: "free", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Register through Santa Clara University before attending.",
  },
  // SCU's /live/rss/events feed confirms December 17, 6:30–8:30 PM in
  // Lucas Hall. Link to the organizer's program page with the signup form.
  {
    date: "2026-12-17",
    url: "https://events.scu.edu/ciocca-center/event/517571-bva-cafe",
    aliasUrls: ["https://events.scu.edu/live/events/517571-bva-cafe", BVA_CAFE_PROGRAM_URL],
    facts: { url: BVA_CAFE_PROGRAM_URL, cost: "free", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Register through Santa Clara University before attending.",
  },
  // The Markey Center verifies the hours, room, price and public invitation.
  // https://www.scu.edu/cas/graduate-program-in-pastoral-ministries/markey-center-for-leadership-and-ministry/upcoming-events/
  {
    date: "2026-12-05",
    url: "https://events.scu.edu/markey-center/event/517207-getting-to-the-root-the-church-and-the",
    aliasUrls: ["https://events.scu.edu/live/events/517207-getting-to-the-root-the-church-and-the"],
    facts: {
      venue: "St. Clare Parish Hall", address: "941 Lexington St., Santa Clara, CA 95050",
      category: "education", cost: "free",
      description: "Join Christopher Tirres for a workshop on how Catholic social teaching addresses poverty and why those ideas matter today.",
      blurb: "Discuss Catholic social teaching on poverty with Christopher Tirres at St. Clare Parish Hall.",
    },
    appendAttendanceNote: "The organizer asks attendees to register in advance.",
  },
  // The Cupertino storytime is for children ages 0–5. The district's
  // "Kids: Family Events" tag refers to children and their caregivers.
  {
    date: "2026-12-09",
    matches: event => event.source === "Santa Clara County Library"
      && /^https:\/\/sccl\.bibliocommons\.com\/(?:v2\/)?events\/6afe848404009d003389998f\/?$/.test(event.url || "")
      && /\bfor children ages 0\s*[-–]\s*5\b/i.test(event.description || ""),
    facts: { audienceAge: "kids" },
  },
  // Stanford's dated event pages confirm free admission and distinct signup terms.
  {
    date: "2026-11-19",
    url: "https://events.stanford.edu/event/bones-borders-and-black-mirrors-can-justice-outlive-colonialism",
    facts: { cost: "free", attendanceNote: "Stanford provides an advance registration link." },
  },
  {
    date: "2026-11-19",
    url: "https://events.stanford.edu/event/studio-lecture-series-holly-herndon-mat-dryhurst",
    facts: { cost: "free", attendanceNote: "Advance registration is recommended. Registered guests get priority seating." },
  },
  {
    date: "2026-11-19",
    url: "https://events.stanford.edu/event/two-views-of-the-chinese-coast",
    // https://appointments.library.stanford.edu/event/17680622
    facts: event => ({
      cost: "free",
      registration: [REGISTRATION_FULL, REGISTRATION_CLOSED].includes(event.registration)
        ? event.registration : REGISTRATION_REQUIRED,
      attendanceNote: "Register for in-person seating. The livestream is available without registration.",
    }),
  },
  {
    date: "2026-11-19",
    url: "https://events.stanford.edu/event/the-transition-minerals-rush-in-drc-congo-and-indonesia-what-can-we-do",
    facts: { title: "The Transition Minerals Rush in DRC (Congo) and Indonesia: What Can We Do?" },
  },
  {
    date: "2026-11-19",
    url: "https://events.stanford.edu/event/ilac-de-las-fosas-comunes-al-espacio-publico-la-memoria-de-la-guerra-civil-y-el-franquismo-en-catalunya-y-espana",
    facts: { title: "ILAC: De las fosas comunes al espacio público: la memoria de la Guerra Civil y el Franquismo en Catalunya y España" },
  },
  {
    date: "2026-11-19",
    url: "https://www.heritagetheatre.org/events/world-ballet-company-swan-lake",
    // https://campbellca.gov/AgendaCenter/ViewFile/Agenda/_11042026-3295
    facts: { cost: "paid" },
  },
  // SCU Presents lists three ticketed shows on one booking page. The two
  // December 4 performances have separate source IDs and start times.
  // https://scupresents.org/university-theatre-and-dance
  // https://scupresents.scu.edu/section/choreographers-gallery-gni8
  ...[
    ["2026-12-03", "8:00 PM", "507179", "p0w9qm"],
    ["2026-12-04", "7:00 PM", "507180", "2e0c31"],
    ["2026-12-04", "9:00 PM", "507181", "kq9bav"],
  ].map(([date, time, calendarId, ticketId]) => {
    const slug = `${calendarId}-choreographers-gallery-2026`;
    const url = "https://scupresents.scu.edu/section/choreographers-gallery-gni8";
    const sourceUrls = [
      url,
      `https://scupresents.scu.edu/event/choreographers-gallery-${ticketId}`,
      `https://events.scu.edu/arts-and-sciences/event/${slug}`,
      `https://events.scu.edu/live/events/${slug}`,
    ];
    return {
      date,
      matches: event => event.time === time && sourceUrls.includes(event.url),
      facts: {
        url, cost: "paid",
        costNote: "Adults $14–$16. Faculty, staff, ages 62+ and ages 18 and under $10–$12. Free for SCU students.",
        occurrenceEvidence: { kind: "first-party-occurrence-page", sourceUrl: url, sourceOccurrenceId: ticketId, date, time },
        blurb: "See Choreographers' Gallery 2026 at the Louis B. Mayer Theatre, directed by Pauline Locsin with faculty advisor David Popalisky.",
      },
    };
  }),
  {
    date: "2026-12-03",
    matches: event => /^https:\/\/paloalto\.bibliocommons\.com\/(?:v2\/)?events\/6afe2cbf0ad4ed003a042e8d\/?$/.test(event.url || ""),
    facts: { title: "Winter Biking Class (VTA)" },
  },
  // The December 15 bulletin calls the same market the finale and gives two
  // closing times. Keep the city calendar's name and location across feeds.
  // https://www.mountainview.gov/Home/Components/Calendar/Event/3903/1029
  // https://econdev.mountainview.gov/downtown/makers-market-2026
  ...["2026-11-20", "2026-12-18"].map(date => ({
    date,
    matches: event => (/^Mountain View Makers Market(?: \(December\))?$/i.test(event.title || "")
        || (date === "2026-12-18" && event.title === "Makers Market Finale"))
      && event.url === "https://econdev.mountainview.gov/downtown/makers-market-2026",
    facts: {
      title: "Mountain View Makers Market",
      venue: "Castro Street",
      address: "300 block of Castro Street, Mountain View, CA",
      category: "market",
    },
    copyReplacements: [[/The newsletter gives conflicting end times .*?so the end time is left unspecified\./i,
      "The city bulletin lists both 6 PM and 8 PM as closing times. Check with the city before going late."]],
  })),
  // The church's public November 18 bulletin distinguishes the fair from the
  // volunteer form. Its calendar publishes the 7 PM finish for the fair.
  // https://www.pclg.org/this-week/2026-11-18.pdf
  {
    date: "2026-11-29",
    matches: event => /^Advent Craft Faire (?:and|&) Supper$/i.test(event.title || "")
      && /^Presbyterian Church of Los Gatos\b/i.test(event.venue || "")
      && (event.url === PCLG_NOVEMBER_18_BULLETIN
        || /^https:\/\/www\.signupgenius\.com\/go\/10C0E49AEA92CA5F58-67534688-advent(?:[?#].*)?$/i.test(event.url || "")),
    facts: event => ({
      url: PCLG_NOVEMBER_18_BULLETIN,
      ...(event.source === "City Newsletter" && event.endTime == null ? { endTime: "7:00 PM" } : {}),
    }),
    copyReplacements: [[/\s*The sign-up link is for volunteers helping prepare and serve dinner\.\s*$/i, ""]],
  },
  {
    date: "2026-11-28",
    matches: event => (!event.url || event.url === PCLG_NOVEMBER_18_BULLETIN)
      && /^PCLG Elf Squad Holiday Decorating$/i.test(event.title || "")
      && /^Presbyterian Church of Los Gatos\b/i.test(event.venue || ""),
    // The bulletin invites all ages to help with indoor and outdoor tasks.
    facts: { url: PCLG_NOVEMBER_18_BULLETIN, category: "community", kidFriendly: true, audienceAge: "all" },
  },
  // The November 25 church bulletin lists the sanctuary and the three
  // service times. Supply the source page for the unlinked newsletter rows.
  {
    date: "2026-12-09",
    matches: event => event.source === "City Newsletter" && event.city === "los-gatos"
      && event.title === "Blue Christmas Service"
      && (event.venue === "Sanctuary" || event.venue === "Presbyterian Church of Los Gatos")
      && (!event.url || event.url === PCLG_NOVEMBER_25_BULLETIN),
    facts: {
      url: PCLG_NOVEMBER_25_BULLETIN, venue: "Presbyterian Church of Los Gatos",
      address: "16575 Shannon Rd, Los Gatos, CA 95032", category: "community",
      blurb: "Gather in the church sanctuary for a service of remembrance with music, prayers and candles.",
    },
  },
  {
    date: "2026-12-24",
    matches: event => event.source === "City Newsletter" && event.city === "los-gatos"
      && /^Christmas Eve Service \((?:4|10):00 p\.m\.\)$/.test(event.title || "")
      && event.venue === "Presbyterian Church of Los Gatos" && !event.url,
    facts: { url: PCLG_NOVEMBER_25_BULLETIN },
  },
  // A co-sponsor publishes the host, finish time, free admission and livestream RSVP.
  // The denomination's church directory confirms the street spelling.
  {
    date: "2026-11-19",
    matches: event => /^Los Gatos Interfaith Thanksgiving Service$/i.test(event.title || "")
      && /^Los Gatos United Methodist Church\b/i.test(event.venue || ""),
    facts: event => ({
      venue: "Los Gatos United Methodist Church",
      address: "111 Church St, Los Gatos, CA 95030",
      cost: event.cost ?? "free",
      ...(event.source === "City Newsletter" && event.endTime == null ? { endTime: "8:00 PM" } : {}),
      url: event.url || "https://www.shirhadash.org/event/off-site-los-gatos-interfaith-thanksgiving-service.html",
    }),
    appendAttendanceNote: "RSVP with Congregation Shir Hadash to receive the livestream link.",
  },
  // The town's program runs from 5 to 7 PM, with the tree lighting at 6 PM.
  {
    date: "2026-12-04",
    url: "https://www.losgatosca.gov/2510/Los-Gatos-in-Lights---Winter-Celebration",
    facts: { category: "community", kidFriendly: true },
    appendAttendanceNote: "The tree lighting is at 6 PM.",
  },
  // The city lists a holiday train ride, crafts, and a visit from Santa.
  // https://www.mountainview.gov/Home/Components/Calendar/Event/3490/
  {
    date: "2026-12-07",
    matches: event => /^Community Tree Lighting Celebration$/i.test(event.title || "")
      && /^https:\/\/www\.mountainview\.gov\/our-city\/departments\/community-services\/special-events\/community-tree-lighting-celebration\/?$/.test(event.url || ""),
    facts: event => ({ category: "community", cost: event.cost ?? "free", kidFriendly: true }),
  },
  // Stanford's full webinar description establishes free admission even
  // though the Localist price field is empty.
  {
    date: "2026-11-19",
    matches: event => event.virtual === true && !event.cost
      && event.url === "https://events.stanford.edu/event/medicare-basics",
    facts: { cost: "free", venue: "Stanford Healthy Living" },
  },
  // This calendar entry is gallery visiting hours for the exhibition. The
  // organizer's full listing names the rooms and says admission is free.
  {
    date: "2026-11-19",
    url: "https://events.stanford.edu/event/never-gonna-give-you-up",
    facts: event => ({
      venue: "McMurtry Building, Miller Discussion Room and Vitrine Gallery",
      cost: event.cost ?? "free",
      blurb: "See the TNT Traysikel mobile sculpture exhibition in the Miller Discussion Room and Vitrine Gallery.",
    }),
  },
  // The exact event pages show booking terms alongside the program copy.
  // Preserve explicit full or closed status and avoid promising walk-ins
  // where the library has marked a session full or requires signup.
  {
    date: "2026-11-21",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a7a247486ec588db26fbf06\/?$/.test(event.url || "")
      && [REGISTRATION_REQUIRED, REGISTRATION_FULL, REGISTRATION_CLOSED].includes(event.registration),
    facts: {
      blurb: "Braid or sew used clothing into dog toys to donate to local shelters.",
    },
    copyReplacements: [[/\bvolunteer drop[ -]in event\b/gi, "volunteer event"]],
    appendAttendanceNote: "Volunteers under 15 must participate with a parent or guardian.",
  },
  {
    date: "2026-11-21",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6946ebdd2c65973d00139ebb\/?$/.test(event.url || "")
      && [REGISTRATION_FULL, REGISTRATION_CLOSED].includes(event.registration),
    facts: {
      blurb: "Practice English in free beginner lessons at Rose Garden Library.",
    },
    copyReplacements: [
      [/\s*No registration required\./gi, ""],
      [/\s*No es necesario registrarse\./gi, ""],
    ],
    appendAttendanceNote: "The class description says registration is optional. Online signup is unavailable. Confirm availability with Rose Garden Library before attending.",
  },
  {
    date: "2026-11-21",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6920f111c313c23700e355aa\/?$/.test(event.url || "")
      && event.registration === REGISTRATION_REQUIRED
      && /\bappointments are highly encouraged\b[^.!?]*\bdrop-ins can be taken\b[^.!?]*\bif times are available\b/i.test(event.description || ""),
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null },
  },
  // https://sjpl.bibliocommons.com/v2/events/69c18789ad384e40edb644cf
  {
    date: "2026-12-03",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/69c18789ad384e40edb644cf\/?$/.test(event.url || "")
      && (!event.registration || event.registration === REGISTRATION_NONE)
      && /\bdrop-ins are accepted\.\s+appointments are recommended\b/i.test(event.description || "")
      && /\bpriority will be given to patrons with appointments\b/i.test(event.description || ""),
    appendAttendanceNote: "Drop-ins are welcome. The library recommends an appointment and gives priority to people who book one.",
  },
  // The library's booking panel is informational and its description gives
  // the drop-in and capacity terms readers need before heading to the branch.
  {
    date: "2026-12-04",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a6cdf02cca66c2f00a7571a\/?$/.test(event.url || "")
      && (!event.registration || event.registration === REGISTRATION_NONE)
      && /\bdrop-ins are accepted\b/i.test(event.description || "")
      && /\bpriority will be given to patrons with appointments\b/i.test(event.description || ""),
    appendAttendanceNote: "Drop-ins are welcome. The library gives priority to people who make an appointment. Call 408-808-3060 to book.",
  },
  {
    date: "2026-12-03",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6ad13dc829c3d600333034e3\/?$/.test(event.url || "")
      && (!event.registration || event.registration === REGISTRATION_NONE)
      && /\bfree,? with limited capacity\.\s+no registration required\b/i.test(event.description || ""),
    appendAttendanceNote: "Space is limited. No registration required.",
  },
  // The library's listing describes a sale by teen vendors during the show.
  {
    date: "2026-11-21",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6ab6f84dda318a10e636d249\/?$/.test(event.url || ""),
    facts: { category: "market" },
    copyReplacements: [[/\bAR Trepreneurs?\b/gi, match => /s$/i.test(match) ? "ARTrepreneurs" : "ARTrepreneur"]],
  },
  // These published occurrences explicitly allow walk-ins while their signup
  // panels still accept reservations. Retain any later full or closed notice.
  ...[
    ["2026-11-21", "6a3f10c0f56bd86e00b95e6d", "Registration is requested. Walk-ins are welcome."],
    ["2026-11-21", "6ad91a2e29c3d60033318752", "Registration is recommended. Drop-ins are welcome."],
    ["2026-11-19", "6a83721e4cb69d003e216ef4", "Registration is encouraged. Walk-ins are welcome."],
    // The current Bascom descriptions explicitly make signup optional.
    // https://sjpl.bibliocommons.com/v2/events/6a83713669166f088b92df7d
    ["2026-12-01", "6a83713669166f088b92df7d", "Registration is recommended. Walk-ins are welcome."],
    // https://sjpl.bibliocommons.com/v2/events/6a83721e4cb69d003e216ef5
    ["2026-12-03", "6a83721e4cb69d003e216ef5", "Registration is encouraged. Walk-ins are welcome."],
  ].map(([date, id, attendanceNote]) => ({
    date,
    matches: event => event.registration === REGISTRATION_REQUIRED
      && ["events", "v2/events"].some(path => event.url?.replace(/\/$/, "") === `https://sjpl.bibliocommons.com/${path}/${id}`)
      && /\bregistration\s+(?:is\s+)?(?:encouraged|recommended|requested)(?:\s*,?\s*but\s+not\s+required|\.\s+drop-ins are also welcome)\b/i.test(event.description || "")
      && !/\b(?:registration (?:is )?(?:now )?(?:closed|full|required)|no drop-ins|must (?:reserve|register|book))\b/i.test(event.description || ""),
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null },
    appendAttendanceNote: attendanceNote,
  })),
  {
    // Willow Glen reserves seats online and explicitly welcomes walk-ins
    // if space is available. Preserve later full or closed notices.
    date: "2026-11-28",
    matches: event => event.registration === REGISTRATION_REQUIRED
      && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/68fc0358c313c23700ded895\/?$/.test(event.url || "")
      && /\bregistration (?:is )?recommended\.\s+walk-ins (?:are )?welcome if space is available\b/i.test(event.description || "")
      && !/\b(?:registration (?:is )?(?:now )?(?:closed|full|required)|no walk-ins)\b/i.test(event.description || ""),
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null },
    appendAttendanceNote: "Online reservations are recommended. Walk-ins are welcome if space is available.",
  },
  // The library describes this form as an optional email reminder and
  // welcomes walk-ins up to capacity. Keep any later full or closed state.
  // https://sjpl.bibliocommons.com/v2/events/6a7faa735d8bc300315a6fe6
  {
    date: "2026-11-30",
    matches: event => event.registration === REGISTRATION_REQUIRED
      && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a7faa735d8bc300315a6fe6\/?$/.test(event.url || "")
      && /\bwalk-ins (?:are )?welcome until (?:program participant capacity (?:is )?reached|the session is full)\b/i.test(event.description || "")
      && !/\b(?:registration (?:is )?required|must (?:register|reserve|book))\b/i.test(`${event.description || ""} ${event.attendanceNote || ""}`.replace(/\bno registration required\b/gi, "")),
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null },
    appendAttendanceNote: "Online signup is optional and sends an email reminder.",
  },
  // These dated SJPL pages give conflicting signup instructions. The program
  // copy calls registration optional, while the signup panel labels it required.
  ...[
    ["2026-11-22", "6a3f10cc4407827f8aa7ada2", "Alum Rock Library"],
    ["2026-11-22", "6a88a8afb2047800299484a3", "Alum Rock Library"],
    ["2026-11-22", "6ac6a0e7fee2d21deb21c21a", "Bascom Library"],
    ["2026-12-10", "6a83721e4cb69d003e216ef6", "Bascom Library"],
    ["2026-12-12", "6a3f10c0f56bd86e00b95e70", "Alum Rock Library"],
    ["2026-12-13", "6ac6a10829c3d600332e5407", "Bascom Library"],
    ["2026-12-13", "6a3f10cc4407827f8aa7ada5", "Alum Rock Library"],
    ["2026-12-13", "6a88a8afb2047800299484a6", "Alum Rock Library"],
    ["2026-12-15", "6a83703f69166f088b92df1d", "Bascom Library"],
    ["2026-12-15", "6a83713669166f088b92df7f", "Bascom Library"],
    ["2026-12-15", "6abc1962035faf0033d92bd8", "Educational Park Library"],
    ["2026-12-17", "6a83721e4cb69d003e216ef7", "Bascom Library"],
  ].map(([date, id, venue]) => ({
    date,
    matches: event => event.registration === REGISTRATION_REQUIRED
      && ["events", "v2/events"].some(path => event.url?.replace(/\/$/, "") === `https://sjpl.bibliocommons.com/${path}/${id}`)
      && /\bregistration (?:is )?(?:requested|recommended|encouraged),? but not required\b/i.test(event.description || ""),
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null, attendanceStatus: "needs-confirmation" },
    copyReplacements: [[/\s*\bRegistration (?:is )?(?:requested|recommended|encouraged),? but not required\./gi, ""]],
    appendAttendanceNote: `The signup panel says registration is required. The event description says it is optional. Confirm registration with ${venue}.`,
  })),
  // Educational Park's signup panel and event description disagree on whether
  // walk-ins can attend these Teens Reach meetings.
  ...[
    ["2026-12-02", "6a6265aae9de6536001dc48f"],
    ["2027-01-06", "6a6265aae9de6536001dc490"],
  ].map(([date, id]) => ({
    date,
    matches: event => event.registration === REGISTRATION_REQUIRED
      && ["events", "v2/events"].some(path => event.url?.replace(/\/$/, "") === `https://sjpl.bibliocommons.com/${path}/${id}`)
      && /\bregistration (?:is )?not necessary\b/i.test(event.description || "")
      && /\bwalk-ins okay\b/i.test(event.description || ""),
    facts: { registration: null, registrationClosesBy: null, attendanceStatus: "needs-confirmation" },
    copyReplacements: [[
      /\bRegistration (?:is )?not necessary[,;]?\s+it is used as a headcount for room preparation\.\s*(All teens (?:are )?welcome to (?:the activities|participate)\.)\s*Walk-ins okay\./gi,
      "$1",
    ]],
    appendAttendanceNote: "The signup panel requires registration. The event description says that signup is for a headcount and that walk-ins are welcome. Confirm with Educational Park Library before going.",
  })),
  // King Library reserves the slot until 6:15 PM, but these descriptions
  // specify that the program finishes by 6:10 PM.
  ...[
    ["2026-12-02", "69fbb1fd43b41b3d0064a3f4"],
    ["2026-12-16", "69fbb1fd43b41b3d0064a3f6"],
    ["2027-01-06", "6b172245bc2a230033558391"],
  ].map(([date, id]) => ({
    date,
    matches: event => ["events", "v2/events"].some(path => event.url?.replace(/\/$/, "") === `https://sjpl.bibliocommons.com/${path}/${id}`)
      && event.time === "5:30 PM" && event.endTime === "6:15 PM"
      && /\bprogram finishes by 6:10\s*pm\b/i.test(event.description || ""),
    facts: { endTime: "6:10 PM" },
  })),
  // The dated Alviso listing says the volunteer reads in Mandarin or English.
  // https://sjpl.bibliocommons.com/v2/events/6ab40cd2da318a10e6363672
  {
    date: "2026-11-24",
    matches: (event) => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6ab40cd2da318a10e6363672\/?$/.test(event.url || "")
      && /\bNing,?\s+(?:will read|reads) stories in Mandarin or English\b/i.test(event.description || ""),
    facts: { blurb: "Listen to volunteer Ning read stories in Mandarin or English to children and families." },
  },
  // The college lists separate Tully and Educational Park sections. The
  // Tully event repeats the other branch's enrollment directions, and the
  // college describes Guided Self-Placement as a way to choose a class.
  // https://www.evc.edu/sites/default/files/2026-03/Fall-2026-Class-Schedule.pdf
  // https://www.evc.edu/academics/esl/index.html
  {
    date: "2026-11-24",
    url: "https://sjpl.bibliocommons.com/events/6a46be4a48c98c3600a3fbb3",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6a46be4a48c98c3600a3fbb3"],
    facts: {},
    copyReplacements: [
      [
        /\bTo enroll(?:, you must:|,) complete and pass the Self-Guided Computer Assessment\. This is not a test[—–-]it's simply an assessment to help us place you in the most appropriate ESL class based on your current English level\./i,
        "Complete Guided Self-Placement before enrolling so the college can help you choose the right ESL level.",
      ],
      [/\bWe will assist you with the application and registration processes in person at the Educational Park Branch Library\.\s*/i, ""],
    ],
  },
  // Use SJPL's dated session hours. The college's March schedule gives a
  // different term end and finish time. SJPL marks these occurrences full but
  // still shows enrollment directions from before the term started.
  // https://www.evc.edu/sites/default/files/2026-03/Fall-2026-Class-Schedule.pdf (section 130594)
  ...[
    ["2026-11-24", "6a07b602c6a1dc3d00d40851"],
    ["2026-11-25", "6a07b602c6a1dc3d00d40852"],
  ].map(([date, id]) => ({
    date,
    matches: event => event.registration === REGISTRATION_FULL
      && new RegExp(`^https://sjpl\\.bibliocommons\\.com/(?:v2/)?events/${id}/?$`).test(event.url || ""),
    facts: event => event.attendanceNote === "Space is limited." ? { attendanceNote: undefined } : {},
    copyReplacements: [
      [
        /\bCourse Information: Starts: August 25, 2026; Ends: December 10, 2026; Meeting Days: Tuesday, Wednesday, and Thursday; Time: 10:30 AM\s*[–-]\s*12:30 PM; Instructor: (?=Michelle N\. Henninger\.)/i,
        "The instructor is ",
      ],
      [
        /\bThe course runs from August 25, 2026, through December 10, 2026\. Classes meet Tuesday, Wednesday, and Thursday from 10:30 AM to 12:30 PM\. (?=The instructor is Michelle N\. Henninger\.)/,
        "",
      ],
      [
        /\s+Before the classes start, you must complete a Guided Self-Placement \(GSP\)\. This is not a test[—–-]it['’]s simply an assessment to help us place you in the most appropriate ESL class based on your current English level\./i,
        "",
      ],
      [
        /\s+Complete the Guided Self-Placement assessment before classes start\. It helps the college place you in a class for your English level\./,
        "",
      ],
      [
        /\s+(?:We will assist you with the application and registration process in person at the Edenvale Branch Library\.|Get help applying and registering in person at Edenvale Branch Library\.)(?: Space is limited\.)?/i,
        "",
      ],
    ],
  })),
  {
    date: "2026-11-24",
    matches: event => event.registration === REGISTRATION_FULL
      && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/69f1138fdefec6489cc0d968\/?$/.test(event.url || ""),
    facts: event => ({
      description: "Free noncredit listening and speaking class for high-beginning English learners, with practice in pronunciation, basic grammar, and everyday vocabulary. Curso gratuito de comprensión auditiva y conversación para estudiantes de inglés de nivel básico alto. Incluye práctica de pronunciación, gramática básica y vocabulario cotidiano.",
      blurb: "Practice pronunciation, basic grammar, and everyday vocabulary in a beginning English class at Educational Park Library.",
      ...(event.attendanceNote === "Space is limited." ? { attendanceNote: undefined } : {}),
    }),
  },
  // The library lists a backstage volunteer session after the production.
  {
    date: "2026-11-24",
    url: "https://sjpl.bibliocommons.com/events/6adcf7d70b801373af90ebb5",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6adcf7d70b801373af90ebb5"],
    facts: { category: "community" },
  },
  // The published Mahjong Club description repeats instructions under two
  // labels and ends with "No registration needed." Keep the shared activity.
  {
    date: "2026-11-24",
    url: "https://sjpl.bibliocommons.com/events/699ca8673cc3e0c9ecbb1797",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/699ca8673cc3e0c9ecbb1797"],
    facts: {
      registration: REGISTRATION_NONE,
      description: "Adults and seniors can learn or brush up on mahjong by playing. The session covers tiles, sets, the order of play, and how to win. No registration is required.",
      blurb: "Practice mahjong with other adults at Tully Library.",
    },
  },
  // These dated library descriptions promote unsupported health benefits.
  // Keep the game instructions and each branch's own registration terms.
  ...[
    ["2026-12-01", "699ca8673cc3e0c9ecbb1798"],
    ["2026-12-03", "6a3dafd3c52cdc3600eceb78"],
    ["2026-12-15", "699ca8673cc3e0c9ecbb179a"],
  ].map(([date, id]) => ({
    date,
    url: `https://sjpl.bibliocommons.com/events/${id}`,
    aliasUrls: [`https://sjpl.bibliocommons.com/v2/events/${id}`],
    copyReplacements: [MAHJONG_HEALTH_COPY],
  })),
  {
    date: "2026-11-25",
    url: "https://sjpl.bibliocommons.com/events/6acfde9596ec3a003ada9598",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6acfde9596ec3a003ada9598"],
    facts: { category: "family", registration: REGISTRATION_NONE },
  },
  // The organizer confirms the four dated sale sessions. Only the Thursday
  // preview requires membership. Sunday's sale charges $5 per bag.
  // https://friendsofthemilpitaslibrary.org/booksales.php
  // https://friendsofthemilpitaslibrary.org/membership.php
  ...[
    ["2026-12-03", "6aece6bc30b4d5b2f42beee1"],
    ["2026-12-04", "6aece6bc30b4d5b2f42beee2"],
    ["2026-12-05", "6aece6bc30b4d5b2f42beee3"],
    ["2026-12-06", "6aece6bc30b4d5b2f42beee4"],
  ].map(([date, id]) => {
    const preview = date === "2026-12-03";
    const bargainDay = date === "2026-12-06";
    return {
      date,
      url: `https://sccl.bibliocommons.com/events/${id}`,
      aliasUrls: [`https://sccl.bibliocommons.com/v2/events/${id}`],
      facts: {
        category: "market",
        ...(preview && { cost: "low", costNote: "$5 individual or $10 family membership for nonmembers" }),
        ...(bargainDay && {
          description: "The Friends of the Milpitas Library winter sale is open to the public from 10 AM to 4 PM on Bargain Day. Fill a paper grocery bag with books and media for $5.",
          blurb: "Fill a paper grocery bag with books and media for $5 on the last day of the Milpitas Library winter book sale.",
        }),
      },
      ...(preview && {
        appendAttendanceNote: "Members-only preview. Nonmembers can join at the door for $5 individually or $10 per family. Enter at the rear (east side) of the library.",
      }),
    };
  }),
  // The library's title says level 1 and its description says level 0.
  // Use neutral Spanish copy while both claims persist on this occurrence.
  // https://sjpl.bibliocommons.com/v2/events/6a8e2033b204780029958a7e
  {
    date: "2026-11-21",
    matches: (event) => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a8e2033b204780029958a7e\/?$/.test(event.url || "")
      && singleCourseLevel(event.rawTitle || event.title) === 1
      && singleCourseLevel(event.description) === 0,
    facts: {
      title: "Clases de inglés para hispanohablantes",
      description: "La clase es gratuita y está dirigida a adultos cuyo primer idioma es el español. Se proporciona el material didáctico y el cupo es limitado. Para más información, escribe a marcela.guevara@sjlibrary.org.",
      blurb: "Practica vocabulario y gramática en inglés con la voluntaria Christin.",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Para participar, debes realizar una evaluación con el especialista del programa de alfabetización y completar el formulario de inscripción.",
  },
  // The public city bulletin gives the room and address. The library's
  // book-group schedule also gives the age requirement and admission terms.
  // https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/432e237
  // https://sunnyvale.bibliocommons.com/v2/list/display/1629367999/2884811877
  {
    date: "2026-11-20",
    title: /^Senior Center Book Group: Sipsworth$/i,
    venue: /^Sunnyvale Senior Center\b/i,
    facts: {
      venue: "Sunnyvale Senior Center",
      address: "555 E Remington Dr, Sunnyvale, CA",
      url: "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/432e237",
      cost: "free", registration: REGISTRATION_NONE, audienceAge: "adult",
      description: "Discuss Simon Van Booy's novel Sipsworth in the Laurel Room at the Sunnyvale Senior Center.",
      blurb: "Discuss Simon Van Booy's novel Sipsworth at the Sunnyvale Senior Center.",
      attendanceNote: "Ages 50 and older. No registration or membership required.",
    },
  },
  // Stanford's calendar gives the bike lot, the purchase price, and the
  // limited window for people arriving without an appointment.
  {
    date: "2026-11-19",
    url: "https://events.stanford.edu/event/stanford-public-safety-bike-sale",
    facts: {
      venue: "Stanford Public Safety bike lot",
      address: "343 Bonair Siding Rd, Stanford, CA 94305",
      description: "Stanford Public Safety is selling unclaimed bicycles for $40 each at the bike lot behind its building.",
      blurb: "Shop unclaimed bicycles for $40 each at Stanford's Public Safety bike lot.",
    },
    appendAttendanceNote: "Appointments are available. Walk-ins are welcome from 9:30 to 10:00 AM.",
  },
  // The city notice gives City Hall as the open-house venue and identifies
  // its second-floor conference room.
  {
    date: "2026-12-02",
    matches: (event) => event.source === "City Newsletter"
      && event.title === "Corso Affordable Housing Public Art Open House"
      && event.url === "https://www.mountainviewlot12.org/",
    facts: {
      venue: "Mountain View City Hall",
      address: "500 Castro St, Mountain View, CA 94041",
    },
    appendAttendanceNote: "The Plaza Conference Room is on the second floor.",
  },
  // The museum gives the full exhibit dates and places it in the Freidenrich Family Gallery.
  // https://museum.stanford.edu/exhibitions/california-current-art-and-histories-bay-area
  {
    dateFrom: "2026-10-29",
    dateThrough: "2028-10-23",
    url: "https://events.stanford.edu/event/california-current-art-and-histories-from-the-bay-area-6587",
    facts: event => ({
      venue: "Cantor Arts Center",
      address: event.address || "328 Lomita Drive, Stanford, CA 94305",
      cost: event.cost ?? "free",
      ...(event.ongoing && !event.time && !event.virtual
        ? { startDate: "2026-10-29", endDate: "2028-10-23" } : {}),
    }),
  },
  // The Anderson's own exhibition page confirms free museum admission.
  // https://anderson.stanford.edu/exhibitions/patty-chang-surfacing/
  {
    dateFrom: "2026-09-17",
    dateThrough: "2027-02-08",
    url: "https://events.stanford.edu/event/patty-chang-surfacing",
    facts: event => ({ cost: event.cost ?? "free" }),
  },
  // The store's RSVP page gives the event hours and free admission.
  // The publisher gives the book title: https://www.kensingtonbooks.com/shop/the-curse-of-feathers-deluxe-stenciled-edges/
  {
    date: "2026-11-24",
    matches: (event) => event.source === "Books Inc"
      && /^Kimberly Bea with The Curse of (?:the )?Feathers$/i.test(event.title || "")
      && event.venue === "Books Inc. Mountain View" && event.time === "7:00 PM",
    facts: {
      title: "Kimberly Bea with The Curse of Feathers",
      endTime: "8:00 PM",
      cost: "free",
      url: "https://www.eventbrite.com/e/kimberly-bea-with-the-curse-of-the-feathers-tickets-1999730803665",
      description: "Kimberly Bea presents The Curse of Feathers, her fantasy retelling of the Brothers Grimm tale The Wild Swans.",
      blurb: "Meet author Kimberly Bea at Books Inc. Mountain View as she presents The Curse of Feathers.",
    },
    appendAttendanceNote: "RSVP for free through the organizer's event page.",
  },
  // Books Inc.'s ticket page confirms paid entry and the midnight book handout.
  {
    date: "2027-01-11",
    matches: event => event.source === "Books Inc"
      && event.title === "Midnight Release Party: A Court of Forgotten Melody"
      && event.venue === "Books Inc. Palo Alto" && event.time === "10:00 PM"
      && (event.url === "https://www.booksinc.com/pages/events" || event.url === BOOKS_INC_MIDNIGHT_RELEASE_TICKETS),
    facts: {
      url: BOOKS_INC_MIDNIGHT_RELEASE_TICKETS,
      cost: "paid",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Buy a ticket through Eventbrite or in the store. Admission includes a copy of the book, handed out at midnight.",
  },
  // The store calendar confirms the date and venue. The store's own RSVP
  // page adds the finish time and names the conversation partner.
  {
    date: "2027-02-02",
    matches: (event) => event.source === "Books Inc"
      && /^Mike Chen: The Haunting of Santo Domingo Street$/i.test(event.title || "")
      && event.venue === "Books Inc. Palo Alto",
    facts: {
      endTime: "8:00 PM",
      url: "https://www.eventbrite.com/e/mike-chen-and-yangsze-choo-at-books-inc-palo-alto-tickets-2003221495418",
      description: "A reading and an audience Q&A follow the conversation.",
      blurb: "Mike Chen talks with Yangsze Choo at the launch of \"The Haunting of Santo Domingo Street,\" his novel set in San José.",
    },
  },
  // Attendance is open to teens even when they cannot log volunteer hours.
  // https://sjpl.bibliocommons.com/v2/events/6a3d7bfbed35742f00fe48d0
  {
    date: "2026-11-21",
    matches: event => event.venue === "Calabazas Library"
      && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a3d7bfbed35742f00fe48d0\/?$/.test(event.url || "")
      && /\benrolled as a volunteer to log your hours\b/i.test(event.description || ""),
    facts: { blurb: "Meet other teen volunteers and work on projects. Only enrolled library volunteers can log hours." },
  },
  // The calendar names the Grove and describes an interactive project showcase.
  // https://events.stanford.edu/event/me218a-smart-product-design-fundamentals-project-presentations-327
  {
    date: "2026-11-18",
    matches: event => event.source === "Stanford Events" && !event.virtual
      && event.url === "https://events.stanford.edu/event/me218a-smart-product-design-fundamentals-project-presentations-327"
      && /^Building 550, Peterson Laboratory(?:, Grove)?$/.test(event.venue || ""),
    facts: {
      venue: "Building 550, Peterson Laboratory, Grove",
      blurb: "See graduate mechanical engineering teams demonstrate their ME218a projects in an interactive mechatronics showcase.",
    },
  },
  // The November 18 Eventbrite listing gives separate ticket tiers and requires ID.
  {
    date: "2026-11-18",
    matches: event => event.source === "City Newsletter" && event.venue === "Three Sisters Whiskey Bar"
      && /^https:\/\/www\.eventbrite\.com\/e\/downtown-throwdown-san-pedro-squares-best-bartending-competition-tickets-2003843757621\/?(?:\?.*)?$/.test(event.url || ""),
    facts: event => ({
      audienceAge: "adult",
      kidFriendly: false,
      blurb: "Watch bartenders from six San Pedro Square bars compete at Three Sisters Whiskey Bar.",
      ...(event.cost == null && !event.costNote ? { cost: "low", costNote: "From $15 ($30 VIP)" } : {}),
    }),
    appendAttendanceNote: "Ages 21+ with valid ID. VIP admission includes samples from every competitor.",
    copyReplacements: [[/\s+Tickets are available\.$/i, ""]],
  },
  // SAP Center publishes the tour name as a subtitle. The matching ticket
  // listing carries the full title and music category.
  {
    date: "2026-12-19",
    url: "https://www.sapcenter.com/events/detail/wang-leehom",
    aliasUrls: ["https://www.ticketmaster.com/wang-leehom-the-best-place-ii-san-jose-california-12-19-2026/event/1C006504E5E2DDE5"],
    facts: { title: "Wang Leehom: The Best Place II World Tour", category: "music" },
  },
  // Keep the retired permalink accurate too. Leavey's description explicitly
  // says Zoom, despite its offline JSON-LD label and venue-less RSS record.
  {
    date: "2026-12-01",
    url: "https://events.scu.edu/leavey-school-of-business/event/533869-enhance-your-professional-development-with",
    facts: {
      virtual: true, address: "", photoRef: null, endTime: "1:00 PM",
      blurb: "Santa Clara University scheduled this LinkedIn Learning webinar on Zoom.",
    },
  },
  // The City Lights performance page supplies the November 19 end time and address.
  {
    date: "2026-11-19",
    matches: event => event.source === "City Newsletter" && event.title === "The 1940s Radio Hour"
      && event.time === "7:30 PM" && event.url === "https://cltc.org/event/radio-hour/",
    facts: event => ({
      ...(event.endTime == null ? { endTime: "9:30 PM" } : {}),
      ...(!event.address || event.address === "City Lights Theater Company"
        ? { address: "529 S 2nd St, San Jose, CA 95112" } : {}),
    }),
  },
  // The athletics announcement confirms free admission and the venue for
  // these two home games. The campus calendar rows have neither field.
  // https://sjsuspartans.com/news/2026/11/17/spartans-host-cbu-long-beach-state-for-community-days
  ...[
    ["2026-11-18", "womens-basketball-san-jose-state-vs-california-baptist"],
    ["2026-11-21", "womens-basketball-san-jose-state-vs-long-beach-state"],
  ].map(([date, slug]) => ({
    date,
    matches: event => event.source === "SJSU Events" && event.city === "san-jose" && !event.virtual
      && event.time === "11:00 AM" && event.url === `https://events.sjsu.edu/event/${slug}`
      && !event.venue && !event.address && !event.cost && !event.costNote,
    facts: {
      venue: "Provident Credit Union Event Center",
      address: "290 S. 7th St., San Jose, CA 95112",
      cost: "free",
    },
  })),
  // Athletics confirms the venue and ticket sales online and at the box office.
  // https://sjsuspartans.com/boxscore/9080
  // https://sjsuspartans.com/facilities/provident-credit-union-event-center
  // https://sjsuspartans.com/news/2026/11/27/spartans-travel-to-moraga-for-saturday-game
  {
    date: "2026-12-02",
    matches: event => event.source === "SJSU Events" && event.city === "san-jose" && !event.virtual
      && event.time === "7:00 PM"
      && event.url === "https://events.sjsu.edu/event/womens-basketball-san-jose-state-vs-pepperdine",
    facts: event => {
      const facts = {};
      if (!event.venue && !event.address) {
        facts.venue = "Provident Credit Union Event Center";
        facts.address = "290 S. 7th St., San Jose, CA 95112";
      }
      if (!event.cost && !event.costNote) facts.cost = "paid";
      if (facts.cost && !event.attendanceNote && !event.registration) {
        facts.attendanceNote = "Buy tickets online through SJSU Athletics or at the arena box office on game day.";
      }
      return facts;
    },
  },
  // Athletics identifies the arena and links ticket sales for the noon game.
  // https://sjsuspartans.com/sports/womens-basketball/schedule/season/2026-27
  // https://sjsuspartans.com/facilities/provident-credit-union-event-center
  {
    date: "2026-12-12",
    matches: event => event.source === "SJSU Events" && event.city === "san-jose"
      && !event.virtual && event.time === "12:00 PM"
      && event.url === "https://events.sjsu.edu/event/womens-basketball-san-jose-state-vs-southern-utah",
    facts: event => ({
      ...(!event.address && (!event.venue || event.venue === "San Jose State University") ? {
        venue: "Provident Credit Union Event Center",
        address: "290 S. 7th St., San Jose, CA 95112",
      } : {}),
      ...(!event.cost && !event.costNote ? { cost: "paid" } : {}),
    }),
  },
  // SJSU Athletics lists these home games at the Event Center and links
  // tickets. The campus calendar supplies the start times but omits the arena.
  // https://sjsuspartans.com/sports/mens-basketball/schedule/season/2026-27
  // https://sjsuspartans.com/sports/womens-basketball/schedule/season/2026-27
  // https://sjsuspartans.com/facilities/provident-credit-union-event-center
  // https://sjsuspartans.evenue.net/events/SGWB
  ...[
    ["2026-12-22", "mens-basketball-san-jose-state-vs-uc-san-diego"],
    ["2026-12-29", "mens-basketball-san-jose-state-vs-lincoln-1859"],
    ["2026-12-30", "womens-basketball-san-jose-state-vs-grand-canyon-1369"],
    ["2027-01-02", "mens-basketball-san-jose-state-vs-hawaii"],
    ["2027-01-06", "womens-basketball-san-jose-state-vs-unlv-3067"],
    ["2027-01-09", "mens-basketball-san-jose-state-vs-unlv-6248"],
    ["2027-01-13", "mens-basketball-san-jose-state-vs-grand-canyon-7050"],
    ["2027-01-16", "womens-basketball-san-jose-state-vs-air-force-7809"],
    ["2027-01-20", "womens-basketball-san-jose-state-vs-new-mexico-713"],
    // https://sjsuspartans.com/boxscore/8951
    ["2027-01-23", "mens-basketball-san-jose-state-vs-nevada-7249"],
    // https://sjsuspartans.com/boxscore/9093
    ["2027-01-27", "womens-basketball-san-jose-state-vs-wyoming-5420"],
    // https://sjsuspartans.com/boxscore/8953
    ["2027-02-02", "mens-basketball-san-jose-state-vs-new-mexico-2108"],
    ["2027-02-06", "womens-basketball-san-jose-state-vs-nevada-9619"],
    ["2027-02-09", "mens-basketball-san-jose-state-vs-uc-davis"],
    // https://sjsuspartans.com/boxscore/8956
    ["2027-02-13", "mens-basketball-san-jose-state-vs-air-force-3234"],
  ].map(([date, slug]) => ({
    date,
    matches: event => event.source === "SJSU Events" && event.city === "san-jose" && !event.virtual
      && event.url === `https://events.sjsu.edu/event/${slug}`,
    facts: event => {
      const arena = "Provident Credit Union Event Center";
      const venue = event.venue && !/^San Jos[eé](?:, Calif\.?| State University)$/i.test(event.venue)
        ? event.venue : arena;
      return {
        ...(venue === arena ? {
          venue, address: event.address || "290 S. 7th St., San Jose, CA 95112",
        } : {}),
        ...(!event.cost && !event.costNote ? { cost: "paid" } : {}),
      };
    },
  })),
  // SJSU lists pay-what-you-can tickets without a fixed price.
  // https://events.sjsu.edu/event/the-takacs-quartet-concert
  {
    date: "2027-01-23",
    matches: event => event.source === "SJSU Events"
      && event.url === "https://events.sjsu.edu/event/the-takacs-quartet-concert"
      && !event.cost && !event.costNote,
    facts: { costNote: "Pay-what-you-can tickets." },
    appendAttendanceNote: "Tickets are pay what you can.",
  },
  // The employer lists two interview days and a signup form with 30-minute
  // slots. Its public event page still gives the location as TBD.
  // https://stackinfra.swoogo.com/svy-critical-ops-hiring-jan27
  // https://stackinfra.swoogo.com/svy-critical-ops-hiring-jan27/register
  {
    date: "2027-01-27",
    matches: event => event.source === "SJSU Events"
      && event.url === "https://events.sjsu.edu/event/stack-infrastructure-hiring-event",
    facts: event => ({
      ...(!event.address && (!event.venue || /^(?:TBD|San Jose State University)$/i.test(event.venue))
        ? { venue: null, attendanceStatus: "needs-confirmation" } : {}),
      registration: event.registration ?? REGISTRATION_REQUIRED,
    }),
    // The campus listing describes the jobs after the employer's marketing introduction.
    copyReplacements: [[
      /^STACK Infrastructure \(STACK\) provides digital infrastructure to scale the world['’]s most innovative companies\.$/i,
      "STACK Infrastructure is recruiting for jobs in critical infrastructure and data center operations.",
    ]],
    appendAttendanceNote: "Book a 30-minute interview on January 27 or 28. Slots run from 9 AM to 6 PM both days. Bring a résumé and photo ID. Check the organizer's signup page for the location.",
  },
  // The Tax Institute's agenda and fees page confirm January 29, 2027.
  // The campus calendar's description says 2026 and leaves admission blank.
  // https://www.sjsu.edu/taxinstitute/conference-details/agenda.php
  // https://www.sjsu.edu/taxinstitute/conference-details/registration.php
  {
    date: "2027-01-29",
    url: "https://events.sjsu.edu/event/blockchain-tax-conference-2027",
    facts: {
      cost: "paid",
      registration: REGISTRATION_REQUIRED,
      costNote: "Before January 15, general registration is $250 and government registration is $125. Both fees rise by $50 on January 15.",
    },
    copyReplacements: [[/\bFriday,? January 29,? 2026\b/gi, "Friday, January 29, 2027"]],
  },
  // Both shows require ages 13+. Visit San Jose now omits the times and
  // links only to the 6 PM show. Each box office page confirms one start.
  // Keep the 9 PM show on its own slug when either feed supplies the row.
  {
    date: "2027-02-26",
    url: "https://www.sanjose.org/theaters/events/max-amini-live-san-jose-0",
    aliasUrls: [
      "https://www.sanjose.org/theaters/events/max-amini-live-san-jose",
      MAX_AMINI_EARLY_TICKETS,
      MAX_AMINI_LATE_TICKETS,
    ],
    facts: event => {
      if (event.venue !== "San Jose Civic" || event.virtual) return {};
      const facts = {};
      if (event.source === "Ticketmaster" && !event.occurrenceEvidence
          && ((event.time === "6:00 PM" && event.url === MAX_AMINI_EARLY_TICKETS)
            || (event.time === "9:00 PM" && event.url === MAX_AMINI_LATE_TICKETS))) {
        facts.occurrenceEvidence = {
          kind: "first-party-occurrence-page", sourceUrl: event.url, date: event.date, time: event.time,
        };
      }
      if (event.time === "9:00 PM" && event.title === "Max Amini Live in San Jose!"
          && (event.source === "San Jose Theaters" || event.url === MAX_AMINI_LATE_TICKETS)) {
        facts.title = "Max Amini Live in San Jose! (Late Show)";
        facts.url = MAX_AMINI_LATE_TICKETS;
        facts.blurb = "Max Amini brings his stand-up tour to San Jose Civic for a late show.";
      }
      return facts;
    },
    appendAttendanceNote: "Ages 13 and up.",
  },
  // The athletics schedule identifies both UNLV matches at Spartan Gym.
  // This rule is for the Thursday 3 PM listing in the campus calendar.
  // https://sjsuspartans.com/news/2026/11/17/this-week-in-spartan-athletics-november-17-22
  // https://sjsuspartans.com/facilities/yosh-uchida-hallspartan-gym
  {
    date: "2026-11-19",
    matches: event => event.source === "SJSU Events" && event.city === "san-jose" && !event.virtual
      && event.time === "3:00 PM"
      && event.url === "https://events.sjsu.edu/event/womens-volleyball-san-jose-state-vs-unlv-7924"
      && !event.venue && !event.address,
    facts: { venue: "Spartan Gym", address: "298 S. 4th St., San Jose, CA 95112" },
  },
  // The Dec 9 occurrence header says 4:30 PM. The shared series description
  // says 4 PM on that date. Later siblings mark Dec 13 unavailable and that
  // occurrence no longer resolves. Remove its old hours from surviving copies.
  // https://paloalto.bibliocommons.com/v2/events/6afcaa4c22b92c0041aa7692
  {
    date: "2026-12-09",
    matches: event => isMitchellParkStudySession(event) && event.time === "4:30 PM"
      && MITCHELL_PARK_STUDY_HOURS.test(event.description || ""),
    facts: { attendanceStatus: "needs-confirmation" },
    appendAttendanceNote: "Mitchell Park Library's calendar lists a 4:30 PM start on December 9, while its description says 4:00 PM. Confirm the start with the library before going.",
    copyReplacements: [MITCHELL_PARK_WEDNESDAY_COPY, MITCHELL_PARK_SUNDAY_COPY],
  },
  {
    date: "2026-12-09",
    matches: isMitchellParkStudySession,
    copyReplacements: [MITCHELL_PARK_SUNDAY_COPY],
  },
  {
    dateFrom: "2026-12-07", dateThrough: "2026-12-17",
    matches: isMitchellParkStudySession,
    copyReplacements: [MITCHELL_PARK_WEDNESDAY_COPY, MITCHELL_PARK_SUNDAY_COPY],
  },
  // SJPL's eResources FAQ confirms the Boundless, CloudLibrary and Hoopla
  // retirements. Keep the current services and the library's signup wording.
  // https://www.sjpl.org/faq/ebooks-emedia-faqs/
  {
    dateFrom: "2026-11-17", dateThrough: "2026-11-19",
    matches: event => event.source === "San Jose Public Library" && event.venue === "Almaden Library"
      && /^Digital Skills: One-[Oo]n-One Tech Help for Seniors$/.test(event.title || "")
      && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/69f10f4bfb87a3c2e2ac6fe[cde]\/?$/.test(event.url || ""),
    copyReplacements: ALMADEN_TECH_HELP_COPY,
  },
  ...[
    ["2026-11-24", "69f10f4bfb87a3c2e2ac6fef"],
    ["2026-11-25", "69f10f4bfb87a3c2e2ac6ff0"],
  ].map(([date, id]) => ({
    date,
    id: `sjpl-${id}`,
    url: `https://sjpl.bibliocommons.com/events/${id}`,
    aliasUrls: [`https://sjpl.bibliocommons.com/v2/events/${id}`],
    copyReplacements: date === "2026-11-25"
      ? [...ALMADEN_TECH_HELP_COPY, ...ALMADEN_CONFLICTING_BOOKING_COPY]
      : ALMADEN_TECH_HELP_COPY,
  })),
  // The December 1 panel and description agree on appointments by phone.
  // The eResources FAQ supersedes the outdated services in the description.
  // https://www.sjpl.org/faq/ebooks-emedia-faqs/
  {
    date: "2026-12-01",
    id: "sjpl-69f10f4bfb87a3c2e2ac6ff2",
    url: "https://sjpl.bibliocommons.com/events/69f10f4bfb87a3c2e2ac6ff2",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/69f10f4bfb87a3c2e2ac6ff2"],
    facts: event => ({
      blurb: "Bring your technology questions to Almaden Library and work through them with a helper in a one-on-one digital skills session for seniors.",
      description: "Get help borrowing ebooks and audiobooks with Libby, connecting to Wi-Fi, navigating the library website, or printing at the library.",
      ...([REGISTRATION_CLOSED, REGISTRATION_FULL].includes(event.registration) ? {} : {
        registration: REGISTRATION_APPOINTMENT,
        attendanceNote: "Appointments are required. Call Almaden Library at (408) 808-3040 to book.",
      }),
    }),
  },
  ...[
    ["2026-12-02", "69f10f4bfb87a3c2e2ac6ff3"],
    ["2026-12-03", "69f10f4bfb87a3c2e2ac6ff4"],
    ["2026-12-08", "69f10f4bfb87a3c2e2ac6ff5"],
    ["2026-12-09", "69f10f4bfb87a3c2e2ac6ff6"],
    ["2026-12-15", "69f10f4bfb87a3c2e2ac6ff8"],
    ["2026-12-16", "69f10f4bfb87a3c2e2ac6ff9"],
    ["2026-12-17", "69f10f4bfb87a3c2e2ac6ffa"],
  ].map(([date, id]) => ({
    date,
    url: `https://sjpl.bibliocommons.com/events/${id}`,
    aliasUrls: [`https://sjpl.bibliocommons.com/v2/events/${id}`],
    copyReplacements: [
      ...ALMADEN_TECH_HELP_COPY, ...ALMADEN_CONFLICTING_BOOKING_COPY,
      // Keep the earlier outage edits scoped to the reviewed listings.
      // SJPL now lists Consumer Reports through Flipster, despite the older FAQ.
      // https://www.sjpl.org/resource/consumer-reports/
      ...(date >= "2026-12-08" && date <= "2026-12-16" ? [
        [/\bAccessing and searching Consumer Reports;\s*/i, ""],
        [/ online or search Consumer Reports\./i, " online."],
        [/, reading the New York Times and the San Jose Mercury News online, or accessing and searching Consumer Reports\./i,
          ", or reading either the New York Times or the San Jose Mercury News online."],
      ] : []),
    ],
    appendAttendanceNote: "Confirm session length and how often you can book with Almaden Library.",
  })),
  // Pearl Avenue lists character and plot exercises, with no draft to bring.
  // https://sjpl.bibliocommons.com/v2/events/69caccbe66c3387a9d054713
  {
    date: "2026-12-15",
    url: "https://sjpl.bibliocommons.com/events/69caccbe66c3387a9d054713",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/69caccbe66c3387a9d054713"],
    facts: event => [REGISTRATION_FULL, REGISTRATION_CLOSED].includes(event.registration) && event.description
      ? { description: event.description.replace(/^Are you a budding creative writer\? Whether you['’]ve written for years or started yesterday, register for fresh inspiration to make your story shine!\s*/, "") }
      : {},
    copyReplacements: [[
      "Bring your work in progress and get fresh inspiration to sharpen your storytelling.",
      "Writers in grades 2–5 practice creating characters and developing plots across genres.",
    ]],
  },
  // The sold-out occurrence page confirms a workshop fee and supplies. It
  // gives no price amount. Leave the waitlist and any current price intact.
  {
    date: "2026-12-02",
    matches: event => event.source === "Montalvo Arts Center" && event.cost == null
      && event.url === "https://my.montalvoarts.org/3275/3278",
    facts: { cost: "paid" },
  },
  // The November 18 organizer pages carry signup instructions or admission
  // details that were missing from the calendar API's display fields.
  {
    date: "2026-11-18",
    matches: event => event.source === "Stanford Events" && event.virtual === true
      && event.url === "https://events.stanford.edu/event/slavic-languages-and-literatures-a-ukrainian-century-emigre-poets-in-prague"
      && event.time === "1:00 PM",
    facts: { venue: "Online (Zoom)", address: "", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Register through the event page to join the Zoom talk.",
  },
  {
    date: "2026-11-18",
    matches: event => event.source === "Stanford Events"
      && event.url === "https://events.stanford.edu/event/truisms-fiction-and-women-writing-a-lunch-workshop-with-author-marie-darrieussecq"
      && event.time === "12:15 PM",
    appendAttendanceNote: "The French and Italian Department asks attendees to RSVP for the lunch workshop.",
  },
  {
    date: "2026-11-18",
    matches: event => event.source === "Stanford Events"
      && event.url === "https://events.stanford.edu/event/ptolemys-almagest"
      && event.time === "12:00 PM" && !event.cost && !event.costNote,
    facts: { cost: "free" },
    appendAttendanceNote: "The event page links to Stanford's RSVP form.",
  },
  // Stanford lists free admission. Its in-person booking page allows
  // walk-ins when space is available, while the livestream requires signup.
  // https://www.eventbrite.com/e/hai-seminar-with-angele-christin-in-conversation-with-hannah-zeavin-tickets-1997983828415
  {
    date: "2026-12-09",
    matches: event => event.source === "Stanford Events"
      && event.url === "https://events.stanford.edu/event/hai-seminar-with-angele-christin-in-conversation-with-hannah-zeavin"
      && event.venue === "Gates Computer Science Building" && event.time === "12:00 PM",
    facts: event => ({
      ...(!event.cost && !event.costNote ? { cost: "free" } : {}),
      ...(!event.attendanceNote || event.attendanceNote === "Room 119. Register through the event page to attend on Zoom."
        ? { attendanceNote: "Register ahead to guarantee a seat in Room 119. Walk-ins are welcome if space is available. Register through the event page to attend on Zoom." }
        : {}),
    }),
  },
  // Stanford Medicine names the audience and gives the room and Zoom details.
  // https://medicine.stanford.edu/education/grand-rounds.html
  {
    date: "2026-12-09",
    matches: event => event.source === "Stanford Events"
      && event.url === "https://events.stanford.edu/event/medicine-grand-rounds-with-marc-abrahams"
      && event.venue === "Li Ka Shing Center" && event.time === "12:00 PM",
    facts: { venue: "Li Ka Shing Center, Berg Hall", attendanceStatus: "needs-confirmation" },
    appendAttendanceNote: "Stanford invites members of its community to attend. Confirm public access with the Department of Medicine. Its Grand Rounds page has Zoom details.",
  },
  {
    date: "2026-11-18",
    matches: event => event.source === "Stanford Events"
      && event.url === "https://events.stanford.edu/event/hai-seminar-with-mike-wooldridge-the-ai-100"
      && event.time === "12:00 PM" && !event.cost && !event.costNote,
    // The organizer's current page has the Room 119 details and both signup options.
    facts: { cost: "free", url: "https://hai.stanford.edu/events/hai-seminar-the-ai-100" },
    appendAttendanceNote: "Attend in Room 119 or use the organizer's event page to sign up for Zoom.",
  },
  {
    date: "2026-11-18",
    matches: event => event.source === "Santa Clara University" && event.virtual === true
      && event.url === "https://events.scu.edu/school-of-education-and-counseling/event/521029-new-ma-in-social-impact-leadership-informational-sess"
      && event.time === "5:30 PM" && [null, undefined, "6:30 PM"].includes(event.endTime),
    // LiveWhale's dated event page has the missing end time and virtual registration link.
    facts: { endTime: "6:30 PM", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Register through Santa Clara University's event page to attend online.",
  },
  {
    date: "2026-11-21",
    matches: event => event.id === "inbound-1c03b1a7cf3ecd53"
      && event.source === "City Newsletter" && /^https:\/\/www\.sjpl\.org\/?$/.test(event.url || "")
      && event.time === "11:00 AM" && event.endTime === "1:00 PM",
    // The branch's dated listing confirms the address and activities for all ages.
    facts: {
      url: "https://sjpl.bibliocommons.com/v2/events/6aa85f6d6059b704112a8a43",
      address: "1780 Hillsdale Ave, San Jose, CA 95124",
      cost: "free",
      kidFriendly: true,
    },
  },
  // The newsletter links to the book in the catalog. The dated library
  // calendar entry has the meeting details and remote attendance option.
  {
    date: "2026-11-17",
    matches: event => event.id === "inbound-67b8b8e24e5ade10"
      && event.source === "City Newsletter" && event.time === "5:00 PM"
      && /^https:\/\/losgatos\.aspendiscovery\.org\/GroupedWork\/ca5d24b9-87aa-29c9-34cd-99b22b10a7ad-eng\/Home(?:[?#]|$)/.test(event.url || ""),
    facts: { url: "https://losgatosca.libcal.com/event/15855709" },
  },
  {
    date: "2026-11-22",
    matches: event => event.source === "Santa Clara University" && event.venue === "Mission Santa Clara de Asis"
      && event.url === "https://events.scu.edu/center-for-spirituality-and-faith/event/517212-cantabile-youth-singers-concert"
      && event.time === "4:00 PM",
    // https://www.cantabile.org/performances-events
    facts: { venue: "Mission Santa Clara de Asís" },
    copyReplacements: [[/\bMission Santa Clara de Asis\b/g, "Mission Santa Clara de Asís"]],
  },
  // The occurrence page explicitly says Free Event and directs online
  // attendees to its Zoom registration. The API omits both from its excerpt.
  // Preserve any revised price or current booking status.
  {
    date: "2026-11-18",
    matches: event => event.source === "Stanford Events" && event.virtual === true
      && event.url === "https://events.stanford.edu/event/book-talk-good-girls-and-alpha-males"
      && event.time === "12:00 PM" && event.endTime === "1:00 PM"
      && [null, undefined, "free"].includes(event.cost) && !event.costNote
      && /^Gen Z is coming of age in a world that feels stacked against them\./.test(event.description || ""),
    facts: { venue: "Online (Zoom)", address: "", cost: "free", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Register through Stanford's event page to join the free Zoom webinar.",
  },
  // The exact November 17 Bascom source explicitly makes signup optional.
  // Preserve later closures, full states and amended attendance requirements.
  // Evidence: docs/qa/2026-11-17-0507z-fact-check.md.
  {
    date: "2026-11-17",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a83703f69166f088b92df1c\/?(?:[?#].*)?$/.test(event.url || "")
      && event.title === "Bascom Teens Reach Meeting: Canned Food Drive"
      && event.venue === "Bascom Library" && event.time === "5:00 PM"
      && /\bregistration\s+(?:is\s+)?recommended\s+but\s+not\s+required\b/i.test(event.description || "")
      && !/\bregistration\s+(?:is\s+)?(?:required|mandatory|closed)\b|\b(?:must|need\s+to)\s+(?:register|reserve|book)\b/i.test(event.description || "")
      && ![REGISTRATION_FULL, REGISTRATION_CLOSED, REGISTRATION_APPOINTMENT].includes(event.registration)
      && !/\b(?:registration|event|program|session)\s+(?:is\s+)?(?:now\s+)?(?:closed|full)\b|\bno\s+(?:drop|walk)[-\s]?ins\b/i.test(event.attendanceNote || ""),
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null },
    appendAttendanceNote: "Registration is recommended but not required.",
  },
  {
    // Stanford Athletics confirmed 12:30 PM after the November 21 games.
    // The university calendar still lists noon and the ticket feed used 7 PM.
    // https://gostanford.com/2026-football-media-center
    date: "2026-11-28",
    url: "https://gostanford.com/fansgiving-at-stanford-football-vs-smu",
    aliasUrls: ["https://events.stanford.edu/event/stanford-football-vs-smu-senior-day-fan-appreciation"],
    matches: (event) => /\bfootball\b.*\bSMU\b/i.test(event.title || "")
      && /^https:\/\/tickets\.gostanford\.com\/events?\/(?:football-vs-smu-fauvdl|69c4649c39baf6e77d7c9b7f)(?:\/[a-f0-9]{24})?\/?(?:[?#]|$)/.test(event.url || ""),
    facts: (event) => {
      const priorKickoffNote = "Stanford lists 12 PM or 12:30 PM and will announce the official kickoff after November 21. Confirm the time before going.";
      const remainingNote = event.attendanceNote?.replace(priorKickoffNote, "").trim();
      const hadKickoffNote = event.attendanceNote?.includes(priorKickoffNote);
      return {
        url: "https://gostanford.com/fansgiving-at-stanford-football-vs-smu",
        time: "12:30 PM", endTime: null, cost: "paid",
        description: "Stanford hosts SMU at Stanford Stadium for Senior Day and its Fan Appreciation Game.",
        blurb: "Watch Stanford take on SMU at Stanford Stadium as the Cardinal honors its seniors.",
        ...(hadKickoffNote ? { attendanceNote: remainingNote || null } : {}),
        ...(hadKickoffNote && !remainingNote && event.attendanceStatus === "needs-confirmation"
          ? { attendanceStatus: null } : {}),
      };
    },
  },
  // Keep mandatory admission terms in retained cards whose Localist copy
  // was shortened to an empty description. Later full/closed states win.
  {
    date: "2026-11-17",
    matches: event => event.source === "Stanford Events"
      && event.url === "https://events.stanford.edu/event/males-film-screening-and-conversation"
      && !String(event.description || "").trim(),
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Advance registration is required through the form linked on Stanford's event page.",
  },
  // Exact publisher formats correct the sparse copies as well as fresh
  // ingestion. These rules establish no new occurrence, clock or price.
  ...[
    ["2026-11-20", "https://events.scu.edu/bronco-athletics/event/534233-santa-clara-university-womens-soccer-at-stanford-", "sports"],
    ["2026-11-17", "https://events.stanford.edu/event/never-gonna-give-you-up", "arts"],
    ["2026-11-17", "https://events.stanford.edu/event/a-conversation-with-kanishka-narayan-uk-minister-for-ai", "education"],
  ].map(([date, url, category]) => ({ date, url, facts: { category } })),
  // The two Calabazas sessions explicitly target ages 0–5. Their original
  // Chinese paragraph requires ticket pickup 30 minutes before storytime.
  ...["6a7e0aa9d4b10d003006460a", "6a7e0a6ed4b10d00300645bf"].map(id => ({
    date: "2026-11-19",
    url: `https://sjpl.bibliocommons.com/events/${id}`,
    facts: { category: "family" },
    appendAttendanceNote: "Free, with limited seating. Pick up tickets at the information desk 30 minutes before storytime.",
  })),
  // This newsletter used a non-resolving hostname, and an older duplicate
  // confused the page's related-concert essay with this recital's program.
  // Repair only this dated recital and the exact unsupported program phrase;
  // leave revised links, repertoire, clocks and admission notices intact.
  // Evidence: docs/qa/2026-11-16-1107z-fact-check.md.
  {
    date: "2027-05-05",
    matches: event => [null, undefined, "City Newsletter"].includes(event.source)
      && event.title === "Sheku Kanneh-Mason and Benjamin Grosvenor Recital"
      && /^Bing Concert Hall(?:, Stanford, CA(?: 94305)?)?$/.test(event.venue || "")
      && [null, undefined, "palo-alto"].includes(event.city)
      && [null, undefined, "https://stanfordlive.stanford.edu",
        "https://live.stanford.edu/events/26-27season/bing-concert-hall/sheku-kanneh-mason-and-benjamin-grosvenor-recital/"].includes(event.url),
    facts: {
      url: "https://live.stanford.edu/events/26-27season/bing-concert-hall/sheku-kanneh-mason-and-benjamin-grosvenor-recital/",
    },
    copyReplacements: [[/\bperform works including Ernest Bloch's Baal Shem as part of Stanford Live's America 250 series\./g,
      "perform a recital as part of Stanford Live's America 250 series."]],
  },
  // Santana Row lists these two fairs as free. Keep the dated occurrence,
  // since November's third-Saturday fair already differed from the usual
  // second-Saturday schedule. https://www.santanarow.com/events/
  ...["2026-11-21", "2026-12-12"].map(date => ({
    date,
    matches: event => event.source === "Santana Row"
      && event.url === "https://santanarow.com/event/makers-market-in-the-park/"
      && event.title === "Makers Market's Local Artist Street Fair"
      && event.venue === "Santana Row" && event.city === "san-jose"
      && event.occurrenceEvidence?.date === date,
    facts: event => ({
      category: "market",
      ...(event.cost == null && !event.costNote
        && /(?:^|[.!]\s+|\blive music by local artists\s*)free to attend[!.]/i.test(event.description || "")
        ? { cost: "free" } : {}),
    }),
    copyReplacements: [[/\s+(?:on the|for every) second Saturday of every month\b/gi, ""]],
  })),
  // Santana Row names Park Valencia. Chabad's dedicated event page offers
  // reservations with an optional donation, including a $0 ticket.
  // https://santanarow.com/event/hanukkah-celebration/
  // https://www.siliconchanukah.com/#tickets
  {
    date: "2026-12-06",
    url: "https://santanarow.com/event/hanukkah-celebration/",
    facts: {
      venue: "Park Valencia, Santana Row",
      cost: "free",
      url: "https://www.siliconchanukah.com/#tickets",
    },
    appendAttendanceNote: "Reserve a free ticket through Chabad's event page. Donations are optional.",
  },
  // The zoo hosts the celebration across several spaces, including the
  // Learning Lodge and Picnic Basket patio. Use its visitor address.
  // https://happyhollow.org/noon-years-eve/
  // https://happyhollow.org/contact-us/
  {
    date: "2026-12-31",
    matches: event => event.source === "City Newsletter"
      && event.title === "Noon Year's Eve Celebration at Happy Hollow"
      && ["Happy Hollow Park & Zoo", "Picnic Basket Patio"].includes(event.venue)
      && event.city === "san-jose" && event.time === "11:00 AM" && !event.virtual
      && (event.url === "https://www.sanjoseca.gov/news-stories/city-calendar"
        || event.url === "https://happyhollow.org/noon-years-eve/"),
    facts: event => ({
      venue: "Happy Hollow Park & Zoo",
      address: "748 Story Rd, San Jose, CA 95112",
      category: "family",
      url: "https://happyhollow.org/noon-years-eve/",
      endTime: event.endTime ?? "1:30 PM",
    }),
    copyReplacements: [[
      /(?:a blast from an eco-friendly confetti cannon|an eco-friendly confetti cannon blast)/i,
      "a disco ball drop and a burst of paper confetti",
    ]],
  },
  // The dated Santa Paws detail page locates the fundraiser inside Park
  // Valencia and sets a minimum donation for the photo. Day-of registration
  // opens before the event, so the advance reservation badge does not apply.
  {
    date: "2026-12-12",
    matches: event => event.source === "Santana Row"
      && event.url === "https://santanarow.com/event/santa-paws/"
      && event.title === "Santa Paws hosted by Humane Society Silicon Valley"
      && event.city === "san-jose",
    facts: event => ({
      ...(event.venue === "Santana Row" && /\bPark Valencia\b/i.test(event.description || "")
        ? { venue: "Park Valencia, Santana Row" } : {}),
      ...(event.cost == null && !event.costNote
        && /\b(?:minimum donation of|donation of at least)\s+\$10(?:\.00)?(?!\d|\.\d)(?=[.!?\s]|$)/i.test(event.description || "")
        ? { cost: "low", costNote: "$10 minimum donation for a photo" } : {}),
    }),
  },
  // Santana Row locates the snow showers in Park Valencia.
  // https://santanarow.com/event/snow-showers/
  ...["2026-12-26", "2026-12-29"].map(date => ({
    date,
    matches: event => event.source === "Santana Row"
      && event.url === "https://santanarow.com/event/snow-showers/"
      && event.title === "Snow Showers" && event.venue === "Santana Row"
      && /\bPark Valencia\b/i.test(event.description || ""),
    copyReplacements: [[
      "Watch snow fall over Santana Row's shops and restaurants at a North Pole-themed celebration in San Jose.",
      "Catch snow showers and holiday music in Park Valencia, in front of Maggiano's.",
    ]],
  })),
  // The Earthquakes link to their paid Game 1 ticket sale, which the
  // newsletter's calendar record left unpriced. Ticket prices can change.
  {
    date: "2026-11-24",
    url: "https://www.tixr.com/groups/sjearthquakes/events/audi-mls-cup-playoffs-round-1-game-1-212863",
    aliasUrls: ["https://www.tixr.com/groups/sjearthquakes/events/audi-mls-cup-playoffs-rd-1-gm-1-earthquakes-vs-houston-dynamo-fc-212863"],
    facts: event => event.cost == null && !event.costNote ? { cost: "paid" } : {},
  },
  // Santana Row's December 13 detail page gives free spectator admission;
  // reserving a space to display a vehicle is a separate action.
  {
    date: "2026-12-13",
    url: "https://santanarow.com/event/cars-croissants-on-the-row/",
    facts: event => event.cost == null && !event.costNote
      && /\bThis event is free to attend\./i.test(event.description || "")
        ? { cost: "free" } : {},
    copyReplacements: [[
      /Experience one of the world['’]s premier exotic car gatherings, featuring an impressive display of supercars, luxury vehicles, and exotic marques from renowned manufacturers\./g,
      "The show features supercars, luxury vehicles, and exotic marques.",
    ]],
  },
  // The exact library occurrence lists 5–6 PM, while its standing description
  // says 4 PM. Remove the conflicting prose clock and require confirmation;
  // neither source field establishes which start the organizer intended.
  // Leave changed clocks, corrected prose and other occurrences untouched.
  // Evidence: docs/qa/2026-11-16-0507z-fact-check.md.
  {
    date: "2026-11-19",
    matches: event => event.source === "San Jose Public Library"
      && event.url === "https://sjpl.bibliocommons.com/events/6887e9ef639e1e9694a38292"
      && event.title === "Pearl Avenue Teens Reach Meeting"
      && event.venue === "Pearl Avenue Library" && event.city === "san-jose"
      && event.time === "5:00 PM" && event.endTime === "6:00 PM"
      && /Pearl Avenue's Teens Reach group meets monthly on the third Thursday with socializing and fun at 4:00 pm\./.test(event.description || ""),
    facts: { attendanceStatus: "needs-confirmation" },
    appendAttendanceNote: "The library's schedule lists 5–6 PM, but its description says 4 PM. Confirm the start with Pearl Avenue Library at 408-808-3053 before going.",
    copyReplacements: [[/(Pearl Avenue's Teens Reach group meets monthly on the third Thursday with socializing and fun) at 4:00 pm\./g, "$1."]],
  },
  // These dated pages explicitly display Free Event and a zero-price Offer,
  // while the API leaves ticket_cost empty and free=false. That sparse API
  // state proves neither a charge nor free admission for any other event.
  // Preserve revised source prose, prices, eligibility and booking notices.
  // Evidence: docs/qa/2026-11-16-0307z-fact-check.md.
  {
    date: "2026-11-16",
    matches: event => event.source === "Stanford Events"
      && [null, undefined, "free"].includes(event.cost) && !event.costNote
      && [
        {
          url: "https://events.stanford.edu/event/an-extreme-event-community-led-social-innovation-in-times-of-crisis-in-nepal",
          title: "An Extreme Event: Community-Led Social Innovation in Times of Crisis in Nepal",
          venue: "Stanford Graduate School of Business", time: "5:00 PM", endTime: "6:15 PM",
          description: "",
        },
        {
          url: "https://events.stanford.edu/event/jillian-schwedler-are-the-streets-still-talking-protests-and-evolving-repression-in-the-middle-east",
          title: "Jillian Schwedler — Are the Streets Still Talking? Protests and Evolving Repression in the Middle East",
          venue: "Online (Zoom)", time: "4:00 PM", endTime: "5:15 PM", virtual: true,
          description: "Although the Middle East/SWANA region encompasses a diverse range of authoritarian regimes, protests are surprisingly common across much of it.",
        },
      ].some(known => Object.entries(known).every(([key, value]) => key === "description"
        ? event[key]?.toLowerCase() === value.toLowerCase()
        : event[key] === value)),
    facts: { cost: "free" },
  },
  // The sparse calendar loses a restricted physical room and the public Zoom
  // registration instructions. Fresh source metadata is handled at intake;
  // this protects only the reviewed cached excerpt and its original clocks.
  // https://events.stanford.edu/event/jillian-schwedler-are-the-streets-still-talking-protests-and-evolving-repression-in-the-middle-east
  // Evidence: docs/qa/2026-11-15-2307z-fact-check.md.
  {
    date: "2026-11-16",
    matches: event => !event.virtual && event.source === "Stanford Events"
      && event.url === "https://events.stanford.edu/event/jillian-schwedler-are-the-streets-still-talking-protests-and-evolving-repression-in-the-middle-east"
      && event.venue === "Encina Hall" && event.time === "4:00 PM" && event.endTime === "5:15 PM"
      && event.description === "Although the Middle East/Swana region encompasses a diverse range of authoritarian regimes, protests are surprisingly common across much of it.",
    facts: {
      virtual: true, venue: "Online (Zoom)", address: "", cost: "free", registration: REGISTRATION_REQUIRED,
      blurb: "Join Jillian Schwedler online to discuss protests and evolving repression in the Middle East.",
    },
    appendAttendanceNote: "Public attendance is via Zoom. In-person attendance is limited to current Stanford faculty, researchers, students, and staff. Register for the Zoom link through the organizer's event page.",
  },
  // A calendar card is a book celebration, not an exhibition. The exact
  // performance confirms free member admission and unavailable online sales;
  // neither a public ticket price nor a sellout is established. Preserve any
  // later source prose, admission evidence or changed terms.
  // https://my.montalvoarts.org/3294/3296
  // Evidence: docs/qa/2026-11-15-2307z-fact-check.md.
  {
    date: "2026-11-15",
    matches: event => !event.virtual && event.source === "Montalvo Arts Center"
      && event.url === "https://my.montalvoarts.org/3294/3296"
      && event.title === "Lucas Artists Program presents Open Access It Will Be More Beautiful Than You Can Imagine: Susan O'Malley"
      && event.venue === "Montalvo Arts Center" && event.time === "11:00 AM" && event.endTime == null
      && !event.description && !event.costNote && [null, undefined, "paid"].includes(event.cost)
      && !event.occurrenceEvidence?.admissionSourceUrl,
    facts: {
      cost: null, costNote: "Free for Montalvo members; confirm other admission with the box office.",
      attendanceStatus: "needs-confirmation",
      description: "Celebrate Susan O'Malley's life and a new monograph inside Montalvo's historic villa, with artists and collaborators sharing stories, videos and projects.",
      blurb: "Join a celebration of Susan O'Malley's life and a new book about her work in Montalvo's historic villa.",
    },
    appendAttendanceNote: "Free for Montalvo members. Online tickets are not currently available. Contact Montalvo's box office at 408-961-5858 before going.",
  },
  // Suppress this confirmed Berkeley away game from the local calendar, and
  // remove the publisher-city fallback from its retained noindex leaf too.
  // https://tickets.gostanford.com/events/football-at-cal-ys8n9b
  {
    date: "2026-11-21",
    matches: event => event.source === "City Newsletter"
      && event.url === "https://tickets.gostanford.com/events/football-at-cal-ys8n9b"
      && event.title === "129th Big Game: Stanford vs. Cal Football"
      && event.time === "4:30 PM" && (!event.venue || event.venue === "California Memorial Stadium")
      && [null, undefined, "palo-alto"].includes(event.city),
    facts: {
      city: null, venue: "California Memorial Stadium", address: "2227 Piedmont Avenue, Berkeley, CA 94704", cost: "paid",
    },
  },
  // Newsletter aliases can displace the organizer's enriched workshop rows.
  // These exact performance pages confirm separate age groups and refuse
  // online ticket sales. That requires box-office confirmation, not a claim
  // of sold-out or cancelled admission. Fresh performance evidence or revised
  // source prose supersedes this dated safeguard.
  // https://my.montalvoarts.org/3280/3281 (10 AM, ages 5–8)
  // https://my.montalvoarts.org/3280/3282 (3 PM, ages 7–10)
  // Evidence: docs/qa/2026-11-15-1907z-fact-check.md.
  ...[
    {
      title: "For the Kids: Super Secret Gift-Making Workshop",
      time: "10:00 AM", endTime: null, ages: "5–8", performance: "3281",
      sourceUrl: "https://my.montalvoarts.org/overview/3280?promo=",
      description: "Young artists make two handmade, wrapped gifts and a custom card with instructor James Green. All materials and hot cocoa are included.",
    },
    {
      title: "Kids' Holiday Gift-Making Workshop (3pm session)",
      time: "3:00 PM", endTime: "5:00 PM", ages: "7–10", performance: "3282",
      sourceUrl: "",
      description: "A two-hour holiday-themed art workshop for kids to design, make, decorate, and wrap a handmade gift for someone special.",
    },
  ].map(session => ({
    date: "2026-11-15",
    matches: event => !event.virtual && event.source === "City Newsletter"
      && event.title === session.title && event.city === "saratoga"
      && event.venue === "Montalvo Arts Center"
      && event.address === "Montalvo Arts Center, 15400 Montalvo Rd, Saratoga, CA 95070"
      && event.time === session.time && event.endTime === session.endTime
      && [session.sourceUrl, `https://my.montalvoarts.org/3280/${session.performance}`].includes(event.url || "")
      && event.description === session.description
      && !event.occurrenceEvidence?.admissionSourceUrl,
    facts: {
      url: `https://my.montalvoarts.org/3280/${session.performance}`,
      sourceAudiences: [`Children ages ${session.ages}`], audienceAge: "kids", kidFriendly: true,
      attendanceStatus: "needs-confirmation",
    },
    appendAttendanceNote: `Ages ${session.ages}. Online tickets are not currently available. Contact Montalvo's box office at 408-961-5858 before going.`,
  })),
  // SJSU's full record explicitly offers free public admission and names the
  // library in its organizer group. The location field loses "Library" and
  // the clipped RSS excerpt loses the admission sentence. Protect that sparse
  // occurrence without overwriting revised prices, places, clocks or prose.
  // https://events.sjsu.edu/event/creative-writing-faculty-reading-5003
  // Evidence: docs/qa/2026-11-15-1107z-fact-check.md.
  {
    date: "2026-11-19",
    matches: event => !event.virtual && event.source === "SJSU Events"
      && event.url === "https://events.sjsu.edu/event/creative-writing-faculty-reading-5003"
      && event.title === "California Futures: Haunted Ecologies, Decolonial Relations"
      && event.city === "san-jose" && event.time === "7:00 PM" && event.endTime == null
      && event.address === "150 E San Fernando St, San Jose, CA 95112"
      && ["Martin Luther King Jr.", "Dr. Martin Luther King, Jr. Library"].includes(event.venue)
      && !event.description && !event.costNote && [null, undefined, "free"].includes(event.cost),
    facts: { venue: "Dr. Martin Luther King, Jr. Library", cost: "free" },
    copyReplacements: [[/\bat Martin Luther King Jr\.(?= in San Jose\b)/g, "at Dr. Martin Luther King, Jr. Library"]],
  },
  // The exact Localist record places mandatory signup after a Registration
  // heading; its plain-text export joins the heading to the first sentence.
  // Protect the reviewed cached excerpt without freezing revised source terms.
  // Evidence: docs/qa/2026-11-15-0457z-fact-check.md.
  {
    date: "2026-11-16",
    matches: event => event.source === "Stanford Events" && event.virtual === true
      && event.url === "https://events.stanford.edu/event/pediatric-orthopedics-and-sports-medicine-lecture-series-pediatric-lower-extremity-alignment-and-in-toeing"
      && event.title === "Pediatric Orthopedics and Sports Medicine Lecture Series: Pediatric Lower Extremity Alignment and In-Toeing"
      && event.time === "12:00 PM" && event.endTime === "1:00 PM"
      && /^Overview:? ?This lecture will provide an overview of pediatric lower extremity development, helping learners distinguish physiologic variations from pathologic findings\.$/.test(event.description || "")
      && ![REGISTRATION_FULL, REGISTRATION_CLOSED, REGISTRATION_APPOINTMENT].includes(event.registration),
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Registration is required.",
  },
  // The dated page and exact Localist restricted_to field reserve in-person
  // attendance for affiliates; the public can attend online. The short source
  // excerpt omits those terms, so protect retained cards as well as fresh rows.
  // Evidence: docs/qa/2026-11-15-0207z-fact-check.md.
  {
    date: "2026-11-16",
    matches: event => event.source === "Stanford Events"
      && event.url === "https://events.stanford.edu/event/neil-rogachevsky-israels-declaration-of-independence-founding-values-and-contemporary-debates"
      && event.time === "12:00 PM" && event.endTime === "1:15 PM",
    facts: {
      virtual: true, venue: "Online", address: "",
      blurb: "Join Neil Rogachevsky online to discuss Israel's Declaration of Independence, its founding values and contemporary debates.",
    },
    appendAttendanceNote: "Public attendance is online. In-person attendance is limited to Stanford affiliates.",
  },
  // The newsletter's second-day alias lost the market's free-admission fact.
  // The organizer's 2026 Yuletide page confirms both boutique days; preserve
  // later pricing or scheduling changes and the separate paid tea event.
  // Evidence: docs/qa/2026-11-15-0207z-fact-check.md.
  {
    date: "2026-11-21",
    matches: event => !event.virtual && event.source === "City Newsletter"
      && event.title === "Yuletide Boutique (Day 2)"
      && /^https:\/\/montalvoarts\.org\/experience\/events-calendar\/yuletide\/?(?:\?promo=)?$/.test(event.url || "")
      && event.city === "saratoga" && event.venue === "Montalvo Arts Center"
      && event.time === "10:00 AM" && event.endTime === "3:00 PM"
      && [null, undefined, "free"].includes(event.cost) && !event.costNote
      && event.description === "Second day of the Villa holiday market with handmade gifts, décor, specialty foods and vintage finds. The Vintage Treasures shop stays open Sunday, Nov. 22, with leftover items 50% off.",
    facts: { category: "market", cost: "free" },
    appendAttendanceNote: "The organizer asks visitors to register for free to help plan parking.",
  },
  // The dated forms reserve optional appointments; the organizer admits
  // walk-ins when space permits. The 3 PM form cutoff only applies to
  // appointments. Verify each occurrence on its own first-party event page.
  // https://sjpl.bibliocommons.com/v2/events/69aa040645f57dfccb18b40d
  // https://sjpl.bibliocommons.com/v2/events/69aa040645f57dfccb18b40e
  // https://sjpl.bibliocommons.com/v2/events/69aa040645f57dfccb18b410
  // https://sjpl.bibliocommons.com/v2/events/69aa040645f57dfccb18b411
  // https://sjpl.bibliocommons.com/v2/events/69aa040645f57dfccb18b412
  ...[
    ["2026-11-18", "69aa040645f57dfccb18b40d"],
    ["2026-11-25", "69aa040645f57dfccb18b40e"],
    ["2026-12-09", "69aa040645f57dfccb18b410"],
    ["2026-12-16", "69aa040645f57dfccb18b411"],
    ["2026-12-23", "69aa040645f57dfccb18b412"],
  ].map(([date, eventId]) => ({
    date,
    matches: event => !event.virtual && event.source === "San Jose Public Library"
      && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/([0-9a-f]{24})\/?$/.exec(event.url || "")?.[1] === eventId
      && ["Tech Mentor: One on One Computer Help", "Tech Mentor: One-on-One Computer Help"].includes(event.title)
      && event.city === "san-jose" && event.venue === "East SJ Carnegie Library"
      && event.time === "3:00 PM" && event.endTime === "5:00 PM"
      && (/\bRegistering for an appointment is optional\./i.test(event.description || "")
        && /\bWhen there is space, walk-ins starting between 3 p\.m\. (?:to|and)\s*4:30 p\.m\. are also welcome\./i.test(event.description || "")
        || /\bAppointments are optional and can start anytime between 3 p\.m\. and 4:30 p\.m\./i.test(event.description || "")
        && /\bWalk-ins are welcome between 3 p\.m\. and 4:30 p\.m\. as space allows\./i.test(event.description || ""))
      && ![REGISTRATION_FULL, REGISTRATION_CLOSED, REGISTRATION_APPOINTMENT].includes(event.registration)
      && !/\bregistration\s+(?:is\s+)?(?:required|mandatory|(?:now\s+)?closed)\b|\b(?:this|the)\s+(?:event|program|session)\s+is\s+(?:now\s+)?(?:closed|full)\b|\bno\s+(?:walk|drop)[-\s]?ins\b|\bmust\s+(?:register|reserve|book)\b/i.test(`${event.description || ""} ${event.attendanceNote || ""}`),
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null },
    appendAttendanceNote: "Appointments are optional. Walk-ins are welcome between 3 and 4:30 PM if space is available.",
  })),
  // The authenticated city email requires Eventbrite registration. Extraction
  // retained that sentence but lost the structured gate used by the planner.
  // Keep this bound to the confirmed occurrence and its existing source URL.
  // https://www.santaclaraca.gov/Home/Components/Calendar/Event/113739/
  // Evidence: docs/qa/2026-11-14-2207z-fact-check.md.
  {
    date: "2026-11-18",
    matches: event => !event.virtual && event.source === "City Newsletter"
      && event.url === "https://www.santaclaraca.gov/Home/Components/Calendar/Event/113739/"
      && event.title === "Getting Organized for Genealogy - Genealogy Toolbox Class"
      && event.city === "santa-clara" && event.venue === "Central Park Library - Redwood Room"
      && event.time === "1:00 PM" && event.endTime === "3:30 PM"
      && /\bRegistration is required through Eventbrite\./.test(event.description || ""),
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Registration is required through Eventbrite.",
  },
  // The newsletter fallback omitted the organizer's free admission and hours
  // when the short calendar stopped including this market. The exact dated
  // ticket page confirms 10 AM–3 PM and asks for free registration to plan
  // parking; it does not establish that advance registration is mandatory.
  // Preserve changed prices, clocks, descriptions and later access notices.
  // https://my.montalvoarts.org/3283/3284
  // https://my.montalvoarts.org/overview/3283
  // Evidence: docs/qa/2026-11-14-1407z-fact-check.md.
  {
    date: "2026-11-20",
    matches: event => !event.virtual && event.city === "saratoga"
      && ["City Newsletter", "Montalvo Arts Center"].includes(event.source)
      && ["Yuletide at Montalvo Pop-Up Holiday Boutique", "Yuletide Boutique Holiday Market"].includes(event.title)
      && /^https:\/\/my\.montalvoarts\.org\/overview\/3283\/?(?:\?promo=)?$/.test(event.url || "")
      && event.venue === "Montalvo Arts Center" && event.time === "10:00 AM"
      && [null, undefined, "3:00 PM"].includes(event.endTime)
      && [null, undefined, "free"].includes(event.cost) && !event.costNote
      && [null, undefined, "", "RSVP Yuletide Marketplace FRI", YULETIDE_NEWSLETTER_DESCRIPTION, YULETIDE_VERIFIED_DESCRIPTION].includes(event.description),
    facts: { category: "market", cost: "free", endTime: "3:00 PM" },
    copyReplacements: [[/; no times given\.$/, ", 10 AM–3 PM each day."]],
    appendAttendanceNote: "The organizer asks visitors to register for free to help plan parking.",
  },
  // The dated ticket page and production page describe one concert. Two
  // newsletter titles and a room/building alias otherwise evade both URL
  // and title deduplication when the sparse calendar omits the direct row.
  // https://my.montalvoarts.org/3232/3246
  // https://montalvoarts.org/experience/carriage-house-concerts/marc-broussard/
  // Evidence: docs/qa/2026-11-14-0107z-fact-check.md.
  {
    date: "2026-11-13",
    matches: event => !event.virtual && event.city === "saratoga"
      && ["City Newsletter", "Montalvo Arts Center"].includes(event.source)
      && ["Marc Broussard", "Marc Broussard Concert", "Marc Broussard in Concert",
        "Bayou Soul with Marc Broussard"].includes(event.title)
      && ["https://my.montalvoarts.org/3232/3246", "https://my.montalvoarts.org/3232/3246?promo=",
        "https://montalvoarts.org/experience/carriage-house-concerts/marc-broussard/",
        "https://montalvoarts.org/experience/carriage-house-concerts/marc-broussard/?promo="].includes(event.url)
      && ["Carriage House", "Montalvo Arts Center"].includes(event.venue)
      && event.time === "7:30 PM" && [null, undefined, "paid"].includes(event.cost),
    facts: {
      title: "Marc Broussard", venue: "Montalvo Arts Center",
      address: MONTALVO_VISITOR_ADDRESS,
      url: "https://my.montalvoarts.org/3232/3246", category: "music", cost: "paid",
    },
  },
  // The city's dated bulletin requires signup by three days before the
  // workday; its linked organizer instructions also require email confirmation.
  // Keep a later closed/full state and stop matching revised admission copy.
  // https://saratoga.volunteerlocal.com/volunteer/?id=53322
  // Evidence: docs/qa/2026-11-14-0107z-fact-check.md.
  {
    date: "2026-11-21",
    matches: event => !event.virtual && event.source === "City Newsletter"
      && event.city === "saratoga" && event.title === "Let's Work! Quarry Park Volunteer Clean-Up"
      && event.url === "https://saratoga.volunteerlocal.com/volunteer/?id=53322"
      && event.venue === "Quarry Park" && event.time === "9:00 AM" && event.endTime === "12:00 PM"
      && /\bregistration closes three days before the workday or when full\b/i.test(event.description || ""),
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Sign up for this date by the Wednesday before the workday. Attend only after the City confirms your participation by email.",
  },
  // The authenticated city bulletin explicitly requires registration for
  // this adult class. Inbound extraction kept that sentence but omitted the
  // structured gate. Stop applying it if later source copy changes the rule.
  // https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/4322dfc
  // Evidence: docs/qa/2026-11-13-2107z-fact-check.md.
  {
    date: "2026-11-16",
    matches: event => event.source === "City Newsletter"
      && event.url === "https://sunnyvale.libcal.com/event/16353300"
      && event.title === "Personal Emergency Preparedness"
      && event.city === "sunnyvale" && event.time === "6:15 PM"
      && /\bRegistration is required\./.test(event.description || ""),
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Registration is required.",
  },
  // The exact organizer pages identify these two shows as rock concerts.
  // Montalvo's sparse calendar descriptions otherwise fall through to arts.
  // Keep the correction scoped to the confirmed occurrences and source URLs.
  // https://montalvoarts.org/experience/carriage-house-concerts/the-smithereens/
  // https://my.montalvoarts.org/3135/3153
  // Evidence: docs/qa/2026-11-13-0507z-fact-check.md.
  {
    date: "2026-11-12",
    matches: event => !event.virtual && event.source === "Montalvo Arts Center"
      && ["https://montalvoarts.org/experience/carriage-house-concerts/the-smithereens/",
        "https://my.montalvoarts.org/3108/3151"].includes(event.url)
      && event.title === "The Smithereens" && event.venue === "Montalvo Arts Center"
      && event.time === "7:30 PM" && ["arts", "music"].includes(event.category)
      && ["15400 Montalvo Rd, Saratoga, CA 95071", MONTALVO_VISITOR_ADDRESS,
        "15400 Montalvo Rd, Saratoga"].includes(event.address),
    facts: { category: "music", address: MONTALVO_VISITOR_ADDRESS },
  },
  {
    date: "2026-11-20",
    matches: event => !event.virtual && event.source === "Montalvo Arts Center"
      && ["https://my.montalvoarts.org/3135/3153",
        "https://montalvoarts.org/experience/carriage-house-concerts/pablo-cruise/"].includes(event.url)
      && event.title === "Pablo Cruise" && event.venue === "Montalvo Arts Center"
      && event.time === "7:30 PM" && ["arts", "music"].includes(event.category)
      && ["15400 Montalvo Rd, Saratoga, CA 95071", MONTALVO_VISITOR_ADDRESS,
        "15400 Montalvo Rd, Saratoga"].includes(event.address),
    // The production-page fallback shares this occurrence. Its location block
    // gives 95070; the ticketing footer's 95071 belongs to the mailing PO box.
    // Evidence: docs/qa/2026-11-13-1307z-fact-check.md.
    facts: { category: "music", address: MONTALVO_VISITOR_ADDRESS },
  },
  // Stanford explicitly tags this event PhD Defense and Everyone. Preserve
  // public eligibility and unknown admission cost; repair the arts fallback
  // for cached publication as well as the fresh adapter's format classifier.
  // https://events.stanford.edu/api/2/events/54410800154180
  {
    date: "2026-11-13",
    matches: event => !event.virtual && event.source === "Stanford Events"
      && event.url === "https://events.stanford.edu/event/phd-dissertation-defense-danielle-klinger"
      && event.title === "PhD Dissertation Defense: Danielle Klinger"
      && event.venue === "Clark Center" && event.time === "1:00 PM"
      && ["arts", "education"].includes(event.category),
    facts: { category: "education" },
  },
  // Kepler's heading drops the final o in Choo, although its speaker bio and
  // her publisher spell it correctly. The program starts with a 6:30 reception,
  // followed by the 7 PM conversation and an 8 PM signing, so 8 PM is not a
  // verified finish. Preserve revised source clocks and other appearances.
  // https://www.keplers.org/upcoming-events-internal/karen-joy-fowler
  // https://us.macmillan.com/author/yangszechoo
  // Evidence: docs/qa/2026-11-13-0407z-fact-check.md.
  {
    date: "2027-02-24",
    matches: event => !event.virtual
      && event.url === "https://www.keplers.org/upcoming-events-internal/karen-joy-fowler"
      && /^Karen Joy Fowler with Yangsze Choo?$/i.test(event.title || "")
      && event.venue === "Kepler's Books" && event.time === "6:30 PM"
      && [null, undefined, "8:00 PM"].includes(event.endTime),
    facts: { title: "Karen Joy Fowler with Yangsze Choo", endTime: null },
    copyReplacements: [[/\bYangsze Cho\b/g, "Yangsze Choo"]],
    appendAttendanceNote: "Wine reception at 6:30 PM; conversation at 7 PM; book signing at 8 PM. The organizer does not confirm a finish time.",
  },
  // This partner event at the jazz venue presents visual art, dance and poetry.
  // The exact organizer page confirms free admission, the Break Room address,
  // and seat reservations. Do not turn the venue's identity into a music claim
  // or overwrite later prices, venue changes or stronger booking notices.
  // https://sanjosejazz.org/events/illumination-a-celebration-of-youth-creativity/
  // Evidence: docs/qa/2026-11-13-0407z-fact-check.md.
  {
    date: "2026-12-12",
    matches: event => !event.virtual
      && event.url === "https://sanjosejazz.org/events/illumination-a-celebration-of-youth-creativity/"
      && event.title === "Illumination: A Celebration of Youth Creativity"
      && event.venue === "SJZ Break Room" && event.time === "5:00 PM"
      && [null, undefined, "free"].includes(event.cost) && !event.costNote
      && [null, undefined, "", "310 S. First Street, San Jose, CA 95113"].includes(event.address)
      && /\bvisual art, dance,? and poetry\b/i.test(event.description || "")
      && /\bfree\b/i.test(event.description || ""),
    facts: { category: "arts", cost: "free", address: "310 S. First Street, San Jose, CA 95113" },
    appendAttendanceNote: "The organizer asks attendees to reserve seats, with up to four seats for additional family members.",
  },
  // TAPS confirms the November 12–14 performances at 8 PM and a 100-minute
  // runtime; Localist gives this occurrence a conflicting 9:30 PM finish.
  // Keep the confirmed curtain, withhold that finish, and allow a changed
  // source clock through. This rule never creates another performance.
  // https://taps.stanford.edu/ourtown/
  // Evidence: docs/qa/2026-11-13-0007z-fact-check.md.
  {
    dateFrom: "2026-11-12", dateThrough: "2026-11-14",
    matches: event => event.url === "https://events.stanford.edu/event/our-town"
      && event.venue === "Roble Gym"
      && event.time === "8:00 PM" && event.endTime === "9:30 PM"
      && /\bno late seating\b/i.test(event.description || ""),
    facts: { endTime: null },
    appendAttendanceNote: "The calendar lists a 9:30 PM finish; Stanford TAPS lists a 100-minute runtime. Confirm the finish with the box office.",
  },
  // The organizer's exact November 21 offering charges $185 tuition plus a
  // separate $10 materials fee. Repair the sparse newsletter's incomplete
  // quote, while allowing changed prices, URLs and later occurrences through.
  // Evidence: docs/qa/2026-11-13-0007z-fact-check.md.
  {
    date: "2026-11-21",
    matches: event => /^The Magic of Drawing Workshop with Robert Dvorak$/i.test(event.title || "")
      && event.venue === "Pacific Art League"
      && /^One-day drawing workshop led by Robert Dvorak\. Cost is \$185\.$/.test(event.description || "")
      && (!event.url || event.url === "https://www.pacificartleague.org/class/?eventtemplate=1554-11-21-the-magic-of-drawing-workshop")
      && event.costNote == null,
    facts: {
      cost: "paid",
      costNote: "$185 tuition + $10 materials fee",
      url: "https://www.pacificartleague.org/class/?eventtemplate=1554-11-21-the-magic-of-drawing-workshop",
    },
    copyReplacements: [[/Cost is \$185\./g,
      "Tuition is $185, plus a $10 materials fee due to the instructor at the start of class."]],
  },
  // These exact occurrences explicitly make signup optional despite their
  // capped booking widgets. Keep stronger later availability/instruction
  // notices, and stop matching if the organizer changes that admission text.
  // Evidence: docs/qa/2026-11-12-2107z-fact-check.md.
  ...SJPL_OPTIONAL_BOOKINGS.map(([date, sourceId, wording]) => ({
    date,
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/([a-f0-9]+)\/?$/.exec(event.url || "")?.[1] === sourceId
      && new RegExp(`\\bregistration\\s+(?:is\\s+)?${wording}\\s+but\\s+not\\s+required\\b`, "i").test(sourceText(event))
      && !SJPL_FIRM_BOOKING.test(sourceText(event))
      && ![REGISTRATION_FULL, REGISTRATION_CLOSED, REGISTRATION_APPOINTMENT].includes(event.registration),
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null },
    appendAttendanceNote: `Registration is ${wording} but not required.`,
  })),
  // The reception is 5–5:30 PM, before the 5:30 PM lecture. Repair only the
  // reversed cached sentence; later accurate source copy remains intact.
  // Evidence: docs/qa/2026-11-12-1907z-fact-check.md.
  {
    date: "2026-11-12",
    url: "https://events.stanford.edu/event/eitner-lecture-with-m-d-usher-journey-to-the-west-buddhists-in-ancient-alexandria",
    copyReplacements: [[/, then head to the reception at the Stanford Archaeology Center\./g,
      ". The reception at the Stanford Archaeology Center takes place before the lecture."]],
  },
  // Full Stanford descriptions ask attendees to RSVP. Sparse retained cards
  // lose that instruction; stronger full/closed/appointment notices still win.
  // Keep the MRC source initials alongside its attendance correction because
  // only the first dated rule applies. Evidence: the November 12 audit above.
  {
    date: "2026-11-12",
    url: "https://events.stanford.edu/event/mrc-public-lecture-tadashi-tokieda",
    facts: { title: "MRC Public Lecture: Tadashi Tokieda", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Please RSVP to attend.",
  },
  {
    date: "2026-11-12",
    url: "https://events.stanford.edu/event/what-is-a-public-intellectual-today-alexis-madrigal",
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Please RSVP to attend.",
  },
  {
    date: "2026-11-12",
    url: "https://events.stanford.edu/event/shop-smart-eat-well-budget-friendly-grocery-tips-meal-ideas-and-label-reading-strategies",
    copyReplacements: [[/\bCdces\b/g, "CDCES"]],
  },
  // Both the museum's calendar and its exhibit page confirm November 21
  // through January 10. The calendar range is authoritative when present.
  // https://www.cdm.org/calendar/
  // https://www.cdm.org/event/iceless-skating-rink/2026-11-21/
  {
    dateFrom: "2026-11-21", dateThrough: "2027-01-10",
    matches: event => (event.startDate || event.date) === "2026-11-21"
      && /^(?:Sock Skating at the Children's Discovery Museum|Iceless Skating Rink)$/i.test(event.title || "")
      && /^Children's Discovery Museum(?: of San Jose)?(?:,|$)/i.test(event.venue || ""),
    facts: event => ({
      title: "Iceless Skating Rink",
      url: "https://www.cdm.org/event/iceless-skating-rink/2026-11-21/",
      venue: "Children's Discovery Museum, Traveling Exhibit Hall",
      address: "180 Woz Way, San Jose, CA 95110",
      ongoing: true, startDate: "2026-11-21",
      endDate: event.source === "Children's Discovery Museum" && event.endDate ? event.endDate : "2027-01-10",
      time: null, endTime: null, cost: "paid", costNote: "Included with museum admission",
      description: "The rink is next to TapeScape in the Traveling Exhibit Hall and is open during museum hours.",
      blurb: "Skate in socks at the Children's Discovery Museum's indoor iceless rink.",
    }),
  },
  // The museum lists 9:30 AM doors and a first ball drop at noon. The
  // December 17 newsletter calls this a party and adds performer details.
  {
    date: "2026-12-31", title: /^Noon Year['’]s Eve(?: Celebration)?$/i,
    venue: /^Children's Discovery Museum(?: of San Jose)?(?:,|$)/i,
    url: "https://www.cdm.org/event/noon-years-eve/",
    facts: event => ({
      url: "https://www.cdm.org/event/noon-years-eve/",
      time: "12:00 PM", endTime: null, cost: "paid", kidFriendly: true,
      ...(/Choo Choo Soul/.test(event.description || "") ? {} : {
        description: "Ring in the new year at the Children's Discovery Museum with ball drops at noon, 1 PM, and 2 PM.",
        blurb: "Ring in the new year at the Children's Discovery Museum with ball drops at noon, 1 PM, and 2 PM.",
      }),
    }),
    appendAttendanceNote: "Doors open at 9:30 AM. Buy museum admission through the event page.",
  },
  // The museum's January 9 detail confirms the hours. The old calendar
  // snapshot assumed paid admission even though the card gives no price.
  // https://www.cdm.org/event/el-dia-de-los-tres-reyes-magos/
  // https://www.cdm.org/celebrate/
  {
    date: "2027-01-09", title: /^El Día de los Tres Reyes Magos$/i,
    venue: /^Children's Discovery Museum(?: of San Jose)?(?:,|$)/i,
    facts: {
      url: "https://www.cdm.org/event/el-dia-de-los-tres-reyes-magos/",
      time: "10:00 AM", endTime: "3:30 PM", cost: null, kidFriendly: true,
      description: "Celebrate Three Kings Day with live singing and dancing, hands-on art, a Three Kings meet-and-greet, and a Rosca de Reyes tasting.",
      blurb: "Celebrate Three Kings Day with live singing and dancing, hands-on art, a Three Kings meet-and-greet, and a Rosca de Reyes tasting.",
    },
  },
  // The museum calendar shows the date. The event detail supplies the hours.
  // https://www.cdm.org/event/lunar-new-year/
  {
    date: "2027-01-30", title: /^Lunar New Year$/,
    venue: /^Children's Discovery Museum of San Jose(?:,|$)/i,
    url: "https://www.cdm.org/event/lunar-new-year/",
    facts: {
      time: "10:00 AM", endTime: "3:30 PM", cost: null, kidFriendly: true,
      description: "Children and families can explore Chinese and Vietnamese Lunar New Year traditions through live performances and hands-on activities.",
      blurb: "Children and families can explore Chinese and Vietnamese Lunar New Year traditions through live performances and hands-on activities.",
    },
  },
  // The museum rescheduled Nowruz and extended it by an hour. Correct
  // the old snapshot too so the retired March 20 URL finds its successor.
  // https://www.cdm.org/calendar/
  {
    date: "2027-03-20",
    url: "https://www.cdm.org/event/nowruz/",
    facts: { date: "2027-03-27", displayDate: "Sat, Mar 27", time: "10:00 AM", endTime: "3:00 PM" },
  },
  {
    date: "2027-03-27",
    url: "https://www.cdm.org/event/nowruz/",
    facts: event => !event.time || event.time === "10:00 AM"
      ? { time: "10:00 AM", endTime: event.endTime ?? "3:00 PM" }
      : {},
  },
  // The campus calendar supplies the free admission and exact occurrence.
  // Stanford Medicine's own invitation supplies the audience and RSVP details.
  // https://med.stanford.edu/anatomy/donate/agp-memorial-service.html
  {
    date: "2026-11-19",
    url: "https://events.stanford.edu/event/anatomical-gift-program-donor-memorial-service",
    facts: {
      cost: "free",
      description: "Stanford Medicine holds a memorial service to honor donors to its Anatomical Gift Program.",
      blurb: "Stanford Medicine invites donor families to a memorial service at Memorial Church.",
    },
    appendAttendanceNote: "Stanford Medicine asks donor families to RSVP. Doors open at 5:30 PM.",
  },
  // The venue's introduction uses the stage spelling for his surname.
  {
    date: "2027-02-05",
    url: "https://www.sanjose.org/theaters/events/mojo-brookzz-outta-pocket-tour",
    copyReplacements: [MOJO_FULL_NAME],
  },
  // Each ticket page confirms a separate showtime. Only annotate live rows
  // that still match so a moved or canceled show never acquires stale evidence.
  ...[["7:00 PM", "1C006553991FB623"], ["9:45 PM", "1C0065677CAD3FF8"]].map(([time, ticketId]) => {
    const url = `https://www.ticketmaster.com/mojo-brookzz-outta-pocket-tour-san-jose-california-02-05-2027/event/${ticketId}`;
    const date = "2027-02-05";
    return {
      date,
      matches: event => event.source === "Ticketmaster" && event.venue === "San Jose Civic"
        && event.url === url && event.time === time,
      copyReplacements: [MOJO_FULL_NAME],
      facts: {
        address: "135 West San Carlos Street, San Jose, CA 95113",
        occurrenceEvidence: { kind: "first-party-occurrence-page", sourceUrl: url, date, time },
      },
    };
  }),
  {
    date: "2027-02-06",
    url: "https://www.sanjose.org/theaters/events/2026-27-wayv-concert-tour-born-way-usa",
    copyReplacements: [[/\bWay V\b/g, "WayV"]],
  },
  // Career Pathways is a museum program. The event's ticket link goes to
  // regular museum admission for December 13.
  // https://www.cdm.org/event/career-pathways/
  {
    date: "2026-12-13",
    url: "https://www.cdm.org/event/career-pathways/",
    facts: { cost: "paid", costNote: "Included with museum admission." },
  },
  // The December 10 and 17 newsletters call the same discount "Ugly
  // Sweater Day" and "Festive Sweater Day". The $2 is a discount only.
  // https://www.cdm.org/recurring-event/discover-the-holidays-at-the-purple-museum/
  {
    date: "2026-12-18",
    matches: event => /^(?:Ugly|Festive) Sweater Day\b/i.test(event.title || "")
      && event.url === "https://www.cdm.org/recurring-event/discover-the-holidays-at-the-purple-museum/",
    facts: { cost: "paid", costNote: "Museum admission required.", kidFriendly: true },
  },
  // The museum lists the youth robotics team from 10 AM to noon and links
  // to paid admission. Preserve both calendar flags on the newsletter copy.
  // https://www.cdm.org/hours-pricing/
  {
    date: "2026-12-19", url: "https://www.cdm.org/event/orbital-escape-robotics/",
    facts: { cost: "paid", kidFriendly: true },
  },
  // Midpen links this occurrence to a sold-out reservation page.
  // https://www.eventbrite.com/e/tails-twilight-trails-tickets-2003511658303
  {
    date: "2026-12-13",
    url: "https://www.openspace.org/events/guided-activities/tails-twilight-trails-4",
    facts: {
      registration: REGISTRATION_FULL,
      attendanceNote: "The organizer's reservation page lists this hike as sold out.",
    },
  },
  // The museum now has a dedicated page for the December 13 calendar listing.
  // https://www.cdm.org/event/team-quixilver-robotics/
  {
    date: "2026-12-13",
    matches: event => event.source === "Children's Discovery Museum"
      && event.title === "Team Quixilver Robotics" && event.url === "https://www.cdm.org/calendar/",
    facts: {
      url: "https://www.cdm.org/event/team-quixilver-robotics/",
      description: "Meet the students of FTC Robotics Team Quixilver 8404, see their competition robot in action, and try driving it.",
      blurb: "See Team Quixilver's competition robot in action. Kids can take a turn driving it.",
    },
  },
  // The exact November 12 museum email confirms December 13 but no clock.
  // The retained public calendar's 10 AM Quixilver session is November 14,
  // which cannot establish December's start. Do not reuse the backfill cache.
  // Stop matching if a later source body actually supplies the missing time.
  // Evidence: docs/qa/2026-11-12-1907z-fact-check.md.
  {
    date: "2026-12-13",
    matches: event => /^Robotics Demonstration with Team Quixilver$/i.test(event?.title || "")
      && /^Children's Discovery Museum of San Jose(?:,|$)/i.test(event?.venue || "")
      && /\bnewsletter gives no (?:start )?time\b/i.test(event?.description || ""),
    facts: { time: null, endTime: null, blurb: null, attendanceStatus: "needs-confirmation" },
    appendAttendanceNote: "Demonstration time is unconfirmed. Check the activity schedule with Children's Discovery Museum before going.",
  },
  // Both newsletter descriptions invite kids to drive the robot. The museum
  // lists 10 AM to noon. The December 10 extraction used 2 PM, the start
  // of a separate career fair. Leave untimed excerpts to the guard above.
  // https://www.cdm.org/event/team-quixilver-robotics/
  // https://www.cdm.org/calendar/
  {
    date: "2026-12-13",
    matches: event => event.title === "Robotics Demonstration with Team Quixilver"
      && event.url === "https://www.cdm.org/event/team-quixilver-robotics/",
    facts: event => ({
      kidFriendly: true,
      ...(event.time === "10:00 AM" && event.endTime === "2:00 PM" ? { endTime: "12:00 PM" } : {}),
    }),
  },
  // The same TicketWeb occurrence reappeared through a sparse newsletter
  // after the Ticketmaster adapter aged it out. Preserve its exact retained
  // age/entry terms without carrying forward a price or booking state.
  // Evidence: docs/qa/2026-11-12-0507z-fact-check.md.
  {
    date: "2026-11-11",
    matches: event => /^https:\/\/www\.ticketweb\.com\/event\/open-mic-at-the-san-san-jose-improv-tickets\/14054294(?:[/?#]|$)/.test(event?.url || "")
      // Our own retained note must not disable the correction when a later
      // refresh reclassifies the sparse description. Other source terms still
      // take precedence, including terms appended after this exact note.
      && !/\b(?:ages?\s+\d+|minimum|all ages)\b|\b\d+\s*\+/i.test(sourceText({
        ...event, attendanceNote: (event?.attendanceNote || "").replace(OPEN_MIC_ENTRY_NOTE, ""),
      })),
    facts: { audienceAge: "adult", kidFriendly: false },
    appendAttendanceNote: OPEN_MIC_ENTRY_NOTE,
  },
  // The organizer calls this a family tradition and explicitly welcomes youth.
  // Its newsletter excerpt omits "family", so keyword inference misses it.
  // Keep the organizer's general admission and free-entry terms on the card.
  // https://www.numulosgatos.org/events/festive2026
  // https://www.eventbrite.com/e/festive-night-at-the-museum-tickets-1993945085426
  // Evidence: docs/qa/2026-11-12-0507z-fact-check.md.
  {
    date: "2026-12-11",
    url: "https://www.numulosgatos.org/events/festive2026",
    facts: event => ({
      address: event.address && event.address !== event.venue
        ? event.address : "106 E. Main St., Los Gatos, CA 95030",
      kidFriendly: true, cost: "low", costNote: NUMU_FESTIVE_NIGHT_ADMISSION,
    }),
    copyReplacements: [
      [/\$5 through December 10 and \$10 on December 11\. Free for NUMU members, Los Gatos residents, and guests under 18\.(?: (?=\$5 general admission))?/, ""],
      [/\s+Admission is \$5 through Dec 10 and \$10 day-of(?:; always free|, and free) for NUMU members, Los Gatos residents, and youth under 18\./, ""],
    ],
    appendAttendanceNote: NUMU_FESTIVE_NIGHT_ADMISSION,
  },
  // This is the named poets' spoken-word performance, not a civic gathering.
  // Protect either newsletter identity and retained/cached copies alike.
  // November 12: the organizer now reports full capacity and offers ticket-
  // release notifications. A sparse newsletter must retain that availability.
  // https://live.stanford.edu/events/26-27season/studio/poetry-live
  // Evidence: docs/qa/2026-11-12-1107z-fact-check.md.
  {
    date: "2027-01-14",
    url: "https://live.stanford.edu/events/26-27season/studio/poetry-live",
    facts: { category: "arts", registration: REGISTRATION_FULL },
    appendAttendanceNote: "Currently at capacity. Sign up with the organizer to be notified when tickets are released.",
  },
  // San Jose Jazz describes the opening set of this concert. Both pages link
  // to Hammer's ticket event 198572. Give both copies the same occurrence URL
  // so calendar dedup and the retired permalink resolve to the full concert.
  // The partner's linked checkout returned Page Not Found on November 30.
  // https://sanjosejazz.org/events/cool-yule-hsas/
  {
    date: "2026-12-01",
    url: COOL_YULE_URL,
    aliasUrls: ["https://sanjosejazz.org/events/cool-yule-hsas/"],
    facts: {
      title: "Hammer Presents Cool Yule 2026",
      url: COOL_YULE_URL,
      category: "music",
      venue: "Hammer Theatre Center, Sobrato Auditorium",
      address: "101 Paseo de San Antonio, San Jose, CA 95113",
      description: "The San José State University Jazz Orchestra plays holiday favorites after an opening set by the San Jose Jazz High School All Stars.",
      blurb: "Hear the SJSU Jazz Orchestra and San Jose Jazz High School All Stars play holiday classics. Check ticket availability with the Hammer Theatre box office.",
    },
    appendAttendanceNote: "This is a ticketed performance. Check availability with the Hammer Theatre box office.",
  },
  // Preserve verified entry conditions on retained cards whose truncated
  // descriptions omit them. Later full/closed booking notices still win.
  // Sources: exact Stanford Localist records and current organizer pages.
  // Evidence: docs/qa/2026-11-11-2307z-fact-check.md.
  {
    date: "2026-11-12",
    url: "https://events.stanford.edu/event/open-wide-the-doors-the-prison-memoirs-of-mahvash-sabet",
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Register for Zoom link.",
  },
  {
    date: "2026-11-12",
    url: "https://events.stanford.edu/event/book-talk-changing-gender",
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "RSVP to receive the event location.",
  },
  {
    date: "2026-11-12",
    url: "https://events.stanford.edu/event/wu-tsai-human-performance-alliance-research-symposium-2026",
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Stanford and Alliance community members need an access code to register. Other attendees must apply and be accepted.",
  },
  // SIR expands to Special Intensive Revision in the publisher's own body.
  // A global Sir -> SIR rule would damage the honorific on unrelated titles.
  {
    date: "2026-11-12",
    url: "https://events.stanford.edu/event/the-battle-for-a-free-ballot-sir-the-election-commission-and-the-future-of-indian-democracy",
    facts: { title: "The Battle for a Free Ballot: SIR, the Election Commission, and the Future of Indian Democracy" },
  },
  // Localist's May–November series bounds turned this scheduled tour into a
  // clock-free exhibit on November 11. The current page and exact API instance
  // agree on November 12, 4–4:30 PM. Repair retained copies as well as ingestion;
  // these bounds never create another tour or override later booking notices.
  // Evidence: docs/qa/2026-11-11-1907z-fact-check.md.
  {
    dateFrom: "2026-11-11", dateThrough: "2026-11-12",
    matches: event => event.source === "Stanford Events"
      && event.url === "https://events.stanford.edu/event/copy-of-fulltour-denning-house-home-to-knight-hennessy-scholars"
      && event.title === "Tour Denning House, home to Knight-Hennessy Scholars"
      && event.venue === "Denning House"
      && ((event.date === "2026-11-11" && event.ongoing === true && !event.time)
        || (event.date === "2026-11-12" && event.time === "4:00 PM")),
    facts: {
      id: "stanford-52825303977410-2026-11-12",
      date: "2026-11-12", displayDate: "Thu, Nov 12",
      time: "4:00 PM", endTime: "4:30 PM", ongoing: false,
      cost: "free", registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Registration is required; tour size is limited.",
  },
  // The Stanford newsletter names this local away game but omits its venue
  // and link. SCU's season schedule links this exact organizer ticket page,
  // which confirms Leavey Event Center, its address, and paid admission.
  // Preserve the unknown finish and never project this onto another game.
  // Evidence: docs/qa/2026-11-11-1907z-fact-check.md.
  {
    date: "2026-11-13",
    matches: event => event.source === "City Newsletter"
      && event.title === "Stanford Women's Basketball at Santa Clara"
      && event.city === "santa-clara" && event.time === "7:00 PM"
      && (!event.venue || event.venue === "Leavey Event Center")
      && (!event.url || /^https:\/\/scubroncos\.scu\.edu\/events?\/santa-clara-womens-basketball-vs-stanford-7almkx\/?$/.test(event.url)),
    facts: {
      venue: "Leavey Event Center",
      address: "500 El Camino Real, Santa Clara, CA 95053",
      url: "https://scubroncos.scu.edu/event/santa-clara-womens-basketball-vs-stanford-7almkx",
      cost: "paid",
    },
  },
  // The organizer's Event schema gives the November 17 game a 9 PM finish.
  // The RSS has no finish; do not project this time onto another game.
  // Evidence: docs/qa/2026-11-11-0507z-fact-check.md.
  {
    date: "2026-11-17",
    matches: event => event.source === "Santa Clara University"
      && event.url === "https://events.scu.edu/bronco-athletics/event/525257-santa-clara-university-womens-basketball-vs-gcu-"
      && event.venue === "Leavey Event Center" && event.time === "7:00 PM",
    facts: { endTime: "9:00 PM" },
  },
  // These library listings explicitly allow drop-ins when space permits.
  // Keep each correction tied to its dated occurrence and current copy.
  // Evidence: docs/qa/2026-11-11-0207z-fact-check.md and
  // https://sjpl.bibliocommons.com/v2/events/6920f0bad6833e76917eb5ea
  ...[
    ["2026-11-14", "6920f111c313c23700e355a9", "1 on 1 Tech Assistance (In-Person)", "Rose Garden Library",
      /\bappointments are highly encouraged\b/i, /\bdrop-ins can be taken\b/i],
    [
      "2026-11-19", "6920f0bad6833e76917eb5ea", "1 on 1 Tech Assistance / Asistencia tecnológica", "Rose Garden Library",
      /\bappointments are (?:highly encouraged|strongly recommended)\b/i,
      /\bdrop-ins (?:can be taken\b[^.]*\bif times|are welcome\b[^.]*\bwhen slots) are available\b/i,
      [[
        "Sessions are 30 minutes and appointments are highly encouraged, though drop-ins can be taken on a first-come, first-served basis if times are available.",
        "Sessions last 30 minutes, and appointments are strongly recommended. Drop-ins are welcome on a first-come, first-served basis when slots are available.",
      ]],
    ],
    // The signup panel says registration is required. Only clear that flag when
    // the branch both recommends appointments and allows conditional walk-ins.
    // https://sjpl.bibliocommons.com/v2/events/6920f0bad6833e76917eb5ee
    // https://sjpl.bibliocommons.com/v2/events/6920f111c313c23700e355af
    ...[
      ["2026-12-03", "6920f0bad6833e76917eb5ec", "1 on 1 Tech Assistance / Asistencia tecnológica"],
      ["2026-12-10", "6920f0bad6833e76917eb5ed", "1 on 1 Tech Assistance / Asistencia tecnológica"],
      ["2026-12-12", "6920f111c313c23700e355ad", "1 on 1 Tech Assistance (In-Person)"],
      ["2026-12-17", "6920f0bad6833e76917eb5ee", "1 on 1 Tech Assistance / Asistencia tecnológica"],
      ["2026-12-26", "6920f111c313c23700e355af", "1 on 1 Tech Assistance (In-Person)"],
      ["2027-01-02", "6ae3965e29c3d600333362c0", "1 on 1 Tech Assistance (In-Person)"],
    ].map(([date, id, title]) => [date, id, title, "Rose Garden Library",
      /\bappointments are (?:highly|strongly) encouraged\b/i,
      /\bdrop-ins (?:can be taken\b[^.!?]*\bif times|are welcome\b[^.!?]*\bwhen slots) are available\b/i]),
    // https://sjpl.bibliocommons.com/v2/events/6b0f0d0f2c76170041d02b52
    ["2026-12-17", "6b0f0d0f2c76170041d02b52", "Make an Ocean in a Jar", "East SJ Carnegie Library",
      /\bregistration is recommended\b/i, /\bwalk-ins are welcome if there is space\b/i,
      undefined, "Registration is recommended, but walk-ins are welcome if there is space."],
    ["2026-11-14", "6ab6f970129d8e0031f52185", "Holiday Bath Bombs", "East SJ Carnegie Library",
      /\bregistration is recommended\b/i, /\bwalk-ins are welcome\b/i],
  ].map(([date, sourceId, title, venue, optional, walkIn, copyReplacements, appendAttendanceNote]) => ({
    date,
    matches: event => [
      `https://sjpl.bibliocommons.com/events/${sourceId}`,
      `https://sjpl.bibliocommons.com/v2/events/${sourceId}`,
    ].includes(event.url)
      && event.title?.replace(/^1-on-1\b/, "1 on 1") === title && event.venue === venue
      && optional.test(event.description || "") && walkIn.test(event.description || "")
      && !declaredRegistrationAvailability(event.description) && !declaredRegistrationAvailability(event.attendanceNote)
      && !/\b(?:registration|appointments?)\s+(?:(?:is|are)\s+)?(?:now\s+)?(?:required|mandatory)\b|\b(?:by\s+)?appointment\s+only\b|\bno\s+(?:walk|drop)[- ]ins\b/i
        .test([event.description, event.attendanceNote].join(" "))
      && ![REGISTRATION_FULL, REGISTRATION_CLOSED, REGISTRATION_APPOINTMENT].includes(event.registration),
    // The live page explicitly permits walk-ups. A form's closing instant
    // cannot later close that admission path; preserve full/closed notices.
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null },
    copyReplacements, appendAttendanceNote,
  })),
  {
    date: "2026-11-12",
    matches: event => event.url === "https://improv.com/sanjose/event/rohan+joshi%3a+getting+there/14842703/"
      && event.title === "Rohan Joshi: Getting There" && event.venue === "San Jose Improv",
    facts: { cost: "paid", registration: REGISTRATION_FULL },
    appendAttendanceNote: "Sold out. The organizer offers a waitlist.",
  },
  {
    date: "2026-11-22",
    matches: event => event.url === "https://gostanford.com/promotions/womens-volleyball-promotions"
      && event.title === "Stanford Women's Volleyball vs. Boston College & Cooler Bag Giveaway"
      && event.venue === "Maples Pavilion" && event.time === "12:00 PM",
    facts: {
      address: "655 Campus Drive, Stanford, CA 94305",
      cost: "paid",
      occurrenceEvidence: {
        kind: "first-party-occurrence-page",
        sourceUrl: "https://gostanford.com/promotions/womens-volleyball-promotions",
        date: "2026-11-22",
        time: "12:00 PM",
      },
      description: "Stanford hosts Boston College at noon. Early arrivals can receive a Cardinal cooler bag while supplies last.",
      blurb: "Watch Stanford host Boston College at Maples Pavilion; the cooler bag giveaway is for early arrivals while supplies last.",
    },
  },
  {
    date: "2026-11-22",
    url: "https://gostanford.com/news/2026/11/19/card-cowboys-clash-in-maples",
    facts: event => event.venue === "Maples Pavilion" && event.time === "5:00 PM" ? {
      address: "655 Campus Drive, Stanford, CA 94305",
      cost: "paid",
      occurrenceEvidence: { kind: "first-party-occurrence-page", sourceUrl: event.url, date: event.date, time: event.time },
    } : {},
  },
  {
    // The museum lists $40 member admission and $50 nonmember admission beginning November 28.
    date: "2026-12-04",
    url: "https://www.tritonmuseum.org/courses/create-with-the-curator-paint-night-at-the-triton",
    aliasUrls: [
      "https://www.eventbrite.com/e/create-with-the-curator-paint-night-at-the-triton-tickets-2004685415041",
      "https://www.eventbrite.com/e/create-with-the-curator-paint-night-at-the-triton-tickets-2004685415041?aff=oddtdtcreator",
    ],
    facts: {
      url: "https://www.tritonmuseum.org/courses/create-with-the-curator-paint-night-at-the-triton",
      venue: "Triton Museum of Art",
      address: "1505 Warburton Avenue, Santa Clara, CA 95050",
      cost: "paid",
      costNote: "$40 members · $50 nonmembers after Nov 27",
      registration: REGISTRATION_REQUIRED,
    },
    copyReplacements: [[
      /Tickets are \$40[-–]\$50 and sales end December 3 or when sold out\./i,
      "Starting November 28, tickets cost $40 for museum members and $50 for nonmembers. Sales end December 3 or when tickets sell out.",
    ]],
  },
  {
    // Stanford's game-specific ticket page confirms paid admission and the venue address.
    date: "2026-11-29",
    url: "https://tickets.gostanford.com/events/mens-basketball-vs-portland-pzvvw2",
    facts: { cost: "paid", address: "655 Campus Drive, Stanford, CA 94305" },
  },
  {
    // SCU's calendar links its registration form as the online event location.
    date: "2026-12-18",
    url: "https://events.scu.edu/school-of-education-and-counseling/event/521799-new-ma-in-social-impact-leadership-informational-sess",
    aliasUrls: ["https://slate.scu.edu/register/?id=199100ed-053c-4778-bade-bfb6f771e217"],
    facts: {
      category: "education",
      url: "https://slate.scu.edu/register/?id=199100ed-053c-4778-bade-bfb6f771e217",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Register with Santa Clara University to attend online.",
  },
  // The venues and their ticket calendars confirm these exact showtimes.
  // https://www.ticketmaster.com/the-ritz-tickets-san-jose/venue/342544
  // https://sjbarracuda.com/schedule/home
  // https://improv.com/sanjose/comic/godfrey/
  // https://improv.com/sanjose/calendar/
  // https://broadwaysanjose.com/shows/the-bodyguard/
  ...[
    {
      date: "2027-01-30", time: "6:00 PM", venue: "Tech CU Arena",
      url: "https://www.ticketmaster.com/san-jose-barracuda-vs-ontario-reign-san-jose-california-01-30-2027/event/1C00650495EEB7B5",
    },
    {
      date: "2027-02-05", time: "7:00 PM", venue: "Tech CU Arena",
      url: "https://www.ticketmaster.com/san-jose-barracuda-vs-chicago-wolves-san-jose-california-02-05-2027/event/1C00650495F3B7C6",
    },
    {
      date: "2027-01-30", time: "8:00 PM", venue: "The Ritz",
      url: "https://www.ticketweb.com/event/kawaii-rave-the-ritz-tickets/14409774",
    },
    ...[["7:00 PM", "14893773"], ["9:30 PM", "14893783"]].map(([time, ticketId]) => ({
      date: "2027-01-30", time, venue: "San Jose Improv",
      url: `https://www.ticketweb.com/event/godfrey-san-jose-improv-tickets/${ticketId}`,
    })),
    {
      date: "2027-01-31", time: "6:00 PM", venue: "San Jose Improv",
      url: "https://www.ticketweb.com/event/eric-eaton-san-jose-improv-tickets/15025873",
    },
    {
      date: "2027-02-03", time: "8:00 PM", venue: "San Jose Improv",
      url: "https://www.ticketweb.com/event/los-resolvedores-en-espaol-san-jose-improv-tickets/14268594",
    },
    {
      date: "2027-02-04", time: "8:00 PM", venue: "San Jose Improv",
      url: "https://www.ticketweb.com/event/shawn-chidiac-laughing-in-translation-san-jose-improv-tickets/14839683",
    },
    // The venue's ticket calendar and the comedian's box office list both runs.
    // https://www.ticketmaster.com/the-ritz-tickets-san-jose/venue/342544
    // https://improv.com/sanjose/event/danny%2Bgonzalez%2B%26%2Bfriends/14294064/
    {
      date: "2027-02-06", time: "9:00 PM", venue: "The Ritz",
      url: "https://www.ticketweb.com/event/shrek-rave-the-ritz-tickets/15059553",
    },
    {
      date: "2027-02-06", time: "7:00 PM", venue: "San Jose Improv",
      url: "https://www.ticketweb.com/event/danny-gonzalez-friends-san-jose-improv-tickets/14294064",
      appendAttendanceNote: "Waitlist only when checked November 27. See San Jose Improv for current availability.",
    },
    // Ticketmaster Discovery confirms all three showtimes. The venue and
    // promoter listings also confirm the February 26 dates.
    // https://www.sapcenter.com/events/detail/disney-on-ice-presents-jump-in
    // https://improv.com/sanjose/comic/brad%2Bwilliams/
    // https://ra.co/events/2587873
    {
      date: "2027-02-26", time: "7:00 PM", venue: "SAP Center at San Jose",
      url: "https://www.ticketmaster.com/disney-on-ice-presents-jump-in-san-jose-california-02-26-2027/event/1C006546AFA486F7",
    },
    // The venue and the individual ticket page both list the Saturday matinee.
    {
      date: "2027-02-27", time: "11:00 AM", venue: "SAP Center at San Jose",
      url: "https://www.ticketmaster.com/disney-on-ice-presents-jump-in-san-jose-california-02-27-2027/event/1C006546AFAA872C",
    },
    {
      date: "2027-02-26", time: "7:00 PM", venue: "San Jose Improv",
      url: "https://www.ticketweb.com/event/brad-williams-san-jose-improv-tickets/14939983",
    },
    {
      date: "2027-02-26", time: "9:00 PM", venue: "The Ritz",
      url: "https://www.ticketweb.com/event/daft-punk-night-the-ritz-tickets/14451984",
    },
    ...[
      ["02", "7:30 PM", "1C00651FC9A068FC"],
      ["03", "7:30 PM", "1C00651FC9A6691B"],
      ["04", "7:30 PM", "1C00651FC9AA693C"],
      ["05", "7:30 PM", "1C00651FC9B06956"],
      ["06", "2:00 PM", "1C00651FC9B56977"],
      ["06", "7:30 PM", "1C00651FC9BB6997"],
      ["07", "1:00 PM", "1C00651FC9C069B8"],
      ["07", "6:30 PM", "1C00651FC9C669CE"],
    ].map(([day, time, ticketId]) => ({
      date: `2027-02-${day}`,
      time,
      venue: "San Jose Center for the Performing Arts",
      url: `https://www.ticketmaster.com/the-bodyguard-touring-san-jose-california-02-${day}-2027/event/${ticketId}`,
      appendAttendanceNote: day === "04"
        ? "Closed captioning is listed for this performance. Recommended for ages 13 and up."
        : "Recommended for ages 13 and up.",
    })),
  ].map(({ date, time, venue, url, appendAttendanceNote }) => ({
    date,
    matches: event => event.source === "Ticketmaster" && event.venue === venue
      && event.url === url && event.time === time,
    facts: { occurrenceEvidence: { kind: "first-party-occurrence-page", sourceUrl: url, date, time } },
    appendAttendanceNote,
  })),
  // The official ticket guide marked all Friday and multiday passes sold out on
  // November 26. Saturday VIP still links to the ticket shop.
  ...[
    ["2026-11-25", "tm-Z7r9jZ1AAA_js", "Zeds Dead and Levity"],
    ["2026-11-27", "tm-Z7r9jZ1AAA_jS", "SLANDER and Seven Lions",
      "As of November 26, all passes for Friday were sold out.", { registration: REGISTRATION_FULL }],
    ["2026-11-28", "tm-Z7r9jZ1AAAb0x", "Crankdat and Wooli",
      "As of November 26, Saturday general admission and multiday passes were sold out. Check the official ticket guide for Saturday VIP."],
  ].map(([date, id, headliners, ticketNote, availability]) => ({
    date, id,
    facts: {
      category: "music", cost: "paid", address: "150 W San Carlos St, San Jose, CA 95113",
      url: "https://givethanksfestival.com/tickets", audienceAge: "adult", kidFriendly: false,
      description: `${headliners} headline this night of the electronic music festival. It runs from 6 PM to 1 AM the next morning.`,
      blurb: `Hear ${headliners} at the Give Thanks electronic music festival.`,
      ...availability,
    },
    appendAttendanceNote: ticketNote
      ? `${ticketNote} General admission is 18+ and VIP is 21+.`
      : "General admission is 18+ and VIP is 21+. Check the official ticket guide for current availability.",
    copyReplacements: ticketNote ? [
      [/Friday single-day and two-day passes are sold out\. Check the official ticket guide for three-day passes\. General admission is 18\+ and VIP is 21\+\.\s*/g, ""],
      [/As of November 22, Saturday single-day general admission and two-day passes were sold out\. Check the official ticket guide for Saturday VIP and three-day passes\. General admission is 18\+ and VIP is 21\+\.\s*/g, ""],
      [/General admission is 18\+ and VIP is 21\+\. Check the official ticket guide for current availability\.\s*/g, ""],
    ] : [],
  })),
  {
    date: "2026-12-05",
    id: "inbound-4d1669b803d2439d",
    aliasUrls: ["https://www.jamsj.org/upcoming-events/kampai2026"],
    facts: {
      url: "https://www.jamsj.org/upcoming-events/kampai2026",
      // The museum's linked ticket form lists general and member prices.
      costNote: "$115 general; $100 for JAMsj or Yu-Ai Kai members",
      registration: REGISTRATION_REQUIRED,
      category: "food", cost: "paid", audienceAge: "adult", kidFriendly: false,
    },
    appendAttendanceNote: "Ages 21 and up. Tickets required. Space is limited.",
  },
  {
    date: "2026-12-09",
    url: "https://computerhistory.org/events/20-20-vision-is-this-the-moment-for-smart-glasses/",
    facts: {
      category: "education",
      cost: "free",
      endTime: "8:15 PM",
      description: "Product leaders from Meta, Google, and Applied Materials discuss smart glasses, including advances in hardware and AI and the privacy questions raised by wearable cameras.",
      blurb: "Hear product leaders from Meta, Google, and Applied Materials discuss how smart glasses work and what they mean for privacy.",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Register for the 7 PM program through the museum. The 6 PM reception is for members.",
  },
  {
    date: "2026-11-20",
    url: "https://events.stanford.edu/event/reflect-write-create",
    facts: {
      cost: "paid",
      costNote: "$40",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Register through Stanford Healthy Living for the live online class.",
  },
  {
    dateFrom: "2026-10-15",
    dateThrough: "2026-12-04",
    url: "https://events.stanford.edu/event/never-gonna-give-you-up",
    facts: {
      cost: "free",
      description: "Exhibition of a mobile sculpture that brings people together through singing and storytelling. Find it in the Miller Discussion Room and Vitrine Gallery of the McMurtry Building.",
      blurb: "See an exhibition about a mobile sculpture and the stories and songs it gathers.",
    },
  },
  {
    date: "2026-12-12",
    matches: event => /^https:\/\/sccl\.bibliocommons\.com\/(?:v2\/)?events\/6afe8547e4f7a1002c08ec05\/?$/.test(event.url || "")
      && /limited to the first 100 families/i.test(event.description || ""),
    appendAttendanceNote: "Space for 100 families in Room 101, with up to two adults per family. Bring a mat or blanket.",
  },
  // The West Valley series gives walk-ins any space left after registrants.
  // The same November 23 online cutoff appears on all three class pages.
  ...[
    ["2026-11-23", "6aa99b716059b704112aac37"],
    ["2026-11-24", "6abc19e7035faf0033d92bf0"],
    ["2026-11-25", "6abc19e7035faf0033d92bf1"],
  ].map(([date, id]) => ({
    date,
    matches: event => ["events", "v2/events"].some(path => event.url?.replace(/\/$/, "") === `https://sjpl.bibliocommons.com/${path}/${id}`)
      && /registration recommended/i.test(event.description || "") && /followed by walk-ins/i.test(event.description || "")
      && !/\b(?:no walk-ins|registration is required)\b/i.test(event.description || ""),
    facts: event => [REGISTRATION_FULL, REGISTRATION_APPOINTMENT].includes(event.registration)
      || (event.registration === REGISTRATION_CLOSED && event.registrationClosesBy !== "2026-11-23T18:00:00.000Z")
      ? {} : { registration: REGISTRATION_NONE, registrationClosesBy: null },
    appendAttendanceNote: "The library gives registered participants priority and then takes walk-ins if space remains. The three-day series is for ages 12 to 14.",
  })),
  // Each Edenvale page lists the full series and the same mandatory sign-in.
  ...[
    ["2026-11-23", "6ac02726e06996003a80e844", "Try Buzz Off, a free STEM activity for ages 8–12."],
    ["2026-11-24", "6ac02726e06996003a80e845", "Explore hovercrafts in this free STEM session for ages 8–12."],
    ["2026-11-25", "6ac02726e06996003a80e846", "Try stop-motion animation in this free STEM session for ages 8–12."],
  ].map(([date, id, blurb]) => ({
    date,
    url: `https://sjpl.bibliocommons.com/events/${id}`,
    aliasUrls: [`https://sjpl.bibliocommons.com/v2/events/${id}`],
    facts: { blurb },
    appendAttendanceNote: "Space is limited. Everyone must sign in at the information desk starting 30 minutes before the program.",
  })),
  // The November 25 listing confirms same-day, in-person sign-up.
  // https://sjpl.bibliocommons.com/v2/events/6927797a0886c5530056c25b
  {
    date: "2026-11-25",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6927797a0886c5530056c25b\/?$/.test(event.url || "")
      && (!event.registration || event.registration === REGISTRATION_NONE),
    facts: event => {
      const priorNote = "The event page has no signup link. Space is limited to five teens. Check with TeenHQ for availability.";
      if (!event.attendanceNote?.includes(priorNote)) return {};
      const remainingNote = event.attendanceNote.replace(priorNote, "").trim();
      return {
        attendanceNote: remainingNote || null,
        ...(!remainingNote && event.attendanceStatus === "needs-confirmation" ? { attendanceStatus: null } : {}),
      };
    },
    appendAttendanceNote: "In-person sign-up opens at 3:45 PM. The first five teens get a spot.",
    copyReplacements: [
      [/\s*Pre-registration is recommended to reserve your spot\.\s*If (?:registered participants have not arrived|not all claimed registration spots have arrived) by 4:30\s*PM,[^.]*\./i, ""],
      [/\s*Pre-registration will start 1 week before the start of the program\.[\s\S]*?Drop-ins will be accepted if not all registration slots are filled and if not all registered individuals arrive by 4:30\s*PM\./i, ""],
      [/Advance registration is recommended\. Walk-ins can take unclaimed spots at 4:30 PM\.\s*/i, ""],
    ],
  },
  // The two Cupertino pages give the same in-person signup and availability contact.
  ...[
    ["2026-12-03", "6a80fec22c859e0086aecd41"],
    ["2026-12-14", "693b7d1394297d36009f8651"],
  ].map(([date, id]) => ({
    date,
    url: `https://sccl.bibliocommons.com/events/${id}`,
    aliasUrls: [`https://sccl.bibliocommons.com/v2/events/${id}`],
    appendAttendanceNote: "Children register in person at the Children's Reference Desk. Call 408-446-1677 ext. 3320 to check availability.",
  })),
  // Alviso's November 25 workshop requires a signed waiver and a packed lunch.
  {
    date: "2026-11-25",
    url: "https://sjpl.bibliocommons.com/events/6adfcf8b035faf0033df338a",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6adfcf8b035faf0033df338a"],
    facts: {},
    appendAttendanceNote: "Ages 10 and up. Bring lunch and complete a signed waiver before participating.",
  },
  // The public TicketWeb calendar lists 8 PM. The exact Discovery record
  // reports 9 PM for both access and start, so do not infer a doors/show split.
  // https://www.ticketweb.com/venue/the-ritz-san-jose-ca/460285
  {
    date: "2026-11-20",
    matches: event => event.id === "tm-rZ7HnEZ1AfGJZ0"
      && (event.time === "9:00 PM" || (event.attendanceNote || "").includes("Ticketmaster lists 8 PM.")),
    facts: { time: "8:00 PM", attendanceStatus: "needs-confirmation" },
    copyReplacements: [[/\s*Ticketmaster lists 8 PM\. Check the organizer's ticket link for current entry rules and schedule\./g, ""]],
    appendAttendanceNote: "TicketWeb’s calendar lists 8 PM, and Ticketmaster’s event feed lists 9 PM. Confirm the start time with The Ritz.",
  },
  // The organizer describes a DJ party. Discovery's $263.35 floor lacks a
  // matching public ticket offer, so leave the listing marked as ticketed.
  // https://www.itshouseofheavy.com/ and https://www.ticketweb.com/venue/the-ritz-san-jose-ca/460285
  {
    date: "2026-12-05",
    id: "tm-rZ7HnEZ1Afu84f",
    facts: {
      cost: "paid", costNote: null,
      description: "DJs play nu metal, metalcore, emo, and alt metal at The Ritz. Ages 18 and up with valid ID.",
      blurb: "Dance to nu metal, metalcore, and emo at this DJ night at The Ritz.",
    },
  },
  // County Fire publishes the audience, waiver and end time on each ticket page.
  ...[
    ["2027-02-24", "campbell", "2004667229648", "Santa Clara County Fire Department Administrative Headquarters", "7:30 PM"],
    ["2027-06-23", "saratoga", "2004821230268", "Saratoga Friendship Hall", "12:30 PM"],
  ].map(([date, city, ticketId, venue, endTime]) => ({
    date,
    matches: event => event.url === `https://www.eventbrite.com/e/hands-only-cpr-and-aed-class-15-${city}-90-min-2027-tickets-${ticketId}`
      && event.title === "Hands-Only CPR and AED Class" && event.venue === venue,
    facts: { category: "education", endTime, registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Ages 13+. Minors need a parent or guardian's signed liability release. Open to people who live or work in County Fire's service area. This class does not provide a two-year CPR/AED certification.",
  })),
  {
    date: "2026-11-17",
    matches: event => event.url === "https://events.scu.edu/graduate-business/event/516998-premier-emba-event-santa-clara-university"
      && ["Premier Emba Event, Santa Clara University", "Premier EMBA Event, Santa Clara University"].includes(event.title)
      && event.venue === "Santa Clara University",
    facts: {
      title: "Premier EMBA Event, Santa Clara University", endTime: "9:00 PM", category: "education",
      address: "500 El Camino Real, Santa Clara, CA 95053",
      description: "Explore Executive MBA programs and meet business-school representatives and alumni at Santa Clara University.",
      blurb: "Meet Executive MBA program representatives and alumni at Santa Clara University's free Premier EMBA networking event.",
    },
  },
  {
    date: "2026-11-11",
    matches: event => event.url === "https://svcmoaa-events.com/san-jose-veterans-day-parade"
      && event.title === "108th Veterans Day Parade"
      && ["Plaza de San Jose", "Downtown San Jose"].includes(event.venue),
    // The city's permitted event window is 11 AM–2 PM; the organizer confirms
    // the parade itself starts at noon. Neither source names Plaza de San Jose.
    facts: {
      venue: "Downtown San Jose", address: "Santa Clara Street & Market Street, San Jose",
      description: "San Jose's Veterans Day parade honors people who have served or are serving. The city lists an 11 AM–2 PM event window; the organizer gives a noon parade start.",
      blurb: "Watch the Veterans Day parade honoring those who have served in downtown San Jose.",
    },
    appendAttendanceNote: "The city lists an 11 AM–2 PM event window. The parade itself starts at noon.",
  },
  ...[
    ["2026-12-28", "Lasers: Kpop Demon Hunters", "019c0209-5293-5bea-4c9c-8ad87164827b", "arts",
      "This laser show at The Tech Interactive features music from K-Pop Demon Hunters.",
      "Watch laser effects set to music from K-Pop Demon Hunters at The Tech Interactive."],
    ["2026-11-14", "Girl Scout Program: Tech Detective (Juniors and Cadettes)", "019b8b3f-014a-0e52-3d08-bd957bbd685d", "education",
      "Girl Scout Juniors and Cadettes explore forensic drawing, codes and fingerprinting. Juniors also explore DNA and extract real DNA.",
      "Explore forensic drawing, codes and fingerprinting in a Girl Scout detective program at The Tech Interactive."],
    ["2026-12-13", "Girl Scout Program: Robo-Designer", "019b8ba0-58ad-e7fc-e6f7-40b458a7c9e3", "education",
      "Girl Scouts explore how robots work and design their own creations, with activities tailored to Daisy, Brownie and Junior levels.",
      "Explore how robots work and design your own creation in a Girl Scout robotics program at The Tech Interactive."],
  ].map(([date, title, ticketId, category, description, blurb]) => ({
    date,
    matches: event => event.source === "The Tech Interactive"
      && String(event.title || "").toLowerCase() === title.toLowerCase() && event.venue === "The Tech Interactive"
      && (event.url === "https://www.thetech.org/explore/upcoming-events/"
        || (ticketId && event.url === `https://tickets.thetech.org/events/${ticketId}`)),
    facts: { category, description, blurb },
  })),
  // The museum's New Year's Eve schedule lists the IMAX Dome show from
  // 1:30 to 2 PM and requires a separate laser-show ticket.
  // https://www.thetech.org/explore/upcoming-events/anye/
  // https://www.thetech.org/visit/
  {
    date: "2026-12-31",
    matches: event => event.venue === "The Tech Interactive"
      && event.url === "https://tickets.thetech.org/events/01a05ef4-a3d9-ba3f-8022-c47d72a80ea6",
    facts: {
      endTime: "2:00 PM",
      address: "201 S Market St, San Jose, CA 95113",
      category: "arts",
      cost: "paid",
      kidFriendly: true,
    },
    appendAttendanceNote: "The IMAX Dome show requires a separate laser-show ticket.",
  },
  // The Pressroom's holiday menu is for dinner service.
  // https://pressroomsj.com/holidays
  {
    date: "2026-12-31",
    id: "inbound-cf34ccdb2a017c8f",
    facts: {
      title: "New Year's Eve Dinner at The Pressroom",
      address: "189 W. Santa Clara St., San Jose, CA 95113",
      category: "food",
      cost: "paid",
      url: "https://pressroomsj.com/holidays",
      description: "The Pressroom serves a special prix fixe dinner on New Year's Eve.",
      blurb: "Reserve a table for The Pressroom's New Year's Eve prix fixe menu.",
    },
  },
  // Scott's holiday hours run until 9:30 PM. Its reservation page lists a
  // limited à la carte menu alongside the optional $95 prix fixe dinner.
  // https://www.scottsseafoodsj.com/ and https://www.opentable.com/scotts-seafood-san-jose
  {
    date: "2026-12-31",
    id: "inbound-b131040560d74392",
    facts: {
      endTime: "9:30 PM",
      address: "200 S. First St., Ste. 10, San Jose, CA 95113",
      cost: "paid",
      description: "Choose a four-course prix fixe dinner for $95 per person, before tax and gratuity, or order from a limited à la carte menu.",
      blurb: "Scott's Seafood serves a four-course prix fixe dinner and a limited à la carte menu on New Year's Eve.",
    },
  },
  // The ticket calendar splits this chemistry and art workshop into sessions.
  // The generic title classifier has no signal for a science workshop here.
  // https://www.thetech.org/explore/upcoming-events/
  {
    dateFrom: "2026-12-19", dateThrough: "2026-12-26",
    matches: event => event.source === "The Tech Interactive"
      && event.title === "DIY Snow Globes (Winter Wonderlab)" && event.category === "community"
      && event.url === "https://tickets.thetech.org/events/01a1bdd1-4d1f-1c8c-9ed0-69944820e7c4",
    facts: { category: "education" },
  },
  // The Tech includes the rink in admission during Polar Play Days.
  // https://www.thetech.org/explore/upcoming-events/
  {
    dateFrom: "2026-12-18", dateThrough: "2027-01-03",
    matches: event => event.source === "The Tech Interactive" && event.venue === "The Tech Interactive"
      && /^Sock Skating Rink Now Open$/i.test(event.title || ""),
    facts: { category: "family" },
    appendAttendanceNote: "Skating is included with museum admission. A parent must accompany children under 12.",
  },
  // The museum classifies Polar Play Days as a family program. Some special
  // activities cost extra or require a reservation.
  // https://www.thetech.org/polar
  {
    dateFrom: "2026-12-02", dateThrough: "2027-01-03",
    matches: (event) => event.source === "The Tech Interactive"
      && event.title === "Polar Play Days"
      && event.url === "https://tickets.thetech.org/events/f4a8a127-14ee-4150-ca58-24df1287e87c",
    facts: { category: "family" },
    appendAttendanceNote: "Museum admission is required. Some activities may cost extra or require a reservation.",
  },
  // The Tech's IMAX page identifies both film runs. The PG-13 advisory
  // follows the film across its showtimes (MPA certificates 55924 and 56039).
  // https://www.thetech.org/imax/
  // https://www.filmratings.com/all-search-results/?mr=PG-13
  ...[
    ["2026-11-18", "2026-12-03", "Hunger Games: Sunrise on the Reaping", "01a0f8a9-e4e2-59f2-90c5-8daebe40da6e"],
    ["2026-12-17", "2027-01-10", "Dune: Part Three", "3a7103f8-b895-1016-ff22-236b306b04af"],
  ].map(([dateFrom, dateThrough, title, ticketId]) => ({
    dateFrom, dateThrough,
    matches: event => event.source === "The Tech Interactive"
      && event.title === title && event.venue === "The Tech Interactive"
      && event.url === `https://tickets.thetech.org/events/${ticketId}`,
    facts: { category: "arts", kidFriendly: false },
    appendAttendanceNote: "Film rated PG-13.",
  })),
  {
    date: "2026-11-20",
    matches: event => event.source === "San Jose Public Library" && event.title === "Arts & Crafts Fun"
      && event.url === "https://sjpl.bibliocommons.com/events/6a945c2bbe148200298b2dab"
      && /ages 4\+ with adult help, 8\+ solo/i.test(event.description || "")
      && /tickets available at the desk 30 minutes before/i.test(event.attendanceNote || event.description || ""),
    facts: {
      blurb: "Make art with Budding Leaders. Ages 4–7 need adult help. Every attendee needs a ticket, available in person at the desk 30 minutes before the class.",
    },
  },
  // Dated organizer pages restore source links omitted by newsletter intake.
  // Milpitas also names the plaza and its street address. Keep occurrence
  // identity, admission and booking state unchanged; never replace a new URL.
  // Evidence: data/seo/2026-11-10.json (2026-11-10 primary-source checks).
  {
    date: "2026-11-11",
    matches: event => event.title === "Campbell Veterans Day Memorial"
      && event.venue === "Campbell City Hall"
      && (!event.city || event.city === "campbell")
      && (!event.url || event.url === "https://www.campbellveteransmemorial.com/post/cvmf-newsletter-september-2026"),
    facts: { url: "https://www.campbellveteransmemorial.com/post/cvmf-newsletter-september-2026" },
  },
  {
    date: "2026-11-11",
    matches: event => event.title === "Milpitas Veterans Day Event"
      && ["Between Milpitas City Hall and the Community Center", "Veterans Plaza"].includes(event.venue)
      && (!event.city || event.city === "milpitas")
      && (!event.url || event.url === "https://www.milpitas.gov/1326/11084/Veterans-Day"),
    facts: {
      url: "https://www.milpitas.gov/1326/11084/Veterans-Day",
      venue: "Veterans Plaza",
      address: "457 E. Calaveras Blvd., Milpitas",
    },
  },
  {
    date: "2026-11-11",
    matches: event => event.title === "MOAA Silicon Valley Veterans Day Parade & Ceremony"
      && event.venue === "Downtown San Jose"
      && (!event.city || event.city === "san-jose")
      && (!event.url || event.url === "https://svcmoaa-events.com/san-jose-veterans-day-parade"),
    // Keep the earlier conservative copy correction in this first match:
    // restoring the source URL must not mask its participant/order safeguards.
    // The organizer confirms noon but does not establish a later ceremony.
    // Evidence: docs/qa/2026-11-10-1807z-fact-check.md.
    facts: {
      url: "https://svcmoaa-events.com/san-jose-veterans-day-parade",
      description: "Veterans Day parade and ceremony in downtown San Jose, listed in Supervisor Otto Lee's community newsletter.",
      blurb: "Attend the MOAA Silicon Valley Veterans Day parade and ceremony in downtown San Jose.",
    },
  },
  // These exact online open houses publish a 6:30 PM finish and deliver the
  // participation link to registrants. RSS excerpts omit both facts. Keep
  // booking state and admission untouched; an RSVP invitation is not itself
  // evidence of a mandatory advance gate.
  // Evidence: docs/qa/2026-11-10-1807z-fact-check.md.
  ...[
    ["2026-11-12", "mlis-open-house", "MLIS Open House"],
    ["2026-11-17", "msidt-open-house", "MSIDT Open House"],
  ].map(([date, slug, title]) => ({
    date,
    matches: event => event.url === `https://events.sjsu.edu/event/${slug}`
      && event.title === title
      && (event.venue === "San Jose State University" || (event.virtual === true && event.venue === "Online")),
    facts: { endTime: "6:30 PM" },
    appendAttendanceNote: "Register through the organizer's event page to receive the online participation link.",
  })),
  // SJPL explicitly makes this session's signup optional. The known expired
  // form deadline cannot close walk-up attendance. Stop if the body changes
  // its terms or a later booking state/notice establishes a different gate.
  // Evidence: docs/qa/2026-11-10-1107z-fact-check.md.
  {
    date: "2026-11-10",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a83713669166f088b92df7a\/?(?:[?#].*)?$/.test(event.url || "")
      && event.title === "Origami for Kids" && event.venue === "Bascom Library"
      && /\bregistration\s+(?:is\s+)?recommended\s+but\s+not\s+required\b/i.test(event.description || "")
      && !/\bregistration\s+(?:is\s+)?(?:required|mandatory|closed)\b|\bmust\s+(?:register|reserve|book)\b/i.test(event.description || "")
      && ![REGISTRATION_FULL, REGISTRATION_APPOINTMENT].includes(event.registration)
      && (event.registration !== REGISTRATION_CLOSED || event.registrationClosesBy === "2026-11-09T23:15:00.000Z")
      && !/\b(?:registration|event|program|session)\s+(?:is\s+)?(?:now\s+)?(?:closed|full)\b|\bno\s+(?:drop|walk)[-\s]?ins\b/i.test(event.attendanceNote || ""),
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null },
    appendAttendanceNote: "Registration is recommended but not required.",
  },
  // The exact Stanford Athletics ticket page confirms the Georgia Tech
  // opponent and paid admission; the newsletter's Tigers caveat is resolved.
  // Preserve current booking notices and do not freeze its changeable price.
  // Evidence: docs/qa/2026-11-10-1107z-fact-check.md.
  {
    date: "2026-11-14",
    matches: event => /^https:\/\/tickets\.gostanford\.com\/events?\/womens-volleyball-vs-georgia-tech-ir6yuy\/?(?:[?#].*)?$/.test(event.url || "")
      && event.venue === "Maples Pavilion",
    facts: { cost: "paid" },
    copyReplacements: [
      [/,\s*though the email also calls it Saturday['’]s match against ['‘]the Tigers(?:['’]\.|\.['’])/gi, "."],
      [/\s*The start time was not given in the email\./gi, ""],
    ],
  },
  // Exact organizer pages supply admission omitted by newsletter/RSS excerpts.
  // These corrections never create another occurrence or infer an RSVP gate.
  // Evidence: docs/qa/2026-11-10-0907z-fact-check.md.
  {
    date: "2027-03-20",
    matches: event => event.url === "https://ceefcares.org/2027-ceef-5k/"
      && /^CEEF & CUSD Run for Great Schools 5K \+ Kids Dash$/i.test(event.title || "")
      && event.venue === "Homestead High School",
    facts: {
      title: "CEEF & CUSD Run for Great Schools 5K + Kids Dash",
      address: "21370 Homestead Rd, Cupertino, CA 95014",
      audienceAge: "all",
      cost: "paid",
      costNote: "Early registration: 5K $35; Kids Dash $15; family of four $90, plus card fees. Prices increase February 14.",
    },
    copyReplacements: [[
      /Registration (?:costs|prices are) \$35 for the 5K, \$15 for the Kids Dash, and \$90 for a family of 4(?:\. Prices increase|, and increase) on 2\/14\/2027\./,
      "Early registration costs $35 for the 5K, $15 for the Kids Dash, or $90 for a family of four, plus card fees. Prices increase February 14.",
    ]],
    appendAttendanceNote: "The Kids Dash is for children age 5 and younger.",
  },
  {
    date: "2027-03-21",
    matches: event => /^https:\/\/my\.montalvoarts\.org\/3291\/3292\/?(?:[?#].*)?$/.test(event.url || "")
      && /^Saint Michael Trio: What's the Big Deal About Beethoven\?$/i.test(event.title || "")
      && ["Montalvo Arts Center", "Historic Villa at Montalvo Arts Center"].includes(event.venue),
    facts: {
      venue: "Historic Villa at Montalvo Arts Center", time: "3:00 PM", cost: "paid",
      costNote: "Student $30 ($25 ticket + $5 fee); standard $47 ($42 ticket + $5 fee)",
    },
    copyReplacements: [[/\s*The newsletter gives no start time\./i, ""]],
    appendAttendanceNote: "Tickets are $47 standard or $30 for students, including fees. Seating is in the Villa's main hall.",
  },
  {
    date: "2026-11-18",
    matches: event => event.url === "https://events.sjsu.edu/event/who-has-your-data-understanding-privacy-rights-in-the-age-of-ai"
      && event.venue === "King Library",
    facts: { cost: "free", endTime: "12:00 PM" },
  },
  {
    date: "2026-11-10",
    matches: event => event.url === "https://events.stanford.edu/event/filmmaker-kahlil-joseph-in-conversation"
      && event.venue === "McMurtry Building",
    copyReplacements: [[/\bBlknws\b/g, "BLKNWS"]],
  },
  // The authenticated November 9 city newsletter distinguishes optional
  // event signup from the volunteer application needed for service credit.
  // Evidence: docs/qa/2026-11-10-0507z-fact-check.md.
  {
    date: "2026-11-12",
    matches: event => event.url === "https://sunnyvale.libcal.com/event/16531840"
      && event.title === "Teen Volunteer Club: Letters Against Isolation"
      && event.venue === "Sunnyvale Main Library",
    facts: {
      blurb: "Write letters for seniors with Letters Against Isolation. Teens age 13+ seeking volunteer hours must be registered library volunteers or apply.",
    },
    appendAttendanceNote: "Event registration is optional. To earn volunteer hours, you must be a registered library volunteer; new volunteers must apply.",
  },
  // Current organizer pages and authenticated newsletter originals confirm
  // these exact occurrences. Preserve their clocks unless explicitly corrected.
  // Evidence: docs/qa/2026-11-10-0007z-fact-check.md.
  {
    date: "2026-11-24",
    matches: event => event.url === "https://www.ticketmaster.com/houston-dynamo-at-san-jose-earthquakes-western-conference-round-one-home-game-1-san-jose-california-11-24-2026/event/Z7r9jZ1AA7ff6"
      && event.venue === "PayPal Park"
      && event.title === "Houston Dynamo at San Jose Earthquakes: Western Conference Round One (Home Game 1)",
    facts: { category: "sports" },
  },
  {
    date: "2027-01-30",
    matches: event => /^https:\/\/www\.eventbrite\.com\/e\/painting-the-year-of-the-ram-ink-painting-on-canvas-teensadults-tickets-2004454467270\/?(?:[?#].*)?$/.test(event.url || "")
      // Reviewed display copy may already have added spaces around the slash.
      && /^Painting the Year of the Ram: Ink Painting on Canvas \(Teens\s*\/\s*Adults\)$/.test(event.title || "")
      && event.venue === "Linn Studio behind the Triton Museum of Art",
    facts: { cost: "paid", costNote: "$30 per person; materials included" },
    appendAttendanceNote: "Ages 13+. When registering, choose the afternoon workshop for teens and adults.",
    // Retained listings may already carry the earlier wording alongside a newer signup notice.
    copyReplacements: [[/Ages 13\+; select the afternoon teen\/adult workshop when registering\. (?=.*Ages 13\+\. When registering, choose the afternoon workshop)/g, ""]],
  },
  {
    date: "2026-12-10",
    matches: event => event.url === "https://business.campbellchamber.net/events/details/making-spirits-bright-festive-community-open-house-16560"
      && event.title === "Making Spirits Bright Community Open House" && event.venue === "Darling Fischer",
    facts: { category: "community", costNote: "$15 suggested donation; includes appetizers and one beer/wine drink ticket" },
    // Unknown-price event pages omit cost badges, so keep the voluntary terms
    // in the visible attendance note as well as the structured cost note.
    appendAttendanceNote: "$15 suggested donation includes appetizers and one beer/wine drink ticket. Advance RSVP is appreciated; walk-ins are welcome.",
  },
  {
    date: "2026-11-13",
    matches: event => event.url === "https://business.campbellchamber.net/events/details/ribbon-cutting-nexis-detailing-16561"
      && /^Nexis Detailing Ribbon Cutting$/i.test(event.title || "")
      && /^NEXIS Detailing Automotive Refinement$/i.test(event.venue || ""),
    facts: { cost: "free", endTime: "6:30 PM" },
  },
  {
    date: "2026-11-09",
    matches: event => !event.url && event.title === "Stanford Palo Alto Veterans Day Celebration"
      && event.venue === "MacArthur Park Restaurant & Bar" && event.time === "3:00 PM",
    facts: { url: "https://events.stanford.edu/event/stanford-university-palo-alto-veterans-day-celebration" },
  },
  {
    date: "2026-11-10",
    matches: event => event.venue === "Encina Commons"
      && event.url === "https://events.stanford.edu/event/protest-and-politics-in-turkey-in-the-70s",
    facts: { cost: "free" },
  },
  {
    date: "2026-11-10",
    matches: event => event.venue === "Building 360"
      && event.url === "https://events.stanford.edu/event/l-maria-bo-writing-on-water-cold-war-literary-translations-and-the-chinese-diaspora",
    facts: { cost: "free" },
  },
  // The Jazz calendar reused Black Nile's excerpt for Brass Queens. The
  // band's own dated detail page supplies its identity and ticket price.
  // https://sanjosejazz.org/events/brass-queens/
  // Evidence: docs/qa/2026-11-09-2007z-fact-check.md.
  {
    date: "2026-12-03",
    matches: event => /^https:\/\/(?:www\.)?sanjosejazz\.org\/events\/brass-queens\/?(?:[?#].*)?$/.test(event.url || "")
      && ((event.title === "Brass Queens" && event.venue === "SJZ Break Room")
        || /^Brass Queens: Brooklyn Brass, NOLA Soul$/i.test(event.title || "")),
    facts: event => ({
      // The dated newsletter copy and the organizer's listing describe one
      // performance. Converge on the show slot before the generator dedupes.
      title: "Brass Queens", venue: "SJZ Break Room", time: "8:00 PM",
      cost: "paid", costNote: "$27 including fees",
      ...(event.source === "San Jose Jazz" && {
        occurrenceEvidence: event.occurrenceEvidence ?? {
          kind: "first-party-occurrence-page", sourceUrl: event.url, date: event.date, time: "8:00 PM",
        },
      }),
      description: "Brass Queens is a female-led brass band from New York, blending New Orleans brass traditions with pop and reggaeton. The December 3 show at SJZ Break Room starts at 8 PM; doors open at 7 PM. Tickets are $27 including fees.",
      blurb: "Hear New York's female-led Brass Queens blend New Orleans brass traditions with pop and reggaeton at SJZ Break Room.",
    }),
  },
  // Five published occurrences share an explicit body-text price and signup
  // condition that the OpenCities Cost-box-only parser missed. Never create
  // another date or override a later full/closed state.
  // https://www.cupertino.gov/Parks-Recreation/Events/McClellan-Events/Join-A-Ranger-Night-Hike-and-Flashlight-Tour
  // Evidence: docs/qa/2026-11-09-2007z-fact-check.md.
  {
    dateFrom: "2026-11-13", dateThrough: "2027-03-05",
    matches: event => ["2026-11-13", "2026-12-18", "2027-01-15", "2027-02-19", "2027-03-05"].includes(event.date)
      && event.url === "https://www.cupertino.gov/Parks-Recreation/Events/McClellan-Events/Join-A-Ranger-Night-Hike-and-Flashlight-Tour"
      && event.venue === "McClellan Ranch Preserve"
      && /\ball attendees must register\b/i.test(event.description || ""),
    facts: { cost: "low", costNote: "$10 resident; $13 nonresident", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "All attendees must register. Children must be accompanied by an adult.",
  },
  // The museum's November 9 newsletter says 1–3 PM; its exact ticket page
  // says 10 AM–noon, explicitly in America/Los_Angeles. Neither establishes
  // a settled start. Keep the occurrence with a confirmation notice, outside
  // recommendations, rather than choose a clock from one conflicting source.
  // https://www.eventbrite.com/e/little-rams-leap-ink-painting-on-canvas-for-children-tickets-2004454841389
  // Evidence: docs/qa/2026-11-09-2007z-fact-check.md.
  {
    date: "2027-01-30",
    matches: event => /^https:\/\/www\.eventbrite\.com\/e\/little-rams-leap-ink-painting-on-canvas-for-children-tickets-2004454841389\/?(?:[?#].*)?$/.test(event.url || "")
      && /^Little Rams Leap: Ink Painting on Canvas \((?:For )?Children\)$/.test(event.title || "")
      && event.venue === "Linn Studio behind the Triton Museum of Art",
    facts: {
      time: null, endTime: null, cost: "paid", costNote: "$30 per child; materials included",
      attendanceStatus: "needs-confirmation",
    },
    appendAttendanceNote: "The museum newsletter lists 1–3 PM, but its Eventbrite page lists 10 AM–noon Pacific. Confirm the workshop time with Triton Museum before booking or going.",
  },
  // Recover source links lost by newsletter extraction. Match only the dated
  // program at its verified venue and preserve any later supplied URL.
  // Evidence: docs/qa/2026-11-09-2007z-fact-check.md.
  {
    date: "2026-11-13",
    matches: event => !event.url && event.title === "Ceremonial Check Presentation for Fire Truck Replacement Funding"
      && event.venue === "Sunnyvale Fire Station Five",
    facts: { url: "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/431c99d" },
  },
  // The museum lists 9 AM doors and a suggested donation for nonmembers.
  {
    date: "2026-12-02",
    matches: event => (!event.url || event.url === "https://www.tritonmuseum.org/book-club")
      && event.title === "Triton Book Club: A Christmas Carol" && event.venue === "Triton Museum of Art",
    facts: { url: "https://www.tritonmuseum.org/book-club" },
    appendAttendanceNote: "Doors open at 9 AM. Free for members, with a suggested $5 donation for nonmembers.",
    copyReplacements: [[
      /\s+(?:Admission is free for Triton members\. The museum suggests a \$5 donation for nonmembers\.|Free for Triton members, \$5 suggested donation for non-members\.)$/i,
      "",
    ]],
  },
  // Sacred Heart's flyer and Beth David's calendar confirm the city's 10 AM start.
  // https://parish.sacredheartsaratoga.org/wp-content/uploads/2026/11/Thanksgiving-Mass-Interfaith-Service-2026.png
  // https://beth-david.org/events-programs-classes/
  {
    date: "2026-11-26",
    matches: event => !event.url && event.title === "61st Annual Community Interfaith Thanksgiving Service"
      && /^Sacred Heart Parish(?:,|$)/.test(event.venue || ""),
    facts: { url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2710" },
  },
  {
    date: "2026-12-03",
    url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2711",
    matches: event => !event.url && /^Public Art Ribbon-Cutting Ceremony(?: at the Library)?$/.test(event.title || "")
      && /^Outside the Saratoga Library(?:,|$)/.test(event.venue || ""),
    facts: {
      url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2711",
      venue: "Saratoga Library", address: "13650 Saratoga Ave, Saratoga, CA 95070", endTime: "4:00 PM",
    },
  },
  // The city's occurrence pages give the full schedules. The newsletter URLs
  // with calendar-view parameters open the calendar grid instead.
  {
    date: "2026-11-27",
    url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2686",
    aliasUrls: ["https://www.saratoga.ca.us/Calendar.aspx?EID=2686&month=11&year=2026&day=5&calType=0"],
    facts: {
      url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2686",
      venue: "Saratoga Chamber of Commerce",
      address: "14460 Big Basin Way, Saratoga, CA 95070",
      endTime: "5:00 PM",
      cost: "free",
      kidFriendly: true,
    },
  },
  {
    date: "2026-11-27",
    url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2698",
    aliasUrls: ["https://www.saratoga.ca.us/Calendar.aspx?EID=2698&month=11&year=2026&day=5&calType=0"],
    facts: {
      url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2698",
      endTime: "6:30 PM",
    },
  },
  // Saratoga's calendar gives two concurrent programs at different venues.
  // Map the combined newsletter copy to the Plaza event, and let the separately
  // received carol sing keep its later start and church parking-lot location.
  // Use the dated Calendar.aspx permalinks; the mobile detail pages return 502.
  {
    date: "2026-12-05",
    url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2705",
    aliasUrls: ["https://www.saratoga.ca.us/m/calendar/event/detail/2705"],
    matches: event => event.source === "City Newsletter" && event.city === "saratoga"
      && /^(?:Saratoga )?Celebration of Light(?: & Community Carol Sing)?$/.test(event.title || "")
      && /^Blaney (?:Park|Plaza)\b/.test(event.venue || "") && !event.url,
    facts: {
      title: "Saratoga Celebration of Light", url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2705",
      venue: "Blaney Plaza", address: "Blaney Plaza, Historic Saratoga Village, Saratoga, CA 95070",
      time: "6:00 PM", endTime: "9:00 PM", category: "community",
      description: "The Saratoga Ministerial Association hosts an evening at Blaney Plaza to celebrate the community's diversity.",
      blurb: "Join the Saratoga Ministerial Association's Celebration of Light at Blaney Plaza.",
    },
  },
  {
    date: "2026-12-05",
    url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2681",
    aliasUrls: ["https://www.saratoga.ca.us/m/calendar/event/detail/2681"],
    matches: event => event.source === "City Newsletter" && event.city === "saratoga"
      && /^(?:Saratoga Federated Church )?Community Carol Sing$/.test(event.title || "")
      && /^Saratoga Federated Church\b/.test(event.venue || "") && !event.url,
    facts: {
      title: "Saratoga Federated Church Community Carol Sing", url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2681",
      venue: "Saratoga Federated Church parking lot", address: "20390 Park Place, Saratoga, CA 95070",
      time: "6:30 PM", endTime: null, category: "music", kidFriendly: true, audienceAge: "all",
      description: "Sing carols around the Christmas tree in the Saratoga Federated Church parking lot. Free cocoa and snacks are available.",
      blurb: "Sing carols around the tree in the church parking lot, with free cocoa and snacks.",
    },
  },
  // NUMU's program pages require advance registration. The newsletter
  // included the prices in prose but omitted the booking rule and two age
  // limits. The tin class's 21+ condition applies only to the wine.
  ...[
    ["2027-01-31", "collage-bag", "1:00 PM", "3:00 PM", "$80 general, $75 members", 16],
    ["2027-02-11", "tin-mobile", "6:00 PM", "7:30 PM", "$75 general, $65 members", 16],
    ["2027-02-28", "bookmaking", "11:00 AM", "2:00 PM", "$75 general, $65 members", 10],
    ["2027-03-14", "local-landscape", "12:00 PM", "3:00 PM", "$110 general, $100 members", 16],
  ].map(([date, page, time, endTime, price, age]) => ({
    date,
    matches: event => event.source === "City Newsletter" && !event.virtual && !event.attendanceStatus
      && event.url === "https://www.numulosgatos.org/events/" + page
      && event.venue === "New Museum Los Gatos (NUMU)" && event.city === "los-gatos"
      && ["New Museum Los Gatos (NUMU), Los Gatos", "106 E. Main Street, Los Gatos, CA 95030"].includes(event.address)
      && event.time === time && event.endTime === endTime && (!event.cost || event.cost === "paid")
      && event.registration !== REGISTRATION_NONE && event.description?.includes(price)
      && !/\b(?:free (?:entry|admission|class)|registration|register|walk-ins?|drop[- ]in|waitlist|sold out)\b/i.test(event.description)
      && !/\bages? \d/i.test(event.description.replace("Ages " + age + "+", "")),
    facts: {
      address: "106 E. Main Street, Los Gatos, CA 95030", cost: "paid", registration: REGISTRATION_REQUIRED,
      audienceAge: "all", kidFriendly: age === 10,
    },
    appendAttendanceNote: age === 10
      ? "Advance registration required. Ages 10 and up. Anyone under 15 must come with a ticketed adult."
      : "Advance registration required. Ages 16 and up.",
  })),
  // The newsletter links to a date range. The library's Dec 18 craft
  // session ended at 4:30 and its booking panel closed on Dec 17.
  {
    date: "2026-12-18",
    matches: event => event.source === "City Newsletter" && event.id === "inbound-7aff79bdc4420937"
      && event.city === "milpitas" && event.venue === "Milpitas Library" && !event.virtual
      && event.title === "Holiday Crafts for Grades K-5" && event.time === "3:30 PM" && !event.endTime
      && event.url === "https://sccl.bibliocommons.com/v2/events?startDate=2026-12-14&endDate=2026-12-31&locations=MI"
      && !event.registration && !event.attendanceStatus && !event.attendanceNote && !event.cost
      && event.category === "family" && [
        "Free holiday crafts program for kids in grades K-5 at the Milpitas Library.",
        "Kids in grades K–5 can make holiday crafts for free at Milpitas Library.",
      ].includes(event.description),
    facts: {
      url: "https://sccl.bibliocommons.com/v2/events/6af901914653e9002c38364f",
      endTime: "4:30 PM", registration: REGISTRATION_CLOSED, category: "arts", cost: "free",
    },
  },
  // The Dec 18 District 3 bulletin supplied these five occurrences without
  // links. Only repair that extraction, leaving changed times and URLs alone.
  ...[
    // The police department's Dec 1 announcement confirms the room and hours.
    // The city gives the street address at https://www.milpitas.gov/1101/Police
    {
      date: "2026-12-19", id: "inbound-c482a6fa5cf456cd", title: "Crafting with Cops",
      city: "milpitas", address: "Milpitas Police Department Community Room",
      description: "Holiday crafting event hosted at the Milpitas Police Department Community Room.",
      time: "9:00 AM", endTime: "11:00 AM", venue: "Milpitas Police Department Community Room",
      facts: {
        url: "https://nextdoor.com/agency-post/ca/milpitas/milpitas-police-department/crafting-with-the-cops-529682946/",
        address: "1275 N. Milpitas Blvd., Milpitas, CA 95035", category: "arts",
        sourceNote: "Santa Clara County Supervisor Otto Lee’s December 18 newsletter lists the time and community room.",
      },
    },
    // The dated listing links to the announcement at https://www.instagram.com/p/Dg8wlvImH0L/
    {
      date: "2026-12-19", id: "inbound-89b3ff6086d5fc29", title: "San Pedro Square Market Holiday Craft Fair",
      city: "san-jose", address: "San Pedro Square Market, 87 N. San Pedro St., San José",
      description: "Holiday craft fair in downtown San José at San Pedro Square Market.",
      time: "2:00 PM", endTime: "6:00 PM", venue: "San Pedro Square Market",
      facts: {
        url: "https://sfomo.org/event/holiday-craft-fair-at-san-pedro-square-market-8658b0fac9c3/",
        description: "Local Color and San Pedro Square Market host local artists selling handmade gifts.",
      },
    },
    // The 12:30–3 PM visit is for the general public. Pets are only admitted
    // for the morning photo session at Santa's House.
    {
      date: "2026-12-20", id: "inbound-b4d4d4ba7b63c6b3", title: "Meet & Greet Santa Claus for Pets",
      city: "san-jose", address: "Downtown San José, 194 S. Market St., San Jose",
      description: "Pets can meet and take photos with Santa Claus in downtown San José.",
      time: "10:30 AM", endTime: "3:00 PM", venue: "Downtown San José",
      facts: {
        url: "https://christmasinthepark.com/programs/santa-visits/",
        venue: "Santa's House at Christmas in the Park", address: "194 S. Market St., San José, CA 95113",
        endTime: "12:00 PM", cost: "free",
        description: "Pet photos end at noon. Regular Santa visits start at 12:30 PM.",
        blurb: "Bring your own camera or phone for a free photo of your pet with Santa.",
      },
      appendAttendanceNote: "The line may close up to 30 minutes early.",
    },
    {
      date: "2026-12-21", id: "inbound-fbd827ab7e3d36e3", title: "Beaded Snowflake Making",
      city: "sunnyvale", address: "Sunnyvale Public Library",
      description: "Library craft program where participants make beaded snowflakes.",
      time: "4:00 PM", endTime: "5:00 PM", venue: "Sunnyvale Public Library",
      facts: {
        title: "Beaded Snowflakes", url: "https://sunnyvale.libcal.com/event/17736573",
        venue: "Sunnyvale Main Library, Program Room", address: "665 W. Olive Ave., Sunnyvale, CA 94086",
        category: "arts", kidFriendly: true, audienceAge: "kids", cost: "free", registration: REGISTRATION_NONE,
        description: "Students in grades K–8 can make beaded snowflakes in the library's program room.",
        blurb: "Students in grades K–8 can make beaded snowflakes in the library's program room.",
      },
      appendAttendanceNote: "No registration required. Doors close when the room fills.",
    },
    // City calendar item 13567. The program is a family performance.
    // https://ontown.app/e/3py487ga-winter-magic-show-at-lakewood-branch-library/
    // https://kidseventsthisweek.com/event/1frtev201bkxjw
    {
      date: "2026-12-21", id: "inbound-8b81f143b1565a3e", title: "Winter Magic Show",
      city: "sunnyvale", address: "Lakewood Branch Library and Learning Center, Sunnyvale",
      description: "Winter-themed magic show at the Lakewood Branch Library.",
      time: "5:00 PM", endTime: "6:00 PM", venue: "Lakewood Branch Library and Learning Center",
      facts: {
        url: "https://www.sunnyvale.ca.gov/Home/Components/Calendar/Event/13567/19",
        venue: "Lakewood Branch Library, Program Room", address: "760 Lakechime Drive, Sunnyvale, CA 94089",
        category: "family", kidFriendly: true, audienceAge: "all", cost: "free", registration: REGISTRATION_NONE,
        description: "Magician Mike Della Penna invites children of all ages and their caregivers to join in.",
        blurb: "Join Mike Della Penna for a winter magic show at Lakewood Branch Library.",
      },
      appendAttendanceNote: "No registration required. Doors close when the room fills.",
    },
  ].map(({ date, facts, appendAttendanceNote, ...original }) => ({
    date, facts, appendAttendanceNote,
    matches: event => event.source === "City Newsletter" && !event.virtual && !event.attendanceStatus
      && (!event.registration || event.registration === facts.registration)
      && (!event.url || event.url === facts.url) && (!event.cost || event.cost === facts.cost)
      && Object.entries(original).every(([key, value]) => event[key] === value || (key in facts && event[key] === facts[key])),
  })),
  // Saratoga's December 18 bulletin lists the mayor's shorter visit and
  // links to advance registration for the free CADRE Zoom session.
  // The market gives the college name and lot in its location listing.
  // https://www.cafarmersmkts.com/saratoga-farmers-market
  {
    date: "2027-01-09",
    matches: event => event.source === "City Newsletter" && event.city === "saratoga"
      && /^Join the Mayor(?: at the Saratoga Farmers['’] Market)?$/.test(event.title || "")
      && [SARATOGA_DEC_18_NOTICE, "https://www.cafarmersmkts.com/saratoga-farmers-market"].includes(event.url),
    facts: event => ({
      url: SARATOGA_DEC_18_NOTICE,
      ...(event.address === "Saratoga Farmers' Market, West Valley Community College, Saratoga" && {
        address: "West Valley College, Lot 3, Fruitvale Ave & Career Way, Saratoga, CA 95070",
      }),
    }),
  },
  {
    date: "2027-01-19",
    matches: event => event.source === "City Newsletter" && event.city === "saratoga"
      && event.virtual === true && /^CADRE Presentation: Stories That Prepare Us$/i.test(event.title || ""),
    facts: event => ({
      url: event.url || SARATOGA_DEC_18_NOTICE,
      cost: event.cost ?? "free",
      registration: REGISTRATION_REQUIRED,
    }),
    // The notice names the network, without identifying individual speakers.
    copyReplacements: [[/\bhear CADRE volunteers share stories\b/g, "hear stories"]],
  },
  // Use the city's dated office-hours listing, which gives the exact lot.
  {
    date: "2026-12-05",
    url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2548",
    aliasUrls: ["https://www.saratoga.ca.us/m/calendar/event/detail/2548"],
    matches: event => event.source === "City Newsletter" && event.city === "saratoga"
      && /^Join the Mayor(?: at the Saratoga Farmers['’] Market)?$/.test(event.title || "")
      && event.url === "https://www.cafarmersmkts.com/saratoga-farmers-market",
    facts: {
      title: "Mayor's Office Hours at the Saratoga Farmers' Market",
      url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2548",
      address: "West Valley College Parking Lot 3, 14000 Fruitvale Ave, Saratoga, CA 95070",
    },
  },
  // The library titles this talk "SOFIA Mission Highlights." NASA gives
  // the aircraft's actual observing altitude. https://science.nasa.gov/mission/sofia/
  {
    date: "2026-12-17",
    url: "https://sccl.bibliocommons.com/events/6b0f0463bc2a230033524d87",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6b0f0463bc2a230033524d87"],
    facts: event => /^Sofia Mission Highlights$/i.test(event.title || "")
      ? { title: "SOFIA Mission Highlights" } : {},
    copyReplacements: [
      [/\bSofia\b/g, "SOFIA"],
      [/\bSeti Institute\b/g, "SETI Institute"],
      [/, and flew aboard a heavily modified Boeing 747 carrying a 2\.5m infrared telescope flew between 38,00 to 45,000 feet/gi,
        ". The modified Boeing 747 carried a 2.5-meter infrared telescope and flew at altitudes of 38,000 to 45,000 feet"],
    ],
  },
  // The museum's event page confirms the venue and admission terms.
  {
    date: "2026-12-05",
    matches: event => event.source === "City Newsletter" && event.city === "san-jose"
      && event.title === "Judi Oyama Meet and Greet" && event.time === "12:00 PM"
      && /^(?:JAMsj|Japanese American Museum of San Jose)$/.test(event.venue || "")
      && (!event.url || event.url === "https://www.jamsj.org/upcoming-events/judi-oyama-meet-and-greet"),
    facts: {
      url: "https://www.jamsj.org/upcoming-events/judi-oyama-meet-and-greet",
      venue: "Japanese American Museum of San Jose",
      address: "535 N. Fifth St., San Jose, CA 95112",
      cost: "paid",
    },
    appendAttendanceNote: "Included with museum admission. Free for currently enrolled San José State students with valid ID.",
  },
  // The venue's own ticket pages identify the newsletter performances.
  // Derive missing end times from the ticket pages unless the organizer gives one.
  ...[
    {
      date: "2026-12-12", title: "The Night Before Christmas (Peninsula Youth Theatre)",
      time: "11:30 AM", endTime: "12:15 PM", ticketId: 769,
    },
    {
      date: "2026-12-18", title: "Oakland Interfaith Gospel Choir's 18th Annual South Bay Holiday Gospel Concert",
      // The box office describes a 90-minute performance. The choir lists
      // the event through 9:30 PM and names the guest ensemble.
      // https://www.oigc.org/cal/18th-annual-south-bay-concert
      time: "7:30 PM", endTime: "9:30 PM", ticketId: 798,
      copyReplacements: [[/\bSouthbay Workshop Choir\b/g, "South Bay Holiday Workshop Choir"]],
    },
    {
      date: "2026-12-19", title: "The Snow Queen (Bayer Ballet)",
      time: "1:00 PM", endTime: "3:30 PM", ticketId: 805,
    },
    {
      date: "2026-12-21", title: "Schola Cantorum's 60th Annual Messiah Sing",
      time: "7:30 PM", endTime: "9:30 PM", ticketId: 801,
      shortUrl: /^https?:\/\/tickets\.mvcpa\.com\/SC60\/?$/,
    },
  ].map(({ date, title, time, endTime, ticketId, shortUrl, copyReplacements }) => {
    const url = "https://tickets.mvcpa.com/eventperformances.asp?evt=" + ticketId;
    return {
      date,
      matches: event => event.source === "City Newsletter" && event.city === "mountain-view"
        && event.venue === "Mountain View Center for the Performing Arts"
        && event.title === title && event.time === time
        && (!event.url || event.url === url || shortUrl?.test(event.url)),
      facts: event => ({ url, cost: "paid", endTime: event.endTime ?? endTime }),
      copyReplacements,
    };
  }),
  // The choir's dated event and ticket link provide admission and end time.
  {
    date: "2026-12-18",
    url: "https://events.scu.edu/center-for-spirituality-and-faith/event/517369-isings-holiday-concert",
    aliasUrls: ["https://isingsv.com/whatson/2024/12/21/holidays-the-mission-5smhb-jxcm2"],
    matches: event => isSharedMissionConcert(event, "517369", "7:00 PM"),
    facts: {
      url: "https://isingsv.com/whatson/2024/12/21/holidays-the-mission-5smhb-jxcm2",
      endTime: "8:30 PM", cost: "paid", address: "500 El Camino Real, Santa Clara, CA 95053",
      description: "Three iSing Silicon Valley choirs perform holiday carols with a chamber orchestra at Mission Santa Clara de Asís.",
      blurb: "Three iSing Silicon Valley choirs perform holiday carols with a chamber orchestra at Mission Santa Clara de Asís.",
    },
    appendAttendanceNote: "Ages 6 and up. Seating is reserved.",
  },
  // The choir's Saturday matinee listing gives the published end time. Its
  // linked box office confirms the minimum age for both concert dates.
  // https://www.cityboxoffice.com/eventperformances.asp?evt=3364
  {
    date: "2026-12-19",
    url: "https://events.scu.edu/center-for-spirituality-and-faith/event/517226-isings-holiday-concert",
    aliasUrls: ["https://isingsv.com/whatson/2024/12/21/holidays-the-mission-5smhb-7nfxn"],
    matches: event => isSharedMissionConcert(event, "517226", "2:00 PM"),
    facts: {
      url: "https://isingsv.com/whatson/2024/12/21/holidays-the-mission-5smhb-7nfxn",
      endTime: "3:30 PM", cost: "paid", address: "500 El Camino Real, Santa Clara, CA 95053",
      description: "Four iSing Silicon Valley choirs perform holiday carols with a chamber orchestra at Mission Santa Clara de Asís.",
    },
    appendAttendanceNote: "Ages 6 and up. Seating is reserved.",
  },
  // The choir also has a separate 4:30 PM performance on December 19.
  // Use its own listing and the admission terms shared by all three shows.
  // https://www.cityboxoffice.com/eventperformances.asp?evt=3364
  {
    date: "2026-12-19",
    matches: event => isSharedMissionConcert(event, "517231", "4:30 PM")
      || (event.time === "4:30 PM" && [
        "https://events.scu.edu/center-for-spirituality-and-faith/event/517231-isings-holiday-concert",
        "https://isingsv.com/whatson/2024/12/21/holidays-the-mission-na4hf",
      ].includes(event.url)),
    facts: {
      url: "https://isingsv.com/whatson/2024/12/21/holidays-the-mission-na4hf",
      endTime: "6:00 PM", cost: "paid", address: "500 El Camino Real, Santa Clara, CA 95053",
    },
    appendAttendanceNote: "Ages 6 and up. Seating is reserved. Ask the box office if tickets are available for the 4:30 PM show.",
  },
  // The calendar uses a short title and links to its timing page. The
  // production page gives the full title, family audience and ticket link.
  // Keep each calendar occurrence and its separate iCal evidence.
  {
    dateFrom: "2026-11-27",
    dateThrough: "2026-12-20",
    url: "https://losaltosstage.org/events/joseph/",
    aliasUrls: ["https://losaltosstage.org/joseph/"],
    facts: {
      title: "Joseph and the Amazing Technicolor Dreamcoat",
      url: "https://losaltosstage.org/joseph/",
      description: "Los Altos Stage Company presents Andrew Lloyd Webber and Tim Rice's family musical at Bus Barn Theater.",
      blurb: "Los Altos Stage Company presents Andrew Lloyd Webber and Tim Rice's family musical at Bus Barn Theater.",
      sourceAudiences: ["Families"],
      audienceAge: "all",
      kidFriendly: true,
    },
  },
  // The calendar detail pages show opening night even for later showtimes.
  // Link to the production pages with ticket links for the full runs while
  // keeping the dated evidence from each show's iCal feed.
  {
    dateFrom: "2027-01-21",
    dateThrough: "2027-02-14",
    url: "https://losaltosstage.org/events/mr-burns/",
    facts: { url: "https://losaltosstage.org/mr-burns/" },
  },
  {
    dateFrom: "2027-03-12",
    dateThrough: "2027-03-21",
    url: "https://losaltosstage.org/events/the-hobbit/",
    aliasUrls: ["https://losaltosstage.org/the-hobbit/"],
    facts: {
      url: "https://losaltosstage.org/the-hobbit/",
      sourceAudiences: ["Families"],
      audienceAge: "all",
      kidFriendly: true,
    },
  },
  {
    dateFrom: "2027-04-15",
    dateThrough: "2027-05-09",
    url: "https://losaltosstage.org/events/inherit-the-wind/",
    facts: { url: "https://losaltosstage.org/inherit-the-wind/" },
  },
  {
    dateFrom: "2027-06-03",
    dateThrough: "2027-06-27",
    url: "https://losaltosstage.org/events/floyd-collins/",
    facts: { url: "https://losaltosstage.org/floyd-collins/" },
  },
  // The concert page names both December performances. The linked calendar
  // entry displays the first date, while its iCal feed dates the second show.
  {
    date: "2026-12-08",
    url: "https://losaltosstage.org/events/james-lanman-king-of-christmas-2/",
    aliasUrls: ["https://losaltosstage.org/james-lanman-concert/"],
    facts: {
      url: "https://losaltosstage.org/james-lanman-concert/",
      category: "music",
    },
  },
  // The Chamber lists 6–9 PM with 5 PM check-in and door sales until 7:30 PM.
  // Its linked Eventbrite page lists the noon online cutoff and under-21 rule.
  // https://members.saratogachamber.org/events/details/saratoga-s-holiday-wine-experience-10853
  {
    date: "2026-11-27",
    matches: event => /^https:\/\/www\.eventbrite\.com\/e\/saratogas-holiday-wine-experience-tickets-2001268102768(?:[?#]|$)/.test(event.url || ""),
    facts: event => ({
      time: "6:00 PM", endTime: "9:00 PM", cost: "paid", costNote: "$60 advance or $70 day-of, plus fees and tax",
      attendanceNote: event.attendanceNote?.replace(
        /Check-in opens at 5 PM at the Saratoga Chamber of Commerce, 14460 Big Basin Way\. Bring photo ID and your ticket confirmation\.(?: Guests under 21 must attend with a parent or legal guardian\.)?/,
        "",
      ).trim(),
    }),
    copyReplacements: [
      [/^The Saratoga Chamber of Commerce['’]s Holiday Wine Experience, a wine stroll through downtown during the holiday kickoff\./,
        "The Saratoga Chamber of Commerce hosts a wine stroll through downtown during the holiday kickoff."],
      [/ on the afternoon and evening of November 27/i, " on the evening of November 27"],
      [/; the newsletter gives no start time\.|, and the start time isn['’]t given in the newsletter\./gi, "."],
    ],
    appendAttendanceNote: "Check-in opens at 5 PM at the Saratoga Chamber of Commerce, 14460 Big Basin Way. Everyone needs photo ID. Bring your confirmation if you bought tickets online. Online sales close at noon. Any remaining tickets are sold at the door until 7:30 PM. Guests under 21 must attend with a parent or legal guardian.",
  },
  // The athletics schedule verifies the first day's two games and venue.
  // https://gostanford.com/sports/softball/schedule
  {
    date: "2027-02-11",
    url: "https://tickets.gostanford.com/events/softball-demarini-invitational-day-1-4eh8bz",
    aliasUrls: ["https://tickets.gostanford.com/events/softball-demarini-invitational-day-1-4eh8bz/6afe2335840266cfd4f847cb"],
    matches: event => event.title === "Stanford Softball DeMarini Invitational Tournament"
      && event.url === "https://tickets.gostanford.com/p/cardinal-friday",
    facts: {
      url: "https://tickets.gostanford.com/events/softball-demarini-invitational-day-1-4eh8bz",
      time: "2:30 PM", venue: "Stanford Softball Stadium",
      description: "Stanford opens the DeMarini Invitational against Minnesota at 2:30 PM, then plays Cal Poly at 5 PM.",
    },
  },
  {
    date: "2026-11-21",
    matches: event => /^https:\/\/www\.eventbrite\.com\/e\/triton-holiday-art-fair-tickets-1998434110220\/?(?:[?#].*)?$/.test(event.url || "")
      && event.title === "Triton Holiday Art Fair" && event.venue === "Triton Museum of Art",
    // The museum lists a holiday shopping fair with vendor booths.
    // https://www.tritonmuseum.org/holidayartfair
    facts: { cost: "free", category: "market" },
  },
  // Montalvo names this dated show Taking Tangents Tour and explicitly limits
  // entry to ages 18+ with valid photo ID. The newsletter's Shelf Help title
  // and missing audience gate survived the separate start-time backfill.
  // https://montalvoarts.org/experience/carriage-house-concerts/taking-tangents-tour/
  // Evidence: docs/qa/2026-11-09-1207z-fact-check.md.
  {
    date: "2027-03-25",
    matches: event => /^https:\/\/montalvoarts\.org\/experience\/carriage-house-concerts\/taking-tangents-tour\/?(?:[?#].*)?$/.test(event.url || "")
      && /^(?:Comedian )?David Nihill: (?:Shelf Help|Taking Tangents Tour)$/.test(event.title || "")
      && /^(?:The )?Carriage House(?: Theatre)?(?:, Montalvo Arts Center(?:,.*)?)?$/.test(event.venue || ""),
    facts: {
      title: "David Nihill: Taking Tangents Tour", time: "7:30 PM",
      venue: "Carriage House Theatre", cost: "paid", costNote: "$52–$57 including fees",
      audienceAge: "adult", kidFriendly: false, sourceAudiences: ["Adults 18+"],
    },
    appendAttendanceNote: "Ages 18+; valid photo ID required for entry.",
    copyReplacements: [[/;\s*no start time given\./gi, "."]],
  },
  // These exact SJPL occurrences allow attendance without advance booking.
  // A capped signup form or phone-registration instruction does not make
  // optional signup mandatory. Keep the source's space-available condition
  // and stop overriding when its wording or explicit availability changes.
  // Evidence: docs/qa/2026-11-09-0307z-fact-check.md (fresh exact-ID responses).
  // November 11 recheck: the live form is ACTIVE. The known midnight-UTC
  // deadline came from interpreting its one-minute rule as one day. Repair
  // that stale computed closure only; later explicit booking notices win.
  // Evidence: docs/qa/2026-11-12-0307z-fact-check.md.
  {
    date: "2026-11-12",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a83721e4cb69d003e216ef3\/?$/.test(event.url || "")
      && event.venue === "Bascom Library" && event.time === "4:00 PM"
      && /\bregistration\s+(?:is\s+)?encouraged\s+but\s+not\s+required\b/i.test(event.description || "")
      && !/\bregistration\s+(?:is\s+)?(?:required|mandatory)\b|\bmust\s+(?:register|reserve|book)\b/i.test(event.description || "")
      && ![REGISTRATION_FULL, REGISTRATION_APPOINTMENT].includes(event.registration)
      && (event.registration !== REGISTRATION_CLOSED || event.registrationClosesBy === "2026-11-12T00:00:00.000Z")
      && !/\b(?:registration|event|program|session)\s+(?:is\s+)?(?:now\s+)?(?:closed|full)\b|\bno\s+(?:drop|walk)[-\s]?ins\b/i.test(`${event.description || ""} ${event.attendanceNote || ""}`),
    facts: {
      registration: REGISTRATION_NONE, registrationClosesBy: null,
      attendanceNote: "Registration is encouraged but not required.",
    },
  },
  {
    date: "2026-11-12",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6920f0bad6833e76917eb5e9\/?$/.test(event.url || "")
      && event.venue === "Rose Garden Library" && event.time === "5:00 PM"
      && /\bappointments\s+are\s+highly\s+encouraged\b/i.test(event.description || "")
      && /\bdrop-ins\s+can\s+be\s+taken\b[^.!?]*\bif\s+times\s+are\s+available\b/i.test(event.description || "")
      && !/\bregistration\s+(?:is\s+)?(?:required|mandatory)\b|\bmust\s+(?:register|reserve|book)\b|\bno\s+drop-ins\b|\bby\s+appointment\s+only\b/i.test(event.description || "")
      && ![REGISTRATION_FULL, REGISTRATION_CLOSED, REGISTRATION_APPOINTMENT].includes(event.registration),
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null },
  },
  // Shared RSS links sometimes open the first Mass on September 23 (454597).
  // SCU's event pages confirm the following 8 PM occurrences by startDate.
  ...[
    ["2026-11-11", "454604"], // docs/qa/2026-11-08-1907z-fact-check.md
    ["2027-01-06", "454612"],
  ].map(([date, id]) => ({
    date,
    matches: event => event.title === "Student Candlelight Mass"
      && /^Mission Santa Clara de As[ií]s$/.test(event.venue || "") && event.time === "8:00 PM"
      && ["454597", id].includes(SCU_MASS_URL.exec(event.url)?.[1]),
    facts: { url: `https://events.scu.edu/center-for-spirituality-and-faith/event/${id}-student-candlelight-mass` },
  })),
  // The dated Teen Center newsletter confirms the party; the city's program
  // page restricts membership to Mountain View/Los Altos students in grades
  // 6–12. Preserve the youth audience after generic text classification.
  // https://www.mountainview.gov/our-city/departments/community-services/recreation/youth-teens/teen-programs/the-view-teen-center
  // Evidence: docs/qa/2026-11-08-1007z-fact-check.md.
  {
    date: "2026-12-18",
    url: "https://anc.apm.activecommunities.com/mountainviewrecreation/activity/search/detail/19453?onlineSiteId=0&from_original_cui=true",
    facts: {
      cost: "free", audienceAge: "kids", kidFriendly: true,
      attendanceNote: "For Mountain View and Los Altos students in grades 6–12. A View Teen Center membership is required for activity registration.",
    },
  },
  // The foundation's exact public occurrence supplies the lost newsletter
  // link and free admission. An RSVP invitation is not a mandatory gate.
  // https://paacf.org/event/coritas-legacy-a-panel-discussion/
  // Evidence: docs/qa/2026-11-08-1007z-fact-check.md.
  {
    date: "2026-12-12",
    matches: event => /^Corita['’]s Legacy: A Panel Discussion$/.test(event.title || "")
      && /^Palo Alto Art Center(?:,|$)/.test(event.venue || "")
      && (!event.url || event.url === "https://paacf.org/event/coritas-legacy-a-panel-discussion/"),
    facts: { url: "https://paacf.org/event/coritas-legacy-a-panel-discussion/", cost: "free" },
  },
  // The organizer's dated ticket offer is free; this civil-liberties
  // gathering is community programming, not a visual-arts event. JAMsj's
  // original November newsletter independently confirms its museum offer
  // for 2027, despite the ticket page's stale 2026 year in that sentence.
  // https://www.eventbrite.com/e/fred-korematsu-day-of-civil-liberties-the-constitution-tickets-2003742722422
  // Evidence: docs/qa/2026-11-08-1007z-fact-check.md.
  {
    date: "2027-01-23",
    matches: event => /^https:\/\/www\.eventbrite\.com\/e\/fred-korematsu-day-of-civil-liberties-the-constitution-tickets-2003742722422\/?(?:[?#].*)?$/.test(event.url || ""),
    facts: { category: "community", cost: "free" },
    appendAttendanceNote: "The organizer asks visitors to RSVP for free admission to the Japanese American Museum of San Jose.",
  },
  // Retained November and December rows can lack the Chinese schedule that
  // fresh BiblioCommons records carry. Both dated listings give the same
  // walk-up ticket terms. November evidence: docs/qa/2026-11-08-0207z-fact-check.md.
  ...[
    ["2026-11-12", "6a7e0aa9d4b10d0030064609"],
    ["2026-11-12", "6a7e0a6ed4b10d00300645be"],
    ["2026-12-10", "6a7e0aa9d4b10d003006460d"],
    ["2026-12-10", "6a7e0a6ed4b10d00300645c2"],
  ].map(([date, id]) => ({
    date,
    url: `https://sjpl.bibliocommons.com/events/${id}`,
    aliasUrls: [`https://sjpl.bibliocommons.com/v2/events/${id}`],
    facts: {
      description: CALABAZAS_MANDARIN_ART_DESCRIPTION + " Admission is free, and seating is limited. Tickets are available at the Information Desk 30 minutes before the program starts.",
      attendanceNote: "Limited seating. Tickets are available at the Information Desk 30 minutes before the program starts.",
      blurb: CALABAZAS_MANDARIN_ART_BLURB,
    },
  })),
  // The Improv's own dated Event offers say SoldOut and its show cards offer
  // a waitlist, while Discovery still says onsale. Match the exact ticket
  // identities and clocks; no other performance inherits this availability.
  // https://improv.com/sanjose/event/taylor+tomlinson%3a+tries+out+new+ideas/14312864/
  // Evidence: docs/qa/2026-11-08-0207z-fact-check.md.
  ...[
    ["2027-01-22", "6:00 PM", "14312834"],
    ["2027-01-22", "8:15 PM", "14312844"],
    ["2027-01-23", "6:00 PM", "14312884"],
    ["2027-01-23", "8:15 PM", "14312874"],
    ["2027-01-24", "6:00 PM", "14312864"],
  ].map(([date, time, ticketId]) => ({
    date,
    matches: event => event.time === time && event.venue === "San Jose Improv"
      && /^Taylor Tomlinson: Tries Out New Ideas$/i.test(event.title || "")
      && new RegExp(`^https://www\\.ticketweb\\.com/event/taylor-tomlinson-tries-out-new-san-jose-improv-tickets/${ticketId}/?(?:[?#]|$)`).test(event.url || ""),
    facts: {
      registration: REGISTRATION_FULL,
      attendanceNote: "Sold out. The organizer offers a waitlist. Ages 21+. Two-item minimum purchase per person.",
    },
  })),
  // The venue's dated buttons and offers agree these shows were sold out on December 10.
  // https://improv.com/comic/jason%20cheny/
  // https://improv.com/sanjose/event/zoltan%2Bkaszas:%2Bworldwide(ish)%2Btour/14884623/
  ...[
    ["2026-12-18", "7:30 PM", "jason-cheny", "14861593"],
    ["2026-12-18", "9:45 PM", "jason-cheny", "14861603"],
    ["2026-12-19", "3:30 PM", "jason-cheny", "14447754"],
    ["2026-12-19", "7:00 PM", "jason-cheny", "14861613"],
    ["2026-12-19", "9:30 PM", "jason-cheny", "14861623"],
    ["2026-12-12", "7:00 PM", "zoltan-kaszas-worldwideish-tour", "14884653"],
  ].map(([date, time, slug, ticketId]) => ({
    date,
    matches: event => event.time === time && event.venue === "San Jose Improv"
      && event.url?.split(/[?#]/, 1)[0].replace(/\/$/, "") === `https://www.ticketweb.com/event/${slug}-san-jose-improv-tickets/${ticketId}`,
    facts: { registration: REGISTRATION_FULL, costNote: null },
    appendAttendanceNote: "San Jose Improv listed this show as sold out with a waitlist on December 10.",
  })),
  // The venue's dated show links and structured offers agree these tickets
  // were sold out with a waitlist when checked November 19.
  // https://improv.com/comic/gianmarco%20soresi/
  ...[
    ["2026-11-19", "7:30 PM", "14153314"],
    ["2026-11-19", "9:45 PM", "14740623"],
    ["2026-11-20", "7:30 PM", "14735683"],
    ["2026-11-20", "9:45 PM", "14735703"],
    ["2026-11-21", "7:00 PM", "14735723"],
    ["2026-11-21", "9:30 PM", "14735713"],
    ["2026-11-22", "6:00 PM", "14735693"],
    ["2026-11-22", "8:30 PM", "14811543"],
  ].map(([date, time, ticketId]) => ({
    date,
    matches: event => event.time === time && event.venue === "San Jose Improv"
      && event.url === `https://www.ticketweb.com/event/gianmarco-soresi-san-jose-improv-tickets/${ticketId}`,
    facts: {
      registration: REGISTRATION_FULL, costNote: null,
      attendanceNote: "Sold out as of November 19. San Jose Improv offers a waitlist. Ages 21+. Two-item minimum purchase per person.",
    },
  })),
  {
    date: "2026-11-18",
    url: "https://www.ticketweb.com/event/gianmarco-soresi-san-jose-improv-tickets/14984583",
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "San Jose Improv lists a waitlist. Check TicketWeb for current availability. Ages 21+. Two-item minimum purchase per person.",
    },
  },
  // The organizer cards omit the 18+ gate and five-session commitment. These
  // exact academy pages publish four evening classes and a Saturday skills
  // day; the listed clock below is the first class, not the entire academy.
  // Eventbrite keeps the numeric event ID when the title slug changes.
  // Evidence: docs/qa/2026-11-07-1907z-fact-check.md.
  // The department's 2027 flyer specifies who can enroll.
  // https://www.sccfd.org/wp-content/uploads/2026/10/CERT-2027_rev-compressed.pdf
  ...[
    {
      date: "2027-01-25",
      ticketId: "2003375376681",
      venue: "Campbell Community Center's Orchard City Banquet Hall",
      schedule: "Evening classes: January 25 and 27, February 1 and 3, 6–9 PM. Skills day: February 6, 8 AM–12:30 PM.",
    },
    {
      date: "2027-04-05",
      ticketId: "2003529728351",
      venue: "Los Altos Hills Town Hall",
      schedule: "Evening classes: April 5, 7, 12 and 14, 6–9 PM. Skills day: April 17, 8 AM–12:30 PM.",
      blurb: "Adults 18 and older can register for County Fire's five-session disaster preparedness academy at Los Altos Hills Town Hall.",
    },
  ].map(({ date, ticketId, venue, schedule, blurb }) => {
    // Use the same complete schedule on the card and the detail page. A
    // second wording causes the page to show all five dates twice.
    const attendanceNote = `Ages 18+. Open to people who live or work in County Fire's service area. Registration required. Attend all five sessions to graduate. ${schedule} Residents get registration priority.`;
    return {
      date,
      matches: event => /^https:\/\/(?:www\.)?eventbrite\.com\/e\/(?:[^/?#]+-tickets-)?(\d+)\/?(?:[?#].*)?$/
        .exec(event.url || "")?.[1] === ticketId,
      facts: {
        category: "education", endTime: "9:00 PM", registration: REGISTRATION_REQUIRED,
        audienceAge: "adult", sourceAudiences: ["Adults, ages 18+"], kidFriendly: false,
        description: attendanceNote, attendanceNote,
        blurb: blurb ?? `Adults 18 and older must register in advance for County Fire's five-session disaster preparedness academy at ${venue}.`,
      },
    };
  }),
  // Both exact November 15 ticket instances say sold out and offer a waitlist.
  // The overview is a duplicate of the morning occurrence at its stated clock,
  // not a third workshop. The old newsletter's finish times are unconfirmed.
  // Evidence: docs/qa/2026-11-07-1407z-fact-check.md.
  ...[["3276", "10:00 AM"], ["3277", "3:00 PM"]].map(([performance, time]) => ({
    date: "2026-11-15",
    matches: (event) => new RegExp(`^https://my\\.montalvoarts\\.org/3275/${performance}/?(?:[?#]|$)`).test(event.url || "")
      || (time === event.time && /^https:\/\/my\.montalvoarts\.org\/overview\/3275\/?(?:[?#]|$)/.test(event.url || "")),
    facts: {
      url: `https://my.montalvoarts.org/3275/${performance}`,
      time, endTime: null, cost: "paid", registration: REGISTRATION_FULL,
      venue: "Creekside Studio at Montalvo Arts Center",
      address: MONTALVO_VISITOR_ADDRESS,
      sourceAudiences: ["Adults"], audienceAge: "adult", kidFriendly: false,
      attendanceNote: "Sold out. The organizer offers a waitlist. All supplies are included in the workshop fee.",
      blurb: "This wreath-making workshop at Montalvo's Creekside Studio is sold out; the organizer offers a waitlist.",
    },
  })),
  // Athletics and its box office give the tipoff. The noon newsletter row
  // describes the pregame kids zone; Localist's free youth offer is conditional.
  // https://gostanford.com/news/2026/12/04/mens-basketball-hosts-pacific-for-cardinal-kids-day
  {
    date: "2026-12-06",
    matches: event => {
      if (event.venue !== "Maples Pavilion"
          || !/^Cardinal Kids Day(?:: Stanford Men['’]s Basketball vs\. Pacific| at (?:Stanford vs\. Pacific )?Men['’]s Basketball)$/i.test(event.title || "")) {
        return false;
      }
      const url = (event.url || "").split(/[?#]/, 1)[0].replace(/\/$/, "");
      if (event.source === "Stanford Events") {
        return url === "https://events.stanford.edu/event/cardinal-kids-day-at-mens-basketball";
      }
      return event.source === "City Newsletter" && [
        "", STANFORD_PACIFIC_TICKETS,
        "https://gostanford.com/promotions/mens-basketball-promotions",
        "https://gostanford.com/news/2026/11/29/mens-basketball-flies-past-pilots-81-60",
      ].includes(url);
    },
    facts: {
      title: "Cardinal Kids Day: Stanford Men's Basketball vs. Pacific",
      url: STANFORD_PACIFIC_TICKETS,
      time: "1:00 PM", endTime: null, category: "sports",
      cost: "paid",
      costNote: STANFORD_KIDS_DAY_ADMISSION,
      kidFriendly: true, audienceAge: "all",
    },
    appendAttendanceNote: STANFORD_KIDS_DAY_ADMISSION,
  },
  // The promotions page calls March 14 a Saturday. Stanford's box office
  // confirms Sunday and all three opponents for this particular meet.
  {
    date: "2027-03-14",
    matches: event => event.source === "City Newsletter"
      && event.url === "https://gostanford.com/promotions/womens-gymnastics-promotions"
      && event.venue === "Maples Pavilion" && /\bgymnastics quad meet\b/i.test(event.title || "")
      && /The flyer labels the date ['’]Sat, Mar\. 14['’]\./.test(event.description || ""),
    facts: {
      url: "https://tickets.gostanford.com/events/womens-gymnastics-quad-meet-arizona-state-sacram-maub6a",
    },
    copyReplacements: [
      [/Home quad meet vs\. Sac State, Washington and ASU, with Senior Day and a T-shirt giveaway\./g,
        "Stanford hosts Sacramento State, Washington and Arizona State for Senior Day. T-shirts are available while supplies last."],
      [/\s*The flyer labels the date ['’]Sat, Mar\. 14['’]\./g, ""],
    ],
  },
  // The box office confirms the venue, paid adult ticket and grade limit.
  // https://gostanford.com/promotions/womens-basketball-promotions
  {
    date: "2027-01-10",
    matches: event => event.source === "City Newsletter" && event.city === "palo-alto"
      && event.url === "https://tickets.gostanford.com/events/6aa88823650115edc110877b/6ae0ee2b4cc8da8adb6c0e11"
      && (!event.venue || event.venue === "Maples Pavilion") && !event.virtual,
    facts: {
      venue: "Maples Pavilion", address: "655 Campus Drive, Stanford, CA 94305",
      cost: "paid", costNote: STANFORD_KIDS_DAY_ADMISSION,
      blurb: "Watch Stanford play NC State in women's basketball. " + STANFORD_KIDS_DAY_ADMISSION,
    },
    copyReplacements: [
      [/Fans can get up to two free kids['’] tickets with (?:the purchase of a|each) paid adult ticket\./g, STANFORD_KIDS_DAY_ADMISSION],
      [/(?:With the purchase of one adult ticket, fans|Fans who buy one adult ticket) can get up to two free youth tickets\./g, STANFORD_KIDS_DAY_ADMISSION],
    ],
  },
  // The county lists the walk-in entrance at Vasona and event parking at
  // Netflix. Keep each date's provider availability intact.
  // https://parks.santaclaracounty.gov/FantasyofLights
  ...["2026-12-05", "2026-12-06", "2026-12-12", "2026-12-13"].map(date => ({
    date,
    title: /^Fantasy of Lights Walk-Thru$/i,
    venue: /^Vasona Lake County Park$/i,
    facts: event => ({
      url: VASONA_LIGHTS_TICKETS,
      address: "333 Blossom Hill Road, Los Gatos, CA 95032",
      time: "4:00 PM", endTime: "9:00 PM", cost: "paid",
      costNote: VASONA_LIGHTS_ADMISSION,
      audienceAge: "all",
      attendanceNote: event.attendanceNote?.includes(VASONA_LIGHTS_ARRIVAL)
        ? event.attendanceNote
        : [event.attendanceNote, VASONA_LIGHTS_ARRIVAL].filter(Boolean).join(" "),
    }),
    copyReplacements: [[/including children under 3\b/gi, "including children ages 3 and under"]],
    appendAttendanceNote: `${VASONA_LIGHTS_ADMISSION} Everyone needs a ticket. Buy ahead to guarantee entry. Last entry is at 8:30 PM.`,
  })),
  // The downtown newsletter lacks the genre and only supplies a venue name.
  // The venue's occurrence page lists the concert, address and ticket link.
  {
    date: "2026-12-04",
    url: "https://www.sanjose.org/theaters/events/mannheim-steamroller-christmas",
    aliasUrls: ["https://www.ticketmaster.com/event/1C0064E73C898214"],
    facts: { category: "music", cost: "paid", address: "135 West San Carlos Street, San Jose, CA 95113" },
  },
  // Stanford's published schedule gives the Stony Brook game a 6 PM start.
  {
    date: "2027-02-05",
    url: "https://gostanford.com/sports/womens-lacrosse/schedule/season/2027",
    copyReplacements: [[/\s*The start time was not given in the email\./i, ""]],
  },
  // https://www.projecthumanekind.org/
  {
    date: "2026-12-15",
    url: "https://paloalto.bibliocommons.com/events/6aac872065abe8002a7a2a4e",
    aliasUrls: ["https://paloalto.bibliocommons.com/v2/events/6aac872065abe8002a7a2a4e"],
    copyReplacements: [[/\bProject Humane Kind\b/gi, "Project HumaneKind"]],
  },
  {
    date: "2026-12-06",
    matches: (event) => event.source === "City Newsletter" && event.venue === "Bing Concert Hall"
      && /^https:\/\/ticketing\.purchase\.live\.stanford\.edu\/stanfordlive\/website\/ChooseSeats\.aspx$/i.test((event.url || "").split("?")[0])
      && new URL(event.url).searchParams.get("EventInstanceId") === "33401",
    facts: { cost: "paid" },
  },
  // The school district's December 4 notice names the ballroom and requires
  // signup. The city's facility directory gives the ballroom's street address.
  // https://columbia.sesd.org/about-us/cms-weekly-update
  // https://www.sunnyvale.ca.gov/recreation-and-community/facility-rentals/park-and-facility-amenities
  {
    date: "2026-12-04",
    matches: (event) => event.source === "City Newsletter" && event.city === "sunnyvale"
      && /^https:\/\/anc\.apm\.activecommunities\.com\/sunnyvaleactivities\/activity\/search\/detail\/1704(?:[/?#]|$)/.test(event.url || ""),
    facts: {
      venue: "Sunnyvale Recreation Center Ballroom",
      address: "550 E. Remington Drive, Sunnyvale, CA 94087",
      cost: "paid", costNote: "$30 resident; $38 nonresident. $5 sibling discount when registering together.",
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "For children ages 5–11. Register through the city's linked activity catalog.",
    },
    copyReplacements: [[/\bRegistration required; \$30 resident, \$38 nonresident\./g,
      "$30 resident, $38 nonresident. The city newsletter links to activity registration."]],
  },
  // The November 18 bulletin says the December 3 tea has sold out.
  {
    date: "2026-12-03",
    matches: (event) => event.source === "City Newsletter" && event.city === "los-gatos"
      && event.title === "PCLG Christmas Tea" && event.venue === "Presbyterian Church of Los Gatos"
      && (!event.url || event.url === "https://www.pclg.org/this-week/2026-11-11.pdf"
        || event.url === PCLG_NOVEMBER_18_BULLETIN),
    facts: {
      url: PCLG_NOVEMBER_18_BULLETIN,
      cost: "paid",
      costNote: "$25 per ticket.",
      registration: REGISTRATION_FULL,
      attendanceNote: "The church announced that tickets are sold out.",
    },
    copyReplacements: [[/\s*\bTickets are \$25\b[^.!?]*(?:[.!?]|$)/i, ""]],
  },
  {
    date: "2026-12-05",
    matches: (event) => event.source === "City Newsletter" && event.city === "palo-alto"
      && event.title === "Mindfulness Meditation with Phuong Pham" && event.venue === "Palo Alto Art Center"
      && ![REGISTRATION_REQUIRED, REGISTRATION_FULL, REGISTRATION_CLOSED, REGISTRATION_APPOINTMENT].includes(event.registration),
    facts: {
      // The library and Art Center describe the same 1–2 PM session. Sharing
      // the library URL lets slot deduplication and retired pages find it.
      url: PALO_ALTO_ART_CENTER_MEDITATION_URL,
      venue: "Palo Alto Art Center, Meeting Room",
      cost: "free", registration: REGISTRATION_NONE,
      attendanceNote: "No registration required. Children under 10 must be accompanied by an adult.",
    },
    copyReplacements: [[/\bin the Art Center galleries\b/gi, "in the Art Center meeting room"]],
  },
  {
    date: "2026-12-05",
    matches: event => event.url === PALO_ALTO_ART_CENTER_MEDITATION_URL
      && event.venue === "Art Center Meeting Room",
    facts: { venue: "Palo Alto Art Center, Meeting Room" },
  },
  // The Art Center's November newsletter confirms the Saturday workshops.
  // The public city catalog supplies the fees and participant signup rules.
  ...[
    ["Two-Day Clay Gingerbread House Workshop", "$120", "Family Workshop: Mini Clay Gingerbread Houses"],
    ["Two-Day Family Jewelry Making Workshop", "$90", "50453"],
  ].map(([title, costNote, catalogSearch]) => ({
    date: "2026-12-05",
    matches: event => event.source === "City Newsletter" && event.city === "palo-alto"
      && event.title === title && event.venue === "Palo Alto Art Center",
    facts: {
      kidFriendly: true, cost: "paid", costNote, registration: REGISTRATION_REQUIRED,
      url: `https://ca-paloalto.civicrec.com/CA/palo-alto-ca/catalog?filter=${encodeURIComponent(btoa(`search=${encodeURIComponent(catalogSearch)}`))}`,
    },
    appendAttendanceNote: "Register every participant, including at least one adult per family.",
  })),
  // Pacific Art League's booking calendar lists this session at $100.
  // https://www.pacificartleague.org/class?eventtemplate=1550-12-12-cute-kawaii-winter-wonderland-workshop-ages-712
  {
    date: "2026-12-12",
    matches: event => event.source === "City Newsletter" && event.city === "palo-alto"
      && event.title === "Youth Workshop: Cute Kawaii Winter Wonderland" && event.venue === "Pacific Art League",
    facts: event => ({
      url: event.url || "https://www.pacificartleague.org/class?eventtemplate=1550-12-12-cute-kawaii-winter-wonderland-workshop-ages-712",
      ...(event.cost == null ? { cost: "paid", costNote: "$100" } : {}),
    }),
  },
  {
    date: "2026-11-17",
    url: "https://events.sjsu.edu/event/de-risking-for-startups-through-partnerships-hosted-by-emumba-x-silicon-valley-sbdc-x-aws",
    facts: { cost: "free", endTime: "8:00 PM" },
  },
  // The current venue page and its exact, rescheduled ticket record disagree.
  // Neither establishes a single confirmed clock. Keep the concert with a
  // visible source-conflict notice, without borrowing either clock in backfill.
  {
    date: "2026-12-06",
    url: "https://www.sapcenter.com/events/detail/rush-2",
    aliasUrls: ["https://www.ticketmaster.com/rush-fifty-something-san-jose-california-12-06-2026/event/1C006355EC78A84D"],
    facts: {
      time: null, endTime: null, category: "music", attendanceStatus: "needs-confirmation",
      attendanceNote: "SAP Center lists 7 PM; Ticketmaster lists 7:30 PM for this rescheduled concert. Confirm the start with the venue before going.",
    },
  },
  // Sparse newsletter copies won deduplication without the organizer's entry
  // terms. Keep these exact dated occurrences consistent with the full ticket
  // records and the city's original bulletin, including retained cards.
  // Evidence: docs/qa/2026-11-07-0507z-fact-check.md.
  {
    date: "2026-11-08",
    matches: (event) => /^https:\/\/www\.eventbrite\.com\/e\/49ers-vs-raiders-the-ultimate-football-watch-party-at-fuze-tickets-2003954792730(?:[/?#]|$)/.test(event.url || ""),
    facts: {
      cost: "low", costNote: "$5 in advance; $10 at the door.",
      kidFriendly: false, audienceAge: "adult", sourceAudiences: ["Adults, ages 21+"],
      attendanceNote: "Ages 21+. Tickets are $5 in advance or $10 at the door.",
    },
  },
  {
    date: "2026-11-08",
    url: "https://improv.com/sanjose/comic/tyler+fischer/",
    aliasUrls: ["https://www.ticketweb.com/event/tyler-fischer-san-jose-improv-tickets/14934463"],
    facts: {
      cost: "paid", kidFriendly: false, audienceAge: "adult", sourceAudiences: ["Adults, ages 21+"],
      attendanceNote: "Ages 21+. The showroom requires a two-item minimum purchase per person.",
    },
  },
  {
    date: "2026-11-13",
    matches: (event) => /^https:\/\/anc\.apm\.activecommunities\.com\/santaclara\/activity\/search\/detail\/30217(?:[/?#]|$)/.test(event.url || ""),
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Pre-registration is required. For elementary school children.",
    },
  },
  // Exact first-party occurrence body says registration is recommended but
  // not required. Its enabled seat form alone does not establish a mandate.
  // Preserve a subsequent explicit closed/full state or changed requirement.
  // Evidence: docs/qa/2026-11-07-0107z-fact-check.md.
  {
    date: "2026-11-10",
    matches: (event) => event.url === "https://sjpl.bibliocommons.com/events/6a85eceebe14820029887e87"
      && /\bregistration\s+(?:is\s+)?recommended\s+but\s+not\s+required\b/i.test(sourceText(event))
      && !/\bregistration\s+(?:is\s+)?(?:required|mandatory)\b|\bmust\s+(?:register|reserve|book)\b/i.test(sourceText(event))
      && ![REGISTRATION_FULL, REGISTRATION_CLOSED, REGISTRATION_APPOINTMENT].includes(event.registration),
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null, attendanceNote: "Registration is recommended but not required." },
  },
  // The received county notice names this observance, clock and place. It
  // does not establish who organizes the whole parade or who will march.
  {
    date: "2026-11-11",
    matches: (event) => event.source === "City Newsletter" && event.city === "san-jose"
      && /^MOAA Silicon Valley Veterans Day Parade & Ceremony$/i.test(event.title || ""),
    facts: {
      title: "MOAA Silicon Valley Veterans Day Parade & Ceremony",
      description: "Veterans Day parade and ceremony in downtown San Jose, listed in Supervisor Otto Lee's community newsletter.",
      blurb: "Attend the MOAA Silicon Valley Veterans Day parade and ceremony in downtown San Jose.",
    },
  },
  // The current organizer records put booking instructions outside the short
  // display excerpt. Preserve the verified dates when cached cards are read.
  // Evidence: docs/qa/2026-11-06-2007z-fact-check.md.
  {
    date: "2026-11-07",
    url: "https://events.stanford.edu/event/16th-bita-prize-for-persian-arts-celebrating-sima-bina",
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Free ticket required.",
    },
  },
  {
    date: "2026-11-14",
    url: "https://www.gamblegarden.org/event/novembersaturday/",
    facts: {
      cost: "free",
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Register for timed entry at 10:00 AM, 10:30 AM, or 11:00 AM. All Second Saturday guests, when you arrive, please check in at one of our two Welcome Tables in order to enjoy the Second Saturday tours and special activities.",
    },
  },
  // Broadway San Jose renamed this single November 27, 7 PM concert. Its
  // performance table marks that same booking as ASL interpreted; Ticketmaster
  // still carries the old title. Align identity before deduplication and keep
  // the access detail on the surviving first-party card.
  // https://broadwaysanjose.com/shows/the-carpenters-songbook-at-christmas/
  // Evidence: docs/qa/2026-11-06-1307z-fact-check.md.
  {
    date: "2026-11-27",
    url: "https://www.sanjose.org/theaters/events/carpenters-songbook-christmas",
    aliasUrls: ["https://www.ticketmaster.com/the-carpenters-songbook-a-live-celebration-san-jose-california-11-27-2026/event/1C0064E1DECF3956"],
    facts: {
      title: "The Carpenters Songbook: At Christmas",
      venue: "Center for the Performing Arts",
      attendanceNote: "ASL interpretation is available for this performance.",
    },
  },
  // Fresh organizer pages confirm the acronym and farm eligibility omitted by
  // sparse source excerpts. Preserve these reviewed dates in cached cards too.
  // Evidence: docs/qa/2026-11-06-1007z-fact-check.md.
  {
    date: "2026-11-16",
    url: "https://events.sjsu.edu/event/eci-speaker-series-featuring-dr-heidi-emberling",
    facts: { title: "ECI Speaker Series Featuring Dr. Heidi Emberling" },
  },
  {
    date: "2026-11-07",
    url: "https://events.stanford.edu/event/copy-of-volunteering-at-the-stanford-educational-farm",
    facts: {
      attendanceNote: "We welcome volunteers 10 years old and older. Those between 10 and 14 years old are required to have a guardian actively volunteering alongside them for the duration of the volunteer session.",
    },
  },
  // The newly added occurrences were checked against full organizer records.
  // Keep sparse/cached rows and retired pages consistent with those records.
  // Evidence: docs/qa/2026-11-06-0607z-fact-check.md.
  {
    date: "2027-01-16",
    url: "https://www.ticketmaster.com/harlem-globetrotters-rivalry-tour-presented-by-san-jose-california-01-16-2027/event/1C00650CF372571B",
    facts: { category: "sports" },
  },
  {
    date: "2026-11-11",
    url: "https://events.scu.edu/library/event/521864-find-your-space-in-the-library",
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "SCU addresses this library orientation to commuter and transfer students. Confirm public eligibility with the organizer before attending.",
    },
  },
  // Full organizer records reviewed November 5, including the hash-verified
  // retained Stanford response. Sparse excerpts omit attendance restrictions.
  // Evidence: docs/qa/2026-11-06-0507z-fact-check.md.
  {
    date: "2026-11-11",
    url: "https://events.scu.edu/leavey-school-of-business/event/525136-dnaxai-series-demo-day-see-it-try-it-use-it-ai",
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The organizer addresses this workshop to Leavey faculty and asks for an RSVP by November 9. Confirm public eligibility with SCU before attending.",
    },
  },
  {
    date: "2027-01-16",
    url: "https://www.ticketmaster.com/mvp-court-pass-check-in-by-san-jose-california-01-16-2027/event/1C00650BEAA35A61",
    facts: {
      attendanceNote: "This optional pregame upgrade requires a separate Harlem Globetrotters game ticket. It is not admission to the main event.",
    },
  },
  {
    date: "2026-11-06",
    url: "https://events.stanford.edu/event/omac-first-fridays",
    facts: {
      category: "community",
      venue: "EVGR Pub & Beer Garden",
      description: "The Office for Military-Affiliated Communities hosts a social gathering for military-affiliated community members, including veterans and families, at EVGR Pub & Beer Garden.",
      blurb: "Military-affiliated community members can meet at EVGR Pub & Beer Garden for OMAC's First Friday gathering.",
      attendanceNote: "Open to military-affiliated community members, including veterans and families.",
    },
  },
  {
    date: "2026-11-06",
    url: "https://events.stanford.edu/event/first-fridays-at-ida-social",
    facts: { title: "First Fridays at IDA (Social)" },
  },
  {
    date: "2026-11-07",
    url: "https://sunnyvale.libcal.com/event/17603300",
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Registration is required; walk-ins are welcome if space remains. Supplies are limited. For teens in grades 6–12.",
    },
  },
  // These two newsletter titles point to Santa Clara's same numbered
  // November 5 calendar event, at the same time in the same library room.
  // Normalize before URL deduplication and when resolving retired aliases.
  {
    date: "2026-11-05",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/114903/",
    aliasUrls: ["https://www.sclibrary.org/Home/Components/Calendar/Event/114903/7953?curm=11&cury=2026"],
    facts: { url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/114903/" },
  },
  // Organizer records and ticket pages reviewed November 5. Apply these
  // before URL deduplication so sparse newsletter copies cannot reappear.
  // Evidence: docs/qa/2026-11-06-0207z-fact-check.md.
  {
    date: "2026-11-06",
    url: "https://events.stanford.edu/event/ewear-health-prize-stanford-u-2026",
    facts: { category: "education" },
  },
  {
    date: "2026-11-08",
    url: "https://tickets.gostanford.com/events/womens-basketball-vs-uc-davis-xp06qg",
    aliasUrls: ["https://www.espn.com/watch/player/_/eventCalendarId/401915979?gameId=401915979&sourceLang=en&om-navmethod=espn%3Aglobalsearch%3Aresults"],
    facts: {
      url: "https://tickets.gostanford.com/events/womens-basketball-vs-uc-davis-xp06qg",
      venue: "Maples Pavilion",
      address: "655 Campus Drive, Stanford, CA 94305",
    },
  },
  {
    date: "2026-11-08",
    url: "https://tickets.gostanford.com/events/acc-mens-soccer-championship-quarterfinals-1yr8bl",
    facts: { address: "641 Nelson Road, Stanford, CA 94305" },
  },
  {
    date: "2026-11-10",
    url: "https://events.scu.edu/leavey-school-of-business/event/521785-queer-qualified-networking-101",
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "SCU labels this a Student Organizations / Undergraduate Business workshop. Confirm public eligibility with the organizer before attending.",
    },
  },
  {
    date: "2026-11-10",
    url: "https://events.scu.edu/library/event/521863-find-your-space-in-the-library",
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "SCU addresses this library orientation to commuter and transfer students. Confirm public eligibility with the organizer before attending.",
    },
  },
  // The published reminder URLs must resolve to the verified programs too.
  // Scope these date corrections to the exact reviewed 2026 source rows;
  // never infer another program from a reused title or future calendar year.
  ...["2026-11-05", "2026-11-06"].map(date => ({
    date, url: "https://events.sjsu.edu/event/campus-reading-program-november-9-events",
    facts: { ...SJSU_NOVEMBER_READING, date: "2026-11-09", displayDate: "Mon, Nov 9" },
  })),
  ...["2026-11-05", "2026-11-06", "2026-11-09"].map(date => ({
    date, url: "https://events.sjsu.edu/event/silent-movie-classic-with-live-score-performance-dont-miss-it",
    facts: { ...SJSU_NOVEMBER_METROPOLIS, date: "2026-11-10", displayDate: "Tue, Nov 10" },
  })),
  // The live listing now identifies only the one-hour discussion and names
  // campus audiences. Do not restore the former combined discussion/film
  // card through sparse snapshots or retired URLs. Public access is unconfirmed.
  // Evidence: docs/qa/2026-11-06-0007z-fact-check.md.
  {
    date: "2026-11-09", url: "https://events.sjsu.edu/event/campus-reading-program-november-9-events",
    facts: SJSU_NOVEMBER_READING,
  },
  // The full Stanford body requires registration and gives a November 3
  // deadline, both lost by excerpt truncation. Do not invent a cutoff clock
  // or claim a late booking is available.
  {
    date: "2026-11-06", url: "https://events.stanford.edu/event/knight-initiative-rosenkranz-aging-joint-symposium",
    facts: {
      category: "education", cost: "free", registration: REGISTRATION_REQUIRED, attendanceStatus: "needs-confirmation",
      attendanceNote: "Free; registration is required. The organizer asks attendees to register by November 3. Confirm late registration with the organizer before going.",
    },
  },
  {
    date: "2026-11-06", url: "https://events.stanford.edu/event/artificial-intelligence-regulatory-policy-landscapes",
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Online via Zoom. Register through ALA-GODORT's Friday Chats page to receive the link.",
    },
  },
  // The broad calendar tags conflict with the explicitly named campus
  // audience. The shared suppression withholds this occurrence; keep its
  // retired leaf and sparse copies qualified without claiming cancellation.
  {
    date: "2026-11-06", url: "https://events.stanford.edu/event/collab-lab-nov6",
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The description invites Stanford faculty, staff and students, while the calendar audience tags say General Public and Everyone. Confirm public eligibility with the organizer.",
    },
  },
  // The museum's November 7 celebration starts at 10 AM; 10:40 is its first
  // performance, which newsletter intake mistook for the event's start.
  // Normalize both newsletter copies and the calendar listing before dedup.
  // https://www.cdm.org/event/diwali/
  // Evidence: docs/qa/2026-11-05-1707z-fact-check.md.
  {
    date: "2026-11-07",
    title: /^Diwali(?:: Festival of Lights| Cultural Celebration)$/i,
    venue: /^Children's Discovery Museum(?: of San Jose)?(?:,|$)/i,
    facts: {
      title: "Diwali: Festival of Lights",
      time: "10:00 AM", endTime: "3:30 PM",
      venue: "Children's Discovery Museum",
      address: "180 Woz Way, San Jose, CA 95110",
      url: "https://www.cdm.org/event/diwali/",
      cost: "paid",
      blurb: "Celebrate Diwali with lamp-making, Rangoli art, storytelling, music and dance at the Children's Discovery Museum.",
    },
  },
  // The dated organizer page and its Event schema confirm this storytime's
  // place and clocks, but do not name a book. Keep the verified occurrence
  // without the unconfirmed book/author claim or subscriber tracking URL.
  // https://www.cdm.org/event/all-ages-storytime-2-2/2026-11-10/
  // Evidence: docs/qa/2026-11-05-1707z-fact-check.md.
  {
    date: "2026-11-10",
    title: /^All Ages Storytime(?:: Chugga Chugga Choo Choo)?$/i,
    venue: /^Brandenburg Theatre(?:, Children's Discovery Museum of San Jose(?:,|$)|$)/i,
    facts: {
      title: "All Ages Storytime",
      time: "11:30 AM", endTime: "12:00 PM",
      url: "https://www.cdm.org/event/all-ages-storytime-2-2/2026-11-10/",
      description: "All-ages storytime in the museum's Lee & Diane Brandenburg Theatre.",
      blurb: "Join an all-ages storytime in the museum's Brandenburg Theatre.",
    },
  },
  // The December 17 import misspells the author's name. Macmillan
  // credits both text and illustrations to Kazuno Kohara.
  // https://us.macmillan.com/books/9780312604462/herecomesjackfrost/
  {
    date: "2026-12-22",
    matches: event => event.url === "https://www.cdm.org/recurring-event/all-ages-storytime/"
      && /\bHere Comes Jack Frost\b/i.test(event.title || ""),
    copyReplacements: [[/\bKazuna Kahara\b/g, "Kazuno Kohara"]],
  },
  // The museum's November 26 newsletter names this book for December 1.
  {
    date: "2026-12-01",
    matches: event => /^Polar Bear, Polar Bear, What Do You Hear\? All Ages Storytime$/i.test(event.title || "")
      && event.url === "https://www.cdm.org/recurring-event/all-ages-storytime/",
    copyReplacements: [[
      /^Weekly all-ages storytime featuring Bill Martin Jr\.'s book\./,
      "The December 1 all-ages storytime features Bill Martin Jr.'s book.",
    ]],
  },
  // The dated December 14 listing shows 2 PM, while the same description
  // advertises 1 PM for December 14–16. Keep the per-occurrence time.
  // https://sjpl.bibliocommons.com/events/6b06060b3377ce00332d69b5
  {
    dateFrom: "2026-12-10", dateThrough: "2026-12-16",
    matches: event => event.source === "San Jose Public Library" && event.venue === "Almaden Library"
      && event.title === "Fall Finals Study Hall",
    copyReplacements: [
      [
        "after school from 3:00 PM to 30 minutes before closing on weekdays from Monday, December 7 through Wednesday, " +
          "December 16, except Tuesday, December 8. December 14-16 the space will open at 1 p.m. Light refreshments provided.",
        "after school. Light refreshments will be provided.",
      ],
      [
        " The room will be open from 3:00 PM until 30 minutes before the library closes on weekdays from Monday, " +
          "December 7, through Wednesday, December 16, except Tuesday, December 8. On December 14–16, the room will open at 1 PM.",
        "",
      ],
    ],
  },
  // This occurrence's booking panel conflicts with its no-registration prose.
  // Preserve the gate, disclose the conflict, and use the current published
  // November 7, 4 PM deadline rather than the stale November 5 cutoff.
  // Evidence: docs/qa/2026-11-05-1007z-fact-check.md.
  {
    date: "2026-11-07", url: "https://sjpl.bibliocommons.com/events/6a3ec53af56bd86e00b94805",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6a3ec53af56bd86e00b94805"],
    facts: {
      registrationClosesBy: "2026-11-08T00:00:00.000Z",
      attendanceStatus: "needs-confirmation",
      attendanceNote: "Ages 8–14. The library's booking panel requires registration, while its description says no registration is required. Confirm attendance requirements with Almaden Library before going.",
    },
  },
  // The dated Almaden booking panel says all places are taken. The resolved
  // registration window ends at the session's December 5 start, while the
  // calendar's template moves the deadline two days earlier.
  // https://sjpl.bibliocommons.com/v2/events/6a3ec53af56bd86e00b94806
  {
    date: "2026-12-05",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a3ec53af56bd86e00b94806\/?$/.test(event.url || "")
      && [REGISTRATION_FULL, REGISTRATION_CLOSED].includes(event.registration)
      && /\bno registration is required\b/i.test(event.description || ""),
    facts: event => ({
      ...(event.registrationClosesBy === "2026-12-04T00:00:00.000Z"
        ? { registrationClosesBy: "2026-12-06T00:00:00.000Z" } : {}),
      attendanceStatus: "needs-confirmation",
    }),
    copyReplacements: [[/\bSpace is limited[,;]\s+no registration is required\./gi, "Space is limited."]],
    appendAttendanceNote: "The library's booking panel shows no seats available. Its description says no signup is needed. Confirm walk-in availability with Almaden Library before going.",
  },
  // Berryessa's December 5, 2026 listing still carries the 2024–25 display
  // dates and a promise tied to that old span. Keep the dated event details.
  {
    date: "2026-12-05", url: "https://sjpl.bibliocommons.com/events/6aff33ed0ad4ed003a0459ae",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6aff33ed0ad4ed003a0459ae"],
    copyReplacements: [[
      /\s*Winter Wonderland on Display:\s*December 2, 2024\s*[-–—]\s*January 2, 2025\.(?:\s*This event may last only one magical afternoon, but you'll have a full month to capture the perfect photo\.)?/gi,
      "",
    ]],
  },
  // Midpen's calendar and sign-up title say West Leg. The sign-up
  // description says South Leg. Keep the official title and remove the
  // conflicting route description while the organizer's copy disagrees.
  // https://volunteer.openspace.org/need/detail/?need_id=1349677
  {
    date: "2027-01-21",
    url: "https://www.openspace.org/events/volunteer-projects/rancho-san-antonio-preserve-trail-maintenance-wildcat-loop-trail-west-leg",
    copyReplacements: [
      [/\bWildcat Loop Trail['’]s south leg along a creek\b/gi, "Wildcat Loop Trail"],
      [/\bthe south leg of the Wildcat Loop Trail along a creek\b/gi, "the Wildcat Loop Trail"],
    ],
  },
  // The organizer separates Sunday's 11am–2pm bag sale from its 2–4pm
  // bulk sale. The newsletter merged their hours; protect this occurrence
  // before intake normalization and cached blurb refresh, without creating
  // another sale or changing the Saturday members/public schedule.
  // https://mvlibraryfriends.org/book-sales/
  // Evidence: docs/qa/2026-11-05-0907z-fact-check.md.
  {
    date: "2026-11-08",
    matches: (event) => /^Friends of the Library Book Sale \(Bag Sale\)$/i.test(event.title || "")
      && /^Bookmobile garage on Mercy Street(?:, next to the Mountain View Public Library underground parking lot)?$/i.test(event.venue || "")
      && (event.city === "mountain-view" || /Mountain View Public Library/i.test(event.venue || "")),
    facts: {
      endTime: "2:00 PM", url: "https://mvlibraryfriends.org/book-sales/",
      attendanceNote: "Fill-a-Bag Sale ends at 2 PM. A separate bulk sale runs 2–4 PM at $1 per foot length.",
    },
  },
  // The staff can speak Vietnamese; the club practices beginner English.
  // These exact organizer records share this description. Protect their
  // cached blurb without projecting additional dates or changing attendance.
  // Evidence: docs/qa/2026-11-05-0507z-fact-check.md and 2026-11-11-1007z-fact-check.md.
  ...[
    ["2026-11-06", "6a50271ecca66c2f00a26762"],
    ["2026-11-07", "6a751bec3f18b57d5233feb7"],
    ["2026-11-13", "6a50271ecca66c2f00a26763"],
    ["2026-11-14", "6a751bec3f18b57d5233feb8"],
  ].map(([date, id]) => ({
    date, url: `https://sjpl.bibliocommons.com/events/${id}`,
    aliasUrls: [`https://sjpl.bibliocommons.com/v2/events/${id}`],
    facts: { blurb: "Practice beginner English conversation with library staff who speak Vietnamese at Seven Trees Library." },
  })),
  // The complete organizer credit names Lan A. Li. The preview normalizer
  // previously treated the initial as a sentence end and the cached blurb
  // copied that incomplete name. Protect the existing dated occurrence.
  // https://events.stanford.edu/event/no-ideas-but-in-things
  // Evidence: docs/qa/2026-11-05-0407z-fact-check.md.
  {
    date: "2026-11-05", url: "https://events.stanford.edu/event/no-ideas-but-in-things",
    facts: {
      description: "Short film screening of No Ideas But in Things, filmed and directed by Lan A. Li and produced by Peter N. Miller, followed by a discussion with the filmmakers.",
      blurb: "Watch No Ideas But in Things, filmed and directed by Lan A. Li, followed by a discussion with the filmmakers.",
    },
  },
  // The full organizer directions name the East Wing's IC Classroom, while
  // Localist's location names Bing Wing. Keep only their shared building and
  // require confirmation rather than choosing between conflicting wings.
  // Evidence: docs/qa/2026-11-04-1607pt-fact-check.md.
  {
    date: "2026-11-05", url: "https://events.stanford.edu/event/critical-carceral-studies-special-collections-coffee",
    facts: {
      venue: "Green Library", address: "", attendanceStatus: "needs-confirmation",
      attendanceNote: "The organizer's detailed directions name the IC Classroom (East Wing), while its location header names Bing Wing. Confirm the meeting point with the organizer when you RSVP.",
    },
  },
  // Keep the retired URL honest too: this is a professional meeting with
  // restricted eligibility and internally inconsistent year/location details,
  // not a public music performance. Never select a replacement date or venue.
  // Evidence: docs/qa/2026-11-04-1607pt-fact-check.md.
  ...["2026-11-05", "2026-11-06"].map(date => ({
    date, url: "https://events.stanford.edu/event/music-library-association-california-chapter-annual-meeting",
    facts: {
      category: "education", attendanceStatus: "needs-confirmation",
      description: "Professional meeting for Music Library Association California Chapter meeting registrants. Public eligibility, dates and meeting points need confirmation with the organizer.",
      blurb: "Professional Music Library Association meeting; confirm eligibility, dates and meeting points with the organizer.",
      attendanceNote: "The organizer lists Members and meeting registrants. Its agenda uses 2025 while the calendar uses 2026; the first-day tour names Braun Music Center while the event location says Hohbach Hall. Confirm eligibility, dates and meeting points with the organizer.",
    },
  })),
  // The venue's concert calendar also carries non-concert events. Its exact
  // December 5 record describes pet adoption, vendors and Santa photos,
  // welcomes all ages and supplies the 11am–3pm window. Do not infer free
  // admission from the calendar's $0 price placeholders beside ticket sales.
  // The calendar's detail URL returns a venue shell. The winery's signature
  // events page links to the AXS listing, which gives the child ticket rule.
  // https://www.mountainwinery.com/signature-events/
  {
    date: "2026-12-05",
    url: "https://www.axs.com/events/1683714/puppies-pinot-santa-paws-edition-tickets?skin=mountainwinery",
    aliasUrls: [
      "https://www.mountainwinery.com/events/detail?event_id=1683714",
      "https://www.mountainwinery.com/events/detail/?event_id=1683714",
      "https://www.axs.com/events/1683714/puppies-pinot-santa-paws-edition-tickets",
    ],
    facts: {
      url: "https://www.axs.com/events/1683714/puppies-pinot-santa-paws-edition-tickets?skin=mountainwinery",
      category: "community", endTime: "3:00 PM", kidFriendly: true,
    },
    appendAttendanceNote: "Children ages 3 and up need a ticket. Children under 3 enter without one.",
  },
  {
    date: "2027-01-08", url: "https://sccl.bibliocommons.com/events/6b2d733b3c44772f5f589e94",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6b2d733b3c44772f5f589e94"],
    copyReplacements: [[/^Sing songs(?=, stretch, and try sports-themed activities\b)/, "Listen to stories"]],
  },
  // The event has a stray 7 after its phone link; the publisher's independent
  // accessibility page confirms (408) 540-3947 for help with the same form.
  // Match only this occurrence and known token, including normalized spacing.
  // Preserve changed contacts and every other event/attendance fact.
  // https://sccld.org/accessibility/
  // Evidence: docs/qa/2026-11-04-origami-contact.md.
  {
    date: "2026-11-19", url: "https://sccl.bibliocommons.com/events/6ae2292c0b801373af915568",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6ae2292c0b801373af915568"],
    copyReplacements: [[/\(408\) 540-3947\s*7(?=, or email us at )/g, "(408) 540-3947"]],
  },
  // The organizer explicitly says signup is requested but not required.
  // This occurrence's capped form and deadline govern optional signup only;
  // keep the exception dated rather than relaxing other libraries' gates.
  // Evidence: docs/qa/2026-11-04-2007z-fact-check.md.
  {
    date: "2026-11-07", url: "https://sjpl.bibliocommons.com/events/6a3f10c0f56bd86e00b95e6b",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6a3f10c0f56bd86e00b95e6b"],
    facts: {
      registration: REGISTRATION_NONE, registrationClosesBy: null,
      attendanceNote: "Registration is requested but not required.",
    },
  },
  // The complete RSS item and dated organizer page require preregistration;
  // the short excerpt loses it. Bind the access condition to this occurrence
  // so blurb refreshes retain it without reopening full or closed registration.
  // https://events.sjsu.edu/event/the-ethical-stakes-of-being-a-public-scholar
  // Evidence: docs/qa/2026-11-04-1107z-fact-check.md.
  {
    date: "2026-11-13", url: "https://events.sjsu.edu/event/the-ethical-stakes-of-being-a-public-scholar",
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Pre-registration is required. Sign up through the organizer's linked form for this online conversation.",
    },
  },
  // The dated organizer page explicitly welcomes families and all ages.
  // Keep the public occurrence consistent with the curated recurring entry.
  // https://www.southfirstfridays.com/ (November 6, 2026 announcement)
  // Evidence: docs/qa/2026-11-04-0407z-fact-check.md.
  {
    date: "2026-11-06", url: "https://www.southfirstfridays.com/",
    facts: { kidFriendly: true },
  },
  // This listing's savings/spending records have no statistic, measurement
  // period or supporting citation. Retain the workshop facts, not that claim.
  // Match both original and polished copy so refreshes cannot restore it.
  // Evidence: docs/qa/2026-11-04-0407z-fact-check.md.
  {
    date: "2026-11-07", url: "https://sjpl.bibliocommons.com/events/6a3d7a8b6db61d280097f448",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6a3d7a8b6db61d280097f448"],
    copyReplacements: [
      [/\bThere are record lows in savings(?:,| and) record highs? in spending, and (?:young adults are )?stepping into adulthood without (?:the )?foundational education in personal finance\.\s*/gi, ""],
    ],
  },
  // The comedian's biography mentions parenting and family; that does not
  // establish a children's show. The dated show page sells admission and
  // publishes no exception to the venue's standard 21+ entry policy.
  // https://improv.com/sanjose/comic/px+floro/ and /sanjose/info/
  {
    date: "2026-11-04", url: "https://improv.com/sanjose/comic/px+floro/",
    facts: {
      kidFriendly: false, audienceAge: "adult", cost: "paid",
      attendanceNote: "San Jose Improv's standard entry policy is 21+ unless a show specifies otherwise. Valid photo ID and a two-item minimum apply; check the ticket listing for any show-specific age exception.",
    },
  },
  // Full organizer records supply attendance conditions omitted by excerpts.
  // Keep the RSVP request distinct from an unverified closed/full status.
  // Evidence: docs/qa/2026-11-04-0307z-fact-check.md.
  {
    date: "2026-11-04", url: "https://events.stanford.edu/event/stanford-in-haus-cramer-a-berlin-microhistory-book-launch-and-reception",
    facts: {
      attendanceNote: "RSVP requested. The organizer asked for responses by October 26 and notes limited seating; confirm availability with the organizer before going.",
    },
  },
  {
    date: "2026-11-18", url: "https://www.eventbrite.com/e/hands-only-cpr-and-aed-class-15-monte-sereno-15-hrs-2026-tickets-2004328931790",
    facts: {
      endTime: "11:30 AM",
      attendanceNote: "Ages 13+ who live or work in County Fire's service area: Campbell, Cupertino, Los Gatos, Monte Sereno, San Martin, Saratoga, Los Altos, Los Altos Hills and surrounding unincorporated areas. Participants under 18 need a signed parent or guardian liability waiver. This class does not provide certification.",
    },
  },
  // The dated member briefing is withheld from the public calendar. Its old
  // URL still resolves as a retired leaf, which must not repeat the calendar
  // card's invented physical location. Preserve the verified access there too.
  // Evidence: docs/qa/2026-11-03-2307z-fact-check.md.
  {
    date: "2026-11-06", url: "https://www.eventbrite.com/e/post-election-svlg-member-briefing-tickets-2003679941643",
    facts: {
      virtual: true, venue: "Online (Zoom)", address: "",
      description: "Online election-results briefing for employees of SVLG member companies. Registration provides the Zoom link.",
      blurb: "Online election-results briefing for employees of SVLG member companies.",
    },
  },
  // Public audience tags apply to Zoom; the organizer expressly limits the
  // physical room to Stanford faculty, researchers, students and staff.
  // Keep cached copy from directing the public to Encina Hall.
  // Evidence: docs/qa/2026-11-03-2307z-fact-check.md.
  {
    date: "2026-11-04", url: "https://events.stanford.edu/event/the-rise-and-fall-of-tunisian-democracy-populism-polarization-and-the-perils-of-power-sharing",
    facts: {
      virtual: true, venue: "Online (Zoom)", address: "",
      attendanceNote: "Public attendance is via Zoom. In-person attendance is limited to Stanford faculty, researchers, students and staff. Register through the organizer for the Zoom link.",
      description: "Political scientist Sharan Grewal discusses Tunisia's democratic transition and collapse, and the risks of prolonged power-sharing.",
      blurb: "Join Sharan Grewal online for a talk about Tunisia's democratic transition and the risks of power-sharing.",
    },
  },
  // SCORE confirms free registration, the room, and check-in requirements.
  {
    date: "2026-12-07",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/115270/",
    aliasUrls: ["https://www.score.org/ca/silicon-valley/business-education/will-anyone-buy-it-test-your-business-idea-and-sales-pitch-with-ai-12-7-26/"],
    facts: {
      url: "https://www.score.org/ca/silicon-valley/business-education/will-anyone-buy-it-test-your-business-idea-and-sales-pitch-with-ai-12-7-26/",
      venue: "Central Park Library, Margie Edinger Community Room",
      address: "2635 Homestead Rd, Santa Clara, CA 95051",
      cost: "free",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "SCORE asks attendees to bring their registration confirmation email for check-in.",
  },
  // SCORE gives the boardroom location and asks attendees to bring their
  // confirmation email. Match both links because intake may resolve the city URL.
  {
    date: "2026-12-11",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/114853/",
    aliasUrls: ["https://www.score.org/ca/silicon-valley/business-education/should-i-start-a-business-12-11-26/"],
    facts: event => ({
      url: "https://www.score.org/ca/silicon-valley/business-education/should-i-start-a-business-12-11-26/",
      cost: event.cost ?? "free",
      ...(event.address === "Central Park Library - Board Room, 2635 Homestead Rd., Santa Clara, CA 95051"
        ? { address: "2635 Homestead Rd., Santa Clara, CA 95051" } : {}),
    }),
    appendAttendanceNote: "SCORE asks attendees to bring their registration confirmation email for check-in.",
  },
  // The box office confirms the December 11 gingerbread workshop and its hours.
  // Visit San Jose supplies the workshop image and links to the same tickets.
  // https://www.sanjose.org/events/gingerbread-village-workshop
  {
    date: "2026-12-11",
    title: /^Gingerbread Village Workshop$/i,
    venue: /^History Park(?:, Empire Firehouse)?$/i,
    facts: {
      url: "https://fareharbor.com/embeds/book/historysanjose/items/375330/calendar/2026/12/?flow=583745&full-items=yes",
      image: "https://www.sanjose.org/sites/default/files/gingerbread-square_7E35C90A-98EF-40E4-2680651C991EA247_7e365362-9f92-661e-424f48f20fb2ab49.png",
      description: "Decorate a gingerbread house at History Park's Empire Firehouse. Admission includes a house and decorating supplies. Light snacks and hot chocolate are served.",
      blurb: "Decorate a gingerbread house at the Empire Firehouse, with supplies included.",
    },
  },
  // The organizer confirms gate sales. Older snapshots stored that notice
  // as the venue. The calendar's ticket button still points to December 2024.
  // https://historysanjose.org/programs-events/
  // https://www.chcp.org/event-6918749
  {
    date: "2026-12-19",
    matches: event => event.source === "History San Jose"
      && /^History Park Heritage Holiday$/i.test(event.title || "")
      && /^(?:History Park(?:, Empire Firehouse)?|Online tickets are closed, tickets are available at the gate)$/i.test(event.venue || ""),
    facts: {
      url: "https://historysanjose.org/programs-events/",
      venue: "History Park",
      address: "635 Phelan Ave., San José",
      virtual: false,
      category: "community",
      cost: "paid",
      costNote: "$5–$10",
      attendanceNote: "Online sales have closed. Tickets are $5–$10 at the gate.",
      kidFriendly: true,
      description: "Santa visits from 2:30 to 5 PM.",
      blurb: "Make crafts, try seasonal treats, and see cultural performances at History Park.",
    },
  },
  // The city's two December activity pages mark both sessions full, with a
  // waitlist, and detail the registration requirements omitted by the bulletin.
  // The bulletin gives the announced fees: https://content.govdelivery.com/accounts/CASANTACLARA/bulletins/4311a7c
  // https://anc.apm.activecommunities.com/santaclara/activity/search/detail/29965?onlineSiteId=0&from_original_cui=true
  // https://anc.apm.activecommunities.com/santaclara/activity/search/detail/29964?onlineSiteId=0&from_original_cui=true
  ...[
    {
      date: "2026-12-12",
      activity: "29965",
      costNote: "Announced fees: residents $25; nonresidents $31.",
      attendanceNote: "The session is full, and the city has a waitlist. Each attendee must preregister. Children must come with a registered adult.",
      copyReplacements: [[/, for all ages(?=\.)/i, ""]],
    },
    {
      date: "2026-12-17",
      activity: "29964",
      costNote: "Announced fees: residents $20; nonresidents $25.",
      attendanceNote: "The session is full, and the city has a waitlist. Preregistration is required for ages 2 to 11.",
      copyReplacements: [[/\bages 2\s*(?:[-–]|to)\s*12\b/gi, "ages 2 to 11"]],
    },
  ].map(({ date, activity, costNote, attendanceNote, copyReplacements }) => ({
    date,
    url: "https://anc.apm.activecommunities.com/santaclara/activity/search/detail/" + activity + "?onlineSiteId=0&from_original_cui=true",
    facts: event => ({
      kidFriendly: true,
      category: "family",
      cost: "paid",
      costNote,
      ...([REGISTRATION_CLOSED, REGISTRATION_APPOINTMENT].includes(event.registration) ? {} : {
        registration: REGISTRATION_FULL,
        attendanceNote,
      }),
    }),
    copyReplacements: [
      [/\bRegistration (?:was announced as open|required); resident (\$\d+), non-resident (\$\d+)\./i, "Announced fees are $1 for residents and $2 for nonresidents."],
      ...copyReplacements,
    ],
  })),
  // The organizer's current RSVP form resolves the newsletter's Saturday typo:
  // Friday, November 13 at 6 PM, San Pedro Square Market. Exclusive autographs
  // are for season ticket holders; the general rally is not described as restricted.
  // Evidence: docs/qa/2026-11-03-0307z-fact-check.md.
  {
    date: "2026-11-13", url: "https://sjearthquakes.formstack.com/forms/quakes_playoff_rally",
    facts: {
      venue: "San Pedro Square Market",
      attendanceNote: "RSVP through the organizer's form. Exclusive player autographs are for season ticket holders, including new 2027–28 season ticket holders.",
    },
    copyReplacements: [
      ["Fan rally to celebrate the Earthquakes' regular season and kick off the 2026 MLS Cup Playoffs, with players expected to attend. The email says 'Saturday, November 13', but November 13, 2026 is a Friday, so the date or weekday may be wrong. RSVP requested.", "Fan rally at San Pedro Square Market to celebrate the Earthquakes' regular season and kick off the 2026 MLS Cup Playoffs. The organizer's RSVP form confirms Friday, November 13 at 6 PM."],
      [/\bat San Pedro Square to celebrate\b/g, "at San Pedro Square Market to celebrate"],
    ],
  },
  // The full LiveWhale body supplies the room and mandatory signup omitted
  // by RSS's empty excerpt. Keep admission unknown and preserve stronger
  // booking states if the organizer later closes or fills registration.
  {
    date: "2026-11-05", url: "https://events.scu.edu/leavey-school-of-business/event/524992-gbp-mssb-fireside-chat-sf-giants",
    aliasUrls: ["https://events.scu.edu/live/events/524992-gbp-mssb-fireside-chat-sf-giants"],
    facts: {
      title: "GBP & MSSB Fireside Chat: SF Giants",
      venue: "Lucas Hall", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Room 209. Registration is required through the organizer's linked form for this in-person career talk with SF Giants VP of People & Culture Lan Huynh Lee.",
    },
  },
  // The public audience tags describe Zoom access, not the physical room.
  // The exact occurrence page and restricted_to field agree on that limit;
  // its page also explicitly says Free Event despite Localist's false flag.
  // Evidence: docs/qa/2026-11-02-2207z-fact-check.md.
  {
    date: "2026-11-03", url: "https://events.stanford.edu/event/book-talk-we-shall-outlast-them-putins-global-campaign-to-defeat-the-west",
    facts: {
      virtual: true, venue: "Online (Zoom)", address: "", cost: "free",
      attendanceNote: "Public attendance is via Zoom. In-person attendance is limited to Stanford faculty, students and staff. Registration is offered through the organizer's linked page.",
    },
  },
  // The source asks for RSVP by November 1 to plan attendance. That elapsed
  // request does not prove closed admission. Do not guess between the room
  // field's Courtroom and the full body's Couchroom; preserve the building.
  {
    date: "2026-11-03", url: "https://events.stanford.edu/event/wellness-series-elections-processing-space",
    facts: {
      cost: "free", attendanceStatus: "needs-confirmation",
      attendanceNote: "The organizer requested RSVP by November 1 at 11:59 PM Pacific. Confirm late attendance and the meeting room with the Asian American Activities Center before going.",
    },
  },
  // The exact library occurrence is Wednesday, November 18; its shared body
  // still advertises a Thursday cadence and misdates Theft. Both publishers
  // date the novel to March 18, 2025. Correct source and cached copy together.
  // https://www.bloomsbury.com/uk/theft-9781526678645/
  // Evidence: docs/qa/2026-11-02-2207z-fact-check.md.
  {
    date: "2026-11-18", url: "https://sccl.bibliocommons.com/events/6ab592174852aa18b5b0a4fc",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6ab592174852aa18b5b0a4fc"],
    copyReplacements: [
      [/\b2022 novel Theft\b/g, "2025 novel Theft"],
      // Prose normalization leaves the source comma in place; copy editing
      // removes it later. Match both stages so the final pass cannot revive it.
      [/The Adult Book Discussion Group meets twice a month, on the third Thursday morning at 11 am,? and on the third Thursday evening at 7 PM\.\s*/g, ""],
      [/Both meetings are held in Room 201B\./g, "Meetings are held in Room 201B."],
    ],
  },
  // The independently verified evening occurrence repeats the same wrong
  // publication year. Its Thursday schedule is accurate; correct only the
  // book year in source/cached copy, keeping the occurrence and access fields.
  // Publisher: https://www.penguinrandomhouse.com/books/763656/theft-winner-of-the-nobel-prize-in-literature-by-abdulrazak-gurnah/
  // Evidence: docs/qa/2026-11-08-0507z-fact-check.md.
  {
    date: "2026-11-19", url: "https://sccl.bibliocommons.com/events/6ab5925ced69cc15475c5a98",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6ab5925ced69cc15475c5a98"],
    copyReplacements: [[/\b2022 novel Theft\b/g, "2025 novel Theft"]],
  },
  // The city's November 2 original and rendered activity page confirm a paid,
  // registered children's session. The newsletter path omitted its badges.
  // Evidence: docs/qa/2026-11-02-1807z-fact-check.md.
  {
    date: "2026-12-12", url: "https://anc.apm.activecommunities.com/mountainviewrecreation/activity/search/detail/19245?onlineSiteId=0&from_original_cui=true",
    facts: {
      cost: "paid", registration: REGISTRATION_REQUIRED, kidFriendly: true, audienceAge: "kids",
      costNote: "Material fees are included in the price. Check the city's activity page for current fees.",
      attendanceNote: "For ages 6–11. Register through the city's activity page. Held in Redwood Hall at the Mountain View Community Center.",
    },
  },
  // First-party November 2 source review: the public film and award ceremony
  // explicitly offer free admission. The calendar's 4 PM award start includes
  // food; the ceremony itself begins at 4:30 PM. Do not move the whole event.
  // Evidence: docs/qa/2026-11-02-1007z-fact-check.md.
  {
    date: "2026-11-10", url: "https://events.sjsu.edu/event/humhonculturecon-movie-event-metropolis-1927",
    // The Campus Reading Program's second announcement advertises this same
    // screening. Normalize it before deduplication. Its poster's 6:30 PM
    // finish conflicts with the canonical page's 6 PM; neither establishes
    // an unqualified finish. Preserve the shared 3:30 PM start and Room 225.
    // Evidence: docs/qa/2026-11-06-0007z-fact-check.md.
    aliasUrls: ["https://events.sjsu.edu/event/silent-movie-classic-with-live-score-performance-dont-miss-it"],
    facts: SJSU_NOVEMBER_METROPOLIS,
  },
  {
    date: "2026-11-10", url: "https://events.sjsu.edu/event/hearst-award-camille-zapata",
    facts: {
      cost: "free",
      attendanceNote: "Food begins at 4 PM; the award ceremony begins at 4:30 PM. Admission is free and open to all; RSVP through SJSU's linked form.",
    },
  },
  // The authenticated city originals retain the signup requirement and the
  // senior trip's age/price restrictions omitted by the extracted records.
  {
    date: "2026-11-14", url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/111020/",
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Space is limited. Registration is required through the county Cooperative Extension's linked workshop page.",
    },
  },
  {
    date: "2026-12-17", url: "https://anc.apm.activecommunities.com/sunnyvaleactivities/activity/search/detail/3059?onlineSiteId=0&locale=en-US&from_original_cui=true",
    // The city gives the trip window. The ballet identifies the destination.
    // https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/42e022e
    // https://www.sfballet.org/press-releases/san-francisco-ballet-announces-principal-casting-and-role-debuts-for-nutcracker-december-4-27/
    // https://www.sfballet.org/venue/plan-your-visit/
    facts: {
      venue: "War Memorial Opera House", address: "301 Van Ness Avenue, San Francisco, CA",
      cost: "paid", audienceAge: "adult", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Trip hours are 12:30 to 6 p.m. The opera house is the destination. Confirm the departure point with the Sunnyvale Senior Center. For ages 50 and older. $111 for residents or $139 for nonresidents. Lunch is not included. Register online, at the Senior Center, or by calling 408-730-7360.",
    },
  },
  // The marketing page and its linked ticket occurrence agree on 7:30 PM;
  // 5:30 PM belongs to the separate pre-concert gallery exhibition. The
  // marketing page also corrects the ticket calendar's "Amaan Ayaan" typo.
  // Normalize both adapters before deduplication, not just the winning card.
  // Evidence: docs/qa/2026-11-02-0107z-fact-check.md.
  {
    date: "2026-11-14",
    url: "https://montalvoarts.org/experience/carriage-house-concerts/the-sarod-trilogy/",
    aliasUrls: ["https://my.montalvoarts.org/3109/3152"],
    facts: {
      title: "The Sarod Trilogy: Amjad Ali Khan, Amaan Ali Bangash, and Ayaan Ali Bangash",
      time: "7:30 PM", category: "music", cost: "paid",
      blurb: "Hear Amjad Ali Khan and his sons Amaan Ali Bangash and Ayaan Ali Bangash perform Indian classical music on sarod.",
    },
  },
  // The authenticated November 1 Sunnyvale original explicitly distinguishes
  // required attendance booking from an optional film reminder. Its footer
  // confirms free admission; the linked online talks ask viewers to register.
  // Evidence: docs/qa/2026-11-02-0107z-fact-check.md.
  {
    date: "2026-11-02", url: "https://sunnyvale.libcal.com/event/17134942",
    facts: {
      cost: "free", registration: REGISTRATION_REQUIRED, audienceAge: "kids",
      attendanceNote: "For grades K–12. Registration is required. Arrive early: registrants' spots are guaranteed only until the start of the program.",
    },
  },
  {
    date: "2026-11-23", url: "https://sunnyvale.libcal.com/event/17754557",
    facts: {
      cost: "free", registration: REGISTRATION_NONE, audienceAge: "adult",
      attendanceNote: "For adults 18 and older. Registration is not required; optional signup provides an email reminder.",
    },
  },
  ...[["2026-11-19", "220791"], ["2026-11-12", "220092"]].map(([date, id]) => ({
    date, url: `https://libraryc.org/sunnyvalelibrary/${id}`,
    facts: {
      cost: "free", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Register through the library's linked author-talk page to attend online.",
    },
  })),
  // The workshop's current body and shared signup instructions conflict.
  // Its unsourced 80%-of-the-US-population claim cannot support a statistic.
  // Keep the verified schedule and qualify access rather than pick a gate.
  {
    date: "2026-11-05", url: "https://sjpl.bibliocommons.com/events/6a99d8351c197d11325d14f5",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6a99d8351c197d11325d14f5"],
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The library's description says no registration is required, but its signup instructions request registration. Confirm attendance requirements with SJPL Works before going.",
    },
    copyReplacements: [[/When it comes to job searching, 80% of the US population gets their job through someone they know, this workshop/gi, "This workshop"]],
  },
  // SJPL gives no source for the nationwide hiring percentage. The December
  // occurrence and the finished copy use different punctuation for the claim.
  {
    date: "2026-12-03", url: "https://sjpl.bibliocommons.com/events/6a99d8351c197d11325d14f6",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6a99d8351c197d11325d14f6"],
    copyReplacements: [
      [/\bWhen it comes to job searching, 80% of the US population gets their job through someone they know,\s*this workshop\b/gi, "This workshop"],
      [/\bWhen it comes to job searching, 80% of the US population gets their job through someone they know\.\s*/gi, ""],
    ],
  },
  {
    date: "2026-11-05", url: "https://sjpl.bibliocommons.com/events/6a02181d43b41b3d0065b7ed",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6a02181d43b41b3d0065b7ed"],
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The library's schedule starts at 10 AM, while its description says 10:30–11:30 AM. Its booking form also conflicts with the no-registration wording. Confirm timing and signup details with Cambrian Library before going.",
    },
  },
  {
    date: "2026-11-05", url: "https://sjpl.bibliocommons.com/events/68df10f9023ff328007ce8d1",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/68df10f9023ff328007ce8d1"],
    facts: { attendanceNote: "Preregistration is encouraged; drop-ins may also be considered. Register online or call Willow Glen Library at 408-808-3045." },
  },
  {
    date: "2026-11-05", url: "https://sjpl.bibliocommons.com/events/6ac80f33901b02002cc10f6c",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6ac80f33901b02002cc10f6c"],
    facts: { attendanceNote: "Registration is required by phone: call Biblioteca Latinoamericana at 408-294-1237." },
  },
  // The exact Tully occurrence is Thursday, November 5, 4–5 PM, while its
  // shared description still says every Tuesday. Omit the conflicting clause;
  // this one occurrence does not establish a replacement Thursday cadence.
  // Evidence: docs/qa/2026-11-01-2207z-fact-check.md (fresh exact-ID response).
  {
    date: "2026-11-05",
    url: "https://sjpl.bibliocommons.com/events/6a4bcf2d4407827f8aa9a6cb",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6a4bcf2d4407827f8aa9a6cb"],
    copyReplacements: [[/\s+every Tuesday\b/gi, ""]],
  },
  // The December newsletter gave the hours but omitted the registration
  // link. The center confirms free admission and welcomes families.
  {
    date: "2027-01-16",
    matches: event => event.source === "City Newsletter" && event.city === "mountain-view"
      && event.venue === "Mountain View Center for the Performing Arts"
      && /^MVCPA 35th Anniversary Celebration$/i.test(event.title || "")
      && event.time === "4:00 PM" && event.endTime === "8:00 PM"
      && !event.url && !event.cost,
    facts: {
      title: "MVCPA 35th Anniversary Celebration",
      url: "https://tickets.mvcpa.com/eventperformances.asp?evt=811",
      cost: "free", kidFriendly: true,
    },
  },
  // The November MVCPA newsletter lost all six ticket links in extraction.
  // Its linked first-party pages confirm paid admission and distinguish the
  // concerts from dance/comedy. Bind repairs to actual dated occurrences;
  // a blank link also needs the exact title and venue, never a guessed URL.
  // Evidence: docs/qa/2026-11-01-2107z-fact-check.md.
  ...[
    ["2026-11-05", /^In Your Wildest Dreams with Seraph Brass and the San Francisco Brass Band$/i, "797", "SFBBWD", {
      category: "music",
    }],
    ["2026-11-06", /^NCCO Presents Groove with Marcus Roberts Trio$/i, "788", "NCCOG", {
      category: "music", title: "NCCO Presents Groove with Marcus Roberts Trio",
    }],
    ["2026-11-06", /^Best of SF Stand-Up Comedy$/i, "796", "FMMBSF1126", {
      audienceAge: "adult", kidFriendly: false,
      attendanceNote: "Ages 18 and up; tickets are required.",
    }],
    ["2026-11-07", /^Nutcracker in China$/i, "790", "NCDNC", {}],
    ["2026-11-08", /^Nutcracker in China \(matinee\)$/i, "790", "NCDNC", {}],
    ["2026-11-14", /^Music in-Takht$/i, "795", "DACMIT", {
      category: "music",
    }],
  ].map(([date, title, id, shortCode, facts]) => ({
    date, url: `https://tickets.mvcpa.com/eventperformances.asp?evt=${id}`,
    aliasUrls: [`https://tickets.mvcpa.com/${shortCode}`, `http://tickets.mvcpa.com/${shortCode}`],
    matches: (event) => !event.url && title.test(event.title || "")
      && /^(?:Mountain View Center for the Performing Arts|MVCPA(?: MainStage| SecondStage)?)(?:,|$)/i.test(event.venue || ""),
    facts: { url: `https://tickets.mvcpa.com/eventperformances.asp?evt=${id}`, cost: "paid", ...facts },
    copyReplacements: id === "797" ? [[/\bAnthony Di Lorenzo\b/g, "Anthony DiLorenzo"]] : [],
  })),
  // The city explicitly separates no advance registration from the emergency
  // card required on the child's first day. Do not describe the card as RSVP.
  // https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/430030f
  // Evidence: docs/qa/2026-11-01-1807z-fact-check.md.
  {
    date: "2026-11-23",
    matches: (event) => event.url === "https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/430030f"
      && event.title === "Thanksgiving Break: Fun on the Run"
      && ![REGISTRATION_FULL, REGISTRATION_CLOSED, REGISTRATION_APPOINTMENT].includes(event.registration),
    facts: {
      cost: "free", registration: REGISTRATION_NONE,
      attendanceNote: "No advance registration is required. A parent or guardian must complete an emergency card on the child's first day. Space is first-come, first-served; the program is canceled if no participants arrive during the first hour.",
    },
  },
  // The November Senior Center bulletin says Free (Registration Required).
  // Keep this condition even when the newsletter excerpt or cached blurb is
  // sparse; later editions need their own evidence.
  // https://content.govdelivery.com/accounts/CASUNNYVALE/bulletins/42e022e
  {
    date: "2026-11-18",
    matches: (event) => event.title === "Cookies, Tracking and Your Digital Footprint"
      && /^https:\/\/anc\.apm\.activecommunities\.com\/sunnyvaleactivities\/activity\/search\/detail\/2937(?:[?#]|$)/.test(event.url || ""),
    facts: {
      cost: "free", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Free for ages 50 and up; registration is required. Register online, at the Sunnyvale Senior Center, or by calling 408-730-7360.",
    },
  },
  // The occurrence's body says tickets are distributed when the branch
  // opens (10 AM Wednesday); registrationInfo says 30 minutes before its
  // 11 AM start. Keep both instructions qualified, never choose a clock.
  // Stop applying the warning if a fresh source resolves either statement.
  // Evidence: docs/qa/2026-10-31-2007-fact-check.md (exact gateway record).
  {
    date: "2026-11-04",
    matches: (event) => event.url === "https://sjpl.bibliocommons.com/events/695477f8cba30d92b60b3b7c"
      && /\bwhen the library opens\b/i.test(event.description || "")
      && /\b30 minutes prior to the start of storytime\b/i.test(event.attendanceNote || ""),
    facts: { attendanceStatus: "needs-confirmation" },
    copyReplacements: [
      [/A limited number of tickets will be distributed at the Information Desk when the Library opens\./gi,
        "The library publishes conflicting ticket pickup instructions: its description says pickup starts when it opens, while its signup instructions say 30 minutes before storytime. Confirm pickup timing with Pearl Avenue Library."],
      [/ ?A limited number of tickets will be distributed at the Information Desk 30 minutes prior to the start of Storytime\./gi, ""],
    ],
  },
  // Both dated library pages repeat the conflicting pickup times.
  // The desk, required free tickets and 50-person limit agree.
  ...[
    ["2026-11-25", "695477f8cba30d92b60b3b7e"],
    ["2026-12-02", "695477f8cba30d92b60b3b7f"],
  ].map(([date, id]) => ({
    date,
    matches: (event) => [`https://sjpl.bibliocommons.com/events/${id}`, `https://sjpl.bibliocommons.com/v2/events/${id}`]
      .includes(event.url?.replace(/\/$/, ""))
      && /\bwhen the library opens\b/i.test(event.description || "")
      && /\b30 minutes prior to the start of storytime\b/i.test(event.attendanceNote || ""),
    facts: { attendanceStatus: "needs-confirmation" },
    copyReplacements: [
      [/A limited number of tickets will be distributed at the Information Desk when the Library opens\.(?:\s*Try to arrive early to get your tickets\.)?/gi,
        "The event description says ticket pickup at the Information Desk starts when the library opens. The signup instructions say 30 minutes before storytime. Confirm the pickup time with Pearl Avenue Library."],
      [/ ?A limited number of tickets will be distributed at the Information Desk 30 minutes prior to the start of Storytime\./gi, ""],
    ],
  })),
  // The authenticated newsletter invites reservations. The dated 11:30 AM
  // booking page confirms a paid reserved seating: $70 meal + $5 fees.
  // On November 17 the exact page says the seating is not currently on sale
  // and no longer shows a waitlist. Update stale availability copy while
  // letting new exact-performance evidence win, including a reopening.
  // Evidence: docs/qa/2026-10-31-2007-fact-check.md and
  // docs/qa/2026-11-15-0457z-fact-check.md and
  // docs/qa/2026-11-15-1507z-fact-check.md.
  {
    date: "2026-11-22",
    matches: (event) => /^https:\/\/my\.montalvoarts\.org\/(?:overview\/3253|3253\/3254)(?:[/?#]|$)/.test(event.url || "")
      && event.time === "11:30 AM"
      && (!event.costNote || event.costNote === "$75 per person ($70 meal + $5 fees).")
      && ![REGISTRATION_APPOINTMENT, REGISTRATION_CLOSED].includes(event.registration)
      && event.occurrenceEvidence?.admissionSourceUrl !== "https://my.montalvoarts.org/3253/3254",
    facts: {
      cost: "paid", registration: REGISTRATION_NONE, attendanceStatus: "needs-confirmation",
      costNote: "$75 per person ($70 meal + $5 fees).",
      attendanceNote: "Online tickets are not currently available. Contact the organizer's box office before going.",
    },
    copyReplacements: [
      [/\b(?:Seatings at 11:30\s*am and 2:30\s*pm; reservations required, and few 11:30\s*am seats remain|The 11:30 AM seating is sold out; the organizer offers a waitlist)\./gi,
        "Online tickets for the 11:30 AM seating are unavailable."],
      [/^(?:Taste tea sandwiches, scones and petite sweets in the decorated historic Villa, with a reservation for your seating|The 11:30 AM holiday tea in Montalvo's historic Villa is sold out; the organizer offers a waitlist|Attend the Yuletide Tea at Montalvo Arts Center on a Sunday, an arts event in Saratoga starting at 11:30 AM)\.$/,
        "Montalvo lists Yuletide Tea at 11:30 AM. Check with the box office about tickets."],
    ],
  },
  // The organizer's page and authenticated museum newsletter describe
  // storytime and looking at artworks, without a hands-on art activity.
  // Repair the known cached claim; preserve later explicit organizer updates.
  // Evidence: docs/qa/2026-10-31-1907-fact-check.md.
  {
    date: "2026-11-16",
    matches: museumMinisWithoutArtMaking,
    facts: {},
    copyReplacements: [[/,\s*then make art with\b/gi, " and explore artworks with"]],
  },
  // Cupertino lists the room in the December 2 entry of the schedule.
  // https://www.cupertino.gov/Events-directory/Monthly-Chat-with-Mayor-Moore
  {
    date: "2026-12-02",
    url: "https://www.cupertino.gov/Events-directory/Monthly-Chat-with-Mayor-Moore",
    facts: event => event.venue ? {} : {
      venue: "Quinlan Community Center, Social Room",
      address: "10185 N. Stelling Road, Cupertino, CA 95014",
    },
  },
  // Cupertino's Parks & Recreation page marks all three seatings sold out,
  // gives the end of the last seating, and lists the current admission fees.
  // https://www.cupertino.gov/Parks-Recreation/Events/Breakfast-with-Santa
  {
    date: "2026-12-05",
    aliasUrls: [
      "https://www.cupertino.gov/Parks-Recreation/Events/Breakfast-with-Santa/Breakfast-with-Santa-Event",
      "https://www.cupertino.gov/Parks-Recreation/Events/Breakfast-with-Santa",
    ],
    facts: event => ({
      url: "https://www.cupertino.gov/Parks-Recreation/Events/Breakfast-with-Santa",
      endTime: "11:15 AM",
      cost: "paid",
      costNote: "$18 for residents and $23 for nonresidents. Children under 2 are free.",
      ...([REGISTRATION_CLOSED, REGISTRATION_APPOINTMENT].includes(event.registration) ? {} : {
        registration: REGISTRATION_FULL,
        attendanceNote: "All three seatings sold out. Cupertino lists $18 for residents and $23 for nonresidents. Children under 2 were free and exempt from preregistration.",
      }),
    }),
    copyReplacements: [[/\s*Registration opens in late July\./i, ""]],
  },
  // The newsletter excerpt omitted the Chinese tour's advance-registration
  // requirement. Its dated Stanford occurrence explicitly requires an RSVP;
  // the separate Spanish tour remains a free walk-in program.
  // Evidence: docs/qa/2026-10-31-0807-fact-check.md.
  {
    date: "2026-11-15",
    url: "https://events.stanford.edu/event/copy-of-public-tour-cantor-highlights-in-chinese-4381",
    facts: {
      cost: "free", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Free tour; advance registration is required. Use the November 15 RSVP link on the organizer's event page.",
    },
  },
  // The athletics schedule gives the home arena and links public tickets.
  // https://sjsuspartans.com/sports/mens-basketball/schedule?path=mbball
  // https://ise.engr.sjsu.edu/elections/ gives the arena's street address.
  {
    date: "2026-12-05",
    matches: (event) => !event.virtual
      && event.url === "https://events.sjsu.edu/event/mens-basketball-san-jose-state-vs-seattle",
    facts: (event) => {
      const cost = event.cost ?? "paid";
      if (event.venue && !/^San Jos[eé](?:, Calif\.?| State University)$/i.test(event.venue)) return { cost };
      return {
        cost,
        venue: "Provident Credit Union Event Center",
        address: "290 S 7th St, San Jose, CA 95112",
      };
    },
  },
  // Link the campus listing to Fever's confirmed 5:30 PM show. It is also the
  // ticket page for the retired Hammer Theatre entry for this performance.
  // https://feverup.com/m/132337
  {
    date: "2026-12-05",
    matches: (event) => !event.virtual && event.time === "5:30 PM"
      && event.url === "https://events.sjsu.edu/event/candlelight-vivaldis-four-seasons-and-more",
    facts: { cost: "paid", url: "https://feverup.com/m/132337" },
    appendAttendanceNote: "Buy tickets through Fever before arriving. Ages 8 and up. Ages 8–15 need an accompanying adult.",
  },
  // These two SJSU games are on the road. The original occurrence pages name
  // Irvine and Davis; a San Jose publisher never establishes a local venue.
  // Protect archived/retired copies as well as the current ingestion path.
  // Evidence: docs/qa/2026-10-31-0807-fact-check.md.
  {
    date: "2026-11-07",
    matches: (event) => !event.virtual
      && event.url === "https://events.sjsu.edu/event/mens-basketball-san-jose-state-at-uc-irvine",
    facts: { venue: "Irvine, Calif.", address: "", city: null, photoRef: null, image: null },
  },
  {
    date: "2026-11-06",
    matches: (event) => !event.virtual
      && event.url === "https://events.sjsu.edu/event/mens-soccer-san-jose-state-at-uc-davis-5703",
    facts: { venue: "Davis, Calif.", address: "", city: null, photoRef: null, image: null },
  },
  // Fresh organizer pages and RSS records, not the publisher's campus or a
  // keyword in an excerpt, establish these dated facts. Keep cached copies
  // and retired event pages consistent with the same evidence.
  // Evidence: docs/qa/2026-10-31-0307-fact-check.md.
  {
    date: "2026-10-30",
    url: "https://www.eastwestbooks.org/events/2026/psychic-readings-janis-manacsa",
    facts: {
      ongoing: false, time: "6:30 PM", endTime: "9:00 PM", cost: "paid",
      costNote: "General entry $75.", audienceAge: "adult", kidFriendly: false,
      attendanceNote: "Ages 18+. Doors close at 7:00 PM; no entry is permitted afterward.",
    },
  },
  {
    date: "2026-11-07",
    matches: (event) => !event.virtual
      && /^https:\/\/events\.scu\.edu\/(?:alumni-association\/)?event\/517852-santa-clara-sips-nyc\/?$/.test(event.url || ""),
    facts: { venue: "Gottino Enoteca e Salumeria, New York, NY", city: null, photoRef: null, image: null },
  },
  {
    date: "2026-11-14",
    url: "https://www.numulosgatos.org/events/plain-sight",
    facts: {
      cost: "free", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Free with registration through the organizer's event page. Attend at NUMU or online via Zoom.",
    },
  },
  {
    date: "2026-10-31",
    url: "https://www.thetech.org/explore/upcoming-events/tech-or-treat/",
    facts: {
      cost: "paid", costNote: "Adults $38; children, seniors and students $28.",
      attendanceNote: "Workshops and laser shows cost extra and require additional tickets.",
    },
  },
  {
    date: "2026-11-04",
    url: "https://events.sjsu.edu/event/faculty-design-thinking-workshop",
    copyReplacements: [[/\bCfeti\b/g, "CFETI"]],
  },
  // The original SJDA newsletter explicitly confirms free admission; its
  // social link need not be scraped or treated as a source of instructions.
  {
    date: "2026-10-31",
    matches: (event) => /^https:\/\/(?:www\.)?instagram\.com\/p\/DeZtKbOmta2\/(?:[?#]|$)/.test(event.url || ""),
    facts: { cost: "free" },
  },
  // The October 29 city notice supersedes an earlier no-registration excerpt:
  // this reception is free but requires RSVP at the linked organizer page.
  // Match all three retained newsletter titles before and after venue cleanup.
  // Preserve SecondStage before comma-based extraction shortens the facility;
  // the exact ticket URL also identifies the occurrence after normalization.
  // Evidence: docs/qa/2026-10-31-0207-fact-check.md (receiving-account original).
  {
    date: "2026-11-04",
    url: "https://tickets.mvcpa.com/eventperformances.asp?evt=802",
    matches: (event) => [
      "Artist Reception & Gallery Talk with Zoe Caron",
      "Artist Reception & Gallery Talk featuring Zoe Caron",
      "Zoe Caron Artist Reception & Gallery Talk",
    ].includes(event.title)
      && /^(?:MVCPA SecondStage|Mountain View Center for the Performing Arts,? SecondStage)(?:,|$)/i.test(event.venue || ""),
    facts: {
      url: "https://tickets.mvcpa.com/eventperformances.asp?evt=802",
      venue: "MVCPA SecondStage",
      cost: "free", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Free; advance RSVP is required. Doors open at 5:00 PM; the artist talk begins at 6:00 PM.",
    },
  },
  // Each artist's New Works Fest page lists 7 PM doors, an 8 PM performance
  // and a $20 ticket including fees. Old backfill entries stored the doors time.
  ...[
    ["2027-02-19", "bennett-roth"], ["2027-02-20", "ross-eustis"],
    ["2027-02-26", "dan-white"], ["2027-02-27", "rhonda-sauce"],
    ["2027-03-05", "michael-webster"], ["2027-03-06", "martin-perna"],
  ].map(([date, slug]) => ({
    date, url: `https://sanjosejazz.org/events/${slug}/`, aliasUrls: [`https://sanjosejazz.org/events/${slug}`],
    facts: event => ({
      ...(!event.time || event.time === "7:00 PM" ? { time: "8:00 PM" } : {}),
      ...(!event.venue ? { venue: "SJZ Break Room", address: "310 S First St, San Jose, CA 95113" } : {}),
      ...(event.cost == null ? { cost: "paid", costNote: "$20 including fees" } : {}),
    }),
    appendAttendanceNote: "Doors open at 7 PM.",
  })),
  ...SJZ_BREAK_ROOM_2026_OCCURRENCES.map(([date, slug, cost]) => ({
    date, url: `https://sanjosejazz.org/events/${slug}/`,
    facts: { venue: "SJZ Break Room", category: "music", cost },
    copyReplacements: [
      [/\bSan Jose Jazz Venue['’]s Break Room\b/g, "SJZ Break Room"],
      [/\b(?:San Jose )?Jazz Venue\b/g, "SJZ Break Room"],
      ...(slug === "legally-blue-2" ? [[/\bblues and soul standards\b/g, "blues"]] : []),
    ],
  })),
  // The current dated schedule puts the quartet at 7:15 PM, after two
  // school ensembles. The open jam follows from 8 to 9:30 PM.
  {
    date: "2026-12-04",
    url: "https://sanjosejazz.org/events/sjz-break-room-jazz-jam-3/",
    facts: {
      venue: "SJZ Break Room", address: "310 S First St, San Jose, CA 95113",
      category: "music", cost: "free", time: "5:20 PM", endTime: "9:30 PM",
      description: "The San Jose Jazz High School All Stars play at 5:20 and 6:15 PM, followed by the Michael Webster Quartet at 7:15 PM. The all-ages jazz jam runs from 8 to 9:30 PM. Musicians can sign up to play.",
      blurb: "Hear the High School All Stars and the Michael Webster Quartet, then listen or sign up to play in the all-ages jazz jam.",
    },
  },
  // The dated San Jose Jazz pages list music from 5:20 PM and the public
  // jam from 7 to 9 PM. The calendar cards show only the first set's clock.
  ...[
    ["2027-01-15", "sjz-break-room-jazz-jam-5"],
    ["2027-02-05", "sjz-break-room-jazz-jam-4"],
  ].map(([date, slug]) => ({
    date, url: `https://sanjosejazz.org/events/${slug}/`,
    facts: {
      ...SJZ_BREAK_ROOM, cost: "free", time: "5:20 PM", endTime: "9:00 PM",
      description: "The SJZ U19s open at 5:20 PM, and the Michael Webster Quartet plays at 6:15 PM. The all-ages jazz jam runs from 7 to 9 PM. Musicians can sign up to play.",
      blurb: "Hear the SJZ U19s and the Michael Webster Quartet, then listen or sign up to play in the all-ages jazz jam.",
    },
  })),
  // Every dated Boss Guitars page identifies a free guitar masterclass
  // with registration, for all ages and levels of experience.
  ...[
    ["2027-01-16", "guitar-master-class-peter-bernstein", "Peter Bernstein"],
    ["2027-01-28", "boss-guitars-feat-tuck-andress", "Tuck Andress"],
    ["2027-02-13", "boss-guitars-feat-stanley-jordan", "Stanley Jordan"],
    ["2027-02-25", "boss-guitars-feat-bruce-forman", "Bruce Forman"],
    ["2027-03-25", "boss-guitars-feat-mark-whitfield", "Mark Whitfield"],
    ["2027-04-29", "boss-guitars-feat-vernon-ice-black", "Vernon 'Ice' Black"],
  ].map(([date, slug, guitarist]) => ({
    date, url: `https://sanjosejazz.org/events/${slug}/`,
    facts: {
      ...SJZ_BREAK_ROOM, category: "education", cost: "free", registration: REGISTRATION_REQUIRED,
      description: `${guitarist} leads a free guitar masterclass for all ages and experience levels. Register through the organizer's event page.`,
      blurb: `Learn from guitarist ${guitarist} in a free masterclass. All ages and experience levels are welcome.`,
    },
  })),
  // Use the public checkout price including fees when the event page differs.
  // The 7 PM and 8:30 PM sets can share a ticket link but have different prices.
  // Mads Tolling checkout: https://tickets.sanjosejazz.org/events/sanjosejazz/2532210
  ...[
    ["2027-01-22", "kev-choice", "32.20"],
    ["2027-01-23", "ken-okada-group-ft-yoyoka-3", "32.20"],
    ["2027-01-23", "ken-okada-group-ft-yoyoka-4", "27"],
    ["2027-01-29", "mads-tolling-mads-men", "32.20"],
    ["2027-01-30", "anthony-fung-2", "27"],
    ["2027-02-06", "the-cottontails", "27"],
    ["2027-02-07", "brewin-stew-calvin-keys-life-on-guitar", "27"],
    ["2027-02-12", "cyril-guiraud-quartet", "27"],
    ["2027-02-13", "olas-perdidas-set-1", "32.20"],
    ["2027-02-13", "olas-perdidas-set-2", "27"],
    ["2027-02-24", "zohar-adam", "27"],
    ["2027-03-12", "john-l-worley-jr-and-the-mo-chi-ensemble", "27"],
    ["2027-03-13", "jazz-mafia", "27"],
    ["2027-03-26", "zheniia", "27"],
    ["2027-03-27", "wally-schnalles-idiot-fish-4tet", "27"],
  ].map(([date, slug, price]) => ({
    date, url: `https://sanjosejazz.org/events/${slug}/`,
    facts: event => ({
      ...(!event.address && event.venue === SJZ_BREAK_ROOM.venue ? { address: SJZ_BREAK_ROOM.address } : {}),
      ...(event.cost == null && event.costNote == null ? { cost: "paid", costNote: `$${price} including fees` } : {}),
    }),
  })),
  // Exact original city newsletters supply the attendance conditions that
  // the extracted descriptions omitted. Keep later closed/full metadata.
  // Evidence: docs/qa/2026-10-30-2307-fact-check.md (receiving-account originals).
  // The November 2 bulletin prefixes these same sessions with "Senior
  // Workshop:". Match both reviewed titles, within their exact date/venue,
  // so a new newsletter copy cannot discard the audience or signup rules.
  // Evidence: docs/qa/2026-11-02-1807z-fact-check.md.
  ...[
    ["2026-11-05", ["Advance Care Planning Workshop", "Senior Workshop: Advance Care Planning"]],
    ["2026-11-12", ["Google Translate and Digital Emergency Prep Workshop", "Senior Workshop: Google Translate and Digital Emergency Prep"]],
    ["2026-11-19", ["Medicare Annual Enrollment and Updates 2027 Workshop", "Senior Workshop: Medicare's Annual Enrollment and Updates 2027"]],
  ].map(([date, titles]) => ({
    date,
    matches: (event) => titles.includes(event.title)
      && /^(?:Social Hall|Mountain View Senior Center)(?:,|$)/i.test(event.venue || ""),
    facts: {
      venue: "Mountain View Senior Center", registration: REGISTRATION_REQUIRED,
      audienceAge: "adult",
      attendanceNote: "Ages 55+. Sign up in advance at senior.center@mountainview.gov, by calling 650-903-6330, or at the Senior Center front desk. Held in the Social Hall.",
    },
  })),
  {
    date: "2026-11-10",
    matches: (event) => event.title === "Puzzle Swap"
      && /^(?:Lobby|Mountain View Senior Center)(?:,|$)/i.test(event.venue || ""),
    facts: {
      venue: "Mountain View Senior Center", cost: "free",
      url: "https://content.govdelivery.com/attachments/CAMOUNTAINVIEW/2026/10/20/file_attachments/3824125/November%20PS%202026.pdf",
    },
  },
  {
    date: "2026-11-21",
    title: /^Holiday Bazaar(?:\s*[-–—:]\s*(?:Indoor\s+)?(?:Handmade\s+)?Craft Fair)?$/i,
    venue: /^Mountain View Senior Center(?:,|$)/i,
    facts: {
      category: "market",
      cost: "free",
      description: "Shop handmade gifts from more than 40 vendors. The fair also has local entertainment, a craft station, and a raffle. Admission is free for all ages. Most vendors take cash only.",
      blurb: "Shop handmade gifts from more than 40 vendors at Mountain View's free holiday craft fair.",
    },
  },
  {
    date: "2026-11-13",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/114852/",
    facts: {
      category: "education", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Advance registration is required through SCORE Silicon Valley.",
    },
  },
  {
    date: "2026-11-21",
    title: /^Let's Work! Quarry Park Clean-Up$/i, venue: /^Quarry Park(?:,|$)/i,
    facts: {
      registration: REGISTRATION_REQUIRED, audienceAge: "all",
      url: "https://saratoga.volunteerlocal.com/volunteer/?id=53322",
      attendanceNote: "Volunteers must be at least 15 to participate independently; ages 10–14 need an accompanying adult volunteer. Registration closes three days before the workday or when full.",
    },
  },
  // The original October 30 newsletter verifies this market occurrence and
  // Gaby Castro's set. Its unlabelled Halloween artwork could not be read
  // through an allowed source channel; withhold the unverified extra claims.
  {
    date: "2026-10-31",
    title: /^Halloween Trick-or-Treat at the Downtown Palo Alto Farmers' Market$/i,
    venue: /^Gilman Street between Hamilton and Forest(?:,|$)/i,
    facts: {
      title: "Downtown Palo Alto Farmers' Market", category: "food",
      url: "https://www.pafarmersmarket.org/",
      description: "The Downtown Palo Alto Farmers' Market runs Saturday, October 31, from 8 AM to noon on Gilman Street between Hamilton and Forest. Gaby Castro's music set starts at 9:30 AM.",
      blurb: "Browse the Downtown Palo Alto Farmers' Market and hear music by Gaby Castro.",
    },
  },
  // The library's documentary copy gives an unsupported national death
  // fraction. HURI's demographic research reports 13.3%, not one-quarter;
  // omit the disputed precision without changing the event or its synopsis.
  // https://www.gis.huri.harvard.edu/demographic-research
  // Evidence: docs/qa/2026-10-30-1907-fact-check.md.
  {
    date: "2026-11-14",
    matches: (event) => /^https:\/\/paloalto\.bibliocommons\.com\/(?:v2\/)?events\/6ae4c93a901b02002cc63238(?:[/?#]|$)/.test(event.url || ""),
    copyReplacements: [[/\bthe one-quarter of Ukraine['’]s population who\b/gi, "those who"]],
  },
  // The ticket page confirms a soul/blues/R&B concert. Sparse Montalvo
  // calendar rows omit that context and otherwise fall back to arts.
  // Evidence: docs/qa/2026-10-30-1907-fact-check.md (fresh ticket page).
  {
    date: "2026-11-13",
    matches: (event) => /^https:\/\/my\.montalvoarts\.org\/3232\/3246(?:[/?#]|$)/.test(event.url || "")
      || /^https:\/\/montalvoarts\.org\/experience\/carriage-house-concerts\/marc-broussard(?:[/?#]|$)/.test(event.url || ""),
    facts: { category: "music" },
  },
  // Prefer the organizer's dated registration page to its sparse calendar
  // card: Otto Lee's room is SVLG's.
  // Scope by occurrence and Eventbrite ID; tracking queries are not identity.
  // Evidence: docs/qa/2026-10-30-1307-fact-check.md (fresh ticket pages).
  {
    date: "2026-11-18",
    matches: (event) => /^https:\/\/www\.eventbrite\.com\/e\/coffee-conversation-otto-lee-tickets-2002235621643(?:[/?#]|$)/.test(event.url || ""),
    facts: { venue: "SVLG Conference Room" },
  },
  // SVLG's ticket pages give the conference room and explicitly list free
  // tickets. The calendar cards use a different room name at the same address.
  {
    date: "2027-01-07",
    matches: event => event.source === "SVLG"
      && /^https:\/\/www\.eventbrite\.com\/e\/coffee-conversation-russell-hancock-tickets-2003679243555(?:[/?#]|$)/.test(event.url || ""),
    facts: { venue: "SVLG Conference Room", cost: "free" },
  },
  {
    date: "2027-02-04",
    matches: event => event.source === "SVLG"
      && /^https:\/\/www\.eventbrite\.com\/e\/(?:new-date-)?coffee-conversation-otto-lee-tickets-2002235621643(?:[/?#]|$)/.test(event.url || ""),
    facts: {
      venue: "SVLG Conference Room", cost: "free",
      blurb: "Hear Santa Clara County Supervisor Otto Lee discuss county policy with Chappie Jones.",
    },
  },
  // The theater's season program confirms the four Campbell-presented shows
  // as concerts. The other two listings are tribute concerts on its calendar.
  // https://www.heritagetheatre.org/2027-spring-season-of-shows
  // The linked box office confirms ticket charges for each date below.
  // https://heritagetheatre.showare.com/eventperformances.asp?evt=71
  // Show IDs in date order: 71, 55, 72, 57, 69, 73.
  ...[
    ["2027-02-07", "campbell-heritage-theatre-presents-kalani-pea-and-taimane"],
    ["2027-02-19", "journey-usa-the-hits-of-journey"],
    ["2027-02-21", "campbell-heritage-theatre-presents-chris-cagle"],
    ["2027-03-06", "fleetwood-mask-a-tribute-to-fleetwood-mac"],
    ["2027-03-19", "campbell-heritage-theatre-presents-the-spinners"],
    ["2027-04-10", "campbell-heritage-theatre-presents-the-ultimate-doors"],
  ].map(([date, path]) => ({
    date,
    url: `https://www.heritagetheatre.org/events/${path}`,
    facts: event => ({ category: "music", ...heritageAdmission(event) }),
  })),
  // The city's December 13 event copy says the study space is for teens,
  // admission is free, and asks for an RSVP to plan food.
  {
    date: "2026-12-13",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Cupertino-Caf%C3%A9",
    facts: { category: "education", cost: "free", sourceAudiences: ["Teens"], audienceAge: "kids" },
    appendAttendanceNote: "The city asks teens to RSVP so it can plan food.",
  },
  {
    date: "2026-12-10",
    // The ticket page marks this date postponed and lists the replacement as TBD.
    // https://www.eventbrite.com/e/postponed-coffee-conversation-larry-klein-tickets-1998017392807
    matches: (event) => /^https:\/\/www\.eventbrite\.com\/e\/(?:postponed-)?coffee-conversation-larry-klein-tickets-1998017392807(?:[/?#]|$)/.test(event.url || ""),
    facts: {
      eventStatus: "https://schema.org/EventPostponed",
      registration: REGISTRATION_CLOSED,
      description: "Silicon Valley Leadership Group postponed the conversation with Sunnyvale Mayor Larry Klein. A new date and time have yet to be announced.",
      blurb: "Silicon Valley Leadership Group postponed this event. A new date and time have yet to be announced.",
    },
  },
  // This road match is in Phoenix, with no street address in Localist.
  // Clear the inherited campus city/photo even on its retained old URL;
  // the normal geography gate excludes it from local event recommendations.
  // Evidence: docs/qa/2026-10-30-0907-fact-check.md (page and source metadata).
  {
    date: "2026-11-05",
    url: "https://events.sjsu.edu/event/womens-volleyball-san-jose-state-vs-grand-canyon",
    facts: { venue: "Phoenix, Ariz.", address: "", city: null, photoRef: null, image: null },
  },
  // The venue bills this dated booking under Concerts & Shows and lists
  // Shoreline Mafia in its subtitle. The title-only scraper loses that context.
  // Evidence: docs/qa/2026-10-30-0907-fact-check.md (fresh venue pages).
  {
    date: "2026-11-20",
    url: "https://www.sapcenter.com/events/detail/who-want-the-smoke-2026",
    facts: {
      category: "music",
      description: "Concert featuring Shoreline Mafia and other performers at SAP Center.",
      blurb: "Hear Shoreline Mafia and other performers in Who Want the Smoke 2026 at SAP Center.",
    },
  },
  // Stanford Live describes a multimedia performance with harp, violin and
  // original compositions. Its technology theme does not make it a class.
  // Corrections use the first match: keep the organizer's title here too,
  // so this category rule cannot shadow the older spelling correction below.
  // Evidence: docs/qa/2026-10-30-0907-fact-check.md and
  // docs/qa/2026-10-30-1207-fact-check.md (organizer occurrence).
  {
    date: "2027-02-04",
    url: "https://live.stanford.edu/events/26-27season/studio/renee-qin-and-ania-filochowska-the-world-we-speak-into-being/",
    facts: {
      category: "music",
      title: "Renée Qin and Ania Filochowska: The World We Speak Into Being",
    },
  },
  // The farm's October 30 occurrence promises music, without specifying a
  // live performance. Remove that cached embellishment only while the source
  // retains this wording; a later explicit live-music announcement survives.
  // Evidence: docs/qa/2026-10-30-0107-fact-check.md (first-party occurrence).
  {
    date: "2026-10-30",
    matches: (event) => event.url === "https://events.stanford.edu/event/farm-autumn-festival-the-odonohue-family-stanford-educational-farm"
      && /\bThere will be music,\s+activ(?:i)?ties and light bites\./i.test(event.description || "")
      && !/\blive\b/i.test(event.description || ""),
    copyReplacements: [[/\blive music\b/gi, "music"]],
  },
  // The library's occurrence gives the time, room and adult audience that
  // the newsletter omitted from its link to the general branch calendar.
  {
    date: "2026-12-21",
    matches: event => event.id === "inbound-230c3ad64d48b040"
      && event.source === "City Newsletter" && event.title === "Caricature Holiday Portraits",
    facts: {
      url: "https://sccl.bibliocommons.com/events/6aeb6aa79dbc2b002c935539",
      endTime: "8:00 PM",
      address: "77 Harrison Ave., Campbell, CA 95008",
      cost: "free",
      audienceAge: "adult",
    },
    appendAttendanceNote: "Meet in the Community Room. Space is limited and first come, first served.",
  },
  // San Jose Jazz confirms the date, showtime and free admission. Use the
  // festival's visitor address from https://christmasinthepark.com/visitor-info/directions-parking/
  // Council renamed the park on October 27 (item 26-1117). The holiday event
  // organizer uses the new name at https://christmasinthepark.com/faqs/.
  {
    date: "2026-12-21",
    url: "https://sanjosejazz.org/events/hsas-big-band-at-christmas-in-the-park-2/",
    facts: {
      title: "HSAS Big Band / U19s at Christmas in the Park",
      category: "music",
      venue: "Plaza de San José", address: "194 S. Market St, San Jose, CA 95113",
      cost: "free",
      description: "Admission to the Christmas in the Park concert is free.",
      blurb: "Hear the San Jose Jazz High School All Stars (HSAS) Big Band and SJZ U19s play holiday music at Plaza de San José.",
    },
  },
  // This exact BiblioCommons record says 3–3:30 PM in its date fields but AM
  // in both language versions of its body. Preserve the source conflict and
  // stop qualifying it once the body or structured clocks change.
  // Evidence: docs/qa/2026-10-30-0007-fact-check.md (fresh exact-ID response).
  {
    date: "2026-11-01",
    matches: (event) => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a7b58523f18f80030ba659d\/?$/.test(event.url || "")
      && event.time === "3:00 PM" && event.endTime === "3:30 PM"
      && /\bStorytime:?\s+3:00\s*[-–—]\s*3:30\s+am\b/i.test(event.description || ""),
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The library calendar lists 3–3:30 PM, but its description uses a conflicting AM label. Confirm the storytime and Stay & Play timing with Edenvale Library.",
    },
  },
  // The Localist ticket label says Free-$390, but free in-person admission
  // requires Stanford affiliation. Preserve the actual attendance conditions.
  // Evidence: docs/qa/2026-10-29-2307-fact-check.md (fresh first-party page).
  {
    date: "2026-10-30",
    url: "https://events.stanford.edu/event/electrophysiology-in-the-west-2026",
    facts: {
      cost: "paid",
      costNote: STANFORD_EP_ADMISSION,
      attendanceNote: `Registration is required. ${STANFORD_EP_ADMISSION}`,
      registration: REGISTRATION_REQUIRED,
    },
  },
  // Restore primary participation links lost by newsletter extraction.
  // The exact City registration page also limits AfterHours to local teens
  // with a free membership; it showed full with a waiting list on October 27.
  // Evidence: docs/seo-2026-10-27-source-links.md (live organizer pages).
  {
    id: "inbound-c805739341b0e8c8", date: "2026-10-30",
    facts: {
      url: "https://anc.apm.activecommunities.com/mountainviewrecreation/activity/search/detail/19451?onlineSiteId=0&from_original_cui=true",
      cost: "free", kidFriendly: true, audienceAge: "kids",
      registration: REGISTRATION_FULL,
      attendanceNote: "For Mountain View and Los Altos students in grades 6–12 with a free Teen Center membership. As of October 27, the session was full with waiting-list registration open. Check the organizer's registration page for current availability.",
    },
  },
  {
    id: "inbound-dade0890a796356b", date: "2026-11-05",
    facts: {
      url: "https://losgatosca.gov/2026/Emergency-Preparedness#evacuation-listening-session",
      registration: REGISTRATION_NONE,
      attendanceNote: "No registration is required. The Town's event information includes a link to attend remotely via Zoom.",
    },
  },
  // The October 29 museum newsletter substituted opening hours for missing
  // event clocks. These two first-party occurrence pages publish real times;
  // the other four dates are confirmed only by the original received email.
  // Evidence: docs/qa/2026-10-29-1807-fact-check.md.
  {
    date: "2026-11-01",
    title: /^Día de los Muertos Celebration$/i,
    venue: /^Children's Discovery Museum of San Jose(?:,|$)/i,
    url: "https://www.cdm.org/event/dia-de-los-muertos/",
    facts: {
      time: "10:00 AM", endTime: "3:30 PM",
      url: "https://www.cdm.org/event/dia-de-los-muertos/",
    },
    copyReplacements: [[/\s*The newsletter gives no event time, so the start is the museum's weekend opening time\./g, ""]],
  },
  // The museum and newsletter describe the same December 6 program. Keep
  // the museum's title and published occurrence ID when either source wins
  // so an intraday source change cannot put both records on the calendar.
  // https://www.cdm.org/event/menorahs-miracles/
  // Its linked admission form is dated December 6 and charges for tickets.
  // https://14945.blackbaudhosting.com/14945/page.aspx?pid=196&tab=2&txobjid=1afb913e-c86c-40b6-8dfa-87d0f9e29681
  {
    date: "2026-12-06",
    title: /^Menorahs & Miracles(?: Hanukkah Celebration)?$/i,
    venue: /^Children's Discovery Museum of San Jose(?:,|$)/i,
    url: "https://www.cdm.org/event/menorahs-miracles/",
    matches: (event) => event.source === "Children's Discovery Museum"
      && event.title === "Menorahs & Miracles"
      && event.venue === "Children's Discovery Museum"
      && event.url === "https://www.cdm.org/calendar/",
    facts: {
      id: "823629d06776", title: "Menorahs & Miracles",
      time: "10:00 AM", endTime: "3:30 PM", cost: "paid", kidFriendly: true,
      // Co-organizer Jewish Silicon Valley welcomes all museum visitors.
      // https://www.jvalley.org/organizer/jewish-silicon-valley/
      audienceAge: "all",
      venue: "Children's Discovery Museum of San Jose",
      address: "180 Woz Way, San Jose, CA 95110",
      url: "https://www.cdm.org/event/menorahs-miracles/",
      description: "Play dreidel, hear the Yavneh Day School choir at 11 AM, and join a noon menorah lighting. Hanukkah storytimes follow in English, Hebrew, and Russian.",
      blurb: "Celebrate Hanukkah with dreidel games, a noon menorah lighting, and storytime in three languages.",
    },
  },
  ...[
    ["2026-11-08", /^Orbital Escape Robotics Demonstration$/i],
    ["2026-11-11", /^Deck the Tree ornament-making$/i],
    ["2026-11-15", /^Drone Programming with Python$/i],
    ["2026-11-21", /^Daisy Day: Design with Nature$/i],
  ].map(([date, title]) => ({
    date, title,
    venue: /^(?:Children's Discovery Museum of San Jose(?:,|$)|Art Studio(?:, Children's Discovery Museum of San Jose|$))/i,
    facts: {
      time: null, endTime: null,
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The museum's October 29 newsletter confirms this date but gives no activity time. Confirm the activity schedule with Children's Discovery Museum before going.",
    },
    copyReplacements: [[/\s*The newsletter gives no event time, so the start is the museum's weekend opening time\./g, ""]],
  })),
  // The sparse theater snapshot loses the promoter's children ages 2–7
  // audience and supplies a generic community blurb. Match this booking,
  // not every event sharing the theaters landing page, before cache lookup.
  // https://www.nederlanderconcerts.com/event/be-like-blippi-tour-2
  // Evidence: docs/qa/2026-10-29-0207-fact-check.md.
  {
    date: "2026-10-28",
    matches: (event) => /^Be Like Blippi(?: Tour!?)?$/i.test(event.title || "")
      && event.venue === "San Jose Civic"
      && ["https://www.sanjose.org/theaters", "https://www.nederlanderconcerts.com/event/be-like-blippi-tour-2"].includes(event.url),
    facts: {
      category: "family", kidFriendly: true, audienceAge: "kids",
      url: "https://www.nederlanderconcerts.com/event/be-like-blippi-tour-2",
      description: "Live stage show featuring Blippi and Meekah, designed especially for children ages 2–7.",
      blurb: "See Blippi and Meekah in a live show designed for children ages 2–7.",
    },
  },
  // The public page explicitly labels admission Free Event and asks for the
  // matching form by October 26 at noon. That elapsed form deadline does not
  // prove the gathering itself is closed; confirm attendance before going.
  // Evidence: docs/qa/2026-10-29-0207-fact-check.md (fresh organizer page).
  {
    date: "2026-10-29",
    url: "https://events.stanford.edu/event/bff-matchmaking",
    facts: {
      category: "community",
      cost: "free",
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The organizer asked participants to complete the personality matching form by October 26 at noon. Confirm attendance with the organizer if you missed that deadline.",
    },
  },
  // This is SCU's organized trip, not an 8:30 AM event at a Santa Clara hotel.
  // SCU's indexed full listing gives the transport schedule and October 5
  // signup deadline; fresh occurrence JSON-LD confirms its date and destination.
  // Keep the local-departure trip, identify its out-of-area destination, and
  // require confirmation of late signup rather than infer current closure.
  // https://events.scu.edu/campus-calendar/event/517331-startup-world-cup-grand-finale
  // https://www.startupworldcup.io/grand-finale
  // Evidence and browser access limit: docs/qa/2026-10-29-0207-fact-check.md.
  {
    date: "2026-11-06",
    url: "https://events.scu.edu/ciocca-center/event/517331-startup-world-cup-grand-finale",
    // SCU's November 2 RSS switched to /live/events/; it is the same dated trip.
    // The fresh expanded LiveWhale API confirms the original travel/deadline
    // facts. Evidence: docs/qa/2026-11-02-2207z-fact-check.md.
    aliasUrls: [
      "https://events.scu.edu/event/517331-startup-world-cup-grand-finale",
      "https://events.scu.edu/campus-calendar/event/517331-startup-world-cup-grand-finale",
      "https://events.scu.edu/live/events/517331-startup-world-cup-grand-finale",
    ],
    facts: {
      title: "Startup World Cup Grand Finale (SCU day trip)",
      address: "333 O'Farrell Street, San Francisco, CA 94102",
      registration: REGISTRATION_REQUIRED,
      attendanceStatus: "needs-confirmation",
      attendanceNote: "SCU's calendar requested registration by October 5. Transportation leaves SCU at 8:30 AM for Hilton Union Square in San Francisco, with a planned 7:30 PM return. Confirm late signup availability and the departure point with SCU before going.",
      description: "SCU-organized day trip to the Startup World Cup Grand Finale in San Francisco. Provided transportation departs SCU at 8:30 AM, with a planned return at 7:30 PM.",
      blurb: "Take SCU's organized day trip to the Startup World Cup in San Francisco; confirm late signup availability with the organizer.",
    },
  },
  // Stanford's occurrence page explicitly labels this Free Event and offers
  // registration. The exact Localist record leaves its opt-in free flag
  // false and ticket_cost blank; neither establishes paid admission.
  // https://events.stanford.edu/event/film-screening-american-solitaire
  // Evidence: docs/qa/2026-10-28-1807-fact-check.md (page and exact API).
  {
    date: "2026-10-28",
    url: "https://events.stanford.edu/event/film-screening-american-solitaire",
    facts: { cost: "free" },
  },
  // The event body waives tickets, while registrationInfo still describes
  // ticket distribution. Neither field establishes which instruction wins.
  // Keep this occurrence listed with a confirmation note, out of day plans,
  // and stop applying the warning when fresh source copy resolves the issue.
  // https://sjpl.bibliocommons.com/events/6ab41205129d8e0031f486b2
  // Evidence: docs/qa/2026-10-28-1507-fact-check.md and the captured fixture.
  {
    date: "2026-10-29",
    matches: (event) => event.url === "https://sjpl.bibliocommons.com/events/6ab41205129d8e0031f486b2"
      && /\bstorytime tickets are not required\b/i.test(event.description || "")
      && /\btickets will be distributed\b[^.!?]*\b30 minutes\b/i.test(event.attendanceNote || ""),
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The library's description says tickets are not required, but its signup instructions describe ticket pickup 30 minutes before storytime. Confirm ticket requirements with Cambrian Library before going.",
    },
    copyReplacements: [[/Storytime tickets are not required for this storytime\./gi,
      "Confirm storytime ticket requirements with Cambrian Library; the event description and signup instructions disagree."]],
  },
  // Both exact organizer records describe musicians working on the named
  // song. Meetup's adapter supplies a generic community category instead.
  // Keep the verified music genre through cached blurb resolution.
  // Evidence: docs/qa/2026-10-28-1007-fact-check.md (authenticated exact IDs).
  {
    date: "2026-11-21",
    url: "https://www.meetup.com/bay-area-musicians-meetup/events/317153723/",
    facts: { category: "music" },
  },
  {
    date: "2026-11-28",
    url: "https://www.meetup.com/bay-area-musicians-meetup/events/317153732/",
    facts: { category: "music" },
  },
  // The venue's sparse replacement omits the concert genre. Ticketmaster's
  // exact occurrence G5vYZbU3R_nwH identifies Music / Rock and agrees on the
  // date, start and venue. Preserve that category after source deduplication.
  // Evidence: docs/qa/2026-10-28-0607-fact-check.md.
  {
    date: "2026-11-18",
    url: "https://www.sapcenter.com/events/detail/three-days-grace",
    facts: { category: "music" },
  },
  // The October 27 downtown newsletter incorrectly ends this run on Nov. 18.
  // Broadway San Jose's own schedule confirms Oct. 30–Nov. 1 and a 6 PM
  // opening performance. Every attendee needs a ticket, including children.
  // Evidence: docs/qa/2026-10-28-0407-fact-check.md.
  {
    date: "2026-10-30",
    url: "https://broadwaysanjose.com/shows/blueys-big-play/",
    aliasUrls: ["https://www.ticketmaster.com/blueys-big-play-tickets/artist/2726558?venueId=229426&list_view=1"],
    facts: {
      url: "https://broadwaysanjose.com/shows/blueys-big-play/",
      cost: "paid",
      description: "Live puppet theater adaptation of Bluey, running October 30 through November 1 at San Jose Center for the Performing Arts. Every attendee needs a ticket, including children.",
    },
  },
  // The library's heading and Disney's film page agree on The Nightmare
  // Before Christmas; the source body and cached blurb use the wrong article.
  // https://movies.disney.com/the-nightmare-before-christmas
  // Evidence: docs/qa/2026-10-28-0007-fact-check.md (exact library record).
  {
    date: "2026-10-30",
    url: "https://sjpl.bibliocommons.com/events/6ab41251da318a10e63638c7",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6ab41251da318a10e63638c7"],
    copyReplacements: [[/\bA Nightmare Before Christmas\b/g, "The Nightmare Before Christmas"]],
  },
  // The city's original October 27 teen newsletter asks people to register
  // early but does not state a mandatory booking gate. Preserve that request
  // instead of the extractor's stronger "registration is required" claim.
  // Evidence: docs/qa/2026-10-27-2307-fact-check.md (original received email).
  {
    date: "2026-11-07",
    url: "https://anc.apm.activecommunities.com/mountainviewrecreation/activity/search/detail/19449?onlineSiteId=0&from_original_cui=true",
    facts: {
      description: "Bus trip to UC Santa Cruz for Mountain View and Los Altos students in 11th and 12th grade to explore campus and learn about college life. Light breakfast is served on the bus and lunch is provided on campus. Space is limited; the city asks participants to register early.",
      blurb: "Tour UC Santa Cruz with The View Teen Center for Mountain View and Los Altos students in grades 11–12; breakfast and lunch are provided.",
      attendanceNote: "Space is limited. The city asks participants to register early using its activity page.",
    },
  },
  // The public page explicitly labels this Free Event, although Localist's
  // opt-in free flag is unset. Its audience includes General Public, and its
  // registration link is an invitation, not an established mandatory gate.
  // Evidence: docs/qa/2026-10-27-1907-fact-check.md (indexed page and exact API).
  {
    date: "2026-10-28",
    url: "https://events.stanford.edu/event/GSB-Alumni-Innovating-for-American-Safety-Net",
    facts: {
      cost: "free",
      attendanceNote: "Free and open to the public. Registration is offered through the form linked on Stanford's event page.",
    },
    copyReplacements: [[/\bsession for Stanford GSB alumni\b/g, "panel featuring Stanford GSB alumni"]],
  },
  // The exact Meetup occurrence is a 4–6 PM group gathering. Festival hours
  // and admission come from its operator, whose age-8 ticket requirement
  // supersedes the Meetup body's unsupported free-spectator claim.
  // https://www.waterlanternfestival.com/events/san-jose
  // Evidence: docs/qa/2026-10-27-1907-fact-check.md.
  {
    date: "2026-11-14",
    url: "https://www.meetup.com/townflame/events/315756596/",
    facts: {
      cost: "paid",
      costNote: "Festival tickets are required for ages 8 and older; children under 8 enter free.",
      attendanceNote: "The group meetup is 4–6 PM; the festival runs 2:30–6:30 PM. Festival admission is separate from a Meetup RSVP, and tickets are required for ages 8 and older.",
    },
    copyReplacements: [[/\bfor the Water Lantern Festival\b/g, "at the ticketed Water Lantern Festival"]],
  },
  // JOIN_OPEN is not permission to attend without being listed as going.
  // Keep source full/closed states; the shared guard below preserves them.
  // Evidence: docs/qa/2026-10-27-1907-fact-check.md (authenticated exact ID).
  {
    date: "2026-11-01",
    url: "https://www.meetup.com/south-bay-over-50-social-pickleballers/events/317153210/",
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "The organizer requires attendees to be listed as going. Play starts at 8 AM; arriving at 7:30 AM is encouraged to help claim courts. Waitlisted players must check in with the host and follow the organizer's no-show substitution rules.",
    },
  },
  // The source newsletter writes 11:30 PM. The extractor silently substituted
  // 11:30 AM, which no retained primary source confirms. Clear the invented
  // finish while retaining the city's explicit 10:30 AM storytime start.
  // Evidence: docs/qa/2026-10-27-1907-fact-check.md (original received email).
  {
    date: "2026-10-29",
    url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/114667/",
    facts: {
      endTime: null,
      attendanceNote: "The city newsletter confirms a 10:30 AM start but lists an 11:30 PM finish. Confirm the end time with Central Park Library.",
    },
  },
  // Keep the full first-party attendance instructions when the feed excerpt
  // ends before them. An RSVP invitation alone does not establish a gate.
  // Evidence: docs/qa/2026-10-27-1107-fact-check.md (page and exact Localist API).
  {
    date: "2026-10-27",
    url: "https://events.stanford.edu/event/the-offline-dream-program-three-takes-on-film-the-internet-and-instanternity",
    facts: {
      attendanceNote: "The organizer requests an RSVP using the form linked on Stanford's event page.",
    },
  },
  {
    date: "2026-10-27",
    url: "https://events.stanford.edu/event/public-lecture-gravitational-wave-detection",
    facts: {
      attendanceNote: "The organizer offers registration through its event page. The livestream link is included in the registration confirmation email.",
    },
  },
  // These are visitor-entry instructions for the published exhibition runs,
  // not advance reservations or a campus-only audience restriction.
  // Evidence: docs/qa/2026-10-27-1107-fact-check.md (exact Localist records).
  {
    dateFrom: "2026-09-21", dateThrough: "2026-12-18",
    url: "https://events.stanford.edu/event/electric-contrasts-the-art-of-the-detail-7315",
    facts: {
      attendanceNote: "Bowes Art & Architecture Library is closed Saturdays. Check the event calendar for hours. Visitors are asked to call 650-723-3408 for building and elevator access.",
    },
    // https://library.stanford.edu/news/its-all-details
    appendAttendanceNote: "The exhibit runs through December 18.",
  },
  // East Asia Library issues day passes for public events.
  // https://library.stanford.edu/about-stanford-libraries/visitor-access
  {
    dateFrom: "2026-09-29", dateThrough: "2026-12-11",
    matches: (event) => event.ongoing === true && !event.time && !event.virtual
      && event.url === "https://events.stanford.edu/event/korean-indigenous-futures",
    appendAttendanceNote: "Visitors without Stanford library access must register in person with a physical government-issued photo ID.",
  },
  // The organizer gives an end time for the opening reception in the body.
  // https://events.stanford.edu/event/exhibit-of-student-posters-on-religion-in-anime-and-manga
  // https://library.stanford.edu/about-stanford-libraries/visitor-access
  {
    date: "2026-12-02",
    matches: (event) => event.url === "https://events.stanford.edu/event/exhibit-of-student-posters-on-religion-in-anime-and-manga"
      && !event.ongoing && !event.virtual && event.time === "10:30 AM",
    facts: (event) => ({
      endTime: event.endTime ?? "11:30 AM",
      description: event.description || "The opening reception introduces a student poster exhibit about religion in anime and manga. The exhibit runs through February 14.",
    }),
    appendAttendanceNote: "Visitors without Stanford library access must register in person with a physical government-issued photo ID.",
  },
  // Branner Library lists the exhibit run and the calendar gives its hours.
  // https://library.stanford.edu/libraries/branner-earth-sciences-library-map-collections
  {
    dateFrom: "2026-09-18", dateThrough: "2026-12-18",
    matches: (event) => event.ongoing === true
      && event.url === "https://events.stanford.edu/event/branner-library-book-map-exhibit-water",
    // Normalize the old instruction before checking whether the hours are already present.
    facts: event => ({
      attendanceNote: event.attendanceNote?.replace("View Monday through Friday during Branner Library hours.", BRANNER_HOURS_NOTE),
    }),
    appendAttendanceNote: BRANNER_HOURS_NOTE,
    copyReplacements: [[
      /((?:View|See the exhibit) Monday through Friday during Branner Library hours\.)(?! The exhibit runs through December 18\.)/,
      "$1 The exhibit runs through December 18.",
    ]],
  },
  // https://library.stanford.edu/visiting-david-rumsey-map-center
  {
    dateFrom: "2026-09-09", dateThrough: "2027-03-05",
    matches: (event) => event.ongoing === true
      && event.url === "https://events.stanford.edu/event/emergent-properties",
    appendAttendanceNote: "The Map Center's drop-in hours are usually Wednesday through Friday and vary by week. Visitors need a government-issued photo ID to register at Green Library.",
  },
  // King Library's exhibit schedule gives the full runs. Localist emits
  // individual dates, including days when the reading room is closed.
  // https://library.sjsu.edu/exhibits
  // https://library.sjsu.edu/sjsu-special-collections
  {
    dateFrom: "2026-09-15", dateThrough: "2026-12-15",
    matches: (event) => event.ongoing === true && !event.time && !event.virtual
      && event.url === "https://events.sjsu.edu/event/something-sensational",
    facts: { startDate: "2026-09-15", endDate: "2026-12-15" },
    appendAttendanceNote: "The Special Collections reading room is open to the public Monday through Wednesday, noon to 5 PM, and by appointment.",
    copyReplacements: [[
      /(Monday through Wednesday, noon to 5 PM, and by appointment\.)(?! The exhibit runs through December 15\.)/,
      "$1 The exhibit runs through December 15.",
    ]],
  },
  ...KING_LIBRARY_EXHIBITS.map(({ url, startDate, endDate, lastDay }) => ({
    dateFrom: startDate, dateThrough: endDate,
    matches: (event) => event.ongoing === true && event.url === url && isKingLibraryExhibitDay(event),
    facts: { startDate, endDate },
    appendAttendanceNote: `On view through ${lastDay}. Check King Library's hours before visiting.`,
  })),
  // The Localist excerpt cuts off the program and leaves out free admission.
  // https://www.sjsu.edu/beethoven/events/upcoming-events.php
  {
    date: "2026-12-03",
    url: "https://events.sjsu.edu/event/noontime-concerts-at-the-beethoven-center-series-december-3",
    facts: (event) => ({
      ...(event.cost == null ? { cost: "free" } : {}),
      description: "Fortepianist Elizabeth Dorman and violinist Dorian Bandy perform two Mozart sonatas and Beethoven's variations on a Mozart aria. An informal coffee reception and open house follow.",
      blurb: "Hear Mozart and Beethoven on violin and fortepiano at this noon concert, followed by coffee and an open house.",
    }),
  },
  // The campus feed drops the two different signup rules and clips the
  // song cycle's opus number. Both dates are on the center's program.
  // https://www.sjsu.edu/beethoven/events/upcoming-events.php
  {
    date: "2027-02-03",
    url: "https://events.sjsu.edu/event/beethoven-center-scholar-series-dr-nicholas-chong",
    facts: event => ({
      ...(!event.cost && !event.costNote ? { cost: "free" } : {}),
      registration: event.registration ?? REGISTRATION_REQUIRED,
      description: event.description || "Musicologist Nicholas Chong discusses his Beethoven research with the center's director, Erica Buurman. A reception and open house follow.",
    }),
  },
  {
    date: "2027-02-04",
    url: "https://events.sjsu.edu/event/noontime-concerts-at-the-beethoven-center-series-february-4",
    facts: event => ({
      ...(!event.cost && !event.costNote ? { cost: "free" } : {}),
      registration: event.registration ?? REGISTRATION_NONE,
    }),
    copyReplacements: [[
      /^Performers: Morgan Balfour \(soprano\) and Melinda Lee Masur \(piano\) With lecture by Nicholas Chong \(Rutgers University\) Program -- Lieder by Beethoven: Gellert Lieder, op\.$/,
      "With Melinda Lee Masur on piano, soprano Morgan Balfour sings Beethoven's Gellert Lieder, Op. 48, and two other songs. Nicholas Chong gives a lecture.",
    ], [
      // The program lists Chong's lecture with the music. Only coffee and
      // the open house are scheduled afterward. Repair retained copies too.
      // https://americanbeethovensociety.org/event/noontime-concert/
      /and two other songs\. A lecture by Nicholas Chong follows\.$/,
      "and two other songs. Nicholas Chong gives a lecture.",
    ]],
  },
  // The open house starts at 1 PM. The free performance begins at 2 PM.
  // https://www.sjsu.edu/beethoven/events/upcoming-events.php
  {
    date: "2026-12-12",
    url: "https://events.sjsu.edu/event/beethoven-birthday-bash-1456",
    facts: event => event.cost == null && event.costNote == null ? { cost: "free" } : {},
    appendAttendanceNote: "Doors open at 1 PM. The 2 PM performance has first-come, first-served seating.",
  },
  // The SJSU event page lists separate prices for general admission,
  // premium seats, students, and SJSU staff and faculty.
  {
    date: "2026-12-12",
    url: "https://events.sjsu.edu/event/home-for-the-holidays-concert",
    facts: event => {
      if (event.costNote || event.cost === "free") return {};
      const prices = "$21 general admission, $33 premium, $16 SJSU staff and faculty, $10 students.";
      return {
        cost: event.cost || "paid",
        costNote: prices,
        attendanceNote: [event.attendanceNote, prices].filter(Boolean).join(" "),
      };
    },
  },
  // Bascom Library tags this workshop for children, while the dated title
  // and description both identify adults and seniors as the audience.
  {
    date: "2026-12-11",
    url: "https://sjpl.bibliocommons.com/events/6b049338682b471c94d11457",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6b049338682b471c94d11457"],
    facts: { sourceAudiences: ["Adults", "Seniors"], audienceAge: "adult", kidFriendly: false },
  },
  // Stanford distinguishes the free guided tour, which requires signup,
  // from ordinary drop-in visits to the center.
  {
    date: "2026-12-11",
    url: "https://events.stanford.edu/event/david-rumsey-map-center-tour",
    facts: {
      cost: "free",
      registration: REGISTRATION_REQUIRED,
      registrationClosesBy: "2026-12-11T00:00:00.000Z",
    },
    appendAttendanceNote: "Register by 4 PM Thursday, December 10 for the guided tour. Drop-in visitors can explore the center on their own.",
  },
  // Stanford's calendar gives free admission for the January 8 docent tour.
  {
    date: "2027-01-08",
    url: "https://events.stanford.edu/event/stanford-memorial-church-docent-tour-4159",
    facts: event => event.cost == null && event.costNote == null ? { cost: "free" } : {},
  },
  // The programs page gives the special opening hours.
  ...WELCOME_IN_WINTER_2026_DATES.map(date => ({
    date,
    matches: event => event.source === "History San Jose" && event.title === "Welcome in Winter"
      && event.venue === "History Park" && event.url === "https://historysanjose.org/programs-events/",
    facts: {
      address: "635 Phelan Ave., San Jose, CA 95112",
      description: "Special visiting hours are 11 AM to 4 PM on December 21–23 and 28–31. The historic buildings are open from noon to 3:45 PM. O'Brien's Ice Cream Parlor and G&A's Gift Shop are open from 11 AM to 3:45 PM.",
      blurb: "Visit History Park's historic buildings, ice cream parlor, and gift shop during the holidays.",
    },
  })),
  // The academy welcomes families and lists a $45 ticket for both shows.
  // The theatre's box office separately discloses facility and online fees.
  // https://www.aocballet.com/performance-schedule
  // https://heritagetheatre.showare.com/eventperformances.asp?evt=64
  ...[
    ["2026-12-12", "19-00", 4022],
    ["2026-12-13", "15-00", 4023],
  ].map(([date, time, calendarId]) => ({
    date,
    url: `https://www.heritagetheatre.org/events/academy-of-classical-ballet-ca-a-winter-wonderland-${date}-${time}`,
    aliasUrls: [`https://www.campbellca.gov/Calendar.aspx?EID=${calendarId}`],
    facts: (event) => {
      const needsPrice = (event.cost == null && event.costNote == null)
        || event.costNote === "$45 + $5 online fee";
      return {
        kidFriendly: true,
        ...(needsPrice ? { cost: "paid", costNote: "$45 listed by the academy" } : {}),
      };
    },
    appendAttendanceNote: "The box office lists a $4 facility fee and a $5 online processing fee.",
  })),
  // The School of Music lists this as a concert.
  {
    date: "2026-12-02",
    url: "https://events.sjsu.edu/event/dark-night",
    facts: { category: "music" },
  },
  {
    dateFrom: "2026-09-22", dateThrough: "2027-01-24",
    url: "https://events.stanford.edu/event/a-vision-of-paris-the-roxane-debuisson-collection-at-stanford",
    facts: {
      attendanceNote: "Bring a valid government ID and register at the entrance to Green Library to view the exhibition.",
    },
    // https://library.stanford.edu/special-collections-exhibits
    appendAttendanceNote: "The exhibit runs through January 24, 2027.",
  },
  // Explicit free admission in the full body outranks an unset price flag.
  // Evidence: docs/qa/2026-10-27-1107-fact-check.md.
  {
    dateFrom: "2026-10-07", dateThrough: "2026-12-04",
    url: "https://events.stanford.edu/event/touch-me-not-12th-annual-undergraduate-juried-exhibition",
    facts: { cost: "free" },
  },
  // The gallery confirms the exhibition dates and drop-in hours. Its
  // visitor page asks for 24 hours' notice for weekday appointments.
  // https://www.sjsu.edu/thompsongallery/
  // https://www.sjsu.edu/thompsongallery/visitor-info/index.php
  {
    dateFrom: "2026-11-03", dateThrough: "2026-12-04",
    matches: (event) => !event.virtual
      && event.url === "https://events.sjsu.edu/event/copy-of-natalie-and-james-thompson-gallery-common-ground",
    facts: (event) => ({
      cost: "free",
      ...(event.ongoing && !event.time
        ? { startDate: "2026-11-03", endDate: "2026-12-04" } : {}),
    }),
    appendAttendanceNote: "Drop in Tuesday from noon to 7 PM, Wednesday from 10 AM to 4 PM, or Thursday from 10 AM to 1 PM. The exhibit closes Friday, December 4. Call 408-924-4327 at least 24 hours ahead for a weekday appointment.",
  },
  // The opening reception has its own time.
  {
    dateFrom: "2026-11-03", dateThrough: "2026-12-04",
    url: "https://events.sjsu.edu/event/natalie-and-james-thompson-gallery-common-ground",
    facts: { cost: "free" },
  },
  // The museum confirms February 22 as the closing date.
  // https://museum.stanford.edu/exhibitions/focus-asian-american-art-collection
  {
    dateFrom: "2026-08-27", dateThrough: "2027-02-22",
    matches: (event) => event.ongoing === true && !event.time && !event.virtual
      && event.url === "https://events.stanford.edu/event/in-focus-asian-american-art-from-the-collection",
    facts: { startDate: "2026-08-27", endDate: "2027-02-22" },
    appendAttendanceNote: "The exhibit runs through February 22, 2027.",
  },
  // The Cantor lists this series as free and first come, first served.
  {
    dateFrom: "2026-11-20", dateThrough: "2027-08-28",
    url: "https://events.stanford.edu/event/copy-of-cancelled-public-tour-auguste-rodin-565",
    facts: event => ({ cost: event.cost || "free", registration: event.registration ?? REGISTRATION_NONE }),
    appendAttendanceNote: "Tours are first come, first served.",
  },
  // Cantor lists both A Closer Look time slots as guided art tours.
  // https://museum.stanford.edu/visit/tours-and-group-visits
  {
    dateFrom: "2026-11-21", dateThrough: "2027-08-29",
    url: "https://events.stanford.edu/event/public-tour-a-closer-look",
    aliasUrls: ["https://events.stanford.edu/event/copy-of-public-tour-a-closer-look"],
    facts: event => ({ category: "arts", cost: event.cost || "free", registration: event.registration ?? REGISTRATION_NONE }),
    appendAttendanceNote: "Tours are first come, first served.",
  },
  // The farm requires advance registration and a waiver for each volunteer.
  // https://farm.stanford.edu/volunteering/
  {
    dateFrom: "2026-11-21", dateThrough: "2026-12-16",
    url: "https://events.stanford.edu/event/copy-of-volunteering-at-the-stanford-educational-farm",
    aliasUrls: ["https://events.stanford.edu/event/volunteering-at-stanford-educational-farm-weekday"],
    facts: { registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "All volunteers must register in advance and complete a safety waiver.",
    copyReplacements: [[/\bAll volunteers must complete a safety waiver on arrival\.\s*/i, ""]],
  },
  // The bookstore's title and the publisher agree on Ligon. Its calendar
  // body drops the g, and its product page independently mistypes Ligor.
  // Repair source and cached prose before publication, scoped to this date.
  // https://www.simonandschuster.com/books/No-Legs-No-Limits-%28An-Empowering-Picture-Book-for-Kids%29/Kanya-Sesser/9781499818086
  // Evidence: docs/qa/2026-10-27-1107-fact-check.md.
  {
    date: "2026-11-22", url: "https://www.lindentreebooks.com/events-calendar/",
    copyReplacements: [[/\bNisha Lamsam (?:Lion|Ligor)\b/g, "Nisha Lamsam Ligon"]],
  },
  // The full occurrence and its banner request an October 23 RSVP. Preserve
  // the elapsed deadline without inferring that admission or signup is closed.
  // Evidence: docs/qa/2026-10-27-0407-fact-check.md (fresh page and exact API).
  {
    date: "2026-10-27",
    url: "https://events.stanford.edu/event/organizing-in-solidarity-at-stanford-past-present",
    facts: {
      attendanceNote: "The organizer requested RSVPs by October 23. Check with the organizer about attending after that deadline.",
    },
  },
  // JOIN_OPEN describes Meetup availability, not the organizer's attendance
  // instructions. Retain this invitation without inventing a required gate.
  // Evidence: docs/qa/2026-10-27-0407-fact-check.md (authenticated exact-ID API).
  {
    date: "2026-10-29",
    url: "https://www.meetup.com/autonomous-application-development-meetup-group/events/317097934/",
    facts: {
      attendanceNote: "The organizer asks attendees to sign up in advance; spaces are limited.",
    },
  },
  // The full occurrence explicitly says free, public and advance registration
  // required, despite Localist's unset free flag and shortened display copy.
  // Evidence: docs/qa/2026-10-27-0307-fact-check.md (fresh page and exact API).
  {
    date: "2026-10-27",
    url: "https://events.stanford.edu/event/the-illicit-finance-hydra-crypto-sanctions-evasion-and-the-new-financial-battlefield",
    facts: {
      cost: "free", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Free and open to the public. Advance registration is required using the RSVP form linked on Stanford's event page.",
    },
  },
  // These occurrences ask readers to RSVP. An invitation alone does not
  // establish mandatory registration; preserve it without inventing a gate.
  // Evidence: docs/qa/2026-10-27-0307-fact-check.md (fresh pages and exact APIs).
  ...["an-evening-of-poetry-with-fady-joudah", "the-unbroken-sky"].map((slug) => ({
    date: "2026-10-27", url: `https://events.stanford.edu/event/${slug}`,
    facts: {
      attendanceNote: "The organizer requests an RSVP using the form linked on Stanford's event page.",
    },
  })),
  // The organizer's occurrence page corrects its newsletter's caterer typo
  // and explicitly prices members, guests and walk-ins separately.
  // https://business.campbellchamber.net/events/details/monthly-luncheon-16558
  // Evidence: docs/qa/2026-10-26-2207-fact-check.md.
  {
    date: "2026-11-18",
    url: "https://business.campbellchamber.net/events/details/monthly-luncheon-16558",
    facts: {
      cost: "paid", costNote: "$35 for Chamber members; $40 for guests and all walk-ins.",
      attendanceNote: "$35 for Chamber members; $40 for guests and all walk-ins.",
    },
    copyReplacements: [[/\bTable & Terrance\b/g, "Table & Terrace"]],
  },
  // Free workshop, with a requested RSVP and a bring-your-own-lunch notice.
  // https://business.campbellchamber.net/events/details/lunch-learn-communicating-for-results-16553
  // Evidence: docs/qa/2026-10-26-2207-fact-check.md.
  {
    date: "2026-10-30",
    url: "https://business.campbellchamber.net/events/details/lunch-learn-communicating-for-results-16553",
    facts: {
      cost: "free", registration: REGISTRATION_REQUIRED,
      attendanceNote: "The organizer requests an RSVP. Bring your own lunch and a guest.",
    },
  },
  // The original Chamber newsletter supplies a ticket link, date and clocks.
  // It does not establish the price; preserve unknown admission rather than
  // borrowing a fee from another brunch or claiming checkout was accessible.
  // Evidence: docs/qa/2026-10-26-2207-fact-check.md.
  {
    date: "2026-11-14", url: "https://buy.stripe.com/cNi6oH5XSbIJ4ECarc3oA08",
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Reserve tickets through the organizer before attending.",
    },
  },
  // These three official ticket pages give 655 Campus Drive, not the 641
  // copied into newsletter intake. Keep their 7 PM clocks and ticket gates.
  // Evidence: docs/qa/2026-10-26-2207-fact-check.md.
  ...[
    ["2026-11-02", "eastern-washington-0jbp1f"],
    ["2026-11-06", "oakland-6av258"],
    ["2026-11-09", "rice-vtjdko"],
  ].map(([date, opponent]) => ({
    date, url: `https://tickets.gostanford.com/events/mens-basketball-vs-${opponent}`,
    facts: {
      address: "655 Campus Drive, Stanford, CA 94305",
      cost: "paid", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Tickets are required; purchase through Stanford's official ticket page.",
    },
  })),
  // Restore the source's research-association initials in this article title.
  // Its Localist record leaves price unset despite the page's zero-price
  // schema offer. Keep admission unknown while that evidence conflicts.
  // Evidence: docs/qa/2026-10-26-2207-fact-check.md.
  {
    date: "2026-10-27",
    url: "https://events.stanford.edu/event/maisha-winn-futuring-black-lives-independent-black-institutions-and-the-literary-imagination",
    copyReplacements: [[/\bAera Presidential Address\b/g, "AERA Presidential Address"]],
  },
  // The organizer moved this book club from November 29 to December 6 at
  // 4 PM; both its calendar summary and scoped heading agree. Correct the
  // stale snapshot before occurrence filtering, including its dated proof.
  // Preserve the ages 9+ / email RSVP terms without inventing admission.
  // https://www.lindentreebooks.com/events-calendar/
  // Evidence: docs/qa/2026-10-26-1807-fact-check.md and
  // docs/qa/2026-10-28-2307-fact-check.md.
  ...["2026-11-29", "2026-12-06"].map((date) => ({
    date,
    matches: (event) => event.url === "https://www.lindentreebooks.com/events-calendar/"
      && /^Middle Grade Book Club: The Wish Ring Cipher$/i.test(event.title || "")
      && /^Linden Tree Books$/i.test(event.venue || ""),
    facts: {
      ...(date === "2026-11-29" ? {
        date: "2026-12-06", displayDate: "Sun, Dec 6",
        occurrenceEvidence: {
          kind: "first-party-occurrence-page",
          sourceUrl: "https://www.lindentreebooks.com/events-calendar/",
          date: "2026-12-06",
        },
      } : {}),
      cost: null,
      registration: REGISTRATION_REQUIRED,
      kidFriendly: true,
      audienceAge: "kids",
      attendanceNote: "For readers ages 9 and older. Email the bookstore to RSVP using its events calendar.",
    },
  })),
  // These newly received Triton occurrences explicitly request Eventbrite
  // RSVPs. The original museum newsletter and its calendar establish the
  // individual lecture fee and distinguish it from the free artist talks.
  // https://www.tritonmuseum.org/events
  // Evidence: docs/qa/2026-10-26-1807-fact-check.md.
  {
    date: "2026-10-29",
    title: /^Impressionism: The Beautiful Revolution [–—-] Lecture 4$/i,
    venue: /^Triton Museum of Art$/i,
    facts: {
      cost: "paid", costNote: "$25 for an individual lecture.",
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Purchase tickets through the organizer's Eventbrite page.",
    },
  },
  ...[
    ["2026-11-07", /^Harry Clewans Artist Talk$/i],
    ["2026-11-08", /^The Monuments Men: Reception and Art History Presentation$/i],
  ].map(([date, title]) => ({
    date, title, venue: /^Triton Museum of Art$/i,
    facts: {
      cost: "free", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Free admission. RSVP through the organizer's Eventbrite page.",
    },
  })),
  // An RSVP link alone does not establish mandatory advance registration.
  // Leave any later source-supplied booking state intact.
  // Evidence: docs/qa/2026-11-07-1207z-fact-check.md.
  {
    date: "2026-12-05",
    matches: (event) => event.venue === "Triton Museum of Art"
      && /^https:\/\/www\.eventbrite\.com\/e\/rose-sellery-artist-talk-tickets-2002592274401(?:[/?#]|$)/.test(event.url || ""),
    facts: {
      cost: "free",
      attendanceNote: "Free admission. RSVP through the organizer's Eventbrite page.",
    },
  },
  // The exhibition pages describe selected studio work and an exploration
  // of inheritance, not newly created work by both artists or inherited
  // physical objects. Keep cached blurbs within those verified claims.
  // Evidence: docs/qa/2026-10-26-1007-fact-check.md.
  {
    dateFrom: "2026-10-16", dateThrough: "2026-11-14",
    url: "https://www.icasanjose.org/current-exhibitions/wearecaliforniaartists/",
    facts: { blurb: "See sculptures by Wanxin Zhang alongside work by Diane Ding at ICA San José." },
  },
  {
    dateFrom: "2026-09-18", dateThrough: "2027-02-21",
    url: "https://www.icasanjose.org/current-exhibitions/gregito-togiveandtake/",
    facts: { blurb: "At ICA San José, explore Greg Ito's paintings, sculptures, and video installation about family, sacrifice, and inheritance." },
  },
  {
    dateFrom: "2027-01-15", dateThrough: "2027-08-22",
    url: "https://www.icasanjose.org/upcoming-exhibitions/nimahgobirfamiliar/",
    // This exhibition follows the gallery's opening hours.
    facts: { blurb: "See Nimah Gobir's exhibition \"Familiar\" at ICA San José." },
  },
  // First-party ticket pages distinguish the free community showcase from
  // the paid student performance. Sparse calendar/booking responses must not
  // restore a fee or turn the performing ensemble into a craft activity.
  // Evidence: docs/qa/2026-10-26-1007-fact-check.md.
  {
    date: "2026-11-01", url: "https://my.montalvoarts.org/3248/3250",
    aliasUrls: ["https://my.montalvoarts.org/3248/3250?promo="],
    facts: {
      cost: "free", kidFriendly: true,
      // The dated ticket page offers $0 adult/child RSVP tiers. Retain that
      // option without claiming registration is mandatory or sold out from
      // the checkout template's hidden "Sold Out!" heading.
      // Evidence: docs/qa/2026-10-26-2307-fact-check.md.
      attendanceNote: "The organizer offers free adult and child RSVPs through its ticket page. No parking at Montalvo. Use free parking and shuttle service from West Valley College.",
    },
    // Newsletter photos do not confirm this year's face-painting program;
    // the current occurrence page does confirm artists and vendors.
    // Evidence: docs/qa/2026-11-02-0107z-fact-check.md.
    copyReplacements: [
      [/with artists, vendors and face painting shown in the newsletter photos/gi, "with artists and vendors"],
      [/with artists, vendors, and face painting/gi, "with artists and vendors"],
    ],
  },
  {
    date: "2026-11-04", url: "https://my.montalvoarts.org/overview/3066",
    facts: {
      cost: "paid", kidFriendly: true,
      description: "Mosaic America presents music, dance and storytelling celebrating Diwali and other festivals in Montalvo's performing arts series for students in grades K–8.",
      blurb: "See Mosaic America perform music, dance and storytelling in Montalvo's student series for grades K–8.",
    },
  },
  // JOIN_OPEN does not override an occurrence's explicit RSVP instructions.
  // Preserve the source's deadline and any current full/closed state below.
  // Evidence: docs/qa/2026-10-26-1007-fact-check.md (authenticated records).
  {
    date: "2026-11-13", url: "https://www.meetup.com/bhajanclubbingjamming/events/316961984/",
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Confirm attendance on the organizer's Meetup event before joining.",
    },
  },
  {
    date: "2026-12-03", url: "https://www.meetup.com/baypiggies/events/317138013/",
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "RSVP on Meetup by Wednesday, December 2, the night before the event.",
    },
  },
  {
    date: "2026-10-31", url: "https://www.meetup.com/bay-area-hiking-walking-wellness-club/events/316656187/",
    facts: {
      cost: "paid", costNote: "Organizer contribution requested; confirm the amount before joining.",
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "RSVP and organizer approval are required; do not walk in. The organizer requests a $5–$20 contribution at check-in and reserves the right to ask non-contributors to leave.",
    },
  },
  // The October 23 Sunnyvale Library newsletter explicitly requires booking
  // for these three occurrences. Its separate reminder signup for the
  // November 1 dance program does not establish an attendance requirement.
  // Evidence: docs/qa/2026-10-26-0707-fact-check.md.
  ...[["2026-10-26", "17153875"], ["2026-10-27", "17731808"], ["2026-10-28", "17178520"]].map(([date, sourceId]) => ({
    date, url: `https://sunnyvale.libcal.com/event/${sourceId}`,
    facts: { registration: REGISTRATION_REQUIRED, attendanceNote: "Registration is required through Sunnyvale Public Library." },
  })),
  // Dated authenticated Meetup records, not inferred group-wide terms.
  // Evidence: docs/qa/2026-10-26-0707-fact-check.md.
  {
    date: "2026-11-03",
    matches: (event) => event.url === "https://www.meetup.com/san-jose-diet-meetup-group/events/316989193/"
      && event.attendanceStatus === "needs-confirmation"
      && /6–7:15 PM.*7–8:30 PM/.test(event.attendanceNote || ""),
    facts: { blurb: "Join Mantra Room for kirtan, meditation and a plant-based dinner; confirm the conflicting session times with the organizer before going." },
  },
  {
    date: "2026-10-29", url: "https://www.meetup.com/downtowners20-40s/events/317104221/",
    facts: { cost: "low", costNote: "$5 cover for dancing.", attendanceNote: "The organizer lists a $5 cover for dancing." },
  },
  {
    date: "2026-10-27", url: "https://www.meetup.com/southbayimprovfun/events/317056442/",
    facts: {
      costNote: "Free to watch. Participation costs $12 in advance or $15 at the door; nobody is turned away for lack of funds.",
      attendanceNote: "Watching is free. To participate, use the organizer's ticket link: $12 before the event day or $15 at the door. Nobody is turned away for lack of funds. The restaurant kitchen will be closed.",
    },
  },
  {
    date: "2026-11-07", url: "https://www.meetup.com/bay-area-hiking-walking-wellness-club/events/316788593/",
    facts: {
      cost: "paid", costNote: "Organizer contribution requested; confirm the amount before joining.",
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "RSVP and organizer approval are required; do not walk in. The organizer requests a $5–$20 contribution at check-in and reserves the right to ask non-contributors to leave.",
    },
  },
  {
    date: "2026-10-28", url: "https://www.meetup.com/south-bay-50-social-hikers/events/317096095/",
    // DAR is the restaurant in the organizer's post-hike lunch plans.
    // The full body forbids joining without being on the going list. JOIN_OPEN
    // does not grant walk-in admission. Preserve a current full/closed state.
    // Evidence: docs/qa/2026-10-27-1107-fact-check.md (authenticated exact ID).
    facts: {
      title: "St. Joseph's Hill (from Vasona) with DAR",
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "RSVP on Meetup and be listed as going before joining the hike; the organizer does not allow walk-ins.",
    },
  },
  // The organizer explicitly calls the cinema and 3 PM start tentative and
  // requires RSVPs plus payment for a group ticket purchase. JOIN_OPEN does
  // not establish a confirmed screening or permission to walk in.
  // https://www.meetup.com/interrobang/events/316773298/
  // Evidence: docs/qa/2026-10-26-0307-fact-check.md (authenticated API record).
  {
    date: "2026-11-08",
    url: "https://www.meetup.com/interrobang/events/316773298/",
    facts: {
      cost: "paid", costNote: "Movie ticket purchase required; price not published.",
      registration: REGISTRATION_REQUIRED,
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The organizer says the time and cinema are tentative and may change. RSVP ahead, pay for your movie ticket, and confirm the final screening with the organizer.",
      blurb: "Interrobang is planning a Klara and the Sun movie outing; the screening time and cinema are tentative.",
    },
  },
  // JOIN_OPEN describes Meetup membership, but this occurrence's organizer
  // explicitly requires $45 per person before a spot is confirmed. Its body
  // gives only the Santa Teresa/Snell area, so do not invent a street address.
  // Verified through the existing authenticated Meetup integration.
  // https://www.meetup.com/silicon-valley-women-social-circle-45/events/316877918/
  // Evidence: docs/qa/2026-10-25-2207-fact-check.md.
  {
    date: "2026-10-25",
    url: "https://www.meetup.com/silicon-valley-women-social-circle-45/events/316877918/",
    facts: {
      cost: "paid", costNote: "$45 per person",
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Advance payment of $45 per person is required to confirm your spot. Contact the organizer for the exact location.",
    },
  },
  // The city's dated winter slots say noon–4 PM, while the same page's
  // program still says every Saturday 11 AM–3 PM. Keep the published slots
  // and disclose the conflict only while both claims remain. These are the
  // dates on the current page, not a projected recurrence or a clock repair.
  // https://www.cupertino.gov/Parks-Recreation/Events/McClellan-Events/Environmental-Education-Center-Open-House
  // Evidence: docs/qa/2026-10-25-1007-fact-check.md.
  ...["2026-11-07", "2026-11-14", "2026-11-21", "2026-11-28", "2026-12-05", "2026-12-12", "2026-12-19"].map((date) => ({
    date,
    matches: (event) => event.url === "https://www.cupertino.gov/Parks-Recreation/Events/McClellan-Events/Environmental-Education-Center-Open-House"
      && event.time === "12:00 PM" && event.endTime === "4:00 PM"
      && /\bevery Saturday from 11 a\.m\. to 3 p\.m\./i.test(event.description || ""),
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The city's dated calendar lists noon–4 PM, but its description says every Saturday 11 AM–3 PM. Confirm the open-house hours with Cupertino Parks and Recreation before going.",
    },
  })),
  // The restaurant identifies itself as La Fondue at the same Saratoga
  // address as the listing's venue. Repair only this title typo, preserving
  // its full attendance state and all organizer-supplied occurrence fields.
  // https://www.lafondue.com/about-us/
  // Evidence: docs/qa/2026-10-25-1007-fact-check.md.
  {
    date: "2026-11-13",
    matches: (event) => event.url === "https://www.meetup.com/i-wanna-do-it-but-not-alone/events/316965375/"
      && event.title === "Fine Dining & Conversation in La Foundue, Saratoga"
      && event.venue === "La Fondue",
    facts: { title: "Fine Dining & Conversation in La Fondue, Saratoga" },
  },
  // Both dated city pages require child registration, but their post-Oct 19
  // prices disagree. Preserve the conflict rather than choosing a new price.
  // https://www.cupertino.gov/Parks-Recreation/Events/Monster-Mash/Monster-Mash-Event
  // https://www.cupertino.gov/Parks-Recreation/Events/Monster-Mash
  // Evidence: docs/qa/2026-10-25-0207-fact-check.md.
  {
    date: "2026-10-24",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Monster-Mash/Monster-Mash-Event",
    aliasUrls: ["https://www.cupertino.gov/Parks-Recreation/Events/Monster-Mash"],
    facts: {
      // Numeric costNote values become JSON-LD offer floors. Keep the
      // conflicting figures in the visible attendance note instead.
      costNote: "Paid registration; Cupertino's event pages list different current rates. Confirm pricing with the city.",
      registration: REGISTRATION_REQUIRED,
      attendanceStatus: "needs-confirmation",
      attendanceNote: "After October 19, Cupertino's city calendar lists $22 residents / $26 nonresidents; its main event page lists $23 / $28. Confirm current pricing with the city. Children must register and attend with an adult; adults do not need to register separately.",
    },
  },
  // The two city pages list different prices. The booking system's public
  // fee panels give the amounts charged for adult and child registration.
  // https://anc.apm.activecommunities.com/cupertino/activity/search/detail/28754
  // https://anc.apm.activecommunities.com/cupertino/activity/search/detail/28755
  {
    date: "2026-12-12",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Signing-Santa/Signing-Santa-Event",
    aliasUrls: ["https://www.cupertino.gov/Parks-Recreation/Events/Signing-Santa"],
    copyReplacements: [[/\s*\b(?:Register\s+)?Registration opens in late July\./i, ""]],
    facts: {
      cost: "low",
      costNote: "Adults $5.23 resident / $7.32 nonresident. Children $10.45 resident / $13.59 nonresident.",
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Every attending child and adult must register in advance. Register adults and children separately.",
    },
  },
  // The city requires advance spectator registration. The two grade groups
  // book separately, so a full division does not mean the whole event is full.
  // https://www.cupertino.gov/Parks-Recreation/Events/Cupertino-Spelling-Bee
  // https://anc.apm.activecommunities.com/cupertino/activity/search/detail/29823
  // https://anc.apm.activecommunities.com/cupertino/activity/search/detail/29821
  // https://anc.apm.activecommunities.com/cupertino/activity/search/detail/29822
  {
    date: "2027-01-23",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Cupertino-Spelling-Bee/Cupertino-Spelling-Bee-Event",
    aliasUrls: ["https://www.cupertino.gov/Parks-Recreation/Events/Cupertino-Spelling-Bee"],
    facts: event => cupertinoWinterAdmission(event, "low",
      "Estimated spectator fees are $5.23 for residents and $6.53 for nonresidents. Competitors pay an estimated $20.90."),
    appendAttendanceNote: "Spectators must register in advance online or at Quinlan Community Center. No signup at the door. Competitors must live in Cupertino.",
    copyReplacements: [
      CUPERTINO_WINTER_SIGNUP,
      [/\bNational Scripps Spelling Bee\b/g, "Scripps National Spelling Bee"],
    ],
  },
  // Both registration pages require an adult and child together. Keep the
  // estimated fees in the visible note, since the adult rate alone cannot
  // buy admission and a numeric costNote would advertise it as the floor.
  // https://anc.apm.activecommunities.com/cupertino/activity/search/detail/30178
  // https://anc.apm.activecommunities.com/cupertino/activity/search/detail/30177
  {
    date: "2027-02-13",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Sweetheart-Social/Sweetheart-Social-Event",
    aliasUrls: ["https://www.cupertino.gov/Parks-Recreation/Events/Sweetheart-Social"],
    facts: event => cupertinoWinterAdmission(event, "paid",
      "Estimated fees for ages 13+ are $5.23 for residents and $7.32 for nonresidents. For ages 2–12, the estimates are $15.68 and $19.86, respectively."),
    appendAttendanceNote: "Adults and children must register separately and attend together. Children under 2 can join a registered child without signing up.",
    copyReplacements: [CUPERTINO_WINTER_SIGNUP],
  },
  // The city's race page publishes separate starts, fees, and audiences.
  // The age cap in the calendar description applies only to the kids' run.
  // https://www.cupertino.gov/Parks-Recreation/Events/Big-Bunny-5K
  {
    date: "2027-03-06",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Big-Bunny-5K/Big-Bunny-5K-Event",
    facts: {
      audienceAge: "all",
      cost: "paid",
      costNote: "Kids’ run $30–$35. 5K $47–$60 depending on registration date and residency.",
      attendanceNote: "The 5K starts at 8:30 AM on Torre Avenue in front of Cupertino City Hall and costs $47–$60. The kids' run starts at 9:30 AM on Library Field for ages 7 and under and costs $30–$35. Same-day registration is available from 7 to 8:15 AM at Cupertino Community Hall if spots remain.",
    },
  },
  // The city's 2027 composting dates share a page. The location varies;
  // April and September change notices on that page refer to 2026 sessions.
  // https://www.cupertino.gov/Events-directory/Free-Home-Composting-Education-Workshop
  ...[
    {
      // The city's June 26 listing welcomes walk-ins when space allows.
      // https://www.cupertino.gov/Your-City/Divisions/Environment-Sustainability
      date: "2027-06-26",
      signupFacts: event => {
        const earlierSignupNote = /\s*Register in advance through the city['’]s event page or call 408-918-4640\. Confirm the location when you register\./;
        const attendanceNote = event.attendanceNote || "";
        const hadEarlierRequirement = event.registration === REGISTRATION_REQUIRED
          && !event.registrationClosesBy && earlierSignupNote.test(attendanceNote);
        if (event.attendanceStatus
            || (event.registration && event.registration !== REGISTRATION_NONE && !hadEarlierRequirement)) {
          return {};
        }
        const note = "Register through the city's event page or call 408-918-4640 to reserve a spot. Walk-ins are welcome if space remains. Confirm the location before you go.";
        const otherNotes = attendanceNote.replace(earlierSignupNote, "").trim();
        return {
          registration: REGISTRATION_NONE,
          attendanceNote: otherNotes.includes(note) ? otherNotes : [otherNotes, note].filter(Boolean).join(" "),
        };
      },
    },
    {
      dateFrom: "2027-06-27",
      dateThrough: "2027-09-25",
      signupFacts: event => !event.registration && !event.attendanceStatus ? { registration: REGISTRATION_REQUIRED } : {},
      appendAttendanceNote: "Register in advance through the city's event page or call 408-918-4640. Confirm the location when you register.",
    },
  ].map(({ signupFacts, ...rule }) => ({
    ...rule,
    matches: event => event.source === "City of Cupertino" && event.city === "cupertino"
      && event.title === "Free Home Composting Education Workshop"
      && event.url === "https://www.cupertino.gov/Events-directory/Free-Home-Composting-Education-Workshop",
    facts: event => ({
      ...(/^Location varies per date\./i.test(event.address || "") ? { address: "" } : {}),
      ...signupFacts(event),
    }),
    copyReplacements: [
      [/\bUc Cooperative Extension\b/g, "UC Cooperative Extension"],
      [/\s*Please note: Composting Basics Workshop scheduled for April 11 is canceled due to rain\. Time and location change for the September 26 date\./i, ""],
    ],
  })),
  // The city confirms the festival and location, but leaves the program to
  // the organizer. Stop using this fallback once the city adds details.
  {
    date: "2027-06-12",
    matches: event => event.source === "City of Cupertino" && event.venue === "Memorial Park"
      && event.url === "https://www.cupertino.gov/Parks-Recreation/Events/Festivals/Dilli-Haat-Festival"
      && (event.description === "The Dilli Haat Festival is a City-sponsored event managed by an external organization. For details, visit the event organizer's webpage."
        || event.description === "The city sponsors the Dilli Haat Festival, and an outside organization runs it. Visit the organizer's website for details."),
    facts: { blurb: "The city sponsors the Dilli Haat Festival, and an outside organization runs it. Visit the organizer's website for details." },
  },
  // The dated calendar tags this as Sports and welcomes families. The
  // program page gives February 2027 as the opening of player registration.
  // https://www.cupertino.gov/Parks-Recreation/Events/FootGolf-Tournament
  {
    date: "2027-05-01",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/FootGolf-Tournament/FootGolf-Tournament-Event",
    facts: { category: "sports", kidFriendly: true, registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Registration to play opens in February 2027.",
  },
  // The city provides the venue, prices and registration terms on the
  // program page. Its separate calendar detail omits those fields.
  // https://www.cupertino.gov/Parks-Recreation/Events/Hop-n-Hunt
  {
    date: "2027-03-27",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Hop-n-Hunt/Hop-n-Hunt",
    facts: {
      venue: "Quinlan Community Center",
      address: "10185 North Stelling Road, Cupertino, CA 95014",
      cost: "paid",
      costNote: "$10 for ages 13+. $20 for ages 2–12.",
      registration: REGISTRATION_REQUIRED,
    },
    appendAttendanceNote: "Registration starts February 9. Register everyone age 2 or older. Admission for ages 2–12 is $20. For ages 13 and up, it's $10. Register children under 2 if they join the activities or need their own plate of food.",
  },
  // The program page lists a 6 PM opening and ages 13–18. The calendar
  // lists 6:30 PM. Disclose the conflict while the calendar shows that start.
  // https://www.cupertino.gov/Parks-Recreation/Events/Hack-Cupertino
  {
    date: "2027-04-10",
    url: "https://www.cupertino.gov/Parks-Recreation/Events/Hack-Cupertino/Hack-Cupertino",
    facts: (event) => ({
      audienceAge: "kids",
      description: "Cupertino's overnight hackathon is for ages 13–18. Participants who are 18 must be in high school. Work on the challenge alone or in a team of up to four.",
      blurb: "Take on a software development challenge at Quinlan Community Center.",
      ...(event.time === "6:30 PM" ? {
        attendanceStatus: "needs-confirmation",
        attendanceNote: "The program page lists 5:30 PM check-in and a 6 PM opening. The calendar lists a 6:30 PM start. Both give a 10:30 AM Sunday finish. Confirm the start time with Cupertino Parks and Recreation.",
      } : {}),
    }),
  },
  // The organizer's poster confirms the title, History Park, October 24 and
  // 2–6:30 PM, but supplies no program description. Its linked ticket page is
  // excluded by robots.txt. Keep copy within those verified facts rather
  // than restoring cached trick-or-treat, character, or interactive-scare claims.
  // https://historysanjose.org/event/childrens-halloween-haunt/
  // Evidence: docs/qa/2026-10-24-2207-fact-check.md.
  {
    date: "2026-10-24",
    url: "https://historysanjose.org/event/childrens-halloween-haunt/",
    aliasUrls: ["https://fareharbor.com/embeds/book/historysanjose/items/314582/?full-items=yes&flow=583745"],
    facts: { blurb: "Visit History Park for Children's Halloween Haunt." },
  },
  // NUMU's dated page explicitly says "Free with registration". Newsletter
  // intake omits both admission and signup; do not carry that omission into
  // the published occurrence or extend these terms to another edition.
  // https://www.numulosgatos.org/events/reawakening
  // Evidence: docs/qa/2026-10-24-2207-fact-check.md.
  {
    date: "2026-11-07",
    url: "https://www.numulosgatos.org/events/reawakening",
    facts: {
      cost: "free", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Free with registration through NUMU's event page.",
    },
  },
  // The dated library record gives 3–4 PM but describes a 1.5-hour festival.
  // Preserve the header and disclose the conflict only while both remain;
  // revised clocks or a corrected duration must not acquire this warning.
  // https://sjpl.bibliocommons.com/events/69c19013e2a2952aed0a154b
  // Evidence: docs/qa/2026-10-24-1807-fact-check.md (exact gateway record).
  {
    date: "2026-10-25",
    matches: (event) => event.url === "https://sjpl.bibliocommons.com/events/69c19013e2a2952aed0a154b"
      && event.time === "3:00 PM" && event.endTime === "4:00 PM"
      && /\bthe festival will be open for 1\.5 hours\b/i.test(event.description || ""),
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The library lists 3–4 PM, but its description says the festival lasts 1.5 hours. Confirm the end time with Alviso Library before going.",
    },
  },
  // The dated Stanford pages publish Free Event. Only the panel explicitly
  // asks attendees to register; the lecture's Register link alone does not
  // establish a requirement. Preserve that distinction.
  // Evidence: docs/qa/2026-10-24-1707-fact-check.md (retained first-party pages).
  {
    date: "2026-10-26",
    url: "https://events.stanford.edu/event/being-muslim-on-campus",
    facts: {
      cost: "free", registration: REGISTRATION_REQUIRED,
      attendanceNote: "Free admission; register through Stanford's event page before attending.",
    },
  },
  {
    date: "2026-10-26",
    url: "https://events.stanford.edu/event/the-golden-age-or-the-dark-time-of-the-plots",
    facts: { cost: "free" },
  },
  // The first workshop makes skulls; decorating requires returning November 1.
  // Keep the phases separate even when a cached blurb summarizes the series.
  // Only apply while the source still publishes this two-session schedule.
  // https://sjpl.bibliocommons.com/events/6ad39fc229c3d60033309963
  // Evidence: docs/qa/2026-10-24-1407-fact-check.md.
  {
    date: "2026-10-25",
    matches: (event) => event.url === "https://sjpl.bibliocommons.com/events/6ad39fc229c3d60033309963"
      && /Participants will not be able to finish their skulls in one session/i.test(event.description || "")
      && /Session 1:\s*Sunday,\s*October 25\b/i.test(event.description || "")
      && /Session 2:\s*Sunday,\s*November 1\b/i.test(event.description || ""),
    facts: {
      blurb: "Begin making a sugar skull for Día de los Muertos; return November 1 to decorate it.",
    },
  },
  // SJSU labels this Musical Performance, explicitly says free and open to
  // all, and publishes 3–5 PM PST. RSS loses the end and admission details.
  // https://events.sjsu.edu/event/mariachi-band-performance-dia-de-los-angelitos
  // Evidence: docs/qa/2026-10-24-1407-fact-check.md.
  {
    date: "2026-11-01",
    url: "https://events.sjsu.edu/event/mariachi-band-performance-dia-de-los-angelitos",
    facts: {
      category: "music", endTime: "5:00 PM", cost: "free",
      // The complete occurrence requests an RSVP after the retained RSS
      // paragraph. "RSVP here" establishes an invitation, not a mandatory
      // registration gate. Evidence: docs/qa/2026-10-26-2307-fact-check.md.
      attendanceNote: "Free and open to all. The organizer requests an RSVP using the form linked on its event page.",
    },
  },
  // SJSU's occurrence page identifies Musical Performance and publishes
  // 6:30–7:30 PM. Its RSS importer loses the end and chooses general arts.
  // https://events.sjsu.edu/event/candlelight-a-haunted-evening-of-halloween-classics
  // Evidence: docs/qa/2026-10-24-1107-fact-check.md.
  {
    date: "2026-10-30",
    url: "https://events.sjsu.edu/event/candlelight-a-haunted-evening-of-halloween-classics",
    facts: { category: "music", endTime: "7:30 PM" },
  },
  // The Halloween occurrence's body starts cooking at 5 PM and distribution
  // at 6:30–8 PM, conflicting with its header. The header end changed from
  // 7 PM to 6:30 PM; avoid freezing a second copy of those mutable clocks in
  // the warning. Preserve the current source fields and disclose the conflict.
  // https://www.meetup.com/san-jose-diet-meetup-group/events/316878539/
  // Evidence: docs/qa/2026-10-28-0807-fact-check.md (authenticated API record).
  {
    date: "2026-10-31",
    url: "https://www.meetup.com/san-jose-diet-meetup-group/events/316878539/",
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The organizer's description says cooking begins at 5 PM and meal distribution runs 6:30–8 PM, which conflicts with the event header. Confirm the volunteer schedule with Mantra Room before going.",
      blurb: "Help prepare and share vegan meals at Mantra Room; confirm the volunteer schedule with the organizer before going.",
    },
  },
  // Intake already warns about the two parks. Regenerated or cached copy
  // must not turn the disputed venue field into an unqualified location.
  // Guard on the intake warning so revised, consistent source terms survive.
  // https://www.meetup.com/connected-through-music/events/317105031/
  // Evidence: docs/qa/2026-10-24-1107-fact-check.md (authenticated API record).
  {
    date: "2026-11-14",
    matches: (event) => event.url === "https://www.meetup.com/connected-through-music/events/317105031/"
      && event.attendanceStatus === "needs-confirmation"
      && /John D\. Morgan Park/i.test(event.attendanceNote || "")
      && /Baylands Park/i.test(event.attendanceNote || ""),
    facts: {
      blurb: "Join the community drum circle; confirm the meeting location with the organizer before going.",
    },
  },
  // The organizer's body names Voyager, whose own location page confirms
  // 2221 The Alameda. The Meetup venue field retains the café's old name.
  // https://voyagercraftcoffee.com/locations
  // Evidence: docs/qa/2026-10-24-1007-fact-check.md.
  {
    date: "2026-10-31",
    matches: (event) => event.url === "https://www.meetup.com/santa-clara-running-group/events/316904074/"
      && /^(?:Mission City Coffee Roasting Co|Voyager Craft Coffee)$/i.test(event.venue || "")
      && /^2221 The Alameda, Santa Clara(?:, CA(?: 95050)?)?$/i.test(event.address || ""),
    facts: {
      venue: "Voyager Craft Coffee",
      blurb: "Run or walk with the Santa Clara-San Jose Running Group, meeting at Voyager Craft Coffee on The Alameda.",
    },
  },
  // The independently published chamber occurrence confirms free admission
  // and Big Basin Way. Newsletter extraction omitted its link and price.
  // https://members.saratogachamber.org/events/details/witchy-walk-a-bout-10852
  // Evidence: docs/qa/2026-10-24-0507-fact-check.md.
  {
    date: "2026-10-31",
    matches: (event) => event.city === "saratoga"
      && /^Witchy Walk-A-Bout$/i.test(event.title || "")
      && /^(?:Historic Saratoga Village|Saratoga Historic Village)$/i.test(event.venue || ""),
    facts: {
      url: "https://members.saratogachamber.org/events/details/witchy-walk-a-bout-10852",
      address: "Big Basin Way, Saratoga, CA", cost: "free",
    },
  },
  // Newsletters and the city calendar name the same occurrence differently.
  // Canonicalize every known source before dedup, including the sparse city
  // survivor; "maker fair" alone does not establish handmade-goods shopping.
  // The organizer's dated Event JSON-LD confirms the STEM program and clocks.
  // https://saratogasmash.web.app/
  // Evidence: docs/qa/2026-10-24-0007-fact-check.md and 2026-10-24-0407-fact-check.md.
  {
    date: "2026-11-01",
    matches: (event) => (
      /^https?:\/\/saratogasmash\.web\.app\/?(?:\?.*)?$/i.test(event.url || "")
      && /^(?:smash maker fair(?: 2026)?|5th annual smash post-halloween stem festival)$/i.test(event.title || "")
    ) || (
      /^https:\/\/(?:www\.)?saratoga\.ca\.us\/calendar\.aspx\?EID=2690$/i.test(event.url || "")
      && /^smash maker fair(?: 2026)?$/i.test(event.title || "")
    ),
    facts: {
      title: "SMASH Maker Fair", url: "https://saratogasmash.web.app/",
      time: "2:00 PM", endTime: "5:00 PM",
      venue: "Saratoga High School courtyard",
      address: "20300 Herriman Avenue, Saratoga, CA 95070",
      category: "community", cost: "free", kidFriendly: true, audienceAge: "all",
      registration: REGISTRATION_NONE,
      description: "Free community STEM festival hosted by MSET Cuttlefish, with pumpkin smashing and composting, robot demonstrations, maker exhibits, science activities and school club booths. All ages welcome; no registration required.",
      blurb: "Watch pumpkins get smashed and composted, and explore robot demonstrations, science activities and maker booths at Saratoga High School.",
    },
  },
  // Lansbury describes a past ranking within a category. The bookstore's
  // unqualified ranking has no chart or date. https://www.janetlansbury.com/about/
  {
    date: "2027-02-07",
    url: "https://www.keplers.org/upcoming-events-internal/lansbury",
    copyReplacements: [[/the #1 podcast (?=["“]?Unruffled\b)/i, "the podcast "]],
  },
  // The same party URL moved from December 6 to December 13. Keep this dated
  // correction separate from the old occurrence, and preserve its approved
  // Palo Alto coverage bucket while displaying the real Menlo Park locality.
  // https://www.keplers.org/upcoming-events-internal/holiday-party-2026
  // The organizer's linked ticket listing confirms free admission on December 13.
  // https://www.eventbrite.com/e/keplers-annual-holiday-party-tickets-2003089916863
  // https://my.montalvoarts.org/3107/3150
  // Evidence: docs/qa/2026-10-24-0407-fact-check.md.
  {
    date: "2026-12-13", url: "https://www.keplers.org/upcoming-events-internal/holiday-party-2026",
    facts: {
      venue: "Kepler's Books", locality: "Menlo Park", cost: "free",
      description: "Kepler's annual holiday party at the bookstore includes festive drinks, sweets, and gift wrapping. Active members receive an additional 10% off purchases that day. The discount excludes shipping and memberships.",
      blurb: "Visit Kepler's Books for its annual holiday party, with festive drinks, sweets and gift wrapping.",
    },
  },
  {
    date: "2026-11-06", url: "https://my.montalvoarts.org/3107/3150",
    facts: {
      category: "music",
      blurb: "Hear Irish traditional and Celtic folk music from Solas at Montalvo Arts Center.",
    },
  },
  // "Reading to Children" is not evidence that children read to the volunteer.
  // Keep the source's small-group format without inventing a participant role.
  // https://sjpl.bibliocommons.com/events/6a5e86410e562e28009b31f5
  // Evidence: docs/qa/2026-10-24-0407-fact-check.md.
  {
    date: "2026-10-28", url: "https://sjpl.bibliocommons.com/events/6a5e86410e562e28009b31f5",
    facts: {
      blurb: "Join a volunteer for a small-group reading session in Berryessa Library's Children's Area.",
    },
  },
  // The film's subject is journalist Amy Goodman; Tia Lessin co-directed it.
  // Stanford's two Jasper Ridge pages require registration and give a campus
  // shuttle meeting point, with no children under 14. Same audit evidence below.
  {
    date: "2026-10-23",
    url: "https://events.stanford.edu/event/steal-this-story-please-documentary-screening-wamy-goodman-tia-lessin-3663",
    facts: {
      blurb: "Watch Steal This Story, Please! and join a Q&A with journalist Amy Goodman and filmmaker Tia Lessin.",
    },
  },
  ...[
    "https://events.stanford.edu/event/copy-of-cbd-2026-afternoon-jasper-ridge-biological-preserve-ootchamin-ooyakma-contemplative-hikes-in-nature",
    "https://events.stanford.edu/event/copy-of-cbd-2026-jasper-ridge-biological-preserve-ootchamin-ooyakma-contemplative-hikes-in-nature",
  ].map((url) => ({
    date: "2026-10-24", url,
    facts: {
      venue: "Searsville Parking Lot", cost: "free", registration: REGISTRATION_REQUIRED,
      kidFriendly: false,
      attendanceNote: "Register for your hike's time slot. Meet at the Searsville Parking Lot near the Central Energy Facility at 140 Searsville Road for the shuttle to Jasper Ridge. Ages 14 and older; pets, including service/support animals, are not allowed on the trails.",
      blurb: "Meet at Stanford's Searsville Parking Lot for a shuttle to a contemplative hike at Jasper Ridge. Registration required; ages 14+.",
    },
  })),
  // The ticket pages confirm Cagan Stadium, paid admission, and Pacific
  // starts. Notre Dame's 21:00Z is 1 PM after the Nov 1 DST change, not 9 PM.
  // Evidence: docs/qa/2026-10-23-1307-fact-check.md.
  ...[
    ["2026-11-01", "womens-soccer-vs-notre-dame-aqbvne", "1:00 PM", "Notre Dame"],
    ["2026-10-29", "womens-soccer-vs-nc-state-fgrxdx", "7:00 PM", "NC State"],
  ].map(([date, slug, time, opponent]) => ({
    date, url: `https://tickets.gostanford.com/events/${slug}`,
    facts: {
      time, venue: "Cagan Stadium", address: "641 Nelson Road, Stanford, CA 94305",
      cost: "paid", photoRef: null,
      blurb: `Watch Stanford women's soccer host ${opponent} at Cagan Stadium.`,
    },
  })),
  // The authenticated organizer record names LinkedIn HQ, not the organizing
  // group's name, as the destination. Samza occurs only in the group credit.
  // Its structured date says Tuesday while its body says Thursday; preserve
  // that conflict instead of guessing another date. Apply only to the sparse
  // listing and these clocks so a revised source body or schedule can prevail.
  // https://www.meetup.com/stream-processing-meetup-linkedin/events/317066673/
  // Evidence: docs/qa/2026-10-23-0007-fact-check.md.
  {
    date: "2026-12-08",
    matches: (event) => event.url === "https://www.meetup.com/stream-processing-meetup-linkedin/events/317066673/"
      && event.time === "5:00 PM" && event.endTime === "8:00 PM"
      && ["Meetup event by Stream Processing with Apache Kafka, Samza, and Flink.", LINKEDIN_STREAM_DESCRIPTION]
        .includes(event.description),
    facts: {
      venue: "LinkedIn HQ",
      description: LINKEDIN_STREAM_DESCRIPTION,
      blurb: "Learn about Apache Kafka, Apache Flink, and Change Data Capture at a meetup hosted by LinkedIn.",
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The listing's date fields say Tuesday, December 8, but its description says Thursday. Confirm the date with the organizer.",
    },
  },
  // The October 25 organizer page still contradicts itself. Preserve its
  // overall window and disclose the conflict rather than copying October 18's
  // inferred meridiem repair onto a different occurrence. A newer corrected
  // source body or changed header clocks must keep its own reviewed content.
  // Evidence: docs/qa/2026-10-22-hillview-halloween-timing.md.
  {
    date: "2026-10-25",
    matches: (event) => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6aa860334ea230006f3407bf\/?$/.test(event.url || "")
      && event.time === "12:30 PM" && event.endTime === "1:30 PM"
      && /\bStorytime:?\s+12:30\s*[-–—]\s*1:00\s+am\b/i.test(event.description || ""),
    facts: { attendanceStatus: "needs-confirmation", attendanceNote: HILLVIEW_HALLOWEEN_TIMING },
    copyReplacements: [[/\bStorytime:?\s+12:30\s*[-–—]\s*1:00\s+am\b(?:[;.\s]+Stay\s*&\s*Play:?\s+1:00\s*[-–—]\s*1:30\s+pm\b)?\.?/gi, HILLVIEW_HALLOWEEN_TIMING]],
  },
  // Stanford's October 22 tour page explicitly says full capacity; a free
  // tour still requires a reservation. The psychology talk requires an RSVP
  // to receive its location. Evidence: docs/qa/2026-10-21-2107-fact-check.md.
  {
    date: "2026-10-22",
    url: "https://events.stanford.edu/event/copy-of-tour-denning-house-home-to-knight-hennessy-scholars-8021",
    facts: {
      cost: "free", registration: REGISTRATION_FULL,
      attendanceNote: "This tour is at full capacity. Registration is required; check the organizer for other tour dates.",
      blurb: "The October 22 Denning House tour is full; check Knight-Hennessy Scholars for upcoming tours.",
    },
  },
  {
    date: "2026-10-22",
    url: "https://events.stanford.edu/event/bani-adam-universal-human-psychology-and-our-omnicultural-future",
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Free and open to the public. RSVP to receive the location.",
    },
  },
  // "Adults, children, and infants" describes the CPR techniques, not the
  // audience. The dated organizer page limits participants to 13+, and its
  // ticket widget confirms Sold out / Join Waitlist on October 21.
  // Evidence: docs/qa/2026-10-21-1907-fact-check.md.
  {
    id: "inbound-9542c24070ff7e38", date: "2026-10-22",
    url: "https://Oct2026handsonlycprmontesereno.eventbrite.com",
    aliasUrls: [
      "https://oct2026handsonlycprmontesereno.eventbrite.com",
      "https://www.eventbrite.com/e/hands-only-cpr-and-aed-class-15-monte-sereno-15-hrs-2026-tickets-1998436176400",
    ],
    facts: {
      address: "18041 Saratoga-Los Gatos Road, Monte Sereno, CA 95030",
      category: "education", kidFriendly: false,
      cost: "low", costNote: "From $17.85",
      registration: REGISTRATION_FULL,
      description: "A 90-minute informational workshop for participants age 13 and older, taught by Santa Clara County Fire Department staff. Learn hands-only CPR, AED use, and choking-relief techniques for adults, children, and infants. The class fee is $15 ($17.85 with Eventbrite fees), including a pocket mask and travel first aid kit. This class does not provide certification.",
      blurb: "For ages 13+: learn hands-only CPR, AED use, and choking relief with county fire staff at Monte Sereno City Hall.",
      attendanceNote: "Sold out; the organizer offers a waitlist. Participants under 18 need a signed parent or guardian waiver. Open to people who live or work in County Fire's service area.",
    },
  },
  // First-party October 21 refresh review. Keep these occurrence-specific
  // repairs ahead of sparse feeds, retained snapshots and cached blurbs.
  // Evidence: docs/qa/2026-10-21-1607-fact-check.md.
  ...[
    ["2026-10-31", "2:00 PM", "10:00 PM"],
    ["2026-11-01", "10:00 AM", "6:00 PM"],
  ].map(([date, time, endTime]) => ({
    date, url: "https://www.aztecadancers.com/dia-de-muertos",
    facts: { time, endTime, cost: "free", kidFriendly: true, address: "635 Phelan Ave, San Jose, CA 95112" },
  })),
  {
    date: "2026-10-25",
    url: "https://events.scu.edu/live/events/511268-encore-markey-center-on-the-road-with-fr-bill",
    aliasUrls: [
      "https://events.scu.edu/markey-center/event/511268-encore-markey-center-on-the-road-with-fr-bill",
      "https://events.scu.edu/event/511268-encore-markey-center-on-the-road-with-fr-bill",
    ],
    facts: {
      city: "santa-cruz", venue: "Villa Maria Del Mar",
      address: "21918 E Cliff Dr, Santa Cruz, CA 95062", endTime: "4:30 PM",
    },
  },
  // These Game Club descriptions invite drop-ins. Their booking panels
  // require registration and can advance to full or closed.
  ...[
    ["2026-12-01", "6abef32c377296003a4913be"],
    ["2027-01-05", "6abef32c377296003a4913bf"],
  ].map(([date, id]) => ({
    date,
    matches: event => ["events", "v2/events"].some(path => event.url?.replace(/\/$/, "") === `https://sjpl.bibliocommons.com/${path}/${id}`)
      && [REGISTRATION_REQUIRED, REGISTRATION_FULL, REGISTRATION_CLOSED].includes(event.registration)
      && (/\bNo registration is required\b/i.test(event.description || "") || CALABAZAS_GAME_CLUB_DROP_IN.test(event.description || "")),
    facts: { category: "community", ...SIGNUP_CONFLICT },
    copyReplacements: [
      [/\s*\bNo registration is required\s*[—–-]\s*just drop in and play[.!]?/gi, ""],
      [CALABAZAS_GAME_CLUB_DROP_IN, "$1"],
    ],
    appendAttendanceNote: "The signup panel and description disagree about registration. Confirm with Calabazas Library before attending.",
  })),
  // The signup panels require registration, but the concert and chair yoga
  // descriptions offer reminders only. Handle raw and already edited copies
  // as well as sparse retained rows. Keep any later full or closed status.
  ...[
    ["2026-12-19", "6ad7a697295d793e2d1803ec", CONCERT_REMINDER],
    ["2027-01-02", "6ab8557e607483003829d148", CHAIR_YOGA_REMINDER],
    ["2027-03-06", "6ab8557e607483003829d149", CHAIR_YOGA_REMINDER],
  ].map(([date, id, reminder]) => ({
    date,
    matches: event => event.url?.replace("/v2/events/", "/events/").replace(/\/$/, "") === "https://paloalto.bibliocommons.com/events/" + id
      && (!event.description || reminder.test(event.description) || concertDurationConflict(event)),
    facts: event => {
      const facts = { attendanceStatus: "needs-confirmation" };
      const notes = [(event.attendanceNote || "").replace(RINCONADA_OLD_REMINDER_NOTE, "").trim()];
      if (!event.description || reminder.test(event.description)) {
        if ([REGISTRATION_NONE, REGISTRATION_REQUIRED].includes(event.registration)) {
          facts.registration = null;
          facts.registrationClosesBy = null;
        }
        if (!notes[0].includes(RINCONADA_SIGNUP_NOTE)) notes.push(RINCONADA_SIGNUP_NOTE);
      }
      if (concertDurationConflict(event)) {
        facts.blurb = "Hear Nathan's Fearless Five perform in Rinconada Library's Embarcadero Room.";
        if (!notes[0].includes(CONCERT_DURATION_NOTE)) notes.push(CONCERT_DURATION_NOTE);
      }
      facts.attendanceNote = notes.filter(Boolean).join(" ");
      return facts;
    },
    copyReplacements: [[reminder, ""]],
  })),
  // The two dated line dancing pages say signup is required in the panel
  // and optional in the class description. The feed can omit registration
  // when it sees reminder language. Keep later full and closed states.
  ...[
    ["2027-02-04", "6ac93f2febad220045444264"],
    ["2027-03-04", "6ac93f2febad220045444265"],
  ].map(([date, id]) => ({
    date,
    matches: event => event.url?.replace("/v2/events/", "/events/") === "https://paloalto.bibliocommons.com/events/" + id
      && [undefined, null, REGISTRATION_NONE, REGISTRATION_REQUIRED].includes(event.registration)
      && LINE_DANCING_OPTIONAL_SIGNUP.test(event.description || ""),
    facts: { registration: null, registrationClosesBy: null, attendanceStatus: "needs-confirmation" },
    copyReplacements: [[LINE_DANCING_OPTIONAL_SIGNUP, ""]],
    appendAttendanceNote: `The signup panel says registration is required. The class ${PALO_ALTO_REMINDER_COPY} with the practice playlist. Confirm with Mitchell Park Library before attending.`,
  })),
  {
    date: "2026-12-06", url: "https://www.keplers.org/upcoming-events-internal/holiday-party-2026",
    // The party page publishes no admission price. A generic Eventbrite
    // button cannot establish paid admission; keep the unknown price null.
    facts: { venue: "Kepler's Books", cost: null },
  },
  {
    date: "2026-12-31", url: "https://paloalto.bibliocommons.com/events/6a750a3788e9bf28003613ac",
    aliasUrls: ["https://paloalto.bibliocommons.com/v2/events/6a750a3788e9bf28003613ac"],
    // The dated signup panel says registration is required, while the
    // description says the form is optional and only sends a reminder.
    facts: event => {
      const facts = { category: "family" };
      if (!NOON_YEARS_EVE_OPTIONAL_SIGNUP.test(event.description || "")) return facts;
      const note = `The signup panel says registration is required. The ${PALO_ALTO_REMINDER_COPY}. Confirm with Palo Alto City Library before attending.`;
      facts.attendanceNote = event.attendanceNote?.includes(note)
        ? event.attendanceNote : [event.attendanceNote, note].filter(Boolean).join(" ");
      if ([undefined, null, REGISTRATION_NONE, REGISTRATION_REQUIRED].includes(event.registration)) {
        Object.assign(facts, { registration: null, registrationClosesBy: null, attendanceStatus: "needs-confirmation" });
      }
      return facts;
    },
    copyReplacements: [[NOON_YEARS_EVE_OPTIONAL_SIGNUP, ""]],
  },
  // The Saratoga event description says signup only sends a reminder.
  // Its registration panel separately says signup is required.
  {
    date: "2027-01-25",
    url: "https://sccl.bibliocommons.com/events/6b247f133c44772f5f56fec3",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6b247f133c44772f5f56fec3"],
    facts: event => {
      const reminder = /\s*Registration is not required to attend, but if you would like a reminder to be sent to you a day or two before the event, please register\./i;
      if (event.registration !== REGISTRATION_REQUIRED || !reminder.test(event.description || "")) return {};
      const note = "The event description says signup is only for reminders. The signup panel lists registration as required. Check with Saratoga Library before attending.";
      return {
        description: event.description.replace(reminder, ""),
        registration: null,
        registrationClosesBy: null,
        attendanceStatus: "needs-confirmation",
        attendanceNote: event.attendanceNote?.includes(note)
          ? event.attendanceNote : [event.attendanceNote, note].filter(Boolean).join(" "),
      };
    },
    copyReplacements: [[/^California['’]s biodiversity is unparalleled,? and its botanical treasures are worth exploring (?:the year round|year-round)\.\s*/i, ""]],
  },
  {
    date: "2026-12-31",
    url: "https://www.eventbrite.com/e/nye-2027-black-and-white-ball-with-esentrik-rcade-and-wreck-a-noize-tickets-2005752245961",
    aliasUrls: ["https://www.eventbrite.com/e/nye-2027-black-and-white-ball-with-esentrik-rcade-and-wreck-a-noize-tickets-2005752245961?aff=odeimcmailchimp"],
    facts: {
      address: "72 N Almaden Ave, San Jose, CA 95110",
      cost: "paid",
      kidFriendly: false,
      audienceAge: "adult",
      sourceAudiences: ["Adults, ages 21+"],
    },
    // The party continues past midnight on January 1.
    appendAttendanceNote: "Ages 21+. Black-and-white cocktail attire required. Ends at 1:30 AM on January 1.",
  },
  // The county's newsletter confirms the ceremony date, time and venue.
  {
    date: "2027-01-11",
    matches: event => !event.url && event.source === "City Newsletter"
      && event.city === "san-jose"
      && event.title === "D3 Presidential Award Ceremony"
      && event.venue === "Isaac Newton Senter Auditorium",
    facts: { url: "https://civiccause.com/official-newsletters/90127414-5f5e-4a59-a925-69197b7a5a8c" },
  },
  // The county newsletter supplies the signup form through a tracking link.
  {
    date: "2027-01-16",
    matches: event => !event.url && event.source === "City Newsletter"
      && event.city === "sunnyvale"
      && event.title === "Climate Roundtable: Against the Current, Ahead of the Curve"
      && event.venue === "Silicon Valley Clean Energy Headquarters",
    facts: { url: "https://docs.google.com/forms/d/e/1FAIpQLSdfSk0QvuTTmUqLj5vjYgtNPGEN_HQ8vHroTbKdd9cuYPh7lw/viewform" },
  },
  // Stanford's dated location note directs attendees to Huffington Barn at
  // 555 Fremont Road and explicitly rejects the farm's generic map address.
  // https://events.stanford.edu/event/rescheduled-to-1021-a-thyme-to-gather-at-the-farm-a-herbalism-workshop
  // Evidence: docs/qa/2026-10-21-1307-fact-check.md.
  {
    date: "2026-10-21",
    url: "https://events.stanford.edu/event/rescheduled-to-1021-a-thyme-to-gather-at-the-farm-a-herbalism-workshop",
    facts: {
      venue: "Huffington Barn at O'Donohue Educational Farm",
      address: "555 Fremont Rd, Stanford, CA 94305",
      attendanceNote: "Use Huffington Barn at 555 Fremont Road. The organizer says not to use the farm's 175 Electioneer Road address.",
    },
  },
  // These dated library bodies describe recommended signup or reminder-only
  // forms, not admission requirements. Protect older retained snapshots too.
  // Evidence: docs/qa/2026-10-21-1307-fact-check.md (first-party page bodies).
  ...[
    ["2026-10-24", "sjpl", "6ab19c4ba5dbde002aa64a61", "Registration is recommended."],
    ["2026-11-15", "paloalto", "697a5067834cbb3dea29ea08", "Registration is not required. Optional signup provides a reminder email the day before."],
  ].map(([date, library, sourceId, attendanceNote]) => ({
    date, url: `https://${library}.bibliocommons.com/events/${sourceId}`,
    aliasUrls: [`https://${library}.bibliocommons.com/v2/events/${sourceId}`],
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null, attendanceNote },
  })),
  // The Pear's current season page starts this run February 19. Its ticket
  // dates agree; the old introductory copy still says February 20.
  // https://www.thepear.org/season25
  // Evidence: docs/qa/2026-10-21-1307-fact-check.md.
  {
    dateFrom: "2027-02-19", dateThrough: "2027-03-07",
    url: "https://thepear.vbotickets.com/events?eid=193671",
    copyReplacements: [[/\bFeb 20\s*[-–—]\s*March 7\b/gi, "Feb 19 – March 7"]],
  },
  // The city's dated listing requires the signup form; the newsletter
  // intake omitted the registration field despite preserving the requirement
  // in its description. Sparse intake must not advertise this as a walk-up.
  // https://www.santaclaraca.gov/Home/Components/Calendar/Event/114375/41?curm=11&cury=2026&date=20191208031809
  // Evidence: docs/qa/2026-10-21-1207-fact-check.md.
  {
    date: "2026-11-04", url: "https://www.santaclaraca.gov/Home/Components/Calendar/Event/114375/",
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Registration is required; space is limited. Use the form on the library's event page.",
    },
  },
  // The city's occurrence pages and Pacific-TZID iCal feed agree on starts.
  // The old fixed PDT parser shifted winter events one hour early. The
  // carol-sing page publishes no end; omit the feed's 23:59 placeholder.
  // Evidence: docs/qa/2026-10-21-1207-fact-check.md.
  ...[
    ["2026-11-01", "2690", "2:00 PM", "5:00 PM"],
    ["2026-11-27", "2686", "3:00 PM", "5:00 PM"],
    ["2026-12-05", "2681", "6:30 PM", null],
    ["2026-11-27", "2687", "6:00 PM", "9:00 PM"],
    ["2026-11-27", "2698", "5:30 PM", "6:30 PM"],
    ["2026-11-14", "2696", "9:00 AM", "12:00 PM"],
    ["2026-12-12", "2697", "9:00 AM", "12:00 PM"],
  ].map(([date, sourceId, time, endTime]) => ({
    date, url: `https://www.saratoga.ca.us/calendar.aspx?EID=${sourceId}`,
    aliasUrls: [`https://www.saratoga.ca.us/Calendar.aspx?EID=${sourceId}`],
    facts: { time, endTime },
  })),
  // These occurrence pages explicitly make signup optional. Their form and
  // its deadline cannot turn walk-in admission into required/closed signup.
  // Keep the capacity and priority conditions visible, and keep the repair
  // dated rather than weakening BiblioCommons' conservative provider rule.
  // Evidence: docs/qa/2026-10-21-1207-fact-check.md (first-party page bodies).
  // November 5 Bascom chess reconfirmed in docs/qa/2026-11-03-0407z-fact-check.md.
  ...[
    ["2026-10-24", "6a3f10c0f56bd86e00b95e69", "Registration is requested but not required."],
    ["2026-10-24", "6a87354c46e4c80031cbd152", "Preregistration is recommended but not required. Limited to 20 participants; preregistered teens receive priority if capacity is reached."],
    ["2026-10-24", "68fc0358c313c23700ded894", "Registration is recommended. Walk-ins are welcome if space is available; the class is limited to 10 attendees."],
    ["2026-10-22", "6a83721e4cb69d003e216ef0", "Registration is encouraged but not required."],
    ["2026-11-05", "6a83721e4cb69d003e216ef2", "Registration is encouraged but not required."],
    ["2026-11-24", "6a83713669166f088b92df7c", "Advance signup is optional. The library recommends it."],
    ["2026-11-28", "6a3f10c0f56bd86e00b95e6e", "Advance signup is optional."],
    ["2026-11-29", "6a88a8afb2047800299484a4", "Advance signup is optional."],
    ["2026-11-29", "6a3f10cc4407827f8aa7ada3", "Advance signup is optional."],
  ].map(([date, sourceId, attendanceNote]) => ({
    date, url: `https://sjpl.bibliocommons.com/events/${sourceId}`,
    aliasUrls: [`https://sjpl.bibliocommons.com/v2/events/${sourceId}`],
    facts: { registration: REGISTRATION_NONE, registrationClosesBy: null, attendanceNote },
  })),
  // The capped-title cleanup mistook the abbreviation "St." for a sentence
  // ending and discarded the hike's actual destination. Preserve the named
  // place from the organizer's dated occurrence in older sparse snapshots.
  // Keep the editorial spelling correction so this override cannot restore
  // the organizer's "Excises" typo after the copy pass.
  // https://www.meetup.com/bay-area-hiking-walking-wellness-club/events/317070276/
  // Evidence: docs/qa/2026-10-21-1207-fact-check.md.
  {
    date: "2026-10-31", url: "https://www.meetup.com/bay-area-hiking-walking-wellness-club/events/317070276/",
    facts: { title: "Green Exercise Wellness Hike St. Joseph's Hill Preserve Rain or Shine" },
  },
  // The dated header says 3–7 PM, but the organizer's body starts cooking at
  // 5 PM and distributes meals from 6:30–8 PM. Preserve the header clocks
  // and show the conflict instead of choosing a replacement schedule.
  // https://www.meetup.com/san-jose-diet-meetup-group/events/316768949/
  // Evidence: docs/qa/2026-10-21-1007-fact-check.md.
  {
    date: "2026-10-24", url: "https://www.meetup.com/san-jose-diet-meetup-group/events/316768949/",
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The organizer's event header lists 3–7 PM, but the description says cooking begins at 5 PM and meal distribution runs 6:30–8 PM. Confirm the volunteer schedule with Mantra Room before going.",
    },
  },
  // The organizer separates paid competition entry from a free walk-in corner.
  // Preserve both terms instead of presenting the timed competition as drop-in.
  // https://www.meetup.com/social-speed-puzzling/events/315893663/
  // Evidence: docs/qa/2026-10-21-0807-fact-check.md.
  {
    date: "2026-11-07", url: "https://www.meetup.com/social-speed-puzzling/events/315893663/",
    facts: {
      cost: "paid", registration: REGISTRATION_REQUIRED,
      costNote: "$15 per competition entry; casual puzzling is free.",
      attendanceNote: "Competition entry is $15 per person and requires registration. Check-in opens at 1 PM; arrive by 1:15 PM for the 1:30 PM competition. The free casual puzzling corner welcomes walk-ins without registration.",
    },
  },
  // The foundation's own ticket page welcomes all ages and lists $50 tickets,
  // including breakfast activities and all-day park admission.
  // https://e.givesmart.com/events/P0d/i/_All/AS7u/?search=
  // Evidence: docs/qa/2026-10-21-0807-fact-check.md.
  {
    date: "2026-12-06", url: "https://e.givesmart.com/events/P0d/i/_All/AS7u/?search=",
    facts: {
      kidFriendly: true, cost: "paid",
      costNote: "$50 per ticket, including breakfast activities and all-day park admission.",
      attendanceNote: "All ages welcome. The $50 ticket includes breakfast, activities, and all-day park admission. Buy tickets through Happy Hollow Foundation.",
    },
  },
  // SJAA explicitly welcomes walk-ins; a Meetup group-approval requirement
  // applies to that site's RSVP, not admission to this public observing event.
  // https://www.sjaa.net/events/solar-observing/
  // The same dated Meetup occurrence moved from Nov. 1 to Nov. 8, retaining
  // 1:30–3:30 PM at Houge Park. These corrections never create an occurrence.
  // Evidence: docs/qa/2026-10-21-0507-fact-check.md and 2026-10-28-0407-fact-check.md.
  ...["2026-11-01", "2026-11-08"].map((date) => ({
    date, url: "https://www.meetup.com/sj-astronomy/events/312677419/",
    facts: {
      registration: REGISTRATION_NONE, registrationClosesBy: null, cost: "free",
      attendanceNote: "Open to the public. Walk-ins welcome; a Meetup RSVP is optional.",
    },
  })),
  // The museum's full Halloween event body advertises FREE family fun;
  // its Squarespace excerpt omits admission.
  // Keep sparse intake and retired-page snapshots from restoring paid badges.
  // Evidence: docs/qa/2026-10-21-0107-fact-check.md.
  {
    date: "2026-10-31", url: "https://www.moah.org/moahevents/halloween-night-at-the-museum-1",
    facts: { cost: "free" },
  },
  // The full SCU occurrence explicitly welcomes children and families; its
  // one-sentence feed preview omits the hands-on family activities.
  // https://events.scu.edu/arts-and-sciences/event/521019-child-studies-legislative-summit
  // Evidence: docs/qa/2026-10-20-1807-fact-check.md.
  // Event JSON-LD also confirms 21:00Z–00:00Z, or 2–5 PM Pacific.
  // End-time evidence: docs/qa/2026-10-24-1707-fact-check.md.
  {
    date: "2026-10-24",
    url: "https://events.scu.edu/arts-and-sciences/event/521019-child-studies-legislative-summit",
    facts: { category: "family", kidFriendly: true, endTime: "5:00 PM" },
  },
  // This listing republishes a ©2000–2003 film page's "currently" claim.
  // Bravo and IFC are separate networks; no current broadcast rights were
  // verified. Remove that clause and the same page's undated "recent" office
  // move, preserving the sourced 1993 Cinemax history.
  // Also restore the funder's source spelling after the prose splitter.
  // https://www.empowermentproject.org/pages/panama.html
  // Evidence: docs/qa/2026-10-20-1607-fact-check.md.
  {
    date: "2026-12-03",
    url: "https://paloalto.bibliocommons.com/events/6a61028ecca66c2f00a54304",
    aliasUrls: ["https://paloalto.bibliocommons.com/v2/events/6a61028ecca66c2f00a54304"],
    facts: (event) => {
      // The library's booking panel says registration is required. Its body
      // calls signup optional, which can suppress the booking field in ingest.
      if (!PANAMA_DECEPTION_REMINDER.test(event.description || "")
          || ![null, undefined, REGISTRATION_NONE, REGISTRATION_REQUIRED].includes(event.registration)) return {};
      const note = "The library's booking panel says registration is required. The event description says signup is optional. Reserve a seat through the library calendar or confirm with Rinconada Library.";
      return {
        registration: null,
        registrationClosesBy: null,
        attendanceStatus: "needs-confirmation",
        attendanceNote: event.attendanceNote?.includes(note) ? event.attendanceNote
          : [event.attendanceNote, note].filter(Boolean).join(" "),
      };
    },
    copyReplacements: [
      // Replace the copied film distributor synopsis, including its unverified
      // PBS mandate claim, with an attributed description of the film.
      [/^The Panama Deception documents the untold story of the December 1989 U\.S\. invasion of Panama\b[\s\S]*?\bA ban on the film originally imposed by the Panamanian government was lifted in March 1993, following strong internal and international pressure\./i,
        "Barbara Trent's documentary uses archival footage and interviews to examine the December 1989 U.S. invasion of Panama and American news coverage of it."],
      [
        "United Nations Association Film Festival presents documentaries on topical subjects. Jasmina Bojic, Stanford lecturer and International Documentary Film Festival UNAFF founder and director, facilitates discussions with filmmakers and producers.",
        "The United Nations Association Film Festival screens documentaries on current issues. Jasmina Bojic, a Stanford lecturer and the festival's founder and director, leads discussions with filmmakers and producers.",
      ],
      [PANAMA_DECEPTION_REMINDER, ""],
      [/\s*EP has recently moved its offices out of New York and California\.\s+The new headquarters for all operations is now in Chapel Hill, North Carolina\./i, ""],
      [/\s+and currently,\s*Bravo\s*[-–—]\s*the Independent\s*Film Channel retains the rights to cablecast the film\./i, "."],
      [/\s*Currently,\s*Bravo\s*\(the Independent Film Channel\) retains the rights to cablecast the film\./i, ""],
      [/\bI\. Roderick Mac Arthur Foundation\b/g, "I. Roderick MacArthur Foundation"],
    ],
  },
  // Stanford's complete page identifies a free exhibition, not a talk.
  // Keep its published occurrence clocks; the description also names the
  // gallery hours and Thanksgiving closure omitted by the sparse feed.
  // https://events.stanford.edu/event/tangling-the-digital-weaving-printmaking-computing
  // Evidence: docs/qa/2026-10-20-1407-fact-check.md.
  {
    dateFrom: "2026-09-29", dateThrough: "2026-12-04",
    url: "https://events.stanford.edu/event/tangling-the-digital-weaving-printmaking-computing",
    facts: {
      category: "arts", cost: "free",
      description: "Free exhibition exploring weaving, printmaking, and computing at Coulter Art Gallery in the McMurtry Building. On view September 29–December 4, 2026, Monday–Friday, 1–5 PM; closed November 23–27.",
      blurb: "Visit a free exhibition exploring weaving, printmaking, and computing at Coulter Art Gallery.",
    },
  },
  // Stanford's current program gives Friday, October 23 at 7 and 9 PM.
  // Correct the stale October 21 newsletter date before the past-date gate
  // and URL/date/time dedup, preserving both real performance clocks.
  // https://live.stanford.edu/events/26-27season/studio/jontavious-willis/
  // Evidence: docs/qa/2026-10-19-1707-fact-check.md.
  {
    date: "2026-10-21",
    url: "https://live.stanford.edu/events/26-27season/studio/jontavious-willis/",
    facts: { date: "2026-10-23", category: "music" },
  },
  {
    date: "2026-10-23",
    url: "https://live.stanford.edu/events/26-27season/studio/jontavious-willis/",
    facts: { category: "music" },
  },
  // The organizer places this fan fest in the hammer-throw area outside
  // Stanford Stadium. Free T-shirts do not establish free admission.
  // https://gostanford.com/the-crossover-2026
  {
    date: "2026-10-23",
    url: "https://gostanford.com/the-crossover-2026",
    facts: {
      venue: "Cobb Track and Angell Field — Hammer Throw area",
      address: "",
      kidFriendly: true,
    },
    copyReplacements: [[/^A free outdoor preseason basketball event\b/, "An outdoor preseason basketball event"]],
  },
  // The organizer's opening-night page gives 5–9 PM at Hotel Valencia,
  // 355 Santana Row. The calendar parser previously took 9 PM as the start
  // and supplied the shopping district's generic 377 Santana Row address.
  // https://santanarow.com/event/cielo-hotel-valencia-rooftop-holiday-experience/
  // Evidence: docs/qa/2026-10-19-1707-fact-check.md.
  {
    date: "2026-11-27",
    url: "https://santanarow.com/event/cielo-hotel-valencia-rooftop-holiday-experience/",
    facts: {
      time: "5:00 PM",
      endTime: "9:00 PM",
      venue: "Cielo Rooftop at Hotel Valencia",
      address: "355 Santana Row, San Jose, CA 95128",
    },
  },
  // The dated organizer page and complete RSS body agree on paid admission
  // and an 8 PM performance. MEC's 7:30 PM start is doors, and the adapter
  // formerly labeled every MACLA event free. Protect sparse intake too.
  // https://maclaarte.org/events/volveralaluz/
  // Evidence: docs/qa/2026-10-19-0607-fact-check.md.
  {
    date: "2026-10-23",
    url: "https://maclaarte.org/events/volveralaluz/",
    facts: {
      time: "8:00 PM",
      cost: "paid",
      costNote: "General admission $30; $10 student pay-what-you-can tickets; reserved seating $50 or $75.",
      attendanceNote: "Doors open at 7:30 PM; performance starts at 8 PM.",
    },
  },
  // The freshly read organizer calendar replaces the author launch with a
  // bookseller-led club for ages 9+. Its body asks readers to RSVP by email
  // and says Kate cannot attend; the heading-only scraper omits these facts.
  // Match title + venue, not the calendar URL shared by other events that day.
  // https://www.lindentreebooks.com/events-calendar/
  // Evidence: docs/qa/2026-10-19-0407-fact-check.md.
  {
    date: "2026-10-25",
    title: /^Middle Grade Book Club: Brittle Magic$/i,
    venue: /^Linden Tree Books$/i,
    facts: {
      registration: REGISTRATION_REQUIRED,
      kidFriendly: true,
      attendanceNote: "For ages 9 and up. RSVP by email using the organizer's calendar. Kate O'Shaughnessy will not attend.",
    },
  },
  // The museum's dated dedication page says free with RSVP. The published
  // description omits that line, and the adapter defaulted to paid with no
  // signup requirement. Preserve the full-page admission facts through refreshes.
  // https://www.jamsj.org/upcoming-events/cgm-dedication
  // Evidence: docs/qa/2026-10-18-2207-fact-check.md.
  {
    date: "2026-11-14",
    url: "https://www.jamsj.org/upcoming-events/cgm-dedication",
    facts: {
      cost: "free",
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Free with RSVP. See the museum's event page for signup details.",
    },
  },
  // The city's dated program supersedes an earlier newsletter's 4:30 PM end.
  // Match the raw intake location too so a replacement ID keeps the source link.
  // https://www.paloalto.gov/Events-Directory/Community-Services/2026-Fall-Family-Day
  // Evidence: docs/qa/2026-10-18-2107-fact-check.md.
  {
    date: "2026-10-18",
    title: /^(?:2026 )?Fall Family Day$/i,
    venue: /^Palo Alto Art Center(?:,.*)?$/i,
    facts: {
      endTime: "4:15 PM",
      url: "https://www.paloalto.gov/Events-Directory/Community-Services/2026-Fall-Family-Day",
      cost: "free",
    },
  },
  // The organizer and market identify the same November 7, noon–4 PM event
  // at 87 N. San Pedro. A newsletter's extra "Festival" and omitted accent
  // kept it separate from the organizer's listing in cross-source dedupe.
  // https://historysanjose.org/programs-events/
  // https://sanpedrosquaremarket.com/calendar/san-jose-roots-1
  // Evidence: docs/qa/2026-10-18-2007-fact-check.md.
  {
    date: "2026-11-07",
    title: /^San Jos[ée] Roots(?: Festival)?$/i,
    venue: /^(?:Gonzales\/Peralta Adobe|San Pedro Square Market|History Park)(?:,.*)?$/i,
    facts: {
      title: "San José Roots",
      venue: "Gonzales/Peralta Adobe",
      address: "87 N San Pedro St., San José",
      url: "https://historysanjose.org/event/san-jose-roots/",
      cost: "free",
    },
    // The program names the Adobe and Fallon House, rather than multiple
    // adobe homes, and does not substantiate the extracted anniversary claim.
    // Evidence: docs/qa/2026-10-31-1807-fact-check.md (fresh organizer page).
    copyReplacements: [
      [/\bhistoric adobe homes\b/gi, "historic homes"],
      [/,\s+kicking off the city['’]s 250th anniversary with\b/gi, ", with"],
      [/\s+marking San Jos[ée]['’]s 250th\b/gi, ""],
    ],
  },
  // A newsletter copy displaced the city's linked occurrence during dedupe.
  // Match its date/title/venue so a new intake ID cannot restore a blank link.
  // https://www.saratoga.ca.us/Calendar.aspx?EID=2695
  // Evidence: docs/qa/2026-10-18-2007-fact-check.md.
  {
    date: "2026-10-18",
    title: /^Flag Retirement Ceremony$/i,
    venue: /^Blaney Plaza(?:, Downtown Saratoga)?$/i,
    facts: { url: "https://www.saratoga.ca.us/Calendar.aspx?EID=2695" },
  },
  // This BioBlitz uses the Milpitas section of a trail spanning several cities.
  // The dated organizer page names the Ranch Drive entrance; its volunteer
  // listing requires Eventbrite registration. A trail name alone is not a city.
  // Evidence: docs/qa/2026-10-18-0807-fact-check.md.
  {
    date: "2026-10-18",
    url: "https://www.eventbrite.com/e/coyote-creek-trail-bioblitz-tickets-1999128802062?aff=post",
    aliasUrls: [
      "https://www.eventbrite.com/e/coyote-creek-trail-bioblitz-tickets-1999128802062",
      "https://261018-bioblitz.eventbrite.com/",
    ],
    facts: {
      city: "milpitas",
      venue: "Coyote Creek Trail",
      address: "Ranch Dr. and Alviso Milpitas Rd, Milpitas, CA 95035",
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "Register through Keep Coyote Creek Beautiful's Eventbrite page before attending. Meet at the Ranch Drive entrance near Alviso Milpitas Road.",
    },
  },
  // SJPL's dated Edenvale occurrence says "in English or 中文". Older
  // snapshots lost the Chinese label or sentence during display cleanup.
  // Do not infer a dialect or carry this into other dates or branches.
  // Evidence: docs/qa/2026-10-18-0707-fact-check.md.
  {
    date: "2026-10-20",
    url: "https://sjpl.bibliocommons.com/events/6a07b6ef278f7c2f008d79d9",
    copyReplacements: [
      [/\bOffered in(?:-| )person, in English(?: or)?\./gi, "Offered in person, in English or Chinese."],
      [/^Free\.(?=\s+Would you like to find out more about computers\?)/, "Free. Offered in person, in English or Chinese."],
    ],
  },
  // The organizer's TicketWeb occurrence explicitly marks this show SOLD OUT.
  // Protect sparse/stale copies too, even if they omit the title's status prefix.
  // Evidence: docs/qa/2026-10-18-0607-fact-check.md.
  {
    date: "2026-11-12",
    url: "https://www.ticketweb.com/event/sold-out-tauren-wells-air1-cathedral-of-faith-tickets/14232924",
    facts: {
      registration: REGISTRATION_FULL,
      attendanceNote: "Tickets are sold out according to the ticket seller.",
    },
  },
  // The complete museum iCal body and occurrence page agree that physical
  // seats are full, with Zoom registration still available. Protect this
  // occurrence while older official-source snapshots lack attendance fields.
  // Evidence: docs/qa/2026-10-18-0507-fact-check.md.
  {
    date: "2026-10-21",
    url: "https://www.losaltoshistory.org/events/not-quite-created-equal-who-got-left-out-of-the-declaration-of-independence/",
    facts: {
      registration: REGISTRATION_FULL,
      attendanceNote: "In-person attendance is full. Register through the museum's event page to attend via Zoom.",
    },
  },
  // The same conflicting term copy reached November 4 under a new source ID.
  // Match the source-listed Mon/Wed program and both stale ranges, within
  // this term, so new occurrences receive the same caution. This never
  // creates dates or changes corrected source text or enrollment status.
  // Evidence: docs/qa/2026-10-18-0407-fact-check.md and
  // docs/qa/2026-10-20-1407-fact-check.md.
  {
    dateFrom: "2026-10-19", dateThrough: "2026-11-18",
    matches: (event) => (!event.city || event.city === "milpitas")
      && /^Free Adult ESL Class(?: at Milpitas Library)?$/i.test(event.title || "")
      && /^Milpitas Library$/i.test(event.venue || "")
      && /^https:\/\/sccl\.bibliocommons\.com\/(?:v2\/)?events\/[a-f0-9]{24}$/.test(event.url || "")
      && [1, 3].includes(new Date(`${event.date}T12:00:00Z`).getUTCDay())
      && /\bFebruary 9(?:th)? (?:to|and) May 20(?:th)?\b/i.test(event.description || "")
      && /\bClass Dates:\s*August 17(?:th)?,\s*2025\s*[-–—]\s*November 18(?:th)?,\s*2026\b/i.test(event.description || ""),
    facts: {
      attendanceStatus: "needs-confirmation",
      attendanceNote: "The library lists July 27–August 19 assessment dates and conflicting class date ranges. Confirm class and enrollment details with Milpitas Library.",
    },
    copyReplacements: [
      [/\s+(?:between|from) February 9(?:th)? (?:to|and) May 20(?:th)?/gi, ""],
      [/\bClass Dates:\s*August 17(?:th)?,\s*2025\s*[-–—]\s*November 18(?:th)?,\s*2026,\s*Mon\s*&\s*Weds\s*6:00\s*PM\s*[-–—]\s*8:00\s*PM\.\s*/gi, ""],
      [/\s*ESL assessment dates: July 27th - August 19th\./gi, ""],
      [/\bPlease (?:follow the link to )?make an appointment for your ESL assessment(?::\s*https:\/\/outlook\.office\.com\/boo\.{3}|\.)/gi, "Confirm assessment and enrollment availability with Milpitas Library."],
    ],
  },
  // Newsletter intake carried 8 PM and omitted usable concert links. The
  // organizer's occurrence pages and ticket pages agree on 7:30 PM. Match
  // the dated title/venue too so a different intake ID cannot undo the facts.
  // Evidence: docs/qa/2026-10-18-0307-fact-check.md.
  {
    date: "2027-03-16",
    id: "inbound-b0382cebabec4e42",
    title: /^(?:The )?Buena Vista Orchestra$/i,
    venue: /^(?:The )?Carriage House(?: Theatre)?$/i,
    url: "https://montalvoarts.org/experience/carriage-house-concerts/the-buena-vista-orchestra/",
    facts: {
      time: "7:30 PM",
      url: "https://montalvoarts.org/experience/carriage-house-concerts/the-buena-vista-orchestra/",
      // The dated organizer page and linked ticket page confirm paid seating;
      // no unverified ticket-price floor is supplied. Rechecked November 10.
      cost: "paid",
    },
  },
  {
    date: "2027-04-16",
    id: "inbound-2d2899ec28bc302e",
    title: /^Peter Asher(?:: Songs and Stories)?$/i,
    venue: /^(?:The )?Carriage House(?: Theatre)?$/i,
    url: "https://montalvoarts.org/experience/carriage-house-concerts/peter-asher-songs-and-stories/",
    facts: {
      // The organizer identifies a pop/rock concert, rather than general arts.
      // Evidence: docs/qa/2026-10-24-1007-fact-check.md.
      category: "music",
      time: "7:30 PM",
      url: "https://montalvoarts.org/experience/carriage-house-concerts/peter-asher-songs-and-stories/",
    },
  },
  // Replace blank/dead newsletter links only for these verified concerts.
  // Do not redirect every stanfordlive.stanford.edu link to one performance.
  // Evidence: docs/qa/2026-10-18-0307-fact-check.md.
  {
    date: "2027-03-19",
    id: "inbound-8fa96b196b0649cd",
    title: /^The Spinners$/i,
    venue: /^Heritage Theatre$/i,
    facts: { url: "https://www.heritagetheatre.org/2026-2027-season-of-shows" },
  },
  {
    date: "2027-03-13",
    id: "inbound-ee6230957f50486c",
    title: /^Stanley Clarke and Hiromi with (?:the )?PUBLIQuartet$/i,
    venue: /^Bing Concert Hall$/i,
    facts: { url: "https://live.stanford.edu/events/26-27season/bing-concert-hall/stanley-clarke-and-hiromi-with-the-publiquartet/" },
  },
  {
    date: "2027-04-03",
    id: "inbound-46189d1f46f2ac9d",
    title: /^Jack West: Guitars on Life$/i,
    venue: /^The Studio$/i,
    // Stanford Live lists both performances. Retain the booked 7 PM listing
    // and include the later option in its details.
    facts: event => ({
      category: "music",
      url: "https://live.stanford.edu/events/26-27season/studio/jack-west-guitars-on-life/",
      ...(!event.description?.trim() || /^Jack West performs Guitars on Life\.?$/i.test(event.description.trim())
        ? { description: "Guitarists Jack West and James Nash perform at The Studio. Stanford Live lists ticketed shows at 7 PM and 9 PM." }
        : {}),
    }),
  },
  {
    date: "2027-04-18",
    url: "https://my.montalvoarts.org/3291/3293",
    aliasUrls: ["https://my.montalvoarts.org/3291/3293?promo="],
    // The dated ticket page confirms a paid 3 PM chamber concert in the Villa.
    facts: {
      url: "https://my.montalvoarts.org/3291/3293",
      time: "3:00 PM",
      cost: "paid",
      category: "music",
      venue: "Historic Villa at Montalvo Arts Center",
      description: "The concert takes place in the main hall of Montalvo's historic Villa.",
      blurb: "Hear the Saint Michael Trio go from Beethoven to the blues in a comic chamber music program.",
    },
  },
  // The library's title spells saranggola correctly; its body misspells it.
  // Keep the carried attendance note and cached blurb consistent too.
  // Evidence: docs/qa/2026-10-18-0107-fact-check.md (fresh occurrence HTML).
  {
    date: "2026-10-26",
    url: "https://sccl.bibliocommons.com/events/6ab70960d6cf1f1a037de276",
    facts: {
      blurb: "Make a simple Filipino saranggola kite with other kids to celebrate Filipino heritage month.",
    },
    copyReplacements: [[/\bsarrangola\b/gi, "saranggola"]],
  },
  // The occurrence's location field names Conference Room, while its body
  // names the second-floor Technology Lab. Neither establishes the room.
  // Keep the confirmed library venue and disclose the conflict without
  // choosing a room or carrying the definite direction into generated copy.
  // Evidence: docs/qa/2026-10-18-0107-fact-check.md (fresh occurrence HTML).
  {
    date: "2026-11-03",
    url: "https://losgatosca.libcal.com/event/17036748",
    facts: {
      blurb: "Make a dropper-art gratitude tree with instructor Makiko Niwa after a brief guided meditation.",
      attendanceNote: "The library's location field says Conference Room, but its description says the second-floor Technology Lab. Confirm the room with the library.",
    },
    copyReplacements: [[/\s*This class will take place in the Technology Lab on the 2nd floor\./gi, ""]],
  },
  // These Bascom occurrence pages explicitly say registration is
  // recommended but not required. The presence/deadline of their signup form
  // does not establish an admission requirement. Keep this exception dated;
  // do not relax the conservative provider rule for other library programs.
  // Evidence: docs/qa/2026-10-17-2107-fact-check.md (fresh occurrence HTML)
  // and docs/qa/2026-10-25-1407-fact-check.md (the October 27 source record),
  // docs/qa/2026-10-31-0107-fact-check.md (the November 3 source record).
  ...[
    ["2026-10-18", "6a85eaec69166f088b934e2d"],
    ["2026-10-20", "6a83713669166f088b92df77"],
    ["2026-10-27", "6a83713669166f088b92df78"],
    ["2026-11-03", "6a83713669166f088b92df79"],
  ].map(([date, sourceId]) => ({
    date, url: `https://sjpl.bibliocommons.com/events/${sourceId}`,
    facts: {
      registration: REGISTRATION_NONE,
      registrationClosesBy: null,
      attendanceNote: "Registration is recommended but not required.",
    },
  })),
  // These six occurrence pages explicitly close enrollment for the same
  // August 31–November 4 semester. Missing registrar metadata is not evidence
  // of walk-up admission. Keep the class listed with its actual signup state;
  // do not carry this closure into another semester or another branch.
  // Evidence: docs/qa/2026-10-17-2007-fact-check.md and
  // docs/qa/2026-10-17-2207-fact-check.md (the retained briefing occurrence).
  ...[
    ["2026-10-14", "6a5a9d66f4e5db3d00c27e15"],
    ["2026-10-19", "6a5a9d66f4e5db3d00c27e16"],
    ["2026-10-21", "6a5a9d66f4e5db3d00c27e17"],
    ["2026-10-26", "6a5a9d66f4e5db3d00c27e18"],
    ["2026-10-28", "6a5a9d66f4e5db3d00c27e19"],
    ["2026-11-02", "6a5a9d66f4e5db3d00c27e1a"],
  ].map(([date, sourceId]) => ({
    date, url: `https://sccl.bibliocommons.com/events/${sourceId}`,
    facts: {
      registration: REGISTRATION_CLOSED,
      attendanceNote: "Registration is closed for this class session. Check back with the library in January for spring classes.",
    },
  })),
  // Preserve the university's published initials in titles and cached blurbs.
  // The shared title normalizer now also preserves uppercase source tokens.
  // Evidence: docs/qa/2026-10-17-2007-fact-check.md (fresh university HTML).
  {
    date: "2026-10-19",
    url: "https://events.stanford.edu/event/ese-seminar-ines-azevedo-what-is-the-stanford-woods-institute-for-the-environment-a-journey-into-the-worlds-most-pressing-environmental-problems",
    facts: { title: "ESE Seminar - Inês Azevedo" },
    copyReplacements: [[/\bEse(?= Seminar\b)/g, "ESE"]],
  },
  {
    date: "2026-10-23",
    url: "https://events.scu.edu/leavey-school-of-business/event/518247-isa-research-seminar-vahid-akbari-university-of",
    facts: { title: "ISA Research Seminar: Vahid Akbari (University of Nottingham)" },
    copyReplacements: [[/\bIsa(?= Research Seminar\b)/g, "ISA"]],
  },
  {
    date: "2026-10-19",
    url: "https://events.stanford.edu/event/st-lee-lecture-featuring-former-congressman-and-ambassador-to-turkey-jeff-flake",
    // The full occurrence text requires registration; the short feed excerpt
    // ends before that sentence. An omitted field is not walk-up permission.
    facts: {
      registration: REGISTRATION_REQUIRED,
      attendanceNote: "This event is open to the public. Registration is required.",
    },
    copyReplacements: [[/\bSt(?= Lee Lecture\b)/g, "ST"]],
  },
  // Newsletter extraction put Saratoga's puppet show on October 17 at 11 AM.
  // The library's occurrence page gives October 19, 4–4:30 PM. Correct before
  // date filtering/deduplication so the official Monday listing wins and the
  // false Saturday occurrence cannot return with a different intake ID.
  // https://sccl.bibliocommons.com/events/6abc4d747c8c150075767bd5
  // Evidence: docs/qa/2026-10-17-1407-fact-check.md.
  // Include the corrected date because inbound presentation fixes the clock
  // and date first, then the publication pass applies the remaining facts.
  ...["2026-10-17", "2026-10-19"].map((date) => ({
    date,
    title: /^Fratello Marionettes(?::| Present(?:s)?) Spooktacular(?: \(All Ages\))?$/i,
    venue: /^Saratoga Library(?:,.*)?$/i,
    facts: {
      title: "Fratello Marionettes: Spooktacular",
      date: "2026-10-19", displayDate: "Mon, Oct 19",
      time: "4:00 PM", endTime: "4:30 PM",
      url: "https://sccl.bibliocommons.com/events/6abc4d747c8c150075767bd5",
      cost: "free", category: "community", kidFriendly: true, audienceAge: "all",
    },
  })),
  // The city newsletter explicitly confirms the donation drive, including
  // its 10 AM–4 PM hours. Link the retained source instead of a blank URL.
  // https://saratoga.ca.us/CivicSend/ViewMessage/message/303691
  {
    date: "2026-10-17",
    title: /^Friends of the Saratoga Libraries Book Donation Event$/i,
    venue: /^Saratoga Library(?:,.*)?$/i,
    facts: { url: "https://saratoga.ca.us/CivicSend/ViewMessage/message/303691" },
  },
  // The county explicitly describes this ride as all ages and family-friendly.
  // Keep its first-party event page instead of the newsletter tracking link;
  // the festival's 10 AM start is not evidence of the ride's departure time.
  // https://d3.santaclaracounty.gov/dayonthebay2026
  // Evidence: docs/qa/2026-10-17-0407-fact-check.md.
  {
    date: "2026-10-17", id: "inbound-5a0ec185106f165a",
    title: /^Bike to the Bay Ride$/i, venue: /\bW(?:est)?\.?\s+Hedding\b/i,
    facts: { kidFriendly: true, url: "https://d3.santaclaracounty.gov/dayonthebay2026" },
  },
  // The description changed from 2–7 to 2–8 in December. The title still
  // says 3–8. Use the current text and stop intervening if they agree.
  // https://paloalto.bibliocommons.com/v2/events/6a384108c134422d50e9a7b3
  // https://paloalto.bibliocommons.com/v2/events?series=6b203be3d1d542002ccdc9c4
  ...[
    ["2026-10-18", "6a384108c134422d50e9a7b1"],
    ["2026-11-15", "6a384108c134422d50e9a7b2"],
    ["2026-12-20", "6a384108c134422d50e9a7b3"],
    ["2027-01-10", "6b203be4c3c08a00336bfe8a"],
    ["2027-02-07", "6b203be4c3c08a00336bfe8b"],
    ["2027-03-07", "6b203be4c3c08a00336bfe8c"],
    ["2027-04-11", "6b203be4c3c08a00336bfe8d"],
  ].map(([date, sourceId]) => ({
    date,
    matches: event => event.url === "https://paloalto.bibliocommons.com/events/" + sourceId
      && (/^NeuroSphere: Neuroscience and More! Grades 3[-–]8$/i.test(event.title || "")
        || (event.title === "NeuroSphere: Neuroscience and More!" && event.attendanceNote?.includes("title lists grades 3–8")))
      && NEUROSPHERE_GRADES.test(event.description || ""),
    facts: event => {
      const upper = event.description.match(NEUROSPHERE_GRADES)[1];
      const note = "The library's title lists grades 3–8, but its description says grades 2–" + upper + " only. Confirm eligibility with Mitchell Park Library.";
      const otherNotes = event.attendanceNote?.replace(/The library's title lists grades 3–8, but its description says grades 2–[78] only\. Confirm eligibility with Mitchell Park Library\./, "").trim();
      return {
        title: "NeuroSphere: Neuroscience and More!",
        blurb: "Learn how the brain works and test your brainpower with hands-on activities led by teens from NeuroSphere.",
        attendanceNote: [otherNotes, note].filter(Boolean).join(" "),
      };
    },
    copyReplacements: [
      [/\bNeuroSphere is a community for (?:curious 2nd[-–][78]th graders about medicine|2nd[-–][78]th graders curious about medicine)!\s*/gi, ""],
      [/\s*This program is open for 2nd[-–][78]th graders only\./gi, ""],
    ],
  })),
  // The library's shared reading list misspells Backman's surname and
  // calls Kurkov an International Booker winner. The publisher identifies
  // Fredrik Backman; the prize organizer records Kurkov as a judge/longlistee.
  // From December through April, the description calls sign-up optional and
  // the shared booking panel says registration is required.
  // https://www.simonandschuster.com/books/My-Friends/Fredrik-Backman/9781982112837
  // https://thebookerprizes.com/the-booker-library/authors/andrey-kurkov
  // https://paloalto.bibliocommons.com/v2/events/6759fea0da3a5e3d00ca4d1f
  // Earlier evidence: docs/qa/2026-10-17-0007-fact-check.md.
  ...[
    ["2026-11-12", "6759fea0da3a5e3d00ca4d1a"],
    ["2026-12-10", "6759fea0da3a5e3d00ca4d1b"],
    ["2027-01-14", "6759fea0da3a5e3d00ca4d1c"],
    ["2027-02-11", "6759fea0da3a5e3d00ca4d1d"],
    ["2027-03-11", "6759fea0da3a5e3d00ca4d1e"],
    ["2027-04-08", "6759fea0da3a5e3d00ca4d1f"],
  ].map(([date, sourceId]) => {
    const checkSignup = date >= "2026-12-10";
    return {
      date,
      url: "https://paloalto.bibliocommons.com/events/" + sourceId,
      aliasUrls: ["https://paloalto.bibliocommons.com/v2/events/" + sourceId],
      facts: event => {
        if (!checkSignup || !PAGETURNERS_OPTIONAL_SIGNUP.test(event.description || "")
          || ![null, undefined, REGISTRATION_NONE, REGISTRATION_REQUIRED].includes(event.registration)) return {};
        const note = "The library describes sign-up as optional. Its series booking panel lists registration as required. Confirm with Rinconada Library before attending.";
        return {
          registration: null,
          registrationClosesBy: null,
          attendanceStatus: "needs-confirmation",
          attendanceNote: event.attendanceNote?.includes(note)
            ? event.attendanceNote : [event.attendanceNote, note].filter(Boolean).join(" "),
        };
      },
      copyReplacements: [
        [/\bFredrik Bachman\b/gi, "Fredrik Backman"],
        [/\bInternational Booker Prize winner Andrey Kurkov\b/gi, "Andrey Kurkov"],
        ...(checkSignup ? [[PAGETURNERS_OPTIONAL_SIGNUP, ""]] : []),
      ],
    };
  }),
  // Hammer's VBO card reuses an ABBA intro for the Halloween concert. Fever's
  // own program identifies Halloween music performed by a string quartet.
  // Apply before blurb resolution so the misleading cached copy cannot return.
  // https://feverup.com/m/140936
  // Evidence: docs/qa/2026-10-16-0407-fact-check.md.
  {
    date: "2026-10-30", url: "https://feverup.com/m/140936",
    facts: {
      description: "A string quartet performs Halloween-inspired music by candlelight at Hammer Theatre Center.",
      blurb: "Hear a string quartet play Halloween-inspired music by candlelight at Hammer Theatre.",
    },
  },
  // The same VBO template omits Queen from November's intro and January's
  // title. The organizer explicitly lists both dates under Queen vs. ABBA.
  // https://feverup.com/m/415717
  // Evidence: docs/qa/2026-10-16-0407-fact-check.md.
  ...["2026-11-29", "2027-01-31"].map((date) => ({
    date, url: "https://feverup.com/m/415717",
    facts: {
      title: "Fever presents Candlelight: Queen vs. ABBA",
      description: "A string quartet performs music by Queen and ABBA by candlelight at Hammer Theatre Center.",
      blurb: "Hear a candlelit tribute concert covering Queen and ABBA classics performed live.",
    },
  })),
  // The exhibition runs October 5–November 5, but performances and artist
  // presentations belong to its October 8 reception, already past. Bound
  // the correction to this run so daily re-anchoring cannot restore it.
  // https://events.sjsu.edu/event/art-of-remembrance-ofrenda-exhibit-2026
  // Evidence: docs/qa/2026-10-16-0307-fact-check.md.
  {
    dateFrom: "2026-10-09", dateThrough: "2026-11-05",
    url: "https://events.sjsu.edu/event/art-of-remembrance-ofrenda-exhibit-2026",
    facts: {
      description: "View ofrendas created by local artists, offering perspectives on traditional and contemporary visual arts.",
      blurb: "See ofrendas made by local artists at King Library.",
    },
  },
  // The organizer moved this event to November 1 at ICC and requires advance
  // signup/payment. Its listener discount conflicts with its later fee text,
  // so leave the price unspecified rather than choosing one.
  // https://www.meetup.com/masalamic/events/316730245/
  // Evidence: docs/qa/2026-10-16-0307-fact-check.md.
  {
    date: "2026-11-01", url: "https://www.meetup.com/masalamic/events/316730245/",
    facts: {
      registration: "required",
      attendanceNote: "Advance signup and payment required; no children under 10. Check the organizer for singer availability and current fees.",
    },
  },
  // The organizer describes season-dependent restoration, not an October
  // promise of weed pulling. RSVP confirms the workday; first-timers need a
  // signed waiver. Evidence: docs/qa/2026-10-16-0307-fact-check.md.
  // https://www.meetup.com/california-native-plant-society-santa-clara-valley-chapter/events/316736813/
  {
    date: "2026-10-17", url: "https://www.meetup.com/california-native-plant-society-santa-clara-valley-chapter/events/316736813/",
    facts: {
      blurb: "Help restore habitat at Cataldi Park with the California Native Plant Society.",
      registration: "required",
      attendanceNote: "RSVP to confirm the workday and check updates Friday night. First-time volunteers must bring a signed waiver.",
    },
  },
  // This is an improv meetup led by a group member; the source does not
  // establish a spectator performance or audience-suggestion format.
  // https://www.meetup.com/southbayimprovfun/events/316792378/
  // Evidence: docs/qa/2026-10-16-0307-fact-check.md.
  {
    date: "2026-10-19", url: "https://www.meetup.com/southbayimprovfun/events/316792378/",
    facts: { blurb: "Join South Bay Improv Fun for an improv meetup at the Mountain View Community Center." },
  },
  // These first-party descriptions explicitly call the event free even
  // though Localist leaves `free` false and `ticket_cost` blank. Preserve
  // that evidence without treating unrelated free food or student perks as
  // admission. Evidence: docs/qa/2026-10-16-0307-fact-check.md.
  ...[
    ["2026-10-20", "humhonculturecon-movie-event-jai-bhim-2021"],
    ["2026-10-23", "2026-sjsu-responsible-innovation-in-ai-conference"],
  ].map(([date, slug]) => ({
    date, url: `https://events.sjsu.edu/event/${slug}`, facts: { cost: "free" },
  })),
  // Stanford organizes transportation, so this field trip retains its Palo
  // Alto departure bucket. Its destination's postal locality is San José.
  // https://events.stanford.edu/event/environmental-humanities-project-field-trip-reimagining-our-waterways-climate-and-art-symposium
  // Evidence: docs/qa/2026-10-15-2107-fact-check.md.
  {
    date: "2026-10-16", url: "https://events.stanford.edu/event/environmental-humanities-project-field-trip-reimagining-our-waterways-climate-and-art-symposium",
    facts: { venue: "San José Museum of Art", locality: "San José" },
  },
  // https://www.moah.org/moahevents/repair-cafe-of-silicon-valley-2
  // The detail page explicitly says FREE; the sparse listing defaulted to paid.
  // Evidence: docs/qa/2026-10-15-2107-fact-check.md.
  {
    date: "2026-11-08", url: "https://www.moah.org/moahevents/repair-cafe-of-silicon-valley-2",
    facts: {
      cost: "free",
      attendanceNote: "Limit two items per household. Check-in closes at 2:30 PM and may close earlier if capacity is reached.",
    },
  },
  // The 2026 Winter Festival program and its ticket seller supply admission
  // terms that are missing from the individual calendar pages.
  // https://www.gamblegarden.org/winter/winter-festival-2026/
  // https://events.humanitix.com/winter-festival-2026/tickets
  {
    date: "2026-12-03", url: "https://www.gamblegarden.org/event/opening-party/",
    facts: event => ({
      ...gambleGardenAdmissionFacts(event, "paid", "$100 general admission. $80 for Gamble Garden members."),
      audienceAge: "adult",
      kidFriendly: false,
    }),
    appendAttendanceNote: "Adults only.",
  },
  ...["2026-12-04", "2026-12-05"].map(date => ({
    date, url: `https://www.gamblegarden.org/event/holiday-marketplace/${date}/`,
    facts: event => ({
      ...gambleGardenAdmissionFacts(event, "low", "$10 admission covers both days. Free for children ages 12 and under."),
      kidFriendly: true,
      audienceAge: "all",
    }),
  })),
  {
    date: "2026-12-04", url: "https://www.gamblegarden.org/event/once-upon-a-garden/",
    facts: event => gambleGardenAdmissionFacts(event, "paid",
      "$45 general admission. $36 for Gamble Garden members. Free for children under 12 months."),
  },
  {
    dateFrom: "2026-12-04", dateThrough: "2026-12-05",
    matches: event => event.source === "Gamble Garden" && event.title === "Holiday Tea"
      && event.url?.startsWith(`https://www.gamblegarden.org/event/holiday-tea/${event.date}/`),
    facts: event => {
      const admission = gambleGardenAdmissionFacts(event, "paid", "$85 general admission. $68 for Gamble Garden members.");
      // Humanitix lists both Friday 1 PM tiers as sold out and both Saturday
      // 1 PM tiers as closed. Use the occurrence URL to distinguish the seats.
      if (event.url !== `https://www.gamblegarden.org/event/holiday-tea/${event.date}/3/`) {
        return { ...admission, registration: REGISTRATION_REQUIRED };
      }

      const friday = event.date === "2026-12-04";
      const note = friday
        ? "The 1 PM seating is sold out."
        : "Ticket sales for the 1 PM seating closed December 2 at 11:55 PM Pacific.";
      const attendanceNote = admission.attendanceNote ?? event.attendanceNote;
      return {
        ...admission,
        registration: friday ? REGISTRATION_FULL : REGISTRATION_CLOSED,
        attendanceNote: attendanceNote?.includes(note)
          ? attendanceNote
          : [attendanceNote, note].filter(Boolean).join(" "),
      };
    },
  },
  // The garden lists one price for the luncheon series. Its ticket seller
  // lists the December 11 seating as sold out and the other three as closed.
  // https://www.gamblegarden.org/luncheons/
  // https://events.humanitix.com/holiday-luncheon-2026-wednesday/tickets
  // https://events.humanitix.com/holiday-luncheon-2026-thursday/tickets
  // https://events.humanitix.com/holiday-luncheon-2026-friday/tickets
  // https://events.humanitix.com/holiday-luncheon-2026-saturday/tickets
  ...[
    ["2026-12-09", "wednesday", REGISTRATION_CLOSED],
    ["2026-12-10", "thursday", REGISTRATION_CLOSED],
    ["2026-12-11", "friday", REGISTRATION_FULL],
    ["2026-12-12", "saturday", REGISTRATION_CLOSED],
  ].map(([date, day, registration]) => ({
    date, url: `https://www.gamblegarden.org/event/holiday-luncheon-${day}/`,
    facts: event => ({
      ...gambleGardenAdmissionFacts(event, "paid", "$75 general admission. $60 for Gamble Garden members."),
      registration,
      ...(registration === REGISTRATION_CLOSED ? { registrationClosesBy: "2026-12-07T17:00:00.000Z" } : {}),
    }),
    appendAttendanceNote: registration === REGISTRATION_FULL
      ? "The ticket seller offers a waitlist."
      : "Online ticket sales ended December 7 at 9 AM Pacific.",
  })),
  // The garden gives the January 31 deadline and supplies list. Its embedded
  // ticket form gives both prices. Use the end of that Pacific day as a bound.
  // https://www.gamblegarden.org/event/valentines-florals/
  // https://events.humanitix.com/fall-in-love-with-florals-a-valentine-s-design-workshop/tickets
  {
    date: "2027-02-06",
    matches: event => event.url === "https://www.gamblegarden.org/event/valentines-florals/"
      && (!event.registrationClosesBy || event.registrationClosesBy === "2027-02-01T07:59:59.999Z"),
    facts: event => ({
      ...(!event.cost && gambleGardenAdmissionFacts(event, "paid", "$185 general admission. $148 for Gamble Garden members.")),
      registration: REGISTRATION_REQUIRED,
      registrationClosesBy: "2027-02-01T07:59:59.999Z",
    }),
    appendAttendanceNote: "Register by January 31. Bring floral clippers.",
  },
  // The garden's embedded ticket forms list both prices. Only the March 11
  // and 13 programs give advance signup deadlines. Keep those separate from
  // the ticket prices, and preserve any newer booking or pricing information.
  ...[
    {
      // https://events.humanitix.com/wearable-flowers-for-special-occasions/tickets
      date: "2027-03-06", time: "10:00 AM", slug: "wearable-flowers-workshop",
      price: "$100 general admission. $80 for Gamble Garden members.",
    },
    {
      // https://www.gamblegarden.org/event/sogetsu-ikebana/
      // https://events.humanitix.com/sogetsu-ikebana/tickets
      date: "2027-03-11", time: "6:30 PM", slug: "sogetsu-ikebana",
      price: "$100 general admission. $80 for Gamble Garden members.",
      deadline: "2027-03-09T03:00:00.000Z",
      note: "Registration closes March 8 at 7 PM. Check the garden's list of required vases, tools and supplies before class.",
    },
    {
      // https://www.gamblegarden.org/event/spring-floral-workshop/
      // https://events.humanitix.com/celebrate-spring-floral-workshop/tickets
      // Keep the organizer's midnight wording. The end of March 7 in
      // Pacific time is an upper bound, not a promise of availability.
      date: "2027-03-13", time: "2:00 PM", slug: "spring-floral-workshop",
      price: "$185 plus a $7.47 fee. Gamble Garden members pay $148 plus a $6.17 fee.",
      deadline: "2027-03-08T08:00:00.000Z",
      note: "Registration closes at midnight on Sunday, March 7. Bring floral clippers.",
    },
    {
      // https://www.gamblegarden.org/event/peony_arranging/
      // https://events.humanitix.com/seasonal-floral-creations-a-celebration-of-peonies/tickets
      date: "2027-04-11", time: "10:00 AM", slug: "peony_arranging",
      price: "$185 general admission. $148 for Gamble Garden members.",
      note: "Bring floral clippers.",
    },
  ].map(({ date, time, slug, price, deadline, note }) => ({
    date,
    matches: event => event.source === "Gamble Garden" && event.time === time && !event.virtual
      && event.url === `https://www.gamblegarden.org/event/${slug}/`
      && (!event.registrationClosesBy || event.registrationClosesBy === deadline)
      && event.registration !== REGISTRATION_NONE && !event.attendanceStatus,
    facts: event => ({
      ...(!event.cost && gambleGardenAdmissionFacts(event, "paid", price)),
      ...(deadline && { registration: REGISTRATION_REQUIRED, registrationClosesBy: deadline }),
    }),
    appendAttendanceNote: note,
  })),
  // Both workshop pages give a December 7 signup cutoff and specify the
  // audience and member price. Keep these facts tied to the exact sessions.
  // https://www.gamblegarden.org/event/wreath-making-workshop-thursday/
  // https://www.gamblegarden.org/event/wreath-making-workshop-saturday/
  ...[
    ["2026-12-10", "thursday"],
    ["2026-12-12", "saturday"],
  ].map(([date, day]) => ({
    date, url: `https://www.gamblegarden.org/event/wreath-making-workshop-${day}/`,
    facts: event => ({
      ...gambleGardenAdmissionFacts(event, "paid", "$185 general admission. $148 for Gamble Garden members."),
      registration: REGISTRATION_CLOSED,
      kidFriendly: false,
      sourceAudiences: ["Adults", "Teens"],
      audienceAge: "all",
    }),
    appendAttendanceNote: "For adults and teens. Bring floral clippers.",
  })),
  {
    // https://events.humanitix.com/rose-pruning-workshop-r9artly7/tickets
    date: "2026-12-12", url: "https://www.gamblegarden.org/event/rose-pruning-workshop/",
    facts: event => ({
      ...gambleGardenAdmissionFacts(event, "paid", "$40 general admission. $32 for Gamble Garden members."),
      registration: REGISTRATION_REQUIRED,
    }),
  },
  {
    // https://www.gamblegarden.org/event/watercolor/
    // https://events.humanitix.com/holiday-watercolor-botanical-cards-workshop/tickets
    date: "2026-12-15", url: "https://www.gamblegarden.org/event/watercolor/",
    facts: event => ({
      ...gambleGardenAdmissionFacts(event, "paid", "$90 general admission. $72 for Gamble Garden members."),
      registration: REGISTRATION_FULL,
      kidFriendly: false,
      sourceAudiences: ["Adults", "Teens"],
      audienceAge: "all",
    }),
    appendAttendanceNote: "Ages 13 and up.",
  },
  {
    // https://www.gamblegarden.org/event/decembertour/
    // https://events.humanitix.com/december-tour-of-elizabeth-gamble-house-and-garden-4qv56kq5
    date: "2026-12-15", url: "https://www.gamblegarden.org/event/decembertour/",
    facts: event => ({
      ...gambleGardenAdmissionFacts(event, "paid", "$15 for nonmember adults and $5 for nonmembers under 18. Free for Gamble Garden members."),
      registration: REGISTRATION_REQUIRED,
      venue: "Gamble Garden, Main House Front Steps",
    }),
    appendAttendanceNote: "Ages 10 and up.",
  },
  {
    date: "2026-12-05", title: /^History Park Heritage Holiday Tea$/i,
    venue: /^History Park(?:, Empire Fire House)?$/i,
    facts: HISTORY_PARK_HOLIDAY_TEA_FACTS,
  },
  // The retired December 10 slug came from an image filename. Give its
  // corrected snapshot the same booking link so it redirects to December 5.
  {
    date: "2026-12-10", id: "historysj-f6db24f857516c7b",
    facts: {
      ...HISTORY_PARK_HOLIDAY_TEA_FACTS,
      date: "2026-12-05", displayDate: "Sat, Dec 5",
    },
  },
  // This event's Squarespace location incorrectly says Palo Alto / 94301.
  // The bookstore's contact page confirms 1010 El Camino Real in Menlo Park,
  // 94025; the foundation's attendee FAQ also identifies its in-store venue.
  // Keep the established palo-alto coverage bucket for this border venue.
  // https://keplers.com/contact
  // https://www.keplers.org/attendee-faq
  // Evidence: docs/qa/2026-10-15-1707-fact-check.md.
  {
    date: "2026-10-24", url: "https://www.keplers.org/upcoming-events-internal/community-reads",
    facts: { address: "1010 El Camino Real, Menlo Park, CA 94025", locality: "Menlo Park" },
  },
  // NUMU's program details confirm Thursday, November 19, 11–11:45 AM,
  // free with registration. The newsletter's stale summer offset labeled its
  // midnight sentinel November 18, and omitted the required reservation.
  // https://www.numulosgatos.org/events/cassady
  // Evidence: docs/qa/2026-10-15-1507-fact-check.md.
  // NUMU misspells the speaker's surname; his own newspaper's notice of this
  // same talk identifies Dan Pulcrano. Correct source and cached copy alike.
  // https://losgatan.com/march-came-in-like-a-lamb-but-whats-next/
  // Evidence: docs/qa/2026-10-15-1607-fact-check.md.
  {
    date: "2026-11-19", url: "https://www.numulosgatos.org/events/cassady",
    facts: {
      displayDate: "Thu, Nov 19", time: "11:00 AM", endTime: "11:45 AM",
      cost: "free", registration: "required", attendanceNote: "Free with registration.",
    },
    copyReplacements: [[/\bDan Pulcano\b/g, "Dan Pulcrano"]],
  },
  // The companion October talk also requires registration; the newsletter
  // omitted that condition and its 11:45 AM closing time. Do not infer those
  // terms for other NUMU programs from their shared series title.
  // https://www.numulosgatos.org/events/canneries
  // Evidence: docs/qa/2026-10-15-1607-fact-check.md.
  {
    date: "2026-10-15", url: "https://www.numulosgatos.org/events/canneries",
    facts: {
      endTime: "11:45 AM", cost: "free", registration: "required", attendanceNote: "Free with registration.",
    },
  },
  // FOPAL's dated 2026 schedule says November 14–15; the library's external
  // Sunday listing incorrectly says November 8. Its Sunday hours agree with
  // FOPAL's sale information. Correct the date from the organizer's schedule,
  // not from recurrence arithmetic, and link that primary evidence.
  // https://www.fopal.org/2026-book-sale-dates
  // https://www.fopal.org/book-sale-info
  // Evidence: docs/qa/2026-10-15-1307-fact-check.md.
  {
    date: "2026-11-08", url: "https://paloalto.bibliocommons.com/events/69667a0394297d3600a4e8a0",
    facts: { date: "2026-11-15", displayDate: "Sun, Nov 15", url: "https://www.fopal.org/2026-book-sale-dates" },
  },
  // The library conflates Kepler's candidate sample with confirmed planets.
  // NASA's archive distinguishes 2,787 confirmed Kepler discoveries from the
  // larger candidate sample. Avoid both the conflation and a live count here.
  // https://exoplanetarchive.ipac.caltech.edu/docs/counts_detail.html
  // https://sccl.bibliocommons.com/events/6aa329f860748300382614b2
  // Evidence: docs/qa/2026-10-15-1307-fact-check.md.
  {
    date: "2026-10-15", url: "https://sccl.bibliocommons.com/events/6aa329f860748300382614b2",
    copyReplacements: [[/NASA['’]s Kepler mission discovered over 4,400 transiting planets around other stars, including over 700 systems with multiple planets\./gi, "NASA's Kepler mission identified thousands of planets and planet candidates around other stars, including multi-planet systems."]],
  },
  // The series names tech tutors, not librarians. Its cached blurb invented
  // the staff role; preserve the source's wording on the verified sessions.
  // https://sjpl.bibliocommons.com/events/68df10f9023ff328007ce8c8
  // Evidence: docs/qa/2026-10-15-1307-fact-check.md and
  // docs/qa/2026-10-20-1807-fact-check.md.
  ...[
    ["2026-10-15", "68df10f9023ff328007ce8c8"],
    ["2026-10-17", "68df10f9023ff328007ce8c9"],
    ["2026-10-24", "68df10f9023ff328007ce8cc"],
  ].map(([date, sourceId]) => ({
    date, url: `https://sjpl.bibliocommons.com/events/${sourceId}`,
    copyReplacements: [
      [/\bfrom a librarian at Willow Glen Library\b/gi, "from a tech tutor at Willow Glen Library"],
      [/\bwith library staff\b/gi, "with a tech tutor"],
    ],
  })),
  // The occurrence and explicit date list confirm October 20, the third
  // Tuesday. Omit the incompatible second-Tuesday clause; preserve signup,
  // caregiver participation, age limits, and every published series date.
  // https://sccl.bibliocommons.com/events/6a68e7ccf4e5db3d00c4dc6a
  // Evidence: docs/qa/2026-10-15-1207-fact-check.md.
  // The December occurrence repeats the same copy and explicitly lists the
  // September, October, and November exceptions.
  ...[
    ["2026-10-20", "6a68e7ccf4e5db3d00c4dc6a"],
    ["2026-12-08", "6a68e7ccf4e5db3d00c4dc6c"],
  ].map(([date, sourceId]) => ({
    date, url: `https://sccl.bibliocommons.com/events/${sourceId}`,
    copyReplacements: [
      [/\bJoin us every second Tuesday of the month\*? at Milpitas for our\b/gi, "Join us at Milpitas for our"],
      [/\s+on second Tuesdays(?=\.)/gi, ""],
    ],
  })),
  // The dated October sessions are October 21/22. October 21 is the third
  // Wednesday, so the shared fourth-Wednesday boilerplate conflicts with it.
  // Keep the explicit dates and omit the cadence rather than move a session.
  // Evidence: docs/qa/2026-10-15-1207-fact-check.md.
  ...[
    ["2026-10-21", "6a4c9f94541102b7fa8aea8d"],
    ["2026-10-22", "6a4c9f94541102b7fa8aea8e"],
  ].map(([date, sourceId]) => ({
    date, url: `https://sccl.bibliocommons.com/events/${sourceId}`,
    copyReplacements: [[/\bThe Milpitas Library Book Discussion Group meets on the 4th Wednesday morning and 4th Thursday evening of each month with the exception of November and December, when we will reschedule to accommodate holiday schedules\.\s*/gi, ""]],
  })),
  // The January 11 calendar slot ends at 1 PM. The description says 2 PM.
  // https://sccl.bibliocommons.com/events/6b11f54aad4af600f899ba74
  {
    date: "2027-01-11",
    url: "https://sccl.bibliocommons.com/events/6b11f54aad4af600f899ba74",
    aliasUrls: ["https://sccl.bibliocommons.com/v2/events/6b11f54aad4af600f899ba74"],
    copyReplacements: [
      [/Come join us from 10 am to 2 pm in the conference room; there are always extra seats!/gi, "Stop by the conference room. Extra seats are always available."],
      [/\bStop by the conference room from 10 am to 2 pm\./gi, "Stop by the conference room."],
    ],
  },
  // The October Cafecito occurrence is on the third Thursday, and its
  // Location is Technology Lab. The bilingual body repeats a second-Thursday
  // cadence and conference-room directions; omit those conflicting clauses.
  // https://losgatosca.libcal.com/event/16035613
  // Evidence: docs/qa/2026-10-15-1207-fact-check.md.
  {
    date: "2026-10-15", url: "https://losgatosca.libcal.com/event/16035613",
    copyReplacements: [
      [/\s+and meets on the 2nd Thursday of every month from 10[-–]11\s*AM in the library['’]s conference room \(1st Floor\)/gi, ""],
      [/\s+y se reúne el segundo jueves de cada mes de 10 a 11 a\.\s*m\.\s+en la sala de conferencias de la biblioteca \(primer piso\)/gi, ""],
      [/\bin the library['’]s first-floor conference room\b/gi, "at Los Gatos Library"],
    ],
  },
  // The library links its skating provider but reverses the words in its
  // name. The provider identifies itself as Skate Open Spaces.
  // https://paloalto.bibliocommons.com/events/6a873b1560ccaf01c01fb300
  // https://skateopenspaces.com/
  // Evidence: docs/qa/2026-10-15-1107-fact-check.md.
  {
    date: "2026-10-24", url: "https://paloalto.bibliocommons.com/events/6a873b1560ccaf01c01fb300",
    copyReplacements: [[/\bopen skate spaces\b/gi, "Skate Open Spaces"]],
  },
  // The October 18 occurrence explicitly substitutes For Goodness Snakes for
  // regular storytime; its shared series prose is not that day's program.
  // https://sjpl.bibliocommons.com/events/69fb8818703c33630025ded4
  // Evidence: docs/qa/2026-10-15-0707-fact-check.md.
  {
    date: "2026-10-18", url: "https://sjpl.bibliocommons.com/events/69fb8818703c33630025ded4",
    facts: {
      blurb: "For Goodness Snakes replaces the regular storytime at King Library; recommended for ages 0–8 with caregivers.",
    },
  },
  // Tully's Day 3/4 titles and SJPL's published five-session curriculum agree;
  // this occurrence's copied English/Spanish body still names Day 1's topic.
  // Remove those conflicting fragments rather than inventing session copy.
  // https://www.sjpl.org/news/esl-workforce-development-workshops/
  // Evidence: docs/qa/2026-10-15-0507-fact-check.md and
  // docs/qa/2026-10-20-1807-fact-check.md.
  ...[
    ["2026-10-15", "6aa1bf97101eb7003f2ec8f0"],
    ["2026-10-22", "6aa1bf97101eb7003f2ec8f1"],
  ].map(([date, sourceId]) => ({
    date, url: `https://sjpl.bibliocommons.com/events/${sourceId}`,
    aliasUrls: [`https://sjpl.bibliocommons.com/v2/events/${sourceId}`],
    copyReplacements: [
      [/\bWorkshop Topic:\s*Professional Introductions\s*&\s*My Skills\.?\s*/g, ""],
      [/\bTema del taller:\s*Presentaciones Profesionales y Mis Habilidades\.?\s*/g, ""],
    ],
  })),
  // The library gives no study for its population-wide hiring percentage.
  // Its body also says no registration while separate instructions request a
  // signup. Omit the statistic and disclose that conflict; retain the existing
  // conservative registration state rather than choosing an unsupported answer.
  // https://sjpl.bibliocommons.com/events/6a99d8351c197d11325d14f4
  // Evidence: docs/qa/2026-10-15-0507-fact-check.md.
  {
    date: "2026-10-15", url: "https://sjpl.bibliocommons.com/events/6a99d8351c197d11325d14f4",
    copyReplacements: [
      [/\bWhen it comes to job searching,\s*80% of the US population gets their job through someone they know[,.]\s*[Tt]his workshop\b/g, "This workshop"],
      [/\bNo Registration Required\./gi, "The library's description and signup instructions conflict; confirm registration requirements with the library."],
    ],
  },
  // SJPL's translated ticket-pickup sentence repeats "30 minutes" in Chinese.
  // English-only cleanup leaves the translated pickup clock's 30 attached
  // to the next sentence. ALL first-time participants must sign the waiver;
  // this is not a headcount. Protect the published fall series through its
  // final December 17 session, rather than repairing each Thursday anew.
  // https://sjpl.bibliocommons.com/events/6aa49028101eb7003f2f6dfd
  // Evidence: docs/qa/2026-10-15-0407-fact-check.md and
  // docs/qa/2026-10-21-1607-fact-check.md and
  // docs/qa/2026-10-26-1007-fact-check.md (October 29 source HTML).
  {
    dateFrom: "2026-10-15", dateThrough: "2026-12-17",
    matches: (event) => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\//.test(event.url || "")
      && /^Line Dancing for Beginners\s*\/\s*Improvers$/i.test(event.title || "")
      && event.venue === "Calabazas Library"
      && /\btickets will be available(?: at the desk)? 30 minutes in advance\b/i.test(event.description || ""),
    copyReplacements: [[/(advance\.|ticket\.)\s+30\s+(First-time participants will need to sign a waiver form\b)/gi, "$1 $2"]],
  },
  // The library's Frida screening body misspells Kahlo's husband's surname.
  // Museo Frida Kahlo's biography identifies Diego Rivera; keep the screening
  // date and the rest of the organizer's description.
  // https://www.museofridakahlo.org.mx/frida/?lang=en
  // Evidence: docs/qa/2026-10-15-0407-fact-check.md.
  {
    date: "2026-10-17", url: "https://sjpl.bibliocommons.com/events/6a945850be148200298b2c83",
    copyReplacements: [[/\bDiego River\b/g, "Diego Rivera"]],
  },
  // Hillview's body has "12:30 - 1:00 am", but this occurrence's structured
  // start/end are 12:30–13:30 and its final 30 minutes are Stay & Play.
  // Correct only the storytime meridiem, leaving the event's clocks intact.
  // https://sjpl.bibliocommons.com/events/6aa86a287825b4006406d77d
  // Evidence: docs/qa/2026-10-16-2107-fact-check.md.
  {
    date: "2026-10-18", url: "https://sjpl.bibliocommons.com/events/6aa86a287825b4006406d77d",
    copyReplacements: [[/\bStorytime:?\s+12:30\s*[-–—]\s*1:00\s+am\b/gi, "Storytime: 12:30 - 1:00 pm"]],
  },
  // JAMsj's companion Skate Day & Halloween listing explicitly calls this
  // same exhibition's October 31 opening a free family-friendly event.
  // https://www.jamsj.org/upcoming-events
  // Evidence: docs/qa/2026-10-15-0307-fact-check.md.
  {
    date: "2026-10-31", url: "https://www.jamsj.org/upcoming-events/judi-oyama",
    facts: { kidFriendly: true },
  },
  // Montalvo's ticket pages identify these as student/family programs. Goblins
  // charges $20 adult / $14 child including fees; calendar JSON-LD omits offers.
  // The mariachi page does not support an outdoor stage.
  // Evidence: docs/qa/2026-10-15-0207-fact-check.md.
  {
    date: "2026-10-15", url: "https://my.montalvoarts.org/overview/3064",
    facts: { kidFriendly: true },
  },
  {
    date: "2026-10-22", url: "https://my.montalvoarts.org/overview/3065",
    facts: {
      kidFriendly: true,
      blurb: "Hear Mariachi Viajero and Angeles Danzantes perform traditional Mexican music and dance at Montalvo Arts Center.",
    },
  },
  {
    date: "2026-10-25", url: "https://my.montalvoarts.org/3257/3258",
    facts: { cost: "paid", kidFriendly: true },
  },
  // The SCU listing itself has the wrong Election Day. California's official
  // calendar confirms November 3, 2026; preserve the roundtable's October date.
  // https://www.sos.ca.gov/elections/upcoming-elections/general-election-november-3-2026
  {
    date: "2026-10-20",
    url: "https://events.scu.edu/arts-and-sciences/event/517594-whats-on-silicon-valleys-ballot-a-roundtable-on",
    copyReplacements: [[/elections will close on November 2nd/gi, "Election Day is November 3, 2026"]],
  },
  // This online fair's organizer is SCU's School of Education and Counseling,
  // not its RSS venue, UC Santa Cruz. The source explicitly uses a
  // VirtualLocation and OnlineEventAttendanceMode. Keep the publisher's city
  // as metadata; online events have no physical destination.
  // Evidence: docs/qa/2026-10-22-1807-fact-check.md.
  {
    date: "2026-10-28",
    url: "https://events.scu.edu/school-of-education-and-counseling/event/517795-uc-santa-cruz-grad-fair",
    facts: {
      venue: "Online", address: "", city: "santa-clara", virtual: true,
      blurb: "Meet Santa Clara University's School of Education and Counseling Psychology admissions team online.",
    },
  },
  // Stanford describes a giveaway/swap with incidental music, not a concert.
  // Evidence: docs/qa/2026-10-22-1807-fact-check.md.
  {
    date: "2026-10-23",
    url: "https://events.stanford.edu/event/big-swap-game-day-edition-177",
    facts: { category: "community" },
  },
  // SCU's full Event JSON-LD says this session is via Zoom, with registration
  // required for its link. Its online_type field is empty and RSS has no body.
  // https://events.scu.edu/leavey-school-of-business/event/509849-job-search-series-2-resume-linkedin-and-practical
  {
    date: "2026-10-15",
    url: "https://events.scu.edu/leavey-school-of-business/event/509849-job-search-series-2-resume-linkedin-and-practical",
    facts: {
      venue: "Online", address: "", virtual: true,
      description: "Online workshop on resumes, LinkedIn profiles, and practical networking. Register to receive the Zoom link.",
    },
  },
  // Stanford's occurrence page explicitly says Virtual Event, General Public,
  // and free with a personal or Stanford Zoom login. The sparse feed's campus
  // fallback must not turn this into a physical visit. Only published dates.
  // https://events.stanford.edu/event/drupallers-drop-in-web-help-q1-fy2027
  ...["2026-10-15", "2026-11-19", "2026-12-17"].map((date) => ({
    date, url: "https://events.stanford.edu/event/drupallers-drop-in-web-help-q1-fy2027",
    facts: {
      category: "education", venue: "Online", address: "", virtual: true, cost: "free",
      description: DRUPALLERS_COPY,
      blurb: DRUPALLERS_COPY,
    },
  })),
  // The Heritage Theatre page supports Steve Perry solo work, not touring
  // with Journey's original lineup. Evidence: docs/qa/2026-10-14-late-fact-check.md.
  {
    id: "heritage-1e9b8b39407d8f09", date: "2027-02-19",
    url: "https://www.heritagetheatre.org/events/journey-usa-the-hits-of-journey",
    facts: { blurb: "Watch Journey USA perform the hits of Journey at Heritage Theatre." },
  },
  // Merry-Achi Christmas is the show; VBO names José Hernández and Sol de
  // México as the performers. Match the dated show even when VBO rotates its
  // session URL. Evidence: docs/qa/2026-10-14-late-fact-check.md.
  ...["2026-11-27", "2026-11-28"].map((date) => ({
    date, title: /^Hammer Presents Merry-Achi Christmas 2026$/i,
    venue: /^Hammer Theatre Center$/i,
    facts: MERRY_ACHI_COPY,
  })),
  // Ticketmaster's structured lineup spells these artists correctly while its
  // Event Info text contains typos. Correct only those strings so future
  // lineup changes remain intact. Evidence: docs/qa/2026-10-14-evening-fact-check.md.
  {
    id: "tm-G5vYZ_35P5NtU", date: "2026-11-20",
    url: "https://www.ticketmaster.com/who-want-the-smoke-san-jose-california-11-20-2026/event/1C006522E52E3A76",
    copyReplacements: [
      [/\bShorline Mafia\b/g, "Shoreline Mafia"],
      [/\bKamayiah\b/g, "Kamaiyah"],
      [/\bLinup\b/g, "Lineup"],
    ],
  },
  // These newsletters used the non-resolving stanfordlive.stanford.edu host.
  // Stanford's event pages also support a recital (no Grammy claim) and
  // Duane Forrest's acoustic reggae performance (not a staged biography).
  // Evidence: docs/qa/2026-10-11-fact-check.md.
  {
    date: "2026-10-11",
    title: /^Kronos Quartet with Mahsa and Marjan Vahdat/i, venue: /Bing Concert Hall/i,
    facts: { url: "https://events.stanford.edu/event/kronos-quartet-with-mahsa-and-marjan-vahdat-placeless" },
  },
  {
    date: "2026-11-11",
    url: "https://live.stanford.edu/events/26-27season/studio/bob-marley/",
    title: /^Bob Marley: How Reggae Changed the World/i, venue: /The Studio/i,
    facts: {
      url: "https://live.stanford.edu/events/26-27season/studio/bob-marley/",
      category: "music",
      description: "Duane Forrest performs acoustic versions of songs by Bob Marley and other reggae artists at The Studio.",
      blurb: "Hear Duane Forrest perform acoustic versions of songs by Bob Marley and other reggae artists.",
    },
  },
  {
    date: "2026-11-18",
    title: /^Rachel Willis-S[øo]rensen Vocal Recital/i, venue: /Bing Concert Hall/i,
    facts: {
      url: "https://live.stanford.edu/events/26-27season/bing-concert-hall/rachel-willis-sorensen/",
      description: "Soprano Rachel Willis-Sørensen performs a vocal recital with pianist Tamar Sanikidze.",
      blurb: "Hear soprano Rachel Willis-Sørensen in a vocal recital with pianist Tamar Sanikidze.",
    },
  },
  // Levi's dated event guide lists gates at 5:30 PM, not the newsletter's
  // 11:25 AM. Keep showtime distinct from entry and parking clocks.
  // Evidence: docs/qa/2026-10-11-fact-check.md.
  {
    date: "2026-10-11",
    title: /^Bruno Mars\b/i, venue: /Levi['’]?s Stadium/i,
    facts: {
      time: "7:00 PM", category: "music", cost: "paid",
      url: "https://levisstadium.com/event/bruno-mars-the-romantic-tour-october-11th/",
      description: "Bruno Mars performs The Romantic Tour at Levi's Stadium. The show starts at 7 PM; stadium gates open at 5:30 PM and parking opens at 4 PM.",
    },
  },
  // Stanford Live's October 10 page and AXS agree: parking 4 PM, gates 5 PM,
  // show 6 PM. Older newsletters had 7 PM or no time, and venue-page backfill
  // supplied an unrelated 4 PM time. Canonical facts let existing dedupe
  // collapse both rows. Evidence: docs/qa/2026-10-10-fact-check.md.
  {
    date: "2026-10-10",
    title: /^Taking Back Sunday\b/i, venue: /Frost Amphitheat(?:er|re)/i,
    facts: {
      title: "Taking Back Sunday with Thrice and Saves the Day",
      time: "6:00 PM", endTime: null,
      address: "351 Lasuen Street, Stanford, CA 94305",
      url: "https://live.stanford.edu/events/26-frost/taking-back-sunday/",
      cost: "paid",
      description: "Taking Back Sunday performs with Thrice and Saves the Day at Frost Amphitheater. The show starts at 6 PM; gates open at 5 PM and parking opens at 4 PM.",
      blurb: "Hear Taking Back Sunday with Thrice and Saves the Day at Frost Amphitheater.",
    },
  },
  {
    date: "2026-10-18",
    title: /^MUNA\b/i, venue: /Frost Amphitheat(?:er|re)/i,
    facts: {
      title: "MUNA Gets So Hot Tour",
      time: "7:00 PM", endTime: null, category: "music",
      address: "351 Lasuen Street, Stanford, CA 94305",
      url: "https://live.stanford.edu/events/26-frost/muna/",
      cost: "paid",
      description: "MUNA performs its Gets So Hot Tour with hemlocke springs at Frost Amphitheater. The show starts at 7 PM; gates open at 6 PM and parking opens at 5 PM.",
      blurb: "Hear MUNA on its Gets So Hot Tour with hemlocke springs at Frost Amphitheater.",
    },
  },
  // SVP's October 6 CORRECTION newsletter supersedes its October 5 notice:
  // the Senior Center chat is Friday, October 9, not Saturday, October 10.
  // Both first-party extraction records remain in inbound-events.json.
  // Evidence and record IDs: docs/qa/2026-10-09-fact-check.md.
  {
    id: "inbound-5f25d927141e66bc", date: "2026-10-10",
    title: /^Public Power Week Fireside Chat at Senior Center$/i,
    venue: /Santa Clara Senior Center/i,
    facts: { date: "2026-10-09", displayDate: "Fri, Oct 9", time: "10:00 AM", endTime: "12:00 PM" },
  },
  // October 4 fact-check: exact first-party dates/links, recorded in
  // docs/qa/2026-10-04-fact-check.md. Correct occurrence dates before filtering.
  {
    date: "2026-10-04",
    url: "https://www.campbellca.gov/597/Community-Garage-Sale",
    aliasUrls: ["http://www.campbellca.gov/597/Community-Garage-Sale"],
    facts: {
      date: "2026-10-03", displayDate: "Sat, Oct 3",
      time: "8:00 AM", endTime: "4:00 PM",
      url: "https://www.campbellca.gov/597/Community-Garage-Sale",
    },
  },
  {
    id: "inbound-780560b96929bcbc", date: "2026-10-17",
    title: /all greg['’]?s kids come home/i, venue: /the studio/i,
    facts: {
      title: "All Greg's Kids Come Home - Staged Reading",
      url: "https://live.stanford.edu/events/26-27season/studio/chinaka-hodge/",
      category: "arts", kidFriendly: false,
      description: "A staged reading of Chinaka Hodge's play All Greg's Kids Come Home, exploring the hidden systems behind a hyper-capable family's public facade.",
    },
  },
  {
    id: "inbound-34f99c30f80b4fe9", date: "2026-10-03",
    title: /preparing your fruit trees for winter/i, venue: /saratoga heritage orchard/i,
    facts: {
      url: "https://www.saratoga.ca.us/CivicSend/ViewMessage/message/301201",
      cost: "free", registration: "required",
    },
  },
  {
    id: "inbound-1fb1fb86591a2a03", date: "2026-10-03",
    title: /downtown palo alto farmers['’]? market/i, venue: /gilman street/i,
    facts: { url: "https://www.pafarmersmarket.org/home" },
  },
  // October 3 fact-check: dated first-party performance pages, documented in
  // docs/qa/2026-10-03-fact-check.md. Never use lobby/doors times as showtimes.
  {
    id: "inbound-f4a4b72dea6f0e4f", date: "2027-02-24",
    title: /rihab chaieb/i, venue: /bing concert hall/i,
    facts: {
      url: "https://live.stanford.edu/events/26-27season/bing-concert-hall/rihab-chaieb-nomad-the-eternal-wanderer/",
      description: "Mezzo-soprano Rihab Chaieb performs a vocal recital with pianist Ammiel Bushakevitz, featuring songs about wandering and belonging.",
      blurb: "Hear mezzo-soprano Rihab Chaieb in a vocal recital with pianist Ammiel Bushakevitz.",
    },
  },
  {
    id: "inbound-1587f50df9527856", date: "2027-03-10",
    title: /jaemin han cello recital/i, venue: /bing concert hall/i,
    facts: {
      time: "7:30 PM",
      url: "https://live.stanford.edu/events/26-27season/bing-concert-hall/jaemin-han-cello-recital/",
    },
  },
  {
    id: "inbound-dc74287346b53e2c", date: "2027-02-07",
    title: /^taimane$/i, venue: /heritage theatre/i,
    facts: { time: "7:30 PM", url: "https://www.heritagetheatre.org/2026-2027-season-of-shows" },
  },
  {
    id: "inbound-7fcc5c68692b8e3f", date: "2027-02-04",
    title: /renée qin and ania filochow/i, venue: /the studio/i,
    facts: { title: "Renée Qin and Ania Filochowska: The World We Speak Into Being" },
  },
  {
    id: "inbound-6ae1a3f06f4a40b4", date: "2027-03-03",
    title: /300 paintings.*sam kissajukian/i, venue: /the studio/i,
    facts: {
      url: "https://live.stanford.edu/events/26-27season/studio/300-paintings/",
      description: "Sam Kissajukian performs a comedy show drawing on his experience creating 300 paintings and exploring art, mental health, and creativity.",
      blurb: "Watch Sam Kissajukian perform 300 Paintings, a show about art, mental health, and creativity.",
    },
  },
  {
    id: "inbound-ea1ef0ed5c36abf4", date: "2027-02-21",
    title: /^international guitar night$/i, venue: /bing concert hall/i,
    facts: { url: "https://live.stanford.edu/events/26-27season/bing-concert-hall/international-guitar-night/" },
  },
  // These November/December newsletter timestamps used July's -07 offset,
  // which would render 6 PM. The city/performer calendars confirm 7 PM starts.
  {
    date: "2026-11-17", title: /toast.*best of bread/i, venue: /heritage theatre/i,
    facts: { time: "7:00 PM" },
  },
  {
    date: "2026-11-19", title: /world ballet company.*swan lake/i, venue: /heritage theatre/i,
    facts: { time: "7:00 PM" },
  },
  {
    date: "2026-11-20", title: /harriet.*trying to get the feeling again/i, venue: /heritage theatre/i,
    facts: { time: "7:00 PM" },
  },
  {
    date: "2026-12-16", title: /world ballet company.*nutcracker/i, venue: /heritage theatre/i,
    facts: { time: "7:00 PM" },
  },
  // October 2 URL follow-up: the organizer's own product page confirms the
  // dated session and says Sold out. Do not promote it as bookable.
  // Evidence: docs/qa/2026-10-02-growth-followup.md.
  {
    id: "inbound-b451c136762c2e2c",
    date: "2026-10-17",
    url: "https://bagi.org/products/diy-alebrije-dia-de-los-muertos-edition",
    facts: { endTime: "3:30 PM", registration: REGISTRATION_FULL },
  },
  {
    id: "sjpl-6a7bc1324cb69d003e203e28",
    date: "2026-09-06",
    url: "https://sjpl.bibliocommons.com/events/6a7bc1324cb69d003e203e28",
    facts: {
      time: "2:00 PM",
      endTime: "3:30 PM",
      sourceAudiences: ["Kids, ages 5-10"],
      audienceAge: "kids",
      kidFriendly: true,
      description: `Build and race two balloon-powered cars in Berryessa Library’s Community Room. Recommended for elementary students ages 5–10. ${DERBY_ATTENDANCE}`,
      blurb: "Build and race balloon-powered cars, recommended for ages 5–10.",
      attendanceNote: DERBY_ATTENDANCE,
      attendanceStatus: "needs-confirmation",
    },
  },
  {
    id: "cbdd438d7fbe",
    date: "2026-09-06",
    url: "https://losgatosca.libcal.com/event/17096186",
    facts: {
      sourceAudiences: ["Adults"],
      audienceAge: "adult",
      kidFriendly: false,
      description: "Training for adults in the Los Gatos Library Lobby, 4–5 PM, on recognizing an opioid overdose and using Narcan.",
      blurb: "Adults can learn to recognize an opioid overdose and use Narcan in the library lobby.",
    },
  },
  {
    id: "sanjosetheaters-eb92ddeb3f824327",
    date: "2026-09-05",
    title: /grupo duelo/i,
    venue: /san jose civic/i,
    facts: {
      description: "Óscar Iván Treviño and Grupo Duelo bring their norteño music to San Jose Civic on the Gravedad Tour 2026.",
      blurb: "Hear Óscar Iván Treviño and Grupo Duelo perform norteño music at San Jose Civic.",
    },
  },
  {
    id: "tm-Z7r9jZ1A7x78x",
    date: "2026-09-05",
    title: /lost 80['’]?s live/i,
    venue: /mountain winery/i,
    facts: {
      description: "Lost 80s Live features original vocalists or members, including Oingo Boingo Former Members, The Vapors, China Crisis, Big Country, B-Movie, Katrina, Icicle Works and Musical Youth. Show at 6 PM; doors at 4 PM.",
      blurb: "Hear Oingo Boingo Former Members, The Vapors, China Crisis and more at Lost 80s Live.",
      url: "https://lost80slive.com/event/mwc09052026/",
      time: "6:00 PM",
    },
  },
  {
    id: "sjpl-6a5280ebe564853d00fd6ea4",
    date: "2026-09-05",
    title: /pawsitive learning with town cats/i,
    venue: /vineland library/i,
    facts: {
      description: "Learn responsible cat care with Town Cats at Vineland Library, 2–3 PM. Recommended for ages 5+. Space is limited; tickets are available at the Information Desk starting at 1 PM.",
      blurb: "Learn cat care with Town Cats; pick up a ticket at Vineland Library’s Information Desk starting at 1 PM.",
      attendanceNote: "Recommended for ages 5+. Limited space; in-person ticket pickup at the Information Desk starts at 1 PM for the 2–3 PM program.",
    },
  },
  // 2026-09-08 issue QA. Broadway San Jose's own show page lists Family Night
  // on Broadway as Wednesday, September 9 only, with the free 6:00–7:15 PM
  // pre-show activities open to that performance's ticketholders. The inbound
  // City Newsletter record carried that sentence on the Sept 8 opening night,
  // so the blurb (and the issue's field guide) promised families a pre-show
  // that does not happen until the following evening.
  // Evidence: docs/qa/2026-09-08-newsletter.md
  {
    id: "inbound-b60351612d66d165",
    date: "2026-09-08",
    facts: {
      description: "Disney's first North American touring production of the beloved musical in over 25 years, featuring members of the original creative team. Broadway San Jose's run at the San Jose Center for the Performing Arts opens Tuesday, September 8 at 7:30 PM and plays through Sunday, September 13.",
      blurb: "See Disney's touring Beauty and the Beast open its San Jose run at the Center for the Performing Arts.",
    },
  },
  // The same fact belongs on the night it actually happens. Sept 9 is both the
  // closed-caption performance and Family Night on Broadway.
  {
    id: "tm-G5vYZ_1p2R16z",
    date: "2026-09-09",
    facts: {
      description: "Disney's touring Beauty and the Beast at the San Jose Center for the Performing Arts. This is Family Night on Broadway: all ticketholders for the 7:30 PM performance are invited to free pre-show activities from 6:00 PM to 7:15 PM. The performance is closed captioned.",
      blurb: "Catch Beauty and the Beast on Family Night, with free pre-show activities from 6 PM and closed captions during the show.",
    },
  },
  // Mountain View's Community Preservation Lab is an appointment service, not a
  // walk-in: the library's own page requires registration for a 90-minute
  // scanning slot and caps it at one per household per week. The libcal ingest
  // path set no registration state, so the record read as a walk-up and was
  // promoted to the Sept 8 afternoon plan card telling readers to just bring
  // their photos. "appointment-only" restores the existing advance-registration
  // gate, which keeps it in the listings with an "Appointment required" tag.
  //
  // registrationFromLibCal (eventFilters.mjs) now derives that state at ingest
  // for every LibCal event, so this `registration` is a floor rather than the
  // mechanism. The other two facts are NOT redundant: libraryEventDetails
  // builds attendanceNote only from ticket/first-come/limited-space phrasing,
  // which this description does not use, and the blurb is not derivable at all.
  {
    id: "d610aa488850",
    date: "2026-09-08",
    url: "https://mountainview.libcal.com/event/17319757",
    facts: {
      registration: REGISTRATION_APPOINTMENT,
      attendanceNote: "Registration is required. Sessions are 90 minutes and limited to one per household per week; September 8 slots are 1:00–2:30 PM and 3:00–4:30 PM in the History Center.",
      blurb: "Book a 90-minute appointment to digitize your own photos and documents with staff help at the History Center.",
    },
  },
  // Craft Tuesdays & Thursdays runs a different craft each session, and the
  // library lists the whole schedule on every occurrence. The cached blurb
  // summarised the series, so it advertised crafts that had already happened
  // (cactus characters Sept 1, beaded insects Sept 3) instead of the one a
  // reader would actually make that afternoon.
  {
    id: "sjpl-6a945a62be148200298b2cfb",
    date: "2026-09-08",
    facts: {
      blurb: "Make washi tape bookmarks at this week's drop-in craft session; supplies are limited, first come, first served.",
    },
  },
  {
    id: "sjpl-6a945a62be148200298b2cfc",
    date: "2026-09-10",
    facts: {
      blurb: "Make bug headbands at this week's drop-in craft session; supplies are limited, first come, first served.",
    },
  },
  // Stanford Music lists this percussion performance at Dinkelspiel Auditorium.
  // https://music.stanford.edu/events/stanford-percussion-ensemble-2
  {
    date: "2026-11-30",
    url: "https://events.stanford.edu/event/stanford-percussion-ensemble-fall26",
    facts: { category: "music" },
    copyReplacements: [
      [/\bDinkelpsiel Auditorium\b/gi, "Dinkelspiel Auditorium"],
      [/\bAdmission: Free\.\./i, "Admission is free."],
    ],
  },
  // Stanford's public calendar labels the webinar free and links its signup.
  {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/coalition-impossible-inside-the-race-to-form-israels-next-government",
    facts: { cost: "free" },
    appendAttendanceNote: "Use the Register link on Stanford's event page to sign up for the webinar.",
  },
  // The organizer offers separate signups for CEMEX Auditorium and Zoom.
  // https://historicalsociety.stanford.edu/chinese-railroad-workers
  {
    date: "2026-12-08",
    url: "https://events.stanford.edu/event/chinese-railroad-workers",
    facts: event => ({
      onlineUrl: event.onlineUrl || "https://forms.gle/cvWNJZT3um7gfhuy5",
    }),
    appendAttendanceNote: "Use the Stanford Historical Society's event listing to register for in-person or Zoom attendance.",
  },
  // The event page lists free admission despite Localist's unset free flag.
  // Stanford requests registration and locates the event in the Bender Room.
  {
    date: "2026-12-08",
    url: "https://events.stanford.edu/event/2026-saroyan-prize",
    facts: event => ({ cost: event.cost ?? "free" }),
    appendAttendanceNote: "Bender Room, fifth floor. Stanford asks attendees to register through the event page.",
  },
  // Stanford's dated event page gives the room and Zoom registration link.
  // The department confirms that the series welcomes the public.
  // https://med.stanford.edu/pediatrics/education/grandrounds.html
  {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/copy-of-pediatric-grand-rounds-cme-crystalloid-fluid-resuscitation-in-pediatric-sepsis-lessons-from-the-prompt-bolus-trial",
    facts: { onlineUrl: "https://stanford.zoom.us/webinar/register/WN_ge1cOBM2SruSofrnUbPa6Q" },
    appendAttendanceNote: "The public can attend in the Grand Rounds Room or register through Stanford's event page to join by Zoom.",
    copyReplacements: [[/\bprompt bolus(?= trial\b)/gi, "PROMPT BOLUS"]],
  },
  // Stanford's public RSVP says all are welcome and drop-ins depend on space.
  // https://events.stanford.edu/event/learn-about-consent-communication-coco-free-boba
  {
    date: "2026-11-30",
    matches: event => event.url === "https://events.stanford.edu/event/learn-about-consent-communication-coco-free-boba"
      && (event.registration == null || event.registration === REGISTRATION_NONE),
    appendAttendanceNote: "RSVP is optional. Drop-ins are welcome if space is available.",
  },
  // The library's exact TeenHQ listing gives an earlier, in-person sign-up.
  // https://sjpl.bibliocommons.com/v2/events/6927797a0886c5530056c25c
  {
    date: "2026-12-02",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6927797a0886c5530056c25c\/?$/.test(event.url || "")
      && /\b(?:in-person sign[- ]up starts|pre-registration is now in-person, beginning) at 3:45\s*p\.?m\b/i.test(event.description || "")
      && /\bthe first five teens are guaranteed (?:a spot|space)\b/i.test(event.description || ""),
    appendAttendanceNote: "In-person sign-up starts at 3:45 p.m. on the day of the event. The first five teens are guaranteed a spot.",
  },
  // The same event page requires registration in its booking panel and allows
  // drop-ins in its description. Keep both facts and withhold recommendations.
  // https://sjpl.bibliocommons.com/v2/events/6946e842c967cb41207dc53f
  {
    date: "2026-12-02",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6946e842c967cb41207dc53f\/?$/.test(event.url || "")
      && event.registration === REGISTRATION_REQUIRED
      && [event.description, event.attendanceNote].some(copy => DROP_IN_SIGNUP_PRIORITY.test(copy || "")),
    facts: event => ({
      registration: null,
      ...(event.registrationClosesBy ? { registrationClosesBy: null } : {}),
      attendanceStatus: "needs-confirmation",
      attendanceNote: event.attendanceNote?.replace(DROP_IN_SIGNUP_PRIORITY, EDUCATIONAL_PARK_SIGNUP_NOTE),
    }),
    copyReplacements: [[DROP_IN_SIGNUP_PRIORITY, EDUCATIONAL_PARK_SIGNUP_NOTE]],
    appendAttendanceNote: EDUCATIONAL_PARK_SIGNUP_NOTE,
  },
  // The January 2 listing gives different signup instructions in the
  // booking panel and event description.
  // https://sjpl.bibliocommons.com/v2/events/6b0e1a1cf73c4c0284f3ca0a
  {
    date: "2027-01-02",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6b0e1a1cf73c4c0284f3ca0a\/?$/.test(event.url || "")
      && event.registration === REGISTRATION_REQUIRED
      && [event.description, event.attendanceNote].some(copy => DROP_IN_SIGNUP_PRIORITY.test(copy || "")),
    facts: event => ({
      registration: null,
      ...(event.registrationClosesBy ? { registrationClosesBy: null } : {}),
      attendanceStatus: "needs-confirmation",
      attendanceNote: event.attendanceNote?.replace(DROP_IN_SIGNUP_PRIORITY, ALMADEN_VOLUNTEER_SIGNUP_NOTE),
    }),
    copyReplacements: [[DROP_IN_SIGNUP_PRIORITY, ALMADEN_VOLUNTEER_SIGNUP_NOTE]],
    appendAttendanceNote: ALMADEN_VOLUNTEER_SIGNUP_NOTE,
  },
  // Seven Trees lists required signup in its booking panel but recommends it
  // for a guaranteed spot in the event description.
  // https://sjpl.bibliocommons.com/v2/events/6b04909ff018c30033450dca
  {
    date: "2026-12-02",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6b04909ff018c30033450dca\/?$/.test(event.url || "")
      && event.registration === REGISTRATION_REQUIRED
      && /\bregistration is recommended for a guaranteed spot\b/i.test(event.description || ""),
    facts: {
      registration: null,
      registrationClosesBy: null,
      attendanceStatus: "needs-confirmation",
    },
    appendAttendanceNote: "The library's booking panel requires registration. The description recommends it to reserve a spot. Check with Seven Trees Library before dropping in.",
  },
  // Mt. Pleasant's date-only feed runs through Christmas. The text and
  // calendar disagree on the first day, so omit that claim from the copy.
  // https://sjpl.bibliocommons.com/events/6903916104e183f660372be0
  // https://www.sjpl.org/locations/mt-pleasant/
  {
    dateFrom: "2026-12-12",
    dateThrough: "2026-12-25",
    matches: event => event.ongoing && !event.virtual && !event.time && event.endDate === "2026-12-25"
      && MT_PLEASANT_SANTA.test(event.url),
    facts: { endDate: "2026-12-23" },
    copyReplacements: [
      [/Children are invited to write a letter to Santa starting on December 1st at the Mt\.? Pleasant Library\. Paper, envelopes, and a mailbox will be available for children to write and mail letters\./i,
        "Mt. Pleasant Library provides paper, envelopes, and a mailbox for sending letters."],
      [/Starting December 1, (?=Mt\. Pleasant Library provides paper, envelopes, and a mailbox)/, ""],
    ],
    appendAttendanceNote: "Drop off letters during library hours through December 23. Mt. Pleasant Library is closed Sundays and December 24 and 25.",
  },
  // The listing runs through Christmas, but the branch is closed both
  // December 24 and 25. Keep the last date when letters can be dropped off.
  // https://sjpl.bibliocommons.com/v2/events/6b1b0c92821b6e002c1188e5
  // https://www.sjpl.org/locations/seven-trees/
  {
    dateFrom: "2026-12-09",
    dateThrough: "2026-12-25",
    matches: event => event.ongoing && event.endDate === "2026-12-25"
      && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6b1b0c92821b6e002c1188e5\/?$/.test(event.url || ""),
    facts: { endDate: "2026-12-23" },
    copyReplacements: [[/\bSanta Clause\b/g, "Santa Claus"], [/\bSanta stationary\b/g, "Santa stationery"]],
    appendAttendanceNote: "Drop off letters during library hours. Seven Trees Library is closed December 24 and 25.",
  },
  // The December 3 signup panel conflicts with the library's description.
  // https://sjpl.bibliocommons.com/v2/events/6a02181d43b41b3d0065b7ee
  {
    date: "2026-12-03",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a02181d43b41b3d0065b7ee\/?$/.test(event.url || "")
      && event.time === "10:00 AM" && /\bfrom 10:30[-–]11:30 a\.m\./i.test(event.description || "")
      && event.registration === REGISTRATION_REQUIRED && /\bNo registration required\./i.test(event.description || ""),
    facts: { registration: null, registrationClosesBy: null, attendanceStatus: "needs-confirmation" },
    copyReplacements: [
      [/\s+from 10:30[-–]11:30 a\.m\.(?= in Group Study Room B)/i, ""],
      [/\s*\bNo registration required\./gi, ""],
    ],
    appendAttendanceNote: "The calendar lists a 10 AM start. The description says 10:30 AM and says signup is optional. The booking panel requires registration. Confirm the start time and signup with Cambrian Library.",
  },
  // Seven Trees allows space-available drop-ins while the booking panel
  // independently reports the current registration state.
  // https://sjpl.bibliocommons.com/v2/events/6a3dafd3c52cdc3600eceb79
  {
    date: "2026-12-10",
    url: "https://sjpl.bibliocommons.com/events/6a3dafd3c52cdc3600eceb79",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6a3dafd3c52cdc3600eceb79"],
    facts: ({ description, attendanceNote }) => {
      if (!MAHJONG_DROP_INS.test(description || "")
          || attendanceNote?.includes(MAHJONG_DROP_IN_NOTE)) return {};
      return { attendanceNote: [attendanceNote, MAHJONG_DROP_IN_NOTE].filter(Boolean).join(" ") };
    },
    copyReplacements: [
      MAHJONG_HEALTH_COPY,
      [/\bOnline registration is full\. (?=The library allows drop-ins if space is available\.)/g, ""],
    ],
  },
  // Cambrian's public event copy and embedded signup instructions give two
  // different ticket pickup times for the same storytime.
  // https://sjpl.bibliocommons.com/v2/events/6a74e3dd88e9bf2800360534
  {
    date: "2026-12-03",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a74e3dd88e9bf2800360534\/?$/.test(event.url || "")
      && STORYTIME_OPENING_TICKETS.test(event.description || "")
      && STORYTIME_EARLY_TICKETS.test(event.attendanceNote || ""),
    facts: { attendanceStatus: "needs-confirmation" },
    copyReplacements: [[STORYTIME_OPENING_TICKETS, ""], [STORYTIME_EARLY_TICKETS, ""]],
    appendAttendanceNote: "Cambrian Library's event page gives two times for ticket pickup. Its description says pickup starts when the branch opens. Its signup instructions say 30 minutes before storytime. Confirm the pickup time with the library.",
  },
  // The December 16 page gives a 10 AM opening for the 11 AM storytime.
  // Its embedded registration instructions instead say 30 minutes before.
  // https://sjpl.bibliocommons.com/v2/events/695477f8cba30d92b60b3b81
  {
    date: "2026-12-16",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/695477f8cba30d92b60b3b81\/?$/.test(event.url || "")
      && event.time === "11:00 AM"
      && STORYTIME_OPENING_TICKETS.test(event.description || "")
      && STORYTIME_EARLY_TICKETS.test(event.attendanceNote || ""),
    facts: { attendanceStatus: "needs-confirmation" },
    copyReplacements: [[STORYTIME_OPENING_TICKETS, ""], [STORYTIME_EARLY_TICKETS, ""]],
    appendAttendanceNote: "The description says ticket pickup starts when the library opens. The signup instructions say 30 minutes before storytime. Confirm the pickup time with Pearl Avenue Library.",
  },
  // Pearl Avenue's public event page gives only the branch opening time.
  {
    date: "2026-12-09",
    url: "https://sjpl.bibliocommons.com/events/695477f8cba30d92b60b3b80",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/695477f8cba30d92b60b3b80"],
    copyReplacements: [
      [STORYTIME_EARLY_TICKETS, ""],
      [/\bwhen the (?:branch|library) opens\./i, "when the library opens at 10 AM."],
    ],
  },
  // Stanford's exact event page lists free admission and the organizer's
  // linked registration page asks guests to sign up.
  // https://luma.com/0t3yacc7
  {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/big-earth-hackathon-project-expo",
    facts: { cost: "free", registration: REGISTRATION_REQUIRED },
    appendAttendanceNote: "Register through Stanford's event page.",
  },
  // Only the December 9 occurrence has conflicting end times. Its stale
  // time also appears in the other four Rinconada descriptions.
  // https://paloalto.bibliocommons.com/v2/events/6b0c72b0c3c08a0033684e7c
  ...[
    ["07", "6b0c72586c2ff6003a1165fe"],
    ["09", "6b0c72b0c3c08a0033684e7c"],
    ["11", "6b0c737c7716d90049f0fd25"],
    ["12", "6b0c73c6d1d542002cca12ba"],
    ["13", "6b0c74156c2ff6003a1166d2"],
  ].map(([day, id]) => ({
    date: `2026-12-${day}`,
    matches: event => [`https://paloalto.bibliocommons.com/events/${id}`, `https://paloalto.bibliocommons.com/v2/events/${id}`].includes(event.url)
      && RINCONADA_STUDY_END.test(event.description || "")
      && (day !== "09" || event.endTime === "5:45 PM"),
    ...(day === "09" ? {
      facts: { endTime: null, attendanceStatus: "needs-confirmation" },
      appendAttendanceNote: "The calendar gives a 5:45 PM end time. The description gives 8:55 PM. Confirm the end time with Rinconada Library.",
    } : {}),
    copyReplacements: RINCONADA_STUDY_COPY,
  })),
  // The venue advertises $37.17, and TicketWeb lists $107.72 for VIP booth
  // seating. Omit that rate in both the old rounded and current exact feeds.
  // https://improv.com/sanjose/event/danny%2Bgonzalez%2B%26%2Bfriends/14294084/
  // https://www.ticketweb.com/event/danny-gonzalez-friends-san-jose-improv-tickets/14294074?REFID=sanjoseWP&pl=sanjoseimprov
  ...[["05", "14294084"], ["06", "14294074"]].map(([day, id]) => ({
    date: `2027-02-${day}`,
    url: `https://www.ticketweb.com/event/danny-gonzalez-friends-san-jose-improv-tickets/${id}`,
    facts: event => ["From $108", "From $107.72"].includes(event.costNote) ? { costNote: undefined } : {},
  })),
  // The calendar and the seminar organizer give different eligibility rules.
  // https://cpmh.stanford.edu/seminar-series
  {
    date: "2026-12-01",
    url: "https://events.stanford.edu/event/cpmh-seminar-series-cutting-edge-advances-towards-personalized-mental-health",
    facts: {
      attendanceStatus: "needs-confirmation",
      blurb: "Columbia University researcher Alexander Nectow discusses heart–brain interactions and cardiovascular dysfunction.",
    },
    appendAttendanceNote: "Stanford's calendar lists this talk as open to everyone. The host describes the series as for Stanford research members, students, and affiliates. Confirm eligibility with the host before registering.",
  },
  // Sunnyvale Public Library's December 15 bulletin expressly limits the
  // readiness workshop to adults, even though its subject is kindergarten.
  {
    date: "2026-12-16", url: "https://sunnyvale.libcal.com/event/12716335",
    facts: { category: "education", kidFriendly: false, audienceAge: "adult" },
    appendAttendanceNote: "Adults only.",
  },
  // The 105-minute film is listed from 8 AM to 4:30 PM. The branch opens
  // at 10 AM on Saturdays. Leave a corrected source clock alone.
  // https://www.sjpl.org/locations/joyce-ellington/
  {
    date: "2026-12-19",
    url: "https://sjpl.bibliocommons.com/events/6ada5bb7de300e00451c288c",
    aliasUrls: ["https://sjpl.bibliocommons.com/v2/events/6ada5bb7de300e00451c288c"],
    facts: event => ({
      category: "arts",
      ...(event.time === "8:00 AM" ? {
        time: null, endTime: null, attendanceStatus: "needs-confirmation",
        attendanceNote: "The listed start precedes the branch's Saturday opening. Confirm the screening time with Joyce Ellington Library.",
      } : {}),
    }),
    copyReplacements: [[/\s*Learn more about the move on IMBD\./i, ""]],
  },
  // Joyce Ellington's calendar ends five minutes into the separate play
  // session. Retain both source clocks while the discrepancy persists.
  // https://sjpl.bibliocommons.com/v2/events/6ac02753de300e004517d2ac
  {
    date: "2026-12-18",
    matches: event => /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6ac02753de300e004517d2ac\/?$/.test(event.url || "")
      && event.time === "12:15 PM" && event.endTime === "12:45 PM"
      && /Lapsit Storytime(?::| runs from)? 12:15 to 12:40 p\.?m\.?[.;]? Stay & Play(?::| runs from)? 12:40 p\.?m\.? to 1:15 p\.?m\b/i.test(event.description || ""),
    facts: ({ attendanceNote }) => ({
      attendanceStatus: "needs-confirmation",
      attendanceNote: attendanceNote?.replace(
        "The library calendar lists a 12:45 PM end time. The program lists storytime until 12:40 PM and Stay & Play until 1:15 PM. Confirm the finish with Joyce Ellington Library.",
        JOYCE_ELLINGTON_LAPSIT_NOTE,
      ),
    }),
    appendAttendanceNote: JOYCE_ELLINGTON_LAPSIT_NOTE,
  },
  // The dated cancellation supersedes the signup deadline. Both retired
  // URLs must point to the library notice without retaining the old invitation.
  {
    date: "2026-12-16",
    matches: event => event.id === "inbound-bf7cb6dfe4a6b08e" && event.venue === "Campbell Library",
    url: "https://sccl.bibliocommons.com/v2/events/6b0b12b6be13a7003363d0d4",
    aliasUrls: ["https://sccl.bibliocommons.com/events/6b0b12b6be13a7003363d0d4"],
    facts: {
      eventStatus: "EventCancelled",
      url: "https://sccl.bibliocommons.com/v2/events/6b0b12b6be13a7003363d0d4",
      registration: null, registrationClosesBy: null, attendanceNote: null, cost: null,
      description: "Campbell Library canceled the December 16 wrapping paper workshop.",
      blurb: "Campbell Library canceled the December 16 wrapping paper workshop.",
    },
  },
  // The museum's December pages link to these booking IDs and give the
  // admission terms. Keep the venue's public details when a newsletter
  // extraction uses the checkout link instead.
  {
    date: "2026-12-09",
    url: "https://sjmusart.org/programs-at-sjma/walk-with-a-naturalist",
    aliasUrls: [
      "https://sjmusart.org/walk-naturalist-december-2026",
      "https://52102.blackbaudhosting.com/52102/tickets?tab=2&txobjid=e4262008-9795-4c56-bc93-82c7e41af2df",
    ],
    facts: (event) => ({
      url: "https://sjmusart.org/programs-at-sjma/walk-with-a-naturalist",
      ...(/^Walk with a Naturalist(?: Family Tour|: a small ocean swallowed)$/i.test(event.title || "")
        ? { title: "Walk with a Naturalist" } : {}),
      blurb: "Explore the exhibition \"a small ocean swallowed\" on a guided tour for all ages. The tour is included with museum admission.",
      ...(event.time === "12:30 PM" && event.endTime == null ? { endTime: "1:30 PM" } : {}),
      ...(event.cost == null ? { cost: "paid", costNote: "Tour included with museum admission" } : {}),
    }),
    appendAttendanceNote: "Meet in the first-floor lobby. Advance registration is recommended. Walk-ins are welcome if space is available. The tour is limited to 20 people.",
  },
  {
    date: "2026-12-18",
    url: "https://sjmusart.org/event/after-hours-maximalist",
    aliasUrls: ["https://52102.blackbaudhosting.com/52102/tickets?tab=2&txobjid=5676697e-7639-4d03-a259-de8ffeba33c3"],
    facts: (event) => ({
      url: "https://sjmusart.org/event/after-hours-maximalist",
      ...(event.title === "After-Hours: Maximalist" ? { title: "After Hours: Maximalist" } : {}),
      ...(event.cost == null ? { cost: "free" } : {}),
    }),
  },
  {
    date: "2026-12-19",
    url: "https://sjmusart.org/event/holiday-harp-concert-2026",
    aliasUrls: [
      "https://sjmusart.org/event/holiday-harps-2026",
      "https://52102.blackbaudhosting.com/52102/tickets?tab=3&txobjid=1b87ef14-b89d-4a5c-803f-79124cc2bcd8",
    ],
    facts: (event) => ({
      url: "https://sjmusart.org/event/holiday-harp-concert-2026",
      ...(event.title === "Holiday Harp Music" ? { title: "Holiday Harp Concert", category: "music" } : {}),
      ...(event.cost == null ? { cost: "paid", costNote: "Concert included with museum admission" } : {}),
    }),
  },
  // October 2 growth review: the SJMA browser snapshot put calendar dates in
  // `time` and defaulted every listing to paid. The direct adapter remains
  // retired; these bounded corrections use the museum's published detail
  // pages and survive carried-forward snapshots. Never roll them into a new
  // year or infer general admission from an event title.
  {
    id: "0fd141a7f257",
    date: "2026-10-02",
    url: "https://sjmusart.org/event/first-friday-new-ballet-season-preview",
    facts: {
      time: "6:00 PM", endTime: "9:00 PM", cost: "free",
      description: "Free evening galleries and a preview of New Ballet's 10th anniversary season. The ballet preview is in the Charlotte Wendel Education Center; doors open at 7:25 PM and seating is first come, first served.",
      blurb: "Enjoy free evening galleries and a preview of New Ballet's 10th anniversary season.",
      attendanceNote: "Advance registration speeds check-in. Ballet-preview doors open at 7:25 PM; seating is limited, first come, first served.",
    },
  },
  {
    id: "703687c2511a",
    date: "2026-10-24",
    url: "https://sjmusart.org/programs-at-sjma/community-days/dia-de-los-muertos",
    aliasUrls: ["https://sjmusart.org/community-day-dia-de-los-muertos"],
    facts: {
      url: "https://sjmusart.org/programs-at-sjma/community-days/dia-de-los-muertos",
      time: "11:00 AM", endTime: "4:00 PM", cost: "free",
      kidFriendly: true, audienceAge: "all",
      description: "Celebrate Día de los Muertos with live entertainment, cultural demonstrations, and art activities at San Jose Museum of Art. Museum admission is free all day and activities end at 4 PM.",
      blurb: "Celebrate Día de los Muertos with free art activities, live entertainment, and cultural demonstrations.",
      attendanceNote: "Advance registration is recommended; walk-ins are welcome. Sugar skull decorating requires a separate ticket available at the museum that day.",
    },
  },
  {
    id: "91accca935ec",
    date: "2026-10-27",
    url: "https://sjmusart.org/event/sjsu-art-galleries-tuesday-night-lecture-lua-vollaard",
    facts: {
      time: "2:00 PM", endTime: "3:00 PM", cost: "free",
      venue: "San Jose State University, ART 133: Art Lecture Hall",
      address: "One Washington Square, San Jose, CA 95192",
      // The old fallback photo depicts SJMA, not this offsite lecture hall.
      photoRef: null,
      description: "Lua Vollaard discusses artists' responses to technological development. This free lecture takes place offsite at San Jose State University's ART 133: Art Lecture Hall.",
      blurb: "Hear Lua Vollaard discuss art and technological development at SJSU's ART 133 lecture hall.",
    },
  },
  ...[
    { id: "e9db5308794a", date: "2026-10-28", url: "https://sjmusart.org/walk-naturalist-october-2026" },
    { id: "fe4a7a23e4bd", date: "2026-11-18", url: "https://sjmusart.org/walk-naturalist-november-2026" },
  ].map((occurrence) => ({
    ...occurrence,
    aliasUrls: ["https://sjmusart.org/programs-at-sjma/walk-with-a-naturalist"],
    facts: {
      url: "https://sjmusart.org/programs-at-sjma/walk-with-a-naturalist",
      time: "12:30 PM", endTime: "1:30 PM", cost: "paid",
      costNote: "Tour included with museum admission",
      kidFriendly: true, audienceAge: "all",
      description: "Explore \"a small ocean swallowed\" with Shelby Hendricks through art and science. Meet in the first-floor lobby. The tour is included with museum admission and is open to all ages.",
      blurb: "Explore \"a small ocean swallowed\" through art and science with Shelby Hendricks.",
      attendanceNote: "Advance registration is recommended. Walk-ins are welcome as space permits; each tour is limited to 20 participants.",
    },
  })),
  {
    id: "8f7697d5027c",
    date: "2026-11-06",
    url: "https://sjmusart.org/event/first-fridays-november-2026",
    facts: {
      time: "6:00 PM", endTime: "9:00 PM", cost: "free",
      description: "Enjoy free evening galleries and entertainment at San Jose Museum of Art's First Fridays.",
      blurb: "Enjoy free evening galleries and entertainment at San Jose Museum of Art.",
      attendanceNote: "Register in advance for faster check-in.",
    },
  },
  // The museum's event pages and the linked ticket forms confirm the entry terms.
  // https://sjmusart.org/event/day-life-docent-2026
  {
    date: "2026-11-20",
    matches: (event) => event.url === "https://52102.blackbaudhosting.com/52102/tickets?tab=2&txobjid=d99e8482-8ff9-40b8-9855-85e4224a9ff8"
      && event.time === "6:00 PM" && event.city === "san-jose",
    facts: (event) => ({
      registration: REGISTRATION_REQUIRED,
      ...(event.cost == null ? { cost: "free" } : {}),
    }),
  },
  // The exact 2 PM booking includes museum admission and lists a 2:40 PM end.
  // https://sjmusart.org/event/anahita-ii-sholeh-asgary
  {
    date: "2026-11-21",
    matches: (event) => event.url === "https://52102.blackbaudhosting.com/52102/tickets?tab=2&txobjid=0bbeb4b0-5969-4bce-9821-0ba84d9f867a"
      && event.time === "2:00 PM" && event.city === "san-jose",
    facts: (event) => ({
      registration: REGISTRATION_REQUIRED,
      ...(event.cost == null ? { cost: "low", costNote: "Included with museum admission" } : {}),
      ...(event.endTime == null ? { endTime: "2:40 PM" } : {}),
    }),
  },
  // Stanford requires advance registration. The linked booking page
  // marked the December 2 session full.
  // https://www.eventbrite.com/e/stargazing-night-stanford-tickets-2005595272449
  {
    date: "2026-12-02",
    url: "https://events.stanford.edu/event/stargazing-night-1815",
    facts: { registration: REGISTRATION_FULL },
    appendAttendanceNote: "Weather permitting.",
  },
  // The December Senior Center newsletter names the room for each event.
  // The city's public flyers give readers the dated source.
  // The city describes the gala as a social dance with refreshments.
  ...[
    ["2026-12-03", "Cocoa with a Cop (Ages 55+)", "Lobby",
      "https://content.govdelivery.com/attachments/CAMOUNTAINVIEW/2026/11/18/file_attachments/3862898/Cocoa%20With%20A%20Cop%20%281%29.png"],
    ["2026-12-09", "Senior Holiday Gala (Ages 55+)", "Social Hall",
      "https://content.govdelivery.com/attachments/CAMOUNTAINVIEW/2026/11/18/file_attachments/3862919/Holiday%20Gala%202026.pdf", { category: "community" }],
    ["2026-12-10", "Chanukah Celebration (Ages 55+)", "Arts & Crafts Room",
      "https://content.govdelivery.com/attachments/CAMOUNTAINVIEW/2026/11/25/file_attachments/3872550/2026%20Chanukah%20Celebration.pdf"],
  ].map(([date, title, room, url, additionalFacts]) => ({
    date,
    matches: (event) => event.source === "City Newsletter" && event.city === "mountain-view"
      && event.title === title && (!event.url || event.url === url),
    facts: { url, venue: `Mountain View Senior Center, ${room}`, address: "266 Escuela Ave., Mountain View, CA 94040", ...additionalFacts },
  })),
  // The recreation bulletin links to the city's booking page for this session.
  {
    date: "2026-12-11",
    matches: (event) => event.title === "Parents Night Out (Ages 3-5)" && event.city === "mountain-view"
      && /^https:\/\/anc\.apm\.activecommunities\.com\/mountainviewrecreation\/activity\/search\/detail\/19424(?:\?|$)/.test(event.url || ""),
    facts: {
      venue: "Mountain View Community Center, Chestnut Room",
      address: "201 S. Rengstorff Ave., Mountain View, CA",
      registration: REGISTRATION_REQUIRED,
    },
  },
  // The promoter's ticket listing confirms paid admission and gives the sale
  // start as 2026-12-11T13:00:00 in America/Los_Angeles.
  // https://www.eventbrite.com/e/-jess-lee-radiant-2027-north-america-tour-san-jose-tickets-2005092420405
  {
    date: "2027-02-28",
    url: "https://www.sanjose.org/theaters/events/jess-lee-radiant-2027-north-america-tour-san-jose",
    aliasUrls: ["https://www.sanjose.org/theaters/events/jess-lee-radiant-2027-north-america-tour-san-jose-0"],
    facts: { cost: "paid" },
    copyReplacements: [
      [/\s*(?:Please note:\s*)?A ticketing link is coming soon[.!]?/i, ""],
      ["The venue says a ticket link is coming soon.", "The organizer lists December 11 at 1 PM Pacific as the start of ticket sales on Eventbrite."],
    ],
  },
  {
    id: "a322ab0c474f",
    date: "2026-12-04",
    url: "https://sjmusart.org/event/first-fridays-celebrate-holidays-pride",
    aliasUrls: ["https://sjmusart.org/event/first-fridays-december-2026"],
    facts: {
      title: "First Fridays: Celebrate the Holidays with Pride",
      url: "https://sjmusart.org/event/first-fridays-celebrate-holidays-pride",
      time: "6:00 PM", endTime: "9:00 PM", cost: "free",
      description: "Celebrate San Jose's LGBTQIA+ community with live music, storytelling, and drag performances. Museum admission is free after 6 PM.",
      blurb: "Celebrate the holidays with live music, storytelling, and drag performances; admission is free after 6 PM.",
      attendanceNote: "Register in advance for faster check-in.",
    },
  },
];

const GRPG_RESTROOM_COPY = /\s*\bRestrooms are available at the Rotary Play\s*Garden (?:starting at 10\s*AM\.(?:\s+We highly recommend using the restrooms prior to volunteering\.)?|and will require staff assistance\.)/gi;
const MILPITAS_QI_GONG_2025_CANCELLATIONS = /\s*\bPlease note that there is no class on the following dates in 2025: August 29, September 12, November 28, and December 5\./gi;
const FAMILY_GAME_ZONE_SEPTEMBER_ROOM = /\s*\b(?:The Friday, September 18 event will take place in the Teen Room|El evento del viernes 18 de septiembre tendrá lugar en la Sala para Adolescentes)\./gi;

const FOPAL_UNVERIFIED_COUNT = /\b(?:over\s+)?70,?000\+?\s+(?=(?:new and gently used |used )?(?:books|items)\b)/gi;

function staleEventCopyFor(event) {
  // The two added sessions repeat last week's disputed December 9 end time.
  // Remove only past schedule entries, keeping changes to this week's hours.
  // https://paloalto.bibliocommons.com/v2/events/6b217a277e9cc049cc1bd8c9
  // https://paloalto.bibliocommons.com/v2/events/6b217a567197864279d22bf4
  if (event?.source === "Palo Alto City Library" && event.venue === "Rinconada Library"
      && event.title === "Locked in: Teen Finals Study Space!" && /^2026-12-1[56]$/.test(event.date)
      && RINCONADA_STUDY_END.test(event.description || "")) {
    return /\b(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day, December (?:[789]|1[0-3]): (?:unavailable|not available|\d{1,2}(?::\d{2})?(?: PM)?\s*[-–]\s*\d{1,2}:\d{2}(?: PM)?)[.;]\s*/gi;
  }
  // Both languages on the Dec 18 workshop list only August–October projects.
  // Keep signup and entrance instructions and any newly published activity.
  // https://sjpl.bibliocommons.com/v2/events/69443a592c65973d00134b9e
  if (event?.date === "2026-12-18" && event.venue === "Biblioteca Latinoamericana Branch Library"
      && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/69443a592c65973d00134b9e\/?$/.test(event.url || "")) {
    return /\s*\b(?:28\/08\/26 - Decora velas con servilletas; 25\/09\/26 - Impresión Solar; 30\/10\/26 - Decora artículos de fiesta con confeti|08\/28\/26 - Decorative Candles with Napkins; 09\/25\/26 - Sun Printing; 10\/30\/26 - Confetti Party Ware)[.;]?/gi;
  }
  // Calabazas reused October's craft list on the December 16 teen program.
  // https://sjpl.bibliocommons.com/v2/events/6a945bfc29a7dd0d6747c754
  if (event?.date === "2026-12-16" && event.venue === "Calabazas Library"
      && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6a945bfc29a7dd0d6747c754\/?$/.test(event.url || "")) {
    return /\s*\bOctober 7 - Trinket Trays; October 14 - Tote Bags; October 21 - Mini Pumpkins; October 28 - Bedazzling\.?/gi;
  }
  // Edenvale reused the fourth-Sunday text on Oct 18 and Dec 13. Keep
  // the dated session and remove that phrase only on a conflicting Sunday.
  // https://sjpl.bibliocommons.com/v2/events/6aecc7e4f4d1423e2ce5c79f
  // https://sjpl.bibliocommons.com/v2/events/6a02128243b41b3d0065b38d
  if (event?.title === "Nameless Anime Club" && event.venue === "Edenvale Library"
      && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/[a-f0-9]+\/?$/.test(event.url || "")) {
    const day = new Date(`${event.date}T12:00:00Z`);
    if (day.getUTCDay() === 0 && (day.getUTCDate() < 22 || day.getUTCDate() > 28)) {
      return /\s+every fourth Sunday of the month\b/gi;
    }
  }
  // The organizer advertises 50,000-plus items. Omit the library calendar's
  // conflicting 70,000-item claim from both source copy and cached blurbs.
  // https://www.fopal.org/book-sale-info
  if (event?.source === "Palo Alto City Library"
      && /^(?:External Event:\s*)?FOPAL Book Sale$/i.test(event.title || "")) {
    return FOPAL_UNVERIFIED_COUNT;
  }
  // https://grpg.org/ announced a PlayGarden closure from November 2026 until
  // further notice. Leave access unconfirmed while the volunteer calendar
  // repeats this wording. Revisit once the organizer confirms access.
  if (event?.source === "Guadalupe River Park Conservancy"
      && event.url === "https://grpg.org/calendar/events/" && event.date >= "2026-11-01"
      && (event.title === "Volunteer in the Heritage Rose Garden!"
        || event.title === "Volunteer in the Historic Orchard with UC Master Gardeners!")) {
    return GRPG_RESTROOM_COPY;
  }
  // The library repeats this 2025 exception list in each new occurrence.
  // https://sccl.bibliocommons.com/events/65baeaeff664ce330023eafc
  if (event?.source === "Santa Clara County Library" && event.date >= "2026-01-01"
      && event.venue === "Milpitas Library"
      && /^Qi Gong Meditation & Exercise Class(?: at Milpitas Library)?$/i.test(event.title || "")) {
    return MILPITAS_QI_GONG_2025_CANCELLATIONS;
  }
  // The library's December 4 listing repeats the one-off September 18 room
  // change in both languages. Keep the general room guidance.
  // https://sjpl.bibliocommons.com/v2/events/6ae1403afee2d21deb263712
  if (event?.source === "San Jose Public Library" && event.date > "2026-09-18"
      && event.title === "Friday Family Game Zone" && event.venue === "Biblioteca Latinoamericana Branch Library") {
    return FAMILY_GAME_ZONE_SEPTEMBER_ROOM;
  }
  return null;
}

const thanksgivingMondayVisit = {
  date: "2026-11-30",
  displayDate: "Mon, Nov 30",
};
const rumseyDecemberVisit = {
  date: "2026-12-02",
  displayDate: "Wed, Dec 2",
};
const greenLibraryThanksgivingClosure = ["2026-11-27", "Green Library is closed November 26 and 27 for Thanksgiving."];
const thompsonGalleryThanksgivingClosure = ["2026-11-27", "Thompson Gallery is closed November 25 through 27."];
// The optional third field marks closures with a verified next visiting date.
// The fourth field supplies that date when the venue reopens after November 30.
// The fifth field lets a refresh update earlier wording in retained rows.
const EXHIBIT_THANKSGIVING_CLOSURES = new Map([
  // https://www.cdm.org/hours-pricing/
  ["https://www.cdm.org/event/iceless-skating-rink/2026-11-21/",
    ["2026-11-26", "The museum is closed Thursday, November 26, for Thanksgiving."]],
  // https://art.stanford.edu/events/touch-me-not-12th-annual-undergraduate-juried-exhibition
  // https://events.stanford.edu/art_gallery
  ["https://events.stanford.edu/event/touch-me-not-12th-annual-undergraduate-juried-exhibition",
    ["2026-11-27", "Stanford Art Gallery is closed November 23 through 27.", "2026-11-23"]],
  // https://library-hours.stanford.edu/libraries.json?from=2026-11-24&to=2026-11-30
  // Stanford's exhibit pages confirm the next visiting date for Bowes and Branner.
  ["https://events.stanford.edu/event/electric-contrasts-the-art-of-the-detail-7315",
    ["2026-11-29", "Bowes Art & Architecture Library is closed November 26 through 29.", "2026-11-26"]],
  ["https://events.stanford.edu/event/korean-indigenous-futures",
    ["2026-11-29", "East Asia Library is closed November 26 through 29.", "2026-11-26"]],
  // https://library-hours.stanford.edu/libraries.json?from=2026-11-26&to=2026-12-05
  ["https://events.stanford.edu/event/emergent-properties",
    ["2026-12-01", "The next drop-in hours are December 2 from 1 to 5 PM.", "2026-11-26", rumseyDecemberVisit,
      "The Map Center's next drop-in hours are December 2 from 1 to 5 PM."]],
  // https://library.sjsu.edu/sjsu-special-collections
  // https://library.sjsu.edu/library-hours/library-hours
  ["https://events.sjsu.edu/event/something-sensational",
    ["2026-11-29", "There are no drop-in hours November 26 through 29.", "2026-11-26", thanksgivingMondayVisit,
      "The Special Collections reading room has no drop-in hours November 26 through 29."]],
  ["https://events.stanford.edu/event/text-machines-scarlet-thread-of-the-digital-order-1883-2026", greenLibraryThanksgivingClosure],
  ["https://events.stanford.edu/event/a-vision-of-paris-the-roxane-debuisson-collection-at-stanford", greenLibraryThanksgivingClosure],
  ["https://events.stanford.edu/event/branner-library-book-map-exhibit-water",
    ["2026-11-27", "Branner Library is closed November 26 and 27 for Thanksgiving.", "2026-11-26"]],
  // https://www.sjpl.org/holidays/
  ["https://sjpl.bibliocommons.com/events/6ac02d7dde300e004517d401",
    ["2026-11-27", "Almaden Library is closed November 26 and 27 for Thanksgiving."]],
  ["https://sjpl.bibliocommons.com/events/6ae92fd7de685359098d78de",
    ["2026-11-27", "Alviso Library is closed November 26 and 27 for Thanksgiving."]],
  // https://www.sjsu.edu/thompsongallery/visitor-info/index.php
  ["https://events.sjsu.edu/event/natalie-and-james-thompson-gallery-common-ground", thompsonGalleryThanksgivingClosure],
  ["https://events.sjsu.edu/event/copy-of-natalie-and-james-thompson-gallery-common-ground", thompsonGalleryThanksgivingClosure],
]);

function thanksgivingExhibitClosure(event) {
  if (!event?.ongoing || event.time || event.virtual || !event.date) return null;

  const closure = EXHIBIT_THANKSGIVING_CLOSURES.get(event.url);
  if (closure) {
    const [through, note, closedFrom, nextVisit = thanksgivingMondayVisit, previousNote] = closure;
    // Ongoing rows often use the refresh date. A known closure must also
    // change the date that day plans and weekend filters use.
    if (closedFrom && event.date >= closedFrom && event.date <= nextVisit.date) {
      return { note, nextVisit, previousNote };
    }
    return event.date >= "2026-11-24" && event.date <= through ? { note } : null;
  }

  if (event.date < "2026-11-24") return null;

  // These calendars carry exhibition runs through days the buildings close.
  // https://museum.stanford.edu/visit and https://anderson.stanford.edu/visit/
  if (event.date <= "2026-11-26" && event.source === "Stanford Events"
      && event.url?.startsWith("https://events.stanford.edu/event/")
      && (event.venue === "Cantor Arts Center" || event.venue === "Anderson Collection")) {
    return { note: "The museum is closed Thursday, November 26, for Thanksgiving." };
  }
  // https://library.sjsu.edu/library-hours
  if (event.date <= "2026-11-27" && event.source === "SJSU Events"
      && event.url?.startsWith("https://events.sjsu.edu/event/")
      && /^King Library\b/.test(event.venue || "")) {
    return { note: "King Library is closed November 26 and 27 for Thanksgiving." };
  }
  return null;
}

// Stanford's feed assigns the refresh day to ongoing exhibits, even on
// closed days. Only advance to a confirmed visit within the same run.
// https://museum.stanford.edu/visit
// https://anderson.stanford.edu/visit/
const STANFORD_MUSEUM_HOURS = new Map([
  ["Cantor Arts Center", {
    mon: "11:00 AM-6:00 PM", thu: "11:00 AM-8:00 PM", fri: "11:00 AM-6:00 PM",
    sat: "10:00 AM-5:00 PM", sun: "10:00 AM-5:00 PM",
  }],
  ["Anderson Collection", Object.fromEntries(["mon", "thu", "fri", "sat", "sun"].map(day => [day, "11:00 AM-5:00 PM"]))],
]);

// Both museums normally close Tuesdays and Wednesdays. The holiday closures
// extend the last two breaks through Friday.
const STANFORD_MUSEUM_BREAKS = [
  { from: "2026-12-15", date: "2026-12-17", displayDate: "Thu, Dec 17" },
  { from: "2026-12-22", date: "2026-12-26", displayDate: "Sat, Dec 26" },
  { from: "2026-12-29", date: "2027-01-02", displayDate: "Sat, Jan 2" },
];

function stanfordWinterSchedule(event, date) {
  if (event.source !== "Stanford Events" || !event.url?.startsWith("https://events.stanford.edu/event/")
      || date < "2026-12-12" || date > "2027-01-02" || !event.endDate
      || date < event.startDate || date > event.endDate) return null;

  // Both event pages list December 14 as the next visit in their final week.
  // Keep the libraries' own visitor instructions and do not invent a clock.
  if (date < "2026-12-14" && event.endDate === "2026-12-18" && (
    event.url === "https://events.stanford.edu/event/branner-library-book-map-exhibit-water"
    || event.url === "https://events.stanford.edu/event/electric-contrasts-the-art-of-the-detail-7315"
  )) return { hours: {}, nextVisit: { date: "2026-12-14", displayDate: "Mon, Dec 14" } };

  const hours = STANFORD_MUSEUM_HOURS.get(event.venue);
  if (!hours) return null;
  const next = STANFORD_MUSEUM_BREAKS.find(b => date >= b.from && date < b.date);
  return {
    hours: next ? {} : hours,
    nextVisit: next && next.date <= event.endDate ? { date: next.date, displayDate: next.displayDate } : null,
    note: date < "2027-01-02" ? "The museum is closed December 24–25 and December 31–January 1." : null,
  };
}

/**
 * Campus exhibit runs include closures. Record only verified drop-in days
 * in hours. An empty map means no visits, while a note alone leaves hours
 * unspecified. The Map Center has its own schedule within Green Library.
 * @returns {{ hours?: Record<string, string>, note?: string, nextVisit?: { date: string, displayDate: string } | null } | null}
 */
function winterLibrarySchedule(event, date) {
  if (date < "2026-12-12" || date > "2027-01-06" || !event.endDate
      || date < event.startDate || date > event.endDate) return null;
  const closedUntil = (reopening, displayDate, note) => ({
    hours: {}, note,
    nextVisit: reopening <= event.endDate ? { date: reopening, displayDate } : null,
  });

  // Only move the in-person visit. Keep both shortened Thursdays available.
  // https://sccld.org/locations/milpitas/
  if (isMilpitasBingoVisit(event)) {
    const note = "Milpitas Library is open from 10 AM to 5 PM on December 24 and 31. It is closed December 25.";
    if (date === "2026-12-25") return closedUntil("2026-12-26", "Sat, Dec 26", note);
    const late = "10:00 AM-9:00 PM";
    const early = "10:00 AM-7:00 PM";
    const thu = date === "2026-12-24" || date === "2026-12-31" ? "10:00 AM-5:00 PM" : late;
    return { note, hours: { mon: late, tue: late, wed: late, thu, fri: early, sat: early, sun: early } };
  }

  // The source rolls this in-branch mailbox forward every day, even Sundays.
  // https://www.sjpl.org/locations/mt-pleasant/
  if (MT_PLEASANT_SANTA.test(event.url)) {
    if (date === "2026-12-13") return closedUntil("2026-12-14", "Mon, Dec 14");
    if (date === "2026-12-20") return closedUntil("2026-12-21", "Mon, Dec 21");
  }

  if (event.source === "Stanford Events") {
    // https://events.stanford.edu/event/emergent-properties
    if (event.url === "https://events.stanford.edu/event/emergent-properties") {
      const note = "Drop-in hours are 1–4 PM on December 16, 1–5 PM on December 17 and 9:30 AM–5 PM on December 18. Visits resume January 6.";
      if (date < "2026-12-16") return closedUntil("2026-12-16", "Wed, Dec 16", note);
      if (date <= "2026-12-18") {
        return { hours: { wed: "1:00 PM-4:00 PM", thu: "1:00 PM-5:00 PM", fri: "9:30 AM-5:00 PM" }, note };
      }
      const resumption = "Drop-in visits resume January 6 from 1 to 5 PM.";
      if (date < "2027-01-06") return closedUntil("2027-01-06", "Wed, Jan 6", resumption);
      return { hours: { wed: "1:00 PM-5:00 PM" }, note: resumption };
    }
    // https://library.stanford.edu/news/stanford-university-libraries-intersession-and-winter-closure-hours-0
    if (date <= "2027-01-04" && (
      event.url === "https://events.stanford.edu/event/a-vision-of-paris-the-roxane-debuisson-collection-at-stanford"
      || event.url === "https://events.stanford.edu/event/text-machines-scarlet-thread-of-the-digital-order-1883-2026"
    )) {
      const note = "Green Library has no visitor registration or public access December 21 through January 3. Regular hours resume January 4.";
      return date >= "2026-12-21" && date < "2027-01-04"
        ? closedUntil("2027-01-04", "Mon, Jan 4", note) : { note };
    }
  }

  // The campus calendar includes the final weekend, but Room 560 only
  // accepts drop-ins Monday through Wednesday. Keep the appointment note.
  // https://library.sjsu.edu/sjsu-special-collections/sjsu-special-collections-archives
  if (event.source === "SJSU Events" && date < "2026-12-14"
      && event.url === "https://events.sjsu.edu/event/something-sensational") {
    return closedUntil("2026-12-14", "Mon, Dec 14");
  }

  // Kits must be picked up at the information desk during branch hours.
  // https://sjpl.bibliocommons.com/events/6b2096566c2ff6003a151ee9
  // https://www.sjpl.org/locations/berryessa/
  const berryessaKits = event.source === "San Jose Public Library" && event.venue === "Berryessa Library"
    && /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/6b2096566c2ff6003a151ee9\/?$/.test(event.url)
    && event.startDate === "2026-12-14" && event.endDate === "2026-12-31";

  // https://www.sjpl.org/holidays/ and https://library.sjsu.edu/library-hours/library-hours
  if (berryessaKits || isKingLibraryExhibitDay(event, date)) {
    if (date <= "2026-12-26") {
      const library = berryessaKits ? "Berryessa Library" : "King Library";
      const note = event.endDate < "2027-01-01" ? `${library} is closed December 24 and 25.`
        : "King Library is closed December 24–25 and January 1.";
      return date >= "2026-12-24" && date < "2026-12-26"
        ? closedUntil("2026-12-26", "Sat, Dec 26", note) : { note };
    }
    if (event.endDate >= "2027-01-01" && date <= "2027-01-02") {
      const note = "King Library is closed January 1.";
      return date === "2027-01-01" ? closedUntil("2027-01-02", "Sat, Jan 2", note) : { note };
    }
  }
  return null;
}

export function isVerifiedExhibitReopening(event, today) {
  if (!event?.ongoing || !event.date || event.date <= today) return false;
  return thanksgivingExhibitClosure({ ...event, date: today })?.nextVisit?.date === event.date
    || verifiedExhibitSchedule(event, today)?.nextVisit?.date === event.date;
}

// https://www.icasanjose.org/visit/ and https://maclaarte.org/visit/
const ICA_GALLERY = {
  hours: Object.fromEntries(["thu", "fri", "sat", "sun"].map(day => [day, "12:00 PM-5:00 PM"])),
  note: "Regular gallery hours are Thursday through Sunday, noon to 5 PM.",
};
const MACLA_THREADS_URL = "https://maclaarte.org/events/threadsofidentity2026/";

// The source feeds roll an exhibition forward every day, even when the
// gallery is closed. Move only the visit, keeping the published run intact.
function galleryVisit(event, date, schedule) {
  if (date < event.startDate || date > event.endDate) return null;
  if (!event.startDate || !event.endDate) return schedule;
  const day = new Date(`${date}T12:00:00Z`);
  const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  if (!Number.isFinite(day.getTime()) || schedule.hours[weekdays[day.getUTCDay()]]) return schedule;

  for (let offset = 1; offset < 7; offset++) {
    day.setUTCDate(day.getUTCDate() + 1);
    const next = day.toISOString().slice(0, 10);
    // Regular hours alone do not confirm a Christmas or New Year's Eve visit.
    if (next > event.endDate || next > schedule.through || next === "2026-12-24" || next === "2026-12-31") break;
    if (schedule.hours[weekdays[day.getUTCDay()]]) {
      const displayDate = day.toLocaleDateString("en-US", {
        timeZone: "UTC", weekday: "short", month: "short", day: "numeric",
      });
      return { ...schedule, nextVisit: { date: next, displayDate } };
    }
  }
  return schedule;
}

const STANFORD_ART_GALLERY_HOURS = "1:00 PM-5:00 PM";
const ALMADEN_DAYTIME_HOURS = "10:00 AM-7:00 PM";
const ALMADEN_SHORT_HOURS = "2:00 PM-6:00 PM";

/** @type {Map<string, {from: string, through: string, hours: Record<string, string>, note: string}>} */
const VERIFIED_EXHIBIT_SCHEDULES = new Map([
  // https://library.sjsu.edu/sjsu-special-collections/sjsu-special-collections-archives
  ["https://events.sjsu.edu/event/something-sensational", {
    from: "2026-12-06",
    through: "2026-12-15",
    hours: { mon: "12:00 PM-5:00 PM", tue: "12:00 PM-5:00 PM", wed: "12:00 PM-5:00 PM" },
    note: "The Special Collections reading room is open to the public Monday through Wednesday, noon to 5 PM, and by appointment.",
  }],
  // https://maclaarte.org/events/threadsofidentity2026/
  [MACLA_THREADS_URL, {
    from: "2026-12-04",
    through: "2027-03-06",
    hours: Object.fromEntries(["wed", "thu", "fri", "sat", "sun"].map(day => [day, "12:00 PM-5:00 PM"])),
    note: "On view through March 6. Regular gallery hours are Wednesday through Sunday, noon to 5 PM.",
  }],
  // https://art.stanford.edu/events/touch-me-not-12th-annual-undergraduate-juried-exhibition
  ["https://events.stanford.edu/event/touch-me-not-12th-annual-undergraduate-juried-exhibition", {
    from: "2026-11-30",
    through: "2026-12-04",
    hours: {
      mon: STANFORD_ART_GALLERY_HOURS, tue: STANFORD_ART_GALLERY_HOURS, wed: STANFORD_ART_GALLERY_HOURS,
      thu: STANFORD_ART_GALLERY_HOURS, fri: STANFORD_ART_GALLERY_HOURS,
    },
    note: "The gallery is open from 1 to 5 PM on weekdays through December 4.",
  }],
  // https://www.sjpl.org/locations/almaden/
  ["https://sjpl.bibliocommons.com/events/6ac02d7dde300e004517d401", {
    from: "2026-11-30",
    through: "2026-12-05",
    hours: {
      mon: ALMADEN_SHORT_HOURS, tue: ALMADEN_DAYTIME_HOURS, wed: ALMADEN_DAYTIME_HOURS,
      thu: ALMADEN_DAYTIME_HOURS, fri: ALMADEN_SHORT_HOURS, sat: "10:00 AM-6:00 PM",
    },
    note: "Exhibit hours are 2–6 PM Monday and Friday, 10 AM–7 PM Tuesday through Thursday, and 10 AM–6 PM Saturday through December 5.",
  }],
]);

export function verifiedExhibitSchedule(event, date = event?.date) {
  if (!event?.ongoing || event.time || event.virtual || !date) return null;
  const winter = winterLibrarySchedule(event, date) ?? stanfordWinterSchedule(event, date) ?? cdmRinkSchedule(event, date);
  if (winter) return winter;
  const url = event.url?.replace("sjpl.bibliocommons.com/v2/events/", "sjpl.bibliocommons.com/events/");
  if (event.source === "ICA San José") return galleryVisit(event, date, ICA_GALLERY);
  const schedule = VERIFIED_EXHIBIT_SCHEDULES.get(url);
  if (!schedule || date < schedule.from || date > schedule.through) return null;
  return url === MACLA_THREADS_URL ? galleryVisit(event, date, schedule) : schedule;
}

export function applyVerifiedEventFacts(event, { preserveTicketSlotTime = false, forDayPlan = false } = {}) {
  // Santa Clara's library bulletin gives booking instructions in prose. Use
  // each session's own instructions. The December room conflict was one-off.
  // https://www.santaclaraca.gov/Home/Components/Calendar/Event/116766/
  if (event?.source === "City Newsletter" && event.city === "santa-clara" && !event.virtual
      && !event.registration && /^Reading with Pets(?: at Central Park Library)?$/i.test(event.title || "")
      && /^https:\/\/www\.santaclaraca\.gov\/Home\/Components\/Calendar\/Event\/\d+\/?$/.test(event.url || "")
      && /\bspace is limited[.;] (?:to )?reserve a time slot(?: by calling|, call)\b/i.test(event.description || "")
      && !walkUpSupportedByEventText(event) && !/\boptional\b/i.test(event.description)) {
    event = { ...event, registration: declaredRegistrationAvailability(event.description) || REGISTRATION_REQUIRED };
  }
  // New Mahjong Club sessions reuse the same unsupported health claim
  // under new IDs. Keep the instruction and each session's booking terms.
  // https://sjpl.bibliocommons.com/events/6a3dafd3c52cdc3600eceb7a
  if (event?.source === "San Jose Public Library" && event.title === "Mahjong Club" && event.description) {
    const description = event.description.replace(...MAHJONG_HEALTH_COPY);
    if (description !== event.description) event = { ...event, description };
  }
  // The bookstore scraper defaults every author appearance to Arts, including
  // children's picture-book storytimes. Also handle saved browser listings.
  // https://www.lindentreebooks.com/events-calendar/
  if (event?.source === "Linden Tree Books" && event.category === "arts"
      && /^Story\s?time with\b/i.test(event.title || "")) {
    event = { ...event, category: "family", kidFriendly: true };
  }
  // Match a retained warning before the dated corrections check whether to append it.
  if (event?.source === "Palo Alto City Library" && event.attendanceNote?.includes(PREVIOUS_PALO_ALTO_REMINDER_COPY)) {
    event = { ...event, attendanceNote: event.attendanceNote.replace(PREVIOUS_PALO_ALTO_REMINDER_COPY, PALO_ALTO_REMINDER_COPY) };
  }
  // The same stale list returns under new occurrence IDs. Retire only these
  // services across the series. Booking conflicts and temporary outages stay dated.
  // https://www.sjpl.org/faq/ebooks-emedia-faqs/
  if (event?.source === "San Jose Public Library" && event.venue === "Almaden Library"
      && event.date >= "2026-12-15" && /^Digital Skills: One-[Oo]n-One Tech Help for Seniors$/.test(event.title || "")
      && /Boundless, Cloud\s*Library, and Enki/i.test(event.description || "")) {
    let description = event.description;
    for (const [pattern, replacement] of ALMADEN_TECH_HELP_COPY) description = description.replace(pattern, replacement);
    event = { ...event, description };
  }
  // The event calendar names the park and street in one field. Move the
  // street after the browser snapshot assigns its venue-derived event ID.
  // https://grpg.org/calendar/events/
  if (event?.source === "Guadalupe River Park Conservancy"
      && event.venue === "Arena Green West - Barack Obama Blvd"
      && event.address === "San Jose, CA 95113") {
    event = { ...event, venue: "Arena Green West", address: "Barack Obama Blvd, San Jose, CA 95113" };
  }
  // The city names the Community Room for the tenant clinic at 298 Escuela.
  // Use the published address to keep a relocated clinic's venue intact.
  if (event?.title === "Housing Help Center for Tenants" && event.city === "mountain-view"
      && /^https:\/\/www\.mountainview\.gov\/our-city\/departments\/housing\/rent-stabilization\/housing-and-eviction-prevention\/housing-and-eviction-help-center(?:#!\/)?$/.test(event.url || "")
      && /^298 Escuela Ave(?:nue)?\b/i.test(event.address || "")
      && (!event.venue || event.venue === event.address)) {
    event = { ...event, venue: "Rent Stabilization Division Community Room" };
  }
  // Fill in the operator's schedule for unlinked Saturday listings and
  // volunteer links. Keep the Gilman Street directions in the address field.
  if (event?.source === "City Newsletter" && event.city === "palo-alto"
      && (!event.url || /^https:\/\/(?:www\.)?pafarmersmarket\.org\/volunteers\/?$/i.test(event.url))
      && /^Downtown Palo Alto Farmers['’] Market(?: with Santa)?$/i.test(event.title || "")
      && /\bGilman Street between Hamilton and Forest\b/i.test(event.address || "")) {
    event = { ...event, url: "https://www.pafarmersmarket.org/" };
    if (/^Gilman Street between Hamilton and Forest$/i.test(event.venue || "")) {
      event.venue = "Downtown Palo Alto Farmers' Market";
    }
  }
  // Stanford's campus guide gives Maples Pavilion's address. Two Athletics
  // newsletters were ingested with 641 Campus Drive instead.
  // https://maps.stanford.edu/ada/building-ada.cfm?FACIL_ID=09-300
  if (event?.venue === "Maples Pavilion"
      && /\b641 Campus Drive\b/i.test(event.address || "")) {
    event = { ...event, address: "655 Campus Drive, Stanford, CA 94305" };
  }
  // The studio listing points to the library's poster guide, which gives a
  // 24-by-36-inch canvas. Correct the studio template's inch-mark typo.
  // https://sjpl.bibliocommons.com/v2/events/690a9f713cbc052f00833647
  if (event?.source === "San Jose Public Library" && event.title === "TeenHQ MakerSpace Studio"
      && typeof event.description === "string") {
    const description = event.description.replace(
      /(?<prefix>Poster Printing: All prints must be assembled on a )2["”″]\s*[x×]\s*3["”″] canvas/i,
      "$<prefix>24 × 36-inch canvas",
    );
    if (description !== event.description) event = { ...event, description };
  }
  // Hillview describes this craft session as open to all ages. The library's
  // audience tags target children, but its listing explicitly welcomes adults.
  // https://sjpl.bibliocommons.com/v2/events/69445123571fb4d550be6386
  if (event?.source === "San Jose Public Library" && event.venue === "Hillview Library"
      && event.title === "Saturday Fun: Arts, Crafts, and More"
      && /\ball ages are welcome\b/i.test(event.description || "")) {
    event = { ...event, audienceAge: "all" };
  }
  // Surface each branch's published caregiver guidance on event cards.
  if (event?.source === "Santa Clara County Library" && event.title === "Homework Help for Grades K-6") {
    const description = event.description || "";
    let caregiverNote;
    if (event.venue === "Milpitas Library"
        && /\b(?:parent or caregiver,\s+(?:it is mandatory to|you must)|parents and caregivers must) stay in the Courtyard or Children['’]s Room\b/i.test(description)) {
      // https://sccl.bibliocommons.com/v2/events/6a85008636204e08fbb56cb4
      caregiverNote = "A parent or caregiver must stay in the Courtyard or Children's Room during the program.";
    } else if (event.venue === "Los Altos Library"
        && /\b(?:parent or caregiver,\s+please|parents and caregivers should) stay\s+near the Conference Room\b/i.test(description)) {
      // https://sccl.bibliocommons.com/v2/events/6a88c57a2656cb0046723967
      caregiverNote = "Parents and caregivers should stay near the Conference Room while their children participate.";
    }
    if (caregiverNote && !event.attendanceNote?.includes(caregiverNote)) {
      event = { ...event, attendanceNote: [event.attendanceNote, caregiverNote].filter(Boolean).join(" ") };
    }
  }
  // Bascom tags the crossword for adults and seniors but explicitly welcomes
  // all ages. Require that invitation in each session's own description.
  // https://sjpl.bibliocommons.com/v2/events/6a85eab7b20478002993f39f
  if (event?.source === "San Jose Public Library" && event.venue === "Bascom Library"
      && /^Tea Time (?:&|and) Crossword Puzzle$/i.test(event.title || "")
      && /(?:^|[.!?]\s+)all ages (?:are )?welcome\b/i.test(event.description || "")) {
    event = { ...event, audienceAge: "all" };
  }
  // Both branches welcome all ages in the event description. Their adult
  // audience tag identifies the target audience, so retain it for the badge.
  // https://sjpl.bibliocommons.com/v2/events/6a02181d43b41b3d0065b7ee
  // https://sjpl.bibliocommons.com/v2/events/6a8371874cb69d003e216eaf
  if (event?.source === "San Jose Public Library" && event.title === "Coloring for Adults"
      && ["Bascom Library", "Cambrian Library"].includes(event.venue)
      && /\ball ages (?:are )?welcome\b/i.test(event.description || "")) {
    event = {
      ...event,
      audienceAge: "all",
      ...(event.venue === "Cambrian Library" ? {
        blurb: "Color in Group Study Room B at Cambrian Library. The library provides coloring sheets and pencils.",
      } : {}),
    };
  }
  // The booking feed lists individual arrival slots. Daily hours vary, and
  // walk-up tickets are available only if the venue has room.
  // https://frostyschristmas.bar/san-jose/faqs/
  if (event?.source === "Ticketmaster"
      && /^https:\/\/www\.universe\.com\/events\/frostys-christmas-bar-san-jose-ca-tickets-PDBG10\/?(?:[?#]|$)/i.test(event.url || "")) {
    const ageNote = "Ages 21+. Bring a physical government-issued photo ID.";
    const ticketNote = "Choose an arrival time when you book. Walk-up tickets depend on availability.";
    const missingNotes = [ageNote, ticketNote].filter(note => !event.attendanceNote?.includes(note));
    event = {
      ...event, ...(preserveTicketSlotTime ? {} : { time: null, endTime: null, timedEntry: true }),
      sourceAudiences: ["Adults, ages 21+"], audienceAge: "adult", kidFriendly: false,
      attendanceNote: [event.attendanceNote, ...missingNotes].filter(Boolean).join(" "),
    };
  }
  // The museum's series page welcomes all ages and links to regular admission.
  // Newsletters can name a different book without changing those standing facts.
  // https://www.cdm.org/recurring-event/all-ages-storytime/
  // https://www.cdm.org/hours-pricing/
  if (!event?.virtual
      && /^https:\/\/www\.cdm\.org\/recurring-event\/all-ages-storytime\/?$/.test(event?.url || "")) {
    event = { ...event, audienceAge: "all" };
    if (event.cost == null) {
      const admissionNote = "Included with museum admission.";
      event.cost = "paid";
      event.costNote ??= admissionNote;
      if (!event.attendanceNote?.includes(admissionNote)) {
        event.attendanceNote = [event.attendanceNote, admissionNote].filter(Boolean).join(" ");
      }
    }
  }
  // The museum calendar gives the clock. The linked program page supplies the
  // room and age group, and does not advertise songs or other activities.
  if (event?.source === "Children's Discovery Museum" && event.title === "Toddler Storytime"
      && /^https:\/\/www\.cdm\.org\/(?:calendar|recurring-event\/toddler-storytime)\/?$/.test(event.url || "")) {
    const url = "https://www.cdm.org/recurring-event/toddler-storytime/";
    // The calendar's Wednesday–Sunday cadence omits the museum's holiday closure.
    // https://www.cdm.org/hours-pricing/
    const holiday = CDM_CLOSURES.get(event.date);
    if (holiday && !event.virtual) {
      const closure = `The museum is closed for ${holiday}, so there is no storytime that day.`;
      return { ...event, url, eventStatus: "EventCancelled", description: closure, blurb: closure };
    }
    const storytime = "Children ages 4 and under can enjoy storytime in the Wonder Cabinet Forest.";
    event = { ...event, url, description: storytime, blurb: storytime };
  }
  // These league adapters used fixed durations to invent exact finish times.
  // Strip those values from retained/cached rows as well as fresh ingestion;
  // an endTime is a published clock, never a predicted game duration.
  // Evidence: docs/qa/2026-11-05-1307z-fact-check.md.
  const leagueScheduleGame = (event?.source === "G League"
      && /^sc-warriors-/.test(event.id || "")
      && /^https:\/\/santacruz\.gleague\.nba\.com\/schedule\/?$/.test(event.url || ""))
    || (event?.source === "NHL" && /^sharks-/.test(event.id || "")
      && /^https:\/\/www\.nhl\.com\/sharks\/schedule\/?$/.test(event.url || ""));
  if (leagueScheduleGame && event.endTime != null) event = { ...event, endTime: null };
  // These exact SCCLD occurrences allow teen spectators while player seats
  // are full. A "full" registration badge would wrongly close spectator
  // attendance. Protect carried/cached blurbs, and stop if the source changes
  // its capacity terms; this list never creates or infers another occurrence.
  // Evidence: docs/qa/2026-11-03-0507z-fact-check.md.
  const teenGameId = /^https:\/\/sccl\.bibliocommons\.com\/(?:v2\/)?events\/([a-f0-9]+)\/?(?:[?#].*)?$/.exec(event?.url || "")?.[1];
  if (event?.date && LOS_ALTOS_TEEN_DND_DATES[teenGameId] === event.date
      && /\bgame is full\b/i.test(event.description || "")
      && /\bteen drop[ -]?ins to watch the game are welcome\b/i.test(event.description || "")) {
    const spectatorNote = "Player seats are full. Teen spectators are welcome; check in at the adult reference desk.";
    event = {
      ...event,
      blurb: "Watch the teen Dungeons and Dragons game at Los Altos Library; player seats are currently full.",
      attendanceNote: (event.attendanceNote || "").includes(spectatorNote) ? event.attendanceNote
        : [event.attendanceNote, spectatorNote].filter(Boolean).join(" "),
    };
  }
  const sjplId = /^https:\/\/sjpl\.bibliocommons\.com\/(?:v2\/)?events\/([a-f0-9]+)\/?(?:[?#].*)?$/.exec(event?.url || "")?.[1];
  // The organizer announced the December lineup after SJPL posted its
  // template. Both list 7 PM, but the finish differs by half an hour.
  // https://www.pcsj.org/events/3rd-thurs-121726
  // https://sjpl.bibliocommons.com/events/693c82bd8b29ea2800c3f735
  if (sjplId === "693c82bd8b29ea2800c3f735" && event.date === "2026-12-17"
      && event.venue === "Willow Glen Library" && event.time === "7:00 PM") {
    if (event.endTime === "9:00 PM") {
      const note = "The library lists a 9 PM finish. Poetry Center San José lists 9:30 PM. Confirm the end time with Willow Glen Library.";
      event = { ...event, endTime: null, attendanceStatus: "needs-confirmation" };
      if (!event.attendanceNote?.includes(note)) {
        event.attendanceNote = [event.attendanceNote, note].filter(Boolean).join(" ");
      }
    }
    // Match only the unresolved announcement, including retained copy with
    // the host already moved to the preview. Keep later library instructions.
    const raw = /^Third Thursdays is a monthly poetry program in partnership with Poetry Center San José and hosted by local poet Mighty Mike McGee! This month - Poetry Center San Jose Presents: Featured Poet: TBD Open mic to follow\./i;
    const reviewed = /^(?:Local poet Mighty Mike McGee hosts Third Thursdays, a monthly poetry program presented in partnership with Poetry Center San José\. )?This month['’]s featured poet has yet to be announced\. An open mic follows the reading\./;
    const opening = "Signups to read start at 6:30 PM. Jinah reads after the first seven or eight open mic poets.";
    const description = event.description?.replace(raw, opening).replace(reviewed, opening);
    if (description?.startsWith(opening) && (description !== event.description || !event.blurb || event.blurb.includes("Mighty Mike McGee"))) {
      event = { ...event, description, blurb: "Brandon Luu hosts the Poetry Center San José open mic with featured poet Jinah." };
    }
  }
  // The Dec 17 library post gives a different number. Use the program
  // operator's appointment line for Bascom, preserving revised contacts.
  // https://mysourcewise.com/programs-services/medicare-options/appointments/
  // https://sjpl.bibliocommons.com/events/6aecc7aff4d1423e2ce5c79a
  if (sjplId === "6aecc7aff4d1423e2ce5c79a" && event.date === "2026-12-17"
      && event.venue === "Bascom Library" && event.title?.includes("HICAP")
      && /\bone-on-one (?:counseling )?appointment\b/i.test(event.description || "")) {
    const description = event.description.replace(/\b(call )\(408\) 350-3239\b/i, "$1(408) 350-3288");
    if (description !== event.description) event = { ...event, description };
  }
  // Milpitas tags the club for teens and adults but also expressly
  // welcomes children attending with caregivers. Check raw and reviewed copy.
  // https://sccl.bibliocommons.com/events/6934d94204caba2f00d3a3dd
  // https://sccl.bibliocommons.com/events/6934d94204caba2f00d3a3de
  if (event?.source === "Santa Clara County Library" && event.venue === "Milpitas Library"
      && event.title === "Mend with Friends" && !event.kidFriendly
      && /Children are welcome to (?:accompany their caregiver and learn alongside them|attend and learn with their caregivers)\./i.test(event.description || "")) {
    event = { ...event, kidFriendly: true };
  }
  // SJPL lists this recurring Joyce Ellington series as family entertainment.
  // https://sjpl.bibliocommons.com/v2/events/6aa4453c65abe8002a78720d
  if (sjplId && event.source === "San Jose Public Library" && event.venue === "Joyce Ellington Library"
      && /^Game On at the Library$/i.test(event.title || "") && /\bboard games?\b/i.test(event.description || "")
      && event.category !== "family") {
    event = { ...event, category: "family" };
  }
  // Willow Glen repeats the conflicting clocks in each occurrence's own text.
  // Require both current instructions and preserve the other entry conditions.
  // https://sjpl.bibliocommons.com/v2/events/691fb8c1dff9d93e00d10dc8
  const pickupAt60 = /A limited number of tickets will be distributed at the Information Desk 60 minutes prior to the start of Storytime\./i;
  const pickupAt30 = /A limited number of tickets will be distributed at the Information Desk 30 minutes prior to the start of Storytime\./i;
  if (sjplId && event.title === "Family Storytime" && event.venue === "Willow Glen Library"
      && pickupAt60.test(event.description || "") && pickupAt30.test(event.attendanceNote || "")) {
    const warning = "The library publishes conflicting ticket pickup instructions (60 or 30 minutes before storytime). Confirm pickup timing with Willow Glen Library.";
    const remainingNote = event.attendanceNote.replace(pickupAt60, "").replace(pickupAt30, "").replace(/\s{2,}/g, " ").trim();
    event = {
      ...event,
      attendanceStatus: "needs-confirmation",
      description: event.description.replace(pickupAt60, warning),
      attendanceNote: [remainingNote, "The library's description says ticket pickup starts 60 minutes before storytime. Its signup instructions say 30 minutes. Confirm pickup timing with Willow Glen Library."].filter(Boolean).join(" "),
      ...(event.blurb ? { blurb: event.blurb.replace(pickupAt60, warning).replace(pickupAt30, "").trim() } : {}),
    };
  }
  // These dated Calabazas occurrences give two incompatible print limits.
  // Preserve the source text and disclose the ambiguity without selecting a
  // limit. Stop adding the note when either conflicting clause is corrected.
  // Evidence: docs/qa/2026-10-30-2007-fact-check.md and
  // docs/qa/2026-11-07-2207z-fact-check.md (fresh exact-ID responses).
  if (event?.date && CALABAZAS_PRINT_LIMIT_DATES[sjplId] === event.date
      && /\bDesigns must print in 1 hour 45 minutes\b/i.test(event.description || "")
      && /\bhave a print time of under 45 minutes\b/i.test(event.description || "")) {
    const printLimitNote = "The library lists conflicting print-time limits (45 minutes and 1 hour 45 minutes). Confirm your design's limit with Calabazas Library at cz.sjpl@sjlibrary.org.";
    if (!(event.attendanceNote || "").includes(printLimitNote)) {
      event = { ...event, attendanceNote: [event.attendanceNote, printLimitNote].filter(Boolean).join(" ") };
    }
  }
  // The library copied this cadence into the October 24 and November 21
  // Saturday listings. Use each dated occurrence when the two disagree.
  if (sjplId && event.date && event.venue === "Calabazas Library") {
    const day = new Date(`${event.date}T12:00:00Z`);
    const cadence = /\bCome join us the first Thursday of the month for our(?= monthly Calabazas Teens Reach meeting\b)/i;
    if (Number.isFinite(day.getTime()) && (day.getUTCDay() !== 4 || day.getUTCDate() > 7)) {
      for (const field of ["description", "blurb", "attendanceNote"]) {
        if (cadence.test(event[field] || "")) {
          event = { ...event, [field]: event[field].replace(cadence, "Come join us for our") };
        }
      }
    }
  }
  // Evergreen's October and December occurrence pages repeat a fourth-Tuesday
  // schedule even on other dates. Keep the dated session and the separate
  // Friday program in both languages.
  // https://sjpl.bibliocommons.com/v2/events/6a5e909bf4e5db3d00c30f10
  // https://sjpl.bibliocommons.com/v2/events/6a6270e288e9bf280032dae4
  if (sjplId && event.date && event.venue === "Evergreen Library"
      && /^Music and Movement in Vietnamese and English(?: and Craft|, Plus a Craft)(?:\s*\/.*)?$/i.test(event.title || "")) {
    const day = new Date(`${event.date}T12:00:00Z`);
    const isFourthTuesday = day.getUTCDay() === 2 && day.getUTCDate() >= 22 && day.getUTCDate() <= 28;
    if (Number.isFinite(day.getTime()) && !isFourthTuesday) {
      for (const field of ["description", "blurb", "attendanceNote"]) {
        if (typeof event[field] !== "string") continue;
        const copy = event[field]
          .replace(/,\s+plus a special bilingual session on the fourth Tuesday of each month\.?/i, ".")
          .replace(/;\s*riêng thứ Ba tuần thứ tư hằng tháng sẽ có chương trình kể chuyện song ngữ đặc biệt\.?/iu, ".");
        if (copy !== event[field]) event = { ...event, [field]: copy };
      }
    }
  }
  // The sparse SJSU RSS body omits the card needed to use this public lab.
  // The library's access guide sets this condition for the program, rather
  // than individual dates. Apply it to existing occurrences of the exact
  // program URL so a new RSS date cannot lose it; never create occurrences.
  // A library card is not an event reservation or a virtual access condition.
  // https://events.sjsu.edu/event/open-lab-ai-center
  // https://sjlibrary.org/aicenter
  // Evidence: docs/qa/2026-10-31-1107-fact-check.md.
  if (!event?.virtual
      && /^https:\/\/events\.sjsu\.edu\/event\/open-lab-ai-center\/?$/.test(event?.url || "")) {
    const accessNote = "Bring a valid SJSU Tower Card or SJPL library card to use the AI Center.";
    // Plan cards show a short blurb. Calendar listings have a separate note.
    if (forDayPlan) {
      event = { ...event, blurb: "Drop in to try AI tools at King Library. Bring a valid SJSU Tower Card or SJPL library card." };
    }
    if (!(event.attendanceNote || "").includes(accessNote)) {
      event = { ...event, attendanceNote: [event.attendanceNote, accessNote].filter(Boolean).join(" ") };
    }
  }
  // The operator's Directions page confirms Picchetti at this exact address.
  // Repair the organizer's missing c in names and cached prose, without
  // inferring any occurrence, admission, or availability facts from the venue.
  // https://www.picchetti.com/Directions
  // Evidence: docs/qa/2026-10-26-0307-fact-check.md.
  if (!event?.virtual && event?.city === "cupertino"
      && /^Pic{1,2}hetti Ranch & Winery$/i.test(event?.venue || "")
      && /^13100 Montebello (?:Road|Rd)\.?, Cupertino(?:,? CA\.? ?(?:95014)?)?$/i.test(event?.address || "")) {
    const names = {};
    for (const field of ["title", "venue", "description", "blurb", "attendanceNote"]) {
      if (typeof event[field] !== "string") continue;
      const corrected = event[field].replace(/\bPichetti\b/gi, "Picchetti");
      if (corrected !== event[field]) names[field] = corrected;
    }
    if (Object.keys(names).length) event = { ...event, ...names };
  }
  // The operator brands this Sunnyvale pub "Fibbar MaGees", without an
  // apostrophe. Copy editing must not respell the proper name. Require its
  // actual street address and venue identity before repairing prose; a name
  // mentioned at another location is not enough. This does not confirm an
  // organizer's occurrence, clocks, admission, or registration state.
  // https://fibbars.com/
  // Evidence: docs/qa/2026-10-25-1207-fact-check.md.
  if (!event?.virtual && event?.city === "sunnyvale"
      && /^Fibbar Magee['’]?s$/i.test(event?.venue || "")
      && /^156 S\.? Murphy Ave(?:nue)?\.?, Sunnyvale(?:, CA(?: 94086)?)?$/i.test(event?.address || "")) {
    const names = {};
    for (const field of ["title", "venue", "description", "blurb", "attendanceNote"]) {
      if (typeof event[field] !== "string") continue;
      const corrected = event[field].replace(/\bFibbar Magee['’]?s\b/gi, "Fibbar MaGees");
      if (corrected !== event[field]) names[field] = corrected;
    }
    if (Object.keys(names).length) event = { ...event, ...names };
  }
  // Older LibCal snapshots inherited the civic center address from our config.
  // Repair only that known error at the library itself; off-site programs,
  // online events and the civic center's own events keep their locations.
  // https://www.losgatosca.gov/2828/Los-Gatos-Public-Library
  // Evidence: docs/qa/2026-10-21-1007-fact-check.md.
  if (!event?.virtual
      && (!event?.city || event.city === "los-gatos")
      && /^https:\/\/losgatosca\.libcal\.com\/event\//i.test(event?.url || "")
      && /^Los Gatos Library$/i.test(event?.venue || "")
      && /^110 E\.? (?:Main St(?:reet)?\.?), Los Gatos(?:, CA(?: 95030)?)?$/i.test(event?.address || "")) {
    event = { ...event, address: "100 Villa Ave, Los Gatos, CA 95030" };
  }
  // NUMU's exhibition pages give 106 E. Main Street as the visitor location;
  // newsletter intake instead picked up its mailing box. Limit this repair
  // to that museum, its own exhibition URLs, and the known mailing address.
  // It must survive the daily date change of an ongoing exhibition.
  // https://www.numulosgatos.org/exhibitions-2/belle-yang
  // Evidence: docs/qa/2026-10-16-0307-fact-check.md.
  if (!event?.virtual
      && /^https:\/\/(?:www\.)?numulosgatos\.org\/exhibitions-2\//i.test(event?.url || "")
      && /^(?:NUMU\s+)?New Museum Los Gatos(?:\s+\(NUMU\))?$/i.test(event?.venue || "")
      && /\bp\.?\s*o\.?\s+box\s+1904\b/i.test(event?.address || "")) {
    event = { ...event, address: "106 E. Main Street, Los Gatos, CA 95030" };
  }
  // TAPS marks this exact November 12–14 run sold out and links its in-person
  // waitlist policy. Localist's sparse body still omits that availability.
  // Keep this independent of the finish-time correction so neither notice
  // masks the other. Revised source clocks, admission text or booking states
  // pass through; this dated safeguard never creates another occurrence.
  // https://taps.stanford.edu/ourtown/ and /waitlist/
  // Evidence: docs/qa/2026-11-13-0107z-fact-check.md.
  if (!event?.virtual && event?.date >= "2026-11-12" && event.date <= "2026-11-14"
      && event.url === "https://events.stanford.edu/event/our-town"
      && /^Main Stage \| Our Town$/i.test(event.title || "") && event.venue === "Roble Gym"
      && event.time === "8:00 PM" && [null, undefined, "9:30 PM"].includes(event.endTime)
      && /\bno late seating\b/i.test(event.description || "")
      && [null, undefined, REGISTRATION_NONE, REGISTRATION_FULL, REGISTRATION_CLOSED].includes(event.registration)
      && !/\b(?:tickets?|seats?)\s+(?:are\s+)?(?:now\s+)?(?:available|on sale)\b|\b(?:booking|registration)\s+(?:has\s+)?reopened\b|\bno longer sold out\b/i.test(sourceText(event))) {
    event = { ...event, registration: event.registration === REGISTRATION_CLOSED ? REGISTRATION_CLOSED : REGISTRATION_FULL };
    if (!(event.attendanceNote || "").includes(OUR_TOWN_WAITLIST_NOTE)) {
      event.attendanceNote = [event.attendanceNote, OUR_TOWN_WAITLIST_NOTE].filter(Boolean).join(" ");
    }
  }
  const correction = CORRECTIONS.find((c) => {
    // A range is inclusive and must have both bounds. It can protect a
    // verified run or narrowly matched source conflict, never create dates.
    const matchesDate = c.date ? event?.date === c.date
      : Boolean(c.dateFrom && c.dateThrough && event?.date >= c.dateFrom && event?.date <= c.dateThrough);
    return matchesDate && (
      (c.id && event.id === c.id) || (c.url && event.url === c.url)
        || c.aliasUrls?.includes(event.url)
        || (c.title?.test(event.title || "") && c.venue?.test(event.venue || ""))
        || c.matches?.(event)
    );
  }) ?? sjplAttendanceCorrection(event, sjplId);
  const staleCopy = staleEventCopyFor(event);
  const facts = typeof correction?.facts === "function" ? correction.facts(event) : correction?.facts;
  const corrected = { ...event, ...facts };
  const closure = thanksgivingExhibitClosure(corrected);
  const exhibitSchedule = verifiedExhibitSchedule(corrected, closure?.nextVisit?.date ?? corrected.date);
  if (!correction && !staleCopy && !closure && !exhibitSchedule) return event;
  // A verified signup requirement cannot reopen a session whose current
  // provider metadata says full/closed or replace an appointment gate. A
  // full-seat correction likewise cannot reopen an explicitly closed window.
  if ((facts?.registration === REGISTRATION_REQUIRED
      && [REGISTRATION_FULL, REGISTRATION_CLOSED, REGISTRATION_APPOINTMENT].includes(event.registration))
      || (facts?.registration === REGISTRATION_FULL && event.registration === REGISTRATION_CLOSED)) {
    corrected.registration = event.registration;
  }
  const nextVisit = closure?.nextVisit ?? exhibitSchedule?.nextVisit;
  if (nextVisit) Object.assign(corrected, nextVisit);
  if (closure?.previousNote && corrected.attendanceNote) {
    corrected.attendanceNote = corrected.attendanceNote.replace(closure.previousNote, () => closure.note);
  }
  // Entry conditions supplement current booking/availability notices; never
  // replace a later sold-out, closed or organizer-confirmation message.
  // A retained listing may already carry one of several conditions.
  for (const note of [
    correction?.appendAttendanceNote, closure?.note,
    closure?.nextVisit === thanksgivingMondayVisit ? "Visits resume Monday, November 30." : null,
    exhibitSchedule?.note,
  ].flat()) {
    if (!note || corrected.attendanceNote?.includes(note)) continue;
    // Display cleanup straightens apostrophes in retained listings. Match
    // either spelling and restore the verified note without appending it again.
    const attendance = corrected.attendanceNote || "";
    const offset = attendance.replaceAll("’", "'").indexOf(note.replaceAll("’", "'"));
    corrected.attendanceNote = offset === -1
      ? [attendance, note].filter(Boolean).join(" ")
      : attendance.slice(0, offset) + note + attendance.slice(offset + note.length);
  }
  // Attendance notes also carry source copy and need the same verified fixes.
  for (const field of ["description", "blurb", "attendanceNote"]) {
    if (typeof corrected[field] !== "string") continue;
    for (const [pattern, replacement] of correction?.copyReplacements ?? []) {
      corrected[field] = corrected[field].replace(pattern, replacement);
    }
    if (staleCopy) {
      const copy = corrected[field];
      const cleaned = copy.replace(staleCopy, "");
      if (cleaned !== copy) corrected[field] = cleaned.trimStart();
    }
  }
  return corrected;
}

// ---------------------------------------------------------------------------
// Reference matching: is this copy talking about this event at all?
// ---------------------------------------------------------------------------

function comparable(value) {
  return String(value || "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

// Words that name a KIND of place rather than a specific one. Trimming them
// off the end leaves the part a reader actually says out loud: "Seven Trees
// Library" -> "seven trees". Kept to a suffix trim so the proper-name phrase
// stays contiguous ("San Jose Civic" is not a generic anything).
const GENERIC_VENUE_WORDS = new Set([
  "library", "branch", "center", "centre", "hall", "room", "rooms", "theater",
  "theatre", "museum", "school", "church", "gallery", "lounge", "campus",
  "auditorium", "public", "community", "regional", "main", "the",
]);

function venueCore(venue) {
  const tokens = comparable(venue).split(" ").filter(Boolean);
  while (tokens.length > 1 && GENERIC_VENUE_WORDS.has(tokens.at(-1))) tokens.pop();
  return tokens.join(" ");
}

const TITLE_STOPWORDS = new Set([
  "the", "and", "for", "with", "your", "our", "their", "this", "that", "free",
  "annual", "weekly", "monthly", "special", "join", "come",
]);

function singular(token) {
  if (token.length > 4 && token.endsWith("ies")) return `${token.slice(0, -3)}y`;
  if (/(?:ss|sh|ch|x|z)es$/.test(token)) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) return token.slice(0, -1);
  return token;
}

// The one word a reader would keep if they dropped the registration title:
// "Playdates for Children and Their Caregivers" -> "playdate".
function titleHeadNoun(rawTitle) {
  const body = rawTitle.match(/^[^:]{1,32}:\s+(.+)$/)?.[1] ?? rawTitle;
  for (const token of comparable(body).split(" ")) {
    if (token.length >= 5 && !TITLE_STOPWORDS.has(token)) return singular(token);
  }
  return "";
}

export function copyMentionsEvent(text, event) {
  const rawTitle = String(event?.rawTitle || event?.title || "").split(/\s[–—-]\s/)[0];
  const title = comparable(rawTitle);
  const copy = comparable(text);
  if (title.length >= 5 && copy.includes(title)) return true;
  // Intros often omit a category prefix: "the balloon car derby" still
  // refers to "STEM: Balloon Car Derby" and needs the same attendance guard.
  const withoutPrefix = comparable(rawTitle.match(/^[^:]{1,32}:\s+(.+)$/)?.[1]);
  if (withoutPrefix.length >= 10 && withoutPrefix.includes(" ") && copy.includes(withoutPrefix)) return true;

  // A reader-facing reference names the place and the kind of thing rather
  // than the registration title: the 2026-09-09 "Also on the calendar" intro
  // said "the Seven Trees playdate" for "Playdates for Children and Their
  // Caregivers", so no title path matched and the whole unsupported() guard
  // skipped the event. Require BOTH halves — a venue alone sweeps in every
  // event at that address, a head noun alone every playdate in the county.
  const core = venueCore(event?.venue);
  const head = titleHeadNoun(rawTitle);
  if (core.length < 6 || head.length < 5 || !copy.includes(core)) return false;
  return copy.split(" ").some((token) => singular(token) === head);
}

// ---------------------------------------------------------------------------
// Source-grounded fact checks
// ---------------------------------------------------------------------------

// Everything the SOURCE says, never the model's earlier blurb. An empty or
// truncated description is not permission to invent an age gate or an act.
function sourceText(event) {
  return [
    event?.rawTitle,
    event?.title,
    event?.description,
    event?.attendanceNote,
    ...(Array.isArray(event?.sourceAudiences) ? event.sourceAudiences : []),
  ].filter(Boolean).join(" ");
}

function splitSentences(text) {
  const parts = [];
  let start = 0;
  for (const m of text.matchAll(/[.!?]+(?:\s+|$)/g)) {
    parts.push({ start, end: m.index + m[0].length });
    start = m.index + m[0].length;
  }
  if (start < text.length) parts.push({ start, end: text.length });
  return parts;
}

// Attribute a claim to this event only when the sentence carrying it refers to
// the event. The 2026-09-09 intro packed three events into one sentence, so
// validating every claim in a string against every event it mentions would
// blank copy that was right about a different one. Single-sentence copy (a
// card blurb) is about its own event by construction.
function claimAppliesToEvent(copy, index, event) {
  const sentences = splitSentences(copy);
  if (sentences.length < 2) return true;
  const sentence = sentences.find((s) => index >= s.start && index < s.end);
  return !sentence || copyMentionsEvent(copy.slice(sentence.start, sentence.end), event);
}

const COURSE_LEVEL_WORDS = {
  zero: 0, cero: 0, one: 1, uno: 1, two: 2, dos: 2, three: 3, tres: 3,
  four: 4, cuatro: 4, five: 5, cinco: 5, six: 6, seis: 6,
  seven: 7, siete: 7, eight: 8, ocho: 8, nine: 9, nueve: 9, ten: 10, diez: 10,
};
const COURSE_LEVEL_VALUE = String.raw`(?:\d{1,2}|${Object.keys(COURSE_LEVEL_WORDS).join("|")})`;
const COURSE_LEVEL_LABEL = String.raw`(?:levels?|nivel(?:es)?)`;
const COURSE_LEVEL_RE = new RegExp(String.raw`\b${COURSE_LEVEL_LABEL}[\s-]*(${COURSE_LEVEL_VALUE})\b`, "gi");
const COURSE_LEVEL_RANGE_RE = new RegExp(
  String.raw`^\s*(?:[-–—/]|to|through|and|or|a|al|y|o|&)\s*(?:${COURSE_LEVEL_LABEL}\s*)?${COURSE_LEVEL_VALUE}\b`, "i",
);

function singleCourseLevel(text) {
  const levels = new Set();
  for (const claim of String(text || "").matchAll(COURSE_LEVEL_RE)) {
    // Ranges and descriptions of several classes do not establish one level.
    if (COURSE_LEVEL_RANGE_RE.test(text.slice(claim.index + claim[0].length))) return null;
    levels.add(COURSE_LEVEL_WORDS[claim[1].toLowerCase()] ?? Number(claim[1]));
  }
  return levels.size === 1 ? [...levels][0] : null;
}

const AGE_CLAIM_PATTERNS = [
  // Copied listings can spell a two-year span as "ages 1 and 2".
  { re: /\bages?\s+(\d{1,2})\s+(?:and|&)\s+(\d{1,2})\b(?!\s*(?:[-–—+]|(?:months?|and|or|to|through|thru)\b))/gi, adjacent: true },
  { re: /\bages?\s+(\d{1,2})\s*(?:[-–—]|to|through|thru)\s*(\d{1,2})\b/gi, open: false },
  { re: /\bages?\s+(\d{1,2})\s*\+/gi, open: true },
  { re: /\bages?\s+(\d{1,2})\s+(?:and|&)\s+(?:up|older|over)\b/gi, open: true },
];

function ageClaims(text) {
  const claims = [];
  for (const { re, open, adjacent } of AGE_CLAIM_PATTERNS) {
    for (const m of String(text || "").matchAll(re)) {
      const lo = Number(m[1]);
      const hi = open ? null : Number(m[2]);
      if (adjacent && hi !== lo + 1) continue;
      claims.push({ lo, hi, index: m.index });
    }
  }
  return claims;
}

// The widest span the source itself vouches for. SJPL publishes several at
// once — a BiblioCommons audience tag ("Young Children, ages 0-5"), a
// recommended span ("ages 2 – 6"), and per-session gates ("(ages 3-8)") — and
// any of them can be the one a sentence is quoting, so they are unioned rather
// than required to agree.
function ageBounds(claims) {
  if (!claims.length) return null;
  return {
    lo: Math.min(...claims.map((c) => c.lo)),
    hi: claims.some((c) => c.hi === null) ? null : Math.max(...claims.map((c) => c.hi)),
  };
}

function ageClaimSupported(claim, bounds) {
  if (!bounds || claim.lo < bounds.lo) return false;
  if (bounds.hi === null) return true;
  return claim.hi !== null && claim.hi <= bounds.hi;
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const ORDINALS = { "1st": 1, first: 1, "2nd": 2, second: 2, "3rd": 3, third: 3, "4th": 4, fourth: 4, "5th": 5, fifth: 5 };

// A series that runs a different activity each session publishes its WHOLE
// schedule on every occurrence, in one of two shapes:
//   "2nd Wednesday: Superhero Obstacle Course (ages 3-8)"   (ordinal weekday)
//   "Thursday, September 10: Bug headbands"                 (calendar date)
// Both mean a reader on one date must be told that date's activity and no
// other. The Craft Tuesdays & Thursdays corrections above exist because a
// cached blurb advertised the previous session's craft; this parser makes that
// failure detectable from the source instead of by hand-entry.
const ROTATION_MARKER = new RegExp(
  String.raw`\b(?:(1st|2nd|3rd|4th|5th|first|second|third|fourth|fifth)\s+(${WEEKDAYS.join("|")})`
    + String.raw`|(?:(?:${WEEKDAYS.join("|")}),?\s+)?(${MONTHS.join("|")})\s+(\d{1,2}))\s*:\s+`,
  "gi",
);
// Where a schedule stops and the program's standing notes begin.
const ROTATION_TRAILER = /\b(?:free|recommended|registration|please|supplies|space is|all ages|this program|no registration)\b/i;

function parseSessionRotation(source) {
  const text = String(source || "");
  const markers = [...text.matchAll(ROTATION_MARKER)];
  // One marker is a date mentioned in passing; a rotation is a list.
  if (markers.length < 2) return [];
  return markers.map((m, i) => {
    const start = m.index + m[0].length;
    const end = i + 1 < markers.length ? markers[i + 1].index : text.length;
    let activity = text.slice(start, end);
    const trailer = activity.search(ROTATION_TRAILER);
    if (trailer >= 0) activity = activity.slice(0, trailer);
    return {
      ordinal: m[1] ? ORDINALS[m[1].toLowerCase()] : null,
      weekday: m[2] ? WEEKDAYS.indexOf(m[2].toLowerCase()) : null,
      month: m[3] ? MONTHS.indexOf(m[3].toLowerCase()) + 1 : null,
      day: m[4] ? Number(m[4]) : null,
      // Parentheticals carry the per-session age gate, which is checked as an
      // age claim in its own right, not as part of the activity's name.
      activity: activity.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim(),
    };
  }).filter((entry) => entry.activity);
}

/**
 * The scheduled activity for this event's OWN date, or "" when the source
 * publishes no rotation (or publishes one keyed to a different weekday than
 * the occurrence, which is a mismatch we decline to guess at).
 *
 * September 2026's Wednesdays are 2/9/16/23/30, so Sept 9 is the 2nd
 * Wednesday: "Superhero Obstacle Course".
 */
export function rotationActivityForOccurrence(event) {
  return rotationEntryForOccurrence(event)?.activity || "";
}

function rotationEntryForOccurrence(event) {
  const rotation = parseSessionRotation(sourceText(event));
  if (!rotation.length) return null;
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(event?.date || ""));
  if (!parts) return null;
  const [year, month, day] = parts.slice(1).map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const ordinal = Math.ceil(day / 7);
  return rotation.find((entry) => (entry.ordinal !== null
    ? entry.ordinal === ordinal && entry.weekday === weekday
    : entry.month === month && entry.day === day)) || null;
}

// "this week's playdate is the superhero obstacle course for ages 3 to 8" —
// subject captured separately so the claim can be tied to the event's own head
// noun. "this week's plan is a great one" is editorial voice, not a fact.
const SESSION_ACTIVITY_RE = /\bthis\s+(?:week|month)['’]?s\s+([\p{L}'’-]+(?:\s+[\p{L}'’-]+){0,2}?)\s+(?:is|will\s+be)\s+(?:the\s+|an?\s+)?([^.;,()]{3,60})/giu;
const ACTIVITY_TAIL = /\s+\b(?:for|at|on|in|with|from|starting|beginning)\b.*$/i;

/**
 * Validate source claims, not the model's earlier blurb. Empty/truncated
 * descriptions are not permission to invent whether an act is a cover band,
 * who a program is for, or which week's activity a reader will find.
 */
export function eventCopyFactConflict(text, event) {
  const copy = String(text || "");
  const source = sourceText(event);
  // A fundraiser alone establishes neither the condition nor the origin
  // of the books. Village Square's cached previews have claimed both.
  // https://sjpl.bibliocommons.com/v2/events/6a7a4253b44674e2601d0637
  if (event?.source === "San Jose Public Library" && /\bbook sale\b/i.test(event.title || "")) {
    for (const detail of [/\b(?:used|second[- ]?hand|pre[- ]?owned) books?\b/gi, /\bdonated books?\b/gi]) {
      if (source.match(detail)) continue;
      for (const claim of copy.matchAll(detail)) {
        if (claimAppliesToEvent(copy, claim.index, event)) return "unsupported book sale inventory";
      }
    }
  }
  // Limited space, a tutor or help from a librarian doesn't establish group size.
  // Campbell's signup cap is 30. The same previews recur under new event IDs.
  // https://sccl.bibliocommons.com/events/6b108743492d0100ecea7b43
  // https://sjpl.bibliocommons.com/events/6a56c6a717f387c203a5224b
  // https://sjpl.bibliocommons.com/events/6b0e2861aaa9d702a9277c33
  if ((event?.source === "San Jose Public Library" || event?.source === "Santa Clara County Library")
      && /^(?:ESL (?:Conversation|Writing) Club|Library Tech Help)\b/i.test(event.title || "")) {
    for (const format of [/\bsmall[-\s]+groups?\b/gi, /\b(?:one[-\s]on[-\s]one|1[-\s]on[-\s]1|1:1)\b/gi]) {
      if (source.match(format)) continue;
      for (const claim of copy.matchAll(format)) {
        if (claimAppliesToEvent(copy, claim.index, event)) return "unsupported library session format";
      }
    }
  }
  // SJPL's ICAN storytime lists literacy activities. In the Vietnamese
  // description, “song ngữ” means bilingual and provides no evidence of singing.
  // https://sjpl.bibliocommons.com/v2/events/6a85ecc5bf1aec09082bb801
  // Los Altos lists music and movement without promising a singalong.
  // https://sccl.bibliocommons.com/v2/events?series=69b0a6376583d22e3c0e9483
  if ((event?.source === "San Jose Public Library" && /^Vietnamese Storytime with ICAN$/i.test(event.title || ""))
      || (event?.source === "Santa Clara County Library" && event.venue === "Los Altos Library"
        && event.title === "Preschool Storytime")) {
    const singing = /\b(?:sing(?:s|ing|alongs?)?|songs?(?!\s+ngữ))\b/gi;
    if (!singing.test(source) && !/\bhát\b/i.test(source)) {
      for (const claim of copy.matchAll(singing)) {
        if (claimAppliesToEvent(copy, claim.index, event)) return "unsupported storytime singing";
      }
    }
  }
  // Cupertino teaches baby signs. Only mention playtime if the program includes it.
  // https://sccl.bibliocommons.com/v2/events/6a862ab593b500003ff6292a
  if (event?.source === "Santa Clara County Library" && event.venue === "Cupertino Library"
      && event.title === "Baby Sign and Sing" && !/\bplay(?:time|ing)?\b/i.test(source)) {
    for (const claim of copy.matchAll(/\bplay(?:time|ing)?\b/gi)) {
      if (claimAppliesToEvent(copy, claim.index, event)) return "unsupported baby playtime";
    }
  }
  // "Art and storytime" establishes an art-viewing program, not making art.
  // Check newly generated variants as well as the known cached sentence.
  if (museumMinisWithoutArtMaking(event)) {
    for (const claim of copy.matchAll(new RegExp(ART_MAKING_ACTIVITY.source, "gi"))) {
      if (claimAppliesToEvent(copy, claim.index, event)) return "unsupported art-making activity";
    }
  }
  // A language class's heading and body can disagree (SJPL's Nivel 1 / nivel
  // cero listing). Neither alone establishes a definite course level. Check
  // fresh source text so a resolved disagreement stops blocking level claims.
  const title = [event?.rawTitle, event?.title].filter(Boolean).join(" ");
  if (/\b(?:english|esl|ell|ingl[eé]s)\b/i.test(title)) {
    const titleLevel = singleCourseLevel(title);
    const descriptionLevel = singleCourseLevel(event?.description);
    if (titleLevel !== null && descriptionLevel !== null && titleLevel !== descriptionLevel) {
      for (const claim of copy.matchAll(COURSE_LEVEL_RE)) {
        if (claimAppliesToEvent(copy, claim.index, event)) return "conflicting source course levels";
      }
    }
  }
  // The Meetup integration supplies a group credit instead of an event
  // description. A cafe/pub venue or figure-drawing title cannot establish
  // refreshments or a live model; reject those additions in carried, cached
  // and newly generated copy unless the source actually names them.
  if (event?.source === "Meetup" && /^Meetup event by [^\n]+\.?$/.test(String(event.description || "").trim())) {
    if ((/\b(?:over|with)\s+(?:a\s+)?coffee\b/i.test(copy) && !/\bcoffee\b/i.test(source))
        || (/\b(?:over|with)\s+(?:a\s+)?drinks?\b/i.test(copy)
          && !/\b(?:coffee|drinks?|beverages?|beer|wine|cocktails?)\b/i.test(source))) {
      return "unsupported refreshments in sparse Meetup listing";
    }
    if (/\blive\s+models?\b/i.test(copy) && !/\blive\s+models?\b/i.test(source)) {
      return "unsupported live model in sparse Meetup listing";
    }
    // A company in the title does not establish the jobs or affiliations of
    // people attending. A group credit is not an attendee/speaker biography.
    const title = [event.rawTitle, event.title].filter(Boolean).join(" ");
    for (const role of copy.matchAll(/\b(founder|engineer|employee|representative)s?\b/gi)) {
      if (!new RegExp(`\\b${role[1]}s?\\b`, "i").test(title)) {
        return "unsupported attendee role in sparse Meetup listing";
      }
    }
    if (/\baudience\s+(?:suggestions|prompts)\b/i.test(copy)
        && !/\baudience\s+(?:suggestions|prompts)\b/i.test(title)) {
      return "unsupported performance format in sparse Meetup listing";
    }
    if (/\bwatch\b[^.!?]*\bimprovis(?:ers?|ation)\b/i.test(copy)
        && !/\b(?:watch|performance|show)\b/i.test(title)) {
      return "unsupported spectator format in sparse Meetup listing";
    }
  }
  // A virtual event may name its organizing library as the venue. That is not
  // a physical destination; check carried/cached copy as well as new blurbs.
  if (event?.virtual === true
      && /\b(?:session|class|workshop|program|meeting|club)\s+(?:at|in)\s+the\s+library\b/i.test(copy)) {
    return "physical library attendance for online event";
  }
  if (/\b(?:cover|tribute)[\s-]+(?:bands?|acts?|groups?|artists?)\b/i.test(copy)
      && !/\b(?:cover|tribute)\b/i.test(source)) return "unsupported cover/tribute identity";
  if (/\b(?:original|founding)\s+(?:members?|vocalists?|singers?|lineup)\b/i.test(copy)
      && !/\b(?:original|founding)\s+(?:members?|vocalists?|singers?|lineup)\b/i.test(source)) {
    return "unsupported original-member identity";
  }
  if (/\bbanda\b/i.test(copy) && !/\bbanda\b/i.test(source)) return "unsupported banda genre";

  // Free homework help does not promise tutoring in every subject. SCCLD's
  // in-person program names Math and English; its separate online service
  // explicitly offers any subject. Require that broader promise in this
  // event's own source, including when checking carried or cached blurbs.
  // https://sccld.org/volunteer/ and https://sccld.org/kids-subject/learning/
  if (/\bhomework\b/i.test(event?.rawTitle || event?.title || "")
      && !/\b(?:any|all|every)\s+(?:school\s+|academic\s+)?subjects?\b/i.test(source)) {
    for (const claim of copy.matchAll(/\b(?:any|all|every)\s+(?:school\s+|academic\s+)?subjects?\b/gi)) {
      if (claimAppliesToEvent(copy, claim.index, event)) return "unsupported tutoring subject coverage";
    }
  }

  // This Delphian series lists the Bach, Mozart and other composer families;
  // "dynasties" in its title is not evidence of a program about royalty.
  // Evidence: docs/qa/2026-10-14-night-fact-check.md.
  if (/^Delphian Lectures: Meet the Instruments & Meet the Dynasties$/i.test(event?.title || "")
      && /\b(?:Bach|Mozart|Schumann|Strauss) Family\b/i.test(source)
      && !/\broyal\b/i.test(source)) {
    for (const claim of copy.matchAll(/\broyal (?:dynast(?:y|ies)|famil(?:y|ies))\b/gi)) {
      if (claimAppliesToEvent(copy, claim.index, event)) return "unsupported royal-dynasty topic";
    }
  }

  const bounds = ageBounds(ageClaims(source));
  for (const claim of ageClaims(copy)) {
    if (!claimAppliesToEvent(copy, claim.index, event)) continue;
    if (!ageClaimSupported(claim, bounds)) return "unsupported age range";
  }

  const head = titleHeadNoun(String(event?.rawTitle || event?.title || "").split(/\s[–—-]\s/)[0]);
  const scheduled = comparable(rotationActivityForOccurrence(event));
  const normalizedCopy = comparable(copy);
  const normalizedSource = comparable(source);
  for (const m of copy.matchAll(SESSION_ACTIVITY_RE)) {
    if (!claimAppliesToEvent(copy, m.index, event)) continue;
    // The claim has to be ABOUT this event: "this week's playdate is …" for a
    // playdate, not "this week's lineup is …" borrowed from a neighbouring
    // sentence.
    if (!head || !comparable(m[1]).split(" ").some((token) => singular(token) === head)) continue;
    const named = comparable(m[2].replace(ACTIVITY_TAIL, ""));
    if (named.length < 6 || !named.includes(" ")) continue;
    if (!normalizedSource.includes(named)) return "unsupported session activity";
    if (scheduled && !scheduled.includes(named) && !named.includes(scheduled)) {
      return "another session's rotation activity";
    }
  }

  // The same wrong-week claim without the "this week's X is Y" frame: naming a
  // rotation entry that belongs to a different session, and only that one.
  if (scheduled) {
    const strays = parseSessionRotation(source)
      .map((entry) => comparable(entry.activity))
      .filter((activity) => activity.length >= 6 && activity.includes(" ")
        && !scheduled.includes(activity) && normalizedCopy.includes(activity));
    if (strays.length && !normalizedCopy.includes(scheduled)) return "another session's rotation activity";
  }
  return null;
}
