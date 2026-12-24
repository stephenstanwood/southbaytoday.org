// ---------------------------------------------------------------------------
// Camp Finder → South Bay Today: normalize the sourced camp records
// ---------------------------------------------------------------------------
// The camp records come from the private `stephenstanwood/camp-finder-data`
// repository, which the Ventures operator grows batch by batch: one JSON line
// per camp program at one site for one season, every field carrying the camp
// page it came from and the date it was checked. This module turns those lines
// into the two files the site builds from:
//
//   camp-finder.json        every program with its sources (build time only:
//                           /camps/<id>, city, interest and operator pages)
//   camp-finder-index.json  the slim list the /camps directory island ships
//
// Facts only. Names are tidied for display (an all-caps name gets title case)
// but nothing is invented: a field the camp hasn't posted stays empty and the
// pages say so.

import { rateKind, summarizePrice } from "../../src/lib/south-bay/campPricing.mjs";
import { SCHOOL_BREAKS } from "../../src/lib/south-bay/campBreaks.ts";
import { formatCampSessions } from "../../src/lib/south-bay/campSchedule.mjs";
import { campSchedule, recognizedTerm, termFromCalendar } from "./camp-metadata.mjs";

export const TOPIC_LABELS = {
  stem: "STEM",
  sports: "Sports",
  arts: "Arts",
  general: "All-around",
  animals: "Animals",
  academic: "Academic",
  adventure: "Adventure",
  nature: "Nature",
  culinary: "Cooking",
  music: "Music",
  swim: "Swim",
  language: "Language",
  faith: "Faith-based",
  "special-needs": "Special needs",
};

// Words that stay in capitals when an all-caps camp name gets title case.
const KEEP_UPPER = new Set([
  "STEM", "STEAM", "AI", "ICC", "YMCA", "USA", "US", "NASA", "LEGO", "DIY",
  "3D", "VR", "AR", "ESL", "TK", "CIT", "LIT", "JCC", "SJ", "MV", "PE", "II", "III",
  "CMT", "SCUSD", "SASC", "LGS", "JLS",
]);
const KEEP_LOWER = new Set(["a", "an", "and", "at", "by", "de", "del", "for", "in", "of", "on", "or", "the", "to", "with", "vs"]);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** ASCII slug: "San José" → "san-jose", "Happy Hollow Park & Zoo" → "happy-hollow-park-zoo". */
export function slugify(text) {
  return String(text)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// The site writes San José with its accent everywhere; camp pages write it
// both ways.
const CITY_DISPLAY = { "san-jose": "San José" };

export function canonicalCity(raw) {
  const name = String(raw ?? "").trim();
  if (!name) return null;
  const slug = slugify(name);
  return { slug, name: CITY_DISPLAY[slug] ?? name };
}

function titleWord(word, index) {
  const bare = word.replace(/[^A-Za-z0-9]/g, "");
  if (KEEP_UPPER.has(bare)) return word;
  const lower = word.toLowerCase();
  if (index > 0 && KEEP_LOWER.has(lower)) return lower;
  return lower.replace(/[a-z]/, (c) => c.toUpperCase());
}

/** Display form of a camp's own name: whitespace tidied, all-caps names in
 *  title case ("STEAM: OUTER SPACE ( 5-6 YEAR OLDS)" → "STEAM: Outer Space
 *  (5-6 Year Olds)"). Mixed-case names keep the camp's own casing. */
export function displayName(name) {
  let text = String(name ?? "").replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").trim();
  const letters = text.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 4 && letters === letters.toUpperCase()) {
    text = text.split(" ").map(titleWord).join(" ");
  }
  return text;
}

/** "2027-03-01" → "Mar 1, 2027" */
export function formatIsoDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
  if (!m) return String(iso);
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}

/** A posted rate label as readers see it: "full_day_early_bird_5_day_week_through_2027-03-01"
 *  → "Full day early bird 5 day week through Mar 1, 2027". */
export function rateLabel(label) {
  const text = String(label ?? "")
    .replace(/_/g, " ")
    .replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (iso) => formatIsoDate(iso))
    .replace(/\s+/g, " ")
    .trim();
  return text ? text[0].toUpperCase() + text.slice(1) : "Posted rate";
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

function validDate(value) {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function normalizeAddress(address) {
  if (!address || typeof address !== "object") return null;
  const location = (a) => {
    const city = canonicalCity(a?.city);
    if (!city) return null;
    return {
      street: String(a.street ?? "").trim(),
      city: city.name,
      state: String(a.state ?? "CA").trim(),
      zip: String(a.zip ?? "").trim(),
    };
  };
  if (Array.isArray(address.locations)) {
    const locations = address.locations.map(location).filter(Boolean);
    return locations.length ? { multiple: locations } : null;
  }
  return location(address);
}

function addressLocations(address) {
  return address ? (address.multiple ?? [address]) : [];
}

/** Many camps publish only a lower bound ("ages 12 and up"), which the data
 *  records as a minimum without a maximum: keep it, with `max: null`. */
function normalizeAges(ages) {
  if (!ages || typeof ages !== "object") return null;
  if (ages.min == null || ages.min === "") return null;
  const min = Number(ages.min);
  const max = ages.max == null || ages.max === "" ? null : Number(ages.max);
  if (!Number.isFinite(min) || (max !== null && (!Number.isFinite(max) || min > max))) return null;
  return { min, max, unit: ages.unit === "grades" ? "grades" : "years" };
}

/** The camp's own words on who may attend ("Girls only, rising grades 6–9",
 *  "Age 5 by the first day. Independent toileting required."), shown on the
 *  camp's page under its age range. The data keeps them in `ages.sourceGrade`.
 *  Sentences about how the data was worked out ("Ages converted from grades.")
 *  are ours, not the camp's, and are dropped. */
export function eligibilityText(ages) {
  const text = typeof ages?.sourceGrade === "string" ? ages.sourceGrade.replace(/\s+/g, " ").trim() : "";
  if (!text) return null;
  const kept = text
    .split(/(?<=\.)\s+/)
    .filter((sentence) => !/\b(?:converted|estimated)\b/i.test(sentence))
    .join(" ")
    .replace(/\bin the posted (\d{4} sessions?)\b/g, "in the $1")
    .replace(/(\d)-(\d)/g, "$1–$2")
    .trim();
  return kept || null;
}

function normalizeSessions(dates, term, name) {
  if (!Array.isArray(dates)) return [];
  return dates
    .filter((d) => d && validDate(d.start) && validDate(d.end) && d.start <= d.end)
    .map((d) => ({ start: d.start, end: d.end, term: recognizedTerm(d.term) ?? term ?? termFromCalendar(name, d.start, d.end) }))
    .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
}

function normalizePrice(price) {
  if (!price || typeof price !== "object" || !price.rates || typeof price.rates !== "object") return null;
  const rates = Object.entries(price.rates)
    .filter(([, cents]) => Number.isInteger(cents) && cents >= 0) // a provider-published $0 rate is a price: "Free"
    .map(([rawLabel, cents]) => {
      const label = rateLabel(rawLabel);
      const kind = rateKind(label);
      return { label, cents, ...(kind && { kind }) };
    });
  if (!rates.length) return null;
  return { unit: price.unit === "week" || price.unit === "day" ? price.unit : "session", rates };
}

function normalizeRegistration(registration) {
  if (!registration || typeof registration !== "object") return null;
  const out = {};
  if (validDate(registration.opens)) out.opens = registration.opens;
  if (validDate(registration.deadline)) {
    out.deadline = registration.deadline;
    // Local (Pacific) wall-clock cutoff, HH:MM; only meaningful beside a deadline date.
    if (typeof registration.deadlineTime === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(registration.deadlineTime)) {
      out.deadlineTime = registration.deadlineTime;
    }
  }
  return Object.keys(out).length ? out : null;
}

const SOURCE_FIELDS = ["name", "operator", "kind", "address", "ages", "season", "term", "dates", "price", "registration", "financialAid", "topics", "url"];

function slugLabel(slug) {
  return slug.split("-").map((word, i) => {
    if (KEEP_UPPER.has(word.toUpperCase())) return word.toUpperCase();
    return titleWord(word, i);
  }).join(" ").replace(/\b(\d+) (\d+)\b/g, "$1–$2");
}

/** Upstream IDs encode venue and an optional published track. Older IDs
 * without the exact camp-name prefix or venue leave those labels blank. */
function siteLabels(raw, id, citySlug, state) {
  const prefix = slugify(raw.sourceName ?? raw.name);
  const suffix = `-${citySlug}-${slugify(state)}`;
  const separator = id.lastIndexOf(suffix);
  if ((id !== prefix && !id.startsWith(`${prefix}-`)) || separator < prefix.length) return {};
  const venue = id.slice(prefix.length + 1, separator);
  const tail = id.slice(separator + suffix.length);
  if (tail && !tail.startsWith("-")) return {};
  return {
    ...(venue && { venue: slugLabel(venue) }),
    ...(tail && { variant: slugLabel(tail.slice(1)) }),
  };
}

/**
 * One raw camp-finder line → the site's program record, or a reason it can't
 * be shown. `urls` is the shared URL table (a Map from URL to index) the
 * snapshot's per-field sources point into.
 */
export function normalizeRecord(raw, urls) {
  if (!raw || typeof raw !== "object") return { problem: "not an object" };
  const id = String(raw.id ?? "");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) return { problem: `bad id ${JSON.stringify(raw.id)}` };
  // An id is its page's address, and /camps/winter-break is taken. (Camp ids end in a city and state.)
  if (SCHOOL_BREAKS.some(({ slug }) => slug === id)) return { problem: `${id}: that address is a school-break page` };
  if (!raw.name || !raw.operator) return { problem: `${id}: missing name or operator` };
  if (!/^https?:\/\//.test(String(raw.url ?? ""))) return { problem: `${id}: missing the camp's own page` };
  const address = normalizeAddress(raw.address);
  const locations = addressLocations(address);
  const city = canonicalCity(locations[0]?.city);
  if (!city) return { problem: `${id}: no city` };
  const season = Number(raw.season);
  if (!Number.isInteger(season)) return { problem: `${id}: no season` };

  const indexOf = (url) => {
    if (!urls.has(url)) urls.set(url, urls.size);
    return urls.get(url);
  };
  const src = {};
  for (const field of SOURCE_FIELDS) {
    const s = raw.sources?.[field];
    if (s && /^https?:\/\//.test(String(s.url ?? "")) && validDate(s.checked)) {
      src[field] = [indexOf(s.url), s.checked];
    }
  }
  const checked = Object.values(src).map(([, d]) => d).sort().at(-1) ?? null;
  const labels = siteLabels(raw, id, city.slug, locations[0].state);
  const name = displayName(raw.name);
  const titleEvidence = [name, raw.sourceName, labels.variant].filter(Boolean).join(" ");
  const sourceTerm = recognizedTerm(raw.term);
  const sessions = normalizeSessions(raw.dates, sourceTerm, titleEvidence);
  const term = sessions.some((s) => s.term === "summer") ? "summer" : sessions[0]?.term ?? sourceTerm ?? termFromCalendar(titleEvidence);
  const cities = [...new Set(locations.map((location) => slugify(location.city)))].filter((slug) => slug !== city.slug);
  const price = normalizePrice(raw.price);
  const priced = summarizePrice(price, sessions);
  const kind = raw.kind === "overnight" ? "overnight" : "day";
  const topics = (Array.isArray(raw.topics) ? raw.topics : []).filter((t) => t in TOPIC_LABELS);
  const aid = raw.financialAid === "yes" || raw.financialAid === "no" ? raw.financialAid : "not stated";
  const eligibility = eligibilityText(raw.ages);

  return {
    program: {
      id,
      name,
      operator: String(raw.operator).trim(),
      operatorSlug: slugify(raw.operator),
      kind,
      city: city.name,
      citySlug: city.slug,
      ...(cities.length && { cities }),
      ...labels,
      address,
      ages: normalizeAges(raw.ages),
      ...(eligibility && { eligibility }),
      season,
      term,
      sessions,
      price,
      ...priced,
      ...campSchedule(name, labels.variant, kind, price),
      registration: normalizeRegistration(raw.registration),
      financialAid: aid,
      topics,
      url: String(raw.url),
      urlIndex: indexOf(String(raw.url)),
      checked,
      src,
    },
  };
}

/** Monday of the week holding an ISO date. */
function mondayOf(iso) {
  const t = Date.parse(`${iso}T00:00:00Z`);
  const dow = new Date(t).getUTCDay(); // 0 Sun … 6 Sat
  const back = dow === 0 ? 6 : dow - 1;
  return new Date(t - back * DAY_MS).toISOString().slice(0, 10);
}

function addDays(iso, n) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** "Jun 7–11", "Jun 28–Jul 2" */
export function weekLabel(start, end) {
  const [, sm, sd] = start.split("-").map(Number);
  const [, em, ed] = end.split("-").map(Number);
  return sm === em ? `${MONTHS[sm - 1]} ${sd}–${ed}` : `${MONTHS[sm - 1]} ${sd}–${MONTHS[em - 1]} ${ed}`;
}

/** The Monday-to-Friday summer weeks (June through August) that hold at least
 *  one posted session for `season`. */
export function summerWeeks(programs, season) {
  const mondays = new Set();
  for (const p of programs) {
    if (p.season !== season) continue;
    for (const s of p.sessions) {
      if ((s.term ?? p.term ?? termFromCalendar(p.name ?? "", s.start, s.end)) !== "summer") continue;
      for (let monday = mondayOf(s.start); monday <= s.end; monday = addDays(monday, 7)) {
        const month = Number(monday.slice(5, 7));
        const friday = addDays(monday, 4);
        if (friday < s.start) continue;
        if (Number(friday.slice(5, 7)) >= 6 && month <= 8) mondays.add(monday);
      }
    }
  }
  return [...mondays].sort().map((start) => {
    const end = addDays(start, 4);
    return { start, end, label: weekLabel(start, end) };
  });
}

// Registration platforms that host many unrelated camps: their first path
// segment names the organization, so it is part of the site key.
const SHARED_HOSTS = /(?:^|\.)(activecommunities\.com|perfectmind\.com|active\.com|ultracamp\.com|campminder\.com|campbrainregistration\.com)$/;

/** Shared registrars need tenant identity as well as domain. Old and new
 * versions of ActiveNet use different hosts for the same agency path. */
export function siteKey(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    const shared = SHARED_HOSTS.exec(host)?.[1];
    if (shared === "activecommunities.com") {
      const tenant = u.pathname.split("/").filter(Boolean)[0]?.toLowerCase();
      return tenant ? `${shared}/${tenant}` : null;
    }
    if (shared) {
      const tenantHost = host !== shared && !/^(?:register|app|secure|info)\./.test(host);
      return tenantHost ? host : `${shared}${u.pathname.toLowerCase()}${u.search}`;
    }
    if (host.endsWith(".ymcasv.org")) return "ymcasv.org";
    return host;
  } catch {
    return null;
  }
}

const plain = (text) => slugify(text).replace(/-/g, " ").replace(/\b(?:of|the|and)\b/g, "").replace(/\s+/g, " ").trim();
const campFamily = (name) => name.replace(/\b(?:(?:summer|winter|spring|day) )?camps?$/, "").trim();

function legacyCampIsListed(entry, programs) {
  const entryName = plain(entry.name);
  const nameWithoutParenthetical = plain(entry.name.replace(/\s*\([^)]*\)\s*$/, ""));
  const family = campFamily(nameWithoutParenthetical);
  const entryCity = plain(entry.city);
  const localCities = entry.city.split(/\s*\/\s*/).map(plain);
  return programs.some((program) => {
    const operator = plain(program.operator);
    const name = plain(program.name);
    const sameArea = entryCity === "multi city" || addressLocations(program.address).some((location) => localCities.includes(plain(location.city)));
    if (sameArea && (entryName === name || nameWithoutParenthetical === name || entryName.startsWith(`${name} at `))) return true;
    if (sameArea && family.length >= 8 && family.split(" ").length > 1) {
      if (campFamily(name) === family) return true;
      const brand = program.name.match(/^([^:]+):/)?.[1];
      if (brand && entryCity === "multi city" && plain(brand) === family) return true;
    }
    if (operator.length >= 8 && ` ${entryName} `.includes(` ${operator} `)) return true;
    // A citywide recommendation is covered by listings published by that city's
    // recreation department, even if their link is a different municipal portal.
    const municipalOperator = operator === `city ${entryCity}` || operator.startsWith(`city ${entryCity} `) ||
      operator.startsWith(`${entryCity} parks `);
    return sameArea && municipalOperator && [`${entryCity} summer camps`, `${entryCity} day camp`].includes(entryName);
  });
}

/**
 * The camps the site listed by hand for summer 2026 (src/data/south-bay/
 * camps-data.ts) that the sourced directory doesn't cover yet: no program on
 * the same camp website, and no operator whose name the listing carries. They
 * stay on /camps as "more camps to check" until the operator sources them.
 */
export function stillToCheck(legacy, snapshot) {
  const urls = new Set(snapshot.urls);
  const sites = new Set(snapshot.urls.map(siteKey).filter(Boolean));
  return legacy
    .filter((l) => /^https?:\/\//.test(l.url))
    .filter((l) => {
      const site = siteKey(l.url);
      // A shared municipal/university host alone doesn't show which program
      // or department the directory lists.
      const foundSite = site && !/\.(?:gov|edu)$/.test(site) && sites.has(site);
      return !urls.has(l.url) && !foundSite && !legacyCampIsListed(l, snapshot.programs);
    })
    .map((l) => ({ name: l.name, city: l.city.replace(/\bSan Jose\b/g, "San José"), url: l.url }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** {name, cityName, registerUrl} out of camps-data.ts without importing TypeScript. */
export function parseLegacyCamps(source) {
  const camps = [];
  for (const block of String(source).split(/^\s*\{/gm)) {
    const name = block.match(/\bname:\s*"([^"]+)"/)?.[1];
    const city = block.match(/\bcityName:\s*"([^"]+)"/)?.[1];
    const url = block.match(/\bregisterUrl:\s*"([^"]+)"/)?.[1];
    if (name && city && url) camps.push({ name, city, url });
  }
  return camps;
}

/**
 * Raw JSONL lines → { snapshot, index, problems }. The newest record keeps
 * the stable ID. Separate school breaks and last summer's listing keep
 * edition pages when the provider publishes a different term under the ID.
 */
export function buildSnapshot(lines, { dataCommit = null, region, regionName, legacy = [] }) {
  const problems = [];
  const urls = new Map();
  const byId = new Map();
  let latestSeason = 0;
  lines.forEach((line, i) => {
    let raw;
    try {
      raw = typeof line === "string" ? JSON.parse(line) : line;
    } catch {
      problems.push(`line ${i + 1}: not JSON`);
      return;
    }
    const { program, problem } = normalizeRecord(raw, urls);
    if (problem) {
      problems.push(problem);
      return;
    }
    if (!byId.has(program.id)) byId.set(program.id, new Map());
    byId.get(program.id).set(program.season, program);
    latestSeason = Math.max(latestSeason, program.season);
  });

  const usedIds = new Set(byId.keys());
  const editions = [];
  for (const versions of byId.values()) {
    const [newest, ...prior] = [...versions.values()].sort((a, b) => b.season - a.season);
    editions.push(newest);
    for (const program of prior) {
      const lastSummer = newest.term !== "summer" && program.term === "summer" && program.season === latestSeason - 1;
      const schoolBreak = program.sessions.some((s) => s.term !== "summer");
      if (!lastSummer && !schoolBreak) continue;
      const base = `${program.id}-${program.term}-${program.season}`;
      let id = base;
      for (let suffix = 2; usedIds.has(id); suffix += 1) id = `${base}-${suffix}`;
      usedIds.add(id);
      editions.push({ ...program, id });
    }
  }

  // Rebuild the URL table from the kept programs only, so a dropped twin
  // leaves no orphan URLs behind.
  const kept = editions.sort((a, b) => a.id.localeCompare(b.id));
  const oldUrls = [...urls.keys()];
  const table = new Map();
  const remap = (i) => {
    const url = oldUrls[i];
    if (!table.has(url)) table.set(url, table.size);
    return table.get(url);
  };
  for (const p of kept) {
    p.urlIndex = remap(p.urlIndex);
    for (const field of Object.keys(p.src)) p.src[field] = [remap(p.src[field][0]), p.src[field][1]];
  }

  const posted = (p) => p.season === latestSeason && p.sessions.length > 0;
  const cityEntries = kept.flatMap((p) => addressLocations(p.address).map((location) => [slugify(location.city), location.city]));
  const cityMap = new Map(cityEntries);
  const checkedThrough = kept.map((p) => p.checked).filter(Boolean).sort().at(-1) ?? null;
  const counts = {
    programs: kept.length,
    operators: new Set(kept.map((p) => p.operatorSlug)).size,
    cities: cityMap.size,
    latestSeason,
    inLatestSeason: kept.filter((p) => p.season === latestSeason).length,
    postedLatestSeason: kept.filter(posted).length,
    postedLatestSummer: kept.filter((p) => posted(p) && p.term === "summer").length,
  };

  const snapshot = {
    schema: 1,
    region,
    regionName,
    dataCommit,
    checkedThrough,
    counts,
    urls: [...table.keys()],
    programs: kept,
  };

  // The directory island's list: what a card and the filters need, nothing else.
  const operators = [...new Map(kept.map((p) => [p.operatorSlug, p.operator])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([slug, name]) => ({ slug, name }));
  const opIndex = new Map(operators.map((o, i) => [o.slug, i]));
  const cities = [...cityMap.entries()]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([slug, name]) => ({ slug, name }));
  const siblingKey = (p) => `${p.name}\0${p.operatorSlug}\0${p.citySlug}`;
  const siblings = new Map();
  for (const p of kept) {
    const key = siblingKey(p);
    siblings.set(key, (siblings.get(key) ?? 0) + 1);
  }
  const index = {
    schema: 1,
    checkedThrough,
    latestSeason,
    weeks: summerWeeks(kept, latestSeason),
    operators,
    cities,
    stillToCheck: stillToCheck(legacy, snapshot),
    programs: kept.map((p) => {
      const locations = addressLocations(p.address);
      const venue = p.venue ?? (siblings.get(siblingKey(p)) > 1 ? locations[0]?.street : null);
      const row = {
        id: p.id,
        name: p.name,
        op: opIndex.get(p.operatorSlug),
        city: p.citySlug,
        season: p.season,
        term: p.term,
        topics: p.topics,
      };
      if (p.cities) row.cities = p.cities;
      if (venue) row.venue = venue;
      if (p.variant) row.variant = p.variant;
      const searchText = [...new Set(locations.map((l) => l.street).filter(Boolean))].join(" ");
      if (searchText) row.searchText = searchText;
      if (p.ages) row.ages = [p.ages.min, p.ages.max];
      if (p.ages?.unit === "grades") row.grades = true;
      const sessions = p.sessions.filter((s) => p.term !== "summer" || s.term === "summer").map((s) => [s.start, s.end]);
      const breakSessions = p.term === "summer" ? p.sessions.filter((s) => s.term !== "summer").map((s) => [s.start, s.end]) : [];
      if (sessions.length) {
        if (p.term === "summer" && p.season < latestSeason) row.dateSummary = formatCampSessions(sessions, p.season);
        else row.sessions = sessions;
      }
      if (breakSessions.length) row.breakSessions = breakSessions;
      if (p.summaryPrice) row.price = p.summaryPrice;
      if (p.weeklyCents !== undefined) row.weeklyCents = p.weeklyCents;
      if (p.fullDay) row.fullDay = true;
      if (p.halfDay) row.halfDay = true;
      if (p.extendedCare) row.extendedCare = true;
      if (p.hours?.length && p.hours.length <= 2) row.hours = p.hours.join(" or ");
      if (p.financialAid === "yes") row.aid = true;
      if (p.kind === "overnight") row.overnight = true;
      if (p.registration?.opens) row.opens = p.registration.opens;
      if (p.registration?.deadline) row.deadline = p.registration.deadline;
      if (p.registration?.deadline && p.registration.deadlineTime) row.deadlineTime = p.registration.deadlineTime;
      return row;
    }),
  };

  return { snapshot, index, problems };
}
