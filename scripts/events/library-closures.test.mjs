import assert from "node:assert/strict";
import test from "node:test";
import { filterClosedLibraryEvents, shouldDropLibraryEventOnClosure } from "../../src/lib/south-bay/libraryClosures.mjs";

const lego = {
  source: "Palo Alto City Library", city: "palo-alto", venue: "Downtown Library",
  title: "LEGO Tuesdays!", date: "2026-12-29", time: "4:00 PM", endTime: "5:00 PM",
  url: "https://paloalto.bibliocommons.com/events/68afa7b0022de53d00d27187",
};
const taiChi = {
  source: "Palo Alto City Library", city: "palo-alto", venue: "Rinconada Library",
  title: "Tai Chi with Nelson Ng", date: "2027-03-28", time: "10:00 AM", endTime: "12:00 PM",
  url: "https://paloalto.bibliocommons.com/events/6afe4de68b254c003ada60a2",
};

test("Palo Alto closure dates remove only the affected meetings of recurring programs", () => {
  const neighbors = [
    { ...lego, date: "2026-12-22" },
    { ...taiChi, date: "2027-03-21" },
    { ...taiChi, date: "2027-04-04" },
  ];
  const result = filterClosedLibraryEvents([lego, ...neighbors, taiChi]);
  assert.deepEqual(result, { kept: neighbors, dropped: [lego, taiChi] });
});

test("the extended winter break is specific to three Palo Alto branches", () => {
  for (const venue of ["Downtown Library", "College Terrace Library", "Children's Library", "Children’s Library"]) {
    for (const date of ["2026-12-24", "2026-12-29", "2027-01-01", "2027-03-28"]) {
      assert.equal(shouldDropLibraryEventOnClosure({ ...lego, venue, date }), true, venue + " " + date);
    }
    for (const date of ["2026-12-23", "2027-01-02"]) {
      assert.equal(shouldDropLibraryEventOnClosure({ ...lego, venue, date }), false);
    }
  }
  for (const row of [
    { ...lego, source: "Another Library", city: "another-city" },
    { ...lego, venue: "Rinconada Library" },
    { ...lego, venue: "Mitchell Park Library" },
    { ...lego, venue: "Mitchell Park Community Center (Adobe Room)" },
    { ...taiChi, venue: "Mitchell Park (Mitchell Park Bowl)" },
    { ...taiChi, virtual: true },
  ]) assert.equal(shouldDropLibraryEventOnClosure(row), false);
});

test("Mitchell Park and Rinconada close at 5 PM on both eves", () => {
  for (const venue of ["Mitchell Park Library", "Rinconada Library"]) {
    for (const date of ["2026-12-24", "2026-12-31"]) {
      const row = { ...lego, venue, date };
      assert.equal(shouldDropLibraryEventOnClosure(row), false);
      assert.equal(shouldDropLibraryEventOnClosure({ ...row, time: "5:00 PM", endTime: null }), true);
      assert.equal(shouldDropLibraryEventOnClosure({ ...row, endTime: "5:30 PM" }), true);
    }
    for (const date of ["2026-12-25", "2027-01-01", "2027-03-28"]) {
      assert.equal(shouldDropLibraryEventOnClosure({ ...lego, venue, date }), true);
    }
  }
});
