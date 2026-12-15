export const prerender = false;

// ---------------------------------------------------------------------------
// GET /plan/:id — shareable day plan preview page
// ---------------------------------------------------------------------------
// Renders a self-contained HTML page with OG tags and plan cards. Reads from
// shared-plans.json (committed + deployed with the site).
//
// Two render modes:
//   1. Bucket plans (new format, 2026-05-07+) — six idea sparks in a 2×3 grid.
//      No time-of-day hiding; the plan is a brainstorm, not a tour.
//   2. Legacy timeline plans — clock-range timeBlocks. Renders as a vertical
//      list with past-card hiding so an old link from yesterday gracefully
//      falls off as the day progresses.
//
// Shared plan styles are served as a static stylesheet.

import type { APIRoute } from "astro";
import { canonicalizeSharedPlan } from "../../lib/south-bay/canonicalizeCard.mjs";
import { BUCKET_ORDER, BUCKET_LABELS } from "../../lib/south-bay/buckets";
import { CITIES } from "../../lib/south-bay/cities";
import { TABS } from "../../lib/south-bay/types";
import { cleanDisplayCopy, cleanDisplayName } from "../../lib/south-bay/displayText.mjs";
import { eventPhotoSources } from "../../lib/south-bay/eventStockPhotos.mjs";
import { sharedPlanMetadata } from "../../lib/south-bay/sharedPlanMetadata";
import { websiteSchema } from "../../lib/south-bay/websiteSchema";
import { publishedPlans, readSharedPlan } from "../../lib/south-bay/sharedPlanStore.server";

const CITY_LABELS: Record<string, string> = Object.fromEntries(CITIES.map((c) => [c.id, c.name]));
function cityLabel(slug: string | null | undefined): string {
  if (!slug) return "";
  return CITY_LABELS[slug] || slug.split("-").map((s) => s[0]?.toUpperCase() + s.slice(1)).join(" ");
}

function esc(s: unknown): string {
  if (s === undefined || s === null) return "";
  const str = typeof s === "string" ? s : String(s);
  return str.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const CATEGORY_EMOJI: Record<string, string> = {
  food: "🍽️", outdoor: "🌿", museum: "🏛️", entertainment: "🎭",
  wellness: "💆", shopping: "🛍️", arts: "🎨", events: "📅",
  sports: "⚾", neighborhood: "🏘️",
};

// One color per pillar + meal pair across the day, as on / and /city:
// morning → sunset, afternoon → coral, evening → purple.
const PAIR_COLORS = ["var(--sb-sunset)", "var(--sb-coral)", "var(--sb-accent)"];
// Legacy timeline rows cycle the homepage's full accent set.
const ROW_COLORS = [
  "var(--sb-sunset)", "var(--sb-coral)", "var(--sb-accent)",
  "var(--sb-teal)", "var(--sb-gold)", "var(--sb-ink)",
];

// Same paths as Masthead.tsx's TAB_HREF; labels and order come from TABS.
const TAB_PATHS: Record<string, string> = {
  overview: "/",
  events: "/events",
  camps: "/camps",
  government: "/gov",
  technology: "/tech",
  food: "/food",
};

// Map pin (the same stroke icon the plan cards use on / and /city).
const PIN_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`;

/** The homepage PlanThumb, server-rendered: warm placeholder that shimmers
 *  while the photo loads, fade-in on load, category emoji if every source
 *  fails. Google Places photoRefs expire (~30 days) and then
 *  /api/place-photo 404s, so the fallback matters. planImgLoad/planImgFail
 *  are defined in <head>, ahead of any image event. */
function planThumb(card: any, origin: string): string {
  const emoji = CATEGORY_EMOJI[card.category] || "📍";
  const venuePhoto = card.photoRef
    ? `${origin}/api/place-photo?ref=${encodeURIComponent(card.photoRef)}&w=200&h=200` : null;
  const sources = card.source === "event"
    ? eventPhotoSources(card, venuePhoto)
    : [card.image, venuePhoto].filter(Boolean);
  const img = sources.length
    ? `<img class="sbt-img is-pending" src="${esc(sources[0])}"${sources[1] ? ` data-next="${esc(JSON.stringify(sources.slice(1)))}"` : ""} alt="" width="84" height="84" loading="lazy" decoding="async" onload="planImgLoad(this)" onerror="planImgFail(this)">`
    : "";
  return `<span class="sbt-plan-thumb sbt-ph sbt-plan-thumb--fallback${img ? " is-loading" : ""}" aria-hidden="true"><span class="plan-thumb-emoji">${emoji}</span>${img}</span>`;
}

/** The homepage CardInner markup: thumbnail column + meta / title / venue /
 *  blurb, plus this page's cost pill and ?debug=1 rationale. */
function buildCardInner(card: any, origin: string, opts: { legacy: boolean; debug: boolean }): string {
  const isEvent = card.source === "event";
  // Legacy timeline rows have no slot header, so their timeBlock always
  // shows (it's often a word like "All morning"). Grid cards show an event's
  // time only, and only a hint with a digit, so a stray bucket word
  // ("Lunch") never echoes the slot label above it.
  const rawTime = opts.legacy
    ? (card.eventTime || card.timeBlock || "")
    : (isEvent ? (card.eventTime || card.timeBlock || "") : "");
  const timeHint = opts.legacy || /\d/.test(rawTime) ? rawTime : "";
  const showCategory = !(isEvent && card.category === "events");
  const cityName = cityLabel(card.city);
  const name = cleanDisplayName(card.name) || "";
  const venue = cleanDisplayName(card.venue) || "";
  const showVenue = isEvent && venue && venue !== name;
  const cost = card.costNote || card.cost;
  const meta = [
    timeHint ? `<span class="sbt-plan-time">${esc(timeHint)}</span>` : "",
    showCategory ? `<span class="sbt-plan-cat">${esc(card.category)}</span>` : "",
    cityName ? `<span>${esc(cityName)}</span>` : "",
    // Header-less legacy rows carry the Event tag in the meta line instead.
    opts.legacy && isEvent ? `<span class="sbt-plan-badge sbt-plan-badge--event">Event</span>` : "",
  ].join("");
  const debugBlock = opts.debug && card.rationale
    ? `<div class="plan-debug">🔍 ${esc(card.rationale)}</div>`
    : "";
  return `
    <div class="sbt-plan-thumbcol">${planThumb(card, origin)}</div>
    <div class="sbt-plan-body">
      ${meta ? `<div class="sbt-plan-meta">${meta}</div>` : ""}
      <h3 class="sbt-plan-title">${esc(name)}</h3>
      ${showVenue ? `<div class="sbt-plan-venue">${PIN_SVG}<span>${esc(venue)}</span></div>` : ""}
      <p class="sbt-plan-blurb">${esc(cleanDisplayCopy(card.blurb) || "")}</p>
      ${cost ? `<span class="plan-cost">${esc(cost)}</span>` : ""}
      ${debugBlock}
    </div>`;
}

function cardLink(card: any, inner: string): string {
  const cardUrl = card.source === "event" ? (card.url || card.mapsUrl) : (card.mapsUrl || card.url);
  return typeof cardUrl === "string" && /^https?:\/\//i.test(cardUrl)
    ? `<a class="sbt-plan-link" href="${esc(cardUrl)}" target="_blank" rel="noopener noreferrer">${inner}</a>`
    : `<div class="sbt-plan-link">${inner}</div>`;
}

function unavailablePlan(status: 404 | 503): Response {
  const missing = status === 404;
  const title = missing ? "Day plan not found" : "Day plan temporarily unavailable";
  const message = missing ? "Check the shared link, or browse today’s plan." : "Please try opening this link again in a moment.";
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${title} — South Bay Today</title><link rel="stylesheet" href="/fonts/fonts.css">
<link rel="stylesheet" href="/styles/shared-plan.css"></head><body>
<main class="plan-main"><p class="sb-eyebrow">The South Bay Today</p><h1 class="plan-title">${title}</h1>
<p>${message}</p><a class="sb-btn" href="/">Today’s plan →</a></main></body></html>`, {
    status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
export const GET: APIRoute = async ({ params, url }) => {
  const id = params.id;
  if (!id) return unavailablePlan(404);

  const origin = url.origin;
  const debug = url.searchParams.get("debug") === "1";

  let savedPlan;
  try {
    savedPlan = await readSharedPlan(id);
  } catch {
    return unavailablePlan(503);
  }
  const plan = canonicalizeSharedPlan(savedPlan);
  if (!savedPlan || !plan) return unavailablePlan(404);

  const canonical = `${origin}/plan/${id}`;
  // The site card, never a Google venue photo: link-preview crawlers re-fetch
  // og:image often, and every fetch of a Google photo is a paid download
  // (docs/place-photos.md). The plan's cards still show their photos.
  const ogImage = `${origin}/images/og-image.png`;

  // Detect bucket vs. legacy. Bucket plans have at least one card with a
  // bucket field — those render as a 2×3 grid, no past-time hiding.
  const isBucketPlan = plan.cards.some((c: any) => typeof c.bucket === "string" && c.bucket);

  const todayPT = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const { title, description, headline, dateLabel, planDate } = sharedPlanMetadata(
    savedPlan, Object.values(publishedPlans).filter((peer) => peer !== savedPlan &&
      (peer.planDate || peer.createdAt?.slice(0, 10)) === (savedPlan.planDate || savedPlan.createdAt?.slice(0, 10))),
  );
  const planTargetDate = planDate || todayPT;

  // Masthead dateline shows today's date like every other page (the plan's
  // own date is in the plan heading). Server-rendered at request time; the inline
  // script below refreshes it in case this response was served from cache.
  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
    timeZone: "America/Los_Angeles",
  });

  const weatherChip = plan.weather ? `<span class="sb-chip">🌤 ${esc(plan.weather)}</span>` : "";
  const kidsChip = plan.kids ? `<span class="sb-chip">Family-friendly</span>` : "";

  let bodyHtml: string;
  let metaRowHtml: string;
  let scriptHtml = "";

  if (isBucketPlan) {
    // ── Bucket grid render ──
    const cardsByBucket = new Map<string, any>();
    for (const c of plan.cards) {
      if (typeof c.bucket === "string" && !cardsByBucket.has(c.bucket)) {
        cardsByBucket.set(c.bucket, c);
      }
    }
    const filledBuckets = BUCKET_ORDER.filter((b) => cardsByBucket.has(b));
    const slotsHtml = filledBuckets.map((bucket, i) => {
      const card = cardsByBucket.get(bucket);
      const color = PAIR_COLORS[Math.floor(BUCKET_ORDER.indexOf(bucket) / 2) % PAIR_COLORS.length];
      const inner = buildCardInner(card, origin, { legacy: false, debug });
      // A shared plan is pinned to its own date, so the pillar badge doesn't
      // say "Today's" the way the live homepage plan does.
      const roleLabel = card.role === "pillar" ? "Top pick" : card.role === "paired-meal" ? "Nearby" : "";
      const badges = [
        card.source === "event" ? `<span class="sbt-plan-badge sbt-plan-badge--event">Event</span>` : "",
        roleLabel ? `<span class="sbt-plan-badge sbt-plan-badge--${esc(card.role)}">${esc(roleLabel)}</span>` : "",
      ].join("");
      return `
        <article class="sbt-plan-card${card.role ? ` sbt-plan-card--${esc(card.role)}` : ""}" style="--sbt-pair:${color};animation-delay:${(i * 0.05).toFixed(2)}s">
          <div class="sbt-plan-head">
            <span class="sbt-plan-dot" aria-hidden="true"></span>
            <span class="sbt-plan-slot">${esc(BUCKET_LABELS[bucket as keyof typeof BUCKET_LABELS] || bucket)}</span>
            ${badges ? `<span class="sbt-plan-badges">${badges}</span>` : ""}
          </div>
          ${cardLink(card, inner)}
        </article>`;
    }).join("\n");

    bodyHtml = `<div class="sbt-plan-grid">${slotsHtml}</div>`;
    const planShape = plan.selectionModel === "pillar-pairs-v1"
      ? "3 activity picks · 3 nearby meals"
      : `${filledBuckets.length} ideas`;
    metaRowHtml = `<div class="plan-meta-row">${weatherChip}<span class="sb-chip">${planShape}</span>${kidsChip}</div>`;
  } else {
    // ── Legacy timeline render ──
    // Hide past cards for today's plans so an old link from earlier in the
    // day gracefully prunes its passed stops.
    const isPlanForToday = planTargetDate <= todayPT;
    let activeCards: any[];
    if (isPlanForToday) {
      const nowPT = new Date().toLocaleString("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "numeric", hour12: false });
      const [nowH, nowM] = nowPT.split(":").map(Number);
      const nowMinutes = nowH * 60 + (nowM || 0);
      const parseEndMinutes = (timeBlock: string): number | null => {
        const parts = timeBlock.split(/\s*-\s*/);
        if (parts.length < 2) return null;
        const m = parts[1].match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
        if (!m) return null;
        let h = parseInt(m[1], 10);
        const min = parseInt(m[2], 10);
        if (m[3].toUpperCase() === "PM" && h !== 12) h += 12;
        if (m[3].toUpperCase() === "AM" && h === 12) h = 0;
        return h * 60 + min;
      };
      activeCards = plan.cards.filter((c: any) => {
        const endMin = parseEndMinutes(c.timeBlock);
        if (endMin === null) return true;
        return endMin > nowMinutes;
      });
    } else {
      activeCards = plan.cards;
    }
    activeCards.sort((a: any, b: any) => {
      const parseH = (tb: string) => {
        const m = tb.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
        if (!m) return 99;
        let h = parseInt(m[1], 10);
        if (m[3].toUpperCase() === "PM" && h !== 12) h += 12;
        if (m[3].toUpperCase() === "AM" && h === 12) h = 0;
        return h;
      };
      return parseH(a.timeBlock) - parseH(b.timeBlock);
    });
    if (activeCards.length === 0) {
      return Response.redirect(`${origin}/?city=${plan.city}`, 302);
    }
    const filteredCount = plan.cards.length - activeCards.length;
    const timeNote = filteredCount > 0
      ? `<p class="plan-note">Showing ${activeCards.length} upcoming stops (${filteredCount} earlier stops already passed)</p>`
      : "";
    const cardsHtml = activeCards.map((card: any, i: number) => {
      const endMin = (function () {
        const parts = String(card.timeBlock || "").split(/\s*-\s*/);
        if (parts.length < 2) return null;
        const m = parts[1].match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
        if (!m) return null;
        let h = parseInt(m[1], 10);
        const min = parseInt(m[2], 10);
        if (m[3].toUpperCase() === "PM" && h !== 12) h += 12;
        if (m[3].toUpperCase() === "AM" && h === 12) h = 0;
        return h * 60 + min;
      })();
      const endAttr = endMin !== null ? ` data-end="${endMin}"` : "";
      const color = ROW_COLORS[i % ROW_COLORS.length];
      const inner = buildCardInner(card, origin, { legacy: true, debug });
      // The homepage's legacy "orphan" card. .sbt-card is the hook the
      // live-tick script below reads.
      return `<div class="sbt-plan-card sbt-card"${endAttr} style="--sbt-pair:${color}">
          <span class="sbt-plan-orphan-bar" aria-hidden="true"></span>
          ${cardLink(card, inner)}
        </div>`;
    }).join("\n");
    bodyHtml = `${timeNote}<div class="sbt-plan-orphans sbt-cards">${cardsHtml}</div>
      <p class="sbt-all-done" style="display:none">That's a wrap: every stop on this plan has passed.</p>`;
    metaRowHtml = `<div class="plan-meta-row">${weatherChip}<span class="sb-chip"><span class="sbt-stop-count">${plan.cards.length}</span>&nbsp;stops</span>${kidsChip}</div>`;

    // Live tick to hide expired cards (legacy timeline only).
    scriptHtml = `<script>
(function(){
  var container = document.querySelector('.plan-main');
  if (!container) return;
  var planDate = container.getAttribute('data-plan-date') || '';
  function todayPT(){
    return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  }
  function nowMinPT(){
    var s = new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', hour12: false });
    var p = s.split(':');
    return (parseInt(p[0],10) || 0) * 60 + (parseInt(p[1],10) || 0);
  }
  function tick(){
    var today = todayPT();
    if (planDate > today) return;
    var cards = container.querySelectorAll('.sbt-card');
    var visible = 0;
    if (planDate < today) {
      cards.forEach(function(el){
        if (el.style.display !== 'none') {
          el.style.opacity = '0';
          setTimeout(function(){ el.style.display = 'none'; }, 250);
        }
      });
    } else {
      var now = nowMinPT();
      cards.forEach(function(el){
        var end = parseInt(el.getAttribute('data-end') || '', 10);
        if (!isNaN(end) && end <= now) {
          if (el.style.display !== 'none') {
            el.style.opacity = '0';
            setTimeout(function(){ el.style.display = 'none'; }, 250);
          }
        } else {
          visible++;
        }
      });
    }
    var count = container.querySelector('.sbt-stop-count');
    if (count) count.textContent = String(visible);
    var done = container.querySelector('.sbt-all-done');
    if (done) done.style.display = (cards.length > 0 && visible === 0) ? 'block' : 'none';
  }
  tick();
  setInterval(tick, 30000);
})();
</script>`;
  }

  const navHtml = TABS.map((tab) =>
    `<a class="sb-tab" href="${TAB_PATHS[tab.id] ?? "/"}">${esc(tab.label)}</a>`,
  ).join("\n    ");
  const footerNavHtml = TABS.map((tab) =>
    `<li><a href="${TAB_PATHS[tab.id] ?? "/"}">${esc(tab.label)}</a></li>`,
  ).join("\n    ");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#ffffff">
<link rel="canonical" href="${esc(canonical)}">
<script type="application/ld+json">${websiteSchema}</script>
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="South Bay Today">
<meta property="og:type" content="article">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="preload" as="font" type="font/woff2" href="/fonts/inter-variable-latin.woff2" crossorigin>
<link rel="preload" as="font" type="font/woff2" href="/fonts/playfair-display-variable-latin.woff2" crossorigin>
<link rel="stylesheet" href="/fonts/fonts.css">
<link rel="stylesheet" href="/styles/shared-plan.css">
<script>
function planImgLoad(img){img.className='sbt-img is-ready';img.parentNode.classList.remove('is-loading');}
function planImgFail(img) {
  var remaining = JSON.parse(img.dataset.next || '[]');
  if (remaining.length) {
    var next = remaining.shift();
    img.dataset.next = JSON.stringify(remaining);
    img.src = next;
    return;
  }
  img.parentNode.classList.remove('is-loading');
  img.remove();
}
</script>
<noscript><style>.plan-main .sbt-img.is-pending{opacity:1}.plan-main .sbt-ph.is-loading{animation:none}.plan-main .sbt-plan-thumb.is-loading .plan-thumb-emoji{opacity:1}</style></noscript>
</head>
<body>
<a href="#main-content" class="skip-nav">Skip to content</a>
<header class="sb-header sb-header--compact">
  <div class="sb-header-inner">
    <a href="/" class="sb-brand" aria-label="The South Bay Today — home">
      <img src="/images/sbt-avatar-172.png" alt="" width="76" height="76" class="sb-brand-mark" aria-hidden="true" decoding="async">
      <span class="sb-logo" aria-hidden="true">
        <span class="sb-logo-main-row"><span class="sb-logo-the">the</span><span class="sb-logo-south-bay">South Bay</span></span>
        <span class="sb-logo-signal-row"><span class="sb-logo-signal-rule"></span><span class="sb-logo-signal-word">Today</span><span class="sb-logo-signal-rule"></span></span>
      </span>
    </a>
    <p class="sb-dateline">
      <span class="sb-date" data-sbt-today="">${esc(todayLabel)}</span>
      <span class="sb-dateline-sep" aria-hidden="true">·</span>
      <span class="sb-slogan">All local. Good vibes. No ads.</span>
    </p>
  </div>
</header>
<nav class="sb-nav" aria-label="Sections">
  <div class="sb-nav-inner">
    ${navHtml}
  </div>
</nav>
<main id="main-content" class="plan-main" data-plan-date="${esc(planTargetDate)}">
  <header class="plan-hero">
    <p class="sb-eyebrow plan-kicker">A shared day plan${dateLabel ? ` · ${esc(dateLabel)}` : ""}</p>
    <h1 class="plan-title">${esc(headline)}</h1>
    ${metaRowHtml}
  </header>
  ${bodyHtml}
  <div class="plan-cta">
    <a href="${esc(origin)}/?city=${esc(plan.city)}" class="sb-btn sb-btn--primary">Build your own day →</a>
  </div>
</main>
<footer class="sb-footer">
  <ul class="sb-footer-nav" aria-label="Sections">
    ${footerNavHtml}
  </ul>
  <p class="sb-footer-meta">
    <span>a project of <a href="https://stanwood.dev" target="_blank" rel="noopener noreferrer" class="sb-footer-maker">stanwood.dev</a></span>
    <span class="sb-footer-dot" aria-hidden="true">·</span>
    <a href="/about">about</a>
    <span class="sb-footer-dot" aria-hidden="true">·</span>
    <a href="/newsletters">newsletter archive</a>
    <span class="sb-footer-dot" aria-hidden="true">·</span>
    <a href="/rss.xml">RSS</a>
    <span class="sb-footer-dot" aria-hidden="true">·</span>
    <a href="/privacy">privacy</a>
  </p>
  <p class="sb-footer-copy">© Stoa Works LLC</p>
</footer>
<script>
(function(){
  var label = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles' });
  document.querySelectorAll('[data-sbt-today]').forEach(function(el){ el.textContent = label; });
})();
</script>
${scriptHtml}
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
