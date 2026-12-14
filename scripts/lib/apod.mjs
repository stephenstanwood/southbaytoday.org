import { decodeHTML } from "entities";

export const APOD_ARCHIVE = "https://science.nasa.gov/apod/archive/";
const ARCHIVE_LABEL = /^APOD:\s*(\d{4})\s+(\w+)\s+(\d{1,2})\s+[–—-]\s+(.+)$/;
// NASA also lists dated apod-… articles inside its /apod/ directory.
const ARTICLE_PATH = /^\/image-article\/apod(?:-|\/|\/apod-)(\d{4})-([a-z]+)-(\d{1,2})-[^/]+\/$/;
const MONTHS = "January February March April May June July August September October November December".split(" ");
const text = html => decodeHTML(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
  .replace(/<br\b[^>]*>|<\/(?:p|div|li)>/gi, " ").replace(/<[^>]*>/g, ""))
  .replace(/\s+/g, " ").trim();
const attr = (tag, name) => decodeHTML(tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"))?.slice(1).find(v => v !== undefined) || "");

function isoDate(year, month, day) {
  const index = MONTHS.findIndex(value => value.toLowerCase() === month.toLowerCase());
  if (index < 0) throw Error("Unknown NASA APOD month");
  const date = `${year}-${String(index + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  if (!validDate(date)) throw Error("Invalid NASA APOD date");
  return date;
}
function validDate(date) {
  return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
    && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}
function articleUrl(value) {
  const url = new URL(value);
  if (url.origin !== "https://science.nasa.gov" || url.search || url.hash
    || !ARTICLE_PATH.test(url.pathname)) {
    throw Error("Expected a dated NASA Science APOD permalink");
  }
  return url.href;
}
function articleDate(value) {
  const [, year, month, day] = new URL(articleUrl(value)).pathname.match(ARTICLE_PATH);
  return isoDate(year, month, day);
}
// Extract a balanced module, so footer logos and related-story media cannot be
// mistaken for the featured image. Nested divs are common in NASA's new layout.
function moduleByClass(html, className) {
  for (const tag of html.matchAll(/<div\b[^>]*>/gi)) {
    if (!attr(tag[0], "class").split(/\s+/).includes(className)) continue;
    let depth = 0;
    for (const part of html.slice(tag.index).matchAll(/<\/?div\b[^>]*>/gi)) {
      depth += part[0].startsWith("</") ? -1 : 1;
      if (!depth) return html.slice(tag.index + tag[0].length, tag.index + part.index);
    }
    throw Error(`Unclosed NASA APOD module: ${className}`);
  }
  throw Error(`Missing NASA APOD module: ${className}`);
}

export function parseApodArchive(html, { startDate, endDate } = {}) {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
  if (!main) throw Error("Missing NASA APOD archive content");
  const entries = new Map();
  for (const anchor of main.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const label = text(anchor[2]);
    const publication = label.match(ARCHIVE_LABEL);
    if (!publication) continue;
    const [, year, month, day, title] = publication;
    const date = isoDate(year, month, day);
    const sourceUrl = articleUrl(new URL(attr(anchor[1], "href"), APOD_ARCHIVE).href);
    const permalinkDate = articleDate(sourceUrl);
    if (permalinkDate > date) throw Error("NASA APOD archive label/permalink date mismatch");
    if ((startDate && date < startDate) || (endDate && date > endDate)) continue;
    const previous = entries.get(date);
    if (previous && (previous.title !== title || previous.sourceUrl !== sourceUrl)) {
      throw Error(`Conflicting NASA APOD entries: ${date}`);
    }
    const entry = { date, title, sourceUrl };
    // NASA can republish an image at its original address. Keep the archive's
    // listing so the matching article can establish the new publication date.
    if (permalinkDate < date) entry.archiveEntry = { label, sourceUrl };
    entries.set(date, entry);
  }
  if (entries.size > 15) throw Error("Unexpected NASA APOD archive size");
  return [...entries.values()].sort((a, b) => b.date.localeCompare(a.date));
}

// NASA smartens quotes in archive labels independently of article headings.
// Normalize only typographic quotes; dates, words and canonical URLs still
// have to match exactly, and the article supplies the displayed title.
const titleKey = value => value.normalize("NFC").replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

// For this publication NASA's archive matches the document title, while
// the visible heading and canonical slug both contain the missing "with".
// Require both exact pairs. Never strip words from other titles.
function matchesRomanPublication(html, entry, heading) {
  if (entry.date !== "2026-12-10" || entry.title !== "Toward the Galactic Center Roman"
    || heading !== "Toward the Galactic Center with Roman"
    || entry.sourceUrl !== "https://science.nasa.gov/image-article/apod-2026-december-10-toward-the-galactic-center-with-roman/") return false;
  const documentTitle = html.match(/<head\b[^>]*>[\s\S]*?<title>([^<]+)<\/title>/i)?.[1];
  return documentTitle === `APOD: 2026 December 10 - ${entry.title} - NASA Science`;
}

export function parseApodArticle(html, entry) {
  articleUrl(entry.sourceUrl);
  const canonical = [...html.matchAll(/<link\b[^>]*>/gi)].find(tag => attr(tag[0], "rel") === "canonical");
  if (!canonical || attr(canonical[0], "href") !== entry.sourceUrl) throw Error(`NASA APOD canonical mismatch: ${entry.date}`);
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || "";
  const hero = moduleByClass(main, "hds-media-detail-hero");
  if (!/Astronomy Picture of the Day/.test(text(hero))) throw Error("Missing NASA APOD identity");
  const title = text(hero.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || "");
  const metadata = new Map([...hero.matchAll(/<tr\b[^>]*>[\s\S]*?<th\b[^>]*>([\s\S]*?)<\/th>\s*<td\b[^>]*>([\s\S]*?)<\/td>[\s\S]*?<\/tr>/gi)]
    .map(row => [text(row[1]).replace(/:$/, ""), text(row[2])]));
  const dateParts = metadata.get("Date")?.match(/^(\w+)\s+(\d{1,2}),\s+(\d{4})$/);
  if (!dateParts || isoDate(dateParts[3], dateParts[1], dateParts[2]) !== entry.date) {
    throw Error(`NASA APOD article date/title mismatch: ${entry.date} (date: ${metadata.get("Date") || "missing"})`);
  }
  if (titleKey(title) !== titleKey(entry.title) && !matchesRomanPublication(html, entry, title)) {
    throw Error(`NASA APOD article date/title mismatch: ${entry.date} (heading: "${title}", archive: "${entry.title}")`);
  }
  const media = moduleByClass(hero, "media-detail-hero__media");
  if (/<(?:iframe|video)\b/i.test(media)) return null; // Never use a video thumbnail.
  const image = media.match(/<img\b[^>]*>/i)?.[0];
  const url = attr(image || "", "src");
  const linked = [...media.matchAll(/<a\b[^>]*>/gi)].map(tag => attr(tag[0], "href"))
    .find(href => /\.(?:jpe?g|png|gif|webp|avif)(?:\?|$)/i.test(href));
  const description = [...hero.matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/gi)]
    .find(tag => attr(tag[0].match(/^<p\b[^>]*>/i)[0], "class").split(/\s+/).includes("media-detail-hero__description"))?.[0] || "";
  // NASA varies the strong tag, whitespace and entity encoding around this
  // label. Normalize the text before separating explanation from navigation.
  const explanation = text(description).replace(/^Explanation:\s*/, "").split(/\s+Tomorrow['’]s picture:\s*/i)[0];
  const item = { date: entry.date, title, explanation, url, hdurl: linked || url,
    copyright: metadata.get("Credit & Copyright") || metadata.get("Credit") || null, sourceUrl: entry.sourceUrl };
  if (entry.archiveEntry !== undefined) item.archiveEntry = entry.archiveEntry;
  validateApodItems([item]);
  // Preserve the source resource while encoding Unicode filenames for HTTP.
  item.url = new URL(item.url).href;
  item.hdurl = new URL(item.hdurl).href;
  return item;
}

function imageKey(value, hasDatedSource) {
  let url;
  try { url = new URL(value); } catch { throw Error("Missing or invalid NASA APOD image URL"); }
  const path = url.pathname.replace(/^\/dynamicimage\/assets\//, "/content/dam/");
  // Dated APOD articles can feature NASA's Hubble galaxy or dated Webb science assets.
  const missionImage = hasDatedSource && url.origin === "https://assets.science.nasa.gov"
    && (path.startsWith("/content/dam/science/missions/hubble/galaxies/")
      || /^\/content\/dam\/science\/missions\/webb\/science\/\d{4}\/(?:0[1-9]|1[0-2])\/[^/]+$/.test(path));
  if (url.protocol !== "https:" || !["assets.science.nasa.gov", "apod.nasa.gov"].includes(url.hostname)
    || (!url.pathname.includes("/apod/") && !missionImage) || /logo|favicon|placeholder/i.test(url.pathname)
    || !/\.(?:jpe?g|png|gif|webp|avif)$/i.test(url.pathname)) throw Error("Generic or non-APOD image URL");
  return `${url.hostname}${path}`;
}

function matchesArchiveEntry({ archiveEntry, sourceUrl, date, title }) {
  const publication = typeof archiveEntry?.label === "string" && archiveEntry.label.match(ARCHIVE_LABEL);
  return publication && archiveEntry.sourceUrl === sourceUrl
    && isoDate(publication[1], publication[2], publication[3]) === date
    && titleKey(publication[4]) === titleKey(title);
}

export function validateApodItems(items, { startDate, endDate } = {}) {
  if (!Array.isArray(items) || !items.length || items.length > 12) throw Error("Expected 1–12 verified NASA APOD images");
  const dates = new Set(), titles = new Set(), explanations = new Set(), images = new Set(), sources = new Set();
  for (const [index, item] of items.entries()) {
    if (!validDate(item?.date) || (startDate && item.date < startDate) || (endDate && item.date > endDate)
      || dates.has(item.date) || (index && item.date >= items[index - 1].date)) throw Error("Invalid, repeated or unordered NASA APOD date");
    dates.add(item.date);
    const title = typeof item.title === "string" ? item.title.replace(/\s+/g, " ").trim().toLowerCase() : "";
    const explanation = typeof item.explanation === "string" ? item.explanation.replace(/\s+/g, " ").trim().toLowerCase() : "";
    if (title.length < 3 || /^(?:nasa(?: science)?|apod|astronomy picture of the day)$/.test(title) || titles.has(title)) throw Error("Generic or repeated NASA APOD title");
    if (explanation.length < 80 || explanations.has(explanation) || /tomorrow['’]s picture:/i.test(explanation)) throw Error("Missing, repeated or unparsed NASA APOD explanation");
    const hasDatedSource = Boolean(item.sourceUrl);
    if (!hasDatedSource && item.archiveEntry !== undefined) throw Error("NASA APOD source/date mismatch");
    if (hasDatedSource) {
      const permalinkDate = articleDate(item.sourceUrl);
      const dateMatches = item.archiveEntry === undefined
        ? permalinkDate === item.date
        : permalinkDate < item.date && matchesArchiveEntry(item);
      if (!dateMatches) throw Error("NASA APOD source/date mismatch");
      if (sources.has(item.sourceUrl)) throw Error("Repeated NASA APOD source");
      sources.add(item.sourceUrl);
    }
    const assets = new Set([imageKey(item.url, hasDatedSource), imageKey(item.hdurl, hasDatedSource)]);
    if ([...assets].some(asset => images.has(asset))) throw Error("Repeated NASA APOD image");
    titles.add(title); explanations.add(explanation); assets.forEach(asset => images.add(asset));
  }
  return items;
}
