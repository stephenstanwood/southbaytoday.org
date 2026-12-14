import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { APOD_ARCHIVE, parseApodArchive, parseApodArticle, validateApodItems } from "./lib/apod.mjs";
import { generateApod } from "./generate-apod.mjs";

const fixture = name => readFileSync(new URL(`./fixtures/apod/${name}`, import.meta.url), "utf8");
const archive = fixture("archive.html");
const entries = parseApodArchive(archive);
const byDate = date => entries.find(entry => entry.date === date);
const rollover = fixture("rollover.html"), image = fixture("image.html"), video = fixture("video.html");
const latest = parseApodArticle(rollover, byDate("2026-10-21"));
const older = parseApodArticle(image, byDate("2026-10-17"));
const hubbleEntry = {
  date: "2026-11-11",
  title: "NGC 4449: Small Galaxy, Big Impact",
  sourceUrl: "https://science.nasa.gov/image-article/apod-2026-november-11-ngc-4449-small-galaxy-big-impact/",
};
const webbEntry = {
  date: "2026-11-16",
  title: "NGC 7129: Star Formation with Jets from Webb",
  sourceUrl: "https://science.nasa.gov/image-article/apod-2026-november-16-ngc-7129-star-formation-with-jets-from-webb/",
};
const generic = '<html><title>NASA Science</title><main><img src="https://science.nasa.gov/wp-content/themes/nasa-child/assets/images/nasa-logo@2x.png"></main></html>';
const selected = archive.replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, tag => /apod-2026-october-(21|18|17)-/.test(tag) ? tag : "");
const responses = new Map([[APOD_ARCHIVE, selected], [byDate("2026-10-21").sourceUrl, rollover],
  [byDate("2026-10-18").sourceUrl, video], [byDate("2026-10-17").sourceUrl, image]]);
const htmlResponse = body => new Response(body, { headers: { "content-type": "text/html; charset=UTF-8" } });

test("NASA's archive supplies 15 real dates, permalinks and titles, ordered newest first", () => {
  assert.equal(entries.length, 15);
  assert.equal(entries[0].date, "2026-10-21");
  assert.equal(entries.at(-1).date, "2026-10-07");
  assert.equal(entries[0].title, "New Ghosts Revealed in Cassiopeia");
  assert.equal(parseApodArchive(archive, { startDate: "2026-10-20", endDate: "2026-10-21" }).length, 2);
  assert.throws(() => parseApodArchive(archive.replace("apod-2026-october-21-", "apod-2026-october-22-")), /label\/permalink/);
  assert.throws(() => parseApodArchive(archive.replace("https://science.nasa.gov/image-article/", "https://example.com/image-article/")), /permalink/);
});

test("NASA's mixed hyphen and slash permalinks keep their exact URLs and archive dates", () => {
  const mixed = fixture("archive-mixed-permalinks.html");
  const parsed = parseApodArchive(mixed);
  assert.deepEqual(parsed.map(({ date, sourceUrl }) => ({ date, sourceUrl })), [
    { date: "2026-10-27", sourceUrl: "https://science.nasa.gov/image-article/apod-2026-october-27-noctilucent-clouds-over-sweden/" },
    { date: "2026-10-26", sourceUrl: "https://science.nasa.gov/image-article/apod/2026-october-26-m42-the-great-nebula-in-orion/" },
  ]);
  for (const day of ["27", "26"]) {
    assert.throws(() => parseApodArchive(mixed.replace(`APOD: 2026 October ${day}`, "APOD: 2026 October 25")), /label\/permalink/);
  }
});

test("December 14 keeps NASA's nested APOD link exactly as listed", () => {
  const sourceUrl = "https://science.nasa.gov/image-article/apod/apod-2026-december-14-wings-of-the-seagull-nebula/";
  const listing = `<main><a href="${sourceUrl}" class="hds-content-item-heading">
    <div class="hds-a11y-heading-22">APOD: 2026 December 14 &#8211; Wings of the Seagull Nebula</div>
  </a></main>`;
  assert.deepEqual(parseApodArchive(listing), [
    { date: "2026-12-14", title: "Wings of the Seagull Nebula", sourceUrl },
  ]);
  assert.throws(() => parseApodArchive(listing.replace("december-14-", "december-15-")), /label\/permalink/);
  assert.throws(() => parseApodArchive(listing.replace("nebula/", "nebula/other/")), /permalink/);
  for (const prefix of ["apod/apod/", "apod/apod/apod-", "apod/other-", "apod-apod-"]) {
    assert.throws(() => parseApodArchive(listing.replace("apod/apod-", prefix)), /permalink/);
  }
});

for (const prefix of ["apod-", "apod/", "apod/apod-"]) {
  test(`${prefix} permalinks preserve canonical, origin, query/hash and date guards`, () => {
    const entry = { ...entries[0], sourceUrl: entries[0].sourceUrl.replace("/apod-", `/${prefix}`) };
    const html = rollover.replaceAll(entries[0].sourceUrl, entry.sourceUrl);
    const item = parseApodArticle(html, entry);
    assert.equal(item.sourceUrl, entry.sourceUrl);
    assert.deepEqual(validateApodItems([item]), [item]);
    assert.throws(() => validateApodItems([{ ...item, date: "2026-10-20" }]), /source\/date/);
    assert.throws(() => parseApodArticle(html.replace("October 21, 2026", "October 20, 2026"), entry), /date\/title/);
    assert.throws(() => parseApodArticle(html, { ...entry, title: "Another title" }), /date\/title/);
    const otherShape = entry.sourceUrl.replace(`/${prefix}`, prefix === "apod-" ? "/apod/" : "/apod-");
    assert.throws(() => parseApodArticle(html.replaceAll(entry.sourceUrl, otherShape), entry), /canonical/);
    for (const invalid of [entry.sourceUrl + "?ref=archive", entry.sourceUrl + "#image",
      entry.sourceUrl.replace("https:", "http:"), entry.sourceUrl.replace("science.nasa.gov", "example.com")]) {
      assert.throws(() => parseApodArticle(html, { ...entry, sourceUrl: invalid }), /permalink/);
      assert.throws(() => validateApodItems([{ ...item, sourceUrl: invalid }]), /permalink/);
    }
    for (const invalid of ["2026-notamonth-21", "2026-february-30"]) {
      assert.throws(() => validateApodItems([{ ...item, sourceUrl: entry.sourceUrl.replace("2026-october-21", invalid) }]), /month|date/);
    }
  });
}

test("real NASA rollover and ordinary image modules preserve media and attribution", () => {
  assert.match(latest.url, /IC63\.png\?w=2622&h=1751&/);
  assert.doesNotMatch(latest.url, /annoted|logo|&amp;/);
  assert.match(latest.copyright, /Louis Leroux-Géré/);
  assert.match(latest.explanation, /^Jinkies, look at all those ghosts!/);
  assert.doesNotMatch(latest.explanation, /Explanation:|Tomorrow|<|>/);
  assert.match(older.hdurl, /\/content\/dam\/science\/cds\/apod\//);
  assert.match(older.explanation, /^Put on your red\/blue glasses/);
  assert.equal(older.title, "3D 67P");
  assert.equal(parseApodArticle(video, byDate("2026-10-18")), null);
});

test("landing pages, date/title/canonical mismatches and missing featured media fail closed", () => {
  assert.throws(() => parseApodArticle(generic, entries[0]), /canonical/);
  assert.throws(() => parseApodArticle(rollover.replace(/October 21, 2026/g, "October 20, 2026"), entries[0]), /date\/title/);
  assert.throws(() => parseApodArticle(rollover.replace("New Ghosts Revealed", "Different Ghosts Revealed"), entries[0]), /date\/title/);
  assert.throws(() => parseApodArticle(rollover.replace('rel="canonical"', 'rel="alternate"'), entries[0]), /canonical/);
  // A footer logo must not replace a missing featured image, even on a valid article.
  const noImage = rollover.replace(/<img\b[^>]*>/g, "").replace("</main>", `</main><footer>${generic}</footer>`);
  assert.throws(() => parseApodArticle(noImage, entries[0]), /image URL/);
});

test("December 10 requires the archive's exact document title and the canonical Roman heading", () => {
  const entry = {
    date: "2026-12-10", title: "Toward the Galactic Center Roman",
    sourceUrl: "https://science.nasa.gov/image-article/apod-2026-december-10-toward-the-galactic-center-with-roman/",
  };
  const title = "Toward the Galactic Center with Roman";
  const documentTitle = `<title>APOD: 2026 December 10 - ${entry.title} - NASA Science</title>`;
  const html = `<head>${documentTitle}<link rel="canonical" href="${entry.sourceUrl}" /></head>
    <main><div class="hds-media-detail-hero">Astronomy Picture of the Day
    <div class="media-detail-hero__media"><img src="https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/STScI-01M91239P2E7R443PXVB8R7Y3H.jpg"></div>
    <h1>${title}</h1><p class="media-detail-hero__description">Explanation: ${"A sample description of the Roman image. ".repeat(3)}</p>
    <table><tr><th>Date</th><td>December 10, 2026</td></tr><tr><th>Credit</th><td>Image: NASA, STScI, Caltech/IPAC</td></tr></table></div></main>`;
  const item = parseApodArticle(html, entry);
  assert.equal(item.title, title);
  assert.equal(item.sourceUrl, entry.sourceUrl);
  assert.equal(item.copyright, "Image: NASA, STScI, Caltech/IPAC");
  for (const invalid of [html.replace(documentTitle, ""), html.replace(entry.title, title),
    html.replace(title, "Toward the Galactic Center with Webb"), html.replace("December 10, 2026", "December 9, 2026")]) {
    assert.throws(() => parseApodArticle(invalid, entry), /date\/title/);
  }
  const other = entry.sourceUrl.replace("with-roman", "roman");
  assert.throws(() => parseApodArticle(html.replace(entry.sourceUrl, other), { ...entry, sourceUrl: other }), /date\/title/);
  assert.throws(() => parseApodArticle(html, { ...entry, title: "Toward the Galactic Center" }), /date\/title/);
});

test("NASA's November 11 APOD uses a Hubble galaxy asset in both sizes", () => {
  const item = parseApodArticle(fixture("hubble-galaxy.html"), hubbleEntry);
  assert.equal(item.date, hubbleEntry.date);
  assert.equal(item.title, hubbleEntry.title);
  assert.equal(item.sourceUrl, hubbleEntry.sourceUrl);
  assert.equal(item.url, "https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/galaxies/irregular/NGC%204449.jpg?w=2048&h=1320&fit=clip&crop=faces%2Cfocalpoint");
  assert.equal(item.hdurl, "https://assets.science.nasa.gov/content/dam/science/missions/hubble/galaxies/irregular/NGC%204449.jpg");
  assert.throws(() => validateApodItems([
    { ...item, hdurl: item.url }, { ...older, url: item.hdurl },
  ]), /Repeated NASA APOD image/);
});

test("Hubble assets require a dated APOD permalink and a trusted image path", () => {
  const html = fixture("hubble-galaxy.html");
  const item = parseApodArticle(html, hubbleEntry);
  assert.throws(() => validateApodItems([{ ...item, sourceUrl: undefined }]), /Generic or non-APOD/);
  assert.throws(() => validateApodItems([{ ...item, sourceUrl: item.sourceUrl.replace("november-11-", "november-10-") }]), /source\/date/);
  for (const invalid of [
    item.url.replace("https:", "http:"),
    item.url.replace("assets.science.nasa.gov", "assets.science.nasa.gov.example.com"),
    item.url.replace("assets.science.nasa.gov", "apod.nasa.gov"),
    "https://assets.science.nasa.gov/content/dam/science/images/banner.jpg",
    item.url.replace("NGC%204449.jpg", "nasa-logo.png"),
  ]) {
    assert.throws(() => validateApodItems([{ ...item, url: invalid }]), /Generic or non-APOD/);
  }
});

test("NASA's November 16 featured Webb image preserves both URL forms", () => {
  const item = parseApodArticle(fixture("webb-science.html"), webbEntry);
  assert.equal(item.date, webbEntry.date);
  assert.equal(item.title, webbEntry.title);
  assert.equal(item.sourceUrl, webbEntry.sourceUrl);
  assert.equal(item.url, "https://assets.science.nasa.gov/dynamicimage/assets/science/missions/webb/science/2026/10/weic2620a.jpg?w=1280&h=1194&fit=clip");
  assert.equal(item.hdurl, "https://assets.science.nasa.gov/content/dam/science/missions/webb/science/2026/10/weic2620a.jpg");
  assert.match(item.copyright, /NASA, ESA, CSA, STScI, JWST/);
  assert.throws(() => validateApodItems([
    { ...item, hdurl: item.url }, { ...older, url: item.hdurl },
  ]), /Repeated NASA APOD image/);
});

test("Webb assets require the exact dated APOD article and trusted featured image paths", () => {
  const html = fixture("webb-science.html");
  const item = parseApodArticle(html, webbEntry);
  assert.throws(() => parseApodArticle(html.replace('rel="canonical"', 'rel="alternate"'), webbEntry), /canonical/);
  assert.throws(() => parseApodArticle(html.replace("November 16, 2026", "November 15, 2026"), webbEntry), /date\/title/);
  assert.throws(() => parseApodArticle(html, { ...webbEntry, title: "A Different Webb Image" }), /date\/title/);
  const related = html.replace('<div class="media-detail-hero__media">', '<div class="media-detail-hero__media"></div><div class="related-story">');
  assert.throws(() => parseApodArticle(related, webbEntry), /Missing or invalid NASA APOD image URL/);
  assert.throws(() => validateApodItems([{ ...item, sourceUrl: undefined }]), /Generic or non-APOD/);
  assert.throws(() => validateApodItems([{ ...item, sourceUrl: item.sourceUrl.replace("november-16-", "november-15-") }]), /source\/date/);
  for (const invalid of [
    item.url.replace("https:", "http:"),
    item.url.replace("assets.science.nasa.gov", "assets.science.nasa.gov.example.com"),
    item.url.replace("assets.science.nasa.gov", "apod.nasa.gov"),
    item.url.replace("/webb/science/", "/webb/images/"),
    item.url.replace("/2026/10/", "/2026/13/"),
    item.url.replace("weic2620a.jpg", "nasa-logo.png"),
    item.hdurl.replace("weic2620a.jpg", "weic2620a.pdf"),
  ]) {
    assert.throws(() => validateApodItems([{ ...item, url: invalid }]), /Generic or non-APOD/);
  }
});

test("NASA's space and nonbreaking-space teaser labels never enter explanation text", () => {
  for (const label of ["<strong>Tomorrow's picture: </strong>", "<strong>Tomorrow's picture: </strong>",
    "<strong>Tomorrow's picture:&nbsp;</strong>", '<strong class="label">Tomorrow&#039;s picture: </strong>',
    "<strong>Tomorrow’s picture: </strong>"]) {
    const parsed = parseApodArticle(rollover.replace("<strong>Tomorrow's picture:</strong>", label), entries[0]);
    assert.equal(parsed.explanation, latest.explanation);
    assert.doesNotMatch(parsed.explanation, /Tomorrow|source teaser/);
  }
  assert.throws(() => validateApodItems([{ ...latest, explanation: latest.explanation + " Tomorrow's picture: open space" }]), /unparsed/);
});

test("the exact rejected 12-row committed artifact cannot pass semantic validation", () => {
  const invalid = JSON.parse(fixture("invalid-baseline.json"));
  assert.equal(invalid.items.length, 12);
  assert.equal(new Set(invalid.items.map(item => item.date)).size, 12);
  assert.deepEqual([...new Set(invalid.items.map(item => item.title))], ["NASA Science"]);
  assert.equal(new Set(invalid.items.map(item => item.explanation)).size, 1);
  assert.throws(() => validateApodItems(invalid.items), /Generic or repeated/);
});

test("independent title, explanation, image and date checks catch plausible repetition", () => {
  validateApodItems([latest, older]);
  for (const [field, pattern] of [["title", /title/], ["explanation", /explanation/], ["url", /image/], ["hdurl", /image/], ["date", /date/]]) {
    assert.throws(() => validateApodItems([latest, { ...older, [field]: latest[field] }]), pattern);
  }
  assert.throws(() => validateApodItems([latest, { ...older, url: latest.url.replace("w=2622", "w=100") }]), /Repeated.*image/);
  assert.throws(() => validateApodItems([{ ...latest, url: "https://science.nasa.gov/wp-content/themes/nasa-child/assets/images/nasa-logo@2x.png" }]), /Generic or non-APOD/);
  assert.throws(() => validateApodItems([{ ...latest, date: "2026-02-30" }]), /date/);
  assert.throws(() => validateApodItems([{ ...latest, date: "2026-10-20" }]), /source\/date/);
  assert.throws(() => validateApodItems([older, latest]), /date/);
  assert.throws(() => validateApodItems([]), /Expected/);
});

test("the generator writes only verified images, uses Eastern dates, and keeps source links", async t => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-apod-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const outPath = join(dir, "apod.json"), requests = [];
  const result = await generateApod({ outPath, now: new Date("2026-10-22T01:00:00Z"), report() {}, pause: async ms => assert.equal(ms, 1_000),
    fetchImpl: async (url, options) => { requests.push(url); assert.equal(options.redirect, "error"); assert(responses.has(url)); return htmlResponse(responses.get(url)); } });
  assert.deepEqual(result.items.map(item => item.date), ["2026-10-21", "2026-10-17"]);
  assert.deepEqual(JSON.parse(readFileSync(outPath, "utf8")), result);
  assert.equal(result.items[0].sourceUrl, entries[0].sourceUrl);
  assert.equal(requests.length, 4);
});

test("NASA's republished December 5 image requires a matching archive listing and canonical article", async t => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-apod-republished-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const outPath = join(dir, "apod.json");
  const sourceUrl = "https://science.nasa.gov/image-article/apod-2011-october-8-messengers-first-day-2/";
  const archiveHtml = fixture("archive-republished.html");
  const articleHtml = fixture("messenger-first-day.html");
  let articlePage = articleHtml;
  const options = { outPath, now: new Date("2026-12-05T05:49:00Z"), report() {}, pause: async () => {},
    fetchImpl: async (url, fetchOptions) => {
      assert.equal(fetchOptions.redirect, "error");
      if (url === APOD_ARCHIVE) return htmlResponse(archiveHtml);
      assert.equal(url, sourceUrl);
      return htmlResponse(articlePage);
    } };

  const result = await generateApod(options);
  const [item] = result.items;
  assert.equal(item.date, "2026-12-05");
  assert.equal(item.title, "MESSENGER's First Day");
  assert.equal(item.sourceUrl, sourceUrl);
  assert.equal(item.copyright, "NASA/JHU APL/CIW");
  assert.equal(item.url, "https://assets.science.nasa.gov/dynamicimage/assets/science/cds/apod/apod/2026/december/mercuryMonoColorMap_messenger.jpg?w=1619&h=992&fit=clip");
  assert.equal(item.hdurl, "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/mercuryMonoColorMap_messenger.jpg");
  const before = readFileSync(outPath, "utf8");
  assert.deepEqual(JSON.parse(before), result);
  validateApodItems(JSON.parse(before).items);
  for (const unverified of [
    { ...item, archiveEntry: undefined },
    { ...item, date: "2026-12-06" },
    { ...item, title: "A Different Mercury Image" },
    { ...item, sourceUrl: sourceUrl.replace("october-8-", "october-7-") },
  ]) assert.throws(() => validateApodItems([unverified]), /source\/date/);
  assert.throws(() => validateApodItems([item, { ...older, sourceUrl,
    archiveEntry: { sourceUrl, label: "APOD: 2026 October 17 – 3D 67P" },
  }]), /Repeated NASA APOD source/);

  for (const [invalid, reason] of [
    [articleHtml.replace("December 5, 2026", "October 8, 2011"), /date\/title/],
    [articleHtml.replace("s First Day</h1>", "s Other Day</h1>"), /date\/title/],
    [articleHtml.replaceAll(sourceUrl, sourceUrl.replace("october-8-", "october-7-")), /canonical/],
    [articleHtml.replace("Astronomy Picture of the Day", "Image of the Day"), /identity/],
    [articleHtml.replaceAll("mercuryMonoColorMap_messenger.jpg", "nasa-logo.jpg"), /non-APOD image/],
  ]) {
    articlePage = invalid;
    await assert.rejects(generateApod(options), reason);
    assert.equal(readFileSync(outPath, "utf8"), before);
  }
});

test("the generator fetches mixed permalink shapes verbatim and validates slash article dates", async t => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-apod-mixed-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const outPath = join(dir, "apod.json");
  const original = byDate("2026-10-17").sourceUrl;
  const slash = original.replace("/apod-", "/apod/");
  const pages = new Map(responses);
  pages.set(APOD_ARCHIVE, selected.replace(original, slash));
  pages.delete(original);
  pages.set(slash, image.replaceAll(original, slash));
  const requests = [];
  const options = { outPath, now: new Date("2026-10-21T12:00:00Z"), report() {}, pause: async () => {},
    fetchImpl: async url => { requests.push(url); assert(pages.has(url)); return htmlResponse(pages.get(url)); } };
  const result = await generateApod(options);
  assert.deepEqual(result.items.map(item => item.sourceUrl), [entries[0].sourceUrl, slash]);
  assert(requests.includes(slash));
  const before = readFileSync(outPath, "utf8");
  pages.set(slash, pages.get(slash).replace("October 17, 2026", "October 16, 2026"));
  await assert.rejects(generateApod(options), /date\/title/);
  assert.equal(readFileSync(outPath, "utf8"), before);
});

test("failed acquisition, stale sources and malformed content leave exact previous bytes intact", async t => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-apod-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const outPath = join(dir, "apod.json"), before = fixture("invalid-baseline.json");
  writeFileSync(outPath, before);
  const cases = [
    async () => htmlResponse(generic),
    async () => new Response("unavailable", { status: 503 }),
    async () => new Response("rate limited", { status: 429 }),
    async () => { throw Error("redirect rejected"); },
    async () => new Response("{}", { headers: { "content-type": "application/json" } }),
    async url => htmlResponse(url === APOD_ARCHIVE ? selected : generic),
    async url => htmlResponse(url === APOD_ARCHIVE ? selected : url === entries[0].sourceUrl ? rollover : "<main>broken</main>"),
  ];
  for (const fetchImpl of cases) {
    await assert.rejects(generateApod({ outPath, fetchImpl, now: new Date("2026-10-21T12:00:00Z"), pause: async () => {}, report() {} }));
    assert.equal(readFileSync(outPath, "utf8"), before);
  }
  await assert.rejects(generateApod({ outPath, fetchImpl: async () => htmlResponse(archive), now: new Date("2026-10-25T12:00:00Z"), report() {} }), /no current/);
  assert.equal(readFileSync(outPath, "utf8"), before);
});

test("real CLI exits nonzero and preserves bytes for the rejected baseline and landing page", t => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-apod-cli-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const output = join(dir, "apod.json"), loader = join(dir, "network.mjs");
  const before = fixture("invalid-baseline.json");
  writeFileSync(output, before);
  writeFileSync(loader, `globalThis.fetch = async () => new Response(${JSON.stringify(generic)}, { headers: { "content-type": "text/html" } });`);
  const script = fileURLToPath(new URL("./generate-apod.mjs", import.meta.url));
  for (const args of [["--check", output], ["--import", loader, script, "--output", output]]) {
    const child = spawnSync(process.execPath, args[0] === "--check" ? [script, ...args] : args, { encoding: "utf8" });
    assert.equal(child.status, 1, child.stdout + child.stderr);
    assert.equal(readFileSync(output, "utf8"), before);
  }
});

// The archive uses a curly apostrophe; the dated article uses &#039;.
// Both refer to the same October 24 image, so typographic quotes may differ.
test("NASA archive and article titles accept typographic apostrophes but reject other content", () => {
  const entry = { date: "2026-10-24", title: "Rosetta’s Selfie",
    sourceUrl: "https://science.nasa.gov/image-article/apod-2026-october-24-rosettas-selfie/" };
  const html = fixture("selfie.html");
  const item = parseApodArticle(html, entry);
  assert.equal(item.date, entry.date);
  assert.equal(item.title, "Rosetta's Selfie");
  assert.throws(() => parseApodArticle(html, { ...entry, title: "Rosetta’s Other Selfie" }), /date\/title/);
  assert.throws(() => parseApodArticle(html.replace("October 24, 2026", "October 23, 2026"), entry), /date\/title/);
});
