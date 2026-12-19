import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { CAMPS, LATEST_SEASON } from "./campFinder";
import { TOPIC_LABELS } from "./campFormat";
import { campsForCity } from "./cityCamps";
import {
  getCityPageData,
  meetingFor,
  selectOpenNowCandidates,
  type RawOpenNowCandidate,
} from "./cityPageData";
import { nextCouncilMeeting } from "./nextCouncilMeeting.mjs";

const DE_SAISSET_ID = "ChIJUVuaM6zLj4ARoQSjNyb1ebQ"; // flagged temporarily unavailable

function place(id: string, extra: Partial<RawOpenNowCandidate> = {}): RawOpenNowCandidate {
  return {
    id,
    name: `Place ${id}`,
    address: "123 Main St, Santa Clara, CA 95050, USA",
    displayType: "Cafe",
    category: "food",
    rating: 4.7,
    ratingCount: 250,
    priceLevel: 2,
    hours: { mon: "08:00-17:00" },
    mapsUrl: `https://maps.google.com/?cid=${id}`,
    url: null,
    photoRef: `places/${id}/photos/abc`,
    ...extra,
  };
}



test("open-now candidates: only this city, minus unavailable places, trimmed to rendered fields", () => {
  const byCity = {
    "santa-clara": [place("a"), place(DE_SAISSET_ID, { name: "de Saisset Museum" }), place("b", { photoRef: undefined })],
    campbell: [place("c")],
  };
  const out = selectOpenNowCandidates(byCity, "santa-clara");
  assert.deepEqual(out.map((p) => p.id), ["a", "b"]);
  assert.equal("priceLevel" in out[0], false);
  assert.deepEqual(out[0], {
    id: "a",
    name: "Place a",
    displayType: "Cafe",
    category: "food",
    rating: 4.7,
    ratingCount: 250,
    hours: { mon: "08:00-17:00" },
    mapsUrl: "https://maps.google.com/?cid=a",
    url: null,
    photoRef: "places/a/photos/abc",
  });
  // Serializable as-is: no undefined values for JSON.stringify to drop.
  assert.equal(out[1].photoRef, null);
  assert.deepEqual(selectOpenNowCandidates(byCity, "saratoga"), []);
});

test("open-now candidates reject unverified cities and venues that require an appointment or ticket", () => {
  const addresses = [
    place("wrong-city", { address: "123 Main St, East Palo Alto, CA 94303, USA" }),
    place("no-address", { address: "123 Main St" }),
    place("private", { displayType: "Auditorium" }),
    place("appointment", { displayType: "Skin care clinic" }),
    place("membership", { name: "Example YMCA" }),
    place("wrong-city-tag", { address: "123 Main St, Campbell, CA 95008, USA" }),
    place("public"),
  ];
  assert.deepEqual(selectOpenNowCandidates({ "santa-clara": addresses }, "santa-clara").map((p) => p.id), ["public"]);
});

test("camps pointer counts summer programs and promotes interests with current dates", () => {
  const summer = CAMPS.programs.filter((p) =>
    p.term === "summer" && (p.citySlug === "sunnyvale" || p.cities?.includes("sunnyvale")));
  const posted = summer.filter((p) => p.season === LATEST_SEASON && p.sessions.length > 0);
  const validTopics = new Set(posted.flatMap((p) => p.topics.map((topic) => TOPIC_LABELS[topic])));
  const pointer = campsForCity("sunnyvale");
  assert.ok(pointer);
  assert.ok(summer.length > 0);
  assert.equal(pointer.count, summer.length);
  assert.equal(pointer.posted, posted.length);
  assert.equal(pointer.season, LATEST_SEASON);
  assert.equal(pointer.href, "/camps/city/sunnyvale");
  assert.equal(pointer.summer, true);
  assert.equal(pointer.topics.length, Math.min(3, validTopics.size));
  assert.ok(pointer.topics.every((topic) => validTopics.has(topic)));
  assert.deepEqual(getCityPageData("sunnyvale", "Sunnyvale").camps, pointer);
  assert.equal(campsForCity("no-such-city"), null);
});

test("city page data serializes to island props without losing anything", () => {
  const data = getCityPageData("san-jose", "San José");
  assert.deepEqual(JSON.parse(JSON.stringify(data)), data);
});

// CityPage is a client:load island: whatever it imports ships to every city
// page. Importing the all-city JSON there once put ~340 KB of other cities'
// data on each page, so its data has to come in through cityPageData.ts.
test("CityPage imports no all-city data (only types from cityPageData)", () => {
  const src = readFileSync(new URL("../../components/south-bay/city/CityPage.tsx", import.meta.url), "utf8");
  const specs = [...src.matchAll(/^import\s+(type\s+)?[\s\S]*?\sfrom\s+"([^"]+)";?$/gm)]
    .map((m) => ({ typeOnly: !!m[1], spec: m[2] }));
  assert.ok(specs.length > 0);
  for (const { typeOnly, spec } of specs) {
    assert.doesNotMatch(spec, /\.json$|\/data\/|cityCamps|placeAvailability/, `CityPage imports ${spec}`);
    if (/cityPageData$/.test(spec)) assert.ok(typeOnly, "CityPage may only `import type` from cityPageData");
  }
});

test("the city card shows a retreat’s public start when it becomes the next meeting", () => {
  const slice = meetingFor("sunnyvale", {
    sunnyvale: {
      date: "2027-01-12", displayDate: "Tue, Jan 12", bodyName: "City Council Meeting", startTime: "17:30",
      following: { date: "2027-01-14", displayDate: "Thu, Jan 14", bodyName: "City Council Retreat", startTime: "08:30" },
    },
  });
  assert.equal(slice?.displayDate, "Tue, Jan 12");
  assert.equal(slice?.displayTime, undefined);
  const retreat = nextCouncilMeeting(slice, "2027-01-13");
  assert.equal(retreat?.bodyName, "City Council Retreat");
  assert.equal(retreat?.displayDate, "Thu, Jan 14");
  assert.equal(retreat?.displayTime, "8:30 AM PT");
});

test("a city's meeting slice keeps the following meeting for the reader's day to choose", () => {
  const confirmation = { status: "confirmed", provider: "escribe", observedDate: "2026-12-15", sourceUrl: "https://pub-campbell.escribemeetings.com/" };
  const meetings = {
    campbell: {
      date: "2026-12-15", displayDate: "Tue, Dec 15", bodyName: "City Council", location: "Council Chamber",
      url: "https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=1", agendaItems: [], confirmation,
      following: {
        date: "2027-01-05", displayDate: "Tue, Jan 5", bodyName: "City Council", location: "Council Chamber",
        url: "https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=2", confirmation: { ...confirmation, observedDate: "2027-01-05" },
      },
    },
  };
  const slice = meetingFor("campbell", meetings);
  assert.deepEqual(slice, {
    date: "2026-12-15", displayDate: "Tue, Dec 15", bodyName: "City Council",
    url: "https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=1", agendaItems: [],
    following: {
      date: "2027-01-05", displayDate: "Tue, Jan 5", bodyName: "City Council",
      url: "https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=2", agendaItems: [],
    },
  });
  assert.equal(nextCouncilMeeting(slice, "2026-12-15")?.date, "2026-12-15");
  assert.equal(nextCouncilMeeting(slice, "2026-12-16")?.date, "2027-01-05");
  assert.equal(meetingFor("saratoga", meetings), null);
});
