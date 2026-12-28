import photos from "../../data/south-bay/event-stock-photos.json" with { type: "json" };
import { eventThumbnailUrl } from "./eventThumbnail.mjs";
import { normalizeImageUrl } from "./httpUrl.mjs";

// These ten photos were once assigned to whole categories. Old feeds and
// saved day plans can carry different crops of the same photo.
const retiredPhotos = new Set([
  "photo-1768509196851-16084e78f6ac", "photo-1770732165218-aaaf6c5f320d",
  "photo-1776185736724-d57571691c7a", "photo-1763889245414-7f6e8e2a34ce",
  "photo-1585587731438-4cc79067ab96", "photo-1761339236791-de5fe2d4bd36",
  "photo-1767584413129-2ad2941b7e46", "photo-1766977752227-4131b0033b47",
  "photo-1574868347354-b2b8222cf422", "photo-1761027204911-d8c4ebe2e64d",
]);

function photoId(url) {
  return typeof url === "string"
    ? url.match(/^https?:\/\/images\.unsplash\.com\/(photo-[\w-]+)(?:[?#]|$)/i)?.[1]
    : undefined;
}

const photosById = new Map(Object.values(photos).flat().map(p => [photoId(p.image), p]));

export function isRetiredEventPhoto(url) {
  return retiredPhotos.has(photoId(url));
}

export function stockPhotoByUrl(url) {
  return photosById.get(photoId(url)) ?? null;
}

// Match what people are doing before looking at where they're doing it.
// Broad labels such as "community", "family" and "education" describe an
// audience, not something a photographer could point a camera at.
const activities = [
  ["chess", /\bchess\b/i],
  ["boardGames", /\b(?:board[\s-]?games?|tabletop|game night|dungeons (?:and|&) dragons)\b/i],
  ["yarn", /\b(?:yarn|knit(?:s|ting)?|crochet(?:ing)?|fiber arts?)\b/i],
  ["piano", /\bpiano\b/i],
  ["guitar", /\bguitars?\b/i],
  ["strings", /\b(?:violin|viola|cello|string (?:quartet|ensemble|orchestra))\b/i],
  ["ballet", /\b(?:ballet|nutcracker)\b/i],
  ["basketball", /\b(?:basketball|(?:santa cruz|golden state) warriors)\b/i],
  ["football", /\b(?:football|49ers)\b/i],
  ["running", /\b(?:[0-9]+[\s-]?k|marathon|fun run|turkey trot)\b/i],
  ["markets", /\bfarmers?'? market\b/i],
  ["train", /\b(?:train ride|lights train|railroad|railway)\b/i],
  ["lights", /\b(?:tree[\s-]lighting|holiday lights?|christmas lights?)\b/i],
  ["drinks", /\b(?:cocktails?|christmas bar|mixology)\b/i],
  ["cocoa", /\b(?:hot chocolate|cocoa)\b/i],
  ["gardening", /\b(?:garden(?:ing|ers?)?|orchard|planting|horticulture)\b/i],
  ["trails", /\b(?:hikes?|hiking|trails?|trek|nature walk|walk with a naturalist)\b/i],
  ["technology", /\b(?:coding|(?:computer|software|python|intro(?:duction)? to) programming|programming (?:basics|languages?)|computer (?:basics|class|help)|tech (?:help|mentor))\b/i],
  ["books", /\b(?:story[\s-]?times?|book[\s-]?(?:clubs?|sales?|fairs?|talks?|discussions?|signings?|swaps?)|author (?:talk|visit|reading)|read[\s-]aloud|poetry|reading)\b/i],
  ["crafts", /\b(?:watercolou?r|painting|crafts?|crafternoons?|art supplies)\b/i],
  ["gallery", /\b(?:art[\s-]?walk(?:sj)?|art (?:exhibit(?:ion)?s?|collection|prints?)|open studios?|galler(?:y|ies))\b/i],
  ["music", /\b(?:concert|recital|choir|chorale|orchestra|symphony|jazz|band|chamber music|carol sing)\b/i],
  ["stage", /\b(?:theat(?:er|re)|stand[\s-]?up comedy|musical theatre)\b/i],
  ["meetings", /\b(?:town hall|city council|public hearing|commission meeting|community outreach meeting)\b/i],
];

function eventPhotoTopic(event, title) {
  const { venue, source } = event;
  // This museum series takes place in the exhibition galleries.
  // https://sjmusart.org/programs-at-sjma/walk-with-a-naturalist
  if (/^San Jos[eé] Museum of Art$/i.test(venue) && /^walk with a naturalist\b/i.test(title)) {
    return "gallery";
  }
  // The introduction can identify an activity behind a series name. Stop
  // before registration, parking and other boilerplate later in the listing.
  const intro = (event.description || event.blurb || "").split(/[.!?\n]/, 1)[0].slice(0, 200);
  const isRoseGardenLibrary = /^Rose Garden Library$/i.test(venue);
  for (const text of [title, intro]) {
    // The library also calls this branch "Rose Garden" in its listings.
    const subject = isRoseGardenLibrary ? text.replace(/\bRose Garden(?: Library)?\b/gi, " ") : text;
    const activity = activities.find(([, pattern]) => pattern.test(subject));
    if (activity) return activity[0];
  }
  // A gallery inside a library is a more specific setting than its building.
  if (/\b(?:galler(?:y|ies)|museum of art|institute of contemporary art)\b|^ica san jos[eé]$/i.test(venue)) return "gallery";
  const setting = [title, venue].join(" ");
  if (/\b(?:librar(?:y|ies)|bookstore|booksellers?|books)\b/i.test(setting)
      || (!venue && /\blibrar(?:y|ies)\b/i.test(source))) return "books";
  if (/\bconcert hall\b/i.test(venue)) return "music";
  if (/\b(?:theat(?:re|er)|comedy club|improv)\b/i.test(venue)) return "stage";
  if (/\b(?:preserve|county park)\b/i.test(venue)) return "trails";
  return null;
}

function eventTitle(event) {
  return (event.title || event.name || "").replace(/[’‘]/g, "'");
}

export function eventStockPhoto(event, preferred = null) {
  const title = eventTitle(event);
  const topic = eventPhotoTopic(event, title);
  if (!topic) return null;
  const choices = photos[topic];
  if (preferred && choices.includes(preferred)) return preferred;
  // A series keeps its picture across dates, feed reordering and refreshes.
  const series = [title, event.venue, event.city].join("|").toLowerCase();
  let hash = 0;
  for (const char of series) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return choices[hash % choices.length];
}

// Validate the final feed before publication. A source may host its own
// event artwork on Unsplash, so only audit the stock assets we selected.
export function eventStockPhotoProblem(event) {
  if (isRetiredEventPhoto(event?.image)) return "retired category photo";
  const stock = stockPhotoByUrl(event?.image);
  if (!stock) return null;
  const topic = eventPhotoTopic(event, eventTitle(event));
  return topic && photos[topic].includes(stock) ? null : "stock photo does not match the activity or setting";
}

/** Photo order for event listings and saved plans, including older crops. @returns {string[]} */
export function eventPhotoSources(event, venuePhotoUrl, { thumbnail = false } = {}) {
  const image = normalizeImageUrl(event.image);
  const storedStock = stockPhotoByUrl(image);
  const sourceImage = storedStock || isRetiredEventPhoto(image) ? null : image;
  // A saved plan can omit the description that identified its subject.
  const stock = eventStockPhoto(event, storedStock) ?? (event.source === "event" ? storedStock : null);
  if (!thumbnail) return [sourceImage, venuePhotoUrl, stock?.image].filter(Boolean);

  const small = eventThumbnailUrl(sourceImage);
  // If the photo service is briefly unavailable, a card with no other photo
  // can still try the publisher. The museum's hotlinks return an HTML block.
  const original = small && !/^https?:\/\/www\.cdm\.org\//i.test(sourceImage) ? sourceImage : null;
  return [small ?? sourceImage, venuePhotoUrl, eventThumbnailUrl(stock?.image) ?? stock?.image, original].filter(Boolean);
}
