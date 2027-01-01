import { isClockTime } from "./clock-time.mjs";
import { addIsoDays, isoDateParts } from "./dates.mjs";
import { REGISTRATION_FULL, REGISTRATION_REQUIRED } from "../../src/lib/south-bay/eventFilters.mjs";

export function assertOfficialSourceResponse(body, label) {
  if (/\/\.well-known\/sgcaptcha\//i.test(String(body || ""))) {
    throw new Error(`${label} returned an upstream CAPTCHA challenge`);
  }
  return body;
}

const MONTHS = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function decodeHtml(value = "") {
  return String(value)
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&ndash;/gi, "–")
    .replace(/&mdash;/gi, "—")
    .replace(/&rsquo;/gi, "’")
    .replace(/&ldquo;/gi, "“")
    .replace(/&rdquo;/gi, "”")
    .replace(/&thinsp;/gi, " ");
}

function plainText(value = "") {
  return decodeHtml(value)
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractAddressLocality(value) {
  const parts = plainText(value).split(",").map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return "";
  const candidate = /^\d/.test(parts[0]) ? parts[1] : parts[0];
  if (!candidate || /^(?:CA|California|\d{5}(?:-\d{4})?)$/i.test(candidate)) return "";
  return candidate;
}

export function normalizeMidpenOccurrenceUrl(value) {
  try {
    const url = new URL(String(value || ""), "https://www.openspace.org");
    if (url.protocol !== "https:" || !/^(?:www\.)?openspace\.org$/i.test(url.hostname)) return null;
    if (!/^\/events\/(?:guided-activities|volunteer-projects)\/[a-z0-9-]+\/?$/i.test(url.pathname)) return null;
    url.hostname = "www.openspace.org";
    url.search = "";
    url.hash = "";
    url.pathname = url.pathname.replace(/\/+$/, "");
    return url.toString();
  } catch {
    return null;
  }
}

// An older browser snapshot paired the cookie dialog with the first concert's
// date. Keep the raw snapshot intact and allow real program links.
export function isMontalvoPrivacyNotice(event) {
  return event.source === "Montalvo Arts Center"
    && /^we\s+value\s+your\s+privacy[.!]?$/i.test(String(event.title || "").trim())
    && /^https?:\/\/(?:www\.)?montalvoarts\.org\/?(?:[?#].*)?$/i.test(event.url || "");
}

export function normalizeMountainWineryCard(raw = {}) {
  const headliner = plainText(raw.title || "");
  const supporting = plainText(raw.supporting || "");
  if (!headliner || !raw.date) return null;

  let link;
  try {
    link = new URL(String(raw.link || ""), "https://www.mountainwinery.com");
    if (link.protocol !== "https:" || link.hostname !== "www.mountainwinery.com") return null;
    if (!/^\/events\/detail\/?$/i.test(link.pathname) || !/^\d+$/.test(link.searchParams.get("event_id") || "")) return null;
  } catch {
    return null;
  }

  let image = null;
  try {
    const candidate = new URL(String(raw.image || ""), link);
    if (candidate.protocol === "https:" && candidate.hostname === "images.discovery-prod.axs.com") {
      image = candidate.href;
    }
  } catch {
    // An exact occurrence without art is still useful; the newsletter will
    // simply omit the Tonight's Pick image and attribution.
  }

  // The card's supporting-act line sometimes ships its own connector already
  // attached ("with Anberlin", "w/ Ragged Glory", "special guest Cydeways"),
  // so joining it with a bare "with" produced "Switchfoot with with Anberlin"
  // on five live listings. Strip a leading connector before the join and let
  // the template supply the single one. "special guest(s)" is deliberately NOT
  // stripped — it reads correctly after "with" and carries real billing info.
  // Deliberately excludes "and"/"&": those open real band names ("And So I
  // Watch You From Afar") far more often than they act as a stray connector,
  // and "with" is the only form the feed has actually shipped.
  const billing = supporting.replace(/^(?:with|w\/|feat\.?|featuring)(?:\s+|$)/i, "").trim();
  const title = billing && !headliner.toLowerCase().includes(billing.toLowerCase())
    ? `${headliner} with ${billing}`
    : headliner;
  return {
    title,
    date: plainText(raw.date),
    time: plainText(raw.time || "") || null,
    link: link.href,
    image,
    imageAlt: plainText(raw.imageAlt || headliner) || headliner,
    imageSourceUrl: image ? link.href : null,
  };
}

function isoDate(year, monthName, day) {
  const month = MONTHS[String(monthName).toLowerCase()];
  if (!month || !Number.isInteger(year) || !Number.isInteger(day)) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function normalizeClock(value) {
  const match = String(value || "").match(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?\b/i);
  if (!match) return null;
  return `${Number(match[1])}:${match[2] || "00"} ${match[3].toUpperCase()}M`;
}

/**
 * Santana Row's card date can describe a whole festival, while its body lists
 * different hours for each day. Keep those dated hours together; never give
 * Saturday Friday's first clock. Only expand a range with an explicit weekly rule.
 */
export function parseSantanaRowOccurrences(dateText, bodyText) {
  const header = plainText(dateText);
  // The organizer's excerpts remove line breaks between daily schedules,
  // leaving joins such as "9 pmSaturday" and "1:00 PMSunday".
  const text = plainText(bodyText).replace(
    /([ap]\.?m\.?)(?=(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b)/gi,
    "$1 ",
  );
  const year = Number(header.match(/\b20\d{2}\b/)?.[0]);
  if (!year) return [];

  const monthPattern = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
  const clockPattern = String.raw`(?:\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?|noon|midnight)`;
  // A shared suffix in "5:00–9:00 pm" belongs to both clocks. Matching
  // only fully written clocks used to turn the closing time into the start.
  const startPattern = String.raw`(?:${clockPattern}|\d{1,2}(?::\d{2})?(?=\s*(?:[-–—]|to)\s*${clockPattern}))`;
  const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const weekdayPattern = weekdays.join("|");
  const schedulePattern = new RegExp(
    String.raw`\b(${weekdayPattern}),?\s+(${monthPattern})\s+(\d{1,2})(?:st|nd|rd|th)?(?:,\s*(20\d{2}))?\s*(?:from|at|[|:])?\s*(${startPattern})(?:\s*(?:[-–—]|to)\s*(${clockPattern}))?`,
    "gi",
  );
  const matches = [...text.matchAll(schedulePattern)];
  const validDate = (date) => {
    const parsed = new Date(`${date}T12:00:00Z`);
    return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date;
  };
  const clock = (value) => {
    const normalized = /^noon$/i.test(value || "") ? "12:00 PM"
      : /^midnight$/i.test(value || "") ? "12:00 AM" : normalizeClock(value);
    return isClockTime(normalized) ? normalized : null;
  };
  const minutes = (value) => {
    const [, hour, minute, meridiem] = value.match(/^(\d+):(\d+) ([AP])M$/);
    return (Number(hour) % 12 + (meridiem === "P" ? 12 : 0)) * 60 + Number(minute);
  };
  const occurrenceClocks = (startValue, endValue) => {
    let time = clock(startValue);
    const endTime = clock(endValue);
    if (!time && /^\d{1,2}(?::\d{2})?$/.test(startValue || "")) {
      const suffix = endValue?.match(/([ap]\.?m\.?)$/i)?.[1];
      time = suffix ? clock(`${startValue} ${suffix}`) : null;
      // "11–1 pm" leaves the first meridiem ambiguous. Omit the occurrence
      // rather than infer an AM start or publish its 1 PM closing time.
      if (!time || !endTime || minutes(time) >= minutes(endTime)) return null;
    }
    return time ? { time, endTime } : null;
  };

  if (matches.length) {
    return matches.flatMap((match) => {
      const date = isoDate(Number(match[4] || year), match[2], Number(match[3]));
      if (!date || !validDate(date)) return [];
      const weekday = weekdays[new Date(`${date}T12:00:00Z`).getUTCDay()];
      const clocks = occurrenceClocks(match[5], match[6]);
      if (weekday.toLowerCase() !== match[1].toLowerCase() || !clocks) return [];
      return [{ date, ...clocks }];
    });
  }

  // A range alone says nothing about daily hours. Accept a single "every"
  // rule naming each weekday, never a span like Cielo's "Tuesday through
  // Saturday" or the interval between shows within an evening.
  if (/[-–—]|\b(?:through|to)\b/i.test(header)) {
    const range = header.match(new RegExp(
      String.raw`^(${monthPattern})\s+(\d{1,2})(?:,\s*${year})?\s*[-–—]\s*(?:(${monthPattern})\s+)?(\d{1,2}),\s*${year}$`, "i",
    ));
    if (!range) return [];
    const [, month, day, lastMonth = month, lastDay] = range;
    const first = isoDate(year, month, Number(day));
    const last = isoDate(year, lastMonth, Number(lastDay));
    if (!validDate(first) || !validDate(last) || last < first) return [];

    const rule = text.match(new RegExp(
      String.raw`\bevery\s+(${weekdayPattern})(?:\s*(?:&|and)\s*(${weekdayPattern}))?` +
      String.raw`\s+from\s+(${startPattern})\s*(?:[-–—]|to)\s*(${clockPattern})\b` +
      String.raw`(?:\s+in\s+(${monthPattern}))?(?=\s*(?:$|[.!?]|Learn More\b))`, "i",
    ));
    if (!rule) return [];
    const [, weekday, second, start, end, inMonth] = rule;
    if (inMonth) {
      const expected = MONTHS[inMonth.toLowerCase()];
      if (MONTHS[month.toLowerCase()] !== expected || MONTHS[lastMonth.toLowerCase()] !== expected) return [];
    }
    // Another weekday or an exception needs a separately dated schedule.
    const rest = text.replace(rule[0], "");
    if (new RegExp(String.raw`\b(?:${weekdayPattern})s?\b`, "i").test(rest)
      || /\b(?:except|excluding|closed|skipping|cancelled|canceled|no (?:shows?|events?))\b/i.test(rest)) return [];
    const times = occurrenceClocks(start, end);
    if (!times?.endTime || minutes(times.time) >= minutes(times.endTime)) return [];

    const named = [weekday.toLowerCase(), second?.toLowerCase()];
    const occurrences = [];
    for (let date = first; date <= last; date = addIsoDays(date, 1)) {
      if (named.includes(weekdays[isoDateParts(date).weekday].toLowerCase())) occurrences.push({ date, ...times });
    }
    return occurrences;
  }

  const dateMatch = header.match(new RegExp(String.raw`^(${monthPattern})\s+(\d{1,2})(?:st|nd|rd|th)?\b`, "i"));
  const date = dateMatch ? isoDate(year, dateMatch[1], Number(dateMatch[2])) : null;
  if (!date || !validDate(date)) return [];

  // A series card can advance to the next date while its lineup still lists
  // the full run. Require the lineup to confirm every date and the card date.
  const sharedSchedule = text.match(new RegExp(
    String.raw`\bfirst\s+([2-5])\s+(${weekdayPattern})s\s+in\s+(${monthPattern})\s+from\s+(${startPattern})\s*(?:[-–—]|to)\s*(${clockPattern})\b`,
    "i",
  ));
  if (sharedSchedule) {
    const [, count, weekday, month, start, end] = sharedSchedule;
    const headerDay = Number(dateMatch[2]);
    const firstDay = (headerDay - 1) % 7 + 1;
    const headerWeekday = weekdays[new Date(`${date}T12:00:00Z`).getUTCDay()];
    const times = occurrenceClocks(start, end);
    if (headerWeekday.toLowerCase() === weekday.toLowerCase()
        && isoDate(year, month, headerDay) === date && times?.endTime) {
      // The calendar can join the previous performer's name to the heading.
      const heading = new RegExp(String.raw`${weekday},\s+${month}\s+(\d{1,2})(?:st|nd|rd|th)?\s*[•:]`, "gi");
      const listedDays = new Set([...text.matchAll(heading)].map((match) => Number(match[1])));
      const days = Array.from({ length: Number(count) }, (_, index) => firstDay + index * 7);
      const dates = days.map((day) => isoDate(year, month, day));
      if (dates.includes(date) && days.every((day) => listedDays.has(day)) && dates.every(validDate)) {
        return dates.map((date) => ({ date, ...times }));
      }
    }
  }

  const clocks = [...text.matchAll(new RegExp(
    String.raw`\b(${startPattern})(?:\s*(?:[-–—]|to)\s*(${clockPattern}))?\b`, "gi",
  ))];
  const times = occurrenceClocks(clocks[0]?.[1], clocks[0]?.[2] || clocks[1]?.[1]);
  return times ? [{ date, ...times }] : [];
}

export function extractVboSession(html) {
  return String(html || "").match(
    /(?:events(?:\/showevents)?|event\.asp)?\?[^"']*\bs=([0-9a-f-]{36})/i,
  )?.[1] || String(html || "").match(/\bs=([0-9a-f-]{36})/i)?.[1] || null;
}

export function parseMusicInParkSchedule(html) {
  const year = Number(String(html).match(/\b(20\d{2})\s+Concert\s+Schedul/i)?.[1]);
  if (!year) return [];

  const entries = [];
  const re = /<p\b[^>]*>\s*(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:st|nd|rd|th)?\s*[-–—]\s*([\s\S]*?)<\/p>/gi;
  let match;
  while ((match = re.exec(String(html))) !== null) {
    const performer = plainText(match[3]);
    const date = isoDate(year, match[1], Number(match[2]));
    if (!date || !performer) continue;
    entries.push({ date, performer });
  }
  return entries;
}

export const JAZZ_ON_THE_PLAZZ_HOME = "https://jazzontheplazz.com/";

export function parseJazzOnThePlazzSeasonLinks(html) {
  const page = assertOfficialSourceResponse(html, "Jazz on the Plazz homepage");
  if (!/<title\b[^>]*>\s*Jazz On The Plazz(?:\s*\||\s*<\/title>)/i.test(page)) {
    throw new Error("unrecognized Jazz on the Plazz homepage");
  }

  const seasons = new Map();
  const origin = new URL(JAZZ_ON_THE_PLAZZ_HOME).origin;
  const anchors = /<a\b[^>]*?\shref\s*=\s*(["'])([^"']+)\1[^>]*>([\s\S]*?)<\/a>/gi;
  for (const [, , href, label] of page.matchAll(anchors)) {
    const name = plainText(label);
    const match = name.match(/^(?:(20\d{2}) (?:Summer )?Concerts|Summer Concerts (20\d{2}))$/i);
    if (!match) continue;
    const year = Number(match[1] || match[2]);
    const url = URL.parse(decodeHtml(href), JAZZ_ON_THE_PLAZZ_HOME);
    if (url?.origin !== origin || url.username || url.password || url.pathname === "/") continue;
    url.hash = "";
    if (!seasons.has(year)) seasons.set(year, url.href);
  }

  if (!seasons.size) throw new Error("official Jazz on the Plazz homepage has no recognizable season links");
  return seasons;
}

export function parseJazzOnThePlazzSchedule(html) {
  const source = String(html || "");
  const year = Number(source.match(/Summer\s+Concerts\s+(20\d{2})/i)?.[1]);
  if (!year) return [];

  const entries = [];
  const re = /<h[34]\b[^>]*>\s*(January|February|March|April|May|June|July|August|Aug)\s+(\d{1,2})(?:st|nd|rd|th)?\s*<\/h[34]>\s*<h3\b[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h[34]\b[^>]*>\s*(?:January|February|March|April|May|June|July|August|Aug)\s+\d{1,2}|$)/gi;
  let match;
  while ((match = re.exec(source)) !== null) {
    const performer = plainText(match[3]).replace(/\s+Season Finale\s*$/i, "").trim();
    const date = isoDate(year, match[1], Number(match[2]));
    const description = plainText(match[4].match(/<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1] || "");
    if (!date || !performer) continue;
    entries.push({ date, performer, description });
  }
  return entries;
}

export function parseSanJoseJazzLineup(html) {
  const source = String(html || "");
  const year = Number(
    source.match(/San Jose Jazz Summer Fest\s*(20\d{2})/i)?.[1]
      || source.match(/Summer Fest\s*(20\d{2})/i)?.[1]
      || source.match(/(?:©|&copy;)\s*(20\d{2})\s+San Jose Jazz/i)?.[1],
  );
  if (!year) return [];

  const entries = [];
  const seen = new Set();
  const blocks = source.split(/<div class="artist\s+col[^">]*">/i).slice(1);
  for (const block of blocks) {
    const url = decodeHtml(
      block.match(/<h3\b[^>]*>\s*<a\b[^>]*href="([^"]*\/artists\/[^"]+)"/i)?.[1]
        || block.match(/href="([^"]*\/artists\/[^"]+)"/i)?.[1]
        || "",
    );
    const title = plainText(
      block.match(/<h3\b[^>]*>\s*<a\b[^>]*>([\s\S]*?)<\/a>/i)?.[1] || "",
    );
    const dateMatch = block.match(/class="month-date"[^>]*>\s*(January|February|March|April|May|June|July|August|Jan|Feb|Mar|Apr|Jun|Jul|Aug)\s+(\d{1,2})/i);
    const date = dateMatch ? isoDate(year, dateMatch[1], Number(dateMatch[2])) : null;
    const time = normalizeClock(
      block.match(/class="time[^"]*"[^>]*>\s*(?:<span\b[^>]*>)?\s*([^<]+)/i)?.[1]
        || block.match(/class="twelfth-hour"[^>]*>\s*([^<]+)/i)?.[1]
        || "",
    );
    const stage = plainText(block.match(/class="stage-name[^"]*"[^>]*>([\s\S]*?)<\/span>/i)?.[1] || "");
    const image = decodeHtml(block.match(/<img\b[^>]*src="([^"]+)"/i)?.[1] || "");
    const description = plainText(block.match(/class="quicklook-text"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || "");
    if (!url || !title || !date || !time || !stage) continue;

    const key = `${url}|${date}|${time}|${stage}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({ title, date, time, stage, url, image, description });
  }
  return entries;
}

export function parseSvlgCalendar(html) {
  const source = assertOfficialSourceResponse(String(html || ""), "SVLG");
  const blocks = source.match(/<article\b[^>]*class="[^"]*mec-event-article[^"]*"[\s\S]*?<\/article>/gi) || [];
  if (!blocks.length) throw new Error("SVLG calendar has no recognizable event cards");
  return blocks.map((block) => {
    const month = block.match(/\bmec-toggle-(20\d{2})(\d{2})-/);
    const day = plainText(block.match(/class="mec-start-date-label"[^>]*>([\s\S]*?)<\/span>/i)?.[1] || "").match(/^(\d{1,2})\s+([A-Za-z]+)$/);
    const date = month && day ? isoDate(Number(month[1]), day[2], Number(day[1])) : null;
    const heading = block.match(/<h3\b[^>]*class="mec-event-title"[^>]*>([\s\S]*?)<\/h3>/i)?.[1] || "";
    const title = plainText(heading);
    const url = decodeHtml(heading.match(/href="([^"]+)"/i)?.[1] || "");
    if (!title || !/^https:\/\//.test(url) || !date || date.slice(5, 7) !== month[2]
        || new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) !== date) {
      throw new Error("SVLG calendar card is missing a valid title, date or URL");
    }
    const venueBlock = block.match(/class="mec-venue-details"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || "";
    const venue = plainText(venueBlock.match(/<span[^>]*>([\s\S]*?)<\/span>/i)?.[1] || "");
    const address = plainText(venueBlock.match(/<address[^>]*>([\s\S]*?)<\/address>/i)?.[1] || "");
    // Some cards put the whole street address in the venue span. Retain it
    // as location evidence, rather than losing it when cleanVenue drops it.
    const streetOnly = /^\d+\s/.test(venue);
    return {
      title, url, date,
      time: normalizeClock(block.match(/class="mec-start-time"[^>]*>([^<]*)/i)?.[1]),
      endTime: normalizeClock(block.match(/class="mec-end-time"[^>]*>([^<]*)/i)?.[1]),
      venue: streetOnly ? "" : venue,
      address: address || (streetOnly ? venue : ""),
      description: plainText(block.match(/class="mec-event-description"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || ""),
    };
  });
}

/** An ICA exhibition's dated run is not a timed performance or reception. */
export function parseIcaExhibitionWindow(value, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today || "")) return null;
  const months = "Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?";
  const range = plainText(value).match(new RegExp(
    `\\bon\\s+view\\s*:?\\s*(${months})\\s+(\\d{1,2})(?:,?\\s+(20\\d{2}))?\\s*[–—-]\\s*(?:(${months})\\s+)?(\\d{1,2}),?\\s+(20\\d{2})\\b`, "i",
  ));
  if (!range) return null;
  const [, startMonth, startDay, explicitStartYear, endMonth, endDay, endYear] = range;
  const endMonthName = endMonth || startMonth;
  const startYear = explicitStartYear ? Number(explicitStartYear)
    : Number(endYear) - (MONTHS[startMonth.toLowerCase()] > MONTHS[endMonthName.toLowerCase()] ? 1 : 0);
  const startDate = isoDate(startYear, startMonth, Number(startDay));
  const endDate = isoDate(Number(endYear), endMonthName, Number(endDay));
  const valid = (date) => date && !Number.isNaN(Date.parse(`${date}T12:00:00Z`))
    && new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) === date;
  if (!valid(startDate) || !valid(endDate) || endDate < startDate || endDate < today) return null;
  return { date: startDate > today ? startDate : today, startDate, endDate, ongoing: true, time: null, endTime: null };
}

/** SAP sometimes puts the game in its subtitle and a theme in the headline. */
export function normalizeSapCenterTitle({ title, subtitle } = {}) {
  const heading = plainText(title);
  const matchup = plainText(subtitle);
  return /^(?:San Jose )?(?:Sharks|Barracuda)\s+vs\.?\s+\S/i.test(matchup) && !/\bvs\.?\s/i.test(heading)
    ? `${matchup} — ${heading}`
    : heading;
}

export function extractSanJoseJazzDayUrls(html) {
  const origin = "https://summerfest.sanjosejazz.org";
  const urls = [];
  const seen = new Set();
  const hrefPattern = /href\s*=\s*(["'])([^"']*\/filters\/chronological\/[^"']+)\1/gi;
  let match;

  while ((match = hrefPattern.exec(String(html || ""))) !== null) {
    try {
      const url = new URL(decodeHtml(match[2]), origin);
      if (url.protocol !== "https:" || url.origin !== origin) continue;
      url.search = "";
      url.hash = "";
      url.pathname = url.pathname.replace(/\/+$/, "");
      const normalized = url.toString();
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      urls.push(normalized);
    } catch {
      // Ignore malformed menu links; the strict caller still blocks if no
      // complete official schedule can be recovered.
    }
  }

  return urls;
}

export function parseCivicPlusCalendarPage(html) {
  const entries = [];
  const blocks = String(html || "").match(/<li>\s*<h3>[\s\S]*?itemtype="http:\/\/schema\.org\/Event"[\s\S]*?<\/li>/gi) || [];
  for (const block of blocks) {
    const id = block.match(/id="eventTitle_(\d+)"/i)?.[1];
    const title = plainText(block.match(/itemprop="name">([\s\S]*?)<\/span>/i)?.[1] || "");
    const startsAt = block.match(/itemprop="startDate"[^>]*>(20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})/i)?.[1];
    if (!id || !title || !startsAt) continue;

    const description = plainText(block.match(/itemprop="description">([\s\S]*?)<\/p>/i)?.[1] || "");
    const locationBlock = block.match(/itemprop="location"[\s\S]*?<\/span><\/span><\/div>/i)?.[0] || "";
    const venue = plainText(locationBlock.match(/itemprop="name">([\s\S]*?)<\/span>/i)?.[1] || "");
    const street = plainText(locationBlock.match(/itemprop="streetAddress">([\s\S]*?)<\/span>/i)?.[1] || "");
    const locality = plainText(locationBlock.match(/itemprop="addressLocality">([\s\S]*?)<\/span>/i)?.[1] || "");
    const region = plainText(locationBlock.match(/itemprop="addressRegion">([\s\S]*?)<\/span>/i)?.[1] || "");
    const postal = plainText(locationBlock.match(/itemprop="postalCode">([\s\S]*?)<\/span>/i)?.[1] || "");
    // Some CivicPlus calendars put the whole address in streetAddress AND
    // repeat it in the locality/region/postal spans, which concatenated into
    // "13 S San Antonio Rd, Los Altos, CA 94022, Los Altos, CA 94022" (and
    // worse, a second, conflicting ZIP on the Main St & State St entry). If
    // street already reads as a complete address — names the locality and
    // carries a state or ZIP — use it on its own.
    const streetIsComplete =
      Boolean(street && locality) &&
      street.toLowerCase().includes(locality.toLowerCase()) &&
      (Boolean(region) && new RegExp(`\\b${region}\\b`, "i").test(street)) === true;
    const addressParts = streetIsComplete ? [street] : [street, locality, region, postal];
    const address = addressParts.filter(Boolean).join(", ").replace(/, ([A-Z]{2}), (\d{5})$/, ", $1 $2");
    const dateHeader = plainText(block.match(/class="date">([\s\S]*?)<\/div>/i)?.[1] || "");
    const clocks = [...dateHeader.matchAll(/\b\d{1,2}(?::\d{2})?\s*[AP]M\b/gi)].map((match) => normalizeClock(match[0]));
    const href = decodeHtml(block.match(/id="eventTitle_\d+"\s+href="([^"]+)"/i)?.[1] || "");

    entries.push({
      id,
      title,
      startsAt,
      time: clocks[0] || null,
      endTime: clocks[1] || null,
      description,
      venue,
      address,
      href,
    });
  }
  return entries;
}

/**
 * CivicPlus publishes start/end clocks in one field, for example
 * `07:30 PM - 09:30 PM`. Keep them as separate canonical fields: putting the
 * whole range in `time` makes the global clock validator reject it and forces
 * a later URL backfill to recover only the start.
 */
export function parseCivicPlusEventTimes(value) {
  const text = plainText(value);
  if (!text) return { time: null, endTime: null };

  const [startRaw = "", endRaw = ""] = text.split(/\s*[-–—]\s*/, 2);
  const time = normalizeClock(startRaw);
  const parsedEnd = normalizeClock(endRaw);
  if (time === "12:00 AM" && (!parsedEnd || parsedEnd === "11:59 PM")) {
    return { time: null, endTime: null };
  }
  return {
    time,
    endTime: parsedEnd === "11:59 PM" ? null : parsedEnd,
  };
}

/** Dedicated CivicPlus Cost field -> conservative event price metadata. */
export function parseCivicPlusEventCost(value) {
  const text = plainText(value);
  if (!text) return { cost: null, costNote: null };

  // Only call an event free when the dedicated cost field does not also list
  // a ticket price ("children free" on a paid event is not a free event).
  if (!/\$\s*\d/.test(text) && /\b(?:free|no charge)\b/i.test(text)) {
    return { cost: "free", costNote: null };
  }

  // The first published ticket amount is the base/floor. Later dollar values
  // are often facility or online-processing fees and must not become a fake
  // $4 ticket when the source says "$30.50/$43.50/$55.50 + $4 FF".
  const price = text.match(/\$\s*(\d+(?:\.\d{1,2})?)/)?.[1];
  const dollars = Number(price);
  if (!Number.isFinite(dollars) || dollars <= 0) {
    return { cost: null, costNote: null };
  }
  const formatted = Number.isInteger(dollars) ? String(dollars) : dollars.toFixed(2);
  // A single ticket price followed by an online fee is not a price tier.
  const onlineFee = /^\$\s*\d+(?:\.\d{1,2})?\.?\s+A\s+\$\s*(\d+(?:\.\d{1,2})?)\s+internet processing fee is applied to all tickets purchased online\.?$/i
    .exec(text)?.[1];
  return {
    cost: dollars < 25 ? "low" : "paid",
    costNote: onlineFee ? `$${formatted} + $${onlineFee} online fee` : `From $${formatted}`,
  };
}

/**
 * Parse the microdata-backed facts from a CivicPlus event detail page.
 * Listing RSS is intentionally sparse; the detail page owns venue and cost.
 */
export function parseCivicPlusEventDetail(html) {
  const source = String(html || "");
  const startsAt = plainText(
    source.match(/itemprop="startDate"[^>]*>([\s\S]*?)<\/[^>]+>/i)?.[1] || "",
  );
  const timeBlock = source.match(
    /class="specificDetailHeader">\s*Time:\s*<\/div>\s*<div[^>]*class="specificDetailItem"[^>]*>([\s\S]*?)<\/div>/i,
  )?.[1] || "";
  const venue = plainText(
    source.match(/id="[^"]*_location_name"[\s\S]*?<div[^>]*itemprop="name"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || "",
  );
  const street = plainText(source.match(/itemprop="streetAddress"[^>]*>([\s\S]*?)<\//i)?.[1] || "");
  const locality = plainText(source.match(/itemprop="addressLocality"[^>]*>([\s\S]*?)<\//i)?.[1] || "");
  const region = plainText(source.match(/itemprop="addressRegion"[^>]*>([\s\S]*?)<\//i)?.[1] || "");
  const postal = plainText(source.match(/itemprop="postalCode"[^>]*>([\s\S]*?)<\//i)?.[1] || "");
  const address = [street, locality, region && postal ? `${region} ${postal}` : region || postal]
    .filter(Boolean)
    .join(", ");
  const costText = plainText(
    source.match(/itemprop="price"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || "",
  );

  return {
    startsAt: startsAt || null,
    ...parseCivicPlusEventTimes(timeBlock),
    venue: venue || null,
    address,
    costText,
    ...parseCivicPlusEventCost(costText),
  };
}

/** Source-specific facts carried in Los Altos History Museum's iCal copy. */
export function parseLosAltosHistoryEventFacts(value) {
  const text = plainText(
    String(value || "")
      .replace(/\\n/g, " ")
      .replace(/\\,/g, ",")
      .replace(/\\;/g, ";"),
  );
  const unavailable = /\b(?:this (?:session|tour|event) is closed|registration (?:is |has )?closed|sold out)\b/i.test(text);
  if (unavailable) return { unavailable: true, cost: null, costNote: null };

  // Attendance restrictions can follow several paragraphs of biography in
  // the iCal body. Read them before the display description is truncated.
  // An open Zoom registration does not reopen the museum's physical seats
  // or make this entire hybrid event virtual.
  const requiresRegistration = /(?:^|[.!?]\s+)registration is required\b|\bplease register via the applicable button\b/i.test(text);
  const hybrid = /\bboth in[- ]person and live via Zoom\b/i.test(text);
  const attendance = /\b(?:the |this )?in[- ]person (?:event|attendance) is full\b/i.test(text)
    ? {
      registration: REGISTRATION_FULL,
      attendanceNote: /\bto attend via Zoom register\b/i.test(text)
        ? "In-person attendance is full. Register through the museum's event page to attend via Zoom."
        : "In-person attendance is full.",
    }
    : requiresRegistration
      ? {
        registration: REGISTRATION_REQUIRED,
        ...(hybrid ? { attendanceNote: "Register on the museum's event page for either in-person or Zoom attendance." } : {}),
      }
      : {};

  const memberPricing = text.match(
    /\$\s*(\d+(?:\.\d{1,2})?)\s*(?:per person|\/\s*person)\s*[,;]\s*(?:\$\s*(\d+(?:\.\d{1,2})?)\s*for|free (?:for|to)) (?:museum )?members?\b/i,
  );
  if (memberPricing) {
    const publicPrice = Number(memberPricing[1]);
    return {
      unavailable: false,
      ...attendance,
      cost: publicPrice < 25 ? "low" : "paid",
      costNote: memberPricing[2]
        ? `$${memberPricing[1]}; $${memberPricing[2]} members`
        : `$${memberPricing[1]}; museum members free`,
    };
  }

  return { unavailable: false, ...parseCivicPlusEventCost(text), ...attendance };
}

function nthWeekdayOfMonth(year, month, weekday, occurrence) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const day = 1 + ((weekday - first.getUTCDay() + 7) % 7) + (occurrence - 1) * 7;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function parseHappyHollowSchedules({ seniorHtml = "", hoorayHtml = "" } = {}) {
  const entries = [];
  const seniorText = plainText(seniorHtml);
  const senior = seniorText.match(
    /The\s+(20\d{2})\s+season[\s\S]*?fourth Thursday of the month from May through October from\s+9\s*-\s*10\s+a\.?m\.?/i,
  );
  if (senior) {
    const year = Number(senior[1]);
    for (let month = 5; month <= 10; month += 1) {
      entries.push({
        kind: "senior-safari",
        date: nthWeekdayOfMonth(year, month, 4, 4),
        title: "Senior Safari",
        time: "9:00 AM",
        endTime: "10:00 AM",
      });
    }
  }

  const hoorayText = plainText(hoorayHtml);
  const hooray = hoorayText.match(
    /Hooray for Happy Hollow benefit event is\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June|July|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2}),\s+(20\d{2})/i,
  );
  if (hooray) {
    entries.push({
      kind: "hooray",
      date: isoDate(Number(hooray[3]), hooray[1], Number(hooray[2])),
      title: "Hooray for Happy Hollow",
      time: null,
      endTime: null,
    });
  }

  return entries.filter((entry) => entry.date);
}
