import sharp from "sharp";
import { allowedEventThumbnailSource, EVENT_THUMBNAIL_SIZE, eventThumbnailSearch } from "./south-bay/eventThumbnail.mjs";

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 24_000_000;
const RASTER_TYPE = /^image\/(?:avif|gif|jpeg|png|webp)$/i;
const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const UNAVAILABLE_ASSET = new Set([403, 404, 410]);

function isRaster(bytes) {
  const start = bytes.toString("latin1", 0, 16);
  return start.startsWith("\xFF\xD8\xFF")
    || start.startsWith("\x89PNG\r\n\x1A\n")
    || /^GIF8[79]a/.test(start)
    || (start.startsWith("RIFF") && start.slice(8, 12) === "WEBP")
    || /^ftypav(?:if|is)/.test(start.slice(4));
}

async function rasterBytes(response) {
  const type = response.headers.get("content-type")?.split(";", 1)[0].trim() ?? "";
  // Event assets on public object storage sometimes use octet-stream. Always
  // verify the file signature before passing anything to the raster decoder.
  if (!response.body || (!RASTER_TYPE.test(type) && !/^(?:application|binary)\/octet-stream$/i.test(type))
      || Number(response.headers.get("content-length")) > MAX_BYTES) {
    await response.body?.cancel().catch(() => {});
    return null;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BYTES) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = Buffer.concat(chunks, length);
  return isRaster(bytes) ? bytes : null;
}

async function loadThumbnail(source, preserveAspect, fetchImpl) {
  const signal = AbortSignal.timeout(6500);
  for (let hop = 0; hop <= 2; hop++) {
    const response = await fetchImpl(source, {
      redirect: "manual",
      signal,
      headers: { Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif" },
    });
    if (response.ok) {
      const bytes = await rasterBytes(response);
      if (!bytes) return null;
      try {
        return await sharp(bytes, { limitInputPixels: MAX_PIXELS })
          .autoOrient()
          .resize(EVENT_THUMBNAIL_SIZE, EVENT_THUMBNAIL_SIZE, { fit: preserveAspect ? "inside" : "cover", withoutEnlargement: true })
          .webp({ quality: 77 })
          .toBuffer();
      } catch {
        return null;
      }
    }
    await response.body?.cancel().catch(() => {});
    if (UNAVAILABLE_ASSET.has(response.status)) return null;
    if (!REDIRECTS.has(response.status)) throw new Error("Thumbnail source unavailable");
    const location = response.headers.get("location");
    if (!location) return null;
    let target;
    try { target = new URL(location, source).href; } catch { return null; }
    source = allowedEventThumbnailSource(target);
    if (!source) return null;
  }
  return null;
}

/** Public read-only image endpoint. The request can select only an allowed asset. */
export function createEventThumbnailHandler({ fetchImpl = fetch } = {}) {
  const loading = new Map();
  return async function handle(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const url = new URL(request.url);
    const source = allowedEventThumbnailSource(url.searchParams.get("src"));
    const preserveAspect = url.searchParams.get("fit") === "inside";
    const canonical = source && eventThumbnailSearch(source, preserveAspect);
    if (!canonical || url.search !== `?${canonical}`) {
      return new Response(null, { status: 400, headers: { "Cache-Control": "no-store" } });
    }

    let pending = loading.get(canonical);
    if (!pending) {
      pending = loadThumbnail(source, preserveAspect, fetchImpl);
      if (loading.size < 64) loading.set(canonical, pending);
    }
    try {
      const body = await pending;
      if (!body) {
        return new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=300, s-maxage=600" } });
      }
      return new Response(request.method === "HEAD" ? null : body, {
        headers: {
          "Content-Type": "image/webp",
          "Content-Length": String(body.length),
          "Cache-Control": "public, max-age=86400, s-maxage=604800",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } });
    } finally {
      if (loading.get(canonical) === pending) loading.delete(canonical);
    }
  };
}
