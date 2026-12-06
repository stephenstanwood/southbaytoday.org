import { REGISTRATION_REQUIRED } from "../../src/lib/south-bay/eventFilters.mjs";

// Campbell shared this filtered registration catalog in its holiday announcement.
const specialEventsCatalog = "https://secure.rec1.com/CA/campbell-ca/catalog/index/7bf8fb001bf175c7f81a67b06e959630?filter=c2VhcmNoPSZjYXRlZ29yeSU1QjE0MjYwJTVEPTE%3D";
const kidsNightDates = ["2027-01-22", "2027-02-26", "2027-03-26", "2027-04-23", "2027-05-21"];

// Manually verified occurrences. See docs/event-source-refresh.md for the
// catalog and guide checks and the rules for updating this list.
export const CAMPBELL_RECREATION_EVENTS = [
  {
    title: "Storytime with Santa",
    date: "2026-12-06",
    time: "2:00 PM",
    endTime: "4:00 PM",
    costNote: "$30. Sibling discount available.",
    description: "Santa reads a holiday story, then meets families for photos. Children ages 12 and under can make holiday crafts while they wait for their turn.",
    url: "https://secure.rec1.com/CA/campbell-ca/catalog/index/aa849137a458956c897eb84221909331?filter=c2VhcmNoPXN0b3J5dGltZQ%3D%3D",
  },
  {
    title: "Elves’ Fun Shop",
    date: "2026-12-12",
    time: "10:00 AM",
    endTime: "3:00 PM",
    costNote: "$52. $5 sibling discount when registered together.",
    description: "Campbell Recreation day camp leaders host a holiday drop-off event for ages 3–13, with crafts and games. Bring a lunch and water bottle.",
  },
  // Each Kids' Night date is a standalone booking (activities 7902.30–7902.34).
  ...kidsNightDates.map((date) => ({
    title: "Kids’ Night at the Campbell Community Center",
    date,
    time: "6:00 PM",
    endTime: "9:30 PM",
    costNote: "$36. $5 sibling discount when registered together.",
    description: "Kids ages 4–12 can spend the evening making crafts and playing games at this drop-off event. A pizza dinner with fruit and dessert is included.",
  })),
  {
    title: "Campbell Valentine Fun Run",
    date: "2027-02-06",
    time: "9:00 AM",
    endTime: "11:30 AM",
    venue: "Campbell Park",
    address: "E Campbell Ave & Gilman Ave, Campbell, CA 95008",
    category: "community",
    costNote: "$50 for the 5K or 10K, $25 for ages 21 and under. The Kids’ Dash is $15 for ages 6 and under.",
    description: "The 50th annual run and walk follows the Los Gatos Creek Trail. The Kids’ Dash starts at 9 AM, the 10K at 9:15 AM and the 5K at 9:25 AM.",
    url: "https://www.campbellca.gov/valentine",
  },
].map((event) => ({
  venue: "Campbell Community Center",
  address: "1 W Campbell Ave, Campbell, CA 95008",
  city: "campbell",
  category: "family",
  cost: "paid",
  registration: REGISTRATION_REQUIRED,
  attendanceNote: event.venue ? event.costNote : `Room M49. ${event.costNote}`,
  url: specialEventsCatalog,
  source: "Campbell Recreation",
  kidFriendly: true,
  checkedAt: "2026-12-06T21:36:58Z",
  ...event,
}));
