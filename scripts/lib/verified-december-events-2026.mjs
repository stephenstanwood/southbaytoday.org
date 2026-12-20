import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { displayDate, parseDatePT } from "./dates.mjs";

// The newsletter snapshot dropped the December 9 occurrence after that date.
// Visit San Jose confirms the show runs nightly through January 3.
const snowfallOnTheCircle = applyVerifiedEventFacts({
  id: "inbound-7f6195a49aa38796",
  title: "Snowfall on the Circle",
  date: "2026-12-09",
  city: "san-jose",
  category: "community",
  cost: null,
  description: "A light show with holiday music and snow flurries runs every 30 minutes, starting at 6 PM nightly through January 3.",
  blurb: "See snow flurries and a holiday light show at the Circle of Palms.",
  url: "https://sjdowntown.com/event-details/?slug=snowfall-on-the-circle",
  source: "City Newsletter",
  kidFriendly: false,
});
const snowfallScheduleUrl = "https://www.sanjose.org/events/snowfall-circle";

// History San José's December 4 newsletter and a participating museum
// confirm the December 19 event even when the organizer's calendar omits it.
// https://historysanjose.org/programs-events/
// https://www.chcp.org/event-6918749
const verifiedOccurrences = [
  {
    // Visit San Jose removed its listing. The box office and AXS still list
    // the March 20 show. Bridge the gap until the 90-day Ticketmaster feed.
    // https://www.axs.com/events/1538329/the-bald-and-the-beautiful-tickets
    id: "sanjosetheaters-d41036745b3bc769",
    title: "The Bald and the Beautiful Live: Very Bald, Very Beautiful",
    date: "2027-03-20",
    displayDate: "Sat, Mar 20",
    time: "7:30 PM",
    endTime: null,
    venue: "Center for the Performing Arts",
    address: "255 South Almaden Boulevard, San Jose, CA 95113",
    city: "san-jose",
    category: "arts",
    cost: "paid",
    description: "Trixie Mattel and Katya Zamolodchikova bring their comedy podcast to the stage.",
    blurb: "See Trixie Mattel and Katya Zamolodchikova perform The Bald and the Beautiful live.",
    url: "https://www.ticketmaster.com/the-bald-and-the-beautiful-live-san-jose-california-03-20-2027/event/1C0064F195F0B0D1",
    source: "Ticketmaster",
    kidFriendly: false,
    fallbackThrough: "2026-12-20",
  },
  {
    // Cantor lists a second December 12 tour at 3 PM with its own event page.
    // https://events.stanford.edu/department/cantor_arts_center/calendar
    id: "stanford-53737452675144-2026-12-12",
    title: "Public Tour | A Closer Look",
    date: "2026-12-12",
    displayDate: "Sat, Dec 12",
    time: "3:00 PM",
    endTime: "4:00 PM",
    venue: "Cantor Arts Center",
    address: "328 Lomita Drive, Stanford, CA 94305",
    city: "palo-alto",
    category: "arts",
    cost: "free",
    description: "A guide leads a discussion of three or four works connected by a theme. Check in at the visitor services desk.",
    blurb: "Look closely at a few artworks with a guide at the Cantor Arts Center.",
    url: "https://events.stanford.edu/event/copy-of-public-tour-a-closer-look",
    source: "Stanford Events",
    kidFriendly: false,
    image: "https://localist-images.azureedge.net/photos/53737452629063/huge/f500728ae5e56c44731683d92cf98a10c5fbbf1e.jpg",
    occurrenceEvidence: {
      kind: "first-party-occurrence-page",
      sourceUrl: "https://events.stanford.edu/event/copy-of-public-tour-a-closer-look",
      date: "2026-12-12",
      time: "3:00 PM",
    },
    distinctShowtime: true,
  },
  // The museum posted both 11 AM openings. The rolling browser feed can
  // advance to the following weekend while that day's opening is still ahead.
  // The December 6 daily schedule put a members-only hour before public entry.
  // https://www.thetech.org/explore/upcoming-events/
  // https://www.thetech.org/visit/daily-schedule
  ...[
    ["83a4803c84f1", "2026-12-06", "Sun, Dec 6"],
    ["83b590f86099", "2026-12-20", "Sun, Dec 20"],
  ].map(([id, date, dateLabel]) => ({
    id,
    title: "Polar Play Days",
    date,
    displayDate: dateLabel,
    time: "11:00 AM",
    endTime: null,
    venue: "The Tech Interactive",
    address: "201 S Market St, San Jose, CA 95113",
    city: "san-jose",
    category: "family",
    cost: "paid",
    description: "Try hands-on, winter-themed STEM activities at The Tech Interactive during Polar Play Days.",
    url: "https://tickets.thetech.org/events/f4a8a127-14ee-4150-ca58-24df1287e87c",
    source: "The Tech Interactive",
    kidFriendly: true,
    occurrenceEvidence: {
      kind: "first-party-occurrence-page",
      sourceUrl: "https://www.thetech.org/explore/upcoming-events/",
      date,
      time: "11:00 AM",
    },
  })),
  {
    // The library still lists this occurrence when it drops out of the feed.
    id: "sjpl-6a3f10c0f56bd86e00b95e70",
    title: "Language and Culture Swap",
    date: "2026-12-12",
    displayDate: "Sat, Dec 12",
    time: "4:30 PM",
    endTime: "5:30 PM",
    venue: "Alum Rock Library",
    address: "3090 Alum Rock Ave San Jose",
    city: "san-jose",
    category: "education",
    cost: "free",
    description: "Practice English or Spanish with neighbors by sharing language and culture.",
    registration: "none",
    registrationClosesBy: null,
    attendanceStatus: "needs-confirmation",
    attendanceNote: "The signup panel says registration is required. The event description says it is optional. Confirm registration with Alum Rock Library.",
    url: "https://sjpl.bibliocommons.com/events/6a3f10c0f56bd86e00b95e70",
    source: "San Jose Public Library",
    kidFriendly: false,
    sourceAudiences: ["Adults, ages 18+", "Seniors, ages 65+", "Teens, ages 12-18"],
    audienceAge: "all",
    occurrenceEvidence: {
      kind: "first-party-occurrence-page",
      sourceUrl: "https://sjpl.bibliocommons.com/events/6a3f10c0f56bd86e00b95e70",
      date: "2026-12-12",
      time: "4:30 PM",
    },
  },
  {
    id: "historysj-15dab78f24f4b614",
    title: "History Park Heritage Holiday",
    date: "2026-12-19",
    displayDate: "Sat, Dec 19",
    time: "2:00 PM",
    endTime: "6:00 PM",
    venue: "History Park",
    address: "635 Phelan Ave., San José",
    city: "san-jose",
    category: "community",
    cost: "paid",
    description: "Celebrate the holidays at History Park with crafts and performances. Santa visits from 2:30 to 5 PM.",
    url: "https://historysanjose.org/programs-events/",
    source: "History San Jose",
    kidFriendly: true,
    occurrenceEvidence: {
      kind: "first-party-occurrence-page",
      sourceUrl: "https://www.chcp.org/event-6918749",
      date: "2026-12-19",
      time: "2:00 PM",
    },
  },
];

export function isVerifiedDecemberOccurrence(event) {
  return verifiedOccurrences.some(verified => event.id === verified.id
    && event.source === verified.source && event.date === verified.date && event.time === verified.time);
}

export function missingVerifiedDecemberEvents(events, today) {
  const missing = verifiedOccurrences
    .filter(verified => verified.date >= today && today <= (verified.fallbackThrough ?? verified.date))
    .filter(verified => !events.some(event => (
      event.id === verified.id || (
        event.date === verified.date && event.source === verified.source && event.title === verified.title
        && (!verified.distinctShowtime || event.url === verified.url || event.time === verified.time)
      )
    )))
    .map(({ distinctShowtime, fallbackThrough, ...event }) => ({ ...event, occurrenceEvidence: { ...event.occurrenceEvidence } }));

  if (today > snowfallOnTheCircle.date && today <= snowfallOnTheCircle.endDate
      && !events.some(event => event.id === snowfallOnTheCircle.id
        || event.url === snowfallOnTheCircle.url || event.url === snowfallScheduleUrl)) {
    const { time } = snowfallOnTheCircle;
    missing.push({
      ...snowfallOnTheCircle,
      date: today,
      displayDate: displayDate(parseDatePT(today)),
      occurrenceEvidence: { kind: "first-party-calendar", sourceUrl: snowfallScheduleUrl, date: today, time },
    });
  }
  return missing;
}
