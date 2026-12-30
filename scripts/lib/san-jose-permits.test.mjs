import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  parseSanJosePermitCsv, fetchSanJosePermitRecords,
  SAN_JOSE_NAMED_PERMITS_MAP_URL, SAN_JOSE_PERMITS_CSV_URL, SAN_JOSE_PERMITS_MAP_URL,
} from "./san-jose-permits.mjs";
import { cleanDescription, generatePermitPulse } from "../generate-permits.mjs";
import { generateRestaurantRadar } from "../generate-restaurant-radar.mjs";

const headers = ["gx_location", "FOLDERNUMBER", "FOLDERDESC", "FOLDERNAME", "WORKDESCRIPTION", "SUBTYPEDESCRIPTION", "ISSUEDATE", "DWELLINGUNITS", "PERMITVALUATION", "APPLICANT"];
const rows = [
  ["100 EXAMPLE ST, SAN JOSE CA", "example-cafe", "Commercial/Industrial", "Example Cafe Ti", "Tenant Improvement", "Restaurant", "10/20/2026 12:00:00 AM", "0", "250000", "Example Applicant"],
  ["200 EXAMPLE ST, SAN JOSE CA", "example-home", "Single Family", "Example Residence", "New Construction", "Single-Family", "10/20/2026 12:00:00 AM", "1", "500000", "Cafe Contractor"],
  ["300 EXAMPLE ST, SAN JOSE CA", "example-office", "Commercial/Industrial", "Example Office", "Tenant Improvement", "Office", "10/20/2026 12:00:00 AM", "0", "250000", "Restaurant Owner"],
];
const csv = (records) => [headers, ...records].map((row) => row.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\r\n") + "\r\n";
const now = new Date("2026-10-23T22:00:00Z");
const noSleep = async () => {};
const migration = () => new Response(null, {
  status: 301,
  headers: { location: "/api/public/catalog/resources/01a2587e-73a3-7115-a05e-75d0f16f4692/download?format=csv" },
});

test("the published download preserves CSV commas, quotes, multiline copy and a BOM", () => {
  const row = [...rows[0]];
  row[3] = 'Example Cafe "Courtyard",\r\nInterior TI';
  const parsed = parseSanJosePermitCsv("\uFEFF" + csv([row]));
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].gx_location, row[0]);
  assert.equal(parsed[0].FOLDERNAME, row[3]);
  assert.equal(parsed[0].PERMITVALUATION, "250000");
});

test("HTML, empty downloads, missing columns and malformed CSV fail closed", () => {
  for (const body of ["", "<html>Access denied</html>", csv([]), csv([rows[0]]).replace('"DWELLINGUNITS"', '"WRONG"'),
    csv([rows[0]]).slice(0, -4), csv([rows[0].slice(0, -1)]), csv([rows[0]]).replace('"example-cafe"', '"example"oops')]) {
    assert.throws(() => parseSanJosePermitCsv(body), /San José permit CSV/);
  }
});

test("download uses the published source and its crawl delay without an API fallback", async () => {
  const requests = [], waits = [];
  const records = await fetchSanJosePermitRecords({
    sleep: async (ms) => waits.push(ms),
    fetchImpl: async (url) => { requests.push(url); return new Response(csv(rows)); },
  });
  assert.deepEqual(requests, [SAN_JOSE_PERMITS_CSV_URL]);
  assert.deepEqual(waits, [10000]);
  assert.equal(records.length, 3);
  const failed = [];
  await assert.rejects(fetchSanJosePermitRecords({ sleep: noSleep, fetchImpl: async (url) => {
    failed.push(url); return new Response("Forbidden", { status: 403 });
  } }), /HTTP 403/);
  assert.deepEqual(failed, [SAN_JOSE_PERMITS_CSV_URL]);
});

test("both real generators use the download and retire Permit View publication", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-permit-source-test-"));
  try {
    const pulsePath = join(dir, "pulse.json"), radarPath = join(dir, "radar.json");
    writeFileSync(pulsePath, JSON.stringify({ cities: { "palo-alto": { permits: [{ id: "retired" }] }, campbell: { preserved: true } } }));
    writeFileSync(radarPath, JSON.stringify({ items: [{ city: "palo-alto", id: "retired" }] }));
    const requests = [];
    const fetchImpl = async (url) => {
      requests.push(url);
      assert.equal(url, SAN_JOSE_PERMITS_CSV_URL, "neither API nor retired Permit View may be requested");
      return new Response(csv(rows));
    };
    await generatePermitPulse({ fetchImpl, sleep: noSleep, outputPath: pulsePath, now });
    const pulse = JSON.parse(readFileSync(pulsePath));
    assert.equal(pulse.cities["palo-alto"], undefined);
    assert.deepEqual(pulse.cities.campbell, { preserved: true });
    assert.deepEqual(pulse.cities["san-jose"].stats, { total: 3, notable: 3, newUnits: 1, aduPermits: 0, totalValuation: 1000000 });
    await generateRestaurantRadar({ fetchImpl, sleep: noSleep, outputPath: radarPath, placesApiKey: "", now });
    const radar = JSON.parse(readFileSync(radarPath));
    assert.deepEqual(radar.cities, ["San Jose"]);
    assert.deepEqual(radar.items.map((item) => item.id), ["example-cafe"]);
    assert.equal(radar.items[0].city, "san-jose");
    assert.deepEqual(requests, [SAN_JOSE_PERMITS_CSV_URL, SAN_JOSE_PERMITS_CSV_URL]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("restaurant opening signals exclude standalone signs and canopies filed as tenant improvements", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-restaurant-scope-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const outputPath = join(dir, "radar.json");
  const permit = (id, folder, work = "Tenant Improvement") => [
    "100 EXAMPLE ST, SAN JOSE CA", id, "Commercial/Industrial", folder, work,
    "Restaurant", "12/8/2026 12:00:00 AM", "0", "24000", "",
  ];
  // The first five folder names are from San José's December 17 download.
  // The shared address, date and valuation are test inputs.
  const records = [
    permit("2026-150164-CI", "CHICK-FIL-A (BE 100%) METAL CANOPIES  "),
    permit("2026-150344-CI", "KOKO (E 100%) LED CHANNEL LETTER SIGN"),
    permit("2026-147670-CI", "MIKE'S RED TACOS (E 100%) ILLUMINATED SIGNS"),
    permit("2026-147981-CI", "(BEMP100%) SRP NEXUS BAR & GRILL LLC"),
    permit("2026-145304-CI", "SRP (BEP100%) MARIANNE'S ICE CREAM"),
    permit("sign", "Example Bar & Grill (E 100%) INTERIOR SIGN"),
    permit("mixed", "Example Cafe (BEPM 100%) INTERIOR TI AND SIGNS"),
    permit("patio", "Example Cafe (BE 100%) PATIO AND METAL CANOPIES"),
    permit("build", "Example Cafe (BE 100%) METAL CANOPIES", "New Construction"),
    permit("demo", "Example Cafe (BE 100%) METAL CANOPIES", "Demolition"),
  ];
  await generateRestaurantRadar({
    now: new Date("2026-12-18T04:16:44.756Z"), sleep: noSleep, outputPath, placesApiKey: "",
    fetchImpl: async () => new Response(csv(records)),
  });
  const { items } = JSON.parse(readFileSync(outputPath));
  const byId = new Map(items.map(item => [item.id, item]));
  assert.deepEqual([...byId.keys()].sort(), ["2026-145304-CI", "2026-147981-CI", "build", "demo", "mixed", "patio"]);
  assert.equal(byId.get("mixed").signal, "opening");
  assert.equal(byId.get("mixed").label, "Renovation");
  assert.equal(byId.get("build").signal, "opening");
  assert.equal(byId.get("demo").signal, "closing");
  assert.equal(byId.get("2026-147981-CI").name, "Nexus Bar & Grill LLC");
  assert.match(byId.get("2026-147981-CI").description, /Nexus Bar & Grill LLC$/);
  assert.match(byId.get("2026-145304-CI").description, /Marianne's Ice Cream$/);
});

test("an address search cannot name the tenant of a generic restaurant buildout", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-restaurant-permit-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const outputPath = join(dir, "radar.json");
  const record = ["4126 MONTEREY RD, SAN JOSE CA", "2026-149399-CI", "Commercial/Industrial",
    "(BEPM 100%) RESTAURANT TI", "Tenant Improvement", "Restaurant", "11/30/2026 12:00:00 AM",
    "0", "200000", ""];
  const requests = [];
  await generateRestaurantRadar({
    now: new Date("2026-12-12T04:18:06Z"), sleep: noSleep, outputPath, placesApiKey: "test",
    fetchImpl: async (url) => {
      requests.push(url);
      return url === SAN_JOSE_PERMITS_CSV_URL
        ? new Response(csv([record]))
        : Response.json({ candidates: [{ name: "Other tenant" }] });
    },
  });
  assert.deepEqual(requests, [SAN_JOSE_PERMITS_CSV_URL]);
  const [permit] = JSON.parse(readFileSync(outputPath)).items;
  assert.equal(permit.id, "2026-149399-CI");
  assert.equal(permit.name, null);
  assert.equal(permit.valuation, 200000);
});

test("labels garage conversions by the city's ADU subtype without changing housing counts", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-permit-adu-test-"));
  const garage = ["400 EXAMPLE ST, SAN JOSE CA", "example-adu", "Single Family",
    "Garage Conversion to ADU", "New Construction", "ADU   Accessory Dwelling Unit",
    "10/20/2026 12:00:00 AM", "1", "125000", "Example Applicant"];
  try {
    const outputPath = join(dir, "pulse.json");
    await generatePermitPulse({
      outputPath, now, sleep: noSleep,
      fetchImpl: async () => new Response(csv([garage, rows[1]])),
    });
    const city = JSON.parse(readFileSync(outputPath)).cities["san-jose"];
    assert.equal(city.stats.newUnits, 2);
    assert.deepEqual(city.permits.map(({ category, categoryLabel }) => [category, categoryLabel]), [
      ["residential-new", "New Home"],
      ["residential-new", "Accessory Dwelling Unit"],
    ]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("the ADU tally includes permits below the ten featured records and uses the city subtype", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-adu-total-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const outputPath = join(dir, "pulse.json");
  const adus = Array.from({ length: 10 }, (_, i) => [
    `${i + 1} EXAMPLE ST, SAN JOSE CA`, `adu-${i}`, "Single Family",
    i === 0 ? "Garage Conversion to JADU" : "Detached ADU", "New Construction",
    "ADU   Accessory Dwelling Unit", "10/20/2026 12:00:00 AM", "1", 100000 - i, "",
  ]);
  const roof = [...adus[0]];
  roof[1] = "adu-reroof";
  roof[3] = "(B) Reroof";
  roof[4] = "ReRoof";
  roof[6] = "10/21/2026 12:00:00 AM";
  roof[7] = "0";
  const home = [...rows[1]];
  home[3] = "Residence with separate ADU permit";
  const old = [...adus[0]];
  old[1] = "expired";
  old[6] = "10/01/2026 12:00:00 AM";
  const future = [...adus[0]];
  future[1] = "future-issue-date";
  future[6] = "10/24/2026 12:00:00 AM";
  await generatePermitPulse({
    outputPath, now, sleep: noSleep, fetchImpl: async () => new Response(csv([home, ...adus, roof, old, future])),
  });
  const { stats, permits, dateRange } = JSON.parse(readFileSync(outputPath)).cities["san-jose"];
  assert.equal(stats.total, 12);
  assert.equal(dateRange, "Oct 16 – Oct 21", "the latest counted permit can fall outside the featured list");
  assert.equal(permits.length, 10);
  assert.equal(permits.filter(p => p.subtype.startsWith("ADU")).length, 9);
  assert.equal(stats.aduPermits, 11, "the roof counts as an ADU permit without adding a unit");
  assert.equal(stats.newUnits, 11);
});

test("a trade code alone preserves the reported roof work in the description", () => {
  assert.equal(cleanDescription("(B) ", "ReRoof", "Commercial/Industrial"), "Commercial/Industrial Reroof");
  assert.equal(cleanDescription("", "ReRoof"), "Reroof");
  assert.equal(cleanDescription("(B) ", "Tenant Improvement", "Office"), "Office");
});

test("single-family permits use the city subtype spelling even when the folder name has a typo", () => {
  // 2026-146993-RS, issued December 16, 2026.
  assert.equal(cleanDescription("(BEPM 100%) NEW SINGE-FAMILY RESIDENCE (LOT 43)"), "New Single-Family Residence (Lot 43)");
  assert.equal(cleanDescription("NEW SIGNLE-FAMILY HOME"), "New Single-Family Home");
});

test("residential plan codes keep their letters when permit descriptions are title-cased", () => {
  assert.equal(
    cleanDescription("(BEPM 100%) NEW SINGLE-FAMILY RESIDENCE COMM HILL 3.2 (LOT 40) PLAN 4A-R"),
    "New Single-Family Residence Comm Hill 3.2 (Lot 40) Plan 4A-R",
  );
  assert.equal(cleanDescription("NEW SINGLE-FAMILY RESIDENCE (PLAN 3A)"), "New Single-Family Residence (Plan 3A)");
  assert.equal(cleanDescription("PLAN 2A - 'LOT 16' NEW CONSTRUCTION"), "Plan 2A - 'Lot 16' New Construction");
  assert.equal(cleanDescription("PLAN 2ND FLOOR ADDITION"), "Plan 2nd Floor Addition");
});

test("retail and office permit names survive removal of trade codes and title casing", () => {
  assert.equal(cleanDescription("PNC BANK (BEPM 100%) TENANT IMPROVEMENT"), "PNC Bank Tenant Improvement");
  assert.equal(cleanDescription("(BEMP100%) POPMART TI #1583"), "POP MART TI #1583");
  assert.equal(cleanDescription("POPMARTIN TI"), "Popmartin TI");
});

test("ADU permit descriptions preserve the city's vendor name and abbreviations", () => {
  assert.equal(
    cleanDescription("EPR PREAPPROVED ADU SITE SPECIFIC (BEPM 100%) LIVELARGE HOME 795 SQ FT ADU HCD MANUFACTURED"),
    "EPR Preapproved ADU Site Specific LiveLarge Home 795 Sq Ft ADU HCD Manufactured",
  );
  assert.equal(cleanDescription("HUD (BEPM100%) DETACHED ADU"), "HUD Detached ADU");
});

test("both generators preserve their prior output after an unrecognized redirect or download failure", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-permit-source-failure-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const before = '{"existing":"last verified output"}\n';
  const cases = [
    ["unrecognized API redirect", () => new Response(null, {
      status: 301,
      headers: { location: "/api/other-export" },
    }), /HTTP 301/],
    ["datastore redirect", () => new Response(null, {
      status: 307,
      headers: { location: "https://data.sanjoseca.gov/datastore/download/buildingpermits30.csv" },
    }), /HTTP 307/],
    ["unverified download redirect", () => new Response(null, {
      status: 302,
      headers: { location: "https://example.com/buildingpermits30.csv" },
    }), /HTTP 302/],
    ["download unavailable", () => new Response("Service unavailable", { status: 503 }), /HTTP 503/],
    ["partial CSV", () => new Response(csv([rows[0]]), { status: 206 }), /HTTP 206/],
    ["HTML instead of CSV", () => new Response("<html>Access denied</html>"), /missing required columns/],
    ["network failure", () => { throw new Error("Connection lost"); }, /Connection lost/],
  ];
  for (const generate of [generatePermitPulse, generateRestaurantRadar]) {
    const outputPath = join(dir, `${generate.name}.json`);
    for (const [label, response, error] of cases) {
      await t.test(`${generate.name} leaves the file intact after ${label}`, async () => {
        writeFileSync(outputPath, before);
        const requests = [];
        await assert.rejects(generate({
          outputPath, now, placesApiKey: "", sleep: noSleep,
          fetchImpl: async (url, options) => {
            requests.push([url, options.redirect]);
            return response();
          },
        }), error);
        assert.deepEqual(requests, [[SAN_JOSE_PERMITS_CSV_URL, "manual"]]);
        assert.equal(readFileSync(outputPath, "utf8"), before);
      });
    }
  }
});

test("Permit Pulse uses verified work types from the city map during the catalog migration", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-permit-map-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const pulsePath = join(dir, "pulse.json");
  const record = {
    FOLDERNUM: "2026-140100-RS",
    ADDRESS: "400 EXAMPLE ST 2, SAN JOSE CA",
    ISSUEDATE: Date.parse("2026-10-21"),
    DWELLINGUNIT: 1,
    PERMITVALUE: 125_000,
    WORKDESC: "New Construction",
    SUBDESC: "ADU Accessory Dwelling Unit",
  };

  const requests = [];
  const fetchImpl = (url, options) => {
    requests.push([url, options.redirect]);
    if (url === SAN_JOSE_PERMITS_CSV_URL) return migration();
    const query = new URL(url);
    assert.equal(query.origin + query.pathname, SAN_JOSE_PERMITS_MAP_URL + "/query");
    assert.equal(query.searchParams.get("where"), "ISSUEDATE >= DATE '2026-10-16' AND ISSUEDATE < DATE '2026-10-24'");
    return Response.json({ features: [{ attributes: record }] });
  };

  await generatePermitPulse({ fetchImpl, sleep: noSleep, outputPath: pulsePath, now });
  const published = readFileSync(pulsePath, "utf8");
  const { source, sourceUrl, dateRange, stats, permits } = JSON.parse(published).cities["san-jose"];
  assert.equal(source, "geo.sanjoseca.gov");
  assert.equal(sourceUrl, SAN_JOSE_PERMITS_MAP_URL);
  assert.equal(dateRange, "Oct 16 – Oct 21");
  assert.deepEqual(stats, { total: 1, notable: 1, newUnits: 1, aduPermits: 1, totalValuation: 125_000 });
  assert.equal(permits[0].description, "New Construction");
  assert.equal(permits[0].categoryLabel, "Accessory Dwelling Unit");
  assert.equal(permits[0].address, "400 Example St #2");
  assert.deepEqual(requests.map(([, redirect]) => redirect), ["manual", "error"]);

  for (const body of [
    { features: [{ attributes: record }], exceededTransferLimit: true },
    { features: [] },
    { features: [{ attributes: record }, { attributes: record }] },
    { features: [{ attributes: { ...record, ISSUEDATE: Date.parse("2026-10-24") } }] },
  ]) {
    await assert.rejects(generatePermitPulse({
      now, sleep: noSleep, outputPath: pulsePath,
      fetchImpl: url => url === SAN_JOSE_PERMITS_CSV_URL ? migration() : Response.json(body),
    }), /San José permit map returned/);
    assert.equal(readFileSync(pulsePath, "utf8"), published);
  }
});

function namedPermit(id, changes = {}) {
  return { attributes: {
    OBJECTID: id,
    FOLDERNUM: "permit-" + id,
    ADDRESS: "100 EXAMPLE ST, SAN JOSE CA",
    ISSUEDATE: Date.parse("2026-10-21"),
    DWELLINGUNIT: 0,
    PERMITVALUE: 125_000,
    WORKDESC: "Tenant Improvement",
    SUBDESC: "Office",
    FOLDERNAME: "Office Buildout",
    FOLDERDESC: "Commercial/Industrial",
    ...changes,
  } };
}

test("Restaurant Radar reads the full named permit layer and uses the city's business names", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-named-permits-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const outputPath = join(dir, "radar.json");
  const features = Array.from({ length: 1_002 }, (_, index) => namedPermit(index + 1));
  features[0] = namedPermit(1, { FOLDERNAME: "Example Cafe TI", SUBDESC: "Restaurant" });
  features[1] = namedPermit(2, { FOLDERNAME: "Example Cafe LED CHANNEL LETTER SIGN", SUBDESC: "Restaurant" });
  features[2] = namedPermit(3, { FOLDERNAME: "SAFEWAY (BM100%) EQUIPMENT INSTALL", SUBDESC: "Restaurant" });
  features[1_000] = namedPermit(1_001, { FOLDERNAME: "Another Bakery TI", SUBDESC: "Restaurant" });
  features[1_001] = namedPermit(1_002, { FOLDERNAME: "Restaurant", WORKDESC: "Demolition", SUBDESC: "Restaurant" });
  const offsets = [];

  await generateRestaurantRadar({
    now, sleep: noSleep, outputPath, placesApiKey: "unused-test-key",
    fetchImpl: async (url, options) => {
      if (url === SAN_JOSE_PERMITS_CSV_URL) {
        assert.equal(options.redirect, "manual");
        return migration();
      }
      const query = new URL(url);
      assert.equal(query.origin + query.pathname, SAN_JOSE_NAMED_PERMITS_MAP_URL + "/query");
      assert.equal(options.redirect, "error");
      if (query.searchParams.has("returnIdsOnly")) {
        return Response.json({
          objectIdFieldName: "OBJECTID",
          objectIds: features.map(({ attributes }) => attributes.OBJECTID).reverse(),
        });
      }
      assert.equal(query.searchParams.get("orderByFields"), "OBJECTID ASC");
      assert.equal(query.searchParams.get("returnGeometry"), "false");
      assert.match(query.searchParams.get("outFields"), /FOLDERNAME,FOLDERDESC$/);
      const offset = Number(query.searchParams.get("resultOffset"));
      const count = Number(query.searchParams.get("resultRecordCount"));
      offsets.push(offset);
      return Response.json({
        features: features.slice(offset, offset + count),
        exceededTransferLimit: offset + count < features.length,
      });
    },
  });

  const { sourceUrl, items } = JSON.parse(readFileSync(outputPath));
  assert.equal(sourceUrl, SAN_JOSE_NAMED_PERMITS_MAP_URL);
  assert.deepEqual(offsets, [0, 1_000]);
  assert.deepEqual(Object.fromEntries(items.map(({ id, name }) => [id, name])), {
    "permit-1": "Example Cafe",
    "permit-1001": "Another Bakery",
    "permit-1002": null,
  });
});

test("an incomplete or invalid named permit layer preserves the last restaurant report", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-named-permits-failure-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const outputPath = join(dir, "radar.json");
  const original = '{"existing":"last verified output"}\n';
  writeFileSync(outputPath, original);
  const cases = [
    ["missing row", { features: [] }, /incomplete permit page/],
    ["changed row ID", { features: [namedPermit(2)] }, /changed or unnamed permit/],
    ["missing folder name", { features: [namedPermit(1, { FOLDERNAME: undefined })] }, /changed or unnamed permit/],
    ["empty folder description", { features: [namedPermit(1, { FOLDERDESC: " " })] }, /changed or unnamed permit/],
    ["stale layer", { features: [namedPermit(1, { ISSUEDATE: Date.parse("2026-10-01") })] }, /past week/],
  ];
  for (const [label, response, error] of cases) {
    await t.test(label, async () => {
      await assert.rejects(generateRestaurantRadar({
        now, sleep: noSleep, outputPath, placesApiKey: "",
        fetchImpl: async url => {
          if (url === SAN_JOSE_PERMITS_CSV_URL) return migration();
          return new URL(url).searchParams.has("returnIdsOnly")
            ? Response.json({ objectIdFieldName: "OBJECTID", objectIds: [1] })
            : Response.json(response);
        },
      }), error);
      assert.equal(readFileSync(outputPath, "utf8"), original);
    });
  }
});
