export const EVENT_THUMBNAIL_SIZE = 240;
const THUMBNAIL_ENDPOINT = "https://photos.southbaytoday.org/api/event-thumbnail";
const RASTER_EXTENSION = /\.(?:avif|gif|jpe?g|png|webp)$/i;
const WORDPRESS_UPLOAD = /^\/wp-content\/uploads\/\d{4}\/\d{2}\//;
const BIBLIO_UPLOAD = /^\/events\/uploads\/images\/(?:full|medium|small)\/[a-f\d]{32}\//;
const TICKET_BUCKET = "s3.eu-central-1.amazonaws.com";
const EVENTBRITE_ASSETS = "cdn.evbuc.com";
const STANFORD_ASSETS = "storage.googleapis.com";
const EVENT_BLOB = "x92cgaghviaolmmg.public.blob.vercel-storage.com";

// Only image paths already used by the events feed and past issues. Shared
// hosting is scoped to its publisher's bucket or media path. Never add a
// general-purpose fetch endpoint or a wildcard domain here.
const imagePaths = new Map(Object.entries({
  "sjpl.bibliocommons.com": BIBLIO_UPLOAD,
  "sccl.bibliocommons.com": BIBLIO_UPLOAD,
  "paloalto.bibliocommons.com": BIBLIO_UPLOAD,
  "localist-images.azureedge.net": /^\/photos\/\d+\/(?:huge|big|medium|small)\//,
  "www.sanjose.org": /^\/sites\/default\/files\/(?:styles\/listing_detail_image\/public\/|[^/]+$)/,
  "i.ticketweb.com": /^\/i\/(?:\d{2}\/){3,}\d{2}_[\w-]+\./,
  "events.scu.edu": /^\/live\/image\//,
  "static1.squarespace.com": /^\/static\/[a-f\d]{24}\//,
  "static.wixstatic.com": /^\/media\/[a-f\d]{6}_[a-f\d]{32}~mv2\./,
  "losaltosstage.org": WORDPRESS_UPLOAD,
  "downtownlosaltos.org": WORDPRESS_UPLOAD,
  "sanjosejazz.org": WORDPRESS_UPLOAD,
  "jazzontheplazz.com": WORDPRESS_UPLOAD,
  "sanjosetheaters.org": WORDPRESS_UPLOAD,
  "southbaymt.com": WORDPRESS_UPLOAD,
  "www.cdm.org": WORDPRESS_UPLOAD,
  "maclaarte.org": WORDPRESS_UPLOAD,
  "montalvoarts.org": WORDPRESS_UPLOAD,
  "siliconchanukah.com": /^\/santana-row\//,
  "d68g328n4ug0e.cloudfront.net": /^\/(?:misc\/(?:3989|4934)\/events|gallery\/(?:3989|4934))\//,
  "lcimages.s3.amazonaws.com": /^\/data\/feat_img\/(?:3989|4934)\//,
  "www.cupertino.gov": /^\/files\/assets\/city\//,
  "i.ytimg.com": /^\/vi\/[\w-]{11}\//,
  "res.cloudinary.com": /^\/hxn9dbuhd\/image\/upload\/[\w,.]+\/v\d+\/organizations\//,
  "img1.wsimg.com": /^\/isteam\/ip\/af1235d8-a304-459b-a709-58dda8e314ff\//,
  "services.google.com": /^\/fh\/files\/misc\/pal-holiday-paper-ornaments-crop\.jpg$/,
  [TICKET_BUCKET]: /^\/yt-s3\/[a-f\d-]{36}\./i,
  [STANFORD_ASSETS]: /^\/stanford-prod\/\d{4}\/\d{2}\/\d{2}\/[\w-]+\./,
  [EVENT_BLOB]: /^\/event-images\/[\w-]+\./,
}));

const imageQuery = new Map(Object.entries({
  "www.sanjose.org": ["itok", /^[\w-]{0,16}$/],
  "i.ticketweb.com": ["v", /^\d{1,8}$/],
  "static1.squarespace.com": ["format", /^\d{2,4}w$/],
  "www.cupertino.gov": ["w", /^\d{2,4}$/],
}));

function imageUrl(value) {
  if (typeof value !== "string" || value.length > 2048 || !/^https:\/\//i.test(value)) return null;
  if (/[\s\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.port || url.pathname.includes("//")) return null;
    url.hash = "";
    if (!url.search) url.search = "";
    return url;
  } catch {
    return null;
  }
}

/** Validate every upstream request, including redirects. */
export function allowedEventThumbnailSource(value) {
  const url = imageUrl(value);
  if (!url) return null;
  const { hostname, pathname, search } = url;
  if (/%(?:00|25|2e|2f|5c)/i.test(pathname)) return null;
  if (hostname === EVENTBRITE_ASSETS && !search && /^\/images\/\d+\/\d+\/\d+\/original(?:\.\d{8}-\d{6})?$/.test(pathname)) return url.href;
  if (hostname === "www.saratoga.ca.us" && pathname === "/ImageRepository/Document" && /^\?documentID=\d{1,8}$/.test(search)) return url.href;
  if (hostname === "www.mountainview.gov" && !search && /^\/home\/showpublishedimage\/\d+\/\d+$/.test(pathname)) return url.href;
  if (hostname === "cdn.uploads.webconnex.com" && /^\/137683\/\d+-\d+\.(?:jpe?g|png|webp)$/i.test(pathname) && /^\?\d{10,14}$/.test(search)) return url.href;
  if (!RASTER_EXTENSION.test(pathname) || !imagePaths.get(hostname)?.test(pathname)) return null;
  if (search) {
    const query = imageQuery.get(hostname);
    const [[name, value] = [], ...rest] = url.searchParams;
    if (!query || rest.length || name !== query[0] || !query[1].test(value)) return null;
    url.search = new URLSearchParams([[name, value]]).toString();
  }
  return url.href;
}

function directAsset(url) {
  // Use the known asset behind these published wrappers. The photo service
  // never sends requests to their nested-URL endpoints.
  if (url.hostname === "render.vivenu.com" && url.pathname === "/image") {
    const asset = imageUrl(url.searchParams.get("url"));
    return asset?.hostname === TICKET_BUCKET ? asset.href : null;
  }
  if (url.hostname === "www.eventbrite.com" && /^\/(?:e\/)?_next\/image$/.test(url.pathname)) {
    const cdn = imageUrl(url.searchParams.get("url"));
    if (cdn?.hostname !== "img.evbuc.com") return null;
    const match = /^\/https%3A%2F%2Fcdn\.evbuc\.com(%2Fimages%2F[\w%./-]+)$/i.exec(cdn.pathname);
    if (!match) return null;
    try { return `https://${EVENTBRITE_ASSETS}${decodeURIComponent(match[1])}`; } catch { return null; }
  }
  if (url.hostname === "gostanford.com") {
    const match = /^\/imgproxy\/[\w-]+\/rs:[\w:]+\/g:[\w:]+\/q:\d+\/([\w-]+)\.(?:jpe?g|png|webp)$/i.exec(url.pathname);
    if (!match) return null;
    try {
      const asset = imageUrl(atob(match[1].replace(/-/g, "+").replace(/_/g, "/")));
      return asset?.hostname === STANFORD_ASSETS ? asset.href : null;
    } catch { return null; }
  }
  return url.href;
}

export function eventThumbnailSearch(source, preserveAspect) {
  const query = new URLSearchParams({ src: source });
  if (preserveAspect) query.set("fit", "inside");
  return query.toString();
}

/** Return a smaller rendition of this same image, when one is supported. */
export function eventThumbnailUrl(value, { preserveAspect = false } = {}) {
  const url = imageUrl(typeof value === "string" ? value.replace(/^http:\/\//i, "https://") : value);
  if (!url) return null;

  // Google-hosted event artwork exposes its image size in the path.
  if (/^lh[1-6]\.googleusercontent\.com$/.test(url.hostname) &&
      /^\/[\w-]+=w\d+-h\d+(?:-[a-z]+)*$/.test(url.pathname)) {
    url.pathname = url.pathname.replace(/=[^=]+$/, preserveAspect ? "=w240-rw" : "=w240-h240-c-rw");
    return url.href === value ? null : url.href;
  }

  // Preserve Unsplash photo and credit IDs.
  if (url.hostname === "images.unsplash.com" && /^\/photo-[\w-]+$/.test(url.pathname)) {
    for (const dimension of ["w", "h"]) {
      const existing = Number(url.searchParams.get(dimension));
      url.searchParams.set(dimension, String(existing > 0 ? Math.min(existing, EVENT_THUMBNAIL_SIZE) : EVENT_THUMBNAIL_SIZE));
    }
    url.searchParams.set("fit", preserveAspect ? "max" : "crop");
    url.searchParams.set("fm", "webp");
    url.searchParams.delete("auto");
    return url.href === value ? null : url.href;
  }

  // The event generator already produces small WebP files at these paths.
  if (url.hostname === EVENT_BLOB && /-280\.webp$/i.test(url.pathname)) return null;
  const source = allowedEventThumbnailSource(directAsset(url));
  return source ? `${THUMBNAIL_ENDPOINT}?${eventThumbnailSearch(source, preserveAspect)}` : null;
}
