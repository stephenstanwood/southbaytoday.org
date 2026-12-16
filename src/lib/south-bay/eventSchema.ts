// Build-time schema.org Event mapping for crawlable surfaces (static date
// pages + JSON-LD head blocks on /events and city pages). Honest fields only:
// nothing is fabricated — missing time means a date-only startDate, a price
// is only ever set from a literal $figure in the data (never guessed for
// "paid"), and location carries exactly the venue / address / city we
// actually have.
import { parseClockTime } from "./calendarLink";
import { VIRTUAL_WORD } from "./eventFilters.mjs";
import { normalizeAbsoluteHttpUrl, normalizeImageUrl } from "./httpUrl.mjs";
import { cityShareCard } from "./shareCards";

/** True when an ISO calendar date (PT) is strictly before today in Pacific time. */
export function isPastEventDate(isoDate: string, ref: Date = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  const todayPt = ref.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  return isoDate < todayPt;
}

export interface SchemaEventRecord {
  id?: string | null;
  title?: string | null;
  date?: string | null; // "YYYY-MM-DD" (PT)
  time?: string | null; // "6:00 PM"
  // Published finish only; omit or use null when the source gives only a start.
  // Typical game durations cannot establish an exact endDate in Event schema.
  endTime?: string | null;
  venue?: string | null;
  organizerName?: string | null;
  organizerUrl?: string | null; // verified first-party organizer/venue homepage
  address?: string | null;
  city?: string | null; // coverage/filter id; border venues can use a nearby city
  locality?: string | null; // actual source-backed municipality; use for location labels
  cityName?: string | null; // pre-resolved display name, optional
  // Primary-source, ticketing or calendar URL; collection links are not unique
  // occurrence IDs and may be shared by simultaneous events at different venues.
  url?: string | null;
  pageUrl?: string | null; // canonical South Bay Today leaf page
  image?: string | null;
  photoRef?: string | null;
  // This preview can become the event's public description. Mention small
  // groups or one-on-one help only when the organizer specifies that format.
  blurb?: string | null;
  description?: string | null;
  // Use "free" only for confirmed free admission, "low" or "paid" for a
  // charge, and null for unknown prices such as TicketWeb's $0–$0 placeholder.
  cost?: string | null;
  // Numeric floors require source ticket-price evidence; a schedule or
  // "paid" admission alone cannot establish a minimum (e.g. "From $30").
  costNote?: string | null;
  virtual?: boolean | null; // set at ingest from the source's own location type
  onlineUrl?: string | null; // public link the organizer provides for remote attendance
  // Use "required" for mandatory signup even when admission is free.
  // "full" can still allow a waitlist. "closed" means signup has ended.
  // Use "none" only for confirmed walk-up access. Leave unknowns unset.
  registration?: "none" | "required" | "appointment-only" | "full" | "closed" | null;
  // Latest instant registration could still be open (UTC ISO), resolved at
  // ingest from the source's published deadline rule. Only present on gated
  // events whose source publishes a window. Omit the deadline for optional
  // reservations when the organizer still allows walk-ins as space permits.
  // See resolveRegistrationClosesBy.
  registrationClosesBy?: string | null;
  // Use "needs-confirmation" for conflicting signup instructions, time
  // or venue. Keep the booking status and explain the conflict in the
  // attendance note until the organizer confirms whether readers can go.
  attendanceStatus?: string | null;
}

/** UTC offset suffix ("-07:00") for America/Los_Angeles on a given date. */
export function ptOffsetForDate(isoDate: string): string {
  const probe = new Date(`${isoDate}T12:00:00Z`); // noon UTC avoids DST edges
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    timeZoneName: "longOffset",
  }).formatToParts(probe);
  const tz = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
  const m = tz.match(/GMT([+-]\d{2}:\d{2})/);
  return m ? m[1] : "-08:00";
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function isoDateTime(date: string, clock: { h: number; m: number }, offset: string): string {
  return `${date}T${pad2(clock.h)}:${pad2(clock.m)}:00${offset}`;
}

function absoluteImage(e: SchemaEventRecord): string | null {
  const image = normalizeImageUrl(e.image);
  if (image) return image;
  // Where an in-person event once fell back to its Google venue photo, it now
  // points at SBT's card for its city. Every crawler reading structured data
  // fetched that photo, and each fetch was a paid Google download. Online-only
  // events still get no venue picture.
  if (e.photoRef && e.virtual !== true) return cityShareCard(e.city);
  return null;
}

function plainDescription(e: SchemaEventRecord): string | null {
  const text = (e.blurb || e.description || "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > 300 ? `${text.slice(0, 297)}…` : text;
}

function absoluteHttpUrl(value: string | null | undefined): string | null {
  return normalizeAbsoluteHttpUrl(value);
}

/** "From $30" → 30. Never guesses a price from thin air — only a literal $figure. */
function parseLowPrice(note: string | null | undefined): number | null {
  if (!note) return null;
  const m = note.match(/\$([\d,]+(?:\.\d+)?)/);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

/** One event record → schema.org Event object, or null if it can't be honest. */
export function eventToSchema(e: SchemaEventRecord): Record<string, unknown> | null {
  if (!e.title || !e.date || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return null;
  if (e.attendanceStatus === "needs-confirmation") return null;

  const offset = ptOffsetForDate(e.date);
  const start = parseClockTime(e.time);
  const end = parseClockTime(e.endTime);
  // The `virtual` flag comes from the source's own location-type field and
  // wins over the text scan, which cannot see that e.g. SJSU's "Collegiate
  // Recovery Community (CRC) All Recovery Meeting" is online-only. A flagged
  // event is never "mixed" — the flag means online-only by construction.
  const attendanceText = [e.title, e.venue, e.address].filter(Boolean).join(" ");
  const flaggedVirtual = e.virtual === true;
  const onlineUrl = absoluteHttpUrl(e.onlineUrl);
  const isOnline = flaggedVirtual || Boolean(onlineUrl) || VIRTUAL_WORD.test(attendanceText)
    || /\b(?:online|zoom)\b/i.test(attendanceText);
  const isMixed = !flaggedVirtual && isOnline
    && (Boolean(onlineUrl && e.address?.trim()) || /\b(?:hybrid|in[ -]person)\b/i.test(attendanceText));

  const schema: Record<string, unknown> = {
    "@type": "Event",
    ...(e.pageUrl ? { "@id": `${e.pageUrl}#event` } : {}),
    name: e.title,
    startDate: start ? isoDateTime(e.date, start, offset) : e.date,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: isMixed
      ? "https://schema.org/MixedEventAttendanceMode"
      : isOnline
        ? "https://schema.org/OnlineEventAttendanceMode"
        : "https://schema.org/OfflineEventAttendanceMode",
  };
  // Only claim an end when it's parseable and actually after the start.
  if (start && end && end.h * 60 + end.m > start.h * 60 + start.m) {
    schema.endDate = isoDateTime(e.date, end, offset);
  }

  const locality = e.locality || e.cityName || null;
  const address: Record<string, unknown> = {
    "@type": "PostalAddress",
    addressRegion: "CA",
    addressCountry: "US",
  };
  if (e.address) address.streetAddress = e.address;
  if (locality) address.addressLocality = locality;
  const place = {
    "@type": "Place",
    name: e.venue || locality || "South Bay",
    ...(e.address || locality ? { address } : {}),
  };
  const virtualLocationUrl = onlineUrl ?? e.url;
  const virtualLocation = {
    // When the flag (not the text) is what makes this virtual, `venue` holds a
    // physical campus name — naming the VirtualLocation after it would just
    // move the false geography into the structured data.
    "@type": "VirtualLocation",
    name: flaggedVirtual || onlineUrl ? "Online" : e.venue || "Online",
    ...(virtualLocationUrl ? { url: virtualLocationUrl } : {}),
  };
  schema.location = isMixed ? [place, virtualLocation] : isOnline ? virtualLocation : place;

  const description = plainDescription(e);
  if (description) schema.description = description;
  const image = absoluteImage(e);
  if (image) schema.image = image;
  if (e.pageUrl) schema.url = e.pageUrl;
  else if (e.url) schema.url = e.url;
  if (e.pageUrl && e.url && e.pageUrl !== e.url) schema.sameAs = e.url;
  const availability = e.registration === "full"
    ? "https://schema.org/SoldOut"
    : e.registration === "closed"
      ? "https://schema.org/Discontinued"
      : null;
  if (e.cost === "free") {
    schema.isAccessibleForFree = true;
    schema.offers = {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      ...(availability ? { availability } : {}),
      ...(e.url ? { url: e.url } : {}),
    };
  } else if (e.cost === "paid" || e.cost === "low") {
    // Most listings only know "paid," not a figure — an Offer with no price is
    // still honest. costNote sometimes gives a real floor ("From $30"); when it
    // does, an AggregateOffer's lowPrice says exactly that, not a fixed price.
    const lowPrice = parseLowPrice(e.costNote);
    schema.offers = {
      "@type": lowPrice !== null ? "AggregateOffer" : "Offer",
      ...(availability ? { availability } : {}),
      ...(e.url ? { url: e.url } : {}),
      ...(lowPrice !== null ? { lowPrice, priceCurrency: "USD" } : {}),
    };
  }
  // A name-only organizer triggers Google's nested `url` warning. Emit the
  // organization only when we also know its verified homepage; otherwise omit
  // this optional property rather than guessing from an aggregator/ticket URL.
  const organizerUrl = absoluteHttpUrl(e.organizerUrl);
  const organizerName = e.organizerName || e.venue;
  if (organizerName && organizerUrl) {
    schema.organizer = { "@type": "Organization", name: organizerName, url: organizerUrl };
  }
  return schema;
}

/** Events → ItemList JSON-LD string for a <script type="application/ld+json">. */
export function eventListJsonLd(events: SchemaEventRecord[], opts: { name: string; url: string; limit?: number }): string | null {
  const items = events
    .map(eventToSchema)
    .filter((s): s is Record<string, unknown> => s !== null)
    .slice(0, opts.limit ?? 50);
  if (items.length === 0) return null;
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: opts.name,
    url: opts.url,
    numberOfItems: items.length,
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item,
    })),
  });
}
