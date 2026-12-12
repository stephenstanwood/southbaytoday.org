import assert from "node:assert/strict";
import test from "node:test";

import {
  applyPlaceEditorialOverride,
  getPlaceEditorialOverride,
  isPlaceTemporarilyUnavailable,
} from "./placeAvailability.mjs";

const DE_SAISSET_ID = "ChIJUVuaM6zLj4ARoQSjNyb1ebQ";
const MIMIS_KITCHEN_ID = "ChIJWzt9SsAxjoARxdjosLm4AjE";
const ROSE_GARDEN_MARKET_ID = "ChIJuZpNGzXLj4ARIrlguZcNUOc";

test("Izzy's Brooklyn Bagels uses the shop's homepage", () => {
  const place = applyPlaceEditorialOverride({
    id: "ChIJ06EYWO-6j4AR5x1zss9iick",
    url: "https://www.izzysbrooklynbagels.com/%20%20%20%20%20https://izzysbb.square.site/#4",
  });
  assert.equal(place.url, "https://www.izzysbrooklynbagels.com/");
});

test("the Campbell trailhead's sunset closure replaces fixed opening hours", () => {
  const place = applyPlaceEditorialOverride({
    id: "ChIJMZC2UwI1joAReJaK1vHSqcc",
    hours: { sun: "08:00-19:30" },
  });
  assert.equal(place.hours, null);
  assert.equal(place.url, "https://parks.santaclaracounty.gov/locations/los-gatos-creek-county-park");
});

test("Baylands and Palo Alto's Magical Bridge use daylight hours even after a fixed-hours import", () => {
  for (const [id, hours] of [
    ["ChIJj2eM_1-2j4AR172LuG72T9Y", { sat: "06:00-20:00" }],
    ["ChIJs6f2tG66j4AR9lsgNj8XiSc", { sun: "00:00-23:59" }],
  ]) {
    const place = applyPlaceEditorialOverride({ id, hours });
    assert.equal(place.hours, null);
    assert.equal(isPlaceTemporarilyUnavailable(place), false);
    assert.deepEqual(applyPlaceEditorialOverride(place), place);
  }
});

test("MiMi's Kitchen keeps its live Blossom Hill ordering URL", () => {
  assert.deepEqual(
    applyPlaceEditorialOverride({
      id: MIMIS_KITCHEN_ID,
      name: "MiMi's Kitchen",
      url: "https://order.online/business/mimis-kitchen-11649027",
    }),
    {
      id: MIMIS_KITCHEN_ID,
      name: "MiMi's Kitchen",
      url: "https://order.online/store/mimi-s-kitchen-blossom-hill-rd-25105409",
    },
  );
});

test("Rose Garden market keeps its first-party canonical name and URL", () => {
  assert.deepEqual(
    applyPlaceEditorialOverride({
      id: ROSE_GARDEN_MARKET_ID,
      name: "Rose Garden Farmer's Market",
      url: null,
    }),
    {
      id: ROSE_GARDEN_MARKET_ID,
      name: "Rose Garden Farmers' Market",
      url: "https://www.wcfma.org/rose-garden/",
    },
  );
});

test("de Saisset stays suppressed until a human verifies reopening", () => {
  assert.equal(isPlaceTemporarilyUnavailable(DE_SAISSET_ID), true);
  assert.equal(isPlaceTemporarilyUnavailable(`place:${DE_SAISSET_ID}`), true);
  assert.equal(isPlaceTemporarilyUnavailable({ venue: "de Saisset Museum" }), true);
  assert.equal(isPlaceTemporarilyUnavailable({
    name: "A museum exhibition",
    url: "https://events.scu.edu/de-saisset/event/1234-example",
  }), true);
  assert.equal(getPlaceEditorialOverride(DE_SAISSET_ID).reviewOn, "2026-09-01");
});

test("editorial override restores the venue's canonical name and URL", () => {
  assert.deepEqual(
    applyPlaceEditorialOverride({ id: DE_SAISSET_ID, name: "De Saisset Museum", url: "http://www.scu.edu/deSaisset/" }),
    { id: DE_SAISSET_ID, name: "de Saisset Museum", url: "https://www.scu.edu/desaisset/" },
  );
});

test("unlisted places pass through unchanged", () => {
  const place = { id: "another-place", name: "Another Place" };
  assert.equal(applyPlaceEditorialOverride(place), place);
  assert.equal(isPlaceTemporarilyUnavailable(place), false);
});

test("the Jackie's Place closure applies only to the North First Street branch", () => {
  assert.equal(isPlaceTemporarilyUnavailable("place:ChIJ924cgmrNj4AR_zzWa-nJdVQ"), true);
  assert.equal(isPlaceTemporarilyUnavailable({ name: "Jackie's Place - North" }), true);
  assert.equal(isPlaceTemporarilyUnavailable({
    name: "Jackie's Place",
    address: "321 South First Street, San Jose",
    url: "https://www.jackiesplacesj.com/",
  }), false);
});
