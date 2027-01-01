import assert from "node:assert/strict";
import test from "node:test";
import { fetchJazzOnThePlazzEvents } from "../generate-events.mjs";

const HOME = "https://jazzontheplazz.com/";
const SEASON_2026 = HOME + "2026-concerts/";
const SEASON_2027 = HOME + "2027-concerts-2/";
const archiveLink = `<a href="${SEASON_2026}">2026 Concerts</a>`;
const currentLink = "<a href='/2027-concerts-2/'>2027 Concerts</a>";
const homepage = (links) =>
  `<title>Jazz On The Plazz | Produced by Los Gatos Music &amp; Arts</title>${links}`;
const schedule = (year) => `
  <p>Summer Concerts ${year}</p>
  <h3>June 2nd</h3><h3>River Street Quartet</h3>
  <p>Outdoor jazz.</p>
  <h4>July 21st</h4><h3>Orchard Swing Ensemble<br />Season Finale</h3>
  <p>Live swing music.</p>
`;

function mockPages(pages) {
  const requested = [];
  const fetchImpl = async (url) => {
    requested.push(String(url));
    assert.ok(Object.hasOwn(pages, String(url)), `Unexpected Jazz on the Plazz URL: ${url}`);
    const page = pages[String(url)];
    return typeof page === "string" ? new Response(page) : page;
  };
  return { fetchImpl, requested };
}

test("Jazz on the Plazz follows the Pacific date at New Year and leaves an unpublished season empty", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-01T07:59:59Z") });
  const { fetchImpl, requested } = mockPages({
    [HOME]: homepage(archiveLink),
    [SEASON_2026]: schedule(2026),
  });

  assert.deepEqual(await fetchJazzOnThePlazzEvents({ fetchImpl }), []);
  assert.deepEqual(requested, [HOME, SEASON_2026]);

  t.mock.timers.setTime(Date.parse("2027-01-01T08:00:00Z"));
  assert.deepEqual(await fetchJazzOnThePlazzEvents({ fetchImpl }), []);
  assert.deepEqual(requested, [HOME, SEASON_2026, HOME]);
});

test("Jazz on the Plazz imports upcoming dates from the advertised season URL", async () => {
  const { fetchImpl, requested } = mockPages({
    [HOME]: homepage(archiveLink + currentLink + currentLink),
    [SEASON_2027]: schedule(2027),
  });

  const events = await fetchJazzOnThePlazzEvents({ today: "2027-07-01", fetchImpl });
  assert.deepEqual(requested, [HOME, SEASON_2027]);
  assert.deepEqual(events.map(({ id, title, date, url }) => ({ id, title, date, url })), [{
    id: "los-gatos-jazz-on-the-plazz-2027-07-21",
    title: "Jazz on the Plazz - Orchard Swing Ensemble",
    date: "2027-07-21",
    url: SEASON_2027,
  }]);
});

test("Jazz on the Plazz reports failures reading the homepage or a published season", async (t) => {
  const cases = [
    ["homepage HTTP failure", { [HOME]: new Response("", { status: 404 }) }, /404/],
    ["homepage error template with archive links", {
      [HOME]: `<title>404 Not Found | Jazz On The Plazz</title>${archiveLink}`,
    }, /unrecognized Jazz on the Plazz homepage/],
    ["unrecognized season navigation", { [HOME]: homepage("<nav></nav>") }, /no recognizable season links/],
    ["published season HTTP failure", {
      [HOME]: homepage(archiveLink + currentLink),
      [SEASON_2027]: new Response("", { status: 404 }),
    }, /404/],
    ["published season parser failure", {
      [HOME]: homepage(archiveLink + currentLink),
      [SEASON_2027]: "<p>Summer Concerts 2027</p><div>Changed layout</div>",
    }, /no recognizable concerts for 2027/],
    ["published link redirecting to the old season", {
      [HOME]: homepage(archiveLink + currentLink),
      [SEASON_2027]: schedule(2026),
    }, /no recognizable concerts for 2027/],
  ];

  for (const [name, pages, expectedError] of cases) {
    await t.test(name, async () => {
      const { fetchImpl } = mockPages(pages);
      await assert.rejects(fetchJazzOnThePlazzEvents({ today: "2027-01-01", fetchImpl }), expectedError);
    });
  }
});
