#!/usr/bin/env node
/**
 * generate-city-briefings.mjs
 *
 * Generates a city-specific weekly briefing for each South Bay city.
 * Pulls from upcoming events, around-town highlights, and council agenda
 * items, then uses Claude Sonnet to write a one-sentence editorial lead.
 *
 * Output: src/data/south-bay/city-briefings.json
 *
 * Run: node --env-file=.env.local scripts/generate-city-briefings.mjs
 */

import { readFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { writeJsonAtomic } from "./lib/io.mjs";
import { loadEnvLocal } from "./lib/env.mjs";
import { callClaude as callClaudeApi } from "./lib/claude.mjs";
import {
  hasAmbiguousBriefingWeekday,
  hasProspectiveCityHallUpgrade,
  hasEventSelectionCount,
  hasUnsupportedEventMilestone,
  hasUnsupportedSharedEventVenue,
  hasUnsupportedSharedEventTime,
  hasReversedEventSequence,
  briefingEventContext,
  briefingEventWhen,
  briefingAgendaTitle,
  briefingMeetingContext,
  briefingMeetingHighlight,
  isBriefingEventUpcoming,
  isBriefingEventAvailable,
  meetingWithinBriefingWindow,
} from "./lib/city-briefing-integrity.mjs";
import { registrationLabel } from "../src/lib/south-bay/eventFilters.mjs";
import { applyVerifiedEventFacts } from "../src/lib/south-bay/eventSourceFacts.mjs";
import { ptDateString } from "./social/lib/pt-clock.mjs";
import {
  hasDownbeatDayLanguage,
  hasRelativeDayReference,
} from "./social/lib/content-rules.mjs";

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const DATA_DIR = join(dirname(SCRIPT_PATH), "..", "src", "data", "south-bay");

const CITIES = [
  { id: "campbell",      name: "Campbell" },
  { id: "cupertino",     name: "Cupertino" },
  { id: "los-gatos",     name: "Los Gatos" },
  { id: "mountain-view", name: "Mountain View" },
  { id: "saratoga",      name: "Saratoga" },
  { id: "sunnyvale",     name: "Sunnyvale" },
  // Accented — matches the canonical registry in src/lib/south-bay/cities.ts,
  // the city's own styling, and every other generated file.
  { id: "san-jose",      name: "San José" },
  { id: "santa-clara",   name: "Santa Clara" },
  { id: "los-altos",     name: "Los Altos" },
  { id: "palo-alto",     name: "Palo Alto" },
  { id: "milpitas",      name: "Milpitas" },
];

// Event `date` fields are Pacific calendar dates, so the window and the label
// printed over it must both be computed in PT. Deriving `start` from
// toISOString() (UTC) while labelling with toLocaleDateString() (local) made the
// two disagree every night the job ran after 5pm PT — the UTC day had already
// rolled over, so a Jul 21–28 window shipped under a "Jul 20 – Jul 27" header.
// Anchor at noon UTC so day arithmetic and formatting never cross a DST edge.
function shiftDays(dateStr, days) {
  const dt = new Date(`${dateStr}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().split("T")[0];
}

function labelDate(dateStr) {
  return new Date(`${dateStr}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function getWeekRange(now) {
  const start = ptDateString(now);
  const end = shiftDays(start, 7);
  return { start, end, label: `${labelDate(start)} – ${labelDate(end)}` };
}

function requestSummary(prompt) {
  return callClaudeApi(prompt, { maxTokens: 800, label: "city-briefings" });
}

// Agenda items that carry no news. Council agendas open with procedural
// scaffolding ("Public Participation and Access", "5:30 P.M. SPECIAL COUNCIL
// MEETING (Study Session)", "Adjourn"), so taking agendaItems[0] surfaced
// filler as the week's city-hall highlight while the actual item — Sunnyvale's
// "Eliminate the Use of Chemical Pesticide on City Owned or Leased Property" —
// sat further down the list and only showed up in the summary.
const AGENDA_BOILERPLATE = [
  /^public participation/i,
  /^(call to order|roll call|flag salute|pledge)/i,
  /special council meeting|study session\)?$/i,
  /^(adjourn|recess|closed session)/i,
  /^approve .*minutes/i,
  /^(consent calendar|oral communications|public comment)/i,
  // Sunnyvale's how-to-participate headings ("In person public comment:",
  // "Online participation:") — a short colon-terminated label is never news.
  /^[^.?!]{0,60}:$/,
  /^(in[- ]person|online|written|virtual|remote|hybrid) (public )?(comment|participation)\b/i,
  /^(presentations?|proclamations?|ceremonial)/i,
  // These leading `^` anchors miss closed-session procedure that doesn't start
  // with the words: "Convene to Closed Session" led Sunnyvale's week, and
  // Mountain View's only item — "Public Employee Performance Evaluation
  // (California Government Code §54957(b)(1))" — led its own. Neither is
  // something a resident can attend or act on.
  /closed session/i,
  /^public (employee|employment)\b/i,
  /government code\s*§?\s*(?:section\s*)?5495[6-9]/i,
  /^conference with (legal counsel|real property|labor)/i,
  // Standing procedural report slots present on every agenda.
  /^(mayor and )?council(member)?s? (excused absence|travel report)/i,
  /^report (from|of) the (council liaison|city manager|city attorney|mayor)\b/i,
  /^(city )?council travel reports?\b/i,
];

function firstSubstantiveAgendaItem(agendaItems) {
  return agendaItems?.find((a) => a.title && !AGENDA_BOILERPLATE.some((p) => p.test(a.title.trim()))) ?? null;
}

function formatEventDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso ?? "";
  // Parse as local date (avoid UTC shift) and emit "Mon, May 4"
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

async function generateBriefing(city, events, aroundItems, meetingData, { start, end, label }, draft) {
  const eventLines = events
    .map((e) => briefingEventContext(e, formatEventDate(e.date)))
    .join("\n");

  const aroundLines = aroundItems.slice(0, 3).map((a) => {
    const date = a.date ? ` (${formatEventDate(a.date)})` : "";
    const summary = a.summary ? `\n   ${a.summary}` : "";
    const body = a.meetingBody ? `; body: ${a.meetingBody}` : "";
    return `- ${a.headline}${date}${body}${summary}`;
  }).join("\n");

  const agendaItems = meetingData?.closedSession ? [] : (meetingData?.agendaItems ?? []);
  const agendaLines = agendaItems
    .filter((a) => a.title && !AGENDA_BOILERPLATE.some((p) => p.test(a.title.trim())))
    .slice(0, 3)
    .map((a) => `- ${briefingAgendaTitle(meetingData, a)}`)
    .join("\n");

  const parts = [];
  if (eventLines) parts.push(`Selected calendar listings, shown as individual occurrences:\n${eventLines}`);
  if (aroundLines) parts.push(`City hall highlights:\n${aroundLines}`);
  if (agendaLines && meetingData?.displayDate) {
    parts.push(briefingMeetingContext(meetingData, agendaLines));
  }

  if (!parts.length) return null;

  const prompt = `You are the editorial voice of South Bay Signal, a hyperlocal news site for Silicon Valley residents.

Write ONE sentence (20-30 words) summarizing what's most interesting or noteworthy happening in ${city.name} from ${label} (both dates included). Tone: crisp, local, specific — like a smart friend texting you what's going on in your city. Lead with a named event occurrence or an explicitly sourced city hall item. Prefer one specific item to a claim about the whole calendar. No fluff.

Important rules:
- Only reference facts that are explicitly present in the data below. Never invent or infer specifics like company names, dollar amounts, project types, ridership counts, square footage, or unit counts that aren't literally written in the data. If a number or proper noun isn't in the data, leave it out.
- Do not infer an event's format from its title or category. An arts listing may be an exhibition, and an education listing may be a workshop or a talk. Unless the supplied title explicitly names the format, call it an event or use its title.
- An event's occurrence date is not its opening or closing date. Never say a play, exhibit, or concert series "opens", "closes", "ends", or "debuts" unless the supplied event title explicitly identifies an opening, closing, premiere, or final performance. Otherwise say it "plays", "runs", or "is on" that day.
- Only mention a day of week (Monday, Tuesday, etc.) if it appears in the data below. Do not infer or guess weekdays from dates — the day labels are already provided in parentheses. Each event has its own day; never transfer a day or time from one event to another. When two events share a clause, give each its own day ("Coffee with the Mayor Friday and a town hall Saturday") — a single trailing day word ("Coffee with the Mayor and a town hall Saturday") wrongly puts both on that day.
- Each event's venue belongs to that event alone. Never group several events under one venue ("the library packs the week with A, B, and C") unless every one of them is listed at that venue — an event at the history museum is not a library event. A missing venue is unknown; never borrow a neighboring event's venue.
- Each event's start time belongs to that event alone. Write "A at 11:30 AM and B at 6:30 PM", or omit the clocks; never write "A and B at 6:30 PM" unless both events explicitly start then.
- Keep explicit sequences ("runs from A to B", "A followed by B", "A then B") in the events' actual date and start-time order. Otherwise list the events with "and" without implying an order.
- Attendance details qualify the listing's clock. Attach a time only to the specific activity or event window it describes. Preserve required registration or appointments when mentioning a program. Different source titles for the same event do not establish separate activities.
- Each city-hall record's date and body belong only to that record. Never move a City hall highlight onto the next meeting's agenda, or say its body will consider it "that same day", unless that item is explicitly listed for that meeting. Use the supplied body name: a Public Facilities Corporation, Zoning Administrator, Planning Commission and City Council are separate bodies.
- When the lead mentions both a civic agenda and a separate public event, give each its own clause and verb. Keep the public event outside the agenda clause.
- One published agenda can cover separate sessions, such as a study session and a public hearing. Attribute each topic to the dated agenda unless its own session is identified. Give a session type or start time only when the item's own source supplies it.
- Match the source's framing. If a council resolution restricts "federal civil enforcement," do not narrow it to "immigration enforcement" or any other specific subtype unless the data uses that word.
- Do not state event totals or counts, including ordinary numbers like "three events", repeat counts like "performs twice", or group-count nouns like "trio." The supplied events are a limited selection, not the full calendar; similar listings may describe the same performance. Name the programs instead; retain a number only when it belongs to an event's actual title.
- Keep the source's qualifiers on money. For event prices, keep eligibility and pricing tiers together or leave out the dollar amounts. A not-to-exceed amount is a spending ceiling. When an agenda proposes both extending a contract and raising its ceiling, describe the term and the ceiling separately or omit the dollar amount.
- No unsupported rankings or superlatives such as "the week's biggest development story". State the sourced project or event without ranking it.
- Preserve the organizer's stated audience or eligibility requirements when mentioning an event. Skip editorial labels such as "for the intellectually curious," "for foodies," or "for nature lovers."
- Use neutral verbs for legal or council items ("discussed," "approved," "weighs," "considers"). Avoid sensational framing like "faces legal heat," "battles," "fights," or "tackles" when the source describes a routine agenda item.
- Match the verb to the source summary. If a city hall summary says the council "held a public hearing," your verb is "heard" or "reviewed" — not "approved." If the summary says "approved," "adopted," or "filed," use that exact verb. Never upgrade a hearing to an approval.
- A hearing alone does not establish whether approval is still pending. Do not add "approvals pending" or an outcome unless the data explicitly states it.
- A past agenda date does not prove a meeting occurred or an item was heard. If the source says "scheduled to," "set to," "expected to," or "council to hear/consider," preserve that uncertainty even after the date; never convert it to "heard," "considered," or another completed action.
- Match tense to the date. City hall items show their date in parentheses; today is ${formatEventDate(start)}. Items dated in the past must use past tense. Reserve present or future tense for items whose date is today or later.
- For city hall items dated before this briefing week, state the calendar date (such as "September 22") rather than a bare weekday. Do not imply that an old hearing happened this week or that a project remains under consideration unless the source confirms its current status.
- The text after "at" in an event line is a VENUE, never an organizer, host, sponsor, or performer. Meetup venue names routinely carry a landmark or trailhead label ("PG&E @ Rancho San Antonio Park", "Our Hub - A Bay Area Art & Wellness Community"). Never write that a venue "leads," "hosts," "sponsors," "presents," or "runs" the event unless the data says so in words — describe the event itself ("a 4.3-mile group hike at Rancho San Antonio") and leave the organizer out when you don't have one.
- If attendance details identify the listed venue as a meeting point, check-in site, or wristband pickup location, state its specific role. Keep that location and its hours separate from the main activity's destination and hours. For a walk to a festival, identify the group's meeting point separately from the festival grounds.
- Never write "today", "tonight", "tomorrow", or "this evening". This briefing is cached and read for days after it is written, so a relative day silently points at the wrong date. Name the day using the day labels in the data. Include the month and date if the briefing window contains two days with the same weekday.
- Never describe the week, the weekend, or a day as quiet, slow, thin, light, sparse, sleepy, soft, or weak. There is always something useful to do — lead with the strongest options instead of apologizing for the calendar.
- Do not attribute a city hall item to a specific body ("the council," "the planning commission") unless the data names that body. Advisory boards and commissions are frequently the actual body. When the body isn't stated, write it body-neutrally ("Palo Alto is weighing…", "city staff recommended…").
- A person named in an event title is NOT necessarily physically present. Many author talks, "One Book" programs, and library events are livestreams, screenings, or watch parties hosted locally. Do not write that someone "visits," "appears at," "comes to," or "performs at" a venue unless the data explicitly says so. When unsure, describe what the venue is doing — "the library hosts a discussion of," "screens," "streams" — rather than asserting the person is there in person.

${parts.join("\n\n")}

Reply with ONLY the sentence, no quotes or preamble.`;

  const violations = (text) => {
    if (!text) return ["it returned an empty lead"];
    const found = [];
    if (hasDownbeatDayLanguage(text)) {
      found.push(
        "it described the week, weekend, or a day as quiet/slow/thin/light/sparse/sleepy/soft/weak",
      );
    }
    if (hasRelativeDayReference(text)) {
      found.push('it used a relative day word ("today"/"tonight"/"tomorrow") instead of naming the day');
    }
    if (hasAmbiguousBriefingWeekday(text, start, end, events)) {
      found.push("it used a bare weekday that occurs twice in the window; give the event's month and date");
    }
    if (hasProspectiveCityHallUpgrade(text, aroundItems)) {
      found.push("it upgraded an agenda-only city-hall item into a completed action");
    }
    if (hasUnsupportedEventMilestone(text, events)) {
      found.push("it invented an opening or closing date from an ordinary event occurrence");
    }
    if (hasEventSelectionCount(text, events)) {
      found.push("it inferred an event total from a limited calendar selection");
    }
    if (hasUnsupportedSharedEventVenue(text, events)) {
      found.push("it assigned a shared venue to named events without venue evidence for each event");
    }
    if (hasUnsupportedSharedEventTime(text, events)) {
      found.push("it assigned one trailing start time to named events with different or unknown start times");
    }
    if (hasReversedEventSequence(text, events)) {
      found.push("it put named events in a forward sequence that reverses their sourced dates and start times");
    }
    return found;
  };

  const first = (await draft(prompt)).trim();
  const firstIssues = violations(first);
  if (!firstIssues.length) return first;

  console.log(`  ${city.name}: ${firstIssues.join("; ")} — retrying`);
  const retry = (await draft(
    `${prompt}\n\nThe first draft failed validation because ${firstIssues.join("; ")}. Start afresh from the sources. Write about one named event occurrence or one explicitly sourced city hall item.`,
  )).trim();
  const retryIssues = violations(retry);
  if (!retryIssues.length) return retry;

  console.warn(`  ${city.name}: retry rejected because ${retryIssues.join("; ")}`);
  for (const event of events) {
    const listing = applyVerifiedEventFacts(event);
    // A plain calendar mention can preserve a registration label. Listings
    // with more nuanced admission or attendance instructions need editorial copy.
    if (listing.attendanceNote) continue;
    const registration = registrationLabel(listing);
    const qualifier = registration ? ` (${registration.toLowerCase()})` : "";
    const summary = `The ${city.name} calendar lists “${listing.title}” on ${formatEventDate(listing.date)}${qualifier}.`;
    if (violations(summary).length) continue;
    console.log(`  ${city.name}: used the dated listing for ${listing.title} after two rejected drafts`);
    return summary;
  }

  throw new Error("No valid lead after retry and no calendar listing suitable for the fallback");
}

export async function generateCityBriefings({ dataDir = DATA_DIR, now = new Date(), draft = requestSummary } = {}) {
  const { events: allEvents } = JSON.parse(readFileSync(join(dataDir, "upcoming-events.json"), "utf8"));
  const around = JSON.parse(readFileSync(join(dataDir, "around-town.json"), "utf8"));
  const meetingsData = JSON.parse(readFileSync(join(dataDir, "upcoming-meetings.json"), "utf8"));
  const { start, end, label } = getWeekRange(now);

  // This script copies around-town headlines verbatim into city-hall highlights,
  // so it only tells the truth when it runs AFTER generate-around-town.mjs. When
  // it ran first it published the *previous* day's headlines — including ones the
  // fresh pass had since corrected: "City Council revokes tobacco retailer
  // licenses" went out as settled fact after around-town had softened it to "to
  // revoke" (the agenda only carried a hearing to consider revocation).
  //
  // Drop stale city-hall material rather than reprint it. Briefings still ship —
  // events and council agendas are read fresh — they just lose the city-hall
  // highlight until the run order is fixed upstream.
  const aroundAgeHours = around.generatedAt
    ? (now.getTime() - Date.parse(around.generatedAt)) / 3_600_000
    : Infinity;
  const aroundIsFresh = aroundAgeHours < 6;
  const aroundItems = aroundIsFresh ? around.items : [];
  if (!aroundIsFresh) {
    console.warn(
      `⚠️  around-town.json is ${Number.isFinite(aroundAgeHours) ? `${aroundAgeHours.toFixed(1)}h old` : "missing generatedAt"} — ` +
      `skipping city-hall highlights so stale headlines aren't reprinted.\n` +
      `    Fix: run generate-around-town.mjs BEFORE generate-city-briefings.mjs.\n`
    );
  }

  console.log(`Generating city briefings for ${label}…\n`);

  const result = {};
  const failedCities = [];

  for (const city of CITIES) {
    const cityEvents = allEvents.filter(
      // Virtual listings belong in the Events calendar, but they are not a
      // physical city highlight. Without this guard, an online author talk or
      // campus webinar can displace a real local event from the weekly brief.
      (e) => e.city === city.id && !e.ongoing && e.virtual !== true && e.date <= end && isBriefingEventUpcoming(e, now)
    ).sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));

    // Filter out non-public events (practices, rehearsals, etc.)
    const BRIEFING_SKIP = /\b(practice|rehearsal|staff meeting|board meeting)\b/i;
    const publicEvents = cityEvents.filter((e) => !BRIEFING_SKIP.test(e.title) && isBriefingEventAvailable(e, now.getTime()));

    // Prefer non-sports events, and give a recurring listing one briefing slot.
    const seenListings = new Set();
    const interestingEvents = [
      ...publicEvents.filter((e) => e.category !== "sports"),
      ...publicEvents.filter((e) => e.category === "sports"),
    ].filter((event) => {
      const key = JSON.stringify([event.title, event.venue, event.url]);
      if (seenListings.has(key)) return false;
      seenListings.add(key);
      return true;
    }).slice(0, 5);

    const cityAroundItems = aroundItems.filter((a) => a.cityId === city.id);
    const nextCityMeeting = meetingsData.meetings?.[city.id] ?? null;
    const cityMeeting = meetingWithinBriefingWindow(nextCityMeeting, start, end)
      ? nextCityMeeting
      : null;

    try {
      const summary = await generateBriefing(city, interestingEvents, cityAroundItems, cityMeeting, { start, end, label }, draft);
      if (!summary) {
        console.log(`  ${city.name}: no eligible data — skipping`);
        continue;
      }

      // Build highlight list (up to 3 items for display)
      const highlights = [];
      for (const e of interestingEvents.slice(0, 2)) {
        highlights.push({
          type: "event",
          title: e.title,
          when: briefingEventWhen(e),
          venue: e.venue || null,
          category: e.category,
          url: e.url || null,
        });
      }
      // A meeting flagged closed-session has no public business to preview, no
      // matter what its item titles look like.
      const leadAgendaItem = cityMeeting?.closedSession
        ? null
        : firstSubstantiveAgendaItem(cityMeeting?.agendaItems);
      if (leadAgendaItem) {
        highlights.push(briefingMeetingHighlight(cityMeeting, leadAgendaItem));
      } else if (cityAroundItems.length) {
        highlights.push({
          type: "cityhall",
          title: cityAroundItems[0].headline,
          when: formatEventDate(cityAroundItems[0].date),
          venue: null,
          category: "government",
          url: cityAroundItems[0].sourceUrl || null,
        });
      }

      result[city.id] = {
        cityId: city.id,
        cityName: city.name,
        summary,
        highlights: highlights.slice(0, 3),
        weekLabel: label,
        generatedAt: new Date().toISOString(),
      };

      console.log(`  ✓ ${city.name}: ${summary}`);
    } catch (err) {
      failedCities.push(city.name);
      console.error(`  ✗ ${city.name}: ${err.message}`);
    }

    // Small delay between Claude calls to be polite
    await new Promise((r) => setTimeout(r, 300));
  }

  // The artifact shares one date window. Keep the last complete edition if a
  // city with usable sources could not be generated in this window.
  if (failedCities.length) {
    throw new Error(`City briefing generation failed for ${failedCities.join(", ")}. Preserving existing city-briefings.json.`);
  }
  if (!Object.keys(result).length) {
    throw new Error("No city briefings have eligible source data. Preserving existing city-briefings.json.");
  }

  const output = {
    generatedAt: new Date().toISOString(),
    weekLabel: label,
    weekStart: start,
    weekEnd: end,
    cities: result,
  };

  writeJsonAtomic(join(dataDir, "city-briefings.json"), output);
  console.log(`\n✅ ${Object.keys(result).length} city briefings written to city-briefings.json`);
  return output;
}

async function main() {
  loadEnvLocal();
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY not set");
  await generateCityBriefings();
}

if (process.argv[1] && resolve(process.argv[1]) === SCRIPT_PATH) {
  main().catch((err) => { console.error(err.message); process.exitCode = 1; });
}
