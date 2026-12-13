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

const countyPrograms = [
  // The two dates in each series have separate, active calendar records.
  ["2026-12-24", "6abbf8bb7c8c150075766cfc", "Los Altos", "Toddler Storytime", "10:30 AM", "11:00 AM"],
  ["2026-12-31", "6abbf8bb7c8c150075766cfd", "Los Altos", "Toddler Storytime", "10:30 AM", "11:00 AM"],
  ["2026-12-24", "6aa04ff74995480655edf449", "Los Altos", "Preschool Storytime", "3:30 PM", "4:00 PM"],
  ["2026-12-31", "6aa04ff74995480655edf44a", "Los Altos", "Preschool Storytime", "3:30 PM", "4:00 PM"],
  ["2026-12-24", "6a037111c7d3cd580058b599", "Saratoga", "Family Storytime", "11:00 AM", "11:30 AM"],
  ["2026-12-31", "6a037111c7d3cd580058b59a", "Saratoga", "Family Storytime", "11:00 AM", "11:30 AM"],
  ["2026-12-24", "6aff9cab22b92c0041ab1a92", "Cupertino", "Winter Holiday Movie: Home Alone", "2:00 PM", "3:45 PM"],
].map(([date, id, branch, title, time, endTime]) => ({
  source: "Santa Clara County Library", venue: branch + " Library", date, title, time, endTime,
  url: "https://sccl.bibliocommons.com/events/" + id,
}));

test("county libraries keep the seven confirmed programs before both 5 PM holiday closings", () => {
  assert.deepEqual(filterClosedLibraryEvents(countyPrograms), { kept: countyPrograms, dropped: [] });
});

test("county early closings follow branch hours even for holiday programs", () => {
  for (const date of ["2026-12-24", "2026-12-31"]) {
    const event = { ...countyPrograms[0], date, venue: "Campbell Library", time: "4:00 PM", endTime: "5:00 PM" };
    assert.equal(shouldDropLibraryEventOnClosure(event), false);
    const holiday = { ...event, title: date === "2026-12-24" ? "Christmas Stories" : "New Year's Eve" };
    assert.equal(shouldDropLibraryEventOnClosure({ ...holiday, time: "5:00 PM", endTime: null }), true);
    assert.equal(shouldDropLibraryEventOnClosure({ ...holiday, endTime: "5:01 PM" }), true);
    assert.equal(shouldDropLibraryEventOnClosure({ ...event, time: null, endTime: null }), true);
    assert.equal(shouldDropLibraryEventOnClosure({ ...event, source: "San Jose Public Library" }), true);
    assert.equal(shouldDropLibraryEventOnClosure({ ...event, venue: "Santa Clara City Library" }), true);
    assert.equal(shouldDropLibraryEventOnClosure({ ...event, virtual: true, time: "6:00 PM", endTime: null }), false);
  }
  for (const [date, title] of [["2026-12-25", "Christmas Stories"], ["2027-01-01", "New Year's Day"]]) {
    assert.equal(shouldDropLibraryEventOnClosure({ ...countyPrograms[0], date, title }), true);
  }
  const regular = { ...countyPrograms[0], date: "2026-12-17", time: "5:30 PM", endTime: "6:00 PM" };
  assert.equal(shouldDropLibraryEventOnClosure(regular), false);
});
