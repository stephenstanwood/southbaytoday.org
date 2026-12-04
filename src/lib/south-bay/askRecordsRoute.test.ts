import assert from "node:assert/strict";
import test from "node:test";
import type { APIContext } from "astro";
import { POST } from "../../pages/api/south-bay/ask-records";

const housingRecord = {
  id: 1,
  city: "San Jose",
  date: "2026-12-01",
  meetingType: "City Council",
  topic: "Housing",
  title: "Housing program funding",
  excerpt: "The agenda lists funding for the city's affordable housing program.",
};

function ask(query: string) {
  return POST({
    clientAddress: "test-ask-records",
    request: new Request("https://southbaytoday.org/api/south-bay/ask-records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city: "san-jose", query }),
    }),
  } as APIContext);
}

test("Ask the Records retries after the upstream fails instead of caching an empty answer", async (t) => {
  let failed = true;
  t.mock.method(globalThis, "fetch", async (input: Parameters<typeof fetch>[0]) => {
    const url = new URL(String(input));
    assert.equal(url.hostname, "www.stoa.works");
    assert.equal(url.searchParams.get("city"), "San Jose");
    if (failed) return new Response("unavailable", { status: 503 });
    return Response.json({ records: [housingRecord] });
  });

  const unavailable = await ask("San José housing");
  assert.equal(unavailable.status, 503);
  assert.match((await unavailable.json()).error, /temporarily unavailable/);

  failed = false;
  const recovered = await ask("San José housing");
  assert.equal(recovered.status, 200);
  const body = await recovered.json();
  assert.equal(body.totalRecords, 1);
  assert.equal(body.citations[0].title, housingRecord.title);
});

test("a malformed or incomplete search is unavailable when it has no usable records", async (t) => {
  t.mock.method(globalThis, "fetch", async (input: Parameters<typeof fetch>[0]) => (
    new URL(String(input)).searchParams.get("q") === "happy housing"
      ? Response.json({ records: [] })
      : Response.json({ error: "upstream unavailable", records: [] })
  ));
  const response = await ask("happy housing");
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /temporarily unavailable/);
});

test("partial records remain visible and the next search can fill in missing results", async (t) => {
  let failed = true;
  t.mock.method(globalThis, "fetch", async (input: Parameters<typeof fetch>[0]) => {
    const query = new URL(String(input)).searchParams.get("q");
    if (query === "residential") {
      if (failed) throw new DOMException("timed out", "TimeoutError");
      return Response.json({ records: [{ ...housingRecord, id: 2, title: "Residential development" }] });
    }
    return Response.json({ records: [housingRecord] });
  });

  const partial = await ask("query about housing");
  assert.equal(partial.status, 200);
  assert.equal((await partial.json()).totalRecords, 1);
  failed = false;
  const complete = await ask("query about housing");
  assert.equal(complete.status, 200);
  assert.equal((await complete.json()).totalRecords, 2);
});

test("a healthy search with no matches still returns a 200 empty result", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ records: [] }));
  const response = await ask("nonexistent subject");
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.totalRecords, 0);
  assert.match(body.answer, /couldn't find matching records/);
  assert.deepEqual(body.citations, []);
});
