import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fingerprint, resolveEventImages } from "../../src/lib/south-bay/eventImages.mjs";
import { eventPhotoSources, eventStockPhoto, eventStockPhotoProblem, isRetiredEventPhoto, stockPhotoByUrl } from "../../src/lib/south-bay/eventStockPhotos.mjs";
import { eventThumbnailUrl } from "../../src/lib/south-bay/eventThumbnail.mjs";
import { normalizeAbsoluteHttpUrl } from "../../src/lib/south-bay/httpUrl.mjs";
import published from "../../src/data/south-bay/upcoming-events.json" with { type: "json" };
import photos from "../../src/data/south-bay/event-stock-photos.json" with { type: "json" };

const crowd = "https://images.unsplash.com/photo-1770732165218-aaaf6c5f320d?w=240";
const library = { title: "Cambrian Branch Teens Reach Meeting", venue: "Cambrian Library", category: "community" };
const unknown = { title: "Community Day", category: "community" };

test("stock illustrates the activity first, then the setting, and a broad category alone gets no photo", () => {
  for (const [subject, event] of [
    ["books", library],
    ["books", { title: "Family Storytime", category: "family" }],
    ["books", { title: "Friends Book Sale", category: "market" }],
    ["boardGames", { ...library, title: "Board Games" }],
    ["yarn", { ...library, title: "Yarn Lab" }],
    ["chess", { ...library, title: "After School Club", description: "Learn chess with other beginners." }],
    ["markets", { title: "Saturday Farmers’ Market", category: "food" }],
    ["lights", { title: "Holiday Tree Lighting", category: "community" }],
    ["gallery", { title: "South First Fridays #ArtwalkSJ", description: "Monthly art walk with galleries open late and special programming." }],
    ["gallery", { title: "500 Years of Prints from the Humanities Art Collection", venue: "King Library" }],
    ["gallery", { title: "Renewal", venue: "King Library, DiNapoli Gallery" }],
    ["technology", { title: "Introduction to Programming", venue: "Cambrian Library" }],
  ]) {
    assert.ok(photos[subject].includes(eventStockPhoto(event)), event.title);
  }
  assert.equal(eventStockPhoto(unknown), null);
  assert.equal(eventStockPhoto({ ...unknown, description: "Special programming all weekend." }), null);
  assert.equal(eventStockPhoto({ ...unknown, category: "family" }), null);
  assert.deepEqual(eventStockPhoto(library), eventStockPhoto({ ...library, id: "next", date: "2027-01-01" }));
});

test("the San José Museum of Art naturalist tour uses gallery stock", () => {
  const title = "Walk with a Naturalist";
  const trail = eventStockPhoto({ title, venue: "Rancho San Antonio Preserve" });
  const museum = { title, venue: "San José Museum of Art", city: "san-jose" };
  const gallery = eventStockPhoto(museum);

  assert.ok(photos.trails.includes(trail));
  assert.ok(photos.gallery.includes(gallery));
  assert.equal(eventStockPhotoProblem({ ...museum, image: trail.image }), "stock photo does not match the activity or setting");
  assert.deepEqual(eventPhotoSources({ ...museum, image: trail.image }, null), [gallery.image]);
});

test("Rose Garden Library branch names do not select gardening stock", () => {
  const venue = "Rose Garden Library";
  const title = "Drop-in Teens Reach Volunteering";
  for (const event of [
    { title, venue, description: "New volunteers can get in-person experience at Rose Garden Library." },
    { title, venue, description: "Come to Rose Garden to get some in-person volunteering experience!" },
    { title: "Rose Garden Teens Reach Meeting", venue },
  ]) {
    const bookPhoto = eventStockPhoto(event);
    assert.ok(photos.books.includes(bookPhoto), event.description ?? event.title);
    assert.equal(eventStockPhotoProblem({ ...event, image: photos.gardening[0].image }), "stock photo does not match the activity or setting");
    assert.equal(eventStockPhotoProblem({ ...event, image: bookPhoto.image }), null);
  }

  const gardenEvent = {
    title: "Volunteer Hour",
    venue,
    description: "Meet at Rose Garden Library to help with planting and garden maintenance.",
  };
  const gardenPhoto = eventStockPhoto(gardenEvent);
  assert.ok(photos.gardening.includes(gardenPhoto));
  assert.equal(eventStockPhotoProblem({ ...gardenEvent, image: gardenPhoto.image }), null);
});

test("listings and saved day plans keep real sources first and drop old category photos of any crop", () => {
  const actual = "https://images.unsplash.com/photo-organizer-supplied?w=200";
  const ref = "/api/place-photo?ref=venue";
  const books = eventStockPhoto(library);
  const card = { name: library.title, venue: library.venue, source: "event", category: "events" };
  assert.deepEqual(eventPhotoSources({ ...card, image: crowd }, ref), [ref, books.image]);
  assert.deepEqual(eventPhotoSources({ ...card, image: actual }, ref), [actual, ref, books.image]);
  assert.deepEqual(eventPhotoSources({ ...card, image: books.image }, null), [books.image]);
  const chess = { ...library, title: "Chess Club", image: books.image };
  assert.deepEqual(eventPhotoSources(chess, null), [eventStockPhoto(chess).image]);
  assert.deepEqual(eventPhotoSources({ ...unknown, image: crowd }, null), []);
  assert.equal(stockPhotoByUrl(actual), null);
  assert.equal(stockPhotoByUrl(books.image.split("?")[0]).photographer, books.photographer);
});

test("the published calendar contains only relevant stock photos", () => {
  const failures = published.events.flatMap(event => {
    const issue = eventStockPhotoProblem(event);
    return issue ? [[event.title, issue]] : [];
  });
  assert.deepEqual(failures, []);
});

test("archived events and saved default plans cannot republish a retired category photo", () => {
  const read = name => JSON.parse(readFileSync(new URL(`../../src/data/south-bay/${name}.json`, import.meta.url), "utf8"));
  const records = [
    ...read("events-archive").events,
    ...read("events-retired").entries.map(entry => entry.event),
    ...Object.values(read("default-plans").plans).flatMap(plan => plan.cards),
  ];
  assert.deepEqual(records.filter(record => isRetiredEventPhoto(record?.image)).map(record => record.title || record.name), []);
});

test("a refresh upgrades carried stock, respects event artwork, and repeats offline", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-event-photos-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cachePath = join(dir, "cache.json");
  const source = "https://images.unsplash.com/photo-event-organizer";
  const artwork = "https://example.org/art-for-this-meeting.jpg";
  const withArt = { ...library, title: "Volunteer Night" };
  const withOg = { ...library, url: "https://example.org/event" };
  writeFileSync(cachePath, JSON.stringify({
    byUrl: { [withOg.url]: { image: source } },
    byFingerprint: { [fingerprint(withArt)]: { image: artwork } },
    byCategory: { community: { image: crowd } },
  }));
  const events = [
    { ...library, image: crowd }, { ...unknown, image: crowd },
    { ...library, image: crowd, photoRef: "real-venue" },
    { ...library, image: source }, { ...withArt, image: crowd }, { ...withOg, image: crowd },
    { ...library, title: "Chess Club", image: eventStockPhoto(library).image },
  ];
  const opts = { cachePath, enableRecraft: false };
  const before = structuredClone(events);
  const preview = await resolveEventImages(events, { ...opts, dryRun: true });
  assert.deepEqual(events, before);
  assert.deepEqual(await resolveEventImages(events, opts), preview);
  assert.equal(events[0].image, eventStockPhoto(library).image);
  assert.equal(events[1].image, null);
  assert.equal(events[2].image, null);
  assert.equal(events[2].photoRef, "real-venue");
  assert.equal(events[3].image, source);
  assert.equal(events[4].image, artwork);
  assert.equal(events[5].image, source);
  assert.ok(photos.chess.some(p => p.image === events[6].image));
  const resolved = structuredClone(events);
  await resolveEventImages(events, opts);
  assert.deepEqual(events, resolved);
});

test("a refresh keeps Drupal event photos and still drops placeholder filenames", async () => {
  const upload = "https://www.sanjose.org/sites/default/files";
  const photos = [
    `${upload}/gingerbread-square_7E35C90A-98EF-40E4-2680651C991EA247_7e365362-9f92-661e-424f48f20fb2ab49.png`,
    `${upload}/styles/listing_detail_image/public/holiday-tea-square_7E07C13C-0D75-325C-4D57FD8380D1522C_7e083ab9-c961-5569-dc44c85a623d74a0.png.webp?itok=FJz4l4tn`,
    `${upload}/default-image.png`,
  ];
  const stats = await resolveEventImages(photos.map((image) => ({ image })), {
    dryRun: true,
    enableRecraft: false,
  });
  assert.equal(stats.preexisting, 2);
  assert.equal(stats.prevalidated_dropped, 1);
});

const zoomRegistration = "https://scu.zoom.us/meeting/register/example";
const malformedZoomImage = "https://scu.zoom.usnull/";
const scuWorkshop = { title: "Find it @ SCU Libraries", venue: "Online", city: "santa-clara", virtual: true };

test("Zoom registration stays valid and both event photo sizes skip a malformed stored image", () => {
  assert.equal(normalizeAbsoluteHttpUrl(zoomRegistration), zoomRegistration);
  const validArtwork = "https://scu.zoom.us/media/library-workshop.jpg";
  const stock = eventStockPhoto(scuWorkshop).image;

  for (const thumbnail of [false, true]) {
    const fallback = thumbnail ? eventThumbnailUrl(stock) : stock;
    assert.deepEqual(eventPhotoSources({ ...scuWorkshop, image: malformedZoomImage }, null, { thumbnail }), [fallback]);
    assert.deepEqual(eventPhotoSources({ ...scuWorkshop, image: validArtwork }, null, { thumbnail }), [validArtwork, fallback]);
  }
});

test("a refresh replaces malformed saved and cached Zoom images without fetching them", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-event-photos-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cachePath = join(dir, "cache.json");
  const cached = { ...scuWorkshop, url: zoomRegistration };
  const withSavedImage = { ...scuWorkshop, image: malformedZoomImage };
  const validArtwork = "https://example.org/news/library-workshop.jpg";
  const validCacheKey = "https://example.org/events/library-workshop";
  const withValidCache = { ...scuWorkshop, url: validCacheKey };
  writeFileSync(cachePath, JSON.stringify({
    byUrl: {
      [zoomRegistration]: { image: malformedZoomImage },
      [validCacheKey]: { image: validArtwork },
    },
    byFingerprint: { [fingerprint(scuWorkshop)]: { image: malformedZoomImage } },
  }));
  const fetchMock = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 404 }));
  const events = [cached, withSavedImage, withValidCache];
  const options = { cachePath, enableRecraft: false };
  const stats = await resolveEventImages(events, options);
  const stock = eventStockPhoto(scuWorkshop).image;

  assert.deepEqual(events.map(event => event.image), [stock, stock, validArtwork]);
  assert.equal(stats.prevalidated_dropped, 1);
  assert.equal(stats.tier2_rejected, 1);
  assert.equal(stats.tier2_cached, 1);
  const cache = JSON.parse(readFileSync(cachePath, "utf8"));
  assert.equal(cache.byUrl[zoomRegistration].image, null);
  assert.equal(cache.byUrl[zoomRegistration].rejected, malformedZoomImage);
  assert.equal(cache.byUrl[validCacheKey].image, validArtwork);

  await resolveEventImages(events, options);
  assert.deepEqual(events.map(event => event.image), [stock, stock, validArtwork]);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("a fresh malformed Zoom OG image is rejected before any image request, while valid artwork is cached", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sbt-event-photos-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cachePath = join(dir, "cache.json");
  const validPage = "https://example.org/events/library-workshop";
  const validArtwork = "https://example.org/images/library-workshop.jpg";
  const artworkByPage = new Map([[zoomRegistration, malformedZoomImage], [validPage, validArtwork]]);
  const fetchMock = t.mock.method(globalThis, "fetch", async (url) => {
    if (artworkByPage.has(url)) return new Response(`<meta property="og:image" content="${artworkByPage.get(url)}">`);
    return new Response(null, { headers: { "content-type": "image/jpeg", "content-length": "6000" } });
  });
  const events = [{ ...scuWorkshop, url: zoomRegistration }, { ...scuWorkshop, url: validPage }];
  const stats = await resolveEventImages(events, { cachePath, enableRecraft: false, concurrency: 1 });

  assert.deepEqual(fetchMock.mock.calls.map(call => call.arguments[0]), [zoomRegistration, validPage, validArtwork]);
  assert.deepEqual(events.map(event => event.image), [eventStockPhoto(scuWorkshop).image, validArtwork]);
  assert.equal(stats.tier2_rejected, 1);
  assert.equal(stats.tier2_fetched, 1);
  const cache = JSON.parse(readFileSync(cachePath, "utf8"));
  assert.equal(cache.byUrl[zoomRegistration].image, null);
  assert.equal(cache.byUrl[zoomRegistration].rejected, malformedZoomImage);
  assert.equal(cache.byUrl[validPage].image, validArtwork);
});
