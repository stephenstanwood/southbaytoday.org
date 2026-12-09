// The Tech's December 6 calendar card and dated daily schedule confirm the
// 11 AM public opening after its members-only hour. A newer calendar response
// exposed only the following weekend's cards.
// https://www.thetech.org/explore/upcoming-events/
// https://www.thetech.org/visit/daily-schedule
//
// History San José's December 4 newsletter and a participating museum
// confirm the December 19 event even when the organizer's calendar omits it.
// https://historysanjose.org/programs-events/
// https://www.chcp.org/event-6918749
const verifiedOccurrences = [
  {
    id: "83a4803c84f1",
    title: "Polar Play Days",
    date: "2026-12-06",
    displayDate: "Sun, Dec 6",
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
      date: "2026-12-06",
      time: "11:00 AM",
    },
  },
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
  return verifiedOccurrences
    .filter(verified => verified.date >= today && !events.some(event => (
      event.id === verified.id || (
        event.date === verified.date && event.source === verified.source && event.title === verified.title
      )
    )))
    .map(event => ({ ...event, occurrenceEvidence: { ...event.occurrenceEvidence } }));
}
