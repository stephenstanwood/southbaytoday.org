import assert from "node:assert/strict";
import test from "node:test";

import { CIVIC_EVENT_IMAGE_URL, civicMeetingToSchema } from "./civicMeetingSchema";

test("civic meeting schema has an honest image and canonical/source identities", () => {
  const pageUrl = "https://southbaytoday.org/gov/sunnyvale";
  const sourceUrl = "https://sunnyvaleca.legistar.com/Calendar.aspx";
  const schema = civicMeetingToSchema({
    cityId: "sunnyvale",
    cityName: "Sunnyvale",
    cityWebsite: "https://www.sunnyvale.ca.gov/",
    meeting: {
      date: "2026-07-21",
      bodyName: "City Council",
      location: "Council Chambers",
      url: sourceUrl,
    },
  });

  assert.ok(schema);
  assert.equal(schema.image, CIVIC_EVENT_IMAGE_URL);
  assert.equal(schema["@id"], `${pageUrl}#event`);
  assert.equal(schema.url, pageUrl);
  assert.equal(schema.sameAs, sourceUrl);
  assert.equal((schema.location as { name: string }).name, "Council Chambers");
  assert.deepEqual(schema.organizer, {
    "@type": "Organization",
    name: "Sunnyvale City Council",
    url: "https://www.sunnyvale.ca.gov/",
  });
});

test("Los Gatos schedule dates identify the Town Council without inventing a building or time", () => {
  const schema = civicMeetingToSchema({
    cityId: "los-gatos",
    cityName: "Los Gatos",
    cityWebsite: "https://www.losgatosca.gov/",
    meeting: { date: "2027-01-19", bodyName: "Town Council", location: null },
  });
  assert.ok(schema);
  assert.equal(schema.name, "Los Gatos Town Council meeting");
  assert.equal(schema.startDate, "2027-01-19");
  assert.equal((schema.location as { name: string }).name, "Los Gatos");
  assert.equal((schema.organizer as { name: string }).name, "Los Gatos Town Council");
  assert.equal(schema.description, "Official meeting information for the Los Gatos Town Council.");
});

test("civic meeting schema keeps a posted meeting name without repeating meeting", () => {
  const schema = civicMeetingToSchema({
    cityId: "saratoga",
    cityName: "Saratoga",
    meeting: { date: "2026-12-07", bodyName: "City Council Special Meeting" },
  });
  assert.equal(schema?.name, "Saratoga City Council Special Meeting");
});

test("a council retreat keeps the clerk’s title without an extra meeting suffix", () => {
  const schema = civicMeetingToSchema({
    cityId: "sunnyvale",
    cityName: "Sunnyvale",
    meeting: { date: "2027-01-14", bodyName: "City Council Retreat" },
  });
  assert.equal(schema?.name, "Sunnyvale City Council Retreat");
});

test("civic meeting schema is omitted when no exact meeting date is confirmed", () => {
  assert.equal(civicMeetingToSchema({
    cityId: "milpitas",
    cityName: "Milpitas",
    cityWebsite: "https://www.milpitas.gov/",
    meeting: null,
  }), null);
});
