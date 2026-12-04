import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { COPIED, OWN, ROOT, sourceHash } from "../../photo-cache/source-files.mjs";
import { createEventThumbnailHandler } from "./eventThumbnailResponse.mjs";
import { PHOTO_CACHE_SECRET_HEADER, createPhotoCacheHandler, forwardToPhotoCache } from "./photoCache.mjs";
import { eventPhotoSources, eventStockPhoto, stockPhotoByUrl } from "./south-bay/eventStockPhotos.mjs";
import { eventThumbnailUrl } from "./south-bay/eventThumbnail.mjs";
import { rewriteNewsletterEventThumbnails } from "./south-bay/newsletterEventThumbnails.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ref = "places/another-place/photos/opaque-token";
const search = new URLSearchParams({ ref, w: "200", h: "200" }).toString();
const cacheUrl = (query = search) => `https://photos.southbaytoday.org/api/place-photo?${query}`;
const photo = async () => ({ body: new Uint8Array([1, 2, 3]), contentType: "image/jpeg", source: "google-places" });
const quiet = () => {};

test("the photo cache serves the site and refuses a miss from anyone else before any Google download", async () => {
  let loads = 0;
  const handle = createPhotoCacheHandler({ secret: "s3cret", apiKey: "k", loadPhoto: async () => { loads++; return photo(); } });
  assert.equal((await handle(new Request(cacheUrl()))).status, 403);
  assert.equal((await handle(new Request(cacheUrl(), { headers: { [PHOTO_CACHE_SECRET_HEADER]: "wrong!" } }))).status, 403);
  assert.equal(loads, 0);
  const served = await handle(new Request(cacheUrl(), { headers: { [PHOTO_CACHE_SECRET_HEADER]: "s3cret" } }));
  assert.equal(served.status, 200);
  assert.equal(served.headers.get("cache-control"), "public, max-age=86400, s-maxage=604800");
  assert.equal(loads, 1);
});

test("the photo cache takes canonical queries only, so each photo and size has one cache entry", async () => {
  const handle = createPhotoCacheHandler({ secret: "s", apiKey: "k", loadPhoto: photo });
  const headers = { [PHOTO_CACHE_SECRET_HEADER]: "s" };
  assert.equal((await handle(new Request(cacheUrl(`w=200&h=200&ref=${encodeURIComponent(ref)}`), { headers }))).status, 400);
  assert.equal((await handle(new Request(cacheUrl(`${search}&utm=x`), { headers }))).status, 400);
  assert.equal((await handle(new Request(cacheUrl(), { method: "POST", headers }))).status, 405);
});

test("without a configured secret the photo cache refuses every miss", async () => {
  const handle = createPhotoCacheHandler({ secret: "", apiKey: "k", loadPhoto: photo });
  assert.equal((await handle(new Request(cacheUrl(), { headers: { [PHOTO_CACHE_SECRET_HEADER]: "" } }))).status, 403);
});

test("the site relays settled answers with their caching and reports the cache state", async () => {
  for (const [status, cacheControl] of [
    [200, "public, max-age=86400, s-maxage=604800"],
    [404, "public, max-age=3600, s-maxage=86400"],
    [503, "no-store"],
  ]) {
    const seen = [];
    const relayed = await forwardToPhotoCache(search, {
      origin: "https://photos.southbaytoday.org/",
      secret: "s3cret",
      fetchImpl: async (url, init) => {
        seen.push({ url, init });
        return new Response("x", { status, headers: { "Cache-Control": cacheControl, "Content-Type": "image/jpeg", "X-Vercel-Cache": "HIT", "X-Other": "1" } });
      },
      log: quiet,
    });
    assert.equal(relayed.status, status);
    assert.equal(relayed.headers.get("cache-control"), cacheControl);
    assert.equal(relayed.headers.get("x-sbt-photo-cache"), "HIT");
    assert.equal(relayed.headers.get("x-other"), null, "only photo headers cross");
    assert.equal(seen[0].url, cacheUrl());
    assert.equal(seen[0].init.headers[PHOTO_CACHE_SECRET_HEADER], "s3cret");
  }
});

test("the site falls back to its own loader when the cache is unset, unreachable or refusing", async () => {
  const origin = "https://photos.southbaytoday.org";
  assert.equal(await forwardToPhotoCache(search, { origin: "", secret: "s", log: quiet }), null);
  assert.equal(await forwardToPhotoCache(search, { origin, secret: "", log: quiet }), null);
  assert.equal(await forwardToPhotoCache(search, { origin, secret: "s", fetchImpl: async () => { throw new Error("down"); }, log: quiet }), null);
  for (const status of [400, 403, 500, 502]) {
    const relayed = await forwardToPhotoCache(search, { origin, secret: "s", fetchImpl: async () => new Response("no", { status }), log: quiet });
    assert.equal(relayed, null, String(status));
  }
});

test("the photo cache project copies every local module the shared photo code imports", () => {
  const copied = new Set(COPIED.map(([source]) => source));
  for (const [source] of COPIED.filter(([source]) => source.endsWith(".mjs"))) {
    assert.ok(copied.has(source), source);
    const text = readFileSync(join(repoRoot, source), "utf8");
    for (const [, spec] of text.matchAll(/from\s+["'](\.{1,2}\/[^"']+)["']/g)) {
      const imported = relative(repoRoot, join(repoRoot, dirname(source), spec));
      assert.ok(copied.has(imported), `${source} imports ${spec}: add it to COPIED in photo-cache/source-files.mjs`);
    }
  }
  for (const file of OWN) assert.ok(readFileSync(join(ROOT, file)).length > 0, file);
  assert.match(sourceHash(), /^[0-9a-f]{64}$/);
  assert.equal(sourceHash(), sourceHash());
});

const libraryImage = "https://sjpl.bibliocommons.com/events/uploads/images/full/84d49a867c98b733d1d297bdd435f04d/SantaDale12042026(1).png";
const ticketImage = "https://s3.eu-central-1.amazonaws.com/yt-s3/b1cdd8f3-729b-41a2-9b40-b3fb130b43a3.png";
const museumImage = "https://www.cdm.org/wp-content/uploads/2026/11/sock-skating-tile.png";
const thumbnailRequest = (src, init) => new Request(`https://photos.southbaytoday.org/api/event-thumbnail?${new URLSearchParams({ src })}`, init);

test("thumbnail cards keep the event image, venue fallback and credited stock in order", () => {
  const event = { title: "Library Storytime", city: "san-jose", image: libraryImage };
  const stock = eventStockPhoto(event);
  const venue = "/api/place-photo?ref=places%2Fvenue%2Fphotos%2Fphoto&w=240&h=240";
  const [thumbnail, venueFallback, stockFallback, original] = eventPhotoSources(event, venue, { thumbnail: true });
  assert.equal(thumbnail, thumbnailRequest(libraryImage).url);
  assert.equal(venueFallback, venue);
  assert.equal(stockPhotoByUrl(stockFallback), stock);
  assert.equal(new URL(stockFallback).searchParams.get("w"), "240");
  assert.equal(new URL(stockFallback).searchParams.get("h"), "240");
  assert.equal(original, libraryImage);
  assert.deepEqual(eventPhotoSources(event, venue), [libraryImage, venue, stock.image]);
  assert.deepEqual(eventPhotoSources({ ...event, title: "Iceless Skating Rink", image: museumImage }, null, { thumbnail: true }), [thumbnailRequest(museumImage).url]);
  assert.equal(eventThumbnailUrl("https://x92cgaghviaolmmg.public.blob.vercel-storage.com/event-images/generated-280.webp"), null);
});

test("the ticket image wrapper resolves to the same allowed bucket asset", () => {
  const wrapped = `https://render.vivenu.com/image?${new URLSearchParams({ url: ticketImage, width: "1920" })}`;
  assert.equal(eventThumbnailUrl(wrapped), thumbnailRequest(ticketImage).url);
  const cdn = `https://img.evbuc.com/${encodeURIComponent("https://cdn.evbuc.com/images/123/456/1/original.20261020-190013")}?q=75`;
  const eventbrite = `https://www.eventbrite.com/_next/image?${new URLSearchParams({ url: cdn, w: "940", q: "75" })}`;
  assert.equal(eventThumbnailUrl(eventbrite), thumbnailRequest("https://cdn.evbuc.com/images/123/456/1/original.20261020-190013").url);
  assert.equal(eventThumbnailUrl(`https://render.vivenu.com/image?${new URLSearchParams({ url: "https://example.com/image.png" })}`), null);
});

test("the thumbnail handler rejects unknown sources and noncanonical URLs without fetching", async () => {
  const seen = [];
  const handle = createEventThumbnailHandler({ fetchImpl: async (url) => { seen.push(url); return new Response(null, { status: 404 }); } });
  for (const src of [
    "https://example.com/public.png",
    "http://127.0.0.1/private.png",
    libraryImage.replace("sjpl.bibliocommons.com", "sjpl.bibliocommons.com.example.org"),
    libraryImage.replace("https://", "https://guest@"),
    libraryImage.replace(".com/", ".com:8080/"),
    libraryImage.replace("SantaDale12042026(1).png", "nested%2Fimage.png"),
    `${libraryImage}?redirect=https://example.com/public.png`,
    "https://s3.eu-central-1.amazonaws.com/unrelated-bucket/image.png",
    "https://www.cdm.org/calendar/image.png",
  ]) assert.equal((await handle(thumbnailRequest(src))).status, 400, src);
  assert.equal((await handle(new Request(`${thumbnailRequest(libraryImage).url}&w=1000`))).status, 400);
  assert.equal((await handle(new Request(`${thumbnailRequest(libraryImage).url}&fit=outside`))).status, 400);
  assert.equal((await handle(thumbnailRequest(libraryImage, { method: "POST" }))).status, 405);
  assert.deepEqual(seen, []);
});

test("the thumbnail handler rechecks redirects before following them", async () => {
  const seen = [];
  const handle = createEventThumbnailHandler({ fetchImpl: async (url, init) => {
    assert.equal(init.redirect, "manual");
    seen.push(url);
    const location = url === libraryImage ? ticketImage : "https://example.com/other-image.png";
    return new Response(null, { status: 302, headers: { location } });
  } });
  assert.equal((await handle(thumbnailRequest(libraryImage))).status, 404);
  assert.deepEqual(seen, [libraryImage, ticketImage]);
});

test("the thumbnail handler fills square cards and keeps flyer proportions without upscaling", async () => {
  for (const [width, height, preserveAspect, expected] of [
    [1200, 630, false, [240, 240]],
    [1200, 630, true, [240, 126]],
    [110, 225, true, [110, 225]],
  ]) {
    const body = await sharp({ create: { width, height, channels: 4, background: "#f3456780" } }).png().toBuffer();
    let downloads = 0;
    const handle = createEventThumbnailHandler({ fetchImpl: async () => {
      downloads++;
      return new Response(body, { headers: { "Content-Type": "image/png" } });
    } });
    const url = eventThumbnailUrl(libraryImage, { preserveAspect });
    const [res, head] = await Promise.all([handle(new Request(url)), handle(new Request(url, { method: "HEAD" }))]);
    assert.equal(downloads, 1, "concurrent requests use the same work");
    assert.equal(res.status, 200);
    assert.equal(head.status, 200);
    assert.equal(head.body, null);
    assert.equal(res.headers.get("content-type"), "image/webp");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("cache-control"), "public, max-age=86400, s-maxage=604800");
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.equal(Number(res.headers.get("content-length")), bytes.length);
    const image = await sharp(bytes).metadata();
    assert.deepEqual([image.width, image.height, image.format, image.hasAlpha], [...expected, "webp", true]);
  }
});

test("the thumbnail handler drops non-raster and oversized responses and retries transient failures", async () => {
  const handle = (response) => createEventThumbnailHandler({ fetchImpl: async () => response })(thumbnailRequest(libraryImage));
  const disguisedHtml = await handle(new Response("<html>blocked</html>", { headers: { "content-type": "image/png" } }));
  assert.equal(disguisedHtml.status, 404);
  const tooBig = await handle(new Response(null, { headers: { "content-type": "image/png", "content-length": "9000000" } }));
  assert.equal(tooBig.status, 404);
  let cancelled = false;
  const bytes = new Uint8Array(1024 * 1024);
  const streamed = new ReadableStream({
    pull(controller) { controller.enqueue(bytes); },
    cancel() { cancelled = true; },
  });
  assert.equal((await handle(new Response(streamed, { headers: { "content-type": "image/png" } }))).status, 404);
  assert.equal(cancelled, true);
  assert.equal((await handle(new Response(null, { status: 403 }))).status, 404);
  const down = await handle(new Response(null, { status: 429 }));
  assert.equal(down.status, 502);
  assert.equal(down.headers.get("cache-control"), "no-store");
});

test("newsletter web rewriting changes only event-row image URLs and retains the sent URLs for fallback", () => {
  const hero = `<img src="${libraryImage}" width="564" alt="Poster">`;
  const avatar = '<img src="https://southbaytoday.org/images/sbt-newsletter-avatar.png" width="54" height="54">';
  const historical = '<img src="https://example.com/official.png" width="72" height="72">';
  const event = `<IMG width='72' alt='A > B' Src='${libraryImage}' height=72>`;
  const stock = '<img src="https://images.unsplash.com/photo-123?w=900&amp;ixid=editorial" width="72" height="72">';
  const nonImages = `<!-- ${event} --><script>const markup = ${JSON.stringify(event)};</script>`;
  const original = `<main>${hero}${avatar}${historical}${nonImages}${event}${stock}</main>`;
  const output = rewriteNewsletterEventThumbnails(original);
  assert.ok(output.includes(hero + avatar + historical + nonImages));
  assert.ok(output.includes(`alt='A > B' src="${thumbnailRequest(libraryImage).url}" data-sbt-original-src="${libraryImage}" height=72 loading="lazy" decoding="async">`));
  assert.ok(output.includes('src="https://images.unsplash.com/photo-123?w=240&amp;ixid=editorial&amp;h=240&amp;fit=crop&amp;fm=webp"'));
  assert.ok(output.includes('data-sbt-original-src="https://images.unsplash.com/photo-123?w=900&amp;ixid=editorial"'));
  assert.equal(rewriteNewsletterEventThumbnails(output), output);
});
