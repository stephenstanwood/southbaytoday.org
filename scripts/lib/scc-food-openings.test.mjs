import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  classifyFinalInspection,
  discardConflictingFoodPhotos,
  isAddressDerivedBusinessName,
  isVerifiedOpeningRecord,
  localPlaceMatchesFoodItem,
  normalizeSouthBayAddress,
  normalizeComingSoonDiscovery,
  placeMatchesFoodItem,
} from "./scc-food-openings.mjs";
import {
  classifyCountyInspection, cleanAddress, cleanName, collectVerifiedOpenings, comingSoonBlurbOptions,
  dedupeByAddress, permitLocation, resolveBlurb, shouldSkip,
} from "../generate-scc-food-openings.mjs";
import { generateFoodBlurbMap } from "./scc-food-generation.mjs";

test("the Griffis South Bay apartment inspection does not become a food listing", () => {
  assert.equal(shouldSkip({
    record_id: "SR0878709",
    business_name: "E-GRIFFIS SOUTH BAY",
    site_location: "501 MURPHY RANCH RD., MILPITAS, CA 95035",
    city: "MILPITAS",
  }), true);
});

test("verified openings survive missing county records and expire by opening date", () => {
  const matching = (records, from) => collectVerifiedOpenings(records, from)
    .filter(row => row.sourceId === "SR0884003" || row.sourceId === "SR0886649");
  const [wings, opening] = matching([], "2026-10-26");
  assert.equal(wings.sourceId, "SR0884003");
  assert.equal(wings.name, "Wing So Good");
  assert.equal(wings.address, "660 San Antonio Rd., Ste. A");
  assert.equal(wings.cityId, "mountain-view");
  assert.equal(wings.date, "2026-12-12");
  assert.equal(wings.inspectionDate, null);
  assert.equal(wings.openingEvidence.url, "https://www.mv-voice.com/mountain-view/2026/12/10/wing-so-good-opens-saturday-bringing-asian-inspired-chicken-wings-to-mountain-view/");
  assert.match(wings.openingEvidence.source, /soft opening/);
  assert.ok(isVerifiedOpeningRecord(wings));
  assert.equal(opening.sourceId, "SR0886649");
  assert.equal(opening.name, "Vegetarian House Vegan Go");
  assert.equal(opening.address, "1026 W Evelyn Ave");
  assert.equal(opening.date, "2026-11-20");
  assert.equal(opening.inspectionDate, null);
  assert.ok(isVerifiedOpeningRecord(opening));

  const countyOpening = { ...opening, inspectionDate: "2026-11-17" };
  const countyWings = { ...wings, inspectionDate: "2026-11-24" };
  assert.deepEqual(matching([countyOpening, countyWings], "2026-11-20"), [countyWings, countyOpening]);
  assert.deepEqual(matching([], "2026-11-21"), [wings]);
  assert.deepEqual(matching([countyWings], "2026-12-12"), [countyWings]);
  assert.deepEqual(matching([], "2026-12-13"), []);
});

test("Cityline's soft opening applies only to the Sunnyvale Joe & The Juice inspection", () => {
  const sunnyvale = classifyCountyInspection({
    record_id: "SR0884182", business_name: "E-JOE & THE JUICE",
    site_location: "269 S MURPHY AV., SUNNYVALE, CA 94086", city: "SUNNYVALE",
    final_inspection: "2026-12-03T00:00:00.000",
  });
  assert.ok(isVerifiedOpeningRecord(sunnyvale));
  assert.equal(sunnyvale.address, "269 S Murphy Ave");
  assert.equal(sunnyvale.inspectionDate, "2026-12-03");
  assert.equal(sunnyvale.date, "2026-12-15");
  assert.equal(new URL(sunnyvale.openingEvidence.url).hostname, "www.citylinesunnyvale.com");
  assert.match(resolveBlurb(sunnyvale, {}), /regular hours December 16/);
  const matches = collectVerifiedOpenings([sunnyvale], "2026-12-15")
    .filter(item => item.sourceId === sunnyvale.sourceId);
  assert.deepEqual(matches, [sunnyvale]);
  const [withoutCountyRow] = collectVerifiedOpenings([], "2026-12-15")
    .filter(item => item.sourceId === sunnyvale.sourceId);
  assert.deepEqual(withoutCountyRow, { ...sunnyvale, inspectionDate: null });

  const plan = {
    record_id: "SR0886391", business_name: "JOE AND THE JUICE - VALLEY FAIR",
    site_location: "2855 STEVENS CREEK BL., STE 1746, SANTA CLARA, C 95050", city: "SANTA CLARA",
  };
  assert.equal(classifyCountyInspection(plan), null);
  // Even a future final inspection at Valley Fair needs its own opening evidence.
  const valleyFair = classifyCountyInspection({ ...plan, final_inspection: "2027-01-01" });
  assert.equal(valleyFair.status, "inspection-complete");
  assert.equal(valleyFair.openingEvidence, undefined);
  assert.equal(resolveBlurb(valleyFair, {}), null);
});

test("OCTÉ has a verified opening date distinct from its county inspection", () => {
  const opening = classifyCountyInspection({
    record_id: "SR0886603", business_name: "RTI  OCTE",
    site_location: "1627 HOLLENBECK AV., SUNNYVALE, CA 94087", city: "SUNNYVALE",
    final_inspection: "2026-12-03T00:00:00.000",
  });
  assert.ok(isVerifiedOpeningRecord(opening));
  assert.equal(opening.name, "OCTÉ");
  assert.equal(opening.address, "1627 Hollenbeck Ave");
  assert.equal(opening.date, "2026-12-08");
  assert.equal(opening.inspectionDate, "2026-12-03");
  assert.equal(opening.openingEvidence.url, "https://www.instagram.com/p/DgsqrTGmJD1/");

  const fallback = collectVerifiedOpenings([], "2026-12-08")
    .find(item => item.sourceId === opening.sourceId);
  assert.deepEqual(fallback, { ...opening, inspectionDate: null });
  assert.ok(!collectVerifiedOpenings([opening], "2026-12-09")
    .some(item => item.sourceId === opening.sourceId));
});

test("LUNA's Los Altos preview is separate from the final inspection", () => {
  const permit = {
    record_id: "SR0877709", business_name: "E-LUNA LOS ALTOS TI",
    site_location: "145 & 151 1ST STREET, LOS ALTOS, CA 94022", city: "LOS ALTOS",
    final_inspection: "2026-12-03T00:00:00.000",
  };
  const opening = classifyCountyInspection(permit);
  assert.ok(isVerifiedOpeningRecord(opening));
  assert.equal(opening.address, "145 1st Street");
  assert.equal(opening.date, "2026-12-16");
  assert.equal(opening.inspectionDate, "2026-12-03");
  assert.match(resolveBlurb(opening, {}), /limited dining preview/);
  assert.deepEqual(
    collectVerifiedOpenings([], "2026-12-16").find(item => item.sourceId === opening.sourceId),
    { ...opening, inspectionDate: null },
  );
  assert.equal(classifyCountyInspection({ ...permit, record_id: "another-luna" }).status, "inspection-complete");
});

test("ChaHalo's Santa Clara opening and inspection keep their separate dates", () => {
  const permit = {
    record_id: "SR0884723", business_name: "E-CHAHALO SANTA CLARA",
    site_location: "3385 EL CAMINO REAL., SANTA CLARA, CA 95051", city: "SANTA CLARA",
    final_inspection: "2026-12-16T00:00:00.000",
  };
  const opening = classifyCountyInspection(permit);
  assert.ok(isVerifiedOpeningRecord(opening));
  assert.equal(opening.address, "3385 El Camino Real");
  assert.equal(opening.inspectionDate, "2026-12-16");
  assert.equal(opening.date, "2026-12-18");
  assert.equal(opening.openingEvidence.url, "https://www.dealmoon.com/post/3285649");
  assert.deepEqual(
    collectVerifiedOpenings([], "2026-12-18").find(row => row.sourceId === opening.sourceId),
    { ...opening, inspectionDate: null },
  );
});

test("the San Pedro ID Cafe permit keeps the business's name and suite", () => {
  const permit = {
    record_id: "SR0885035", business_name: "E-ID CAFE",
    site_location: "87 N SAN PEDRO ST., SAN JOSE, CA 95110", city: "SAN JOSE",
    final_inspection: "2026-12-24T00:00:00.000",
  };
  const cafe = classifyCountyInspection(permit);
  assert.equal(cafe.name, "ID Cafe");
  assert.equal(cafe.address, "87 N San Pedro St, Ste. 103");
  assert.equal(cafe.status, "inspection-complete");
  assert.equal(permitLocation({ ...permit, site_location: "99 N SAN PEDRO ST., SAN JOSE, CA 95110" }).address, "99 N San Pedro St");
});

test("county addresses retain food-court and lettered suites when removing city/state", () => {
  // Live county records SR0882555 and SR0884438, verified November 5, 2026.
  assert.equal(cleanAddress("613 GREAT MALL DR., SPC FC-09, MILPITAS, CA"), "613 Great Mall Dr., Spc FC-09");
  assert.equal(cleanAddress("2006 S WINCHESTER BL., UNIT C, CAMPBELL, CA 95008"), "2006 S Winchester Blvd, Unit C");
  assert.equal(cleanAddress("123 MAIN ST., UNIT C SAN JOSE CA 95112"), "123 Main St., Unit C");
  assert.equal(cleanAddress("99 E MIDDLEFIELD RD. MOUNTAIN VIEW CA 94043"), "99 E Middlefield Rd");
  assert.equal(cleanAddress("1 SAN JOSE AVE"), "1 San Jose Ave");
  assert.equal(cleanAddress("P2020 W EL CAMINO REAL, MOUNTAIN VIEW, CA 94040"), "2020 W El Camino Real");
  assert.equal(cleanAddress("374 WS 1ST ST., SAN JOSE, CA 95113"), "374 S 1st St");
});

test("Valley Fair filings keep the tenant and suite when the county truncates CA", () => {
  assert.equal(cleanName("JOE AND THE JUICE - VALLEY FAIR"), "Joe & The Juice - Valley Fair");
  assert.equal(cleanAddress("2855 STEVENS CREEK BL., STE 1746, SANTA CLARA, C 95050"),
    "2855 Stevens Creek Blvd, Ste. 1746");
  assert.equal(cleanAddress("123 MAIN ST., UNIT C, SAN JOSE, C 95112"), "123 Main St., Unit C");
  assert.equal(cleanAddress("123 MAIN ST., UNIT C 95112"), "123 Main St., Unit C 95112");
});

test("Valley Fair retries only missing plans and keeps the first valid and null rows", async () => {
  const hotPot = { id: "soon-SR0885916", name: "Haidilao Hot Pot", status: "coming-soon",
    cityName: "SANTA CLARA", address: "2855 Stevens Creek Blvd, Ste. 1269" };
  const juice = { ...hotPot, id: "soon-SR0886391", name: "Joe & The Juice - Valley Fair",
    address: "2855 Stevens Creek Blvd, Ste. 1746" };
  const others = Array.from({ length: 10 }, (_, i) => ({ ...hotPot, name: "Cafe", id: `soon-other-${i}` }));
  const first = [
    { id: hotPot.id, blurb: "Hot pot restaurant planned at Valley Fair on Stevens Creek Boulevard in Santa Clara." },
    { id: juice.id, blurb: "Juice business planned at Valley Fair on Stevens Creek Boulevard in Santa Clara." },
    ...others.map(({ id }, i) => ({ id, blurb: i ? "Cafe planned in Santa Clara." : null })),
  ];
  const concise = [{ id: juice.id, blurb: "Juice shop planned at Valley Fair." },
    { id: hotPot.id, blurb: "Hot pot planned on Stevens Creek Boulevard." }];
  for (const second of [concise, first.map((row, i) => i < 2 ? row : { ...row, blurb: "Changed." })]) {
    const requests = [], diagnostics = [];
    const map = await generateFoodBlurbMap({
      ...comingSoonBlurbOptions, items: [hotPot, juice, ...others],
      createMessage: async request => {
        requests.push(request.messages[0].content);
        const blurbs = requests.length === 1 ? first : second;
        return { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ blurbs }) }] };
      },
      onDiagnostic: d => diagnostics.push(d),
    });
    assert.equal(requests.length, 2);
    assert.match(requests[0], /Stevens Creek/);
    assert.match(requests[1], /5 to 8 words/);
    assert.match(requests[1], /max 12 words/);
    assert.doesNotMatch(requests[1], /Stevens Creek|soon-other/);
    assert.deepEqual([...requests[1].matchAll(/- ID: (\S+)/g)].map(m => m[1]), [hotPot.id, juice.id]);
    assert.deepEqual(diagnostics[0].rejected, [hotPot.id, juice.id]);
    assert.deepEqual(diagnostics.map(d => d.accepted), [10, 12]);
    assert.equal(diagnostics[1].error, null);
    for (const row of first.slice(2)) assert.equal(map[row.id], row.blurb);
    if (second === concise) {
      for (const row of concise) assert.equal(map[row.id], row.blurb);
      assert.equal(diagnostics[1].recovered, undefined);
    } else {
      assert.deepEqual(diagnostics[1].recovered, [hotPot.id, juice.id]);
      assert.deepEqual(JSON.parse(diagnostics[1].response.content[0].text).blurbs, second);
      assert.equal(resolveBlurb(hotPot, map), "Hot pot planned in Santa Clara.");
      assert.equal(resolveBlurb(juice, map), "Juice bar planned in Santa Clara.");
    }
  }
  assert.equal(comingSoonBlurbOptions.lengthFallback({ ...hotPot, name: "Flora" }), null);
  assert.equal(comingSoonBlurbOptions.lengthFallback({ ...hotPot, cityName: "" }), null);
  assert.equal(resolveBlurb(hotPot, { [hotPot.id]: "Hot pot restaurant planned in Santa Clara." }), null);
  assert.equal(resolveBlurb(juice, { [juice.id]: "Juice bar planned in San Jose." }), null);
});

test("Haidilao uses the restaurant permit even when the county returns the bar first", () => {
  const plan = { name: "Haidilao Hot Pot", sourceId: "SR0885916", status: "coming-soon", date: "2026-12-11",
    address: "2855 Stevens Creek Blvd, Ste. 1269", cityId: "santa-clara", cityName: "SANTA CLARA" };
  const bar = { ...plan, name: "Haidilao Hot Pot Bar", sourceId: "SR0885917" };
  for (const pair of [[bar, plan], [plan, bar]]) {
    assert.deepEqual(dedupeByAddress(pair), [plan]);
    assert.equal(resolveBlurb(dedupeByAddress(pair)[0], {}), "Hot pot planned in Santa Clara.");
  }
  assert.equal(dedupeByAddress([bar, { ...plan, date: "2026-12-10" }])[0].sourceId, bar.sourceId);
  assert.equal(dedupeByAddress([bar, { ...plan, address: "2855 Stevens Creek Blvd, Ste. 1746" }]).length, 2);
  assert.deepEqual(dedupeByAddress([bar]), [bar]);
});

test("Valley Fair's two approved plans keep permit wording only while pending", () => {
  for (const [sourceId, name, generated, expected] of [
    ["SR0885916", "Haidilao Hot Pot", "Hot pot spot planned at 2855 Stevens Creek Blvd in Santa Clara.", "Hot pot planned in Santa Clara."],
    ["SR0886391", "Joe & The Juice - Valley Fair", "Juice-named business planned at Valley Fair in Santa Clara.", "Juice bar planned in Santa Clara."],
  ]) {
    const item = { sourceId, id: "soon-" + sourceId, name, cityName: "SANTA CLARA", status: "coming-soon" };
    assert.equal(resolveBlurb(item, { [item.id]: generated }), expected);
    assert.equal(resolveBlurb(item, {}), expected);
    assert.equal(resolveBlurb({ ...item, status: "inspection-complete" }, {}), null);
    assert.equal(resolveBlurb({ ...item, status: "opened" }, {}), null);
    assert.equal(resolveBlurb({ ...item, sourceId: "other" }, {}), null);
  }
});

test("Valley Fair confirms the ROYCE' name without establishing an opening date", () => {
  const row = {
    record_id: "SR0885031", business_name: "E-ROYCE CHOCOLATE VALLEY FAIR",
    site_location: "2855 STEVENS CREEK BL., STE #2666, SAN JOSE, CA 95050", city: "SAN JOSE",
    final_inspection: "2026-12-11T00:00:00.000",
  };
  const inspection = classifyCountyInspection(row);
  assert.equal(inspection.name, "ROYCE' Chocolate Valley Fair");
  assert.equal(inspection.status, "inspection-complete");
  assert.equal(inspection.openingEvidence, undefined);
  assert.equal(inspection.inspectionDate, "2026-12-11");
  assert.notEqual(classifyCountyInspection({ ...row, record_id: "other" }).name, inspection.name);
});

test("inspection-only records still reject unsupported types and opening claims", () => {
  for (const [sourceId, name, cityName, unsupported] of [
    ["SR0885031", "ROYCE' Chocolate Valley Fair", "SAN JOSE", "Japanese chocolate shop."],
    ["SR0884182", "Joe & The Juice", "SUNNYVALE", "Juice and sandwich shop."],
    ["SR0882351", "Chef Zhao Kitchen", "PALO ALTO", "Chinese restaurant."],
  ]) {
    const item = { sourceId, id: `inspection-${sourceId}`, name, cityName, status: "inspection-complete" };
    assert.equal(comingSoonBlurbOptions.lengthFallback(item), null);
    assert.equal(resolveBlurb(item, { [item.id]: unsupported }), null);
    assert.equal(resolveBlurb(item, { [item.id]: "Food business opening soon." }), null);
    assert.equal(resolveBlurb(item, { [item.id]: "Food business." }), "Food business.");
  }
});

test("Fourfold's bad county locality is corrected for the confirmed Campbell address", () => {
  const countyRow = {
    record_id: "SR0886880",
    site_location: "90 SAN TOMAS AQUINO RD., SAN JOSE, CA 95006",
    city: "SAN JOSE",
  };
  assert.deepEqual(permitLocation(countyRow), {
    address: "90 N San Tomas Aquino Rd", cityId: "campbell", cityName: "CAMPBELL",
  });
  assert.deepEqual(permitLocation({ ...countyRow, record_id: "another-record" }), {
    address: "90 San Tomas Aquino Rd", cityId: "san-jose", cityName: "SAN JOSE",
  });
  assert.deepEqual(permitLocation({ ...countyRow, site_location: "100 N FIRST ST, SAN JOSE, CA 95113" }), {
    address: "100 N First St", cityId: "san-jose", cityName: "SAN JOSE",
  });
});

test("local sources correct specific county inspection addresses", () => {
  const cases = [
    {
      record: {
        record_id: "SR0883101",
        site_location: "19765 STEVENS CREEKS, CUPERTINO, CA 95014",
        city: "CUPERTINO",
      },
      expected: { address: "19765 Stevens Creek Blvd", cityId: "cupertino", cityName: "CUPERTINO" },
    },
    {
      record: {
        record_id: "SR0878962",
        site_location: "132 SUNNYVALE SARATOGA RD., SUNNYVALE, CA 94087",
        city: "SUNNYVALE",
      },
      expected: { address: "132 E El Camino Real", cityId: "sunnyvale", cityName: "SUNNYVALE" },
    },
    {
      record: {
        record_id: "SR0882351",
        site_location: "2180 W BAYSHORE DR., #120, PALO ALTO, CA 94303",
        city: "PALO ALTO",
      },
      expected: { address: "2180 W Bayshore Rd., #120", cityId: "palo-alto", cityName: "PALO ALTO" },
    },
    {
      record: {
        record_id: "SR0884418",
        site_location: "3933 RIVERMARK PY, SANTA CLARA, CA 95054",
        city: "SANTA CLARA",
      },
      expected: { address: "3933 Rivermark Plaza", cityId: "santa-clara", cityName: "SANTA CLARA" },
    },
  ];
  for (const { record, expected } of cases) {
    assert.deepEqual(permitLocation(record), expected);
    assert.equal(
      permitLocation({ ...record, record_id: "another-record" }).address,
      cleanAddress(record.site_location),
    );
    assert.equal(
      permitLocation({ ...record, site_location: "100 MAIN ST" }).address,
      "100 Main St",
    );
  }
});

test("county business names retain meaningful trailing numbers", () => {
  // SCC record SR0881159, 735 Villa St, Mountain View. The name's 101 is
  // not the street number or a permit code.
  assert.equal(cleanName("FIESTA DEL MAR-DUMPLING 101"), "Fiesta Del Mar-Dumpling 101");
  assert.equal(cleanName("PHO 54"), "Pho 54");
});

test("the county's all-caps ChaHalo filing retains the brand spelling and city", () => {
  assert.equal(cleanName("E-CHAHALO SANTA CLARA"), "ChaHalo Santa Clara");
  assert.equal(cleanName("CHAHALOS CAFE"), "Chahalos Cafe");
});

test("numeric business names still lose explicit permit and entity suffixes", () => {
  assert.equal(cleanName("E-DUMPLING 101 - RESTAURANT T.I."), "Dumpling 101");
  assert.equal(cleanName("RTI DUMPLING 101 LLC"), "Dumpling 101");
  assert.equal(cleanName("RTI NEW RESTAURANT (NAME TBD)"), "New Restaurant (Name TBD)");
  assert.equal(cleanName("DUMPLING 101 PC03"), "Dumpling 101");
});

test("newer school, mobile-food and vending finals remain intentional exclusions", () => {
  for (const record of [
    { record_id: "SR0880433", business_name: "E-SANTA CLARA HIGH SCHOOL POOL UPGRADE", city: "SANTA CLARA" },
    { record_id: "SR0879270", business_name: "E-EL BOMBERO 408 INC MFF", site_location: "MFF" },
    { record_id: "SR0882279", business_name: "E-HILTON SANTA CLARA VENDING", city: "SANTA CLARA" },
  ]) assert.equal(shouldSkip(record), true);
  assert.equal(shouldSkip({ business_name: "CAFE BISTRO", city: "MOUNTAIN VIEW" }), false);
});

test("BitterBuck's December plan at the existing San José bar is excluded by permit ID", () => {
  const record = {
    record_id: "SR0887073", business_name: "RTI BITTERBUCK",
    site_location: "30 E. SANTA CLARA, CA STE 170, SAN JOSE, CA 95113", city: "SAN JOSE",
    date_plan_approved: "2026-12-16T00:00:00.000",
  };
  assert.equal(shouldSkip(record), true);
  assert.equal(shouldSkip({ ...record, record_id: "another-permit" }), false);
});

test("the Coffee & Water Lab plan keeps the brand spelling", () => {
  assert.equal(cleanName("RTI COFFEE AND WATER LAB"), "Coffee & Water Lab");
  assert.equal(cleanName("RTI COFFEE AND WATER LABORATORY"), "Coffee And Water Laboratory");
});

test("December finals for two existing San José restaurants exclude only those permits", () => {
  const feed = JSON.parse(readFileSync(new URL("../../src/data/south-bay/scc-food-openings.json", import.meta.url)));
  for (const [record_id, business_name, site_location] of [
    ["SR0879896", "E-MCDONALDS", "1869 CAMDEN AV., SAN JOSE, CA 95124"],
    ["SR0886486", "RTI STICKY RICE THAI", "50 SKYPORT DR., STE 20, SAN JOSE, CA 95110"],
  ]) {
    const record = { record_id, business_name, site_location, city: "SAN JOSE", final_inspection: "2026-12-15T00:00:00.000" };
    assert.equal(shouldSkip(record), true, record_id);
    assert.equal(shouldSkip({ ...record, record_id: "another-record" }), false, business_name);
    assert.ok([...feed.inspections, ...feed.comingSoon].every(row => row.sourceId !== record_id));
  }
});

test("the Campbell L&L relocation keeps its inspection separate from a reopening date", () => {
  const item = classifyFinalInspection({
    sourceId: "SR0883898", name: "L&L Hawaiian Barbecue", cityName: "CAMPBELL",
    address: "1546 Camden Ave", inspectionDate: "2026-12-15",
  });
  assert.equal(isVerifiedOpeningRecord(item), false);
  assert.equal(item.date, undefined);
  const relocation = "L&L is moving its Campbell location from West Campbell Avenue to Camden Avenue.";
  assert.equal(resolveBlurb(item, { [item.id]: "Now open." }), relocation);
  assert.equal(resolveBlurb({ ...item, status: "coming-soon" }, {}), relocation);
  assert.equal(resolveBlurb({ ...item, status: "opened" }, {}), null);
  assert.equal(resolveBlurb({ ...item, sourceId: "another-record" }, {}), null);
});

test("the late final inspection of Urban Grill's 2022 plan stays out of the food radar", () => {
  const record = {
    record_id: "SR0867819",
    business_name: "E-URBAN GRILL INDIAN CUISINE",
    site_location: "1214 APOLLO WY # 404B, SUNNYVALE CA 94085",
    city: "SUNNYVALE",
    received_date: "2022-01-07T00:00:00.000",
    final_inspection: "2026-12-03T00:00:00.000",
  };
  assert.equal(shouldSkip(record), true);
  assert.equal(shouldSkip({ ...record, record_id: "another-record" }), false);

  const feed = JSON.parse(readFileSync(new URL("../../src/data/south-bay/scc-food-openings.json", import.meta.url)));
  assert.ok([...feed.opened, ...feed.inspections, ...feed.comingSoon].every((row) => row.sourceId !== record.record_id));
});

test("food photos shared across different cities are suppressed across feed groups and cached as missing", () => {
  const inspection = {
    sourceId: "SR0884734", name: "Bonbon Matcha", cityId: "palo-alto",
    photoRef: "places/shared-place/photos/inspection-photo",
  };
  const comingSoon = {
    sourceId: "SR0885773", name: "More Yogurt", cityId: "cupertino",
    photoRef: "places/shared-place/photos/another-photo",
  };
  const unrelated = {
    sourceId: "other", name: "Another Cafe", cityId: "cupertino",
    photoRef: "places/another-place/photos/photo", image: "https://example.com/fallback.webp",
  };
  const cache = Object.fromEntries([inspection, comingSoon, unrelated].map((item) => [item.sourceId, item.photoRef]));

  const conflicts = discardConflictingFoodPhotos([inspection, comingSoon, unrelated], cache);

  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].placeId, "shared-place");
  assert.equal(inspection.photoRef, undefined);
  assert.equal(comingSoon.photoRef, undefined);
  assert.equal(cache.SR0884734, null);
  assert.equal(cache.SR0885773, null);
  assert.equal(unrelated.photoRef, "places/another-place/photos/photo");
  assert.equal(unrelated.image, "https://example.com/fallback.webp");
  assert.equal(cache.other, unrelated.photoRef);
  assert.deepEqual(discardConflictingFoodPhotos([inspection, comingSoon, unrelated], cache), []);
});

test("food photos shared at one locality and records without a known locality remain unchanged", () => {
  const items = [
    { cityId: "palo-alto", photoRef: "places/same-place/photos/a" },
    { cityName: "PALO ALTO", photoRef: "places/same-place/photos/b" },
    { photoRef: "places/same-place/photos/c" },
    { cityId: "cupertino", image: "https://example.com/illustration.webp" },
  ];
  const before = structuredClone(items);
  assert.deepEqual(discardConflictingFoodPhotos(items), []);
  assert.deepEqual(items, before);
});

test("canonical food data never assigns one Google place's photos across different cities", () => {
  const data = JSON.parse(readFileSync(
    new URL("../../src/data/south-bay/scc-food-openings.json", import.meta.url), "utf8",
  ));
  assert.deepEqual(discardConflictingFoodPhotos([
    ...(data.opened || []), ...(data.inspections || []), ...(data.comingSoon || []),
  ]), []);
});

test("the verified operating Holger Way Target does not reappear as coming soon", () => {
  assert.equal(shouldSkip({
    record_id: "SR0879489", business_name: "E-TARGET SAN JOSE NORTH GROCERY",
    site_location: "95 HOLGER WY., SAN JOSE, CA 95134", city: "SAN JOSE",
    date_plan_approved: "2026-10-08T00:00:00.000",
  }), true);
  assert.equal(shouldSkip({
    record_id: "SR0879490", business_name: "E-TARGET SAN JOSE NORTH STARBUCKS RESTAURANT",
    site_location: "95 HOLGER WY., SAN JOSE, CA 95134", city: "SAN JOSE",
    date_plan_approved: "2026-10-08T00:00:00.000",
  }), true);
});

test("a sole proprietor's own name and a multiplex concession never become a restaurant card", () => {
  for (const record of [
    { record_id: "SR0886761", business_name: "KONSTANTINOS PANTAZIS, A SOLE PROPRIETORSHIP", site_location: "82 E SANTA CLARA ST, SAN JOSE, CA 95113", city: "SAN JOSE" },
    { business_name: "JANE DOE, SOLE PROPRIETOR", city: "CAMPBELL" },
    { record_id: "SR0886581", business_name: "MOUNTAIN VIEW CINEMA 16", site_location: "1500 N SHORELINE BLVD, MOUNTAIN VIEW, CA 94043", city: "MOUNTAIN VIEW" },
    { business_name: "CINEMARK CENTURY 20 CONCESSIONS", city: "SAN JOSE" },
    { record_id: "SR0885112", business_name: "E-CUSA #440 MILPITAS CONCESSION", site_location: "1010 GREAT MALL DR., MILPITAS, CA 65035", city: "MILPITAS" },
  ]) assert.equal(shouldSkip(record), true, record.business_name);
  for (const business_name of ["CINEMA CAFE", "SOLE FOOD KITCHEN", "CUSA CAFE"]) {
    assert.equal(shouldSkip({ business_name, city: "SAN JOSE" }), false, business_name);
  }
});

test("permits for operating food businesses and private facilities stay off the openings feed", () => {
  const records = [
    { record_id: "SR0879034", business_name: "E-LIBBIE EVENTS INC", site_location: "1020 THE ALAMEDA STE C., SAN JOSE, CA 95126", city: "SAN JOSE" },
    { record_id: "SR0885671", business_name: "RTI BREAKFAST CLUB AT MIDTOWN", site_location: "1432 W SAN CARLOS STE 80", city: "SAN JOSE" },
    { record_id: "SR0885984", business_name: "RTI UME TEA", site_location: "2215 THE ALAMEDA", city: "SANTA CLARA" },
    { record_id: "SR0886043", business_name: "RTI - ALMADEN MARKET", site_location: "5965 ALMADEN EXPRESS WY", city: "SAN JOSE" },
    { record_id: "SR0886237", business_name: "RTI SWEETGREEN RESTAURANT", site_location: "261 HAMILTON AVE", city: "PALO ALTO" },
    { record_id: "SR0886526", business_name: "RTI THE FARM", site_location: "2450 PARK BLVD, PALO ALTO, CA 94306", city: "PALO ALTO" },
    { record_id: "SR0886435", business_name: "RTI ULAS ENTERPRISES LLC", site_location: "14554 BIG BASIN WY A.", city: "SARATOGA" },
    { record_id: "SR0886514", business_name: "RTI HABIBIZ CHINESE", site_location: "262 E SANTA CLARA ST", city: "SAN JOSE" },
    { record_id: "SR0885829", business_name: "RTI FREEZN SCOOPZ", site_location: "4072 MONTEREY RD", city: "SAN JOSE" },
    { record_id: "SR0886386", business_name: "RTI HL PENINSULA RESTAURANT", site_location: "136 RANCH RD", city: "MILPITAS" },
    { record_id: "SR0886326", business_name: "RTI VARAHI INDIAN CUISINE", site_location: "2095 N CAPITOL AVE SUITE # E", city: "SAN JOSE" },
    { record_id: "SR0884388", business_name: "E-BOTHAUS", site_location: "278 CASTRO ST", city: "MOUNTAIN VIEW" },
    { record_id: "SR0886460", business_name: "RTI DINER LOS GATOS", site_location: "235 LOS GATOS-SARATOGA RD.", city: "LOS GATOS" },
    { record_id: "SR0884416", business_name: "E-CAFFE REWORK", site_location: "4 INFINITE LOOP", city: "CUPERTINO" },
  ];
  for (const record of records) assert.equal(shouldSkip(record), true, record.record_id);
  assert.equal(shouldSkip({
    business_name: "E-UME TEA", site_location: "123 MAIN ST", city: "CAMPBELL",
  }), false);
});

test("JapaCurry's unverified permit address stays off the openings feed", () => {
  assert.equal(shouldSkip({
    record_id: "SR0885275", business_name: "JAPACURRY", site_location: "284 S 11TH ST.", city: "SAN JOSE",
  }), true);
});

test("a Text Search hit pictures the business only when it is plainly that food place", () => {
  const cafe = { name: "A New Sunrise Cafe", address: "463 Blossom Hill Rd" };
  // Live hit for SR0885856, verified November 17, 2026: the mall next door.
  assert.equal(placeMatchesFoodItem(cafe, {
    displayName: { text: "Sunrise Plaza Shopping Center" },
    formattedAddress: "620-690 Blossom Hill Rd, San Jose, CA 95123, USA",
    primaryType: "shopping_mall", types: ["shopping_mall", "point_of_interest", "establishment"],
  }), false);
  assert.equal(placeMatchesFoodItem(cafe, {
    displayName: { text: "A New Sunrise Cafe" },
    formattedAddress: "463 Blossom Hill Rd, San Jose, CA 95123, USA",
    types: ["cafe", "food", "point_of_interest"],
  }), true);
  // Same street number at a food place counts even when the listing's name differs.
  assert.equal(placeMatchesFoodItem({ name: "Dduk Dabang", address: "1179 S De Anza Blvd" }, {
    displayName: { text: "떡다방 Rice Cake Cafe" },
    formattedAddress: "1179 S De Anza Blvd, San Jose, CA 95129, USA",
    primaryType: "dessert_shop",
  }), true);
  // A food place at a different number is a neighbor, not this business.
  assert.equal(placeMatchesFoodItem({ name: "Pho Lucky 7", address: "3730 N 1st St., Ste. 145" }, {
    displayName: { text: "Pho Lucky" }, formattedAddress: "3700 N 1st St, San Jose, CA", types: ["restaurant"],
  }), false);
  // No street number on either side: a distinctive shared word decides.
  assert.equal(placeMatchesFoodItem({ name: "Ume Tea", address: null }, {
    displayName: { text: "Ume Tea Santa Clara" }, types: ["tea_house"],
  }), true);
  assert.equal(placeMatchesFoodItem({ name: "The Kitchen Cafe", address: null }, {
    displayName: { text: "Cafe Kitchen" }, types: ["cafe"],
  }), false, "generic words alone never match");
  assert.equal(placeMatchesFoodItem(cafe, undefined), false);
});

test("food permit photos reject a different branch or an unrelated tenant", () => {
  const permit = {
    name: "Voyager Cafe at MerShops",
    address: "303 Almaden Blvd",
    cityId: "san-jose",
    status: "coming-soon",
  };
  const possibleMatch = {
    name: "Voyager Cafe at MerShops",
    address: "303 Almaden Boulevard, San Jose, CA 95113, USA",
    city: "san-jose",
    types: ["cafe"],
  };
  assert.equal(localPlaceMatchesFoodItem(permit, possibleMatch), true);
  assert.equal(localPlaceMatchesFoodItem(permit, {
    ...possibleMatch,
    name: "Voyager Craft Coffee",
    address: "111 W St John St Suite 100, San Jose, CA 95113, USA",
  }), false);
  assert.equal(localPlaceMatchesFoodItem(permit, {
    ...possibleMatch, address: "303 Park Ave, San Jose, CA 95110, USA",
  }), false);
  assert.equal(localPlaceMatchesFoodItem(permit, { ...possibleMatch, city: "santa-clara" }), false);
  assert.equal(placeMatchesFoodItem(permit, {
    displayName: { text: "Grace Deli & Cafe" },
    formattedAddress: possibleMatch.address,
    types: ["cafe"],
  }), false);
});

test("a mall name or conflicting suite cannot identify a tenant for a food photo", () => {
  const permit = {
    name: "Joe & The Juice - Valley Fair", cityId: "santa-clara",
    address: "2855 Stevens Creek Blvd, Ste. 1746", status: "coming-soon",
  };
  const joey = {
    name: "JOEY Valley Fair", address: "2855 Stevens Creek Blvd Suite 1840, Santa Clara, CA 95050, USA",
    city: "santa-clara", types: ["restaurant"],
  };
  assert.equal(localPlaceMatchesFoodItem(permit, joey), false);
  assert.equal(localPlaceMatchesFoodItem(permit, {
    ...joey, name: "Venchi Chocolate & Gelato Valley Fair", address: "2855 Stevens Creek Blvd, Santa Clara, CA",
  }), false);
  const searchHit = { displayName: { text: "Joe & The Juice" }, types: ["juice_shop"] };
  assert.equal(placeMatchesFoodItem(permit, { ...searchHit, formattedAddress: joey.address }), false);
  assert.equal(placeMatchesFoodItem(permit, {
    ...searchHit, formattedAddress: "2855 Stevens Creek Blvd Suite #1746, Santa Clara, CA",
  }), true);
  assert.equal(placeMatchesFoodItem({ ...permit, status: "inspection-complete" }, {
    displayName: { text: "JOEY Valley Fair" }, formattedAddress: "2855 Stevens Creek Blvd, Santa Clara, CA",
    types: ["restaurant"],
  }), false);
});

test("published food permit photos from the local directory match the listed business and branch", () => {
  const dataDir = new URL("../../src/data/south-bay/", import.meta.url);
  const data = JSON.parse(readFileSync(new URL("scc-food-openings.json", dataDir), "utf8"));
  const { places } = JSON.parse(readFileSync(new URL("places.json", dataDir), "utf8"));
  const placesById = new Map(places.map((place) => [place.id, place]));
  for (const item of [...data.opened, ...data.inspections, ...data.comingSoon]) {
    const place = placesById.get(item.photoRef?.split("/")[1]);
    if (place) assert.equal(localPlaceMatchesFoodItem(item, place), true, item.sourceId);
  }
});

test("abbreviated sink and milkshake station filings remain equipment work", () => {
  for (const business_name of [
    "TASTY NOODLE - 3 COMP SINK INSTALL",
    "E-AMERICAN CAFE MILKSHAKE STATION",
  ]) assert.equal(shouldSkip({ business_name, city: "SAN JOSE" }), true);
  for (const business_name of ["TASTY NOODLE", "AMERICAN CAFE", "MILKSHAKE CAFE"]) {
    assert.equal(shouldSkip({ business_name, city: "SAN JOSE" }), false);
  }
});

test("county fencing, dishroom and misspelled cooler filings stay out of food listings", () => {
  for (const record of [
    { business_name: "THE LAUREL OF MOUNTAIN VIEW FENCING", city: "MOUNTAIN VIEW" },
    { business_name: "E-555 W JAVA - BOH/DISHROOM", city: "SUNNYVALE" },
    { business_name: "E-MIAN CUPERTINO - WAL-IN COOLER", city: "CUPERTINO" },
    { business_name: "CAFE - WALK-IN FREEZER", city: "SAN JOSE" },
  ]) assert.equal(shouldSkip(record), true, record.business_name);

  for (const business_name of ["MIAN CUPERTINO", "JAVA CAFE", "FENCEPOST CAFE", "COOLER CAFE"]) {
    assert.equal(shouldSkip({ business_name, city: "SAN JOSE" }), false, business_name);
  }
});

test("reviewed permit exclusions stay source-specific", () => {
  for (const record of [
    { record_id: "SR0883235", business_name: "E-RUTHERFORD MONTH VISTA LLC", city: "MOUNTAIN VIEW" },
    { record_id: "SR0886077", business_name: "1015 MARKETPLACE", city: "MOUNTAIN VIEW" },
    { record_id: "SR0885986", business_name: "ELITE MULTISERVICES", city: "SAN JOSE" },
    { record_id: "SR0886903", business_name: "RTI - FUJISAN SUSHI", site_location: "2179 MONTEREY RD., SAN JOSE, CA 95125", city: "SAN JOSE" },
    { record_id: "SR0881355", business_name: "E-RESTAURANT TI - ALPHA X", site_location: "1019 N SAN ANTONIO RD., LOS ALTOS, CA 94022", city: "LOS ALTOS" },
    { record_id: "SR0886747", business_name: "RTI APNI ROYAL KITCHEN", site_location: "127 DIXON RD, MILPITAS, CA 95035", city: "MILPITAS" },
    { record_id: "SR0886580", business_name: "RTI - CUANYUE MALATANG", site_location: "150 W EL CAMINO REAL, SUNNYVALE", city: "SUNNYVALE" },
  ]) assert.equal(shouldSkip(record), true, record.record_id);

  // A filing entity can represent a restaurant. Do not turn these exact
  // exclusions into a blanket ban on numbered names or enterprise names.
  for (const business_name of ["1015 MARKETPLACE", "RTI ULAS ENTERPRISES LLC", "ELITE CAFE"]) {
    assert.equal(shouldSkip({ business_name, city: "SAN JOSE" }), false, business_name);
  }
  assert.equal(shouldSkip({
    record_id: "SR0884719", business_name: "FUJISAN SUSHI @ TAWA1702", city: "SAN JOSE",
  }), false);
});

test("Reddit discovery dates and blurbs cannot become verified opening claims", () => {
  const lead = {
    name: "Example Cafe", cityId: "san-jose", date: "2026-10-09",
    blurb: "Opening Friday, October 9 with the city's largest food hall.",
    source: "https://www.reddit.com/r/SanJose/comments/example/",
    discoveryMethod: "reddit-pulse",
  };
  const result = normalizeComingSoonDiscovery(lead);
  assert.equal(result.date, null);
  assert.equal(result.blurb, null);
  assert.equal(result.source, lead.source);
  assert.equal(lead.date, "2026-10-09");
  const permit = { ...lead, discoveryMethod: undefined };
  assert.equal(normalizeComingSoonDiscovery(permit), permit);
});

test("SPARK Social uses its own coming-soon page without the Reddit opening date", () => {
  const lead = {
    name: "Spark Social San Jose", cityId: "san-jose", date: null,
    blurb: "A food hall opening on Friday, October 9.",
    discoveryMethod: "reddit-pulse",
  };
  const result = normalizeComingSoonDiscovery(lead);
  assert.equal(result.source, "https://visitsparksocial.com/san-jose/");
  assert.equal(result.date, null);
  assert.match(result.blurb, /food-truck park/);
  assert.doesNotMatch(result.blurb, /October 9|food hall/);
  assert.equal(normalizeComingSoonDiscovery({ ...lead, cityId: "santa-clara" }).blurb, null);
  assert.deepEqual(normalizeComingSoonDiscovery(result), result);
});

test("normalizes De Anza street names from SCC permit spelling", () => {
  assert.equal(normalizeSouthBayAddress("1655 S Deanza Blvd"), "1655 S De Anza Blvd");
  assert.equal(normalizeSouthBayAddress("South Deanza Boulevard"), "South De Anza Boulevard");
});

test("repairs the SCC Santa Row typo to Santana Row", () => {
  assert.equal(normalizeSouthBayAddress("355 Santa Row #1060"), "355 Santana Row #1060");
  assert.equal(normalizeSouthBayAddress("377 Santana Row"), "377 Santana Row");
  assert.equal(normalizeSouthBayAddress("82-96 E Santa Clara St."), "82-96 E Santa Clara St.");
});

test("collapses a street number SCC repeated at the front of the address", () => {
  // Spice Fusion, Sunnyvale, 2026-08-12 shipped as "1026 1026 W Evelyn Ave".
  assert.equal(normalizeSouthBayAddress("1026 1026 W Evelyn Ave"), "1026 W Evelyn Ave");
  assert.equal(normalizeSouthBayAddress("1205 1205 Camino Ramon"), "1205 Camino Ramon");
});

test("leaves address numbers that only look duplicated alone", () => {
  assert.equal(normalizeSouthBayAddress("1 1st St"), "1 1st St");
  assert.equal(normalizeSouthBayAddress("82-96 E Santa Clara St."), "82-96 E Santa Clara St.");
  assert.equal(normalizeSouthBayAddress("1205 Camino Ramon"), "1205 Camino Ramon");
  // A repeat that isn't at the front is real data, not a concatenation artifact.
  assert.equal(normalizeSouthBayAddress("100 W 100 Ave"), "100 W 100 Ave");
});

test("rejects the two SCC records whose deduped prefix recreated Great American P", () => {
  const siteLocation = "4988 GREAT AMERICAN PY., SANTA CLARA, CA 95054";

  assert.equal(
    isAddressDerivedBusinessName("E-4988 GREAT AMERICAN P CAFE", siteLocation),
    true,
  );
  assert.equal(
    isAddressDerivedBusinessName("E-4988 GREAT AMERICAN P COFFEE BAR", siteLocation),
    true,
  );
});

test("rejects both full and truncated address-only display names", () => {
  assert.equal(
    isAddressDerivedBusinessName("14612 Big Basin Wy", "14612 BIG BASIN WY., SARATOGA, CA"),
    true,
  );
  assert.equal(
    isAddressDerivedBusinessName("4988 Great American P", "4988 Great American Pkwy"),
    true,
  );
});

test("rejects a remodel label only when it encodes the permit site", () => {
  assert.equal(
    isAddressDerivedBusinessName("E- REMODEL 338 UNIVERSITY AV", "338 UNIVERSITY AV., PALO ALTO, CA 94301"),
    true,
  );
  assert.equal(
    isAddressDerivedBusinessName("Remodel Kitchen", "338 UNIVERSITY AV., PALO ALTO, CA 94301"),
    false,
  );
});

test("keeps numeric restaurant brands that do not encode their site address", () => {
  assert.equal(
    isAddressDerivedBusinessName("7 Leaves Cafe", "7 Leaves Ln, San Jose, CA"),
    false,
  );
  assert.equal(
    isAddressDerivedBusinessName("99 Ranch Market", "925 Blossom Hill Rd, San Jose, CA"),
    false,
  );
  assert.equal(
    isAddressDerivedBusinessName("10 Butchers Korean BBQ", "10 E Hamilton Ave, Campbell, CA"),
    false,
  );
});

test("unnamed county food-service stations cannot become restaurant cards", () => {
  const records = [
    { record_id: "SR0868679", business_name: "E-555 W JAVA - COFFEE STATION", site_location: "555 JAVA DR. SUNNYVALE, CA 94089", city: "SUNNYVALE" },
    { record_id: "SR0884942", business_name: "E-PROJECT MERIDIAN PIZZA GRILL WAREWASH", site_location: "370 ELLIS ST., BLDG B, MOUNTAIN VIEW, CA 94043", city: "MOUNTAIN VIEW" },
  ];
  for (const record of records) assert.equal(shouldSkip(record), true, record.record_id);
  for (const [record_id, business_name] of [
    ["SR0886333", "RTI PROJECT MERIDIAN B"],
    ["SR0886334", "RTI PROJECT MERIDIAN B LEVEL 3"],
    ["SR0886335", "RTI PROJECT MERIDIAN B LEVEL 4"],
  ]) {
    assert.equal(shouldSkip({ record_id, business_name, site_location: "370 ELLIS ST., MOUNTAIN VIEW, CA 94043", city: "MOUNTAIN VIEW" }), true, record_id);
  }
  for (const business_name of ["E-COFFEE STATION CAFE", "E-MERIDIAN PIZZA GRILL", "E-333 SKEWERS", "E-7 LEAVES CAFE"]) {
    assert.equal(shouldSkip({ business_name, site_location: "123 MAIN ST., SAN JOSE, CA", city: "SAN JOSE" }), false, business_name);
  }
});

test("a county final inspection alone is not an opening", () => {
  const record = classifyFinalInspection({
    sourceId: "SR0884792",
    name: "Fugetsu Market & Goods",
    inspectionDate: "2026-07-13",
  });

  assert.equal(record.status, "inspection-complete");
  assert.equal(record.inspectionDate, "2026-07-13");
  assert.equal(record.date, undefined);
  assert.equal(record.openingEvidence, undefined);
  assert.equal(isVerifiedOpeningRecord(record), false);
});

test("a separate first-party source establishes the true opening date", () => {
  const record = classifyFinalInspection(
    {
      sourceId: "SR0884792",
      name: "Fugetsu Market & Goods",
      inspectionDate: "2026-07-13",
    },
    {
      date: "2026-03-15",
      url: "https://www.instagram.com/p/DVz2HnDlNAJ/",
      source: "Fugetsu Market",
    },
  );

  assert.equal(record.status, "opened");
  assert.equal(record.date, "2026-03-15");
  assert.equal(record.inspectionDate, "2026-07-13");
  assert.equal(isVerifiedOpeningRecord(record), true);
  assert.notEqual(record.date, record.inspectionDate);
});

test("canonical food data keeps inspections out of the verified openings feed", () => {
  const data = JSON.parse(readFileSync(
    new URL("../../src/data/south-bay/scc-food-openings.json", import.meta.url),
    "utf8",
  ));

  assert.equal((data.opened || []).every(isVerifiedOpeningRecord), true);
  assert.equal((data.inspections || []).every((record) => (
    record.status === "inspection-complete"
    && record.date === undefined
    && /^\d{4}-\d{2}-\d{2}$/.test(record.inspectionDate)
  )), true);
  assert.equal((data.opened || []).some((record) => record.sourceId === "SR0884792"), false);
  for (const [record_id, business_name] of [
    ["SR0885918", "RTI - CQ TASTE"],
    ["SR0881969", "E-BZZ CLAY POT"],
    ["SR0886526", "RTI THE FARM"],
  ]) {
    assert.equal(shouldSkip({ record_id, business_name, city: "CUPERTINO" }), true);
    assert.equal([...data.comingSoon, ...data.inspections].some((record) => record.sourceId === record_id), false);
  }
});

test("canonical food data ships business names, not permit jargon", () => {
  const data = JSON.parse(readFileSync(
    new URL("../../src/data/south-bay/scc-food-openings.json", import.meta.url),
    "utf8",
  ));
  const names = [...(data.opened || []), ...(data.comingSoon || []), ...(data.inspections || [])]
    .map((record) => record.name || "");

  // Tenant-improvement codes, in front of or behind the name. "Restaurant Ti -
  // Alpha X" and "Tiny Croissanterie Ti" both reached the Food tab on
  // 2026-08-27 because the existing rules required a period or a dash.
  const permitJargon = names.filter((name) => (
    /^(?:restaurant|kitchen|food)\s+t\.?\s?i\.?\b/i.test(name)
    || /\bt\.?\s?i\.?\s*$/i.test(name)
  ));
  assert.deepEqual(permitJargon, []);

  // A pumps-and-snacks counter is not a restaurant opening, brand word or not.
  const fuelMarts = names.filter((name) => (
    /\bfast\s*fill\b|\bgas\s*(?:&|and)\s*(?:wash|mini[ -]?mart)\b|\bfuel\s+(?:mart|stop|center)\b/i.test(name)
  ));
  assert.deepEqual(fuelMarts, []);

  // The permit's purpose also arrives as a bare trailing noun with no dash and
  // no qualifier. "Relish Cafe Equipment" and "Be Hai Que Nha Restaurant
  // Improvement" both shipped as coming-soon business names on 2026-08-28.
  const purposeSuffix = names.filter((name) => (
    /\s(?:equipment|improvements?)\s*$/i.test(name) && name.trim().split(/\s+/).length >= 3
  ));
  assert.deepEqual(purposeSuffix, []);
});

test("minor remodels and single-fixture adds are not openings", () => {
  assert.equal(shouldSkip({
    business_name: "PANDA EXPREESS-MINOR REMODEL",
    site_location: "1720 STORY RD., #40, SAN JOSE",
    city: "SAN JOSE",
    record_id: "SR0881779",
  }), true);
  assert.equal(shouldSkip({
    business_name: "SUPREME DONUTS - ADD SINK",
    site_location: "1093 FOXWORTHY AVE, SAN JOSE",
    city: "SAN JOSE",
    record_id: "SR0882223",
  }), true);
});

test("operating restaurants' plan approvals are excluded by county record ID", () => {
  const records = [
    {
      business_name: "RTI - TACOS GENESIS",
      site_location: "2868 STORY RD., SAN JOSE, CA 95127",
      city: "SAN JOSE",
      record_id: "SR0886833",
    },
    {
      business_name: "RTI - MALA TOWN",
      site_location: "1350 GRANT RD., UNIT 6&7, MOUNTAIN VIEW, CA 94040",
      city: "MOUNTAIN VIEW",
      record_id: "SR0887045",
    },
    {
      business_name: "RTI HEARTH BBQ",
      site_location: "1151 S DE ANZA BL., SAN JOSE, CA 95129",
      city: "SAN JOSE",
      record_id: "SR0886680",
    },
    {
      business_name: "E-IMPERIO GAUCHO",
      site_location: "89 W EL CAMINO REAL, MOUNTAIN VIEW, CA 94040",
      city: "MOUNTAIN VIEW",
      record_id: "SR0884822",
    },
  ];
  const feed = JSON.parse(readFileSync(new URL("../../src/data/south-bay/scc-food-openings.json", import.meta.url)));
  for (const record of records) {
    assert.equal(shouldSkip(record), true, record.record_id);
    assert.equal(shouldSkip({ ...record, record_id: "different-record" }), false);
    assert.ok(!feed.comingSoon.some((row) => row.sourceId === record.record_id), record.record_id);
  }
});

test("a misspelled plan approval for a previously inspected restaurant is excluded by record ID", () => {
  const record = {
    business_name: "RTI - TORTAS AHOGADAS ATEMJAC",
    site_location: "1535 S WINCHESTER BL., SAN JOSE, CA 95128",
    city: "SAN JOSE",
    record_id: "SR0885800",
  };
  assert.equal(shouldSkip(record), true);
  assert.equal(shouldSkip({ ...record, record_id: "different-record" }), false);
});

test("an existing restaurant's kitchen upgrade is not a coming opening", () => {
  const record = {
    business_name: "RTI ZINGSTERS KITCHEN UPGRADE",
    site_location: "220B UNIVERSITY AV., PALO ALTO, CA 94301",
    city: "PALO ALTO",
    record_id: "SR0885884",
  };
  assert.equal(shouldSkip(record), true);
  assert.equal(shouldSkip({ ...record, business_name: "ZINGSTERS" }), false);
});

test("gas station mini marts stay out without excluding independent markets", () => {
  const record = {
    business_name: "E- RECO GAS & MINI MART",
    site_location: "1645 TULLY RD., SAN JOSE CA 95122",
    city: "SAN JOSE",
    record_id: "SR0876225",
  };
  assert.equal(shouldSkip(record), true);
  assert.equal(shouldSkip({ ...record, business_name: "GAS AND MINI-MART" }), true);
  assert.equal(shouldSkip({ ...record, business_name: "TULLY MINI MART" }), false);
});

test("exclude exact permit IDs for work at operating food businesses", () => {
  for (const record of [
    { record_id: "SR0884184", business_name: "E-GAO'S BBQ & CRAB MILPITAS", site_location: "1741 N MILPITAS BL.", city: "MILPITAS" },
    { record_id: "SR0886612", business_name: "RTI DANACIOUS DUMPLINGS", site_location: "650 BARBER LN.", city: "MILPITAS" },
    { record_id: "SR0886919", business_name: "RTI - HEYTEA", site_location: "1628 HOSTETTER RD., SUITE H.", city: "SAN JOSE" },
    { record_id: "SR0886857", business_name: "RTI - CREAM ADDING CREPE", site_location: "19501 STEVENS CREEK BL., #102", city: "CUPERTINO" },
    { record_id: "SR0882351", business_name: "E-CHEF ZHAO'S KITCHEN", site_location: "2180 W BAYSHORE DR., #120", city: "PALO ALTO" },
    { record_id: "SR0884058", business_name: "E-HIKALOGY CAKE AND DESSERTS", site_location: "1171 HOMESTEAD RD #120", city: "SANTA CLARA" },
    { record_id: "SR0885856", business_name: "RTI - A NEW SUNRISE CAFE", site_location: "463 BLOSSOM HILL RD.", city: "SAN JOSE" },
  ]) {
    assert.equal(shouldSkip(record), true, record.record_id);
    assert.equal(shouldSkip({ ...record, record_id: "other-permit" }), false, record.record_id);
  }
});

test("only the existing Three Sisters bar's satellite filing is excluded", () => {
  const record = {
    business_name: "THREE SISTERS BAR - PAVILION SATELITE MOBILE BAR",
    site_location: "170 W SAINT JOHN ST #141, SAN JOSE, CA 95110",
    city: "SAN JOSE",
    record_id: "SR0886984",
  };
  assert.equal(shouldSkip(record), true);
  assert.equal(shouldSkip({ ...record, record_id: "different-record" }), false);
});

test("corporate cafeterias stay out while real public venues survive", () => {
  assert.equal(shouldSkip({
    business_name: "RTI WDC-GO B007 MICRO CAFE JUNIPER ROOM",
    site_location: "5601 GREAT OAKS PY., SAN JOSE, CA 95111",
    city: "SAN JOSE",
    record_id: "SR0885756",
  }), true);
  assert.equal(shouldSkip({
    business_name: "E-555 W JAVA LEVEL 6 COFFEE CORNER",
    site_location: "555 JAVA DR., SUNNYVALE, CA 94089",
    city: "SUNNYVALE",
    record_id: "SR0881576",
  }), true);
  assert.equal(shouldSkip({
    business_name: "RTI - PINTEREST EL SOBRANTE  L3 MK",
    site_location: "285 SOBRANTE WY., SUNNYVALE, CA 94086",
    city: "SUNNYVALE",
    record_id: "SR0886479",
  }), true);
  assert.equal(shouldSkip({
    business_name: "TESLA HANOVER CAFE",
    site_location: "3000 HANOVER ST, PALO ALTO",
    city: "PALO ALTO",
    record_id: "SR0885335",
  }), true);
  assert.equal(shouldSkip({
    business_name: "RTI - CROWDSTRIKE  L6 ELEVATED COFFEE",
    site_location: "200 W WASHINGTON AV., SUNNYVALE, CA 94086",
    city: "SUNNYVALE",
    record_id: "SR0885931",
  }), true);
  assert.equal(shouldSkip({
    business_name: "RTI - QUAN THE AM TEMPLE",
    site_location: "1315 MCLAUGLIN AV., SAN JOSE, CA 95122",
    city: "SAN JOSE",
    record_id: "SR0886635",
  }), true);
  assert.equal(shouldSkip({
    business_name: "PHILZ COFFEE",
    site_location: "200 W WASHINGTON AV., SUNNYVALE, CA 94086",
    city: "SUNNYVALE",
  }), false);
  assert.equal(shouldSkip({
    business_name: "ITALIAN CELLAR SPEAKEASY-OUTDOOR PIAZZA SATELLITE BAR",
    site_location: "323 SHARKS WAY, SAN JOSE",
    city: "SAN JOSE",
    record_id: "SR0885404",
  }), false);
});
