// ---------------------------------------------------------------------------
// South Bay Signal — events data
// ---------------------------------------------------------------------------
// Real events with specific schedules (day, time, season).
// Permanent venues and POIs live in poi-data.ts for Plan My Day.
// ---------------------------------------------------------------------------

import type { City } from "../../lib/south-bay/types";
import { CDM_CLOSURES } from "../../lib/south-bay/cdmSchedule.mjs";
import {
  LOS_GATOS_MARKET_EXCLUDED_DATES,
  MOUNTAIN_VIEW_MARKET_RELOCATIONS,
  SARATOGA_MARKET_EXCLUDED_DATES,
  SUNNYVALE_FARMERS_MARKET_LOCATION,
  UVFM_EXCLUDED_DATES,
} from "../../lib/south-bay/marketOccurrence.mjs";

export type EventCategory =
  | "market"
  | "family"
  | "music"
  | "arts"
  | "sports"
  | "community"
  | "outdoor"
  | "education"
  | "food";

export type DayOfWeek =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export type RecurrenceType = "weekly" | "biweekly" | "monthly" | "seasonal" | "ongoing";

export interface SBEvent {
  id: string;
  title: string;
  city: City;
  venue: string;
  // Meeting address only. Keep parking directions in the description and
  // omit a generic source address when the organizer names another meeting point.
  address?: string;
  category: EventCategory;
  recurrence: RecurrenceType;
  // Use the current organizer schedule for seasonal series and omit weekdays
  // when dates have yet to be announced.
  days?: DayOfWeek[];
  // Omit when hours are published per occurrence; a dated listing does not
  // establish standing hours for the whole recurring series.
  time?: string;
  // 1=Jan, 12=Dec. Use the organizer’s current published season and omit
  // months when the schedule is pending. For sports, exclude unconfirmed
  // playoff dates and revisit the months when the league changes its calendar.
  months?: number[];
  // Inclusive Pacific ISO date ranges from an organizer's dated season.
  seasonDates?: Array<{ startDate: string; endDate: string }>;
  // Organizer-confirmed closures and alternate locations, keyed by Pacific ISO date.
  excludedDates?: string[];
  relocations?: Record<string, { venue: string; address: string }>;
  // Admission only: free=$0, low=verified under $15, paid=$15+ or price unknown.
  // Free parking, free activities, and age-based exemptions do not make admission free.
  cost: "free" | "low" | "paid";
  // Numeric prices need a current organizer source. Preserve group-size,
  // membership, season, and other eligibility conditions; omit guessed floors.
  costNote?: string;
  kidFriendly: boolean;
  description: string;
  url?: string;
  emoji: string;
  featured?: boolean;
  /**
   * Optional logo/cap image URL. Used for sports affiliates and venues whose
   * brand mark reads better than a Recraft illustration.
   */
  image?: string;
  /**
   * ISO date string (YYYY-MM-DD). If set, the event is not displayed before this date.
   * Use for venues temporarily closed (renovation, seasonal open, etc.).
   */
  startDate?: string;
}

export const SOUTH_BAY_EVENTS: SBEvent[] = [
  // ── FARMERS MARKETS ──────────────────────────────────────────────────────

  {
    id: "campbell-farmers-market",
    title: "Campbell Farmers Market",
    // The operator lists both festival closures at https://uvfm.org/updates.
    excludedDates: UVFM_EXCLUDED_DATES.campbell,
    city: "campbell",
    venue: "Downtown Campbell",
    address: "E. Campbell Ave between Central Ave & 3rd St, Campbell",
    category: "market",
    recurrence: "weekly",
    days: ["sunday"],
    time: "9am – 1pm",
    cost: "free",
    kidFriendly: true,
    description:
      "This downtown market runs year-round, rain or shine, except during the Boogie Music Festival and Oktoberfest. Vendors sell produce, flowers, honey, specialty foods, and artisan goods. The market accepts EBT and WIC and offers Market Match dollars for fruits and vegetables.",
    url: "https://uvfm.org/campbell-sundays",
    emoji: "🌽",
    featured: true,
  },
  {
    id: "mv-castro-farmers-market",
    title: "Mountain View Farmers Market",
    city: "mountain-view",
    venue: "Mountain View Caltrain Station lot",
    address: "600 W Evelyn Ave, Mountain View",
    relocations: MOUNTAIN_VIEW_MARKET_RELOCATIONS,
    category: "market",
    recurrence: "weekly",
    days: ["sunday"],
    time: "9am – 1pm",
    cost: "free",
    kidFriendly: true,
    description:
      "Shop for fresh produce, baked goods, artisan cheese, flowers, and prepared foods year-round in the downtown Caltrain station lot, steps from Castro Street.",
    url: "https://www.cafarmersmkts.com/mountain-view-farmers-market",
    emoji: "🌸",
    featured: true,
  },
  {
    id: "sunnyvale-murphy-market",
    title: "Sunnyvale Farmers Market",
    excludedDates: UVFM_EXCLUDED_DATES.sunnyvale,
    city: "sunnyvale",
    ...SUNNYVALE_FARMERS_MARKET_LOCATION,
    category: "market",
    recurrence: "weekly",
    days: ["saturday"],
    time: "9am – 1pm",
    cost: "free",
    kidFriendly: true,
    description:
      "Shop for local produce, artisan foods, and fresh flowers at downtown Sunnyvale's weekly market.",
    url: "https://uvfm.org/sunnyvale-saturday",
    emoji: "🥦",
  },
  {
    id: "santa-clara-farmers-market",
    title: "Santa Clara Farmers Market",
    excludedDates: UVFM_EXCLUDED_DATES.santaClara,
    city: "santa-clara",
    venue: "Jackson St & Homestead Rd",
    address: "Jackson St & Homestead Rd, Santa Clara",
    category: "market",
    recurrence: "weekly",
    days: ["saturday"],
    time: "9am – 1pm",
    cost: "free",
    kidFriendly: true,
    description:
      "This Saturday market runs year-round at Jackson Street and Homestead Road, rain or shine. It accepts WIC, Veggie Rx, and Beet Bucks. The association behind this market also operates the Sunnyvale, Campbell, and Willow Glen markets.",
    url: "https://uvfm.org/santa-clara-saturdays",
    emoji: "🍅",
  },
  {
    id: "palo-alto-california-ave-market",
    title: "Palo Alto Farmers Market – California Ave",
    city: "palo-alto",
    venue: "California Ave",
    address: "California Ave & El Camino Real, Palo Alto",
    category: "market",
    recurrence: "weekly",
    days: ["sunday"],
    time: "9am – 1pm",
    cost: "free",
    kidFriendly: true,
    description:
      "This year-round Sunday market is on California Avenue at El Camino Real. It accepts EBT and WIC and participates in Market Match for fruits and vegetables.",
    url: "https://uvfm.org/palo-alto-sundays",
    emoji: "🥕",
  },
  {
    id: "palo-alto-downtown-market",
    title: "Palo Alto Farmers Market – Downtown",
    city: "palo-alto",
    venue: "Gilman St",
    address: "Gilman St between Forest & Hamilton, Palo Alto",
    // The operator lists December 19 as the last market and January 16 as the first after the break.
    excludedDates: ["2026-12-26", "2027-01-02", "2027-01-09"],
    category: "market",
    recurrence: "weekly",
    days: ["saturday"],
    time: "8am – 12pm",
    cost: "free",
    kidFriendly: true,
    description:
      "Volunteers run this Saturday market in the Gilman Street lots behind the downtown post office. It's open year-round with a short break around the holidays.",
    url: "https://www.pafarmersmarket.org",
    emoji: "🍑",
  },
  {
    id: "los-gatos-farmers-market",
    title: "Los Gatos Farmers Market",
    excludedDates: LOS_GATOS_MARKET_EXCLUDED_DATES,
    city: "los-gatos",
    venue: "Town Plaza Park",
    address: "W Main St & S Santa Cruz Ave, Los Gatos",
    category: "market",
    recurrence: "weekly",
    days: ["sunday"],
    time: "9am – 1pm",
    cost: "free",
    kidFriendly: true,
    description:
      "Shop for fresh produce, specialty foods, and artisan goods on Sundays at Town Plaza in downtown Los Gatos.",
    url: "https://www.cafarmersmkts.com/losgatos-farmers-market",
    emoji: "🍓",
  },
  {
    id: "saratoga-village-market",
    title: "Saratoga Farmers Market",
    excludedDates: SARATOGA_MARKET_EXCLUDED_DATES,
    city: "saratoga",
    venue: "West Valley College, Lot 3",
    address: "Fruitvale Ave & Career Way, Saratoga",
    category: "market",
    recurrence: "weekly",
    days: ["saturday"],
    time: "9am – 1pm",
    cost: "free",
    kidFriendly: true,
    description:
      "The Saturday market runs year-round in Lot 3 at West Valley College. Shop for local produce and visit artisan stalls in a hillside setting.",
    url: "https://www.cafarmersmkts.com/saratoga-farmers-market",
    emoji: "🌼",
  },
  {
    id: "milpitas-market",
    title: "Milpitas Farmers Market",
    city: "milpitas",
    venue: "Great Mall",
    address: "882 Great Mall Dr, Milpitas",
    category: "market",
    recurrence: "weekly",
    days: ["sunday"],
    // PCFMA's market alert: https://www.pcfma.org/milpitas
    excludedDates: ["2026-12-20"],
    time: "8am – 1pm",
    cost: "free",
    kidFriendly: true,
    description:
      "This year-round Sunday market at the Great Mall features fresh produce and local vendors. It accepts CalFresh EBT and Market Match.",
    url: "https://www.pcfma.org/market/milpitas-farmers-market",
    emoji: "🥬",
  },
  {
    id: "sj-willow-glen-market",
    title: "Willow Glen Farmers Market",
    excludedDates: UVFM_EXCLUDED_DATES.willowGlen,
    city: "san-jose",
    venue: "Willow Glen Elementary School",
    address: "1425 Lincoln Ave, San Jose",
    category: "market",
    recurrence: "weekly",
    days: ["saturday"],
    time: "9am – 1pm",
    cost: "free",
    kidFriendly: true,
    description:
      "The market runs on Saturdays year-round in central Willow Glen, rain or shine.",
    url: "https://uvfm.org/willow-glen-saturday",
    emoji: "🌿",
  },
  {
    id: "sj-downtown-market",
    title: "Downtown San Jose Farmers Market",
    city: "san-jose",
    // SJDA and its linked operator agree on this weekly schedule (Oct 24, 2026):
    // https://www.regfarmar.com/event-details/downtown-farmers-market
    // Neither publishes a seasonal range; do not restore the old June–December claim.
    venue: "Paseo de San Antonio",
    address: "101 Paseo de San Antonio, San Jose",
    // The San Jose Downtown Association's November 24, 2026 newsletter names
    // November 25 as the last market and January 27 as the next one.
    excludedDates: [
      "2026-12-02", "2026-12-09", "2026-12-16", "2026-12-23", "2026-12-30",
      "2027-01-06", "2027-01-13", "2027-01-20",
    ],
    category: "market",
    recurrence: "weekly",
    days: ["wednesday"],
    time: "9am – 1:30pm",
    cost: "free",
    kidFriendly: true,
    description:
      "On Wednesday mornings, vendors sell produce, packaged foods, and prepared meals on Paseo de San Antonio. Check the market's website for closures.",
    url: "https://sjdowntown.com/downtown-farmers-market/",
    emoji: "🏙️",
  },
  {
    id: "los-altos-village-market",
    title: "Los Altos Village Farmers Market",
    city: "los-altos",
    venue: "State Street",
    address: "200 State St, Los Altos",
    category: "market",
    recurrence: "weekly",
    days: ["thursday"],
    time: "4pm – 8pm",
    months: [4, 5, 6, 7, 8, 9, 10],
    seasonDates: [
      // The 2026 market page extends the season through October 29.
      { startDate: "2026-04-30", endDate: "2026-10-29" },
      // PCFMA's 2027 rules, Exhibit A, give a May 5–October 7 window and Thursday hours.
      // https://www.pcfma.org/sites/default/files/2026-11/Rules%20%26%20Regulations%202027.pdf
      { startDate: "2027-05-05", endDate: "2027-10-07" },
    ],
    cost: "free",
    kidFriendly: true,
    description:
      "Vendors sell fresh produce, flowers, and artisan foods at this seasonal Thursday market in the heart of Los Altos Village.",
    url: "https://www.pcfma.org/market/downtown-los-altos-farmers-market",
    emoji: "🌻",
  },
  {
    id: "cupertino-farmers-market",
    title: "Cupertino Farmers Market",
    city: "cupertino",
    venue: "De Anza College",
    address: "21250 Stevens Creek Blvd, Cupertino",
    category: "market",
    recurrence: "weekly",
    days: ["sunday"],
    time: "9am – 1pm",
    cost: "free",
    kidFriendly: true,
    description:
      "The Sunday market at De Anza College runs year-round. Browse artisan stalls and shop for fresh local produce, specialty foods, and flowers.",
    url: "https://www.pcfma.org/market/de-anza-college-farmers-market",
    emoji: "🍎",
  },

  {
    id: "santana-row-farmers-market",
    title: "Santana Row Farmers Market",
    city: "san-jose",
    venue: "Santana Row",
    address: "377 Santana Row, San Jose",
    category: "market",
    recurrence: "weekly",
    days: ["wednesday"],
    time: "4pm – 8pm",
    months: [5, 6, 7, 8, 9],
    cost: "free",
    kidFriendly: true,
    description:
      "On Wednesday evenings, Santana Row's outdoor market offers organic produce, local cheeses, breads, flowers, and prepared foods.",
    url: "https://www.cafarmersmkts.com/santanarow-farmers-market",
    emoji: "🥬",
  },
  {
    id: "santana-row-makers-market",
    title: "Makers Market Local Artist Street Fair",
    city: "san-jose",
    venue: "Santana Row",
    address: "377 Santana Row, San Jose",
    category: "market",
    recurrence: "monthly",
    days: ["saturday"],
    time: "11am – 6pm",
    cost: "free",
    kidFriendly: true,
    description:
      "Local artists, crafters, and makers sell handmade jewelry, ceramics, woodwork, and apparel at this monthly Saturday fair. The event includes live music and a sip-and-stroll. Check Santana Row's calendar for the date.",
    url: "https://santanarow.com/events/",
    emoji: "🎨",
  },
  {
    id: "santana-row-yoga",
    title: "Yoga & Pilates on The Row",
    city: "san-jose",
    venue: "Santana Row Park",
    address: "377 Santana Row, San Jose",
    category: "community",
    recurrence: "weekly",
    days: ["saturday"],
    time: "9am",
    // Operator's 2026 program runs May–September, not through October:
    // https://santanarow.com/event/yoga-pilates-on-the-row/
    months: [5, 6, 7, 8, 9],
    cost: "free",
    kidFriendly: false,
    description:
      "Join lululemon for free yoga and Pilates on Saturday mornings in Santana Row Park. Check in at 8:30 AM. Class starts at 9 AM. Bring your own mat.",
    url: "https://santanarow.com/events/",
    emoji: "🧘",
  },

  // ── MUSEUM PROGRAMS ────────────────────────────────────────────────────

  {
    id: "cdm-toddler-storytime",
    title: "Toddler Storytime — Children's Discovery Museum",
    city: "san-jose",
    venue: "Children's Discovery Museum",
    address: "180 Woz Way, San Jose",
    category: "family",
    recurrence: "weekly",
    days: ["wednesday", "thursday", "friday", "saturday", "sunday"],
    excludedDates: [...CDM_CLOSURES.keys()],
    time: "11:30am",
    cost: "paid",
    costNote: "Included with museum admission",
    kidFriendly: true,
    description:
      "Drop in for toddler storytime in the Wonder Cabinet at 11:30 AM Wednesday through Sunday.",
    url: "https://www.cdm.org/calendar/",
    emoji: "📖",
  },
  {
    id: "cdm-all-ages-storytime",
    title: "All-Ages Storytime — Children's Discovery Museum",
    city: "san-jose",
    venue: "Children's Discovery Museum",
    address: "180 Woz Way, San Jose",
    category: "family",
    recurrence: "weekly",
    days: ["tuesday"],
    time: "11:30am",
    cost: "paid",
    costNote: "Included with museum admission",
    kidFriendly: true,
    description:
      "The museum hosts storytime for all ages in the Theatre every Tuesday at 11:30 AM.",
    url: "https://www.cdm.org/calendar/",
    emoji: "📚",
  },

  // ── LIBRARY PROGRAMS (with specific days/times) ────────────────────────

  {
    id: "campbell-library-music-movement",
    title: "Music & Movement Storytime — Campbell Library",
    city: "campbell",
    venue: "Campbell Library",
    address: "77 Harrison Ave, Campbell",
    category: "family",
    recurrence: "weekly",
    days: ["tuesday"],
    // Start times vary by series. Keep them on the dated listings.
    // Dec 15 at 10:45 AM https://sccl.bibliocommons.com/v2/events/6a9323931c197d11325bbad4
    // Jan 5 at 10:30 AM https://sccl.bibliocommons.com/v2/events/6ae64f869dbc2b002c926a9a
    cost: "free",
    kidFriendly: true,
    description: "Families with young children can enjoy 30 minutes of music, stories, and movement. Check the library calendar for the start time.",
    url: "https://sccl.bibliocommons.com/v2/events?locations=CA",
    emoji: "🎵",
    startDate: "2026-05-26",
  },
  {
    id: "campbell-library-pajama-storytime",
    title: "Goodnight, Little Storytime — Campbell Library",
    city: "campbell",
    venue: "Campbell Library",
    address: "77 Harrison Ave, Campbell",
    category: "family",
    recurrence: "weekly",
    days: ["tuesday"],
    time: "6:30pm",
    cost: "free",
    kidFriendly: true,
    description: "Listen to songs and stories at this evening program. Pajamas are welcome. Space is limited.",
    url: "https://sccl.bibliocommons.com/v2/events?locations=CA",
    emoji: "🌙",
    startDate: "2026-05-26",
  },
  {
    id: "campbell-library-toddler-storytime",
    title: "Toddler Storytime — Campbell Library",
    city: "campbell",
    venue: "Campbell Library",
    address: "77 Harrison Ave, Campbell",
    category: "family",
    recurrence: "weekly",
    days: ["wednesday"],
    time: "10:30am",
    cost: "free",
    kidFriendly: true,
    description: "Toddlers can listen to stories and songs. Space is limited.",
    url: "https://sccl.bibliocommons.com/v2/events?locations=CA",
    emoji: "📚",
    startDate: "2026-05-13",
  },
  {
    id: "campbell-library-baby-bounce",
    title: "Baby Lapsit for Ages 0–18 Months — Campbell Library",
    city: "campbell",
    venue: "Campbell Library",
    address: "77 Harrison Ave, Campbell",
    category: "family",
    recurrence: "weekly",
    days: ["thursday"],
    time: "10:30am – 11:30am",
    cost: "free",
    kidFriendly: true,
    description: "Babies who aren't walking yet and their caregivers can enjoy songs, rhymes, and short stories, then stay to play.",
    url: "https://sccl.bibliocommons.com/v2/events?locations=CA",
    emoji: "👶",
    startDate: "2026-06-04",
  },

  // Link to the live calendar so readers can find the next dated storytime.
  {
    id: "lg-library-preschool-storytime",
    title: "Storytime — Los Gatos Library",
    city: "los-gatos",
    venue: "Los Gatos Library",
    address: "100 Villa Ave, Los Gatos",
    category: "family",
    recurrence: "weekly",
    cost: "free",
    kidFriendly: true,
    description:
      "Los Gatos Library offers storytimes for babies, toddlers, and preschoolers. Check the library calendar for dates, start times, and age ranges.",
    url: "https://losgatosca.libcal.com/",
    emoji: "📚",
  },

  {
    id: "lg-library-park-it-market",
    title: "Park-It Market — Los Gatos Library",
    city: "los-gatos",
    venue: "Los Gatos Library",
    address: "100 Villa Ave, Los Gatos",
    category: "food",
    recurrence: "biweekly",
    days: ["thursday"],
    // West Valley Community Services marks December 24 closed on page 6.
    // https://www.wvcommunityservices.org/_files/ugd/26d890_66a16875d49f4d47b7a8c5fefd6ff3b0.pdf#page=6
    excludedDates: ["2026-12-24"],
    time: "10am – 11:15am",
    cost: "free",
    kidFriendly: true,
    description:
      "West Valley Community Services offers free groceries to clients with transportation barriers. The market usually stops at the library on the second and fourth Thursdays. See the operator’s site for the intake form and current schedule.",
    url: "https://www.wvcommunityservices.org/mobile",
    emoji: "🥬",
  },

  // ── CONCERT SERIES ─────────────────────────────────────────────────────

  {
    id: "campbell-friday-music",
    title: "Campbell Summer Concert Series",
    city: "campbell",
    venue: "Orchard City Green",
    category: "music",
    recurrence: "seasonal",
    // The city is planning the 2027 series. Its event page gives no performance dates.
    cost: "free",
    kidFriendly: true,
    description:
      "Hear local bands at free summer concerts on Orchard City Green. Check the city’s event page for the 2027 schedule.",
    url: "https://www.campbellca.gov/280/Summer-Concert-Series",
    emoji: "🎸",
  },
  {
    id: "mv-free-concert-series",
    title: "Mountain View Free Summer Concerts",
    city: "mountain-view",
    venue: "Civic Center Plaza",
    category: "music",
    recurrence: "seasonal",
    // The linked concert schedule lists the 2026 series.
    cost: "free",
    kidFriendly: true,
    description: "Enjoy free outdoor concerts at Civic Center Plaza in summer. Check the city’s Concerts on the Plaza page for the next schedule.",
    url: "https://www.mountainview.gov/our-city/departments/community-services/special-events/concerts-on-the-plaza",
    emoji: "🎵",
  },
  {
    id: "los-gatos-summer-concerts",
    title: "Los Gatos Jazz on the Plazz",
    city: "los-gatos",
    venue: "Town Plaza Park",
    category: "music",
    recurrence: "seasonal",
    // July–August Wednesday evenings were the 2026 season.
    cost: "free",
    kidFriendly: true,
    description:
      "Los Gatos Music & Arts presents free summer jazz concerts in Town Plaza Park. Check the organizer’s site for the next schedule.",
    url: "https://www.losgatosmusicandarts.online/",
    emoji: "🎵",
  },
  {
    id: "sunnyvale-summer-concerts",
    title: "Sunnyvale Summer Concert Series",
    city: "sunnyvale",
    venue: "Murphy Avenue Plaza",
    category: "music",
    recurrence: "seasonal",
    // The city’s 2026 series had seven dates: https://www.sunnyvale.ca.gov/Home/Components/Calendar/Event/12327/19
    cost: "free",
    kidFriendly: true,
    description:
      "Free summer concerts bring live bands and local vendors to historic Murphy Avenue. Check the Downtown Association’s calendar for the next schedule.",
    url: "https://sunnyvaledowntown.org/events",
    emoji: "🎶",
  },
  // Santana Row's organizer calendar lists dated events and the monthly Makers
  // Market above. As of 2026-10-14, a weekly Saturday/Sunday afternoon concert
  // series could not be verified at https://santanarow.com/events/; occasional
  // live music is not evidence of a recurring concert schedule.

  // ── MONTHLY EVENTS ─────────────────────────────────────────────────────

  {
    id: "grpc-historic-orchard",
    title: "Volunteer in the Historic Orchard — Guadalupe River Park",
    city: "san-jose",
    venue: "Guadalupe Gardens Historic Orchard",
    category: "community",
    recurrence: "weekly",
    days: ["wednesday"],
    excludedDates: ["2026-12-30"],
    time: "9:30am – 11:30am",
    cost: "free",
    kidFriendly: true,
    description:
      "Help UC Master Gardeners plant and prune trees and spread mulch in the 3.3-acre Historic Orchard. Fruit from the orchard goes to Second Harvest. Register in advance. See the organizer's form for a map of the meeting point. Parking is at 438 Coleman Ave. Participants ages 15 and younger need a chaperone.",
    url: "https://grpg.org/calendar/events/",
    emoji: "🌳",
  },
  {
    id: "grpc-heritage-rose-garden",
    title: "Volunteer in the Heritage Rose Garden",
    city: "san-jose",
    venue: "Heritage Rose Garden",
    category: "community",
    recurrence: "weekly",
    days: ["saturday"],
    time: "8:30am – 11:30am",
    cost: "free",
    kidFriendly: true,
    description:
      "Help weed, deadhead, prune, and plant in the Heritage Rose Garden. Bring water and thick gloves. Register in advance. Use the organizer's map to find the meeting point at the Rose Garden Shed. Parking is at 438 Coleman Ave. Participants ages 15 and younger need a chaperone.",
    url: "https://grpg.org/calendar/events/",
    emoji: "🌹",
  },
  // As of 2026-11-01, the organizer's calendar and volunteer page do not
  // confirm the former first-Friday 9am–noon Horticulture Open Hours schedule.
  // Historical newsletter mentions do not establish current occurrences.
  // Recheck https://grpg.org/calendar/events/ before restoring this entry.
  {
    id: "hakone-tea-ceremony",
    title: "Public Tea Ceremony — Hakone Gardens",
    city: "saratoga",
    venue: "Hakone Gardens",
    address: "21000 Big Basin Way, Saratoga",
    category: "arts",
    recurrence: "monthly",
    // Session times vary by date. Hakone lists noon and 2 PM for December 6, 2026.
    cost: "paid",
    costNote: "Separate from garden admission",
    kidFriendly: true,
    description:
      "Watch a traditional Omote-senke tea ceremony at Hakone's Cultural Exchange Center. The demonstration is open to guests ages 5 and up. Check Hakone's calendar for dates and session times.",
    url: "https://www.hakone.com/events",
    emoji: "🍵",
  },
  {
    id: "saratoga-nights",
    title: "Saratoga Nights",
    city: "saratoga",
    venue: "Historic Saratoga Village",
    address: "Big Basin Way, Saratoga",
    category: "community",
    recurrence: "seasonal",
    // The chamber describes its 2026 schedule here. Verify the 2027 season before adding dates.
    cost: "free",
    kidFriendly: true,
    description:
      "This seasonal event brings live music, pop-up vendors, and family activities to Historic Saratoga Village. Check the chamber's event page for 2027 dates.",
    url: "https://www.saratogachamber.org/about-3",
    emoji: "🌙",
  },
  {
    id: "sj-first-friday",
    title: "SoFA First Friday Art Walk",
    city: "san-jose",
    venue: "South First Street (SoFA District)",
    address: "South 1st Street, San Jose",
    category: "arts",
    recurrence: "monthly",
    days: ["friday"],
    // Visit San Jose and participating gallery MACLA list both annual breaks.
    // https://www.sanjose.org/listings/south-1st-fridays
    // https://maclaarte.org/calendar/sff/
    months: [2, 3, 4, 5, 6, 8, 9, 10, 11, 12],
    // The organizer's November 6, 2026 listing is 5–9pm and welcomes families
    // and all ages. Keep dated hours on the occurrence, not the recurring row.
    // https://www.southfirstfridays.com/ (reviewed November 3, 2026)
    cost: "free",
    kidFriendly: true,
    description:
      "Explore galleries, studios, pop-up art, and street performances in San José's SoFA arts district on the first Friday of each month except January and July.",
    url: "https://www.southfirstfridays.com/",
    emoji: "🎭",
  },

  // ── SEASONAL / ANNUAL EVENTS ───────────────────────────────────────────

  // The organizer paused Downtown Ice for the 2026 holiday season.
  // Restore it once the organizer publishes dates for the next season:
  // https://www.sjdowntownice.com/

  {
    id: "viva-calle-sj",
    title: "Viva CalleSJ",
    city: "san-jose",
    venue: "San Jose streets (rotating routes)",
    category: "community",
    recurrence: "seasonal",
    // The organizer publishes dates and routes for each event.
    // https://www.vivacallesj.org/past-events
    cost: "free",
    kidFriendly: true,
    description:
      "On select Sundays, San José temporarily closes miles of streets to cars so people can walk, bike, skate, and take part in activities along the route.",
    url: "https://www.vivacallesj.org",
    emoji: "🚲",
    featured: true,
  },
  {
    id: "christmas-park-sj",
    title: "Christmas in the Park — San Jose",
    city: "san-jose",
    venue: "Plaza de San José",
    // The festival gives its visitor address at https://christmasinthepark.com/visitor-info/directions-parking/
    address: "194 S. Market St, San Jose, CA 95113",
    category: "community",
    recurrence: "seasonal",
    months: [11, 12, 1],
    seasonDates: [{ startDate: "2026-11-27", endDate: "2027-01-03" }],
    cost: "free",
    kidFriendly: true,
    description:
      "From November 27, 2026, through January 3, 2027, this downtown San José holiday display features decorated trees, live entertainment, and lights. Admission is free.",
    url: "https://christmasinthepark.com/events/downtown-park/",
    emoji: "🎄",
    featured: true,
  },
  {
    id: "sj-jazz-summer-fest",
    title: "San Jose Jazz Summer Fest",
    city: "san-jose",
    venue: "Downtown San Jose",
    category: "music",
    recurrence: "seasonal",
    months: [8],
    // Organizer requires adult admission: https://summerfest.sanjosejazz.org/tickets-payments
    cost: "paid",
    costNote: "Ticketed festival admission",
    kidFriendly: true,
    description:
      "Hear jazz across downtown San José during this three-day festival.",
    url: "https://summerfest.sanjosejazz.org/",
    emoji: "🎷",
    featured: true,
  },
  {
    id: "cinequest-film-festival",
    title: "Cinequest Film Festival",
    city: "san-jose",
    // Cinequest's 2026 guide lists screenings in both cities.
    // https://mobile.cinequest.org/sites/default/files/media/CQMiniguide.pdf
    venue: "Theaters in San José and Mountain View",
    category: "arts",
    recurrence: "seasonal",
    months: [3],
    cost: "paid",
    costNote: "Individual tickets and festival passes",
    kidFriendly: false,
    description:
      "Each March, Cinequest brings independent films and premieres to theaters in San José and Mountain View.",
    url: "https://cinequest.org",
    emoji: "🎬",
  },
  {
    id: "sunnyvale-art-wine-festival",
    title: "Sunnyvale Art & Wine Festival",
    city: "sunnyvale",
    venue: "Murphy Avenue, Sunnyvale",
    category: "community",
    recurrence: "seasonal",
    // The organizer lists June 5–6, 2027 at https://www.sunnyvaleartandwine.com/press.
    months: [6],
    days: ["saturday", "sunday"],
    cost: "free",
    kidFriendly: true,
    description:
      "This two-day street festival features artists, food and wine vendors, and live music on multiple stages.",
    url: "https://www.sunnyvaleartandwine.com/",
    emoji: "🍷",
  },
  {
    id: "los-gatos-fiesta-artes",
    title: "Los Gatos Art & Wine Festival",
    city: "los-gatos",
    venue: "Civic Center Lawn",
    address: "110 E Main St, Los Gatos",
    category: "arts",
    recurrence: "seasonal",
    // The organizer and town list September 26–27 for the 2026 edition.
    // https://www.losgatosca.gov/Calendar.aspx?EID=6259
    months: [9],
    days: ["saturday", "sunday"],
    cost: "free",
    kidFriendly: true,
    description:
      "The Kiwanis Club of Los Gatos hosts this annual festival of local art, live music, food, and wine on the Civic Center Lawn. Check the festival website for dates.",
    url: "https://losgatosfiesta.com/",
    emoji: "🎨",
  },
  {
    id: "sj-greek-festival",
    title: "San Jose Greek Festival",
    city: "san-jose",
    venue: "Saint Nicholas Greek Orthodox Church",
    address: "1260 Davis St, San Jose",
    category: "community",
    recurrence: "seasonal",
    // The host parish's College Ministry calendar confirms the 2027 dates.
    months: [6],
    cost: "paid",
    kidFriendly: true,
    description:
      "Saint Nicholas Greek Orthodox Church lists June 4–6 for the 2027 festival, which celebrates Greek culture with food, traditional dancing, and live music.",
    url: "https://saintnicholas.org/posts?id=wbj25qI6iXqvcOxHGwt_XQ",
    emoji: "🫒",
  },
  {
    id: "tet-festival-sj",
    title: "365 Night Market Lunar New Year Festival",
    city: "san-jose",
    venue: "Grand Century Mall",
    address: "1111 Story Rd, San Jose",
    category: "community",
    recurrence: "seasonal",
    days: ["friday", "saturday"],
    time: "4pm – 10pm",
    months: [2],
    seasonDates: [{ startDate: "2027-02-05", endDate: "2027-02-06" }],
    cost: "free",
    kidFriendly: true,
    description:
      "The 365 Night Market celebrates Lunar New Year at Grand Century Mall with food vendors, local makers, music, and cultural performances.",
    url: "https://www.365nightmarket.com/events",
    emoji: "🏮",
    featured: true,
  },
  {
    id: "campbell-oktoberfest",
    title: "Campbell Oktoberfest",
    city: "campbell",
    venue: "Downtown Campbell",
    category: "community",
    recurrence: "seasonal",
    months: [10],
    days: ["saturday", "sunday"],
    cost: "free",
    costNote: "Beer and food purchased separately",
    kidFriendly: true,
    description:
      "Each fall, downtown Campbell celebrates Oktoberfest with German beer, food, live bands, and family entertainment.",
    url: "https://campbelloktoberfest.com/",
    emoji: "🍺",
  },
  {
    id: "mountain-view-art-wine",
    title: "Mountain View Art & Wine Festival",
    city: "mountain-view",
    venue: "Castro Street, Mountain View",
    category: "community",
    recurrence: "seasonal",
    months: [9],
    days: ["saturday", "sunday"],
    cost: "free",
    kidFriendly: true,
    description:
      "On the weekend after Labor Day, this large festival brings artists, wineries, and live music to Castro Street.",
    url: "https://www.mvartwine.com",
    emoji: "🎨",
    featured: true,
  },

  // ── SPORTS SEASONS ─────────────────────────────────────────────────────

  {
    id: "sharks-home-games",
    title: "San Jose Sharks — Home Games",
    city: "san-jose",
    venue: "SAP Center",
    address: "525 W Santa Clara St, San Jose",
    category: "sports",
    recurrence: "seasonal",
    // The 2026–27 regular season ends April 10.
    // https://www.nhl.com/sharks/news/sharks-announce-2026-27-regular-season-schedule
    months: [10, 11, 12, 1, 2, 3, 4],
    cost: "paid",
    kidFriendly: true,
    description:
      "The San Jose Sharks play their NHL regular-season home games at SAP Center from October through April.",
    url: "https://www.nhl.com/sharks/schedule",
    emoji: "🦈",
    featured: true,
  },
  {
    id: "earthquakes-home-games",
    title: "San Jose Earthquakes — Home Games",
    city: "san-jose",
    venue: "PayPal Park",
    address: "1123 Coleman Ave, San Jose",
    category: "sports",
    recurrence: "seasonal",
    // The 2027 Sprint Season has seven home matches, Feb 27–May 8.
    // Use the next season's home dates once the club publishes them.
    // https://www.sjearthquakes.com/news/san-jose-earthquakes-announce-2027-major-league-soccer-sprint-season-schedule-presented-by-habbas-law
    months: [2, 3, 4, 5],
    cost: "paid",
    kidFriendly: true,
    description:
      "The San Jose Earthquakes play their MLS regular-season home matches at PayPal Park.",
    url: "https://www.sjearthquakes.com/schedule",
    emoji: "⚽",
  },
  {
    id: "sj-giants-milb",
    title: "San Jose Giants — Home Games",
    city: "san-jose",
    venue: "Excite Ballpark",
    address: "588 E Alma Ave, San Jose",
    category: "sports",
    recurrence: "seasonal",
    months: [4, 5, 6, 7, 8, 9],
    // Discounted school field trips do not establish general admission.
    // https://www.milb.com/san-jose/community/education-day
    cost: "paid",
    kidFriendly: true,
    description:
      "The San Jose Giants, the San Francisco Giants' Single-A affiliate, play at Excite Ballpark.",
    url: "https://www.milb.com/san-jose",
    emoji: "⚾",
    featured: true,
    image: "https://upload.wikimedia.org/wikipedia/commons/4/40/SanJoseGiantsCap.png",
  },
  {
    id: "bay-fc-games",
    title: "Bay FC — Home Games",
    city: "san-jose",
    venue: "PayPal Park",
    address: "1123 Coleman Ave, San Jose",
    category: "sports",
    recurrence: "seasonal",
    // The 2027 league calendar starts in February and resumes in late July
    // after the World Cup break. Check individual dates on the club schedule.
    // https://www.nwslsoccer.com/news/nwsl-announces-2027-schedule-footprint
    months: [2, 3, 4, 5, 7, 8, 9, 10],
    cost: "paid",
    // https://bayfc.com/faq/ — the published $20 rate requires a group.
    // The club's 2027 announcement confirms eligibility for groups of 10+.
    // Its $20 starting price is listed with the 2026 group-ticket form.
    // https://bayfc.com/press-releases/2027-ticket-deposits-20260820/
    costNote: "Group tickets available for 10 or more people",
    kidFriendly: true,
    description:
      "Bay FC, the Bay Area's National Women's Soccer League team, plays at PayPal Park, an intimate, family-friendly stadium.",
    url: "https://www.bayfc.com/schedule",
    emoji: "⚽",
  },
  {
    id: "barracuda-home-games",
    title: "San Jose Barracuda — Home Games",
    city: "san-jose",
    venue: "Tech CU Arena",
    address: "1500 S 10th St, San Jose",
    category: "sports",
    recurrence: "seasonal",
    months: [10, 11, 12, 1, 2, 3, 4],
    cost: "paid",
    // https://sjbarracuda.com/memberships — not a single-game price.
    costNote: "2026–27 season memberships from $15 per game",
    kidFriendly: true,
    description:
      "The San Jose Barracuda are the Sharks' AHL affiliate, offering affordable pro hockey with future NHL stars at Tech CU Arena.",
    url: "https://www.sjbarracuda.com/schedule",
    emoji: "🏒",
  },
];

// ── Derived helpers ──────────────────────────────────────────────────────────

export const EVENT_CATEGORIES: { id: EventCategory | "all"; label: string; emoji: string }[] = [
  { id: "all",       label: "All",       emoji: "✨" },
  { id: "community", label: "Community", emoji: "🤝" },
  { id: "arts",      label: "Arts",      emoji: "🎨" },
  { id: "music",     label: "Music",     emoji: "🎵" },
  { id: "education", label: "Education", emoji: "📚" },
  { id: "family",    label: "Family",    emoji: "👨‍👩‍👧" },
  { id: "outdoor",   label: "Outdoor",   emoji: "🌿" },
  { id: "sports",    label: "Sports",    emoji: "🏟️" },
  { id: "food",      label: "Food",      emoji: "🍽️" },
  { id: "market",    label: "Markets",   emoji: "🌽" },
];

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

export function farmersMarketsForWeek(todayPt: string) {
  const weeklyMarkets = SOUTH_BAY_EVENTS.filter((event) => event.category === "market" && event.recurrence === "weekly");
  return Array.from({ length: 7 }, (_, offset) => {
    const day = new Date(`${todayPt}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + offset);
    const date = day.toISOString().slice(0, 10);
    const weekday = day.getUTCDay();
    const month = day.getUTCMonth() + 1;
    const markets = weeklyMarkets.filter((market) =>
      market.days?.includes(WEEKDAYS[weekday])
      && (!market.months || market.months.includes(month))
      && (!market.startDate || market.startDate <= date)
      && (!market.seasonDates || market.seasonDates.some(({ startDate, endDate }) => startDate <= date && date <= endDate))
      && !market.excludedDates?.includes(date),
    ).map((market) => {
      const relocation = market.relocations?.[date];
      return relocation ? { ...market, ...relocation } : market;
    });
    return { date, weekday, markets };
  }).filter(({ markets }) => markets.length > 0);
}

export function getEventsForCity(
  city: City | "all",
  category: EventCategory | "all",
  currentMonth?: number,
): SBEvent[] {
  const month = currentMonth ?? new Date().getMonth() + 1;
  const today = new Date().toISOString().slice(0, 10);

  return SOUTH_BAY_EVENTS.filter((e) => {
    if (city !== "all" && e.city !== city) return false;
    if (category !== "all" && e.category !== category) return false;
    if (e.months && !e.months.includes(month)) return false;
    if (e.startDate && e.startDate > today) return false;
    return true;
  });
}
